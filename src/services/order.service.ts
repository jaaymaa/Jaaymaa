import { ulid } from "ulid";
import { randomBytes } from "node:crypto";
import { eq, and, desc, sql, or } from "drizzle-orm";
import { getDb, orders, orderItems, products, shops, type AppDb } from "@/db";
import type { Order, OrderItem } from "@/types/schema";
import { normalizePhone } from "@/lib/phone";
import { normalizeShopRecord } from "./shop.service";
import { parseDeliveryZones } from "@/lib/delivery-zones";
import { formatProductSelections, getProductVariantPrice, parseProductOptionsJson, validateProductSelections } from "@/lib/product-variants";
import { fetchProductImagesInChunks, fetchProductsByIdsInChunks } from "@/lib/db-helpers";
import { enforceShopProductLimit } from "@/services/product-limit.service";

function generatePublicToken(): string {
  return Buffer.from(randomBytes(16))
    .toString("base64url")
    .replace(/[^a-zA-Z0-9_-]/g, "");
}

function generateOrderReference(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  const bytes = randomBytes(6);
  for (let i = 0; i < 6; i++) {
    code += chars[bytes[i] % chars.length];
  }
  return `JYM-${code}`;
}

export async function createOrder(
  data: {
    shopId: string;
    customerName: string;
    customerPhone: string;
    deliveryAddress: string;
    deliveryZoneId?: string;
    note?: string;
    paymentMethod: "wave" | "orange_money" | "cash";
    items: Array<{
      productId: string;
      quantity: number;
      options?: string | null;
      selectedOptions?: Record<string, string> | null;
    }>;
  },
  customDb?: AppDb
): Promise<Order> {
  const db = customDb || (await getDb());

  // 1. Validation de la boutique
  const shop = await db.select().from(shops).where(eq(shops.id, data.shopId)).get();
  if (!shop || shop.status !== "ACTIVE") {
    throw new Error("Cette boutique n'est pas disponible pour passer commande.");
  }
  await enforceShopProductLimit(db, shop, { skipCacheInvalidation: Boolean(customDb) });

  // 2. Validation du client
  const customerName = data.customerName.trim();
  const deliveryAddress = data.deliveryAddress.trim();
  const phone = normalizePhone(data.customerPhone);
  if (!customerName || !deliveryAddress || !phone) {
    throw new Error("Veuillez renseigner toutes les informations de livraison obligatoires.");
  }

  if (!data.items || data.items.length === 0) {
    throw new Error("Le panier est vide.");
  }

  if (data.items.length > 20) {
    throw new Error("Une commande ne peut pas dépasser 20 articles.");
  }

  // 3. Récupération des prix autoritatifs en base (ne jamais faire confiance aux montants du client)
  const productIds = data.items.map((i) => i.productId);
  const dbProducts = await db
    .select()
    .from(products)
    .where(and(eq(products.shopId, data.shopId), sql`${products.id} IN ${productIds}`))
    .all();

  const productMap = new Map(dbProducts.map((p) => [p.id, p]));

  let subtotal = 0;
  const validatedItems: Array<{
    productId: string;
    quantity: number;
    unitPrice: number;
    options: string | null;
    name: string;
  }> = [];

  for (const item of data.items) {
    const product = productMap.get(item.productId);
    if (
      !product ||
      product.status !== "ACTIVE" ||
      product.moderationStatus !== "NONE"
    ) {
      throw new Error(`Le produit sélectionné n'est plus disponible.`);
    }

    const quantity = Math.max(1, Math.min(50, Math.floor(item.quantity || 1)));
    const productOptions = parseProductOptionsJson(product.optionsJson);
    const validatedSelections = validateProductSelections(productOptions, item.selectedOptions);
    if (validatedSelections.error) throw new Error(validatedSelections.error);
    const unitPrice = getProductVariantPrice(product.price, productOptions, validatedSelections.selections);
    const options = formatProductSelections(validatedSelections.selections) ?? item.options ?? null;
    subtotal += unitPrice * quantity;

    validatedItems.push({
      productId: product.id,
      quantity,
      unitPrice,
      options,
      name: product.name,
    });
  }

  const deliveryZones = shop.deliveryZones == null || shop.deliveryZones === ""
    ? []
    : parseDeliveryZones(shop.deliveryZones);
  if (!deliveryZones) {
    throw new Error("Les zones de livraison de cette boutique sont momentanément indisponibles.");
  }
  let deliveryZone: string | null = null;
  let deliveryFee = Math.max(0, Math.floor(shop.deliveryFee || 0));
  if (deliveryZones.length > 0) {
    const selectedZone = deliveryZones.find((zone) => zone.id === data.deliveryZoneId);
    if (!selectedZone) {
      throw new Error("Choisis une zone de livraison proposée par la boutique.");
    }
    deliveryZone = selectedZone.name;
    deliveryFee = selectedZone.fee;
  } else if (data.deliveryZoneId) {
    throw new Error("Cette zone de livraison n’est plus disponible. Actualise la page et réessaie.");
  }
  const total = subtotal + deliveryFee;

  const orderId = ulid();
  let reference = generateOrderReference();
  const publicToken = generatePublicToken();
  const now = new Date();

  // Éviter collision sur reference
  for (let attempt = 0; attempt < 5; attempt++) {
    const existingRef = await db
      .select({ id: orders.id })
      .from(orders)
      .where(eq(orders.reference, reference))
      .get();

    if (!existingRef) break;
    reference = generateOrderReference();
  }

  const orderValues = {
    id: orderId,
    reference,
    publicToken,
    shopId: data.shopId,
    customerName,
    customerPhone: phone,
    deliveryAddress,
    deliveryZone,
    note: data.note?.trim() || null,
    paymentMethod: data.paymentMethod,
    paymentStatus: "pending",
    subtotal,
    deliveryFee,
    total,
    status: "NEW",
    createdAt: now,
    updatedAt: now,
  };

  const orderItemsData = validatedItems.map((item) => ({
    id: ulid(),
    orderId,
    productId: item.productId,
    quantity: item.quantity,
    unitPrice: item.unitPrice,
    options: item.options,
  }));

  if (orderItemsData.length > 0 && typeof db.batch === "function") {
    await db.batch([
      db.insert(orders).values(orderValues),
      db.insert(orderItems).values(orderItemsData),
    ]);
  } else {
    await db.insert(orders).values(orderValues);
    if (orderItemsData.length > 0) {
      await db.insert(orderItems).values(orderItemsData);
    }
  }

  return {
    id: orderId,
    reference,
    number: reference,
    publicToken,
    shopId: data.shopId,
    customerName,
    customerPhone: phone,
    customerAddress: deliveryAddress,
    deliveryZone,
    note: data.note?.trim() || null,
    paymentMethod: data.paymentMethod,
    paymentStatus: "pending",
    subtotal,
    deliveryFee,
    total,
    status: "NEW",
    items: orderItemsData.map((item) => ({
      ...item,
      name: productMap.get(item.productId)?.name,
    })),
    shop: normalizeShopRecord(shop),
    createdAt: now,
    updatedAt: now,
  };
}

export async function getOrderByPublicToken(
  token: string,
  customDb?: AppDb
): Promise<Order | null> {
  if (!token || token.length < 16) return null;
  const db = customDb || (await getDb());

  const orderRecord = await db
    .select()
    .from(orders)
    .where(eq(orders.publicToken, token))
    .get();

  if (!orderRecord) return null;

  const shop = await db.select().from(shops).where(eq(shops.id, orderRecord.shopId)).get();
  const items = await db.select().from(orderItems).where(eq(orderItems.orderId, orderRecord.id)).all();

  const productIds = items.map((i) => i.productId);
  const [dbProducts, dbProductImages] = await Promise.all([
    fetchProductsByIdsInChunks(db, productIds),
    fetchProductImagesInChunks(db, productIds),
  ]);
  const productMap = new Map(dbProducts.map((p) => [p.id, p]));
  const imageMap = new Map<string, typeof dbProductImages>();
  for (const img of dbProductImages) {
    const existing = imageMap.get(img.productId);
    if (existing) existing.push(img);
    else imageMap.set(img.productId, [img]);
  }

  const mappedItems: OrderItem[] = items.map((i) => {
    const prod = productMap.get(i.productId);
    const imgs = imageMap.get(i.productId) ?? [];
    return {
      id: i.id,
      orderId: i.orderId,
      productId: i.productId,
      quantity: i.quantity,
      unitPrice: i.unitPrice,
      options: i.options,
      name: prod?.name,
      product: prod
        ? {
          id: prod.id,
          shopId: prod.shopId,
          name: prod.name,
          description: prod.description,
          price: prod.price,
          stock: prod.stock,
          position: prod.position,
          status: prod.status as "DRAFT" | "ACTIVE" | "ARCHIVED",
          imageUrl: imgs[0]?.url ?? null,
          images: imgs.map((img) => ({
            id: img.id,
            productId: img.productId,
            url: img.url,
            alt: img.alt,
            position: img.position,
          })),
          createdAt: prod.createdAt,
          updatedAt: prod.updatedAt,
        }
        : undefined,
    };
  });

  return {
    id: orderRecord.id,
    reference: orderRecord.reference,
    number: orderRecord.reference,
    publicToken: orderRecord.publicToken,
    shopId: orderRecord.shopId,
    customerName: orderRecord.customerName,
    customerPhone: orderRecord.customerPhone,
    customerAddress: orderRecord.deliveryAddress,
    deliveryZone: orderRecord.deliveryZone,
    note: orderRecord.note,
    paymentMethod: orderRecord.paymentMethod,
    paymentStatus: orderRecord.paymentStatus,
    subtotal: orderRecord.subtotal,
    deliveryFee: orderRecord.deliveryFee,
    total: orderRecord.total,
    status: orderRecord.status,
    items: mappedItems,
    shop: shop
      ? {
        id: shop.id,
        slug: shop.slug,
        name: shop.name,
        headline: shop.headline,
        deliveryFee: shop.deliveryFee,
        whatsapp: shop.whatsapp,
        waveNumber: shop.waveNumber,
        wavePaymentLink: shop.wavePaymentLink,
        orangeMoneyNumber: shop.orangeMoneyNumber,
        themeColor: shop.themeColor,
        logoUrl: shop.logoUrl,
        coverUrl: shop.coverUrl,
      }
      : undefined,
    createdAt: orderRecord.createdAt,
    updatedAt: orderRecord.updatedAt,
  };
}

export async function getOrderById(
  orderId: string,
  sellerId: string,
  customDb?: AppDb
): Promise<Order | null> {
  const db = customDb || (await getDb());

  const result = await db
    .select({
      order: orders,
      shop: shops,
    })
    .from(orders)
    .innerJoin(shops, eq(orders.shopId, shops.id))
    .where(and(or(eq(orders.id, orderId), eq(orders.reference, orderId)), eq(shops.ownerId, sellerId)))
    .get();

  if (!result) return null;

  return getOrderByPublicToken(result.order.publicToken, db);
}

export async function listOrdersByShop(
  shopId: string,
  sellerId: string,
  customDb?: AppDb
): Promise<Order[]> {
  const db = customDb || (await getDb());

  // Vérifier propriété de la boutique
  const shop = await db
    .select({ id: shops.id })
    .from(shops)
    .where(and(eq(shops.id, shopId), eq(shops.ownerId, sellerId)))
    .get();

  if (!shop) {
    throw new Error("Accès non autorisé aux commandes de cette boutique.");
  }

  const orderRows = await db
    .select()
    .from(orders)
    .where(eq(orders.shopId, shopId))
    .orderBy(desc(orders.createdAt))
    .all();

  const orderIds = orderRows.map((o) => o.id);
  let allItems: (typeof orderItems.$inferSelect)[] = [];
  if (orderIds.length > 0) {
    allItems = await db.select().from(orderItems).where(sql`${orderItems.orderId} IN ${orderIds}`).all();
  }
  const productsById = new Map(
    (await fetchProductsByIdsInChunks(db, allItems.map((item) => item.productId))).map((product) => [
      product.id,
      product,
    ])
  );

  const itemsByOrder = new Map<string, typeof allItems>();
  for (const item of allItems) {
    const list = itemsByOrder.get(item.orderId) || [];
    list.push(item);
    itemsByOrder.set(item.orderId, list);
  }

  return orderRows.map((o) => {
    const items = itemsByOrder.get(o.id) || [];
    return {
      id: o.id,
      reference: o.reference,
      number: o.reference,
      publicToken: o.publicToken,
      shopId: o.shopId,
      customerName: o.customerName,
      customerPhone: o.customerPhone,
      customerAddress: o.deliveryAddress,
      deliveryZone: o.deliveryZone,
      note: o.note,
      paymentMethod: o.paymentMethod,
      paymentStatus: o.paymentStatus,
      subtotal: o.subtotal,
      deliveryFee: o.deliveryFee,
      total: o.total,
      status: o.status,
      items: items.map((i) => ({
        id: i.id,
        orderId: i.orderId,
        productId: i.productId,
        quantity: i.quantity,
        unitPrice: i.unitPrice,
        options: i.options,
        name: productsById.get(i.productId)?.name,
      })),
      createdAt: o.createdAt,
      updatedAt: o.updatedAt,
    };
  });
}

export async function updateOrderStatus(
  orderId: string,
  sellerId: string,
  status?: string,
  paymentStatus?: string,
  customDb?: AppDb
): Promise<Order> {
  const db = customDb || (await getDb());

  const existing = await db
    .select({
      orderId: orders.id,
      publicToken: orders.publicToken,
    })
    .from(orders)
    .innerJoin(shops, eq(orders.shopId, shops.id))
    .where(and(eq(orders.id, orderId), eq(shops.ownerId, sellerId)))
    .get();

  if (!existing) {
    throw new Error("Commande introuvable ou vous n'avez pas l'autorisation de la modifier.");
  }

  const updateData: Partial<typeof orders.$inferInsert> = {
    updatedAt: new Date(),
  };

  if (status) updateData.status = status;
  if (paymentStatus) updateData.paymentStatus = paymentStatus;

  await db.update(orders).set(updateData).where(eq(orders.id, orderId));

  const updated = await getOrderByPublicToken(existing.publicToken, db);
  if (!updated) throw new Error("Erreur lors de la mise à jour de la commande.");
  return updated;
}

