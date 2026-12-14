import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { getRequestOrigin } from "@/lib/site-url";
import { areShopSubdomainsEnabled, getShopPublicUrl, isCurrentShopSubdomain } from "@/lib/shop-domain-server";
import { getEffectivePlan } from "@/lib/plans";
import { getShopBySlug } from "@/services/shop.service";

export default async function ShopDomainLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ shopSlug: string }>;
}) {
  if (areShopSubdomainsEnabled()) {
    const { shopSlug } = await params;
    const shop = await getShopBySlug(shopSlug);
    if (shop) {
      const isProPlus = getEffectivePlan(shop.plan, shop.planExpiresAt) === "pro_plus";
      const onShopSubdomain = await isCurrentShopSubdomain(shopSlug);
      if (isProPlus !== onShopSubdomain) {
        const origin = await getRequestOrigin();
        redirect(getShopPublicUrl(shop, origin));
      }
    }
  }

  return children;
}
