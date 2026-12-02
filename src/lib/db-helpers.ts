import { asc, inArray } from "drizzle-orm";
import { productImages, products, type AppDb } from "@/db";

const D1_IN_CHUNK_SIZE = 40;

export function chunkArray<T>(items: readonly T[], size = D1_IN_CHUNK_SIZE): T[][] {
  if (items.length === 0) return [];
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    chunks.push(items.slice(i, i + size));
  }
  return chunks;
}

/**
 * D1/SQLite limite le nombre de paramètres liés par requête (~100).
 * Cette fonction charge les images par tranches pour supporter 150+ produits (Pro+).
 */
export async function fetchProductImagesInChunks(
  db: AppDb,
  productIds: readonly string[]
): Promise<Array<typeof productImages.$inferSelect>> {
  const uniqueIds = Array.from(new Set(productIds.filter(Boolean)));
  if (uniqueIds.length === 0) return [];

  const chunks = chunkArray(uniqueIds, D1_IN_CHUNK_SIZE);
  const results = await Promise.all(
    chunks.map((chunk) =>
      db
        .select()
        .from(productImages)
        .where(inArray(productImages.productId, chunk))
        .orderBy(asc(productImages.position))
        .all()
    )
  );

  return results.flat();
}

export async function fetchProductsByIdsInChunks(
  db: AppDb,
  productIds: readonly string[]
): Promise<Array<typeof products.$inferSelect>> {
  const uniqueIds = Array.from(new Set(productIds.filter(Boolean)));
  if (uniqueIds.length === 0) return [];

  const chunks = chunkArray(uniqueIds, D1_IN_CHUNK_SIZE);
  const results = await Promise.all(
    chunks.map((chunk) =>
      db
        .select()
        .from(products)
        .where(inArray(products.id, chunk))
        .all()
    )
  );

  return results.flat();
}
