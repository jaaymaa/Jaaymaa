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

  return (
    <div className="space-y-3">
      {offers.length > 1 && (
        <>
          <p className="text-xs font-black uppercase tracking-[0.1em] text-ink">Choisir la durée</p>
          <div className="rounded-full border border-ink/10 bg-[#F0ECE3] p-1" role="radiogroup" aria-label="Durée de l’abonnement">
            <div className="grid gap-1" style={{ gridTemplateColumns: `repeat(${offers.length}, minmax(0, 1fr))` }}>
              {offers.map((offer) => {
                const selected = selectedOffer.durationMonths === offer.durationMonths;
                return (
                  <button
                    key={offer.durationMonths}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => setSelectedMonths(offer.durationMonths)}
                    className={`flex min-h-10 items-center justify-center gap-1.5 rounded-full px-2 py-2 text-[10px] font-black transition-colors sm:text-xs ${
                      selected ? "bg-white text-ink shadow-sm" : "text-[#5B647A] hover:bg-white/60"
                    }`}
                  >
                    <span>{offer.durationMonths === 1 ? "Mensuel" : `${offer.durationMonths} mois`}</span>
                    {offer.discountPercent > 0 && (
                      <span className="rounded-full bg-[#0E7C66]/10 px-1.5 py-0.5 text-[9px] font-black text-[#0E7C66]">
                        −{offer.discountPercent}%
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </>
      )}

      <div className="flex items-center justify-between gap-3 rounded-2xl border border-ink/10 bg-[#FFFBF2] px-3 py-2.5 sm:px-4 sm:py-3">
        <div className="min-w-0">
          <p className="text-[10px] font-black uppercase tracking-[0.06em] text-[#5B647A] sm:text-xs">
            {selectedOffer.durationMonths === 1 ? "Paiement mensuel" : `Paiement unique · ${selectedOffer.durationMonths} mois`}
          </p>
          {selectedOffer.savings > 0 && (
            <p className="mt-0.5 text-[10px] font-bold text-[#0E7C66] sm:text-xs">
              Économie de {formatFcfa(selectedOffer.savings)} ({selectedOffer.discountPercent} %)
            </p>
          )}
        </div>
        <div className="shrink-0 text-right">
          <p className="text-sm font-black text-ink sm:text-base">{formatFcfa(selectedOffer.amount)}</p>
          {selectedOffer.savings > 0 && (
            <p className="text-[9px] font-medium text-[#5B647A] sm:text-[10px]">
              au lieu de <del>{formatFcfa(selectedOffer.regularAmount)}</del>
            </p>
          )}
        </div>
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
