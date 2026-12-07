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
}: {
  plan: SubscriptionPlan;
  pricing: SubscriptionPricing;
}) {
  const offers = getSubscriptionOffers(plan, pricing);
  const [selectedMonths, setSelectedMonths] = useState<SubscriptionDurationMonths>(1);
  const selectedOffer = offers.find((offer) => offer.durationMonths === selectedMonths) ?? offers[0];

  return (
    <div className="mt-5 space-y-3">
      <div className="space-y-2" role="radiogroup" aria-label="Choisir la durée de l’abonnement">
        {offers.map((offer) => {
          const selected = selectedOffer.durationMonths === offer.durationMonths;
          return (
            <button
              key={offer.durationMonths}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => setSelectedMonths(offer.durationMonths)}
              className={`flex w-full items-center gap-3 rounded-2xl border px-3 py-3 text-left transition-colors sm:px-4 ${
                selected
                  ? "border-[#0F1E3D] bg-[#FFF5D8] shadow-[2px_2px_0_#0F1E3D]"
                  : "border-[#E5E0D7] bg-white hover:border-[#0F1E3D]/35"
              }`}
            >
              <span className={`flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full border ${
                selected ? "border-[#0F1E3D]" : "border-[#A7AEC0]"
              }`} aria-hidden="true">
                {selected && <span className="h-2 w-2 rounded-full bg-[#0F1E3D]" />}
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-1.5 text-xs font-black text-ink sm:text-sm">
                  {offer.durationMonths} mois
                  {offer.discountPercent > 0 && (
                    <span className="rounded-full bg-[#0E7C66]/10 px-1.5 py-0.5 text-[9px] font-black text-[#0E7C66] sm:text-[10px]">
                      −{offer.discountPercent}%
                    </span>
                  )}
                </span>
                <span className="mt-0.5 block text-[9px] font-medium leading-4 text-[#5B647A] sm:text-[10px]">
                  {offer.savings > 0
                    ? `Économie de ${formatFcfa(offer.savings)}`
                    : offer.durationMonths === 1 ? "Sans engagement" : "Paiement unique"}
                </span>
              </span>
              <span className="shrink-0 text-right">
                <span className="block text-xs font-black text-ink sm:text-sm">{formatFcfa(offer.amount)}</span>
                {offer.savings > 0 && (
                  <span className="mt-0.5 block text-[9px] font-medium text-[#7A8293] sm:text-[10px]">
                    <del>{formatFcfa(offer.regularAmount)}</del>
                  </span>
                )}
              </span>
            </button>
          );
        })}
      </div>

      <p className="pt-1 text-[10px] font-black uppercase tracking-[0.1em] text-[#5B647A]">Payer avec</p>
      <SubscriptionPaymentButtons
        price={formatFcfa(selectedOffer.amount)}
        plan={plan}
        durationMonths={selectedOffer.durationMonths}
      />
      <p className="text-center text-[10px] font-medium text-[#7A8293]">Paiement sécurisé · accès activé après confirmation</p>
    </div>
  );
}
