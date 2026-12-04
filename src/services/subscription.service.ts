import { ulid } from "ulid";
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { eq, and, desc, count, sql, like, or, inArray } from "drizzle-orm";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { getDb, subscriptionPayments, platformSettings, shops, users, type AppDb } from "@/db";
import { adminUpdateShopPlan } from "./admin.service";
import { platformSettingsCache } from "@/lib/settings-cache";
import { normalizePhone } from "@/lib/phone";
import { getRequestOrigin } from "@/lib/site-url";

const UNITECHPAY_API_URL = "https://api.unitech.sn/api.php";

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
  reference: string;
  amount: number | string;
  status: string;
  signed_at: number | string;
  signature?: string;
  transaction_id?: number | string;
};

let webhookConfigured = false;
let webhookConfiguration: Promise<void> | null = null;

export async function getSubscriptionPrices(customDb?: AppDb): Promise<{
  proPriceXof: number;
  proPlusPriceXof: number;
}> {
  if (!customDb) {
    const cached = platformSettingsCache.getPrices();
    if (cached) {
      return {
        proPriceXof: cached.proPriceXof,
        proPlusPriceXof: cached.proPlusPriceXof,
      };
    }
  }

  const db = customDb || (await getDb());
  const settings = await db
    .select({
      proPriceXof: platformSettings.proPriceXof,
      proPlusPriceXof: platformSettings.proPlusPriceXof,
    })
    .from(platformSettings)
    .where(eq(platformSettings.id, "global"))
    .get();

  const prices = {
    proPriceXof: settings?.proPriceXof ?? 1000,
    proPlusPriceXof: settings?.proPlusPriceXof ?? 10000,
  };

  if (!customDb) {
    platformSettingsCache.setPrices(prices);
  }

  return prices;
}

export async function createSubscriptionPaymentIntent(
  shopId: string,
  method: "wave" | "orange_money",
  plan: "pro" | "pro_plus",
  sellerId: string,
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
  const amount = plan === "pro_plus" ? prices.proPlusPriceXof : prices.proPriceXof;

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
  const signedAtMs = Number(event.signed_at) * (String(event.signed_at).length <= 10 ? 1000 : 1);
  if (!Number.isFinite(signedAtMs) || Math.abs(Date.now() - signedAtMs) > 5 * 60_000) {
    throw new UnitechPayWebhookError("Webhook expiré ou horodatage invalide.", 401);
  }

  const canonicalPayload = [event.event, event.reference, String(event.amount), event.status, String(event.signed_at)].join("|");
  const bodySignatureValid = event.signature
    ? signatureMatches(createHmac("sha256", apiKey).update(canonicalPayload).digest(), event.signature)
    : false;
  const headerSignatureValid = rawBody && headerSignature
    ? signatureMatches(createHmac("sha256", apiKey).update(rawBody).digest(), headerSignature)
    : false;
  if (!bodySignatureValid && !headerSignatureValid) {
    throw new UnitechPayWebhookError("Signature du webhook invalide.", 401);
  }

  if (event.event === "payment_completed" && !["completed", "paid"].includes(event.status.toLowerCase())) {
    throw new UnitechPayWebhookError("Le statut ne correspond pas à un paiement réussi.", 400);
  }

  const db = await getDb();
  const payment = await db
    .select({
      id: subscriptionPayments.id,
      shopId: subscriptionPayments.shopId,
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

  if (event.event === "payment_completed") {
    const result = await confirmSubscriptionPayment(payment.id, 30);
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
    currency: result.payment.currency,
    method: result.payment.method as "wave" | "orange_money",
    createdAt: result.payment.createdAt.toISOString(),
    paidAt: result.payment.paidAt ? result.payment.paidAt.toISOString() : null,
  };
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
  durationDays = 30,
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
      durationDays,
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
        durationDays,
      };
    }
    throw new Error("Le paiement a changé d’état. Actualisez puis réessayez.");
  }

  const targetPlan = payment.plan === "pro_plus" ? "pro_plus" : "pro";
  await adminUpdateShopPlan(payment.shopId, targetPlan, durationDays, customDb);

  return {
    success: true,
    processed: true,
    paymentId,
    shopId: payment.shopId,
    plan: targetPlan,
    durationDays,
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

function parseUnitechPayWebhookEvent(input: unknown): UnitechPayWebhookEvent | null {
  if (!input || typeof input !== "object" || Array.isArray(input)) return null;
  const value = input as Record<string, unknown>;
  const isText = (item: unknown, max: number) => typeof item === "string" && item.length > 0 && item.length <= max;
  const isAmount = (item: unknown) =>
    (typeof item === "number" && Number.isFinite(item)) || isText(item, 20);
  const isInteger = (item: unknown) => typeof item === "number" || isText(item, 30);

  if (
    !["payment_completed", "payment_failed", "payment_expired"].includes(String(value.event)) ||
    !isText(value.reference, 200) ||
    !isAmount(value.amount) ||
    !isText(value.status, 40) ||
    !isInteger(value.signed_at) ||
    (value.signature !== undefined && (typeof value.signature !== "string" || !/^[a-f\d]{64}$/i.test(value.signature))) ||
    (value.transaction_id !== undefined && !isInteger(value.transaction_id))
  ) {
    return null;
  }

  return {
    event: value.event as UnitechPayWebhookEvent["event"],
    reference: value.reference as string,
    amount: value.amount as number | string,
    status: value.status as string,
    signed_at: value.signed_at as number | string,
    signature: value.signature as string | undefined,
    transaction_id: value.transaction_id as number | string | undefined,
  };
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

