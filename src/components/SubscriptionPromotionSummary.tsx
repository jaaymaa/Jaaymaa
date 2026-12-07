import { formatFcfa } from "@/lib/money";
import { getSubscriptionOffers, type SubscriptionPlan, type SubscriptionPricing } from "@/lib/subscription-pricing";

export function SubscriptionPromotionSummary({
  plan,
  pricing,
}: {
  plan: SubscriptionPlan;
  pricing: SubscriptionPricing | null;
}) {
  if (!pricing) return null;
  const offers = getSubscriptionOffers(plan, pricing).filter((offer) => offer.durationMonths > 1);
  if (offers.length === 0) return null;

  return (
    <div className="mt-2 space-y-1.5" aria-label={`Offres ${plan === "pro_plus" ? "Pro+" : "Pro"}`}>
      {offers.map((offer) => (
        <div key={offer.durationMonths} className="flex flex-wrap items-center gap-x-2 gap-y-1 rounded-xl border border-[#0F1E3D]/15 bg-[#FFFBF2]/75 px-2.5 py-1.5 text-[10px] sm:text-xs">
          <span className="rounded-full bg-[#0E7C66] px-2 py-0.5 font-black text-white">
            {offer.durationMonths} mois · -{offer.discountPercent} %
          </span>
          <span className="font-bold text-[#0F1E3D]">
            <del className="mr-1 font-medium text-[#5B647A]">{formatFcfa(offer.regularAmount)}</del>
            {formatFcfa(offer.amount)}
          </span>
        </div>
      ))}
    </div>
  );
}
