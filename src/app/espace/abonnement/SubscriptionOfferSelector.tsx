"use client";

import { useState } from "react";
import { formatFcfa } from "@/lib/money";
import {
  getSubscriptionOffers,
  type SubscriptionDurationMonths,
  type SubscriptionPlan,
  type SubscriptionPricing,
} from "@/lib/subscription-pricing";
import { SubscriptionPaymentButtons } from "./SubscriptionPaymentButtons";

export function SubscriptionOfferSelector({
  plan,
  pricing,
  isRenewal = false,
}: {
  plan: SubscriptionPlan;
  pricing: SubscriptionPricing;
  isRenewal?: boolean;
}) {
  const offers = getSubscriptionOffers(plan, pricing);
  const [selectedMonths, setSelectedMonths] = useState<SubscriptionDurationMonths>(1);
  const selectedOffer = offers.find((offer) => offer.durationMonths === selectedMonths) ?? offers[0];
  const monthlyPrice = plan === "pro_plus" ? pricing.proPlusPriceXof : pricing.proPriceXof;

  return (
    <div className="space-y-3">
      <p className="text-xs font-black uppercase tracking-[0.1em] text-ink">Choisir la durée</p>
      <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Durée de l’abonnement">
        {offers.map((offer) => {
          const selected = selectedOffer.durationMonths === offer.durationMonths;
          return (
            <button
              key={offer.durationMonths}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => setSelectedMonths(offer.durationMonths)}
              className={`relative min-w-0 rounded-xl border-2 p-2 text-left transition-colors sm:p-3 ${
                selected
                  ? "border-ink bg-[#FFF0B8] shadow-[2px_2px_0_#0F1E3D]"
                  : "border-ink/15 bg-white/70 hover:border-ink/40"
              }`}
            >
              {offer.discountPercent > 0 && (
                <span className="absolute -right-1.5 -top-2 rounded-full bg-[#0E7C66] px-1.5 py-0.5 text-[9px] font-black text-white">
                  -{offer.discountPercent}%
                </span>
              )}
              <span className="block text-[10px] font-bold text-[#5B647A] sm:text-xs">
                {offer.durationMonths === 1 ? "1 mois" : `${offer.durationMonths} mois`}
              </span>
              <span className="mt-1 block break-words text-[11px] font-black text-ink sm:text-sm">
                {formatFcfa(offer.amount)}
              </span>
              {offer.discountPercent > 0 ? (
                <span className="mt-0.5 block break-words text-[9px] font-medium text-[#5B647A] line-through">
                  {formatFcfa(offer.regularAmount)}
                </span>
              ) : (
                <span className="mt-0.5 block text-[9px] font-medium text-[#5B647A]">
                  {formatFcfa(monthlyPrice)} / mois
                </span>
              )}
              {offer.savings > 0 && (
                <span className="mt-1 block text-[9px] font-black text-[#0E7C66]">
                  Économie {formatFcfa(offer.savings)}
                </span>
              )}
            </button>
          );
        })}
      </div>
      <SubscriptionPaymentButtons
        price={formatFcfa(selectedOffer.amount)}
        isRenewal={isRenewal}
        plan={plan}
        durationMonths={selectedOffer.durationMonths}
      />
    </div>
  );
}
