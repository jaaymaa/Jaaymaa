import { randomBytes } from "node:crypto";
import { ulid } from "ulid";
import { eq, and, desc, count, sum, sql, like, or, gte, lt, isNull, inArray, exists, notExists } from "drizzle-orm";
import { getDb, getRoutingKV, shops, products, productImages, orders, users, sessions, platformSettings, adminBroadcasts, orderItems, pushSubscriptions, subscriptionPayments, shopModerationEvents, type AppDb } from "@/db";
import { normalizePhone } from "@/lib/phone";
import { hashPassword } from "@/services/auth.service";
import {
  hardDeleteShopAndAssets,
  invalidateShopKvCache,
  SHOP_DELETION_GRACE_DAYS,
} from "@/services/shop.service";
import { invalidateExplorerProductCache } from "@/lib/explorer-cache";
import { deleteR2KeysSafely, filterUnreferencedMediaKeys } from "@/lib/r2-cleanup";
import { enforceShopProductLimit } from "@/services/product-limit.service";
import { getGoogleAnalyticsDashboard, getGoogleAnalyticsRealtime } from "@/services/google-analytics.service";
import { isPushConfigured } from "@/services/notification.service";
import { platformSettingsCache } from "@/lib/settings-cache";
import { isValidSubscriptionDiscount, type SubscriptionPlan } from "@/lib/subscription-pricing";

export function isUserAdmin(phone?: string | null): boolean {
  if (!phone) return false;
  const adminPhonesEnv = process.env.ADMIN_PHONES || "";
  const adminList = adminPhonesEnv
    .split(",")
    .map((p) => normalizePhone(p.trim()))
    .filter(Boolean);

  const normalizedUserPhone = normalizePhone(phone);
  return adminList.includes(normalizedUserPhone);
}

export async function verifyAdmin(phone: string): Promise<boolean> {
  return isUserAdmin(phone);
}

export async function getAdminSettings(customDb?: AppDb) {
  const db = customDb || (await getDb());
  const adminPhonesEnv = process.env.ADMIN_PHONES || "";
  const admins = adminPhonesEnv
    .split(",")
    .map((p) => p.trim())
    .filter(Boolean);

  let settings = await db
    .select()
    .from(platformSettings)
    .where(eq(platformSettings.id, "global"))
    .get();

  if (!settings) {
    const now = new Date();
    await db.insert(platformSettings).values({
      id: "global",
      explorerEnabled: true,
      maintenanceEnabled: false,
      proPriceXof: 1000,
      proPlusPriceXof: 10000,
      pro6MonthDiscountPercent: 0,
      pro12MonthDiscountPercent: 0,
      proPlus6MonthDiscountPercent: 0,
      proPlus12MonthDiscountPercent: 0,
      updatedAt: now,
    });
    settings = await db
      .select()
      .from(platformSettings)
      .where(eq(platformSettings.id, "global"))
      .get();
  }

  const [subscriptionCount] = await db.select({ count: count() }).from(pushSubscriptions);

  return {
    admins,
    pushSubscriptions: Number(subscriptionCount?.count || 0),
    push: { configured: isPushConfigured(), subject: process.env.VAPID_SUBJECT || null },
    databaseConnected: true,
    explorerEnabled: Boolean(settings?.explorerEnabled),
    maintenanceEnabled: Boolean(settings?.maintenanceEnabled),
    proPriceXof: settings?.proPriceXof ?? 1000,
    proPlusPriceXof: settings?.proPlusPriceXof ?? 10000,
    pro6MonthDiscountPercent: settings?.pro6MonthDiscountPercent ?? 0,
    pro12MonthDiscountPercent: settings?.pro12MonthDiscountPercent ?? 0,
    proPlus6MonthDiscountPercent: settings?.proPlus6MonthDiscountPercent ?? 0,
    proPlus12MonthDiscountPercent: settings?.proPlus12MonthDiscountPercent ?? 0,
  };
}

export async function getPublicFeatures(customDb?: AppDb): Promise<{
  explorerEnabled: boolean;
  maintenanceEnabled: boolean;
}> {
  if (!customDb) {
    const cached = platformSettingsCache.getFeatures();
    if (cached) {
      return {
        explorerEnabled: cached.explorerEnabled,
        maintenanceEnabled: cached.maintenanceEnabled,
      };
    }
  }

  try {
    const db = customDb || (await getDb());
    const settings = await db
      .select({
        explorerEnabled: platformSettings.explorerEnabled,
        maintenanceEnabled: platformSettings.maintenanceEnabled,
      })
      .from(platformSettings)
      .where(eq(platformSettings.id, "global"))
      .get();

    const result = {
      explorerEnabled: settings ? Boolean(settings.explorerEnabled) : true,
      maintenanceEnabled: settings ? Boolean(settings.maintenanceEnabled) : false,
    };

    if (!customDb) {
      platformSettingsCache.setFeatures(result);
      try {
        const kv = await getRoutingKV();
        if (kv) {
          await kv.put("platform:maintenance", result.maintenanceEnabled ? "1" : "0", { expirationTtl: 120 });
        }
      } catch {
        // Ignorer si KV indisponible
      }
    }

    return result;
  } catch {
    return { explorerEnabled: true, maintenanceEnabled: false };
  }
}

export async function getAdminOverview(customDb?: AppDb) {
  const db = customDb || (await getDb());

  const now = new Date();
  const [totalShopsRes] = await db.select({ count: count() }).from(shops);
  const [activeShopsRes] = await db.select({ count: count() }).from(shops).where(eq(shops.status, "ACTIVE"));
  const [draftShopsRes] = await db.select({ count: count() }).from(shops).where(eq(shops.status, "DRAFT"));
  const [suspendedShopsRes] = await db.select({ count: count() }).from(shops).where(eq(shops.status, "SUSPENDED"));
  const [planStats] = await db
    .select({
      proShops: sql<number>`count(case when ${and(
        eq(shops.plan, "pro"),
        or(isNull(shops.planExpiresAt), gte(shops.planExpiresAt, now))
      )} then 1 end)`,
      proPlusShops: sql<number>`count(case when ${and(
        eq(shops.plan, "pro_plus"),
        or(isNull(shops.planExpiresAt), gte(shops.planExpiresAt, now))
      )} then 1 end)`,
      expiredProShops: sql<number>`count(case when ${and(
        eq(shops.plan, "pro"),
        lt(shops.planExpiresAt, now)
      )} then 1 end)`,
      expiredProPlusShops: sql<number>`count(case when ${and(
        eq(shops.plan, "pro_plus"),
        lt(shops.planExpiresAt, now)
      )} then 1 end)`,
    })
    .from(shops)
    .all();
  const [pendingPaymentsRes] = await db
    .select({ count: count() })
    .from(subscriptionPayments)
    .where(eq(subscriptionPayments.status, "pending"));

  const startOfMonth = new Date();
  startOfMonth.setUTCDate(1);
  startOfMonth.setUTCHours(0, 0, 0, 0);

  const [saasTotalRes] = await db
    .select({
      total: sum(subscriptionPayments.amount),
      count: count(),
    })
    .from(subscriptionPayments)
    .where(eq(subscriptionPayments.status, "paid"));

  const [saasMonthRes] = await db
    .select({
      total: sum(subscriptionPayments.amount),
    })
    .from(subscriptionPayments)
    .where(
      and(
        eq(subscriptionPayments.status, "paid"),
        gte(subscriptionPayments.paidAt, startOfMonth)
      )
    );

  const [sellersRes] = await db.select({ count: count() }).from(users);
  const [activeProductsRes] = await db.select({ count: count() }).from(products).where(eq(products.status, "ACTIVE"));

  const [totalOrdersRes] = await db.select({ count: count() }).from(orders);
  const [newOrdersRes] = await db.select({ count: count() }).from(orders).where(eq(orders.status, "NEW"));
  const [paidOrdersRes] = await db.select({ count: count() }).from(orders).where(eq(orders.paymentStatus, "paid"));
  const [revenueRes] = await db.select({ total: sum(orders.total) }).from(orders).where(eq(orders.paymentStatus, "paid"));

  const startOfDay = new Date();
  startOfDay.setUTCHours(0, 0, 0, 0);
  const [todayOrdersRes] = await db.select({ count: count() }).from(orders).where(gte(orders.createdAt, startOfDay));
  const [todayRevenueRes] = await db
    .select({ total: sum(orders.total) })
    .from(orders)
    .where(and(eq(orders.paymentStatus, "paid"), gte(orders.createdAt, startOfDay)));

  const recentShops = await db
    .select({
      id: shops.id,
      name: shops.name,
      slug: shops.slug,
      plan: shops.plan,
      status: shops.status,
      createdAt: shops.createdAt,
    })
    .from(shops)
    .orderBy(desc(shops.createdAt))
    .limit(8)
    .all();

  return {
    metrics: {
      totalShops: totalShopsRes?.count || 0,
      activeShops: activeShopsRes?.count || 0,
      draftShops: draftShopsRes?.count || 0,
      suspendedShops: suspendedShopsRes?.count || 0,
      proShops: Number(planStats?.proShops || 0),
      proPlusShops: Number(planStats?.proPlusShops || 0),
      expiredProShops: Number(planStats?.expiredProShops || 0),
      expiredProPlusShops: Number(planStats?.expiredProPlusShops || 0),
      pendingPayments: pendingPaymentsRes?.count || 0,
      sellers: sellersRes?.count || 0,
      activeProducts: activeProductsRes?.count || 0,
      totalOrders: totalOrdersRes?.count || 0,
      newOrders: newOrdersRes?.count || 0,
      paidOrders: paidOrdersRes?.count || 0,
      revenue: Number(revenueRes?.total || 0),
      todayOrders: todayOrdersRes?.count || 0,
      revenueToday: Number(todayRevenueRes?.total || 0),
      saasRevenueTotal: Number(saasTotalRes?.total || 0),
      saasRevenueMonth: Number(saasMonthRes?.total || 0),
      saasPaidCount: saasTotalRes?.count || 0,
    },
    recentShops: recentShops.map((s) => ({
      id: s.id,
      name: s.name,
      slug: s.slug,
      plan: s.plan,
      status: s.status,
      createdAt: s.createdAt.toISOString(),
    })),
  };
}

export async function getAdminShops(
  params: { q?: string; status?: string; plan?: string; page?: number },
  customDb?: AppDb
) {
  const db = customDb || (await getDb());
  const page = Math.max(1, params.page || 1);
  const pageSize = 15;
  const offset = (page - 1) * pageSize;

  const conditions = [];
  if (params.q) {
    const term = `%${params.q.trim().toLowerCase()}%`;
    conditions.push(
      or(
        like(sql`lower(${shops.name})`, term),
        like(sql`lower(${shops.slug})`, term),
        like(sql`lower(${users.name})`, term),
        like(users.phone, term)
      )!
    );
  }
  if (params.status && params.status !== "ALL") {
    conditions.push(eq(shops.status, params.status));
  }
  if (params.plan && params.plan !== "ALL" && params.plan !== "all") {
    const now = new Date();
    if (params.plan === "expired") {
      conditions.push(
        and(
          or(eq(shops.plan, "pro"), eq(shops.plan, "pro_plus")),
          lt(shops.planExpiresAt, now)
        )!
      );
    } else if (params.plan === "pro" || params.plan === "pro_plus") {
      conditions.push(
        and(
          eq(shops.plan, params.plan),
          or(isNull(shops.planExpiresAt), gte(shops.planExpiresAt, now))
        )!
      );
    } else {
      conditions.push(eq(shops.plan, params.plan));
    }
  }

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

  const [[totalRes], shopRows] = await Promise.all([
    db
      .select({ count: count() })
      .from(shops)
      .leftJoin(users, eq(shops.ownerId, users.id))
      .where(whereClause),
    db
      .select({
        shop: {
          id: shops.id,
          name: shops.name,
          slug: shops.slug,
          logoUrl: shops.logoUrl,
          plan: shops.plan,
          planExpiresAt: shops.planExpiresAt,
          status: shops.status,
          createdAt: shops.createdAt,
          whatsapp: shops.whatsapp,
        },
        owner: {
          name: users.name,
          phone: users.phone,
        },
      })
      .from(shops)
      .leftJoin(users, eq(shops.ownerId, users.id))
      .where(whereClause)
      .orderBy(desc(shops.createdAt))
      .limit(pageSize)
      .offset(offset)
      .all(),
  ]);

  const total = totalRes?.count || 0;
  const totalPages = Math.ceil(total / pageSize) || 1;
  const shopIds = shopRows.map(({ shop }) => shop.id);
  const [productCounts, orderCounts] = shopIds.length
    ? await Promise.all([
        db
          .select({ shopId: products.shopId, count: count() })
          .from(products)
          .where(inArray(products.shopId, shopIds))
          .groupBy(products.shopId)
          .all(),
        db
          .select({ shopId: orders.shopId, count: count() })
          .from(orders)
          .where(inArray(orders.shopId, shopIds))
          .groupBy(orders.shopId)
          .all(),
      ])
    : [[], []];
  const productCountByShop = new Map(productCounts.map(({ shopId, count: total }) => [shopId, total]));
  const orderCountByShop = new Map(orderCounts.map(({ shopId, count: total }) => [shopId, total]));

  const items = shopRows.map(({ shop, owner }) => ({
    id: shop.id,
    name: shop.name,
    slug: shop.slug,
    logoUrl: shop.logoUrl,
    plan: shop.plan,
    planExpiresAt: shop.planExpiresAt ? shop.planExpiresAt.toISOString() : null,
    status: shop.status,
    createdAt: shop.createdAt.toISOString(),
    whatsapp: shop.whatsapp,
    owner: owner?.phone ? { name: owner.name, phone: owner.phone } : null,
    _count: {
      products: productCountByShop.get(shop.id) || 0,
      orders: orderCountByShop.get(shop.id) || 0,
    },
  }));

  return {
    items,
    total,
    page,
    pageSize,
    totalPages,
  };
}

export async function getAdminSubscriptions(
  params: { q?: string; plan?: string; page?: number },
  customDb?: AppDb
) {
  const db = customDb || (await getDb());
  const now = new Date();
  const [stats, pendingPaymentsStats, shopsPage] = await Promise.all([
    db
      .select({
        totalShops: count(),
        proShops: sql<number>`count(case when ${and(
          eq(shops.plan, "pro"),
          or(isNull(shops.planExpiresAt), gte(shops.planExpiresAt, now))
        )} then 1 end)`,
        proPlusShops: sql<number>`count(case when ${and(
          eq(shops.plan, "pro_plus"),
          or(isNull(shops.planExpiresAt), gte(shops.planExpiresAt, now))
        )} then 1 end)`,
        expiredProShops: sql<number>`count(case when ${and(
          eq(shops.plan, "pro"),
          lt(shops.planExpiresAt, now)
        )} then 1 end)`,
        expiredProPlusShops: sql<number>`count(case when ${and(
          eq(shops.plan, "pro_plus"),
          lt(shops.planExpiresAt, now)
        )} then 1 end)`,
      })
      .from(shops)
      .get(),
    db
      .select({ count: count() })
      .from(subscriptionPayments)
      .where(eq(subscriptionPayments.status, "pending"))
      .get(),
    getAdminShops(params, db),
  ]);

  return {
    metrics: {
      totalShops: stats?.totalShops || 0,
      proShops: stats?.proShops || 0,
      proPlusShops: stats?.proPlusShops || 0,
      expiredProShops: stats?.expiredProShops || 0,
      expiredProPlusShops: stats?.expiredProPlusShops || 0,
      pendingPayments: pendingPaymentsStats?.count || 0,
    },
    shops: shopsPage,
  };
}

export async function getAdminAccounts(
  params: { q?: string; hasShop?: string; page?: number },
  customDb?: AppDb
) {
  const db = customDb || (await getDb());
  const page = Math.max(1, params.page || 1);
  const pageSize = 20;
  const offset = (page - 1) * pageSize;

  const conditions = [];
  if (params.q) {
    const term = `%${params.q.trim().toLowerCase()}%`;
    conditions.push(or(like(sql`lower(${users.name})`, term), like(users.phone, term))!);
  }
  const hasShopQuery = db.select({ id: shops.id }).from(shops).where(eq(shops.ownerId, users.id));
  if (params.hasShop === "true") conditions.push(exists(hasShopQuery));
  if (params.hasShop === "false") conditions.push(notExists(hasShopQuery));

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;
  const [totalRes] = await db.select({ count: count() }).from(users).where(whereClause);
  const total = totalRes?.count || 0;
  const totalPages = Math.ceil(total / pageSize) || 1;

  const userRows = await db
    .select({
      id: users.id,
      name: users.name,
      phone: users.phone,
      createdAt: users.createdAt,
    })
    .from(users)
    .where(whereClause)
    .orderBy(desc(users.createdAt))
    .limit(pageSize)
    .offset(offset)
    .all();

  const items = await Promise.all(
    userRows.map(async (u) => {
      const [userShops, orderCountResult] = await Promise.all([
        db
          .select({
            id: shops.id,
            name: shops.name,
            slug: shops.slug,
            plan: shops.plan,
            status: shops.status,
          })
          .from(shops)
          .where(eq(shops.ownerId, u.id))
          .all(),
        db
          .select({ count: count() })
          .from(orders)
          .innerJoin(shops, eq(orders.shopId, shops.id))
          .where(eq(shops.ownerId, u.id))
          .get(),
      ]);
      return {
        id: u.id,
        name: u.name,
        phone: u.phone,
        createdAt: u.createdAt.toISOString(),
        shopCount: userShops.length,
        orderCount: orderCountResult?.count ?? 0,
        shops: userShops.map((s) => ({
          id: s.id,
          name: s.name,
          slug: s.slug,
          plan: s.plan,
          status: s.status,
        })),
      };
    })
  );

  return {
    items,
    total,
    page,
    pageSize,
    totalPages,
  };
}

export async function getAdminNotificationHistory(page = 1, customDb?: AppDb) {
  const db = customDb || (await getDb());
  const pageSize = 10;
  const offset = (page - 1) * pageSize;

  const [totalRes] = await db.select({ count: count() }).from(adminBroadcasts);
  const total = totalRes?.count || 0;
  const totalPages = Math.ceil(total / pageSize) || 1;

  const records = await db
    .select()
    .from(adminBroadcasts)
    .orderBy(desc(adminBroadcasts.createdAt))
    .limit(pageSize)
    .offset(offset)
    .all();

  return {
    items: records.map((r) => ({
      id: r.id,
      title: r.title,
      body: r.body,
      url: r.url,
      targetCount: r.targetCount,
      deliveredCount: r.deliveredCount,
      failedCount: r.failedCount,
      sentByPhone: r.sentByPhone,
      createdAt: r.createdAt.toISOString(),
    })),
    total,
    page,
    pageSize,
    totalPages,
  };
}

export async function getAdminAnalytics(days: 7 | 28 | 90 | 365) {
  return getGoogleAnalyticsDashboard(days);
}

export async function getAdminAnalyticsRealtime() {
  return getGoogleAnalyticsRealtime();
}

export async function setExplorerEnabled(enabled: boolean, customDb?: AppDb) {
  const db = customDb || (await getDb());
  await db
    .insert(platformSettings)
    .values({
      id: "global",
      explorerEnabled: enabled,
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: platformSettings.id,
      set: { explorerEnabled: enabled, updatedAt: new Date() },
    });
  platformSettingsCache.invalidateFeatures();
  return { explorerEnabled: enabled };
}

export async function setMaintenanceEnabled(enabled: boolean, customDb?: AppDb) {
  const db = customDb || (await getDb());
  await db
    .insert(platformSettings)
    .values({
      id: "global",
      maintenanceEnabled: enabled,
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: platformSettings.id,
      set: { maintenanceEnabled: enabled, updatedAt: new Date() },
    });
  platformSettingsCache.invalidateFeatures();
  try {
    const kv = await getRoutingKV();
    if (kv) {
      await kv.put("platform:maintenance", enabled ? "1" : "0", { expirationTtl: 120 });
    }
  } catch {
    // Ignorer si KV indisponible
  }
  return { maintenanceEnabled: enabled };
}

export async function setProPrice(amount: number, customDb?: AppDb) {
  const db = customDb || (await getDb());
  const clean = Math.max(0, Math.floor(amount));
  await db
    .insert(platformSettings)
    .values({
      id: "global",
      proPriceXof: clean,
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: platformSettings.id,
      set: { proPriceXof: clean, updatedAt: new Date() },
    });
  platformSettingsCache.invalidatePrices();
  return { proPriceXof: clean };
}

export async function setProPlusPrice(amount: number, customDb?: AppDb) {
  const db = customDb || (await getDb());
  const clean = Math.max(0, Math.floor(amount));
  await db
    .insert(platformSettings)
    .values({
      id: "global",
      proPlusPriceXof: clean,
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: platformSettings.id,
      set: { proPlusPriceXof: clean, updatedAt: new Date() },
    });
  platformSettingsCache.invalidatePrices();
  return { proPlusPriceXof: clean };
}

export async function setSubscriptionPlanSettings(
  plan: SubscriptionPlan,
  monthlyPrice: number,
  sixMonthDiscountPercent: number,
  twelveMonthDiscountPercent: number,
  customDb?: AppDb
) {
  if (!Number.isSafeInteger(monthlyPrice) || monthlyPrice < 1 || monthlyPrice > 100_000_000) {
    throw new Error("Le tarif mensuel doit être un montant entier compris entre 1 et 100 000 000 F.");
  }
  if (!isValidSubscriptionDiscount(sixMonthDiscountPercent) || !isValidSubscriptionDiscount(twelveMonthDiscountPercent)) {
    throw new Error("Les réductions doivent être comprises entre 0 et 90 %.");
  }

  const db = customDb || (await getDb());
  const now = new Date();
  const settings = plan === "pro_plus"
    ? {
        proPlusPriceXof: monthlyPrice,
        proPlus6MonthDiscountPercent: sixMonthDiscountPercent,
        proPlus12MonthDiscountPercent: twelveMonthDiscountPercent,
      }
    : {
        proPriceXof: monthlyPrice,
        pro6MonthDiscountPercent: sixMonthDiscountPercent,
        pro12MonthDiscountPercent: twelveMonthDiscountPercent,
      };

  await db
    .insert(platformSettings)
    .values({ id: "global", ...settings, updatedAt: now })
    .onConflictDoUpdate({
      target: platformSettings.id,
      set: { ...settings, updatedAt: now },
    });
  platformSettingsCache.invalidatePrices();
  return { plan, monthlyPrice, sixMonthDiscountPercent, twelveMonthDiscountPercent };
}

export async function adminUpdateShopPlan(
  shopId: string,
  plan: "free" | "pro" | "pro_plus",
  durationDays = 30,
  customDb?: AppDb
) {
  return updateShopPlanExpiry(
    shopId,
    plan,
    (start) => new Date(start.getTime() + durationDays * 24 * 60 * 60 * 1000),
    customDb
  );
}

export async function adminUpdateShopPlanForMonths(
  shopId: string,
  plan: SubscriptionPlan,
  durationMonths: 1 | 6 | 12,
  customDb?: AppDb
) {
  return updateShopPlanExpiry(shopId, plan, (start) => addCalendarMonths(start, durationMonths), customDb);
}

async function updateShopPlanExpiry(
  shopId: string,
  plan: "free" | SubscriptionPlan,
  calculateExpiry: (start: Date) => Date,
  customDb?: AppDb
) {
  const db = customDb || (await getDb());
  const currentShop = await db
    .select({ planExpiresAt: shops.planExpiresAt, slug: shops.slug })
    .from(shops)
    .where(eq(shops.id, shopId))
    .get();

  if (!currentShop) throw new Error("Boutique introuvable.");

  let expiresAt: Date | null = null;
  if (plan === "pro" || plan === "pro_plus") {
    const start = new Date(Math.max(Date.now(), currentShop.planExpiresAt?.getTime() ?? 0));
    expiresAt = calculateExpiry(start);
  }

  await db
    .update(shops)
    .set({
      plan,
      planExpiresAt: expiresAt,
      updatedAt: new Date(),
    })
    .where(eq(shops.id, shopId));

  await enforceShopProductLimit(
    db,
    { id: shopId, slug: currentShop.slug, plan, planExpiresAt: expiresAt },
    { skipCacheInvalidation: true }
  );

  if (!customDb) {
    await Promise.all([
      invalidateShopKvCache(currentShop.slug),
      invalidateExplorerProductCache(),
    ]);
  }

  return { success: true };
}

function addCalendarMonths(date: Date, months: number) {
  const result = new Date(date);
  const originalDay = result.getUTCDate();
  result.setUTCDate(1);
  result.setUTCMonth(result.getUTCMonth() + months);
  const lastDayOfTargetMonth = new Date(Date.UTC(result.getUTCFullYear(), result.getUTCMonth() + 1, 0)).getUTCDate();
  result.setUTCDate(Math.min(originalDay, lastDayOfTargetMonth));
  return result;
}

export async function adminUpdateShopStatus(
  shopId: string,
  status: "ACTIVE" | "SUSPENDED" | "DRAFT",
  customDb?: AppDb,
  actorUserId?: string,
) {
  const db = customDb || (await getDb());
  const currentShop = await db
    .select()
    .from(shops)
    .where(eq(shops.id, shopId))
    .get();

  if (!currentShop) throw new Error("Boutique introuvable.");

  if (status === "ACTIVE" && currentShop.deletedAt) {
    const gracePeriodMs = SHOP_DELETION_GRACE_DAYS * 24 * 60 * 60 * 1000;
    if (Date.now() - currentShop.deletedAt.getTime() >= gracePeriodMs) {
      await hardDeleteShopAndAssets(currentShop.id, db);
      if (!customDb) {
        await invalidateShopKvCache(currentShop.slug);
        await invalidateExplorerProductCache();
      }
      throw new Error("Le délai de réactivation de 30 jours est dépassé : cette boutique a été supprimée définitivement.");
    }
  }

  const statusChanged = currentShop.status !== status;
  const isReinstating = currentShop.status === "SUSPENDED" && status === "ACTIVE";

  await db
    .update(shops)
    .set({
      status,
      deletedAt: status === "ACTIVE" ? null : currentShop.deletedAt,
      moderationLevel: isReinstating ? 0 : currentShop.moderationLevel,
      updatedAt: new Date(),
    })
    .where(eq(shops.id, shopId));

  if (statusChanged && (isReinstating || status === "SUSPENDED")) {
    await db.insert(shopModerationEvents).values({
      id: ulid(),
      shopId,
      type: isReinstating ? "REINSTATED" : "SUSPENSION",
      level: isReinstating ? 0 : Number(currentShop.moderationLevel ?? 0),
      confirmedReportCount: 0,
      message: isReinstating
        ? "La boutique a été rétablie par l’administration. Le suivi des signalements repart à zéro."
        : "La boutique a été suspendue par l’administration.",
      createdAt: new Date(),
      createdBy: actorUserId ?? null,
    });
  }

  if (!customDb) {
    await invalidateShopKvCache(currentShop.slug);
    await invalidateExplorerProductCache();
  }

  return { success: true, slug: currentShop.slug, ownerId: currentShop.ownerId, statusChanged };
}

export async function getAdminProducts(
  params: { q?: string; status?: string; page?: number },
  customDb?: AppDb
) {
  const db = customDb || (await getDb());
  const page = Math.max(1, params.page || 1);
  const pageSize = 20;
  const offset = (page - 1) * pageSize;

  const conditions = [];
  if (params.q) {
    const term = `%${params.q.trim().toLowerCase()}%`;
    conditions.push(
      or(
        like(sql`lower(${products.name})`, term),
        like(sql`lower(${shops.name})`, term),
        like(sql`lower(${shops.slug})`, term)
      )!
    );
  }
  if (params.status === "SUSPECT") {
    conditions.push(eq(products.moderationStatus, "SUSPECT"));
  } else if (params.status === "BLOCKED_BY_ADMIN") {
    conditions.push(eq(products.moderationStatus, "BLOCKED_BY_ADMIN"));
  } else if (params.status && ["ACTIVE", "DRAFT", "ARCHIVED"].includes(params.status)) {
    conditions.push(eq(products.status, params.status));
  }

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

  const [[totalRes], [suspectRes], rows] = await Promise.all([
    db
      .select({ count: count() })
      .from(products)
      .innerJoin(shops, eq(products.shopId, shops.id))
      .where(whereClause),
    db
      .select({ count: count() })
      .from(products)
      .where(eq(products.moderationStatus, "SUSPECT")),
    db
      .select({
        product: products,
        shop: {
          id: shops.id,
          name: shops.name,
          slug: shops.slug,
          status: shops.status,
        },
      })
      .from(products)
      .innerJoin(shops, eq(products.shopId, shops.id))
      .where(whereClause)
      .orderBy(
        sql`CASE WHEN ${products.moderationStatus} = 'SUSPECT' THEN 0 ELSE 1 END`,
        desc(products.moderatedAt),
        desc(products.createdAt)
      )
      .limit(pageSize)
      .offset(offset)
      .all(),
  ]);

  const total = totalRes?.count || 0;
  const totalPages = Math.ceil(total / pageSize) || 1;
  const productIds = rows.map(({ product }) => product.id);
  const images = productIds.length
    ? await db
        .select({
          productId: productImages.productId,
          url: productImages.url,
          position: productImages.position,
        })
        .from(productImages)
        .where(inArray(productImages.productId, productIds))
        .all()
    : [];

  const firstImageMap = new Map<string, string>();
  for (const img of images.sort((a, b) => a.position - b.position)) {
    if (!firstImageMap.has(img.productId)) {
      firstImageMap.set(img.productId, img.url);
    }
  }

  return {
    items: rows.map(({ product, shop }) => ({
      id: product.id,
      name: product.name,
      price: product.price,
      stock: product.stock,
      status: product.status,
      moderationStatus: product.moderationStatus,
      moderationReason: product.moderationReason ?? null,
      moderatedAt: product.moderatedAt ? product.moderatedAt.toISOString() : null,
      createdAt: product.createdAt.toISOString(),
      imageUrl: firstImageMap.get(product.id) ?? null,
      shop,
    })),
    total,
    suspectCount: Number(suspectRes?.count || 0),
    page,
    pageSize,
    totalPages,
  };
}

export async function adminUpdateProductStatus(
  productId: string,
  status: "ACTIVE" | "ARCHIVED",
  customDb?: AppDb
) {
  const db = customDb || (await getDb());
  const row = await db
    .select({
      id: products.id,
      name: products.name,
      shopSlug: shops.slug,
    })
    .from(products)
    .innerJoin(shops, eq(products.shopId, shops.id))
    .where(eq(products.id, productId))
    .get();

  if (!row) throw new Error("Produit introuvable.");

  const now = new Date();
  await db
    .update(products)
    .set({
      status,
      moderationStatus: status === "ACTIVE" ? "NONE" : "BLOCKED_BY_ADMIN",
      moderationReason: status === "ACTIVE" ? null : "Désactivé par l’administration",
      moderatedAt: now,
      updatedAt: now,
    })
    .where(eq(products.id, productId));

  if (!customDb) {
    await Promise.all([
      invalidateShopKvCache(row.shopSlug),
      invalidateExplorerProductCache(),
    ]);
  }

  return { success: true, shopSlug: row.shopSlug, productName: row.name };
}

export async function adminDeleteProduct(
  productId: string,
  customDb?: AppDb
) {
  const db = customDb || (await getDb());
  const row = await db
    .select({
      id: products.id,
      name: products.name,
      videoKey: products.videoKey,
      shopSlug: shops.slug,
    })
    .from(products)
    .innerJoin(shops, eq(products.shopId, shops.id))
    .where(eq(products.id, productId))
    .get();

  if (!row) throw new Error("Produit introuvable.");

  const hasOrderHistory = await db
    .select({ id: orderItems.id })
    .from(orderItems)
    .where(eq(orderItems.productId, productId))
    .limit(1)
    .get();

  let deletedCompletely = false;
  let mediaKeysToDelete: Array<string | null | undefined> = [];

  if (hasOrderHistory) {
    const now = new Date();
    await db
      .update(products)
      .set({
        status: "ARCHIVED",
        moderationStatus: "BLOCKED_BY_ADMIN",
        moderationReason: "Supprimé par l’administration",
        moderatedAt: now,
        updatedAt: now,
      })
      .where(eq(products.id, productId));
  } else {
    const existingImages = await db
      .select({ url: productImages.url })
      .from(productImages)
      .where(eq(productImages.productId, productId))
      .all();
    mediaKeysToDelete = [...existingImages.map((img) => img.url), row.videoKey];

    await db.delete(productImages).where(eq(productImages.productId, productId));
    await db.delete(products).where(eq(products.id, productId));
    deletedCompletely = true;
  }

  if (!customDb) {
    await Promise.all([
      invalidateShopKvCache(row.shopSlug),
      invalidateExplorerProductCache(),
    ]);
    if (mediaKeysToDelete.length > 0) {
      const safeToDelete = await filterUnreferencedMediaKeys(db, mediaKeysToDelete);
      await deleteR2KeysSafely(safeToDelete);
    }
  }

  return {
    success: true,
    shopSlug: row.shopSlug,
    productName: row.name,
    deletedCompletely,
  };
}

export async function adminDeleteShop(shopId: string, customDb?: AppDb) {
  const db = customDb || (await getDb());
  const shop = await db.select().from(shops).where(eq(shops.id, shopId)).get();
  if (!shop) throw new Error("Boutique introuvable.");

  const [orderRes] = await db
    .select({ count: count() })
    .from(orders)
    .where(eq(orders.shopId, shopId));

  if ((orderRes?.count || 0) > 0) {
    throw new Error("Impossible de supprimer une boutique qui possède déjà des commandes. Utilisez plutôt la suspension.");
  }

  await db.delete(shops).where(eq(shops.id, shopId));
  if (!customDb) {
    await invalidateShopKvCache(shop.slug);
  }
  return { success: true, slug: shop.slug, name: shop.name };
}

export async function adminDeleteAccount(userId: string, customDb?: AppDb) {
  const db = customDb || (await getDb());
  const user = await db
    .select({ id: users.id, phone: users.phone, name: users.name })
    .from(users)
    .where(eq(users.id, userId))
    .get();

  if (!user) throw new Error("Compte introuvable.");
  if (isUserAdmin(user.phone)) {
    throw new Error("Impossible de supprimer un compte administrateur.");
  }

  const [shopRes] = await db
    .select({ count: count() })
    .from(shops)
    .where(eq(shops.ownerId, userId));

  if ((shopRes?.count || 0) > 0) {
    throw new Error("Ce compte possède encore une ou plusieurs boutiques. Supprimez d’abord ses boutiques vides.");
  }

  await db.delete(users).where(eq(users.id, userId));
  return { success: true, phone: user.phone, name: user.name };
}

export async function adminResetUserPassword(userId: string, customDb?: AppDb) {
  const db = customDb || (await getDb());
  const user = await db
    .select({ id: users.id, phone: users.phone, name: users.name })
    .from(users)
    .where(eq(users.id, userId))
    .get();

  if (!user) throw new Error("Compte introuvable.");
  if (isUserAdmin(user.phone)) {
    throw new Error("Impossible de réinitialiser le mot de passe d’un compte administrateur depuis ici.");
  }

  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = randomBytes(10);
  let tempPassword = "";
  for (let i = 0; i < 10; i++) {
    tempPassword += alphabet[bytes[i] % alphabet.length];
  }

  const now = new Date();
  await db
    .update(users)
    .set({ passwordHash: hashPassword(tempPassword), updatedAt: now })
    .where(eq(users.id, userId));

  // Révoquer les sessions actives pour forcer l'usage du nouveau mot de passe
  await db
    .update(sessions)
    .set({ revokedAt: now })
    .where(eq(sessions.userId, userId));

  return { success: true, tempPassword, phone: user.phone, name: user.name };
}
