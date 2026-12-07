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
    <section
      className="mt-4 overflow-hidden rounded-2xl border border-[#0F1E3D]/15 bg-[#FFFBF2]"
      aria-label={`Offres ${plan === "pro_plus" ? "Pro+" : "Pro"}`}
    >
      <div className="border-b border-[#0F1E3D]/10 px-3 py-2.5 sm:px-4">
        <div>
          <h4 className="text-[11px] font-black uppercase tracking-[0.08em] text-[#0F1E3D] sm:text-xs">
            Offres longue durée
          </h4>
          <p className="mt-0.5 text-[10px] font-medium text-[#5B647A]">Paiement en une fois</p>
        </div>
      </div>

      <div className="divide-y divide-[#0F1E3D]/10 px-3 sm:px-4">
        {offers.map((offer) => (
          <div key={offer.durationMonths} className="flex items-center justify-between gap-3 py-2.5 sm:py-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs font-black text-[#0F1E3D] sm:text-sm">{offer.durationMonths} mois</span>
                <span className="rounded-full bg-[#0E7C66]/10 px-2 py-0.5 text-[9px] font-black text-[#0E7C66] sm:text-[10px]">
                  -{offer.discountPercent} %
                </span>
              </div>
              <p className="mt-0.5 text-[10px] font-medium text-[#5B647A] sm:text-[11px]">
                Économie de {formatFcfa(offer.savings)}
              </p>
            </div>
            <div className="shrink-0 text-right">
              <p className="text-xs font-black text-[#0F1E3D] sm:text-sm">{formatFcfa(offer.amount)}</p>
              <p className="mt-0.5 text-[9px] font-medium text-[#7A8293] sm:text-[10px]">
                au lieu de <del>{formatFcfa(offer.regularAmount)}</del>
              </p>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
