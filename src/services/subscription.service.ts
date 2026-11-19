import { ulid } from "ulid";
import { randomBytes } from "node:crypto";
import { eq, and, desc, count, sql, like, or, inArray } from "drizzle-orm";
import { getDb, subscriptionPayments, platformSettings, shops, users, type AppDb } from "@/db";
import { adminUpdateShopPlan } from "./admin.service";
import { platformSettingsCache } from "@/lib/settings-cache";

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

  // Vérifier propriétaire boutique
  const shop = await db
    .select({ id: shops.id })
    .from(shops)
    .where(and(eq(shops.id, shopId), eq(shops.ownerId, sellerId)))
    .get();

  if (!shop) {
    throw new Error("Boutique introuvable ou accès refusé.");
  }

  const prices = await getSubscriptionPrices(db);
  const amount = plan === "pro_plus" ? prices.proPlusPriceXof : prices.proPriceXof;

  const id = ulid();
  const refCode = Buffer.from(randomBytes(4)).toString("hex").toUpperCase();
  const reference = `SUB-${refCode}`;
  const now = new Date();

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

  return {
    id,
    reference,
    amount,
    method,
    paymentUrl: `/espace/abonnement?paiement=${id}`,
  };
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

  const now = new Date();
  if (payment.status !== "paid") {
    await db
      .update(subscriptionPayments)
      .set({
        status: "paid",
        paidAt: now,
        updatedAt: now,
      })
      .where(eq(subscriptionPayments.id, paymentId));
  }

  const targetPlan = payment.plan === "pro_plus" ? "pro_plus" : "pro";
  await adminUpdateShopPlan(payment.shopId, targetPlan, durationDays, db);

  return {
    success: true,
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

