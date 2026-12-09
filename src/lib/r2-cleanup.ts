import { inArray, or } from "drizzle-orm";
import { getMediaBucket, productImages, products, shops, type AppDb } from "@/db";

const UPLOAD_KEY_PREFIXES = ["logos/", "covers/", "products/", "misc/", "shops/", "pending/"];

export function isManagedR2Key(value: string | null | undefined): value is string {
  if (!value) return false;
  const trimmed = value.trim();
  if (!trimmed || trimmed.startsWith("http://") || trimmed.startsWith("https://") || trimmed.startsWith("/") || trimmed.startsWith("data:")) {
    return false;
  }
  return UPLOAD_KEY_PREFIXES.some((prefix) => trimmed.startsWith(prefix));
}

/** Exclut les clés R2 encore référencées par un produit, une vidéo, un logo ou une couverture. */
export async function filterUnreferencedMediaKeys(
  db: AppDb,
  candidateKeys: Array<string | null | undefined>
): Promise<string[]> {
  const uniqueKeys = Array.from(new Set(candidateKeys.filter(isManagedR2Key)));
  if (uniqueKeys.length === 0) return [];

  const [usedImages, usedVideos, usedShopMedia] = await Promise.all([
    db
      .select({ url: productImages.url })
      .from(productImages)
      .where(inArray(productImages.url, uniqueKeys))
      .all(),
    db
      .select({ videoKey: products.videoKey })
      .from(products)
      .where(inArray(products.videoKey, uniqueKeys))
      .all(),
    db
      .select({ logoUrl: shops.logoUrl, coverUrl: shops.coverUrl })
      .from(shops)
      .where(or(inArray(shops.logoUrl, uniqueKeys), inArray(shops.coverUrl, uniqueKeys)))
      .all(),
  ]);

  const stillReferenced = new Set<string>([
    ...usedImages.map((row) => row.url),
    ...usedVideos.map((row) => row.videoKey).filter((k): k is string => Boolean(k)),
    ...usedShopMedia.flatMap((row) => [row.logoUrl, row.coverUrl].filter((key): key is string => Boolean(key))),
  ]);

  return uniqueKeys.filter((key) => !stillReferenced.has(key));
}

/**
 * Supprime les anciens fichiers devenus orphelins sur Cloudflare R2.
 * Échoue silencieusement si le binding R2 n'est pas présent (tests, dev local).
 */
export async function deleteR2KeysSafely(keys: Array<string | null | undefined>): Promise<void> {
  const uniqueKeys = Array.from(new Set(keys.filter(isManagedR2Key)));
  if (uniqueKeys.length === 0) return;

  try {
    const bucket = await getMediaBucket();
    await bucket.delete(uniqueKeys);
  } catch {
    // Ne jamais bloquer une mise à jour/suppression métier si R2 est indisponible
  }
}
