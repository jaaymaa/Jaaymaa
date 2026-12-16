"use server";

import { getCurrentSellerContext, getCurrentSellerId } from "@/lib/auth";
import { revalidatePath, updateTag } from "next/cache";
import { parseFcfa } from "@/lib/money";
import { parseImageKeys } from "@/lib/product-images";
import { getProductDescriptionCharacterCount } from "@/lib/product-description";
import { validateAndSerializeProductOptions } from "@/lib/product-variants";
import { getShopByOwner } from "@/services/shop.service";
import { logSystemEvent } from "@/services/logger.service";
import { moderateProductSubmission } from "@/services/product-moderation.service";
import {
  createProduct as createProductService,
  getProductById,
  updateProduct as updateProductService,
  deleteProduct as deleteProductService,
} from "@/services/product.service";

export type ProductFormActionState = {
  error?: string;
  success?: boolean;
  flaggedSuspect?: boolean;
  moderationReason?: string;
};

export async function createProduct(
  _prevState: unknown,
  formData: FormData
): Promise<ProductFormActionState> {
  const sellerId = await getCurrentSellerId();
  if (!sellerId) return { error: "Non autorisé." };

  const name = formData.get("name") as string;
  const rawDescription = formData.get("description");
  const description = typeof rawDescription === "string" ? rawDescription : "";
  const rawPrice = formData.get("price") as string;
  const rawStock = formData.get("stock") as string;
  const isActive = formData.get("isActive") === "on";

  if (!name || !rawPrice) {
    return { error: "Le nom et le prix sont obligatoires." };
  }
  if (getProductDescriptionCharacterCount(description) > 3000) {
    return { error: "La description ne peut pas dépasser 3 000 caractères." };
  }

  const price = parseFcfa(rawPrice);
  if (price === null) {
    return { error: "Le prix n'est pas valide." };
  }

  const stock = rawStock ? parseInt(rawStock, 10) : 0;
  if (isNaN(stock) || stock < 0) {
    return { error: "La quantité en stock doit être un nombre positif ou nul." };
  }

  try {
    const ctx = await getCurrentSellerContext();
    const shop = ctx?.shop ?? (await getShopByOwner(sellerId));
    if (!shop) {
      return { error: "Vous devez d'abord configurer votre boutique." };
    }

    const imageKeys = parseImageKeys(formData);
    const images = imageKeys.map((key, idx) => ({
      url: key,
      alt: name,
      position: idx,
    }));

    const rawOptionsJson = formData.get("optionsJson");
    const parsedOptions = validateAndSerializeProductOptions(
      typeof rawOptionsJson === "string" ? rawOptionsJson : null,
      imageKeys
    );
    if (parsedOptions.error) return { error: parsedOptions.error };
    const optionsJson = parsedOptions.value;
    const videoKey = (formData.get("videoKey") as string) || null;

    const moderation = isActive
      ? await moderateProductSubmission({
          name,
          description: description || "",
          price,
          category: shop.category,
          optionsJson,
          imageKeys,
          sellerId,
        })
      : ({ status: "OK", source: "rules" } as const);

    const isSuspect = moderation.status === "SUSPECT";
    const createdProduct = await createProductService(
      shop.id,
      {
        name,
        description: description || "",
        price,
        stock,
        status: isSuspect ? "ARCHIVED" : isActive ? "ACTIVE" : "DRAFT",
        moderationStatus: isSuspect ? "SUSPECT" : "NONE",
        moderationReason: isSuspect ? moderation.reason : null,
        moderatedAt: isSuspect ? new Date() : null,
        optionsJson,
        images,
        videoKey,
      },
      sellerId
    );

    if (isSuspect) {
      await logSystemEvent({
        level: "warn",
        category: "product",
        message: `Produit suspect bloqué avant publication : ${name.slice(0, 80)}`,
        userId: sellerId,
        details: {
          productId: createdProduct.id,
          shopId: shop.id,
          shopSlug: shop.slug,
          reason: moderation.reason,
          source: moderation.source,
        },
      });
      revalidatePath("/admin/produits");
      revalidatePath("/admin/logs");
    }

    updateTag("products");
    revalidatePath("/espace", "layout");
    revalidatePath("/espace/produits");
    revalidatePath("/market");
    revalidatePath(`/${shop.slug}`);
    return isSuspect
      ? { success: true, flaggedSuspect: true, moderationReason: moderation.reason }
      : { success: true };
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Erreur lors de la création.";
    await logSystemEvent({
      level: "error",
      category: "product",
      message: `Échec création produit : ${msg}`,
      userId: sellerId,
    });
    return { error: msg };
  }
}

export async function updateProduct(
  id: string,
  _prevState: unknown,
  formData: FormData
): Promise<ProductFormActionState> {
  const sellerId = await getCurrentSellerId();
  if (!sellerId) return { error: "Non autorisé." };

  const name = formData.get("name") as string;
  const rawDescription = formData.get("description");
  const description = typeof rawDescription === "string" ? rawDescription : "";
  const rawPrice = formData.get("price") as string;
  const rawStock = formData.get("stock") as string;
  const isActive = formData.get("isActive") === "on";

  if (!name || !rawPrice) {
    return { error: "Le nom et le prix sont obligatoires." };
  }
  if (getProductDescriptionCharacterCount(description) > 3000) {
    return { error: "La description ne peut pas dépasser 3 000 caractères." };
  }

  const price = parseFcfa(rawPrice);
  if (price === null) {
    return { error: "Le prix n'est pas valide." };
  }

  const stock = rawStock !== undefined && rawStock !== "" ? parseInt(rawStock, 10) : undefined;
  if (stock !== undefined && (isNaN(stock) || stock < 0)) {
    return { error: "La quantité en stock doit être un nombre positif ou nul." };
  }

  try {
    const ctx = await getCurrentSellerContext();
    const shop = ctx?.shop ?? (await getShopByOwner(sellerId));
    if (!shop) return { error: "Boutique introuvable." };

    const existing = await getProductById(id);
    if (!existing || existing.shopId !== shop.id) {
      return { error: "Produit introuvable." };
    }
    if (existing.moderationStatus === "SUSPECT") {
      return {
        error: "Ce produit est en cours de vérification par Jaaymaa et ne peut pas être réactivé ou modifié.",
      };
    }
    if (existing.moderationStatus === "BLOCKED_BY_ADMIN") {
      return {
        error: "Ce produit a été désactivé par l'administration et ne peut plus être réactivé.",
      };
    }

    const imageKeys = parseImageKeys(formData);
    const images = imageKeys.map((key, idx) => ({
      url: key,
      alt: name,
      position: idx,
    }));

    const rawOptionsJson = formData.get("optionsJson");
    const parsedOptions = validateAndSerializeProductOptions(
      typeof rawOptionsJson === "string" ? rawOptionsJson : null,
      imageKeys
    );
    if (parsedOptions.error) return { error: parsedOptions.error };
    const optionsJson = parsedOptions.value;
    const videoKey = (formData.get("videoKey") as string) || null;

    const moderation = isActive
      ? await moderateProductSubmission({
          name,
          description: description || "",
          price,
          category: shop.category,
          optionsJson,
          imageKeys,
          sellerId,
        })
      : ({ status: "OK", source: "rules" } as const);

    const isSuspect = moderation.status === "SUSPECT";
    await updateProductService(
      id,
      {
        name,
        description: description || "",
        price,
        ...(stock !== undefined ? { stock } : {}),
        status: isSuspect ? "ARCHIVED" : isActive ? "ACTIVE" : "DRAFT",
        ...(isSuspect
          ? {
              moderationStatus: "SUSPECT",
              moderationReason: moderation.reason,
              moderatedAt: new Date(),
            }
          : {}),
        optionsJson,
        images, // Toujours passer images pour permettre la suppression de toutes les photos
        videoKey,
      },
      sellerId
    );

    if (isSuspect) {
      await logSystemEvent({
        level: "warn",
        category: "product",
        message: `Produit suspect bloqué lors de la mise à jour : ${name.slice(0, 80)}`,
        userId: sellerId,
        details: {
          productId: id,
          shopId: shop.id,
          shopSlug: shop.slug,
          reason: moderation.reason,
          source: moderation.source,
        },
      });
      revalidatePath("/admin/produits");
      revalidatePath("/admin/logs");
    }

    updateTag("products");
    revalidatePath("/espace", "layout");
    revalidatePath("/espace/produits");
    revalidatePath("/market");
    revalidatePath(`/${shop.slug}`);
    return isSuspect
      ? { success: true, flaggedSuspect: true, moderationReason: moderation.reason }
      : { success: true };
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Erreur lors de la modification.";
    await logSystemEvent({
      level: "error",
      category: "product",
      message: `Échec modification produit : ${msg}`,
      userId: sellerId,
      details: { productId: id },
    });
    return { error: msg };
  }
}

export async function deleteProduct(id: string) {
  const sellerId = await getCurrentSellerId();
  if (!sellerId) return { error: "Non autorisé." };

  try {
    const ctx = await getCurrentSellerContext();
    const shop = ctx?.shop ?? (await getShopByOwner(sellerId));

    await deleteProductService(id, sellerId);

    updateTag("products");
    revalidatePath("/espace", "layout");
    revalidatePath("/espace/produits");
    revalidatePath("/market");
    if (shop?.slug) revalidatePath(`/${shop.slug}`);
    return { success: true };
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Erreur lors de la suppression.";
    return { error: msg };
  }
}

export async function setProductActiveState(
  id: string,
  isActive: boolean
): Promise<{ error?: string; success?: boolean }> {
  const sellerId = await getCurrentSellerId();
  if (!sellerId) return { error: "Non autorisé." };

  try {
    const ctx = await getCurrentSellerContext();
    const shop = ctx?.shop ?? (await getShopByOwner(sellerId));
    if (!shop) return { error: "Boutique introuvable." };

    const product = await getProductById(id);
    if (!product || product.shopId !== shop.id) {
      return { error: "Produit introuvable." };
    }
    if (product.moderationStatus === "SUSPECT") {
      return { error: "Ce produit est en cours de vérification par Jaaymaa et ne peut pas être activé." };
    }
    if (product.moderationStatus === "BLOCKED_BY_ADMIN") {
      return { error: "Ce produit a été désactivé par l'administration et ne peut plus être réactivé." };
    }
    if (product.status === "ARCHIVED") {
      return { error: "Produit introuvable." };
    }

    if (isActive) {
      const moderation = await moderateProductSubmission({
        name: product.name,
        description: product.description ?? "",
        price: product.price,
        category: shop.category,
        optionsJson: product.optionsJson,
        imageKeys: (product.images ?? []).map((img) => img.url),
        sellerId,
      });

      if (moderation.status === "SUSPECT") {
        await updateProductService(
          id,
          {
            status: "ARCHIVED",
            moderationStatus: "SUSPECT",
            moderationReason: moderation.reason,
            moderatedAt: new Date(),
          },
          sellerId
        );
        await logSystemEvent({
          level: "warn",
          category: "product",
          message: `Produit suspect bloqué à l'activation : ${product.name.slice(0, 80)}`,
          userId: sellerId,
          details: {
            productId: id,
            shopId: shop.id,
            shopSlug: shop.slug,
            reason: moderation.reason,
            source: moderation.source,
          },
        });
        updateTag("products");
        revalidatePath("/espace", "layout");
        revalidatePath("/espace/produits");
        revalidatePath("/admin/produits");
        revalidatePath("/admin/logs");
        revalidatePath("/market");
        revalidatePath(`/${shop.slug}`);
        return {
          error: `Produit placé en vérification (${moderation.reason}).`,
        };
      }
    }

    await updateProductService(id, { status: isActive ? "ACTIVE" : "DRAFT" }, sellerId);
    updateTag("products");
    revalidatePath("/espace", "layout");
    revalidatePath("/espace/produits");
    revalidatePath("/market");
    revalidatePath(`/${shop.slug}`);
    return { success: true };
  } catch (error) {
    return {
      error: error instanceof Error ? error.message : "Impossible de modifier la visibilité du produit.",
    };
  }
}

export async function duplicateProduct(id: string): Promise<{ error?: string; success?: boolean; productId?: string }> {
  const sellerId = await getCurrentSellerId();
  if (!sellerId) return { error: "Non autorisé." };

  try {
    const ctx = await getCurrentSellerContext();
    const shop = ctx?.shop ?? (await getShopByOwner(sellerId));
    if (!shop) return { error: "Boutique introuvable." };

    const source = await getProductById(id);
    if (!source || source.shopId !== shop.id) {
      return { error: "Produit introuvable." };
    }
    if (source.moderationStatus === "SUSPECT" || source.moderationStatus === "BLOCKED_BY_ADMIN") {
      return { error: "Ce produit est bloqué par la modération et ne peut pas être dupliqué." };
    }

    const duplicated = await createProductService(
      shop.id,
      {
        name: `${source.name} (copie)`.slice(0, 120),
        description: source.description ?? "",
        price: source.price,
        stock: source.stock,
        status: "DRAFT",
        optionsJson: source.optionsJson ?? null,
        images: (source.images ?? []).map((img, idx) => ({
          url: img.url,
          alt: img.alt || source.name,
          position: idx,
        })),
        videoKey: source.videoKey ?? null,
      },
      sellerId
    );

    updateTag("products");
    revalidatePath("/espace", "layout");
    revalidatePath("/espace/produits");
    return { success: true, productId: duplicated.id };
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Erreur lors de la duplication.";
    return { error: msg };
  }
}
