import { getEffectivePlan } from "@/lib/plans";

export const SHOP_ROOT_DOMAIN = "jaaymaa.com";

type ShopDomainData = {
  slug: string;
  plan?: string | null;
  planExpiresAt?: number | string | Date | null;
};

function hostName(host: string): string {
  return host.trim().toLowerCase().split(":")[0];
}

export function getShopSubdomain(slug: string): string {
  return `${slug.trim().toLowerCase()}.${SHOP_ROOT_DOMAIN}`;
}

export function isShopSubdomainHost(host: string, slug: string): boolean {
  return hostName(host) === getShopSubdomain(slug);
}

export function getShopDomainHref(
  shop: ShopDomainData,
  suffix = "",
  shopSubdomainsEnabled = false
): string {
  const safeSlug = encodeURIComponent(shop.slug.trim().toLowerCase());
  const cleanSuffix = suffix && !suffix.startsWith("/") && !suffix.startsWith("?")
    ? `/${suffix}`
    : suffix;
  const effectivePlan = getEffectivePlan(shop.plan, shop.planExpiresAt);

  if (shopSubdomainsEnabled && effectivePlan === "pro_plus") {
    return `https://${getShopSubdomain(safeSlug)}${cleanSuffix}`;
  }

  return `/${safeSlug}${cleanSuffix}`;
}
