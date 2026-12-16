"use server";

import { headers } from "next/headers";
import { createShopReport } from "@/services/shop-report.service";
import { SHOP_REPORT_REASONS, type ShopReportReason } from "@/lib/shop-reports";

export type ShopReportFormState = {
  error?: string;
  success?: string;
};

const allowedReasons = new Set<string>(SHOP_REPORT_REASONS.map(({ value }) => value));

export async function submitShopReportAction(
  shopId: string,
  _previousState: ShopReportFormState,
  formData: FormData,
): Promise<ShopReportFormState> {
  if (!/^[\w-]{10,80}$/.test(shopId)) {
    return { error: "Impossible d’identifier cette boutique." };
  }

  // A honeypot catches simple bots without storing any submitted contact data.
  if (String(formData.get("website") ?? "").trim()) {
    return { success: "Merci, votre signalement a été transmis à l’équipe Jaaymaa." };
  }

  const reason = String(formData.get("reason") ?? "");
  const details = String(formData.get("details") ?? "").trim();
  if (!allowedReasons.has(reason)) return { error: "Choisissez le motif de votre signalement." };
  if (details.length > 1000) return { error: "Le message ne peut pas dépasser 1 000 caractères." };

  const requestHeaders = await headers();
  const ip = requestHeaders.get("cf-connecting-ip")
    || requestHeaders.get("x-real-ip")
    || requestHeaders.get("x-forwarded-for")?.split(",")[0]?.trim();
  if (!ip) return { error: "Impossible de vérifier votre demande. Réessayez dans quelques instants." };

  const userAgent = (requestHeaders.get("user-agent") ?? "").slice(0, 300);
  const fingerprint = `${ip}|${userAgent}`;
  const hashBuffer = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(fingerprint));
  const reporterHash = Array.from(new Uint8Array(hashBuffer), (byte) => byte.toString(16).padStart(2, "0")).join("");

  try {
    const result = await createShopReport({
      shopId,
      reporterHash,
      reason: reason as ShopReportReason,
      details: details || null,
    });
    if ("error" in result) return { error: result.error };
    if ("duplicate" in result) {
      return { error: "Un signalement de cette boutique a déjà été envoyé depuis cet appareil." };
    }
    return { success: "Merci, votre signalement a été transmis à l’équipe Jaaymaa." };
  } catch {
    return { error: "Le signalement n’a pas pu être envoyé. Réessayez plus tard." };
  }
}
