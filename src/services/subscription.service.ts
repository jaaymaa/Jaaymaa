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

const UNITECHPAY_API_URL = "https://api.unitech.sn/api.php";
const UNITECHPAY_TRANSACTION_API_URLS = ["https://api.unitech.sn/api", UNITECHPAY_API_URL] as const;

type UnitechPayResponse = {
  success?: boolean;
  message?: string;
  data?: {
    transaction_id?: number | string;
    reference?: string;
    payment_url?: string;
    amount?: number | string;
    status?: string;
  };
};

type UnitechPayWebhookEvent = {
  event: "payment_completed" | "payment_failed" | "payment_expired";
  rawEvent: string;
  reference: string;
  amount: number | string;
  status: string;
  signedAt?: number | string;
  signature?: string;
  transaction_id?: number | string;
};

type UnitechPayTransactionStatus = "paid" | "failed" | "expired" | "pending" | "unknown";

type UnitechPayTransaction = {
  reference: string | null;
  amount: number;
  status: UnitechPayTransactionStatus;
};

let webhookConfigured = false;
let webhookConfiguration: Promise<void> | null = null;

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

  const apiKey = await getUnitechPayApiKey();
  await ensureUnitechPayWebhookConfigured(apiKey);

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
  if (!/^7\d{8}$/.test(customerNumber)) {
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

  const successUrl = new URL("/espace/abonnement", frontendUrl);
  successUrl.searchParams.set("paiement", id);
  const cancelUrl = new URL("/espace/abonnement", frontendUrl);
  cancelUrl.searchParams.set("paiement", id);
  cancelUrl.searchParams.set("retour", "annule");

  const action = method === "wave" ? "create_wave_payment" : "create_orange_om";
  const payload = {
    amount,
    customer_number: customerNumber,
    description: `Jaaymaa ${plan === "pro_plus" ? "Pro+" : "Pro"} - ${shop.slug}`.slice(0, 120),
    callback_success: successUrl.toString(),
    callback_cancel: cancelUrl.toString(),
  };

  try {
    const response = await fetch(`${UNITECHPAY_API_URL}?action=${action}`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(20_000),
    });

    const result = (await response.json().catch(() => null)) as UnitechPayResponse | null;
    const paymentUrl = result?.data?.payment_url;
    const providerReference = result?.data?.reference;
    const transactionId = result?.data?.transaction_id;
    if (
      !response.ok ||
      result?.success !== true ||
      !paymentUrl ||
      !providerReference ||
      Number(result.data?.amount) !== amount
    ) {
      await markSubscriptionPaymentStatus(id, "failed", db);
      throw new Error("U‑NITech Pay n’a pas pu créer ce paiement. Réessayez.");
    }

    let safePaymentUrl: URL;
    try {
      safePaymentUrl = new URL(paymentUrl);
    } catch {
      await markSubscriptionPaymentStatus(id, "failed", db);
      throw new Error("Le lien de paiement reçu est invalide.");
    }
    if (safePaymentUrl.protocol !== "https:") {
      await markSubscriptionPaymentStatus(id, "failed", db);
      throw new Error("Le lien de paiement reçu est invalide.");
    }

    await db
      .update(subscriptionPayments)
      .set({
        reference: providerReference.slice(0, 200),
        providerTransactionId: transactionId === undefined ? null : String(transactionId).slice(0, 100),
        updatedAt: new Date(),
      })
      .where(eq(subscriptionPayments.id, id));

    return { id, reference: providerReference, amount, method, paymentUrl: safePaymentUrl.toString() };
  } catch (error) {
    await markSubscriptionPaymentStatus(id, "failed", db).catch(() => undefined);
    if (error instanceof Error && error.message.startsWith("U‑NITech Pay")) throw error;
    if (error instanceof Error && error.message.startsWith("Le lien de paiement")) throw error;
    throw new Error("Le service de paiement est momentanément indisponible. Réessayez.");
  }
}

export class UnitechPayWebhookError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number
  ) {
    super(message);
    this.name = "UnitechPayWebhookError";
  }
}

export async function handleUnitechPayWebhook(input: unknown, headerSignature?: string, rawBody?: string) {
  const event = parseUnitechPayWebhookEvent(input);
  if (!event) throw new UnitechPayWebhookError("Webhook U‑NITech Pay invalide.", 400);

  const apiKey = await getUnitechPayApiKey();
  const normalizedHeaderSignature = headerSignature?.trim();
  const signatureProvided = Boolean(event.signature || normalizedHeaderSignature);
  if (signatureProvided) {
    if (event.signedAt === undefined) {
      throw new UnitechPayWebhookError("Horodatage de webhook manquant.", 401);
    }
    const signedAtMs = Number(event.signedAt) * (String(event.signedAt).length <= 10 ? 1000 : 1);
    if (!Number.isFinite(signedAtMs) || Math.abs(Date.now() - signedAtMs) > 5 * 60_000) {
      throw new UnitechPayWebhookError("Webhook expiré ou horodatage invalide.", 401);
    }

    const canonicalPayload = [event.rawEvent, event.reference, String(event.amount), event.status, String(event.signedAt)].join("|");
    const bodySignatureValid = event.signature
      ? signatureMatches(createHmac("sha256", apiKey).update(canonicalPayload).digest(), event.signature)
      : false;
    const headerSignatureValid = rawBody && normalizedHeaderSignature
      ? signatureMatches(createHmac("sha256", apiKey).update(rawBody).digest(), normalizedHeaderSignature)
      : false;
    if (!bodySignatureValid && !headerSignatureValid) {
      throw new UnitechPayWebhookError("Signature du webhook invalide.", 401);
    }
  }

  if (event.event === "payment_completed" && !["completed", "paid", "success", "successful"].includes(event.status.toLowerCase())) {
    throw new UnitechPayWebhookError("Le statut ne correspond pas à un paiement réussi.", 400);
  }

  const db = await getDb();
  const payment = await db
    .select({
      id: subscriptionPayments.id,
      shopId: subscriptionPayments.shopId,
      reference: subscriptionPayments.reference,
      amount: subscriptionPayments.amount,
      providerTransactionId: subscriptionPayments.providerTransactionId,
      status: subscriptionPayments.status,
    })
    .from(subscriptionPayments)
    .where(eq(subscriptionPayments.reference, event.reference))
    .get();

  if (!payment) return { received: true, processed: false };
  if (Number(event.amount) !== payment.amount) {
    throw new UnitechPayWebhookError("Le montant du webhook ne correspond pas au paiement.", 400);
  }
  if (
    payment.providerTransactionId &&
    event.transaction_id !== undefined &&
    String(event.transaction_id) !== payment.providerTransactionId
  ) {
    throw new UnitechPayWebhookError("La transaction du webhook ne correspond pas au paiement.", 400);
  }

  if (!signatureProvided) {
    const providerTransaction = await getUnitechPayTransaction(event.reference, apiKey);
    if (providerTransaction.reference && providerTransaction.reference !== payment.reference) {
      throw new UnitechPayWebhookError("La référence du paiement ne correspond pas à UnitechPay.", 400);
    }
    if (providerTransaction.amount !== payment.amount) {
      throw new UnitechPayWebhookError("Le montant confirmé par UnitechPay ne correspond pas au paiement.", 400);
    }

    const expectedProviderStatus = event.event === "payment_completed"
      ? "paid"
      : event.event === "payment_failed" ? "failed" : "expired";
    if (providerTransaction.status === "pending" || providerTransaction.status === "unknown") {
      throw new UnitechPayWebhookError("UnitechPay n’a pas encore confirmé le statut final de cette transaction.", 503);
    }
    if (providerTransaction.status !== expectedProviderStatus) {
      throw new UnitechPayWebhookError("Le statut du webhook ne correspond pas à celui de la transaction UnitechPay.", 400);
    }
  }

  if (event.event === "payment_completed") {
    const result = await confirmSubscriptionPayment(payment.id);
    return { received: true, processed: result.processed };
  }

  const targetStatus = event.event === "payment_failed" ? "failed" : "expired";
  if (payment.status !== "pending") return { received: true, processed: false };
  await db
    .update(subscriptionPayments)
    .set({ status: targetStatus, updatedAt: new Date() })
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

  const apiKey = await getUnitechPayApiKey();
  const reference = result.payment.reference;
  if (!reference) throw new Error("Référence de paiement manquante.");
  const providerTransaction = await getUnitechPayTransaction(reference, apiKey);
  if (providerTransaction.reference && providerTransaction.reference !== reference) {
    throw new Error("La référence du paiement ne correspond pas à UnitechPay.");
  }
  if (providerTransaction.amount !== result.payment.amount) {
    throw new Error("Le montant confirmé par UnitechPay ne correspond pas au paiement.");
  }

  if (providerTransaction.status === "paid") {
    await confirmSubscriptionPayment(paymentId, db);
  } else if (providerTransaction.status === "failed" || providerTransaction.status === "expired") {
    await db
      .update(subscriptionPayments)
      .set({ status: providerTransaction.status, updatedAt: new Date() })
      .where(and(eq(subscriptionPayments.id, paymentId), eq(subscriptionPayments.status, "pending")));
  } else if (providerTransaction.status === "unknown") {
    throw new Error("Le statut de transaction renvoyé par UnitechPay est inconnu.");
  }

  return getSubscriptionPayment(paymentId, sellerId, db);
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

async function getUnitechPayApiKey() {
  const apiKey = await getRuntimeConfiguration("UNITECHPAY_API_KEY");
  if (!apiKey) throw new Error("Le paiement en ligne n’est pas encore configuré.");
  return apiKey;
}

async function ensureUnitechPayWebhookConfigured(apiKey: string) {
  if (webhookConfigured) return;
  if (!webhookConfiguration) webhookConfiguration = configureUnitechPayWebhook(apiKey);
  try {
    await webhookConfiguration;
    webhookConfigured = true;
  } finally {
    webhookConfiguration = null;
  }
}

async function configureUnitechPayWebhook(apiKey: string) {
  const webhookUrl = await getUnitechPayWebhookUrl();
  try {
    const response = await fetch(`${UNITECHPAY_API_URL}?action=configure_webhook`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        webhook_url: webhookUrl,
        events: ["payment_completed", "payment_failed", "payment_expired"],
      }),
      signal: AbortSignal.timeout(15_000),
    });
    const result = (await response.json().catch(() => null)) as { success?: boolean } | null;
    if (!response.ok || result?.success !== true) {
      throw new Error(`configuration refused (${response.status})`);
    }
  } catch {
    throw new Error("Impossible de préparer la confirmation automatique du paiement. Réessayez.");
  }
}

async function getUnitechPayWebhookUrl() {
  const configuredUrl = await getRuntimeConfiguration("UNITECHPAY_WEBHOOK_URL");
  const origin = await getRequestOrigin();
  const unifiedAppUrl = new URL("/api/subscriptions/unitechpay/webhook", origin).toString();
  let rawUrl = configuredUrl || unifiedAppUrl;
  if (configuredUrl) {
    try {
      const previousBackendUrl = new URL(configuredUrl);
      if (previousBackendUrl.pathname.replace(/\/+$/, "") === "/subscriptions/unitechpay/webhook") {
        rawUrl = unifiedAppUrl;
      }
    } catch {
      throw new Error("UNITECHPAY_WEBHOOK_URL doit être une URL HTTPS valide.");
    }
  }
  try {
    const url = new URL(rawUrl);
    const isLocalHost = ["localhost", "127.0.0.1", "::1"].includes(url.hostname);
    if (url.protocol !== "https:" && !(url.protocol === "http:" && isLocalHost)) {
      throw new Error("HTTPS required");
    }
    return url.toString();
  } catch {
    throw new Error("UNITECHPAY_WEBHOOK_URL doit être une URL HTTPS valide.");
  }
}

export function parseUnitechPayWebhookEvent(input: unknown): UnitechPayWebhookEvent | null {
  if (!input || typeof input !== "object" || Array.isArray(input)) return null;
  const value = input as Record<string, unknown>;
  const isText = (item: unknown, max: number) => typeof item === "string" && item.length > 0 && item.length <= max;
  const isAmount = (item: unknown) =>
    (typeof item === "number" && Number.isFinite(item)) || isText(item, 20);
  const isInteger = (item: unknown) => typeof item === "number" || isText(item, 30);
  const rawEvent = String(value.event ?? "");
  const event = rawEvent === "payment_success" || rawEvent === "payment_completed"
    ? "payment_completed"
    : rawEvent === "payment_failed" || rawEvent === "payment_failure"
      ? "payment_failed"
      : rawEvent === "payment_expired" ? "payment_expired" : null;
  const reference = value.reference ?? value.transaction_reference;
  const signedAt = value.signed_at ?? value.timestamp;

  if (
    !event ||
    !isText(reference, 200) ||
    !isAmount(value.amount) ||
    !isText(value.status, 40) ||
    (signedAt !== undefined && !isInteger(signedAt)) ||
    (value.signature !== undefined && (typeof value.signature !== "string" || !/^[a-f\d]{64}$/i.test(value.signature))) ||
    (value.transaction_id !== undefined && !isInteger(value.transaction_id))
  ) {
    return null;
  }

  return {
    event,
    rawEvent,
    reference: reference as string,
    amount: value.amount as number | string,
    status: value.status as string,
    signedAt: signedAt as number | string | undefined,
    signature: value.signature as string | undefined,
    transaction_id: value.transaction_id as number | string | undefined,
  };
}

export function parseUnitechPayTransactionResponse(input: unknown): UnitechPayTransaction | null {
  if (!input || typeof input !== "object" || Array.isArray(input)) return null;
  const response = input as Record<string, unknown>;
  if (response.success !== true || !response.data || typeof response.data !== "object" || Array.isArray(response.data)) return null;

  const data = response.data as Record<string, unknown>;
  const nestedTransaction = data.transaction;
  const transaction = nestedTransaction && typeof nestedTransaction === "object" && !Array.isArray(nestedTransaction)
    ? nestedTransaction as Record<string, unknown>
    : data;
  const rawAmount = transaction.amount ?? transaction.order_amount;
  const amount = typeof rawAmount === "number" ? rawAmount : Number(rawAmount);
  const status = normalizeUnitechPayTransactionStatus(transaction.status ?? transaction.payment_status);
  const rawReference = transaction.reference ?? transaction.transaction_reference;

  if (!Number.isFinite(amount) || status === "unknown") return null;

  return {
    reference: typeof rawReference === "string" && rawReference.trim() ? rawReference.trim() : null,
    amount,
    status,
  };
}

function normalizeUnitechPayTransactionStatus(value: unknown): UnitechPayTransactionStatus {
  const status = typeof value === "string" ? value.trim().toLowerCase() : "";
  if (["completed", "paid", "success", "successful", "succeeded"].includes(status)) return "paid";
  if (["failed", "failure", "declined", "rejected", "cancelled", "canceled"].includes(status)) return "failed";
  if (["expired", "timeout", "timed_out"].includes(status)) return "expired";
  if (["pending", "processing", "open", "initiated", "in_progress"].includes(status)) return "pending";
  return "unknown";
}

async function getUnitechPayTransaction(reference: string, apiKey: string): Promise<UnitechPayTransaction> {
  for (const apiUrl of UNITECHPAY_TRANSACTION_API_URLS) {
    try {
      const url = new URL(apiUrl);
      url.searchParams.set("action", "transaction");
      url.searchParams.set("reference", reference);
      const response = await fetch(url.toString(), {
        method: "GET",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          Accept: "application/json",
        },
        signal: AbortSignal.timeout(10_000),
      });
      const result = await response.json().catch(() => null);
      const transaction = parseUnitechPayTransactionResponse(result);
      if (response.ok && transaction) return transaction;
    } catch {
      // Try the other documented API route before reporting a verification failure.
    }
  }

  throw new UnitechPayWebhookError("Impossible de vérifier la transaction auprès d’UnitechPay.", 503);
}

function signatureMatches(expected: Buffer, receivedHex: string) {
  if (!/^[a-f\d]{64}$/i.test(receivedHex)) return false;
  const received = Buffer.from(receivedHex, "hex");
  return received.length === expected.length && timingSafeEqual(expected, received);
}

async function markSubscriptionPaymentStatus(id: string, status: string, db: AppDb) {
  await db
    .update(subscriptionPayments)
    .set({ status, updatedAt: new Date() })
    .where(and(eq(subscriptionPayments.id, id), eq(subscriptionPayments.status, "pending")));
}

