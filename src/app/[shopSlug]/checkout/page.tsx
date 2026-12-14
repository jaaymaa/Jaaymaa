import { notFound } from "next/navigation";
import { getShopBySlug } from "@/services/shop.service";
import CheckoutClient from "./CheckoutClient";
import { getShopRouteBase } from "@/lib/shop-domain-server";

export default async function CheckoutPage({
  params,
}: {
  params: Promise<{ shopSlug: string }>;
}) {
  const { shopSlug } = await params;
  const shop = await getShopBySlug(shopSlug);

  if (!shop || !shop.isPublished) notFound();
  const shopRouteBase = await getShopRouteBase(shop.slug, shop.plan, shop.planExpiresAt);

  return (
    <CheckoutClient
      shopSlug={shop.slug}
      shopRouteBase={shopRouteBase}
      shop={{
        id: shop.id,
        name: shop.name,
        deliveryFee: shop.deliveryFee,
        deliveryZones: shop.deliveryZones ?? [],
      }}
    />
  );
}
