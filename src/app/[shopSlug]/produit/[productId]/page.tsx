import { cache } from "react";
import { notFound } from "next/navigation";
import { getShopBySlug as getShopBySlugFromDb } from "@/services/shop.service";
import { getProductById } from "@/services/product.service";
import { getImageUrl } from "@/lib/images";
import { formatFcfa } from "@/lib/money";
import { waLink } from "@/lib/whatsapp";
import { DEFAULT_SHOP_THEME, isValidShopThemeColor } from "@/lib/shop-theme";
import { getEffectivePlan, isPaidPlan } from "@/lib/plans";
import { getRequestOrigin } from "@/lib/site-url";
import { getSocialImageUrl } from "@/lib/social-metadata";
import { getShopPublicUrl, getShopRouteBase } from "@/lib/shop-domain-server";
import { getProductStartingPrice, parseProductOptionsJson } from "@/lib/product-variants";
import TrackVisit from "@/components/TrackVisit";
import MarketingPixel from "@/components/MarketingPixel";
import ProductDetailClient from "./ProductDetailClient";

export const revalidate = 60;

const getShopBySlug = cache(async (shopSlug: string) => getShopBySlugFromDb(shopSlug));
const getCachedProduct = cache(async (productId: string) => getProductById(productId));

type Params = Promise<{ shopSlug: string; productId: string }>;

export async function generateMetadata({ params }: { params: Params }) {
  const { shopSlug, productId } = await params;
  const [shop, product] = await Promise.all([
    getShopBySlug(shopSlug),
    getCachedProduct(productId),
  ]);

  if (!shop || !shop.isPublished || !product || product.shopId !== shop.id || !product.isActive) {
    return { title: "Produit introuvable | Jaaymaa", robots: { index: false, follow: false } };
  }

  const origin = await getRequestOrigin();
  const url = getShopPublicUrl(
    shop,
    origin,
    `/produit/${encodeURIComponent(product.id)}`
  );
  const title = `${product.name} · ${shop.name} | Jaaymaa`;
  const productOptions = parseProductOptionsJson(product.optionsJson);
  const startingPrice = getProductStartingPrice(product.price, productOptions);
  const priceLabel = productOptions.some((option) => option.priceByValue !== undefined)
    ? "À partir de"
    : "Prix :";
  const description = (
    `${priceLabel} ${formatFcfa(startingPrice)} chez ${shop.name} sur Jaaymaa.` +
    (product.description ? ` ${product.description}` : "")
  )
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 200);
  const image = getSocialImageUrl(
    origin,
    product.imageUrls?.[0] ?? product.imageUrl ?? undefined,
    getImageUrl(shop.logoKey ?? shop.logoUrl)
  );

  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      type: "website",
      siteName: "Jaaymaa",
      locale: "fr_SN",
      title,
      description,
      url,
      images: [{ url: image, alt: product.name }],
    },
    twitter: { card: "summary_large_image", title, description, images: [image] },
  };
}

export default async function ProductDetailPage({ params }: { params: Params }) {
  const { shopSlug, productId } = await params;
  const [shop, product] = await Promise.all([
    getShopBySlug(shopSlug),
    getCachedProduct(productId),
  ]);

  if (!shop || !shop.isPublished || !product || product.shopId !== shop.id || !product.isActive) {
    notFound();
  }

  const effectivePlan = getEffectivePlan(shop.plan, shop.planExpiresAt);
  const shopRouteBase = await getShopRouteBase(shop.slug, effectivePlan, shop.planExpiresAt);
  const isVerified = isPaidPlan(effectivePlan);
  const themeColor = isValidShopThemeColor(shop.themeColor)
    ? shop.themeColor
    : DEFAULT_SHOP_THEME;

  const lowestDeliveryFee = (() => {
    const fees = shop.deliveryZones?.map((zone) => zone.fee) ?? [];
    const lowestFee = fees.length ? Math.min(...fees) : shop.deliveryFee;
    return lowestFee === 0 ? "gratuite" : `dès ${formatFcfa(lowestFee)}`;
  })();

  const relatedProducts = (shop.products ?? [])
    .filter((p) => p.isActive && p.id !== product.id)
    .sort((a, b) => (a.position ?? 0) - (b.position ?? 0))
    .slice(0, 4)
    .map((p) => ({
      ...p,
      imageUrls: p.imageUrls ?? p.images?.map((i) => i.url) ?? [],
      imageUrl: p.imageUrl ?? p.images?.[0]?.url ?? null,
      videoKey: p.videoKey ?? null,
      videoUrl: p.videoUrl ?? (p.videoKey ? getImageUrl(p.videoKey) : null),
    }));

  const normalizedProduct = {
    ...product,
    imageUrls:
      product.imageUrls && product.imageUrls.length > 0
        ? product.imageUrls
        : product.images?.map((i) => getImageUrl(i.url)).filter((u): u is string => Boolean(u)) ?? [],
    imageUrl:
      product.imageUrl ??
      (product.images?.[0]?.url ? getImageUrl(product.images[0].url) : null) ??
      null,
    videoUrl: product.videoUrl ?? (product.videoKey ? getImageUrl(product.videoKey) : null),
  };

  const whatsappHref = shop.whatsapp
    ? waLink(
        shop.whatsapp,
        `Bonjour ${shop.name}, je souhaite avoir des informations sur "${product.name}".`
      )
    : null;

  return (
    <>
      <TrackVisit shopId={shop.id} />
      {isVerified && (
        <MarketingPixel
          facebookPixelId={shop.facebookPixelId}
          tiktokPixelId={shop.tiktokPixelId}
        />
      )}

      <ProductDetailClient
        key={normalizedProduct.id}
        shop={{
          id: shop.id,
          slug: shop.slug,
          name: shop.name,
          logoUrl: getImageUrl(shop.logoKey ?? shop.logoUrl) ?? null,
          category: shop.category ?? null,
          area: shop.area || shop.quartier || null,
          deliveryNote: shop.deliveryNote ?? null,
          plan: effectivePlan,
          themeColor,
          lowestDeliveryFee,
          acceptsCash: Boolean(shop.acceptsCash),
          hasWave: Boolean(shop.waveNumber || shop.wavePaymentLink),
          hasOrangeMoney: Boolean(shop.orangeMoneyNumber),
          whatsappHref,
        }}
        product={normalizedProduct}
        relatedProducts={relatedProducts}
        shopRouteBase={shopRouteBase}
      />

    </>
  );
}
