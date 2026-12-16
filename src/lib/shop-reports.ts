export const SHOP_REPORT_REASONS = [
  { value: "not_delivered", label: "Commande payée mais non livrée" },
  { value: "different_from_description", label: "Produit différent de l’annonce" },
  { value: "seller_unreachable", label: "Vendeur injoignable après la commande" },
  { value: "fraud_or_scam", label: "Suspicion d’arnaque" },
  { value: "inappropriate_content", label: "Contenu inapproprié" },
  { value: "other", label: "Autre problème" },
] as const;

export type ShopReportReason = (typeof SHOP_REPORT_REASONS)[number]["value"];
export type ShopReportStatus = "PENDING" | "CONFIRMED" | "DISMISSED";
export type ShopModerationEventType = "WARNING" | "SUSPENSION" | "REINSTATED";

export const SHOP_REPORT_ESCALATION = [
  { level: 1, reports: 3, label: "Premier avertissement" },
  { level: 2, reports: 5, label: "Dernier avertissement" },
  { level: 3, reports: 7, label: "Suspension de la boutique" },
] as const;

export function getShopReportReasonLabel(reason: string): string {
  return SHOP_REPORT_REASONS.find((item) => item.value === reason)?.label ?? "Autre problème";
}
