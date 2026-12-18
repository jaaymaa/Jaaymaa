import { ulid } from "ulid";
import { eq, and, asc, desc, like, or, sql, gte, isNull } from "drizzle-orm";
import { getDb, getRoutingKV, products, productImages, orderItems, shops, type AppDb } from "@/db";
import type { Product, ProductModerationStatus, Shop } from "@/types/schema";
import { getImageUrl } from "@/lib/images";
import { parseDeliveryZones } from "@/lib/delivery-zones";
import { canActivateProduct, getEffectivePlan, getPhotoLimit, getVideoLimit } from "@/lib/plans";
import { deleteR2KeysSafely, filterUnreferencedMediaKeys } from "@/lib/r2-cleanup";
import { fetchProductImagesInChunks } from "@/lib/db-helpers";
import { invalidateExplorerProductCache } from "@/lib/explorer-cache";
import {
  enforceShopProductLimit,
  planVisibleProductCondition,
} from "@/services/product-limit.service";

function activeProPlusPriority() {
  return sql<number>`CASE WHEN ${and(
    eq(shops.plan, "pro_plus"),
    or(isNull(shops.planExpiresAt), gte(shops.planExpiresAt, new Date()))
  )} THEN 1 ELSE 0 END`;
}

async function invalidateShopCacheByShopId(shopId: string, customDb?: AppDb) {
  try {
    const db = customDb || (await getDb());
    const shop = await db.select({ slug: shops.slug }).from(shops).where(eq(shops.id, shopId)).get();
    if (shop?.slug) {
      const kv = await getRoutingKV();
      if (kv) {
        const normalizedSlug = shop.slug.toLowerCase();
        await Promise.all([
          kv.delete(`shop:${normalizedSlug}`),
          kv.delete(`shop:v2:${normalizedSlug}`),
        ]);
      }
    }
    if (!customDb) {
      await invalidateExplorerProductCache();
    }
  } catch {
    // Ignorer si indisponible
  }
}

export async function listProductsByShop(
  shopId: string,
  customDb?: AppDb
): Promise<Product[]> {
  const db = customDb || (await getDb());

  const shop = await db
    .select({
      id: shops.id,
      slug: shops.slug,
      plan: shops.plan,
      planExpiresAt: shops.planExpiresAt,
    })
    .from(shops)
    .where(eq(shops.id, shopId))
    .get();
  if (shop) {
    await enforceShopProductLimit(db, shop, { skipCacheInvalidation: Boolean(customDb) });
  }

  const productList = await db
    .select()
    .from(products)
    .where(eq(products.shopId, shopId))
    .orderBy(products.position, desc(products.createdAt))
    .all();

  const productIds = productList.map((p) => p.id);
  const allImages = await fetchProductImagesInChunks(db, productIds);

  const imagesByProduct = new Map<string, typeof allImages>();
  for (const img of allImages) {
    const list = imagesByProduct.get(img.productId) || [];
    list.push(img);
    imagesByProduct.set(img.productId, list);
  }

  return productList.map((p) => {
    const imgs = imagesByProduct.get(p.id) || [];
    const imageUrls = imgs
      .map((i) => getImageUrl(i.url))
      .filter((u): u is string => Boolean(u));

    return {
      id: p.id,
      shopId: p.shopId,
      name: p.name,
      description: p.description,
      price: p.price,
      stock: p.stock,
      position: p.position,
      status: p.status as "DRAFT" | "ACTIVE" | "ARCHIVED",
      moderationStatus: (p.moderationStatus ?? "NONE") as ProductModerationStatus,
      moderationReason: p.moderationReason ?? null,
      moderatedAt: p.moderatedAt ?? null,
      isActive: p.status === "ACTIVE",
      images: imgs.map((i) => ({
        id: i.id,
        productId: i.productId,
        url: i.url,
        alt: i.alt,
        position: i.position,
      })),
      imageUrl: imageUrls[0] ?? null,
      imageUrls,
      videoKey: p.videoKey ?? null,
      videoUrl: p.videoKey ? getImageUrl(p.videoKey) : null,
      optionsJson: p.optionsJson,
      createdAt: p.createdAt,
      updatedAt: p.updatedAt,
    };
  });
}

export async function getProductById(
  id: string,
  customDb?: AppDb
): Promise<Product | null> {
  const db = customDb || (await getDb());
  const p = await db.select().from(products).where(eq(products.id, id)).get();
  if (!p) return null;

  const imgs = await db
    .select()
    .from(productImages)
    .where(eq(productImages.productId, p.id))
    .orderBy(productImages.position)
    .all();

  const imageUrls = imgs
    .map((i) => getImageUrl(i.url))
    .filter((u): u is string => Boolean(u));

  return {
    id: p.id,
    shopId: p.shopId,
    name: p.name,
    description: p.description,
    price: p.price,
    stock: p.stock,
    position: p.position,
    status: p.status as "DRAFT" | "ACTIVE" | "ARCHIVED",
    moderationStatus: (p.moderationStatus ?? "NONE") as ProductModerationStatus,
    moderationReason: p.moderationReason ?? null,
    moderatedAt: p.moderatedAt ?? null,
    isActive: p.status === "ACTIVE",
    images: imgs.map((i) => ({
      id: i.id,
      productId: i.productId,
      url: i.url,
      alt: i.alt,
      position: i.position,
    })),
    imageUrl: imageUrls[0] ?? null,
    imageUrls,
    videoKey: p.videoKey ?? null,
    videoUrl: p.videoKey ? getImageUrl(p.videoKey) : null,
    optionsJson: p.optionsJson,
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
  };
}

export async function getPublicProductByShopSlug(
  shopSlug: string,
  productId: string,
  customDb?: AppDb
): Promise<Product | null> {
  const db = customDb || (await getDb());

  const shop = await db
    .select({
      id: shops.id,
      slug: shops.slug,
      plan: shops.plan,
      planExpiresAt: shops.planExpiresAt,
    })
    .from(shops)
    .where(eq(shops.slug, shopSlug))
    .get();
  if (!shop) return null;
  await enforceShopProductLimit(db, shop, { skipCacheInvalidation: Boolean(customDb) });

  const p = await db
    .select()
    .from(products)
    .where(
      and(
        eq(products.id, productId),
        eq(products.shopId, shop.id),
        eq(products.status, "ACTIVE"),
        eq(products.moderationStatus, "NONE")
      )
    )
    .get();

  if (!p) return null;

  const imgs = await db
    .select()
    .from(productImages)
    .where(eq(productImages.productId, p.id))
    .orderBy(productImages.position)
    .limit(getPhotoLimit(getEffectivePlan(shop.plan, shop.planExpiresAt)))
    .all();

  const imageUrls = imgs
    .map((i) => getImageUrl(i.url))
    .filter((u): u is string => Boolean(u));

  return {
    id: p.id,
    shopId: p.shopId,
    name: p.name,
    description: p.description,
    price: p.price,
    stock: p.stock,
    position: p.position,
    status: p.status as "DRAFT" | "ACTIVE" | "ARCHIVED",
    moderationStatus: (p.moderationStatus ?? "NONE") as ProductModerationStatus,
    moderationReason: p.moderationReason ?? null,
    moderatedAt: p.moderatedAt ?? null,
    isActive: p.status === "ACTIVE",
    images: imgs.map((i) => ({
      id: i.id,
      productId: i.productId,
      url: i.url,
      alt: i.alt,
      position: i.position,
    })),
    imageUrl: imageUrls[0] ?? null,
    imageUrls,
    videoKey: p.videoKey ?? null,
    videoUrl: p.videoKey ? getImageUrl(p.videoKey) : null,
    optionsJson: p.optionsJson,
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
  };
}

export async function exploreProducts(
  params?: { q?: string; category?: string; page?: number; limit?: number },
  customDb?: AppDb
): Promise<{
  items: Array<{ product: Product; shop: Shop; imageUrl: string | null }>;
  hasNextPage: boolean;
  totalCount: number;
  totalPages: number;
}> {
  const page = Math.max(1, params?.page || 1);
  const limit = Math.max(1, Math.min(50, params?.limit || 12));
  const normalizedCat = params?.category && params.category !== "Tous" ? params.category : "";
  const isCacheableExplore = !customDb && !params?.q?.trim() && page <= 3 && (limit === 12 || limit === 6);
  const cacheKey = isCacheableExplore ? `explore:v2:${normalizedCat || "all"}:p${page}:l${limit}` : null;
  let kv: Awaited<ReturnType<typeof getRoutingKV>> = null;

  if (cacheKey) {
    try {
      kv = await getRoutingKV();
      if (kv) {
        const cached = (await kv.get(cacheKey, "json")) as {
          items: Array<{ product: Product; shop: Shop; imageUrl: string | null }>;
          hasNextPage: boolean;
          totalCount?: number;
          totalPages?: number;
        } | null;
        if (cached && Array.isArray(cached.items) && typeof cached.totalPages === "number") {
          const hasExpiredCachedPlan = cached.items.some(
            ({ shop }) =>
              (shop.plan === "pro" || shop.plan === "pro_plus") &&
              getEffectivePlan(shop.plan, shop.planExpiresAt) === "free"
          );
          if (!hasExpiredCachedPlan) {
            return {
              items: cached.items,
              hasNextPage: Boolean(cached.hasNextPage),
              totalCount: Number(cached.totalCount ?? cached.items.length),
              totalPages: Math.max(1, cached.totalPages),
            };
          }
        }
      }
    } catch {
      // Cache miss ou KV indisponible
    }
  }

  const db = customDb || (await getDb());
  const offset = (page - 1) * limit;

  const conditions = [
    eq(products.status, "ACTIVE"),
    eq(products.moderationStatus, "NONE"),
    eq(shops.status, "ACTIVE"),
    isNull(shops.deletedAt),
    planVisibleProductCondition(),
  ];

  if (params?.q) {
    const term = `%${params.q.trim().toLowerCase()}%`;
    conditions.push(
      or(
        like(sql`lower(${products.name})`, term),
        like(sql`lower(${products.description})`, term),
        like(sql`lower(${shops.name})`, term)
      )!
    );
  }

  if (normalizedCat) {
    conditions.push(eq(shops.category, normalizedCat));
  }

  const proPlusPriority = activeProPlusPriority();
  const productOrderWithinShop = sql<number>`ROW_NUMBER() OVER (
    PARTITION BY ${products.shopId}
    ORDER BY ${proPlusPriority} DESC, ${shops.featured} DESC, ${products.createdAt} DESC, ${products.id} DESC
  )`;

  const [pageRows, countRow] = await Promise.all([
    db
      .select({
        product: {
          id: products.id,
          shopId: products.shopId,
          name: products.name,
          description: products.description,
          price: products.price,
          stock: products.stock,
          position: products.position,
          status: products.status,
          videoKey: products.videoKey,
          optionsJson: products.optionsJson,
          createdAt: products.createdAt,
          updatedAt: products.updatedAt,
        },
        shop: {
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
        },
      })
      .from(products)
      .innerJoin(shops, eq(products.shopId, shops.id))
      .where(and(...conditions))
      .orderBy(
        asc(productOrderWithinShop),
        desc(proPlusPriority),
        desc(shops.featured),
        desc(products.createdAt),
        desc(products.id)
      )
      .limit(limit)
      .offset(offset)
      .all(),
    db
      .select({ total: sql<number>`count(*)` })
      .from(products)
      .innerJoin(shops, eq(products.shopId, shops.id))
      .where(and(...conditions))
      .get(),
  ]);

  const totalCount = Number(countRow?.total ?? pageRows.length);
  const totalPages = Math.max(1, Math.ceil(totalCount / limit));
  const hasNextPage = page < totalPages;

  const productIds = pageRows.map((r) => r.product.id);
  const allImages = await fetchProductImagesInChunks(db, productIds);

  const imagesByProduct = new Map<string, typeof allImages>();
  for (const img of allImages) {
    const list = imagesByProduct.get(img.productId) || [];
    list.push(img);
    imagesByProduct.set(img.productId, list);
  }

  const items = pageRows.map(({ product: p, shop: s }) => {
    const photoLimit = getPhotoLimit(getEffectivePlan(s.plan, s.planExpiresAt));
    const imgs = (imagesByProduct.get(p.id) || []).slice(0, photoLimit);
    const imageUrls = imgs
      .map((i) => getImageUrl(i.url))
      .filter((u): u is string => Boolean(u));

    const mappedProduct: Product = {
      id: p.id,
      shopId: p.shopId,
      name: p.name,
      description: p.description,
      price: p.price,
      stock: p.stock,
      position: p.position,
      status: p.status as "DRAFT" | "ACTIVE" | "ARCHIVED",
      isActive: p.status === "ACTIVE",
      images: imgs.map((i) => ({
        id: i.id,
        productId: i.productId,
        url: i.url,
        alt: i.alt,
        position: i.position,
      })),
      imageUrl: imageUrls[0] ?? null,
      imageUrls,
      videoKey: p.videoKey ?? null,
      videoUrl: p.videoKey ? getImageUrl(p.videoKey) : null,
      optionsJson: p.optionsJson,
      createdAt: p.createdAt,
      updatedAt: p.updatedAt,
    };

    const mappedShop: Shop = {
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
    };

    return {
      product: mappedProduct,
      shop: mappedShop,
      imageUrl: imageUrls[0] ?? null,
    };
  });

  const result = { items, hasNextPage, totalCount, totalPages };
  if (cacheKey && kv) {
    try {
      const now = Date.now();
      const nextPlanExpiry = pageRows
        .map(({ shop }) => shop.planExpiresAt ? new Date(shop.planExpiresAt).getTime() : null)
        .filter((expiry): expiry is number => expiry !== null && expiry > now);
      const expiryLimitedTtl = nextPlanExpiry.length
        ? Math.max(1, Math.floor((Math.min(...nextPlanExpiry) - now) / 1000))
        : 45;
      await kv.put(cacheKey, JSON.stringify(result), { expirationTtl: Math.min(45, expiryLimitedTtl) });
    } catch {
      // Ignorer si écriture KV échoue
    }
  }

  return result;
}

export async function createProduct(
  shopId: string,
  data: {
    name: string;
    description?: string;
    price: number;
    stock?: number;
    status?: "DRAFT" | "ACTIVE" | "ARCHIVED";
    moderationStatus?: ProductModerationStatus;
    moderationReason?: string | null;
    moderatedAt?: Date | null;
    optionsJson?: string | null;
    images?: Array<{ url: string; alt?: string; position?: number }>;
    videoKey?: string | null;
  },
  sellerId: string,
  customDb?: AppDb
): Promise<Product> {
  const db = customDb || (await getDb());

  // Vérifier propriété de la boutique
  const shop = await db
    .select()
    .from(shops)
    .where(and(eq(shops.id, shopId), eq(shops.ownerId, sellerId)))
    .get();

  if (!shop) {
    throw new Error("Boutique introuvable ou accès non autorisé.");
  }

  const effectivePlan = getEffectivePlan(shop.plan, shop.planExpiresAt);
  await enforceShopProductLimit(db, shop, { skipCacheInvalidation: Boolean(customDb) });
  const photoLimit = getPhotoLimit(effectivePlan);
  if ((data.images?.length ?? 0) > photoLimit) {
    throw new Error(`Votre forfait autorise au maximum ${photoLimit} photo${photoLimit > 1 ? "s" : ""} par produit.`);
  }

  // Vérifier la limite vidéo
  if (data.videoKey) {
    const videoLimit = getVideoLimit(effectivePlan);
    if (videoLimit < 1) {
      throw new Error("Votre forfait ne permet pas d'ajouter une vidéo par produit. Passez au forfait Pro+.");
    }
  }

  // Le statut par défaut à l'insertion est ACTIVE : vérifier ce cas aussi.
  const nextStatus = data.status ?? "ACTIVE";
  const isActive = nextStatus === "ACTIVE";
  if (isActive) {
    const activeProducts = await db
      .select({ id: products.id })
      .from(products)
      .where(and(eq(products.shopId, shopId), eq(products.status, "ACTIVE")))
      .all();

    if (!canActivateProduct(effectivePlan, activeProducts.length)) {
      throw new Error("Limite de produits actifs atteinte pour votre plan actuel.");
    }
  }

  const productId = ulid();
  const now = new Date();

  await db.insert(products).values({
    id: productId,
    shopId,
    name: data.name,
    description: data.description || "",
    price: Math.max(0, Math.floor(data.price)), // XOF entier garanti
    stock: typeof data.stock === "number" ? Math.max(0, Math.floor(data.stock)) : 0,
    position: 0,
    status: nextStatus,
    moderationStatus: data.moderationStatus ?? "NONE",
    moderationReason: data.moderationReason ?? null,
    moderatedAt: data.moderatedAt ?? null,
    optionsJson: data.optionsJson || null,
    videoKey: data.videoKey ?? null,
    createdAt: now,
    updatedAt: now,
  });

  // Insérer images si fournies en un seul batch
  if (data.images && data.images.length > 0) {
    const imageRecords = data.images.map((img, i) => ({
      id: ulid(),
      productId,
      url: img.url,
      alt: img.alt || data.name,
      position: typeof img.position === "number" ? img.position : i,
      createdAt: now,
    }));
    await db.insert(productImages).values(imageRecords);
  }

  const created = await getProductById(productId, db);
  if (!created) throw new Error("Erreur lors de la récupération du produit créé.");
  await invalidateShopCacheByShopId(shopId, db);
  return created;
}

export async function updateProduct(
  productId: string,
  data: {
    name?: string;
    description?: string;
    price?: number;
    stock?: number;
    status?: "DRAFT" | "ACTIVE" | "ARCHIVED";
    moderationStatus?: ProductModerationStatus;
    moderationReason?: string | null;
    moderatedAt?: Date | null;
    optionsJson?: string | null;
    images?: Array<{ url: string; alt?: string; position?: number }>;
    videoKey?: string | null;
  },
  sellerId: string,
  customDb?: AppDb
): Promise<Product> {
  const db = customDb || (await getDb());

  // Vérifier que le produit appartient bien à une boutique du vendeur
  const existingProduct = await db
    .select({
      product: products,
      shop: shops,
    })
    .from(products)
    .innerJoin(shops, eq(products.shopId, shops.id))
    .where(and(eq(products.id, productId), eq(shops.ownerId, sellerId)))
    .get();

  if (!existingProduct) {
    throw new Error("Produit introuvable ou vous n'avez pas l'autorisation de le modifier.");
  }

  if (
    existingProduct.product.moderationStatus === "SUSPECT" ||
    existingProduct.product.moderationStatus === "BLOCKED_BY_ADMIN"
  ) {
    throw new Error(
      existingProduct.product.moderationStatus === "SUSPECT"
        ? "Ce produit est en cours de vérification par l'équipe Jaaymaa et ne peut pas être réactivé."
        : "Ce produit a été désactivé par l'administration et ne peut plus être réactivé."
    );
  }

  const effectivePlan = getEffectivePlan(
    existingProduct.shop.plan,
    existingProduct.shop.planExpiresAt
  );
  await enforceShopProductLimit(db, existingProduct.shop, { skipCacheInvalidation: Boolean(customDb) });
  let previousImageUrls: string[] = [];
  if (data.images !== undefined) {
    const existingImages = await db
      .select({ id: productImages.id, url: productImages.url })
      .from(productImages)
      .where(eq(productImages.productId, productId))
      .all();
    previousImageUrls = existingImages.map((img) => img.url);
    const photoLimit = Math.max(getPhotoLimit(effectivePlan), existingImages.length);
    if (data.images.length > photoLimit) {
      throw new Error(`Votre forfait autorise au maximum ${getPhotoLimit(effectivePlan)} photo${getPhotoLimit(effectivePlan) > 1 ? "s" : ""} par produit.`);
    }
  }

  // Vérifier la limite vidéo
  if (data.videoKey && data.videoKey !== existingProduct.product.videoKey) {
    const videoLimit = getVideoLimit(effectivePlan);
    if (videoLimit < 1) {
      throw new Error("Votre forfait ne permet pas d'ajouter une vidéo par produit. Passez au forfait Pro+.");
    }
  }

  const nextStatus = data.status ?? existingProduct.product.status;
  if (nextStatus === "ACTIVE") {
    const activeProducts = await db
      .select({ id: products.id })
      .from(products)
      .where(and(eq(products.shopId, existingProduct.product.shopId), eq(products.status, "ACTIVE")))
      .all();
    const isAlreadyCounted = activeProducts.some(({ id }) => id === productId);
    if (!isAlreadyCounted && !canActivateProduct(effectivePlan, activeProducts.length)) {
      throw new Error("Limite de produits actifs atteinte pour votre plan actuel.");
    }
  }

  const now = new Date();
  const updateData: Partial<typeof products.$inferInsert> = {
    updatedAt: now,
  };

  if (data.name) updateData.name = data.name;
  if (data.description !== undefined) updateData.description = data.description;
  if (data.price !== undefined) updateData.price = Math.max(0, Math.floor(data.price));
  if (data.stock !== undefined) updateData.stock = Math.max(0, Math.floor(data.stock));
  if (data.status) updateData.status = data.status;
  if (data.moderationStatus !== undefined) updateData.moderationStatus = data.moderationStatus;
  if (data.moderationReason !== undefined) updateData.moderationReason = data.moderationReason;
  if (data.moderatedAt !== undefined) updateData.moderatedAt = data.moderatedAt;
  if (data.optionsJson !== undefined) updateData.optionsJson = data.optionsJson;
  if (data.videoKey !== undefined) updateData.videoKey = data.videoKey;

  await db.update(products).set(updateData).where(eq(products.id, productId));

  // Remplacer les images si une nouvelle liste est fournie
  if (data.images !== undefined) {
    await db.delete(productImages).where(eq(productImages.productId, productId));
    if (data.images.length > 0) {
      const imageRecords = data.images.map((img, i) => ({
        id: ulid(),
        productId,
        url: img.url,
        alt: img.alt || data.name || existingProduct.product.name,
        position: typeof img.position === "number" ? img.position : i,
        createdAt: now,
      }));
      await db.insert(productImages).values(imageRecords);
    }
  }

  const updated = await getProductById(productId, db);
  if (!updated) throw new Error("Erreur lors de la récupération du produit modifié.");
  await invalidateShopCacheByShopId(existingProduct.product.shopId, db);

  const orphanKeys: Array<string | null | undefined> = [];
  if (data.images !== undefined) {
    const nextUrls = new Set(data.images.map((img) => img.url));
    for (const oldUrl of previousImageUrls) {
      if (!nextUrls.has(oldUrl)) orphanKeys.push(oldUrl);
    }
  }
  if (data.videoKey !== undefined && existingProduct.product.videoKey !== data.videoKey) {
    orphanKeys.push(existingProduct.product.videoKey);
  }
  if (orphanKeys.length > 0) {
    const safeToDelete = await filterUnreferencedMediaKeys(db, orphanKeys);
    await deleteR2KeysSafely(safeToDelete);
  }

  return updated;
}

export async function deleteProduct(
  productId: string,
  sellerId: string,
  customDb?: AppDb
): Promise<{ success: boolean }> {
  const db = customDb || (await getDb());

  // Vérifier appartenance
  const existingProduct = await db
    .select({
      productId: products.id,
      shopId: products.shopId,
      videoKey: products.videoKey,
    })
    .from(products)
    .innerJoin(shops, eq(products.shopId, shops.id))
    .where(and(eq(products.id, productId), eq(shops.ownerId, sellerId)))
    .get();

  if (!existingProduct) {
    throw new Error("Produit introuvable ou vous n'avez pas l'autorisation de le supprimer.");
  }

  const hasOrderHistory = await db
    .select({ id: orderItems.id })
    .from(orderItems)
    .where(eq(orderItems.productId, productId))
    .limit(1)
    .get();

  let mediaKeysToDelete: Array<string | null | undefined> = [];
  if (hasOrderHistory) {
    // Keep the product row so existing order items retain their foreign-key target.
    await db
      .update(products)
      .set({ status: "ARCHIVED", updatedAt: new Date() })
      .where(eq(products.id, productId));
  } else {
    const existingImages = await db
      .select({ url: productImages.url })
      .from(productImages)
      .where(eq(productImages.productId, productId))
      .all();
    mediaKeysToDelete = [...existingImages.map((img) => img.url), existingProduct.videoKey];

    // D1 does not guarantee FK cascades unless foreign-key enforcement is enabled.
    await db.delete(productImages).where(eq(productImages.productId, productId));
    try {
      await db.delete(products).where(eq(products.id, productId));
    } catch (error) {
      // A new order may have referenced the product after the history check.
      const orderCreatedDuringDelete = await db
        .select({ id: orderItems.id })
        .from(orderItems)
        .where(eq(orderItems.productId, productId))
        .limit(1)
        .get();

      if (!orderCreatedDuringDelete) throw error;

      mediaKeysToDelete = [];
      await db
        .update(products)
        .set({ status: "ARCHIVED", updatedAt: new Date() })
        .where(eq(products.id, productId));
    }
  }

  await invalidateShopCacheByShopId(existingProduct.shopId, db);
  if (mediaKeysToDelete.length > 0) {
    const safeToDelete = await filterUnreferencedMediaKeys(db, mediaKeysToDelete);
    await deleteR2KeysSafely(safeToDelete);
  }
  return { success: true };
}

