import { headers } from "next/headers";
import { getEffectivePlan } from "@/lib/plans";
import { getShopDomainHref, isShopSubdomainHost, SHOP_ROOT_DOMAIN } from "@/lib/shop-domain";

type ShopDomainData = {
  slug: string;
  plan?: string | null;
  planExpiresAt?: number | string | Date | null;
};

export function areShopSubdomainsEnabled(): boolean {
  return process.env.SHOP_SUBDOMAINS_ENABLED === "true";
}

export function getPlatformOrigin(requestOrigin: string): string {
  if (areShopSubdomainsEnabled()) return `https://${SHOP_ROOT_DOMAIN}`;
  return new URL(requestOrigin).origin;
}

export function getShopPublicUrl(
  shop: ShopDomainData,
  requestOrigin: string,
  suffix = ""
): string {
  const enabled = areShopSubdomainsEnabled();
  const href = getShopDomainHref(shop, suffix, enabled);
  if (href.startsWith("https://")) return href;

  const origin = getPlatformOrigin(requestOrigin);
  return new URL(href, origin).toString();
}

export async function getShopRouteBase(slug: string, plan?: string | null, planExpiresAt?: number | string | Date | null): Promise<string> {
  if (!areShopSubdomainsEnabled() || getEffectivePlan(plan, planExpiresAt) !== "pro_plus") {
    return `/${encodeURIComponent(slug)}`;
  }

  const requestHeaders = await headers();
  const host = requestHeaders.get("host") ?? "";
  return isShopSubdomainHost(host, slug) ? "" : `/${encodeURIComponent(slug)}`;
}

export async function isCurrentShopSubdomain(slug: string): Promise<boolean> {
  if (!areShopSubdomainsEnabled()) return false;
  const requestHeaders = await headers();
  return isShopSubdomainHost(requestHeaders.get("host") ?? "", slug);
}
