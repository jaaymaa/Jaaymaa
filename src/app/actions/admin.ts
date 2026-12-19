"use server";

import { revalidatePath, updateTag } from "next/cache";
import { getCurrentSellerContext } from "@/lib/auth";
import {
  isUserAdmin,
  setExplorerEnabled as setExplorerEnabledService,
  setMaintenanceEnabled as setMaintenanceEnabledService,
  setProPrice as setProPriceService,
  setProPlusPrice as setProPlusPriceService,
  setSubscriptionPlanSettings as setSubscriptionPlanSettingsService,
  adminUpdateShopPlan as adminUpdateShopPlanService,
  adminUpdateShopStatus as adminUpdateShopStatusService,
  adminUpdateProductStatus as adminUpdateProductStatusService,
  adminDeleteProduct as adminDeleteProductService,
  adminDeleteShop as adminDeleteShopService,
  adminDeleteAccount as adminDeleteAccountService,
  adminResetUserPassword as adminResetUserPasswordService,
} from "@/services/admin.service";
import {
  confirmSubscriptionPayment,
  rejectSubscriptionPayment,
} from "@/services/subscription.service";
import { getWhatsAppGatewayHealth, sendWhatsAppText } from "@/services/whatsapp-gateway.service";
import { sendAdminPushAnnouncement, sendSellerModerationPushNotification } from "@/services/notification.service";
import { logSystemEvent } from "@/services/logger.service";

async function requireAdmin() {
  const ctx = await getCurrentSellerContext();
  if (!ctx || !ctx.phone) {
    throw new Error("Connectez-vous pour accéder à l’administration.");
  }

  if (!isUserAdmin(ctx.phone)) {
    throw new Error("Ce compte n’est pas autorisé à accéder au panneau d’administration.");
  }

  return ctx;
}

type AdminAnnouncementState = {
  error?: string;
  success?: boolean;
  deliveredCount?: number;
  targetCount?: number;
  failedCount?: number;
};

export async function checkIsAdmin(): Promise<{
  isAdmin: boolean;
  phone?: string;
  error?: string;
  denialReason?: "login" | "session" | "not-admin" | "verification-error";
}> {
  try {
    const ctx = await getCurrentSellerContext();
    if (!ctx) {
      return {
        isAdmin: false,
        denialReason: "login",
        error: "Connectez-vous pour accéder à l’administration.",
      };
    }

    if (!isUserAdmin(ctx.phone)) {
      return {
        isAdmin: false,
        denialReason: "not-admin",
        error: "Ce compte n’est pas autorisé à accéder au panneau d’administration.",
      };
    }

    return { isAdmin: true, phone: ctx.phone };
  } catch (error) {
    return {
      isAdmin: false,
      denialReason: "verification-error",
      error: error instanceof Error ? error.message : "Erreur de vérification.",
    };
  }
}

export async function setShopPlan(
  shopId: string,
  plan: "free" | "pro" | "pro_plus",
  durationDays = 30
) {
  const safeDuration =
    plan === "free"
      ? 0
      : Number.isSafeInteger(durationDays) && durationDays >= 1 && durationDays <= 3650
        ? durationDays
        : 30;
  try {
    const admin = await requireAdmin();
    await adminUpdateShopPlanService(shopId, plan, safeDuration);

    await logSystemEvent({
      level: "info",
      category: "admin",
      message: `Plan boutique mis à jour (${plan}, ${safeDuration}j)`,
      phone: admin.phone,
      details: { shopId, plan, durationDays: safeDuration },
    });

    revalidatePath("/admin");
    revalidatePath("/admin/abonnements");
    revalidatePath("/admin/boutiques");
    revalidatePath("/admin/logs");
    revalidatePath("/espace/abonnement");
    revalidatePath("/espace");
    return { success: true, durationDays: safeDuration };
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Erreur lors de la mise à jour.";
    return { error: msg };
  }
}

export async function confirmSubscriptionPaymentAction(paymentId: string) {
  try {
    const admin = await requireAdmin();
    const res = await confirmSubscriptionPayment(paymentId);
    await logSystemEvent({
      level: "info",
      category: "admin",
      message: `Paiement abonnement confirmé manuellement (${res.plan}, ${res.durationMonths} mois)`,
      phone: admin.phone,
      details: { paymentId, shopId: res.shopId, plan: res.plan, durationMonths: res.durationMonths },
    });
    revalidatePath("/admin");
    revalidatePath("/admin/abonnements");
    revalidatePath("/admin/boutiques");
    revalidatePath("/admin/logs");
    revalidatePath("/espace/abonnement");
    revalidatePath("/espace");
    return res;
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Impossible de confirmer le paiement." };
  }
}

export async function rejectSubscriptionPaymentAction(paymentId: string) {
  try {
    const admin = await requireAdmin();
    const res = await rejectSubscriptionPayment(paymentId);
    await logSystemEvent({
      level: "warn",
      category: "admin",
      message: "Paiement abonnement rejeté manuellement",
      phone: admin.phone,
      details: { paymentId },
    });
    revalidatePath("/admin");
    revalidatePath("/admin/abonnements");
    revalidatePath("/admin/logs");
    revalidatePath("/espace/abonnement");
    return res;
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Impossible de rejeter le paiement." };
  }
}

export async function checkWhatsAppGatewayStatusAction() {
  try {
    await requireAdmin();
    const status = await getWhatsAppGatewayHealth();
    return { success: true as const, status };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Impossible de vérifier la passerelle WhatsApp." };
  }
}

export async function sendWhatsAppTestAction() {
  try {
    const admin = await requireAdmin();
    const stamp = new Date().toISOString().slice(0, 16).replace("T", " ");
    const sent = await sendWhatsAppText(
      admin.phone,
      `Jaaymaa : message test de la passerelle WhatsApp (${stamp} UTC).`
    );
    if (!sent.sent) {
      return { error: sent.error || "Échec de l’envoi du message test." };
    }
    await logSystemEvent({
      level: "info",
      category: "whatsapp",
      message: "Message test WhatsApp envoyé depuis les réglages admin",
      phone: admin.phone,
    });
    revalidatePath("/admin/reglages");
    revalidatePath("/admin/logs");
    return { success: true as const, phone: admin.phone };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Impossible d’envoyer le message test." };
  }
}

export async function setShopSuspension(shopId: string, isSuspended: boolean) {
  try {
    const admin = await requireAdmin();
    const result = await adminUpdateShopStatusService(shopId, isSuspended ? "SUSPENDED" : "ACTIVE", undefined, admin.sellerId);

    if (result.statusChanged && result.ownerId) {
      await sendSellerModerationPushNotification(
        result.ownerId,
        isSuspended ? "Boutique suspendue" : "Boutique rétablie",
        isSuspended
          ? "L’équipe Jaaymaa a suspendu la visibilité de votre boutique. Consultez votre espace vendeur pour plus d’informations."
          : "Votre boutique est de nouveau visible sur Jaaymaa.",
        `shop-status-${shopId}`,
      );
    }

    await logSystemEvent({
      level: isSuspended ? "warn" : "info",
      category: "admin",
      message: isSuspended ? `Boutique suspendue (${result.slug})` : `Boutique rétablie (${result.slug})`,
      phone: admin.phone,
      details: { shopId, slug: result.slug, isSuspended },
    });

    updateTag("shops");
    revalidatePath("/admin");
    revalidatePath("/admin/boutiques");
    revalidatePath("/admin/abonnements");
    revalidatePath("/admin/logs");
    revalidatePath("/espace", "layout");
    revalidatePath("/espace/boutique");
    revalidatePath("/market");
    if (result?.slug) {
      revalidatePath(`/${result.slug}`);
    }
    return { success: true };
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Erreur lors de la suspension.";
    return { error: msg };
  }
}

export async function setExplorerEnabled(enabled: boolean) {
  try {
    const admin = await requireAdmin();
    await setExplorerEnabledService(enabled);
    await logSystemEvent({
      level: "info",
      category: "admin",
      message: enabled ? "Market activé" : "Market masqué",
      phone: admin.phone,
    });
    revalidatePath("/admin/reglages");
    revalidatePath("/admin/logs");
    revalidatePath("/");
    revalidatePath("/market");
    revalidatePath("/sitemap.xml");
    return { success: true };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Impossible de modifier la visibilité du Market." };
  }
}

export async function setMaintenanceEnabled(enabled: boolean) {
  try {
    const admin = await requireAdmin();
    await setMaintenanceEnabledService(enabled);
    await logSystemEvent({
      level: enabled ? "warn" : "info",
      category: "admin",
      message: enabled ? "Mode maintenance activé" : "Site rétabli (maintenance désactivée)",
      phone: admin.phone,
    });
    revalidatePath("/admin/reglages");
    revalidatePath("/admin/logs");
    revalidatePath("/");
    revalidatePath("/maintenance");
    return { success: true };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Impossible de modifier le mode maintenance." };
  }
}

export async function setProSubscriptionPrice(amount: number) {
  if (!Number.isSafeInteger(amount) || amount < 1 || amount > 100_000_000) {
    return { error: "Le prix doit être un montant entier compris entre 1 et 100 000 000 F." };
  }

  try {
    const admin = await requireAdmin();
    const result = await setProPriceService(amount);
    await logSystemEvent({
      level: "info",
      category: "admin",
      message: `Prix Pro mis à jour à ${result.proPriceXof} F`,
      phone: admin.phone,
    });
    revalidatePath("/admin/reglages");
    revalidatePath("/admin/logs");
    revalidatePath("/espace/abonnement");
    return { success: true as const, amount: result.proPriceXof };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Impossible de modifier le prix Pro." };
  }
}

export async function setProPlusSubscriptionPrice(amount: number) {
  if (!Number.isSafeInteger(amount) || amount < 1 || amount > 100_000_000) {
    return { error: "Le prix doit être un montant entier compris entre 1 et 100 000 000 F." };
  }

  try {
    const admin = await requireAdmin();
    const result = await setProPlusPriceService(amount);
    await logSystemEvent({
      level: "info",
      category: "admin",
      message: `Prix Pro+ mis à jour à ${result.proPlusPriceXof} F`,
      phone: admin.phone,
    });
    revalidatePath("/admin/reglages");
    revalidatePath("/admin/logs");
    revalidatePath("/espace/abonnement");
    return { success: true as const, amount: result.proPlusPriceXof };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Impossible de modifier le prix Pro+." };
  }
}

export async function setSubscriptionPlanSettings(
  plan: "pro" | "pro_plus",
  monthlyPrice: number,
  sixMonthDiscountPercent: number,
  twelveMonthDiscountPercent: number
) {
  if (plan !== "pro" && plan !== "pro_plus") {
    return { error: "Formule d’abonnement invalide." };
  }
  try {
    const admin = await requireAdmin();
    const result = await setSubscriptionPlanSettingsService(
      plan,
      monthlyPrice,
      sixMonthDiscountPercent,
      twelveMonthDiscountPercent
    );
    const planLabel = plan === "pro_plus" ? "Pro+" : "Pro";
    await logSystemEvent({
      level: "info",
      category: "admin",
      message: `Tarifs et offres ${planLabel} mis à jour`,
      phone: admin.phone,
      details: result,
    });
    revalidatePath("/admin/reglages");
    revalidatePath("/admin/logs");
    revalidatePath("/");
    revalidatePath("/espace/abonnement");
    return { success: true as const, ...result };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Impossible d’enregistrer ces offres." };
  }
}

export async function setProductStatusAction(productId: string, status: "ACTIVE" | "ARCHIVED") {
  try {
    const admin = await requireAdmin();
    const res = await adminUpdateProductStatusService(productId, status);
    await logSystemEvent({
      level: status === "ARCHIVED" ? "warn" : "info",
      category: "admin",
      message: status === "ARCHIVED" ? `Produit désactivé par l’admin (${res.productName})` : `Produit publié/réactivé (${res.productName})`,
      phone: admin.phone,
      details: { productId, shopSlug: res.shopSlug, status },
    });
    updateTag("products");
    revalidatePath("/admin/produits");
    revalidatePath("/admin/logs");
    revalidatePath("/market");
    revalidatePath(`/${res.shopSlug}`);
    revalidatePath("/espace/produits");
    revalidatePath("/espace", "layout");
    return { success: true };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Impossible de modifier le statut du produit." };
  }
}

export async function deleteAdminProductAction(productId: string) {
  try {
    const admin = await requireAdmin();
    const res = await adminDeleteProductService(productId);
    await logSystemEvent({
      level: "warn",
      category: "admin",
      message: `Produit supprimé par l’admin (${res.productName})`,
      phone: admin.phone,
      details: { productId, shopSlug: res.shopSlug, deletedCompletely: res.deletedCompletely },
    });
    updateTag("products");
    revalidatePath("/admin/produits");
    revalidatePath("/admin/logs");
    revalidatePath("/market");
    revalidatePath(`/${res.shopSlug}`);
    revalidatePath("/espace/produits");
    revalidatePath("/espace", "layout");
    return { success: true };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Impossible de supprimer le produit." };
  }
}

export async function deleteShopAction(shopId: string) {
  try {
    const admin = await requireAdmin();
    const res = await adminDeleteShopService(shopId);
    await logSystemEvent({
      level: "warn",
      category: "admin",
      message: `Boutique supprimée (${res.name} · /${res.slug})`,
      phone: admin.phone,
      details: { shopId, slug: res.slug },
    });
    updateTag("shops");
    revalidatePath("/admin");
    revalidatePath("/admin/boutiques");
    revalidatePath("/admin/abonnements");
    revalidatePath("/admin/comptes");
    revalidatePath("/admin/logs");
    revalidatePath("/market");
    return { success: true };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Impossible de supprimer la boutique." };
  }
}

export async function deleteAccountAction(userId: string) {
  try {
    const admin = await requireAdmin();
    const res = await adminDeleteAccountService(userId);
    await logSystemEvent({
      level: "warn",
      category: "admin",
      message: `Compte vendeur supprimé (${res.phone})`,
      phone: admin.phone,
      details: { userId, targetPhone: res.phone },
    });
    revalidatePath("/admin");
    revalidatePath("/admin/comptes");
    revalidatePath("/admin/logs");
    return { success: true };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Impossible de supprimer le compte." };
  }
}

export async function resetSellerPasswordAction(userId: string) {
  try {
    const admin = await requireAdmin();
    const res = await adminResetUserPasswordService(userId);
    await logSystemEvent({
      level: "warn",
      category: "admin",
      message: `Mot de passe vendeur réinitialisé (${res.phone})`,
      phone: admin.phone,
      details: { userId, targetPhone: res.phone },
    });
    revalidatePath("/admin/logs");
    return { success: true as const, tempPassword: res.tempPassword, phone: res.phone };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Impossible de réinitialiser le mot de passe." };
  }
}

export async function sendAdminAnnouncement(_prevState: AdminAnnouncementState, formData: FormData): Promise<AdminAnnouncementState> {
  const title = String(formData.get("title") || "").trim();
  const body = String(formData.get("body") || "").trim();
  const url = String(formData.get("url") || "/espace/commandes").trim();
  if (title.length < 3 || title.length > 60) return { error: "Le titre doit contenir entre 3 et 60 caractères." };
  if (body.length < 3 || body.length > 180) return { error: "Le message doit contenir entre 3 et 180 caractères." };
  if (!url.startsWith("/") || url.startsWith("//") || /\s/.test(url)) return { error: "Choisissez un lien interne valide." };

  try {
    const admin = await requireAdmin();
    const result = await sendAdminPushAnnouncement({
      title,
      body,
      url,
      sentByPhone: admin.phone || "administrateur",
    });
    await logSystemEvent({
      level: "info",
      category: "admin",
      message: `Notification push envoyée : "${title}" (${result.deliveredCount}/${result.targetCount})`,
      phone: admin.phone,
    });
    revalidatePath("/admin/notifications");
    revalidatePath("/admin/logs");
    return { success: true as const, ...result };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Impossible d’envoyer la notification." };
  }
}
