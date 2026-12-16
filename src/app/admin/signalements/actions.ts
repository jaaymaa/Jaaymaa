"use server";

import { revalidatePath, updateTag } from "next/cache";
import { getCurrentSellerContext } from "@/lib/auth";
import { isUserAdmin } from "@/services/admin.service";
import { reviewShopReport, type ShopReportDecision } from "@/services/shop-report.service";
import { sendSellerModerationPushNotification } from "@/services/notification.service";
import { logSystemEvent } from "@/services/logger.service";

export async function reviewShopReportAction(reportId: string, decision: string) {
  const admin = await getCurrentSellerContext();
  if (!admin?.phone || !isUserAdmin(admin.phone)) {
    return { error: "Cette action est réservée à l’administration." };
  }
  if (!/^[\w-]{10,80}$/.test(reportId) || (decision !== "CONFIRMED" && decision !== "DISMISSED")) {
    return { error: "Les informations du signalement sont invalides." };
  }

  try {
    const result = await reviewShopReport(reportId, decision as ShopReportDecision, admin.sellerId);
    const outcome = decision === "CONFIRMED" ? "confirmé" : "classé sans suite";
    await logSystemEvent({
      level: decision === "CONFIRMED" ? "warn" : "info",
      category: "admin",
      message: `Signalement boutique ${outcome} (${result.slug})`,
      userId: admin.sellerId,
      phone: admin.phone,
      details: { reportId, shopId: result.shopId, slug: result.slug, decision },
    });

    for (const event of result.events) {
      if (!result.ownerId) continue;
      await sendSellerModerationPushNotification(
        result.ownerId,
        event.type === "SUSPENSION" ? "Votre boutique a été suspendue" : "Avertissement Jaaymaa",
        event.message,
        `shop-moderation-${result.shopId}-${event.level}`,
      );
    }

    updateTag("shops");
    revalidatePath("/admin/signalements");
    revalidatePath("/admin/boutiques");
    revalidatePath("/admin/logs");
    revalidatePath("/espace", "layout");
    revalidatePath(`/${result.slug}`);
    revalidatePath("/market");

    if (decision === "DISMISSED") {
      return { success: true as const, message: "Signalement classé sans suite." };
    }
    if (result.isSuspended) {
      return { success: true as const, message: `Signalement confirmé. La boutique ${result.shopName} est suspendue (${result.confirmedReportCount} signalements confirmés).` };
    }
    const event = result.events.at(-1);
    return {
      success: true as const,
      message: event
        ? `Signalement confirmé. ${event.type === "WARNING" ? "Avertissement transmis" : "Mesure appliquée"} à ${result.shopName}.`
        : `Signalement confirmé pour ${result.shopName}.`,
    };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Impossible de traiter ce signalement." };
  }
}
