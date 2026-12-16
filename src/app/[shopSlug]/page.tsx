import { notFound } from "next/navigation";
import Image from "next/image";
import ProductList from "./ProductList";
import CartButton from "./CartButton";
import ShopBackButton from "./ShopBackButton";
import ShopDescription from "./ShopDescription";
import { formatFcfa } from "@/lib/money";
import { getImageUrl } from "@/lib/images";
import { waLink } from "@/lib/whatsapp";
import TrackVisit from "@/components/TrackVisit";
import MarketingPixel from "@/components/MarketingPixel";
import { cache } from "react";
import { getShopBySlug as getShopBySlugFromDb } from "@/services/shop.service";
import { DEFAULT_SHOP_THEME, hexToRgba, isValidShopThemeColor } from "@/lib/shop-theme";
import { getEffectivePlan, isPaidPlan } from "@/lib/plans";
import { getRequestOrigin } from "@/lib/site-url";
import { getSocialImageUrl } from "@/lib/social-metadata";
import { getPlatformOrigin, getShopPublicUrl, getShopRouteBase, isCurrentShopSubdomain } from "@/lib/shop-domain-server";
import ShopVerificationBadge from "@/components/ShopVerificationBadge";
import ShopReportForm from "./ShopReportForm";
import { Clock, MapPin, MessageCircle, ShoppingBag, Truck } from "lucide-react";

export const revalidate = 60;

const getShopBySlug = cache(async (shopSlug: string) => {
  return getShopBySlugFromDb(shopSlug);
});

export async function generateMetadata({ params }: { params: Promise<{ shopSlug: string }> }) {
  const { shopSlug } = await params;
  const shop = await getShopBySlug(shopSlug);
  if (!shop || !shop.isPublished) {
    return { title: "Boutique introuvable | Jaaymaa", robots: { index: false, follow: false } };
  }

  const origin = await getRequestOrigin();
  const url = getShopPublicUrl(shop, origin);
  const title = `${shop.name} | Jaaymaa`;
  const description = (shop.tagline || shop.description || `Découvre la boutique ${shop.name} sur Jaaymaa.`)
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 200);
  const firstProductImage = shop.products?.find((product) => product.imageUrls?.[0])?.imageUrls?.[0];
  const image = getSocialImageUrl(
    origin,
    getImageUrl(shop.coverKey ?? shop.coverUrl),
    firstProductImage,
    getImageUrl(shop.logoKey ?? shop.logoUrl),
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
      images: [{ url: image, alt: `Aperçu de la boutique ${shop.name}` }],
    },
    twitter: { card: "summary_large_image", title, description, images: [image] },
  };
}

function getShopInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return `${words[0][0]}${words[1][0]}`.toUpperCase();
  }
  return name.trim().slice(0, 2).toUpperCase() || "JM";
}

export default async function ShopPage({ params, searchParams }: {
  params: Promise<{ shopSlug: string }>;
  searchParams: Promise<{ from?: string }>;
}) {
  const [{ shopSlug }, { from }] = await Promise.all([params, searchParams]);

  const shop = await getShopBySlug(shopSlug);
  if (!shop || !shop.isPublished) notFound();
  const effectivePlan = getEffectivePlan(shop.plan, shop.planExpiresAt);
  const shopRouteBase = await getShopRouteBase(shop.slug, effectivePlan, shop.planExpiresAt);
  const hasMarketingTools = isPaidPlan(effectivePlan);
  const themeColor = isValidShopThemeColor(shop.themeColor)
    ? shop.themeColor
    : DEFAULT_SHOP_THEME;
  const shopInitials = getShopInitials(shop.name);
  const whatsappHref = shop.whatsapp ? waLink(shop.whatsapp) : null;

  const activeProducts = (shop.products ?? []).filter((p) => p.isActive);
  activeProducts.sort((a, b) => (a.position ?? 0) - (b.position ?? 0));
  const productsWithImages = activeProducts.map((product) => ({
    ...product,
    imageUrls: product.imageUrls ?? product.images?.map((i) => i.url) ?? [],
    imageUrl: product.imageUrl ?? product.images?.[0]?.url ?? null,
    videoKey: product.videoKey ?? null,
    videoUrl: product.videoUrl ?? (product.videoKey ? getImageUrl(product.videoKey) : null),
  }));

  const fees = shop.deliveryZones?.map((zone) => zone.fee) ?? [];
  const lowestFee = fees.length ? Math.min(...fees) : shop.deliveryFee;
  const lowestDeliveryFee = lowestFee === 0 ? "gratuite" : `à partir de ${formatFcfa(lowestFee)}`;
  const deliveryFeeBadgeText = lowestFee === 0 ? "Gratuite" : `Dès ${formatFcfa(lowestFee)}`;

  const origin = await getRequestOrigin();
  const shopBackHref = await isCurrentShopSubdomain(shop.slug)
    ? new URL("/market", getPlatformOrigin(origin)).toString()
    : "/market";
  const shopPublicUrl = getShopPublicUrl(shop, origin);
  const logoImageUrl = getImageUrl(shop.logoKey ?? shop.logoUrl);
  const storeJsonLd = {
    "@context": "https://schema.org",
    "@type": "Store",
    name: shop.name,
    url: shopPublicUrl,
    ...(shop.description || shop.headline || shop.tagline
      ? { description: (shop.description || shop.headline || shop.tagline || "").slice(0, 300) }
      : {}),
    ...(logoImageUrl ? { image: new URL(logoImageUrl, origin).toString() } : {}),
    ...(shop.area || shop.quartier
      ? {
        address: {
          "@type": "PostalAddress",
          addressLocality: shop.area || shop.quartier,
          addressCountry: "SN",
        },
      }
      : {}),
    hasOfferCatalog: {
      "@type": "OfferCatalog",
      name: `Catalogue ${shop.name}`,
      itemListElement: productsWithImages.slice(0, 20).map((product, index) => {
        const productImage = product.imageUrl ? new URL(product.imageUrl, origin).toString() : undefined;
        return {
          "@type": "ListItem",
          position: index + 1,
          item: {
            "@type": "Product",
            name: product.name,
            ...(productImage ? { image: productImage } : {}),
            offers: {
              "@type": "Offer",
              priceCurrency: "XOF",
              price: product.price,
              availability:
                product.stock > 0
                  ? "https://schema.org/InStock"
                  : "https://schema.org/OutOfStock",
              url: `${shopPublicUrl}?product=${encodeURIComponent(product.id)}`,
            },
          },
        };
      }),
    },
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#FFFBF2]">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(storeJsonLd).replace(/</g, "\\u003c"),
        }}
      />
      <TrackVisit shopId={shop.id} />
      <MarketingPixel
        facebookPixelId={hasMarketingTools ? shop.facebookPixelId : null}
        tiktokPixelId={hasMarketingTools ? shop.tiktokPixelId : null}
        event="PageView"
        eventData={{
          content_name: shop.name,
          content_type: "storefront",
        }}
      />

      {/* ─── BANNIÈRE, IDENTITÉ BOUTIQUE & INFOS LIVRAISON ─── */}
      <section className="mx-auto w-full max-w-xl px-4 pt-[calc(0.6rem+env(safe-area-inset-top))] md:max-w-[1280px] md:px-12 md:pt-5">
        <div
          className="relative -mx-1 aspect-[5/2] overflow-hidden rounded-[22px] shadow-sm md:mx-0 md:aspect-auto md:h-[210px] md:rounded-[28px]"
          style={{
            background: `linear-gradient(135deg, rgba(15,30,61,0.88) 0%, ${hexToRgba(themeColor, 0.85)} 65%, ${hexToRgba(themeColor, 0.72)} 100%)`,
          }}
        >
          {shop.coverKey ? (
            <>
              <Image
                src={getImageUrl(shop.coverKey)!}
                alt={`Couverture de ${shop.name}`}
                fill
                priority
                sizes="(min-width: 768px) 1184px, 100vw"
                className="object-cover"
                unoptimized
              />
              <div
                aria-hidden="true"
                className="absolute inset-0"
                style={{
                  background: `linear-gradient(180deg, rgba(15,30,61,0.26) 0%, ${hexToRgba(themeColor, 0.14)} 100%)`,
                }}
              />
            </>
          ) : (
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
              <span className="absolute -left-10 -top-10 h-44 w-44 rounded-full bg-white/10" />
              <span className="absolute right-4 top-2 h-36 w-36 rounded-full bg-white/10 md:right-24 md:h-52 md:w-52" />
              <span
                className="absolute -bottom-16 left-1/3 h-40 w-40 rounded-full opacity-25"
                style={{ backgroundColor: themeColor }}
              />
            </div>
          )}

          <div className="relative z-10 flex items-center justify-between px-3 pt-3 md:px-5 md:pt-5">
            <ShopBackButton returnToSeller={from === "seller"} fallbackHref={shopBackHref} />
            {whatsappHref && (
              <a
                href={whatsappHref}
                target="_blank"
                rel="noreferrer"
                data-ga-event="generate_lead"
                data-ga-method="whatsapp"
                data-ga-shop={shop.slug}
                aria-label="Contacter sur WhatsApp"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#0F1E3D]/12 bg-white/95 text-[#0F1E3D] shadow-sm backdrop-blur transition-all hover:bg-white active:scale-90 md:hidden"
              >
                <MessageCircle size={18} strokeWidth={2.2} />
              </a>
            )}
          </div>
        </div>

        <div className="relative z-10 flex flex-col md:flex-row md:items-start md:justify-between md:gap-6">
          <div className="flex min-w-0 flex-1 flex-col items-center md:flex-row md:items-start md:gap-4">
            <div className="-mt-9 mb-3 inline-block shrink-0 md:-mt-16 md:mb-0 md:ml-5">
              <div className="relative h-[76px] w-[76px] overflow-visible rounded-full border-[3.5px] border-[#FFFBF2] bg-[#0F1E3D] shadow-md md:h-28 md:w-28 md:border-[5px]">
                <div className="absolute inset-0 flex items-center justify-center overflow-hidden rounded-full bg-[#0F1E3D]">
                  {shop.logoKey ? (
                    <Image
                      src={getImageUrl(shop.logoKey)!}
                      alt={`Logo de ${shop.name}`}
                      fill
                      sizes="112px"
                      className="bg-white object-contain p-1"
                      unoptimized
                    />
                  ) : (
                    <span className="font-bricolage text-xl font-black tracking-tight text-[#FFC83D] md:text-2xl">
                      {shopInitials}
                    </span>
                  )}
                </div>
                <ShopVerificationBadge plan={effectivePlan} size={24} />
              </div>
            </div>

            <div className="w-full min-w-0 flex-1 text-center md:w-auto md:pt-2 md:text-left">
              <h1 className="font-bricolage text-[22px] font-black leading-tight tracking-tight text-[#0F1E3D] sm:text-2xl md:text-3xl [overflow-wrap:anywhere]">
                {shop.name}
              </h1>

              {(shop.headline || shop.tagline) && (
                <p className="mt-0.5 text-sm font-medium text-[#5B6785] md:text-base">
                  {shop.headline || shop.tagline}
                </p>
              )}
            </div>
          </div>

          {whatsappHref && (
            <a
              href={whatsappHref}
              target="_blank"
              rel="noreferrer"
              data-ga-event="generate_lead"
              data-ga-method="whatsapp"
              data-ga-shop={shop.slug}
              className="hidden shrink-0 items-center gap-2 rounded-full bg-[#0E7C66] px-5 py-2.5 text-sm font-bold text-white shadow-sm transition-colors hover:bg-[#0B6654] md:mt-3 md:inline-flex"
            >
              <MessageCircle size={16} strokeWidth={2.2} />
              <span>Écrire à la boutique</span>
            </a>
          )}
        </div>

        {(shop.area || shop.quartier || shop.category || (typeof shop.rating === "number" && Number.isFinite(shop.rating) && shop.rating > 0)) && (
          <div className="mt-3 flex flex-wrap items-center justify-center gap-2 text-xs font-semibold text-[#5B6785] md:mt-4 md:justify-start">
            {(shop.area || shop.quartier) && (
              <span className="inline-flex items-center gap-1">
                <MapPin size={14} className="shrink-0 text-[#5B6785]" />
                <span>{shop.area || shop.quartier}</span>
              </span>
            )}
            {shop.category && (
              <span
                className="rounded-full px-3 py-0.5 text-[11px] font-extrabold text-[#0F1E3D]"
                style={{ backgroundColor: hexToRgba(themeColor, 0.16) }}
              >
                {shop.category}
              </span>
            )}
            {typeof shop.rating === "number" && Number.isFinite(shop.rating) && shop.rating > 0 && (
              <span className="rounded-full bg-[#FFC83D]/35 px-2.5 py-0.5 text-[11px] font-black text-[#0F1E3D]">
                ★ {new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 }).format(shop.rating)}
              </span>
            )}
          </div>
        )}

        {shop.description && (
          <ShopDescription
            text={shop.description}
            className="mx-auto text-center md:mx-0 md:text-left"
          />
        )}

        <div className={`mt-4 grid gap-2.5 ${shop.deliveryNote ? "grid-cols-2 md:max-w-[460px]" : "grid-cols-1 md:max-w-[230px]"}`}>
          <div className="flex items-center gap-2.5 rounded-2xl border border-[#0F1E3D]/10 bg-white p-3 shadow-[0_1px_4px_rgba(15,30,61,0.03)]">
            <span
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[#0F1E3D]"
              style={{ backgroundColor: hexToRgba(themeColor, 0.16) }}
            >
              <Truck size={16} strokeWidth={2.2} />
            </span>
            <div className="min-w-0">
              <p className="truncate text-[13px] font-black leading-tight text-[#0F1E3D]">
                {deliveryFeeBadgeText}
              </p>
              <p className="mt-0.5 truncate text-[11px] font-medium text-[#5B6785]">
                Frais de livraison
              </p>
            </div>
          </div>

          {shop.deliveryNote && (
            <div className="flex items-center gap-2.5 rounded-2xl border border-[#0F1E3D]/10 bg-white p-3 shadow-[0_1px_4px_rgba(15,30,61,0.03)]">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#0E7C66]/12 text-[#0E7C66]">
                <Clock size={16} strokeWidth={2.2} />
              </span>
              <div className="min-w-0">
                <p className="truncate text-[13px] font-black leading-tight text-[#0F1E3D]">
                  {shop.deliveryNote}
                </p>
                <p className="mt-0.5 truncate text-[11px] font-medium text-[#5B6785]">
                  Livraison
                </p>
              </div>
            </div>
          )}
        </div>

        <div aria-hidden="true" className="my-5 border-t border-[#0F1E3D]/10 md:my-6" />
      </section>

      {/* Catalogue interactif (mobile & desktop) */}
      <div className="mx-auto w-full max-w-xl flex-1 px-4 pt-1 pb-0 md:max-w-[1280px] md:px-12 md:pb-2">
        {activeProducts.length === 0 ? (
          <div className="mx-auto mb-4 max-w-xl rounded-2xl border border-[#0F1E3D]/12 bg-white py-16 text-center shadow-sm">
            <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-2xl bg-[#FFC83D]/20">
              <ShoppingBag size={28} className="text-[#0F1E3D]" />
            </div>
            <p className="font-bricolage font-bold text-ink md:text-lg">Aucun produit disponible</p>
            <p className="mt-1 text-sm" style={{ color: "#3F4B69" }}>Cette boutique n&apos;a pas encore de produits.</p>
          </div>
        ) : (
          <ProductList
            products={productsWithImages}
            shopId={shop.id}
            shopSlug={shop.slug}
            shopRouteBase={shopRouteBase}
            shopName={shop.name}
            shopInitials={shopInitials}
            shopLogoUrl={logoImageUrl ?? null}
            shopPlan={effectivePlan}
            whatsappHref={whatsappHref}
            returnToSeller={from === "seller"}
            themeColor={themeColor}
            lowestDeliveryFee={lowestDeliveryFee}
          />
        )}
      </div>

      <ShopReportForm shopId={shop.id} shopName={shop.name} whatsappHref={whatsappHref} />

      {/* ─── Barre panier flottante (mobile uniquement) ─── */}
      <CartButton shopId={shop.id} shopRouteBase={shopRouteBase} themeColor={themeColor} />
    </div>
  );
}
