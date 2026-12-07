export type SubscriptionPlan = "pro" | "pro_plus";
export type SubscriptionDurationMonths = 1 | 6 | 12;

export type SubscriptionPricing = {
  proPriceXof: number;
  proPlusPriceXof: number;
  pro6MonthDiscountPercent: number;
  pro12MonthDiscountPercent: number;
  proPlus6MonthDiscountPercent: number;
  proPlus12MonthDiscountPercent: number;
};

export type SubscriptionOffer = {
  durationMonths: SubscriptionDurationMonths;
  discountPercent: number;
  regularAmount: number;
  amount: number;
  savings: number;
};

export function getSubscriptionOffers(
  plan: SubscriptionPlan,
  pricing: SubscriptionPricing
): SubscriptionOffer[] {
  const monthlyPrice = plan === "pro_plus" ? pricing.proPlusPriceXof : pricing.proPriceXof;
  const sixMonthDiscount = plan === "pro_plus"
    ? pricing.proPlus6MonthDiscountPercent
    : pricing.pro6MonthDiscountPercent;
  const twelveMonthDiscount = plan === "pro_plus"
    ? pricing.proPlus12MonthDiscountPercent
    : pricing.pro12MonthDiscountPercent;

  return ([
    { durationMonths: 1 as const, discountPercent: 0 },
    { durationMonths: 6 as const, discountPercent: sixMonthDiscount },
    { durationMonths: 12 as const, discountPercent: twelveMonthDiscount },
  ] as const)
    .filter((offer) => offer.durationMonths === 1 || offer.discountPercent > 0)
    .map(({ durationMonths, discountPercent }) => {
      const regularAmount = monthlyPrice * durationMonths;
      const amount = Math.max(1, Math.round(regularAmount * (100 - discountPercent) / 100));
      return {
        durationMonths,
        discountPercent,
        regularAmount,
        amount,
        savings: regularAmount - amount,
      };
    });
}

export function getSubscriptionOffer(
  plan: SubscriptionPlan,
  durationMonths: number,
  pricing: SubscriptionPricing
): SubscriptionOffer | null {
  if (durationMonths !== 1 && durationMonths !== 6 && durationMonths !== 12) return null;
  return getSubscriptionOffers(plan, pricing)
    .find((offer) => offer.durationMonths === durationMonths) ?? null;
}

export function isValidSubscriptionDiscount(value: number) {
  return Number.isSafeInteger(value) && value >= 0 && value <= 90;
}
