import { and, asc, desc, eq, gte, inArray, isNull, or, sql } from "drizzle-orm";
import { getRoutingKV, products, shops, type AppDb } from "@/db";
import { invalidateExplorerProductCache } from "@/lib/explorer-cache";
import { getEffectivePlan, getProductLimit } from "@/lib/plans";

export const FREE_PLAN_PRODUCT_LIMIT = getProductLimit("free");

type ShopPlanLimitTarget = {
  id: string;
  slug?: string | null;
  plan?: string | null;
  planExpiresAt?: number | string | Date | null;
};

/**
 * Ensures a shop never keeps more active products than its effective plan allows
 * (e.g. 10 when Pro/Pro+ expires back to Free). Excess active products are
 * deactivated to DRAFT so the seller can choose which ones stay active using
 * the existing product visibility switch.
 */
export async function enforceShopProductLimit(
  db: AppDb,
  shop: ShopPlanLimitTarget,
  options?: { skipCacheInvalidation?: boolean }
): Promise<number> {
  const effectivePlan = getEffectivePlan(shop.plan, shop.planExpiresAt);
  const limit = getProductLimit(effectivePlan);

  const activeRows = await db
    .select({ id: products.id })
    .from(products)
    .where(and(eq(products.shopId, shop.id), eq(products.status, "ACTIVE")))
    .orderBy(asc(products.position), desc(products.createdAt), asc(products.id))
    .all();

  if (activeRows.length <= limit) {
    return 0;
  }

  const excessIds = activeRows.slice(limit).map((row) => row.id);
  const now = new Date();

  for (let i = 0; i < excessIds.length; i += 50) {
    await db
      .update(products)
      .set({ status: "DRAFT", updatedAt: now })
      .where(and(eq(products.shopId, shop.id), inArray(products.id, excessIds.slice(i, i + 50))));
  }

  if (!options?.skipCacheInvalidation) {
    try {
      if (shop.slug) {
        const kv = await getRoutingKV();
        if (kv) {
          const normalizedSlug = shop.slug.toLowerCase();
          await Promise.all([
            kv.delete(`shop:${normalizedSlug}`),
            kv.delete(`shop:v2:${normalizedSlug}`),
          ]);
        }
      }
      await invalidateExplorerProductCache();
    } catch {
      // Cache invalidation is best-effort; D1 already reflects the deactivated status.
    }
  }

  return excessIds.length;
}

/**
 * SQL visibility guard for the public Market feed so expired Pro/Pro+ shops
 * immediately expose at most 10 products even before the seller opens their dashboard.
 */
export function planVisibleProductCondition() {
  const hasPaidEntitlements = and(
    inArray(shops.plan, ["pro", "pro_plus"]),
    or(isNull(shops.planExpiresAt), gte(shops.planExpiresAt, new Date()))
  )!;

  const productsBeforeCurrent = sql<number>`(
    SELECT COUNT(*)
    FROM products AS earlier_product
    WHERE earlier_product."shopId" = ${products.shopId}
      AND earlier_product.status = 'ACTIVE'
      AND earlier_product.moderation_status = 'NONE'
      AND (
        earlier_product.position < ${products.position}
        OR (earlier_product.position = ${products.position} AND earlier_product.created_at > ${products.createdAt})
        OR (
          earlier_product.position = ${products.position}
          AND earlier_product.created_at = ${products.createdAt}
          AND earlier_product.id < ${products.id}
        )
      )
  )`;

  return or(hasPaidEntitlements, sql<boolean>`${productsBeforeCurrent} < ${FREE_PLAN_PRODUCT_LIMIT}`)!;
}
