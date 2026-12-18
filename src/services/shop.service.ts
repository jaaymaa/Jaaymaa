import { ulid } from "ulid";
import { eq, and, desc, like, or, sql, gte, lt, isNull, inArray } from "drizzle-orm";
import { getDb, getMediaBucket, getRoutingKV, shops, products, productImages, orders, type AppDb } from "@/db";
import type { Shop, Product, ProductImage } from "@/types/schema";
import { getImageUrl } from "@/lib/images";
import { getEffectivePlan, getPhotoLimit, getVideoLimit } from "@/lib/plans";
import { parseDeliveryZones } from "@/lib/delivery-zones";
import { deleteR2KeysSafely, filterUnreferencedMediaKeys } from "@/lib/r2-cleanup";
import { fetchProductImagesInChunks } from "@/lib/db-helpers";
import { invalidateExplorerProductCache } from "@/lib/explorer-cache";
import { logSystemEvent } from "@/services/logger.service";
import { enforceShopProductLimit } from "@/services/product-limit.service";

export const SHOP_DELETION_GRACE_DAYS = 30;
const SHOP_DELETION_GRACE_MS = SHOP_DELETION_GRACE_DAYS * 24 * 60 * 60 * 1000;

function activeProPlusPriority() {
  return sql<number>`CASE WHEN ${and(
    eq(shops.plan, "pro_plus"),
    or(isNull(shops.planExpiresAt), gte(shops.planExpiresAt, new Date()))
  )} THEN 1 ELSE 0 END`;
}

export async function invalidateShopKvCache(slugOrId: string) {
  try {
    const kv = await getRoutingKV();
    if (!kv) return;
    const normalized = slugOrId.toLowerCase();
    await Promise.all([
      kv.delete(`shop:${normalized}`),
      kv.delete(`shop:v2:${normalized}`),
    ]);
  } catch {
    // Ignorer si indisponible
  }
}

export function normalizeShopRecord(
  s: typeof shops.$inferSelect,
  shopProducts: Product[] = []
): Shop {
  return {
    id: s.id,
    ownerId: s.ownerId,
    sellerId: s.ownerId,
    slug: s.slug,
    name: s.name,
    headline: s.headline,
    tagline: s.headline,
    area: s.area,
    quartier: s.area,
    description: s.description,
    category: s.category,
    themeColor: s.themeColor,
    whatsapp: s.whatsapp,
    waveNumber: s.waveNumber,
    wavePaymentLink: s.wavePaymentLink,
    orangeMoneyNumber: s.orangeMoneyNumber,
    acceptsCash: Boolean(s.acceptsCash),
    deliveryFee: s.deliveryFee,
    deliveryZones: parseDeliveryZones(s.deliveryZones) ?? [],
    deliveryNote: s.deliveryNote,
    logoUrl: s.logoUrl,
    logoKey: s.logoUrl,
    coverUrl: s.coverUrl,
    coverKey: s.coverUrl,
    facebookPixelId: s.facebookPixelId,
    tiktokPixelId: s.tiktokPixelId,
    rating: s.rating,
    featured: Boolean(s.featured),
    plan: s.plan,
    planExpiresAt: s.planExpiresAt,
    status: s.status as "DRAFT" | "ACTIVE" | "SUSPENDED",
    isPublished: s.status === "ACTIVE",
    isSuspended: s.status === "SUSPENDED",
    deletedAt: s.deletedAt ?? null,
    products: shopProducts,
    createdAt: s.createdAt,
    updatedAt: s.updatedAt,
  };
}

export async function getShopBySlug(
  slug: string,
  customDb?: AppDb
): Promise<Shop | null> {
  const normalizedSlug = slug.trim().toLowerCase();
  if (!normalizedSlug) return null;
  const cacheKey = `shop:v2:${normalizedSlug}`;
  let kv = null;

  if (!customDb) {
    try {
      kv = await getRoutingKV();
      if (kv) {
        const cached = (await kv.get(cacheKey, "json")) as Shop | null;
        const isCachedPlanExpired =
          (cached?.plan === "pro" || cached?.plan === "pro_plus") &&
          getEffectivePlan(cached.plan, cached.planExpiresAt) === "free";
        if (cached && cached.status === "ACTIVE" && !cached.deletedAt && !isCachedPlanExpired) {
          return cached;
        }
      }
    } catch {
      // Ignorer si cache miss ou erreur
    }
  }

  const db = customDb || (await getDb());
  const shopRecord = await db
    .select()
    .from(shops)
    .where(and(eq(sql`lower(${shops.slug})`, normalizedSlug), isNull(shops.deletedAt)))
    .get();

  if (!shopRecord) return null;

  await enforceShopProductLimit(db, shopRecord, { skipCacheInvalidation: Boolean(customDb) });

  // Récupérer les produits actifs
  const activeProducts = await db
    .select()
    .from(products)
    .where(
      and(
        eq(products.shopId, shopRecord.id),
        eq(products.status, "ACTIVE"),
        eq(products.moderationStatus, "NONE")
      )
    )
    .orderBy(products.position, desc(products.createdAt))
    .all();

  const productIds = activeProducts.map((p) => p.id);
  const allImages = await fetchProductImagesInChunks(db, productIds);

  const imagesByProduct = new Map<string, ProductImage[]>();
  for (const img of allImages) {
    const list = imagesByProduct.get(img.productId) || [];
    list.push({
      id: img.id,
      productId: img.productId,
      url: img.url,
      alt: img.alt,
      position: img.position,
    });
    imagesByProduct.set(img.productId, list);
  }

  const effectivePlan = getEffectivePlan(shopRecord.plan, shopRecord.planExpiresAt);
  const photoLimit = getPhotoLimit(effectivePlan);
  const videoLimit = getVideoLimit(effectivePlan);
  const mappedProducts: Product[] = activeProducts.map((p) => {
    const imgs = (imagesByProduct.get(p.id) || []).slice(0, photoLimit);
    const imageUrls = imgs
      .map((i) => getImageUrl(i.url))
      .filter((u): u is string => Boolean(u));
    const videoKey = videoLimit > 0 ? (p.videoKey ?? null) : null;
    const videoUrl = videoKey ? getImageUrl(videoKey) : null;

    return {
      id: p.id,
      shopId: p.shopId,
      name: p.name,
      description: p.description,
      price: p.price,
      stock: p.stock,
      position: p.position,
      status: p.status as "DRAFT" | "ACTIVE" | "ARCHIVED",
      isActive: p.status === "ACTIVE",
      images: imgs,
      imageUrl: imageUrls[0] ?? null,
      imageUrls,
      videoKey,
      videoUrl,
      optionsJson: p.optionsJson,
      createdAt: p.createdAt,
      updatedAt: p.updatedAt,
    };
  });

  const shopResult = normalizeShopRecord(shopRecord, mappedProducts);

  if (kv && !customDb && shopRecord.status === "ACTIVE") {
    try {
      const expiry = shopRecord.planExpiresAt?.getTime();
      const expiryTtl = expiry && expiry > Date.now()
        ? Math.max(1, Math.floor((expiry - Date.now()) / 1000))
        : 120;
      await kv.put(cacheKey, JSON.stringify(shopResult), { expirationTtl: Math.min(120, expiryTtl) });
    } catch {
      // Ignorer si échec d'écriture KV
    }
  }

  return shopResult;
}

export async function getShopById(
  id: string,
  customDb?: AppDb
): Promise<Shop | null> {
  const db = customDb || (await getDb());
  const shopRecord = await db.select().from(shops).where(eq(shops.id, id)).get();
  return shopRecord ? normalizeShopRecord(shopRecord) : null;
}

export async function promotePendingShopAsset(
  shopId: string,
  sellerId: string,
  assetType: "logos" | "covers",
  key: string | null | undefined
): Promise<string | null | undefined> {
  if (!key) return key;

  const shopPrefix = `shops/${shopId}/${assetType}/`;
  if (key.startsWith("shops/")) {
    if (!key.startsWith(shopPrefix)) {
      throw new Error("Ce fichier appartient à une autre boutique.");
    }
    return key;
  }
  if (!key.startsWith("pending/")) return key;

  const sellerPrefix = `pending/${sellerId}/${assetType}/`;
  if (!key.startsWith(sellerPrefix)) {
    throw new Error("Ce fichier temporaire n’appartient pas à cette boutique.");
  }

  const fileName = key.slice(sellerPrefix.length);
  if (!fileName || fileName.includes("/")) {
    throw new Error("La clé du fichier temporaire est invalide.");
  }

  const bucket = await getMediaBucket();
  const source = await bucket.get(key);
  if (!source) throw new Error("Le fichier temporaire est introuvable. Réimporte-le.");

  const destinationKey = `shops/${shopId}/${assetType}/${fileName}`;
  await bucket.put(destinationKey, source.body, {
    httpMetadata: source.httpMetadata,
    customMetadata: { ...(source.customMetadata ?? {}), shopId },
  });

  return destinationKey;
}

export async function getShopByOwner(
  ownerId: string,
  customDb?: AppDb
): Promise<Shop | null> {
  const db = customDb || (await getDb());
  const shopRecord = await db
    .select()
    .from(shops)
    .where(eq(shops.ownerId, ownerId))
    .get();

  if (!shopRecord) return null;

  if (
    shopRecord.deletedAt &&
    Date.now() - shopRecord.deletedAt.getTime() >= SHOP_DELETION_GRACE_MS
  ) {
    await hardDeleteShopAndAssets(shopRecord.id, db).catch(() => undefined);
    return null;
  }

  return normalizeShopRecord(shopRecord);
}

export async function listPublicShops(
  params?: { q?: string; category?: string },
  customDb?: AppDb
): Promise<Shop[]> {
  const db = customDb || (await getDb());
  const conditions = [eq(shops.status, "ACTIVE"), isNull(shops.deletedAt)];

  if (params?.q) {
    const term = `%${params.q.trim().toLowerCase()}%`;
    conditions.push(
      or(
        like(sql`lower(${shops.name})`, term),
        like(sql`lower(${shops.description})`, term),
        like(sql`lower(${shops.area})`, term)
      )!
    );
  }

  if (params?.category && params.category !== "Tous") {
    conditions.push(eq(shops.category, params.category));
  }

  const records = await db
    .select()
    .from(shops)
    .where(and(...conditions))
    .orderBy(desc(activeProPlusPriority()), desc(shops.featured), desc(shops.createdAt))
    .all();

  return records.map((s) => normalizeShopRecord(s));
}

export async function listPublicShopSlugs(
  customDb?: AppDb
): Promise<Array<{ slug: string; plan: string | null; planExpiresAt: Date | null; updatedAt: Date | null }>> {
  const db = customDb || (await getDb());
  return db
    .select({
      slug: shops.slug,
      plan: shops.plan,
      planExpiresAt: shops.planExpiresAt,
      updatedAt: shops.updatedAt,
    })
    .from(shops)
    .where(and(eq(shops.status, "ACTIVE"), isNull(shops.deletedAt)))
    .orderBy(desc(shops.updatedAt))
    .limit(10000)
    .all();
}

export async function exploreShops(
  params?: { q?: string; category?: string; page?: number; limit?: number },
  customDb?: AppDb
): Promise<{ items: Shop[]; hasNextPage: boolean; totalCount: number; totalPages: number }> {
  const db = customDb || (await getDb());
  const page = Math.max(1, params?.page || 1);
  const limit = Math.max(1, Math.min(50, params?.limit || 12));
  const offset = (page - 1) * limit;

  const conditions = [eq(shops.status, "ACTIVE"), isNull(shops.deletedAt)];

  if (params?.q) {
    const term = `%${params.q.trim().toLowerCase()}%`;
    conditions.push(
      or(
        like(sql`lower(${shops.name})`, term),
        like(sql`lower(${shops.description})`, term),
        like(sql`lower(${shops.area})`, term)
      )!
    );
  }

  if (params?.category && params.category !== "Tous") {
    conditions.push(eq(shops.category, params.category));
  }

  const [records, countRow] = await Promise.all([
    db
      .select({
        id: shops.id,
        slug: shops.slug,
        name: shops.name,
        headline: shops.headline,
        area: shops.area,
        description: shops.description,
        category: shops.category,
        themeColor: shops.themeColor,
        acceptsCash: shops.acceptsCash,
        deliveryFee: shops.deliveryFee,
        deliveryZones: shops.deliveryZones,
        deliveryNote: shops.deliveryNote,
        logoUrl: shops.logoUrl,
        coverUrl: shops.coverUrl,
        rating: shops.rating,
        featured: shops.featured,
        plan: shops.plan,
        planExpiresAt: shops.planExpiresAt,
        status: shops.status,
        createdAt: shops.createdAt,
        updatedAt: shops.updatedAt,
      })
      .from(shops)
      .where(and(...conditions))
      .orderBy(desc(activeProPlusPriority()), desc(shops.featured), desc(shops.createdAt))
      .limit(limit)
      .offset(offset)
      .all(),
    db
      .select({ total: sql<number>`count(*)` })
      .from(shops)
      .where(and(...conditions))
      .get(),
  ]);

  const totalCount = Number(countRow?.total ?? records.length);
  const totalPages = Math.max(1, Math.ceil(totalCount / limit));
  const hasNextPage = page < totalPages;
  const items: Shop[] = records.map((s) => ({
    id: s.id,
    slug: s.slug,
    name: s.name,
    headline: s.headline,
    tagline: s.headline,
    area: s.area,
    quartier: s.area,
    description: s.description,
    category: s.category,
    themeColor: s.themeColor,
    acceptsCash: Boolean(s.acceptsCash),
    deliveryFee: s.deliveryFee,
    deliveryZones: parseDeliveryZones(s.deliveryZones) ?? [],
    deliveryNote: s.deliveryNote,
    logoUrl: s.logoUrl,
    logoKey: s.logoUrl,
    coverUrl: s.coverUrl,
    coverKey: s.coverUrl,
    rating: s.rating,
    featured: Boolean(s.featured),
    plan: s.plan,
    planExpiresAt: s.planExpiresAt,
    status: s.status as "DRAFT" | "ACTIVE" | "SUSPENDED",
    isPublished: s.status === "ACTIVE",
    isSuspended: s.status === "SUSPENDED",
    createdAt: s.createdAt,
    updatedAt: s.updatedAt,
  }));

  return { items, hasNextPage, totalCount, totalPages };
}

export async function createShop(
  data: Record<string, unknown>,
  ownerId: string,
  customDb?: AppDb
): Promise<Shop> {
  const db = customDb || (await getDb());
  const id = ulid();
  const now = new Date();

  const newShopData = {
    id,
    ownerId,
    slug: String(data.slug),
    name: String(data.name),
    headline: typeof data.headline === "string" ? data.headline : "",
    area: typeof data.area === "string" ? data.area : "",
    description: typeof data.description === "string" ? data.description : "",
    category: typeof data.category === "string" ? data.category : null,
    themeColor: typeof data.themeColor === "string" ? data.themeColor : "#C8265A",
    whatsapp: typeof data.whatsapp === "string" ? data.whatsapp : null,
    waveNumber: typeof data.waveNumber === "string" ? data.waveNumber : null,
    wavePaymentLink: typeof data.wavePaymentLink === "string" ? data.wavePaymentLink : null,
    orangeMoneyNumber: typeof data.orangeMoneyNumber === "string" ? data.orangeMoneyNumber : null,
    acceptsCash: data.acceptsCash !== false,
    deliveryFee: typeof data.deliveryFee === "number" ? Math.max(0, Math.floor(data.deliveryFee)) : 0,
    deliveryZones: JSON.stringify(parseDeliveryZones(data.deliveryZones) ?? []),
    deliveryNote: typeof data.deliveryNote === "string" ? data.deliveryNote : null,
    logoUrl: typeof data.logoUrl === "string" ? data.logoUrl : null,
    coverUrl: typeof data.coverUrl === "string" ? data.coverUrl : null,
    facebookPixelId: typeof data.facebookPixelId === "string" ? data.facebookPixelId : null,
    tiktokPixelId: typeof data.tiktokPixelId === "string" ? data.tiktokPixelId : null,
    status: (data.status as "DRAFT" | "ACTIVE" | "SUSPENDED") || "ACTIVE",
    plan: "free",
    createdAt: now,
    updatedAt: now,
  };

  await db.insert(shops).values(newShopData);
  const created = await db.select().from(shops).where(eq(shops.id, id)).get();
  if (!created) throw new Error("Impossible de créer la boutique.");
  return normalizeShopRecord(created);
}

export async function updateShop(
  shopId: string,
  data: Record<string, unknown>,
  sellerId: string,
  customDb?: AppDb
): Promise<Shop> {
  const db = customDb || (await getDb());

  // Vérification stricte d'isolation propriétaire / boutique
  const existing = await db
    .select()
    .from(shops)
    .where(and(eq(shops.id, shopId), eq(shops.ownerId, sellerId)))
    .get();

  if (!existing) {
    throw new Error("Boutique introuvable ou vous n'avez pas l'autorisation de la modifier.");
  }

  const now = new Date();
  const updateData: Partial<typeof shops.$inferInsert> = {
    updatedAt: now,
  };

  if ("name" in data && typeof data.name === "string") updateData.name = data.name;
  if ("slug" in data && typeof data.slug === "string") updateData.slug = data.slug;
  if ("headline" in data && typeof data.headline === "string") updateData.headline = data.headline;
  if ("area" in data && typeof data.area === "string") updateData.area = data.area;
  if ("description" in data && typeof data.description === "string") updateData.description = data.description;
  if ("category" in data) updateData.category = (data.category as string) || null;
  if ("themeColor" in data && typeof data.themeColor === "string") updateData.themeColor = data.themeColor;
  if ("whatsapp" in data) updateData.whatsapp = (data.whatsapp as string) || null;
  if ("waveNumber" in data) updateData.waveNumber = (data.waveNumber as string) || null;
  if ("wavePaymentLink" in data) updateData.wavePaymentLink = (data.wavePaymentLink as string) || null;
  if ("orangeMoneyNumber" in data) updateData.orangeMoneyNumber = (data.orangeMoneyNumber as string) || null;
  if ("acceptsCash" in data) updateData.acceptsCash = Boolean(data.acceptsCash);
  if ("deliveryFee" in data && typeof data.deliveryFee === "number") updateData.deliveryFee = Math.max(0, Math.floor(data.deliveryFee));
  if ("deliveryZones" in data) {
    const zones = parseDeliveryZones(data.deliveryZones);
    if (!zones) throw new Error("Les zones de livraison sont invalides.");
    updateData.deliveryZones = JSON.stringify(zones);
  }
  if ("deliveryNote" in data) updateData.deliveryNote = (data.deliveryNote as string) || null;
  // Protection stricte : si la boutique est suspendue par l'administration
  // ou en cours de suppression (deletedAt), un vendeur ne peut pas la publier directement.
  if (existing.status === "SUSPENDED") {
    updateData.status = "SUSPENDED";
  } else if (existing.deletedAt) {
    updateData.status = "DRAFT";
  } else if ("status" in data && typeof data.status === "string") {
    updateData.status = data.status === "ACTIVE" ? "ACTIVE" : "DRAFT";
  }
  if ("logoUrl" in data) updateData.logoUrl = (data.logoUrl as string) || null;
  if ("coverUrl" in data) updateData.coverUrl = (data.coverUrl as string) || null;
  if ("facebookPixelId" in data) updateData.facebookPixelId = (data.facebookPixelId as string) || null;
  if ("tiktokPixelId" in data) updateData.tiktokPixelId = (data.tiktokPixelId as string) || null;

  await db.update(shops).set(updateData).where(eq(shops.id, shopId));
  const updated = await db.select().from(shops).where(eq(shops.id, shopId)).get();
  if (!updated) throw new Error("Boutique introuvable après mise à jour.");
  await invalidateShopKvCache(existing.slug);
  if (updated.slug !== existing.slug) {
    await invalidateShopKvCache(updated.slug);
  }

  const orphanShopMedia: Array<string | null | undefined> = [];
  if ("logoUrl" in data && existing.logoUrl !== updated.logoUrl) {
    orphanShopMedia.push(existing.logoUrl);
  }
  if ("coverUrl" in data && existing.coverUrl !== updated.coverUrl) {
    orphanShopMedia.push(existing.coverUrl);
  }
  if (orphanShopMedia.length > 0) {
    const safeToDelete = await filterUnreferencedMediaKeys(db, orphanShopMedia);
    await deleteR2KeysSafely(safeToDelete);
  }

  return normalizeShopRecord(updated);
}

/**
 * Programme la suppression d'une boutique par son propriétaire (délai de grâce de 30 jours).
 * La boutique est immédiatement mise hors ligne (DRAFT) et masquée du site public.
 */
export async function scheduleShopDeletion(
  shopId: string,
  sellerId: string,
  customDb?: AppDb
): Promise<Shop> {
  const db = customDb || (await getDb());
  const existing = await db
    .select()
    .from(shops)
    .where(and(eq(shops.id, shopId), eq(shops.ownerId, sellerId)))
    .get();

  if (!existing) {
    throw new Error("Boutique introuvable ou non autorisée.");
  }

  if (existing.deletedAt) {
    return normalizeShopRecord(existing);
  }

  const now = new Date();
  const nextStatus = existing.status === "SUSPENDED" ? "SUSPENDED" : "DRAFT";

  await db
    .update(shops)
    .set({
      deletedAt: now,
      status: nextStatus,
      updatedAt: now,
    })
    .where(eq(shops.id, shopId));

  const updated = await db.select().from(shops).where(eq(shops.id, shopId)).get();
  if (!updated) throw new Error("Boutique introuvable après mise à jour.");

  if (!customDb) {
    await invalidateShopKvCache(existing.slug);
    await invalidateExplorerProductCache();
    await logSystemEvent({
      level: "warn",
      category: "system",
      message: `Suppression boutique programmée (30j) : ${existing.name} (/${existing.slug})`,
      userId: sellerId,
      details: { shopId, slug: existing.slug },
    });
  }

  return normalizeShopRecord(updated);
}

/**
 * Annule la suppression programmée et réactive la boutique si les 30 jours ne sont pas écoulés.
 */
export async function reactivateDeletedShop(
  shopId: string,
  sellerId: string,
  customDb?: AppDb
): Promise<Shop> {
  const db = customDb || (await getDb());
  const existing = await db
    .select()
    .from(shops)
    .where(and(eq(shops.id, shopId), eq(shops.ownerId, sellerId)))
    .get();

  if (!existing) {
    throw new Error("Boutique introuvable ou non autorisée.");
  }

  if (!existing.deletedAt) {
    return normalizeShopRecord(existing);
  }

  const elapsedMs = Date.now() - existing.deletedAt.getTime();
  if (elapsedMs >= SHOP_DELETION_GRACE_MS) {
    await hardDeleteShopAndAssets(existing.id, db);
    throw new Error("Le délai de 30 jours est dépassé : cette boutique a été supprimée définitivement.");
  }

  const nextStatus = existing.status === "SUSPENDED" ? "SUSPENDED" : "ACTIVE";
  const now = new Date();

  await db
    .update(shops)
    .set({
      deletedAt: null,
      status: nextStatus,
      updatedAt: now,
    })
    .where(eq(shops.id, shopId));

  const updated = await db.select().from(shops).where(eq(shops.id, shopId)).get();
  if (!updated) throw new Error("Boutique introuvable après réactivation.");

  if (!customDb) {
    await invalidateShopKvCache(existing.slug);
    await invalidateExplorerProductCache();
    await logSystemEvent({
      level: "info",
      category: "system",
      message: `Boutique réactivée avant expiration des 30j : ${existing.name} (/${existing.slug})`,
      userId: sellerId,
      details: { shopId, slug: existing.slug },
    });
  }

  return normalizeShopRecord(updated);
}

/**
 * Supprime définitivement une boutique, ses commandes, produits, images, paiements et fichiers R2.
 */
export async function hardDeleteShopAndAssets(
  shopId: string,
  customDb?: AppDb
): Promise<{ slug: string; name: string } | null> {
  const db = customDb || (await getDb());
  const shop = await db.select().from(shops).where(eq(shops.id, shopId)).get();
  if (!shop) return null;

  const shopProducts = await db
    .select({ id: products.id, videoKey: products.videoKey })
    .from(products)
    .where(eq(products.shopId, shopId))
    .all();

  const productIds = shopProducts.map((p) => p.id);
  const allProductImages = productIds.length > 0
    ? await db
        .select({ url: productImages.url })
        .from(productImages)
        .where(inArray(productImages.productId, productIds))
        .all()
    : [];

  const productMediaKeys = [
    ...allProductImages.map((img) => img.url),
    ...shopProducts.map((p) => p.videoKey),
  ];

  // 1. Supprimer d'abord les commandes (order_items est supprimé en cascade via orderId)
  await db.delete(orders).where(eq(orders.shopId, shopId));

  // 2. Supprimer la boutique (cascade sur products -> product_images, subscription_payments, shop_visits)
  await db.delete(shops).where(eq(shops.id, shopId));

  // 3. Nettoyer les fichiers R2 (logo, cover, photos et vidéos de produits)
  const keysToDelete = await filterUnreferencedMediaKeys(db, [shop.logoUrl, shop.coverUrl, ...productMediaKeys]);
  if (keysToDelete.some(Boolean)) {
    await deleteR2KeysSafely(keysToDelete);
  }

  if (!customDb) {
    await invalidateShopKvCache(shop.slug);
    await invalidateExplorerProductCache();
  }

  return { slug: shop.slug, name: shop.name };
}

/**
 * Purge toutes les boutiques dont la suppression a été demandée il y a plus de 30 jours.
 */
export async function purgeExpiredDeletedShops(customDb?: AppDb): Promise<{ purgedCount: number }> {
  const db = customDb || (await getDb());
  const cutoff = new Date(Date.now() - SHOP_DELETION_GRACE_MS);

  const expiredShops = await db
    .select({ id: shops.id, name: shops.name, slug: shops.slug })
    .from(shops)
    .where(lt(shops.deletedAt, cutoff))
    .all();

  let purgedCount = 0;
  for (const expired of expiredShops) {
    try {
      await hardDeleteShopAndAssets(expired.id, db);
      purgedCount++;
      if (!customDb) {
        await logSystemEvent({
          level: "info",
          category: "system",
          message: `Boutique supprimée définitivement après 30 jours : ${expired.name} (/${expired.slug})`,
          details: { shopId: expired.id, slug: expired.slug },
        });
      }
    } catch (err) {
      if (!customDb) {
        await logSystemEvent({
          level: "error",
          category: "system",
          message: `Échec purge définitive boutique ${expired.slug}`,
          details: { shopId: expired.id, error: err instanceof Error ? err.message : String(err) },
        });
      }
    }
  }

  return { purgedCount };
}

