"use client";

import Link from "next/link";
import { BriefcaseBusiness, Check, Zap } from "lucide-react";
import { useMemo, useState } from "react";
import { formatFcfa } from "@/lib/money";
import {
  getSubscriptionOffers,
  type SubscriptionDurationMonths,
  type SubscriptionPlan,
  type SubscriptionPricing,
} from "@/lib/subscription-pricing";

type PricingPlan = {
  id: "free" | SubscriptionPlan;
  title: string;
  subtitle: string;
  monthlyPrice: number;
  features: { label: string; included: boolean }[];
  recommended?: boolean;
};

const fallbackPricing: SubscriptionPricing = {
  proPriceXof: 1000,
  proPlusPriceXof: 10000,
  pro6MonthDiscountPercent: 0,
  pro12MonthDiscountPercent: 0,
  proPlus6MonthDiscountPercent: 0,
  proPlus12MonthDiscountPercent: 0,
};

function PlanIcon({ plan }: { plan: PricingPlan["id"] }) {
  const Icon = plan === "free" ? BriefcaseBusiness : Zap;
  return (
    <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-2 border-[#0F1E3D] bg-white sm:h-14 sm:w-14">
      <Icon size={23} strokeWidth={2.4} aria-hidden="true" />
    </span>
  );
}

function PlanCard({
  plan,
  selectedMonths,
  pricing,
  mobileCarousel = false,
}: {
  plan: PricingPlan;
  selectedMonths: SubscriptionDurationMonths;
  pricing: SubscriptionPricing;
  mobileCarousel?: boolean;
}) {
  const isFeatured = plan.recommended === true;
  const offer = plan.id === "free"
    ? null
    : getSubscriptionOffers(plan.id, pricing).find((item) => item.durationMonths === selectedMonths) ?? null;
  const monthlyOffer = plan.id === "free" ? null : getSubscriptionOffers(plan.id, pricing)[0];
  const displayedOffer = offer ?? monthlyOffer;
  const displayedMonths = offer?.durationMonths ?? 1;

  return (
    <article
      className={`relative flex min-h-full flex-col rounded-[24px] border-2 p-5 text-[#0F1E3D] shadow-[4px_4px_0_#0A1530] transition-transform sm:rounded-[28px] sm:p-6 ${
        isFeatured
          ? "border-[#0F1E3D] bg-[#FFC83D] lg:-translate-y-2 lg:shadow-[6px_8px_0_#0A1530]"
          : "border-[#E8E2D7] bg-[#FFFBF2] hover:-translate-y-0.5 hover:shadow-[5px_5px_0_#0A1530]"
      } ${mobileCarousel ? "w-[84%] max-w-[320px] shrink-0 snap-center" : "w-full"}`}
    >
      {isFeatured && (
        <span className="absolute left-1/2 top-0 -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-full border border-[#0F1E3D] bg-[#FFFBF2] px-3 py-1 text-[10px] font-black text-[#0F1E3D] shadow-[2px_2px_0_#0A1530]">
          Recommandé
        </span>
      )}

      <div className="flex items-center gap-3">
        <PlanIcon plan={plan.id} />
        <div className="min-w-0">
          <h3 className="font-bricolage text-xl font-black leading-tight sm:text-2xl">{plan.title}</h3>
          <p className="mt-0.5 text-xs font-medium text-[#5B6785]">{plan.subtitle}</p>
        </div>
      </div>

      <div className="mt-5 min-h-[104px] border-b border-[#0F1E3D]/12 pb-4">
        {plan.id === "free" ? (
          <>
            <p className="font-bricolage text-3xl font-black leading-none sm:text-4xl">0 F</p>
            <p className="mt-1 text-xs font-medium text-[#5B6785]">Pour toujours</p>
          </>
        ) : (
          <>
            <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-1">
              <p className="font-bricolage text-3xl font-black leading-none sm:text-[34px]">
                {formatFcfa(displayedOffer?.amount ?? plan.monthlyPrice)}
              </p>
              <span className="text-[11px] font-bold text-[#3F4B69]">
                / {displayedMonths === 1 ? "mois" : `${displayedMonths} mois`}
              </span>
            </div>
            {displayedOffer && displayedOffer.durationMonths > 1 ? (
              <>
                <p className="mt-1 text-[11px] font-medium text-[#5B6785]">
                  Au lieu de <del>{formatFcfa(displayedOffer.regularAmount)}</del>
                </p>
                <p className="mt-1 inline-flex rounded-full bg-[#0E7C66]/10 px-2 py-0.5 text-[10px] font-black text-[#0E7C66]">
                  Économie de {formatFcfa(displayedOffer.savings)}
                </p>
              </>
            ) : (
              <p className="mt-1 text-xs font-medium text-[#5B6785]">
                {plan.id === "pro" ? "Sans engagement" : "Accès valable 30 jours"}
              </p>
            )}
          </>
        )}
      </div>

      <ul className="mt-4 flex-1 space-y-3 text-[13px] font-bold leading-5 sm:text-sm">
        {plan.features.map(({ label, included }) => (
          <li key={label} className={`flex items-start gap-2.5 ${included ? "" : "text-[#8B94A7]"}`}>
            <span
              className={`mt-0.5 flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full ${
                included
                  ? isFeatured ? "bg-[#0F1E3D] text-[#FFC83D]" : "bg-[#0E7C66] text-white"
                  : "border border-[#A8B0BF] text-[#A8B0BF]"
              }`}
              aria-hidden="true"
            >
              {included ? <Check size={11} strokeWidth={4} /> : <span className="h-px w-2.5 bg-current" />}
            </span>
            <span className={included ? "" : "line-through decoration-[#A8B0BF]/70 decoration-1"}>
              {!included && <span className="sr-only">Non inclus : </span>}
              {label}
            </span>
          </li>
        ))}
      </ul>

      <Link
        href="/inscription"
        className={`mt-6 block w-full rounded-full border-2 border-[#0F1E3D] py-3 text-center font-bricolage text-sm font-black transition-transform hover:-translate-y-0.5 active:translate-y-0 ${
          isFeatured
            ? "bg-[#0F1E3D] text-[#FFC83D] shadow-[3px_3px_0_#0A1530]"
            : "bg-white text-[#0F1E3D] shadow-[3px_3px_0_#0F1E3D]"
        }`}
      >
        {plan.id === "free" ? "Démarrer gratuitement" : `Passer à ${plan.title}`}
      </Link>
    </article>
  );
}

export function SubscriptionPricingCards({
  pricing,
  layout = "desktop",
  shopSubdomainsEnabled = false,
}: {
  pricing: SubscriptionPricing | null;
  layout?: "mobile" | "desktop";
  shopSubdomainsEnabled?: boolean;
}) {
  const currentPricing = pricing ?? fallbackPricing;
  const [selectedMonths, setSelectedMonths] = useState<SubscriptionDurationMonths>(1);

  const plans = useMemo<PricingPlan[]>(() => [
    {
      id: "free",
      title: "Gratuit",
      subtitle: "Pour démarrer",
      monthlyPrice: 0,
      features: [
        { label: "Jusqu’à 10 produits en ligne", included: true },
        { label: "1 photo par produit", included: true },
        { label: "Badge vérifié Jaaymaa", included: false },
        { label: "Mise en avant dans le Market", included: false },
        { label: "Pixels Meta/TikTok et catalogue XML", included: false },
        { label: "Lien public jaaymaa.com/nom-de-boutique", included: true },
      ],
    },
    {
      id: "pro",
      title: "Pro",
      subtitle: "Pour développer ta boutique",
      monthlyPrice: currentPricing.proPriceXof,
      recommended: true,
      features: [
        { label: "Jusqu’à 75 produits en ligne", included: true },
        { label: "Jusqu’à 3 photos par produit", included: true },
        { label: "Badge vérifié Jaaymaa", included: true },
        { label: "Mise en avant dans le Market", included: false },
        { label: "Pixels Meta/TikTok et catalogue XML", included: true },
        { label: "Lien public jaaymaa.com/nom-de-boutique", included: true },
      ],
    },
    {
      id: "pro_plus",
      title: "Pro+",
      subtitle: "Pour vendre au maximum",
      monthlyPrice: currentPricing.proPlusPriceXof,
      features: [
        { label: "Jusqu’à 150 produits en ligne", included: true },
        { label: "Jusqu’à 5 photos par produit + 1 vidéo", included: true },
        { label: "Badge vérifié Jaaymaa Pro+", included: true },
        { label: "Boutique et produits mis en avant dans le Market", included: true },
        { label: "Pixels Meta/TikTok et catalogue XML", included: true },
        ...(shopSubdomainsEnabled
          ? [{ label: "Sous-domaine personnalisé : nom-de-boutique.jaaymaa.com", included: true as const }]
          : []),
      ],
    },
  ], [currentPricing, shopSubdomainsEnabled]);

  const durationOptions = useMemo(() => {
    const options: { months: SubscriptionDurationMonths; discount: number }[] = [
      { months: 1, discount: 0 },
    ];
    for (const months of [6, 12] as const) {
      const offers = (["pro", "pro_plus"] as const)
        .flatMap((plan) => getSubscriptionOffers(plan, currentPricing))
        .filter((offer) => offer.durationMonths === months);
      if (offers.length > 0) {
        options.push({ months, discount: Math.max(...offers.map((offer) => offer.discountPercent)) });
      }
    }
    return options;
  }, [currentPricing]);

  return (
    <div className="mt-7 sm:mt-8">
      <div className="mx-auto max-w-[520px] rounded-full border border-white/20 bg-[#FFFBF2] p-1.5 shadow-sm">
        <div className="grid gap-1" style={{ gridTemplateColumns: `repeat(${durationOptions.length}, minmax(0, 1fr))` }} role="radiogroup" aria-label="Durée de paiement">
          {durationOptions.map(({ months, discount }) => {
            const selected = selectedMonths === months;
            return (
              <button
                key={months}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => setSelectedMonths(months)}
                className={`flex min-h-10 items-center justify-center gap-2 rounded-full px-3 py-2 text-[11px] font-black transition-colors sm:text-xs ${
                  selected ? "bg-white text-[#0F1E3D] shadow-sm" : "text-[#5B6785] hover:bg-white/70"
                }`}
              >
                <span>{months === 1 ? "Mensuel" : `${months} mois`}</span>
                {discount > 0 && (
                  <span className={`rounded-full px-1.5 py-0.5 text-[9px] font-black ${
                    selected ? "bg-[#D9F1E9] text-[#0E7C66]" : "bg-[#0E7C66]/10 text-[#0E7C66]"
                  }`}>
                    −{discount}%
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
      <p className="mt-2 text-center text-[10px] font-medium text-[#C3CCE6] sm:text-xs">
        Paiement en une fois · les offres dépendent du plan choisi
      </p>
      {shopSubdomainsEnabled && (
        <p className="mx-auto mt-3 max-w-3xl text-center text-[11px] font-medium leading-5 text-[#C3CCE6] sm:text-xs">
          Les boutiques Pro+ disposent de leur sous-domaine personnalisé. Les boutiques Gratuit et Pro gardent leur lien public.
        </p>
      )}

      {layout === "mobile" ? (
        <div className="-mx-5 mt-2 flex snap-x snap-mandatory gap-4 overflow-x-auto px-5 pb-3 pt-4 scrollbar-none">
          {plans.map((plan) => (
            <PlanCard
              key={plan.id}
              plan={plan}
              selectedMonths={selectedMonths}
              pricing={currentPricing}
              mobileCarousel
            />
          ))}
        </div>
      ) : (
        <div className="mx-auto mt-8 grid max-w-6xl grid-cols-1 items-stretch gap-5 sm:grid-cols-2 sm:gap-6 lg:grid-cols-3">
          {plans.map((plan) => (
            <PlanCard key={plan.id} plan={plan} selectedMonths={selectedMonths} pricing={currentPricing} />
          ))}
        </div>
      )}
    </div>
  );
}
