import { ulid } from "ulid";
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { eq, and, desc, count, sql, like, or, inArray } from "drizzle-orm";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { getDb, subscriptionPayments, platformSettings, shops, users, type AppDb } from "@/db";
import { adminUpdateShopPlanForMonths } from "./admin.service";
import { platformSettingsCache } from "@/lib/settings-cache";
import { normalizePhone } from "@/lib/phone";
import { getRequestOrigin } from "@/lib/site-url";
import {
  getSubscriptionOffer,
  type SubscriptionDurationMonths,
  type SubscriptionPlan,
  type SubscriptionPricing,
} from "@/lib/subscription-pricing";

const PAY_221_API_URL = "https://apps.orvlabs.com";

type Pay221Payment = {
  id: string;
  status: string;
  amount: string | number;
  currency: string;
  rail: string;
  merchant_reference: string;
  checkout_url?: string;
};

type Pay221WebhookEvent = {
  id: string;
  type: string;
  created_at: string;
  livemode: boolean;
  object_type?: string;
  object_id?: string;
};

type Pay221PaymentStatus = "confirmed" | "failed" | "expired" | "pending" | "unknown";

type Pay221PaymentsList = {
  data: Pay221Payment[];
};

export async function getSubscriptionPrices(customDb?: AppDb): Promise<SubscriptionPricing> {
  if (!customDb) {
    const cached = platformSettingsCache.getPrices();
    if (cached) {
      return {
        proPriceXof: cached.proPriceXof,
        proPlusPriceXof: cached.proPlusPriceXof,
        pro6MonthDiscountPercent: cached.pro6MonthDiscountPercent,
        pro12MonthDiscountPercent: cached.pro12MonthDiscountPercent,
        proPlus6MonthDiscountPercent: cached.proPlus6MonthDiscountPercent,
        proPlus12MonthDiscountPercent: cached.proPlus12MonthDiscountPercent,
      };
    }
  }

  const db = customDb || (await getDb());
  const settings = await db
    .select({
      proPriceXof: platformSettings.proPriceXof,
      proPlusPriceXof: platformSettings.proPlusPriceXof,
      pro6MonthDiscountPercent: platformSettings.pro6MonthDiscountPercent,
      pro12MonthDiscountPercent: platformSettings.pro12MonthDiscountPercent,
      proPlus6MonthDiscountPercent: platformSettings.proPlus6MonthDiscountPercent,
      proPlus12MonthDiscountPercent: platformSettings.proPlus12MonthDiscountPercent,
    })
    .from(platformSettings)
    .where(eq(platformSettings.id, "global"))
    .get();

  const prices = {
    proPriceXof: settings?.proPriceXof ?? 1000,
    proPlusPriceXof: settings?.proPlusPriceXof ?? 10000,
    pro6MonthDiscountPercent: settings?.pro6MonthDiscountPercent ?? 0,
    pro12MonthDiscountPercent: settings?.pro12MonthDiscountPercent ?? 0,
    proPlus6MonthDiscountPercent: settings?.proPlus6MonthDiscountPercent ?? 0,
    proPlus12MonthDiscountPercent: settings?.proPlus12MonthDiscountPercent ?? 0,
  };

  if (!customDb) {
    platformSettingsCache.setPrices(prices);
  }

  return prices;
}

export async function createSubscriptionPaymentIntent(
  shopId: string,
  method: "wave" | "orange_money",
  plan: SubscriptionPlan,
  sellerId: string,
  durationMonths: number = 1,
  customDb?: AppDb
): Promise<{
  id: string;
  reference: string;
  amount: number;
  method: "wave" | "orange_money";
  paymentUrl: string;
}> {
  const db = customDb || (await getDb());
  const apiKey = await getPay221ApiKey();
  await getPay221WebhookSecret();

  const shop = await db
    .select({ id: shops.id, slug: shops.slug, ownerPhone: users.phone })
    .from(shops)
    .innerJoin(users, eq(shops.ownerId, users.id))
    .where(and(eq(shops.id, shopId), eq(shops.ownerId, sellerId)))
    .get();

  if (!shop) {
    throw new Error("Boutique introuvable ou accès refusé.");
  }

  const normalizedPhone = normalizePhone(shop.ownerPhone);
  const customerNumber = normalizedPhone?.replace(/^\+221/, "") ?? "";
  if (!normalizedPhone || !/^7\d{8}$/.test(customerNumber)) {
    throw new Error("Votre compte doit utiliser un numéro mobile sénégalais valide pour payer.");
  }

  const prices = await getSubscriptionPrices(db);
  const offer = getSubscriptionOffer(plan, durationMonths, prices);
  if (!offer) throw new Error("Cette durée d’abonnement n’est pas disponible.");
  const amount = offer.amount;

  const id = ulid();
  const refCode = Buffer.from(randomBytes(8)).toString("hex").toUpperCase();
  const reference = `SUB-${refCode}`;
  const now = new Date();
  const frontendUrl = await getRequestOrigin();
  const successUrl = new URL("/espace/abonnement", frontendUrl);
  successUrl.searchParams.set("paiement", id);
  const returnUrl = successUrl.toString();
  if (new URL(returnUrl).protocol !== "https:") {
    throw new Error("Le retour de paiement doit utiliser une adresse HTTPS.");
  }

  await db.insert(subscriptionPayments).values({
    id,
    shopId,
    reference,
    amount,
    currency: "XOF",
    method,
    plan,
    durationMonths: offer.durationMonths,
    discountPercent: offer.discountPercent,
    status: "pending",
    createdAt: now,
    updatedAt: now,
  });

  const rail = method === "wave" ? "sn_wave" : "sn_orange";
  const payload = {
    amount: String(amount),
    currency: "XOF",
    rail,
    merchant_reference: reference,
    return_url: returnUrl,
    customer_phone: normalizedPhone,
  };
  const response = await createPay221PaymentWithRetry(apiKey, `jaaymaa-${id}`, payload);

  if (!response || response.status === 202 || response.status >= 500) {
    throw new SubscriptionPaymentPendingError(id);
  }

  const rawResult = await response.json().catch(() => null);
  const providerPayment = parsePay221Payment(rawResult);
  if (!response.ok) {
    await markSubscriptionPaymentStatus(id, "failed", db);
    throw new Error("221 Pay n’a pas pu créer ce paiement. Réessayez.");
  }

  if (!providerPayment) {
    throw new SubscriptionPaymentPendingError(id);
  }

  if (
    providerPayment.merchant_reference !== reference ||
    parseXofAmount(providerPayment.amount) !== amount ||
    providerPayment.currency !== "XOF" ||
    providerPayment.rail !== rail
  ) {
    throw new SubscriptionPaymentPendingError(id);
  }

  if (providerPayment.id.length > 100) {
    throw new SubscriptionPaymentPendingError(id);
  }

  const safePaymentUrl = getSafePay221CheckoutUrl(providerPayment.checkout_url);
  if (safePaymentUrl) {

    await db
      .update(subscriptionPayments)
      .set({ providerTransactionId: providerPayment.id, updatedAt: new Date() })
      .where(eq(subscriptionPayments.id, id));

    return { id, reference, amount, method, paymentUrl: safePaymentUrl };
  }

  await db
    .update(subscriptionPayments)
    .set({ providerTransactionId: providerPayment.id, updatedAt: new Date() })
    .where(eq(subscriptionPayments.id, id));
  throw new SubscriptionPaymentPendingError(id);
}

export class SubscriptionPaymentPendingError extends Error {
  constructor(public readonly paymentId: string) {
    super("Le paiement a été envoyé et sa confirmation est en cours.");
    this.name = "SubscriptionPaymentPendingError";
  }
}

export class Pay221WebhookError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number
  ) {
    super(message);
    this.name = "Pay221WebhookError";
  }
}

export async function handlePay221Webhook(
  input: unknown,
  timestampHeader?: string,
  signatureHeader?: string,
  rawBody?: string
) {
  const event = parsePay221WebhookEvent(input);
  if (!event) throw new Pay221WebhookError("Webhook 221 Pay invalide.", 400);

  const webhookSecret = await getPay221WebhookSecret();
  if (!rawBody || !verifyPay221WebhookSignature(timestampHeader, signatureHeader, rawBody, webhookSecret)) {
    throw new Pay221WebhookError("Signature du webhook 221 Pay invalide.", 401);
  }

  if (event.type === "test.ping" || !event.type.startsWith("payment.")) {
    return { received: true, processed: false };
  }
  if (!event.object_id || event.object_type !== "payment") {
    throw new Pay221WebhookError("Objet de paiement manquant dans le webhook 221 Pay.", 400);
  }

  const apiKey = await getPay221ApiKey();
  const providerPayment = await getPay221Payment(event.object_id, apiKey);
  if (providerPayment.id !== event.object_id) {
    throw new Pay221WebhookError("L’identifiant du paiement 221 Pay ne correspond pas au webhook.", 400);
  }
  const db = await getDb();
  const payment = await db
    .select({
      id: subscriptionPayments.id,
      reference: subscriptionPayments.reference,
      amount: subscriptionPayments.amount,
      method: subscriptionPayments.method,
      providerTransactionId: subscriptionPayments.providerTransactionId,
    })
    .from(subscriptionPayments)
    .where(or(
      eq(subscriptionPayments.providerTransactionId, providerPayment.id),
      eq(subscriptionPayments.reference, providerPayment.merchant_reference)
    ))
    .get();

  if (!payment) return { received: true, processed: false };
  if (!pay221PaymentMatchesSubscription(providerPayment, payment)) {
    throw new Pay221WebhookError("Les détails du paiement ne correspondent pas à l’abonnement.", 400);
  }
  await savePay221PaymentId(payment.id, providerPayment.id, db);

  const status = normalizePay221PaymentStatus(providerPayment.status);
  if (status === "unknown" || status === "pending") {
    throw new Pay221WebhookError("221 Pay n’a pas encore confirmé le statut final de ce paiement.", 503);
  }
  if (status === "confirmed") {
    const result = await confirmSubscriptionPayment(payment.id);
    return { received: true, processed: result.processed };
  }

  await db
    .update(subscriptionPayments)
    .set({ status, updatedAt: new Date() })
    .where(and(eq(subscriptionPayments.id, payment.id), eq(subscriptionPayments.status, "pending")));
  return { received: true, processed: true };
}

export async function getSubscriptionPayment(
  paymentId: string,
  sellerId: string,
  customDb?: AppDb
): Promise<{
  id: string;
  status: "pending" | "paid" | "failed" | "expired";
  plan: "pro" | "pro_plus";
  amount: number;
  durationMonths: SubscriptionDurationMonths;
  discountPercent: number;
  currency: string;
  method: "wave" | "orange_money";
  paymentUrl: string | null;
  createdAt: string;
  paidAt: string | null;
} | null> {
  const db = customDb || (await getDb());

  const result = await db
    .select({
      payment: subscriptionPayments,
      shop: shops,
    })
    .from(subscriptionPayments)
    .innerJoin(shops, eq(subscriptionPayments.shopId, shops.id))
    .where(and(eq(subscriptionPayments.id, paymentId), eq(shops.ownerId, sellerId)))
    .get();

  if (!result) return null;

  return {
    id: result.payment.id,
    status: result.payment.status as "pending" | "paid" | "failed" | "expired",
    plan: result.payment.plan === "pro_plus" ? "pro_plus" : "pro",
    amount: result.payment.amount,
    durationMonths: result.payment.durationMonths === 6 || result.payment.durationMonths === 12
      ? result.payment.durationMonths
      : 1,
    discountPercent: result.payment.discountPercent ?? 0,
    currency: result.payment.currency,
    method: result.payment.method as "wave" | "orange_money",
    paymentUrl: null,
    createdAt: result.payment.createdAt.toISOString(),
    paidAt: result.payment.paidAt ? result.payment.paidAt.toISOString() : null,
  };
}

export async function reconcileSubscriptionPayment(
  paymentId: string,
  sellerId: string,
  customDb?: AppDb
) {
  const db = customDb || (await getDb());
  const result = await db
    .select({ payment: subscriptionPayments })
    .from(subscriptionPayments)
    .innerJoin(shops, eq(subscriptionPayments.shopId, shops.id))
    .where(and(eq(subscriptionPayments.id, paymentId), eq(shops.ownerId, sellerId)))
    .get();

  if (!result) return null;
  if (result.payment.status !== "pending") {
    return getSubscriptionPayment(paymentId, sellerId, db);
  }

  const apiKey = await getPay221ApiKey();
  const reference = result.payment.reference;
  if (!reference) throw new Error("Référence de paiement manquante.");

  const providerPayment = result.payment.providerTransactionId
    ? await getPay221Payment(result.payment.providerTransactionId, apiKey)
    : await findPay221PaymentByReference(reference, apiKey);
  if (!providerPayment) return getSubscriptionPayment(paymentId, sellerId, db);

  if (!pay221PaymentMatchesSubscription(providerPayment, result.payment)) {
    throw new Error("Les détails du paiement 221 Pay ne correspondent pas à l’abonnement.");
  }
  await savePay221PaymentId(paymentId, providerPayment.id, db);

  const status = normalizePay221PaymentStatus(providerPayment.status);
  if (status === "confirmed") {
    await confirmSubscriptionPayment(paymentId, db);
  } else if (status === "failed" || status === "expired") {
    await db
      .update(subscriptionPayments)
      .set({ status, updatedAt: new Date() })
      .where(and(eq(subscriptionPayments.id, paymentId), eq(subscriptionPayments.status, "pending")));
  } else if (status === "unknown") {
    throw new Error("Le statut du paiement renvoyé par 221 Pay est inconnu.");
  }

  const payment = await getSubscriptionPayment(paymentId, sellerId, db);
  return payment ? { ...payment, paymentUrl: getSafePay221CheckoutUrl(providerPayment.checkout_url) } : null;
}

export async function listAdminSubscriptionPayments(
  params: { status?: string; page?: number; pageSize?: number; q?: string },
  customDb?: AppDb
) {
  const db = customDb || (await getDb());
  const page = Math.max(1, params.page || 1);
  const pageSize = Math.min(100, Math.max(1, params.pageSize || 20));
  const offset = (page - 1) * pageSize;

  const conditions = [];

  if (params.status && ["pending", "paid", "failed", "expired"].includes(params.status)) {
    conditions.push(eq(subscriptionPayments.status, params.status));
  }

  if (params.q?.trim()) {
    const term = `%${params.q.trim().toLowerCase()}%`;
    conditions.push(
      or(
        like(sql`lower(${subscriptionPayments.reference})`, term),
        like(sql`lower(${shops.name})`, term),
        like(sql`lower(${shops.slug})`, term)
      )
    );
  }

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

  const [totalResult, rows] = await Promise.all([
    db
      .select({ count: count() })
      .from(subscriptionPayments)
      .innerJoin(shops, eq(subscriptionPayments.shopId, shops.id))
      .where(whereClause)
      .get(),
    db
      .select({
        payment: subscriptionPayments,
        shop: {
          id: shops.id,
          name: shops.name,
          slug: shops.slug,
          ownerId: shops.ownerId,
        },
      })
      .from(subscriptionPayments)
      .innerJoin(shops, eq(subscriptionPayments.shopId, shops.id))
      .where(whereClause)
      .orderBy(desc(subscriptionPayments.createdAt))
      .limit(pageSize)
      .offset(offset)
      .all(),
  ]);

  const total = totalResult?.count || 0;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  const ownerIds = rows.map((r) => r.shop.ownerId).filter((id): id is string => Boolean(id));
  let userMap = new Map<string, { id: string; name: string; phone: string }>();
  if (ownerIds.length > 0) {
    const userRows = await db
      .select({ id: users.id, name: users.name, phone: users.phone })
      .from(users)
      .where(inArray(users.id, ownerIds))
      .all();
    userMap = new Map(userRows.map((u) => [u.id, u]));
  }

  return {
    items: rows.map(({ payment, shop }) => {
      const owner = shop.ownerId ? userMap.get(shop.ownerId) : null;
      return {
        id: payment.id,
        reference: payment.reference,
        amount: payment.amount,
        currency: payment.currency,
        method: payment.method as "wave" | "orange_money",
        plan: payment.plan as "pro" | "pro_plus",
        durationMonths: (payment.durationMonths === 6 || payment.durationMonths === 12 ? payment.durationMonths : 1) as SubscriptionDurationMonths,
        discountPercent: payment.discountPercent ?? 0,
        status: payment.status as "pending" | "paid" | "failed" | "expired",
        paidAt: payment.paidAt ? payment.paidAt.toISOString() : null,
        createdAt: payment.createdAt.toISOString(),
        shop: {
          id: shop.id,
          name: shop.name,
          slug: shop.slug,
        },
        seller: owner
          ? { id: owner.id, name: owner.name, phone: owner.phone }
          : null,
      };
    }),
    page,
    pageSize,
    total,
    totalPages,
  };
}

export async function confirmSubscriptionPayment(
  paymentId: string,
  customDb?: AppDb
) {
  const db = customDb || (await getDb());
  const payment = await db
    .select()
    .from(subscriptionPayments)
    .where(eq(subscriptionPayments.id, paymentId))
    .get();

  if (!payment) {
    throw new Error("Paiement introuvable.");
  }

  if (payment.status === "paid") {
    return {
      success: true,
      processed: false,
      paymentId,
      shopId: payment.shopId,
      plan: payment.plan === "pro_plus" ? "pro_plus" : "pro",
      durationMonths: payment.durationMonths === 6 || payment.durationMonths === 12 ? payment.durationMonths : 1,
    };
  }

  const now = new Date();
  const claimed = await db
    .update(subscriptionPayments)
    .set({
      status: "paid",
      paidAt: now,
      updatedAt: now,
    })
    .where(and(eq(subscriptionPayments.id, paymentId), eq(subscriptionPayments.status, payment.status)))
    .returning({ id: subscriptionPayments.id })
    .get();

  if (!claimed) {
    const latest = await db
      .select({ status: subscriptionPayments.status })
      .from(subscriptionPayments)
      .where(eq(subscriptionPayments.id, paymentId))
      .get();
    if (latest?.status === "paid") {
      return {
        success: true,
        processed: false,
        paymentId,
        shopId: payment.shopId,
        plan: payment.plan === "pro_plus" ? "pro_plus" : "pro",
        durationMonths: payment.durationMonths === 6 || payment.durationMonths === 12 ? payment.durationMonths : 1,
      };
    }
    throw new Error("Le paiement a changé d’état. Actualisez puis réessayez.");
  }

  const targetPlan = payment.plan === "pro_plus" ? "pro_plus" : "pro";
  const durationMonths: SubscriptionDurationMonths = payment.durationMonths === 6 || payment.durationMonths === 12
    ? payment.durationMonths
    : 1;
  await adminUpdateShopPlanForMonths(payment.shopId, targetPlan, durationMonths, customDb);

  return {
    success: true,
    processed: true,
    paymentId,
    shopId: payment.shopId,
    plan: targetPlan,
    durationMonths,
  };
}

export async function rejectSubscriptionPayment(
  paymentId: string,
  customDb?: AppDb
) {
  const db = customDb || (await getDb());
  const payment = await db
    .select({ id: subscriptionPayments.id })
    .from(subscriptionPayments)
    .where(eq(subscriptionPayments.id, paymentId))
    .get();

  if (!payment) {
    throw new Error("Paiement introuvable.");
  }

  const now = new Date();
  await db
    .update(subscriptionPayments)
    .set({
      status: "failed",
      updatedAt: now,
    })
    .where(eq(subscriptionPayments.id, paymentId));

  return { success: true, paymentId };
}

async function getRuntimeConfiguration(name: string) {
  try {
    const { env } = await getCloudflareContext({ async: true });
    const value = (env as unknown as Record<string, unknown>)[name];
    if (typeof value === "string" && value.trim()) return value.trim();
  } catch {
    // Server actions may run outside a Cloudflare request during local development.
  }
  return process.env[name]?.trim() || "";
}

async function getPay221ApiKey() {
  const apiKey = await getRuntimeConfiguration("ORVLABS_221_PAY_API_KEY");
  if (!apiKey) throw new Error("La clé API 221 Pay n’est pas encore configurée.");
  return apiKey;
}

async function getPay221WebhookSecret() {
  const secret = await getRuntimeConfiguration("ORVLABS_221_PAY_WEBHOOK_SECRET");
  if (!secret) throw new Error("Le secret de webhook 221 Pay n’est pas encore configuré.");
  return secret;
}

async function createPay221PaymentWithRetry(
  apiKey: string,
  idempotencyKey: string,
  payload: Record<string, string>
) {
  let response: Response | null = null;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      response = await fetch(`${PAY_221_API_URL}/v1/payments`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Idempotency-Key": idempotencyKey,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(15_000),
      });
      if (response.status < 500 || attempt === 1) return response;
    } catch {
      if (attempt === 1) return null;
    }
  }
  return response;
}

export function parsePay221WebhookEvent(input: unknown): Pay221WebhookEvent | null {
  if (!input || typeof input !== "object" || Array.isArray(input)) return null;
  const value = input as Record<string, unknown>;
  const isText = (item: unknown, max: number) => typeof item === "string" && item.length > 0 && item.length <= max;

  if (
    !isText(value.id, 200) ||
    !isText(value.type, 80) ||
    !isText(value.created_at, 60) ||
    typeof value.livemode !== "boolean" ||
    (value.object_type !== undefined && !isText(value.object_type, 40)) ||
    (value.object_id !== undefined && !isText(value.object_id, 200))
  ) {
    return null;
  }

  return {
    id: value.id as string,
    type: value.type as string,
    created_at: value.created_at as string,
    livemode: value.livemode,
    object_type: value.object_type as string | undefined,
    object_id: value.object_id as string | undefined,
  };
}

function parsePay221Payment(input: unknown): Pay221Payment | null {
  if (!input || typeof input !== "object" || Array.isArray(input)) return null;
  const root = input as Record<string, unknown>;
  const nested = root.data && typeof root.data === "object" && !Array.isArray(root.data)
    ? root.data as Record<string, unknown>
    : root;
  const isText = (item: unknown, max: number) => typeof item === "string" && item.length > 0 && item.length <= max;

  if (
    !isText(nested.id, 200) ||
    !isText(nested.status, 40) ||
    !(typeof nested.amount === "string" || typeof nested.amount === "number") ||
    !isText(nested.currency, 8) ||
    !isText(nested.rail, 40) ||
    !isText(nested.merchant_reference, 128) ||
    (nested.checkout_url !== undefined && !isText(nested.checkout_url, 2000))
  ) {
    return null;
  }

  return {
    id: nested.id as string,
    status: nested.status as string,
    amount: nested.amount as string | number,
    currency: nested.currency as string,
    rail: nested.rail as string,
    merchant_reference: nested.merchant_reference as string,
    checkout_url: nested.checkout_url as string | undefined,
  };
}

function parsePay221PaymentsList(input: unknown): Pay221PaymentsList | null {
  if (!input || typeof input !== "object" || Array.isArray(input)) return null;
  const root = input as Record<string, unknown>;
  if (!Array.isArray(root.data)) return null;
  const data = root.data.map(parsePay221Payment);
  if (data.some((payment) => !payment)) return null;
  return { data: data as Pay221Payment[] };
}

function parseXofAmount(value: string | number): number | null {
  const raw = String(value);
  if (!/^\d+$/.test(raw)) return null;
  const amount = Number(raw);
  return Number.isSafeInteger(amount) ? amount : null;
}

function getSafePay221CheckoutUrl(value: string | undefined) {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" ? url.toString() : null;
  } catch {
    return null;
  }
}

function normalizePay221PaymentStatus(value: string): Pay221PaymentStatus {
  const status = value.trim().toLowerCase();
  if (status === "confirmed") return "confirmed";
  if (status === "failed") return "failed";
  if (status === "expired") return "expired";
  if (["created", "pending"].includes(status)) return "pending";
  return "unknown";
}

function pay221PaymentMatchesSubscription(
  providerPayment: Pay221Payment,
  localPayment: { reference: string | null; amount: number; method: string; providerTransactionId?: string | null }
) {
  const expectedRail = localPayment.method === "wave" ? "sn_wave" : "sn_orange";
  return !(
    !localPayment.reference ||
    providerPayment.merchant_reference !== localPayment.reference ||
    parseXofAmount(providerPayment.amount) !== localPayment.amount ||
    providerPayment.currency !== "XOF" ||
    providerPayment.rail !== expectedRail ||
    (localPayment.providerTransactionId && localPayment.providerTransactionId !== providerPayment.id)
  );
}

async function savePay221PaymentId(paymentId: string, providerPaymentId: string, db: AppDb) {
  await db
    .update(subscriptionPayments)
    .set({ providerTransactionId: providerPaymentId, updatedAt: new Date() })
    .where(eq(subscriptionPayments.id, paymentId));
}

function verifyPay221WebhookSignature(
  timestamp: string | undefined,
  signature: string | undefined,
  rawBody: string,
  secret: string
) {
  if (!timestamp || !signature || !/^\d+$/.test(timestamp) || !/^v1=[a-f\d]{64}$/i.test(signature)) return false;
  const timestampSeconds = Number(timestamp);
  if (!Number.isSafeInteger(timestampSeconds) || Math.abs(Date.now() / 1000 - timestampSeconds) > 300) return false;

  const expected = `v1=${createHmac("sha256", secret).update(`${timestamp}.${rawBody}`).digest("hex")}`;
  const expectedBytes = Buffer.from(expected);
  const receivedBytes = Buffer.from(signature);
  return expectedBytes.length === receivedBytes.length && timingSafeEqual(expectedBytes, receivedBytes);
}

async function getPay221Payment(paymentId: string, apiKey: string) {
  const response = await fetch(`${PAY_221_API_URL}/v1/payments/${encodeURIComponent(paymentId)}`, {
    headers: { Authorization: `Bearer ${apiKey}`, Accept: "application/json" },
    signal: AbortSignal.timeout(10_000),
  });
  const payment = parsePay221Payment(await response.json().catch(() => null));
  if (!response.ok || !payment) {
    throw new Pay221WebhookError("Impossible de relire le paiement auprès de 221 Pay.", 503);
  }
  return payment;
}

async function findPay221PaymentByReference(reference: string, apiKey: string) {
  const url = new URL(`${PAY_221_API_URL}/v1/payments`);
  url.searchParams.set("q", reference);
  url.searchParams.set("limit", "20");
  const response = await fetch(url, {
    headers: { Authorization: `Bearer ${apiKey}`, Accept: "application/json" },
    signal: AbortSignal.timeout(10_000),
  });
  const result = parsePay221PaymentsList(await response.json().catch(() => null));
  if (!response.ok || !result) {
    throw new Error("Impossible de relire le paiement auprès de 221 Pay.");
  }
  return result.data.find((payment) => payment.merchant_reference === reference) ?? null;
}

async function markSubscriptionPaymentStatus(id: string, status: string, db: AppDb) {
  await db
    .update(subscriptionPayments)
    .set({ status, updatedAt: new Date() })
    .where(and(eq(subscriptionPayments.id, id), eq(subscriptionPayments.status, "pending")));
}

