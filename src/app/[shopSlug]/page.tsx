import { notFound } from "next/navigation";
import Image from "next/image";
import ProductList from "./ProductList";
import CartButton from "./CartButton";
import ShopBackButton from "./ShopBackButton";
import { formatFcfa } from "@/lib/money";
import { getImageUrl } from "@/lib/images";
import { waLink } from "@/lib/whatsapp";
import TrackVisit from "@/components/TrackVisit";
import MarketingPixel from "@/components/MarketingPixel";
import { cache } from "react";
import { getShopBySlug as getShopBySlugFromDb } from "@/services/shop.service";
import { DEFAULT_SHOP_THEME, getShopThemeForeground, isValidShopThemeColor } from "@/lib/shop-theme";
import { getEffectivePlan, isPaidPlan } from "@/lib/plans";
import { getRequestOrigin } from "@/lib/site-url";
import { getSocialImageUrl } from "@/lib/social-metadata";
import ShopVerificationBadge from "@/components/ShopVerificationBadge";
import { MapPin, Truck, ShoppingBag } from "lucide-react";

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
  const url = new URL(`/${encodeURIComponent(shop.slug)}`, origin).toString();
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

/* ─── Wax band décorative répétée à la même taille sur mobile et desktop ─── */
function WaxBand({ color, className }: { color: string; className: string }) {
  const tile = `<svg xmlns="http://www.w3.org/2000/svg" width="36" height="24"><rect width="36" height="24" fill="#0F1E3D"/><polygon points="18,3 31,12 18,21 5,12" fill="${color}"/></svg>`;

  return (
    <div
      aria-hidden="true"
      className={className}
      style={{
        height: 24,
        borderTop: "2.5px solid #0F1E3D",
        borderBottom: "2.5px solid #0F1E3D",
        backgroundImage: `url("data:image/svg+xml,${encodeURIComponent(tile)}")`,
        backgroundRepeat: "repeat-x",
        backgroundSize: "36px 24px",
      }}
    />
  );
}

function colorWithOpacity(color: string, opacity: number) {
  const safeColor = isValidShopThemeColor(color) ? color : DEFAULT_SHOP_THEME;
  const red = parseInt(safeColor.slice(1, 3), 16);
  const green = parseInt(safeColor.slice(3, 5), 16);
  const blue = parseInt(safeColor.slice(5, 7), 16);
  return `rgba(${red}, ${green}, ${blue}, ${opacity})`;
}

export default async function ShopPage({ params, searchParams }: {
  params: Promise<{ shopSlug: string }>;
  searchParams: Promise<{ from?: string }>;
}) {
  const [{ shopSlug }, { from }] = await Promise.all([params, searchParams]);

  const shop = await getShopBySlug(shopSlug);
  if (!shop || !shop.isPublished) notFound();
  const effectivePlan = getEffectivePlan(shop.plan, shop.planExpiresAt);
  const hasMarketingTools = isPaidPlan(effectivePlan);
  const themeColor = isValidShopThemeColor(shop.themeColor)
    ? shop.themeColor
    : DEFAULT_SHOP_THEME;
  const themeForeground = getShopThemeForeground(themeColor);
  const themeSecondaryText = shop.coverKey ? "#FFFFFF" : themeForeground === "#FFFFFF" ? "#FFE3EC" : "#29364F";

  const activeProducts = (shop.products ?? []).filter((p) => p.isActive);
  activeProducts.sort((a, b) => (a.position ?? 0) - (b.position ?? 0));
  const productsWithImages = activeProducts.map((product) => ({
    ...product,
    imageUrls: product.imageUrls ?? product.images?.map((i) => i.url) ?? [],
    imageUrl: product.imageUrl ?? product.images?.[0]?.url ?? null,
    videoKey: product.videoKey ?? null,
    videoUrl: product.videoUrl ?? (product.videoKey ? getImageUrl(product.videoKey) : null),
  }));

  const lowestDeliveryFee = (() => {
    const fees = shop.deliveryZones?.map((zone) => zone.fee) ?? [];
    const lowestFee = fees.length ? Math.min(...fees) : shop.deliveryFee;
    return lowestFee === 0 ? "gratuite" : `à partir de ${formatFcfa(lowestFee)}`;
  })();

  const origin = await getRequestOrigin();
  const shopPublicUrl = new URL(`/${encodeURIComponent(shop.slug)}`, origin).toString();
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
    <div className="min-h-screen pb-28 bg-[#FFFBF2] md:pb-16">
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

      {/* ═════════════════════════════════════════════════════════════════ */}
      {/* ─── DESKTOP VIEW (Identique à jaayma-desktop.svg - 03 Boutique avec toutes les infos) ─── */}
      {/* ═════════════════════════════════════════════════════════════════ */}
      <div className="hidden md:block relative w-full" style={{ backgroundColor: themeColor }}>
        <section className="relative isolate overflow-hidden">
          <div className="absolute inset-0" aria-hidden="true">
            <div className="absolute inset-0 circle-grid-light" style={{ backgroundColor: themeColor }} />
            {shop.coverKey && (
              <Image
                src={getImageUrl(shop.coverKey)!}
                alt=""
                fill
                priority
                sizes="100vw"
                className="object-cover"
                unoptimized
              />
            )}
            <div
              className="absolute inset-0"
              style={{
                background: `linear-gradient(115deg, ${colorWithOpacity(themeColor, 0.82)}, rgba(15,30,61,0.78))`,
              }}
            />
          </div>
          <div className="relative z-10 mx-auto max-w-[1280px] px-8 pt-7 pb-9 xl:px-12">
          <div className="mb-7 flex items-center justify-between">
            <ShopBackButton returnToSeller={from === "seller"} />
            {shop.whatsapp && (
              <a
                href={waLink(shop.whatsapp)}
                target="_blank"
                rel="noreferrer"
                data-ga-event="generate_lead"
                data-ga-method="whatsapp"
                data-ga-shop={shop.slug}
                className="w-12 h-12 rounded-full border-[2.5px] border-[#0F1E3D] bg-[#FFFBF2] shadow-[3.5px_3.5px_0_#0F1E3D] flex items-center justify-center text-[#0F1E3D] hover:-translate-y-0.5 active:translate-y-0 transition-transform"
                title="Contacter sur WhatsApp"
              >
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#0F1E3D" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M4 5h16v11H9l-5 4z" />
                </svg>
              </a>
            )}
          </div>

          <div className="grid min-h-[270px] gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(280px,0.55fr)] lg:items-center">
            <div className="min-w-0 py-2">
              <div className="mb-4 flex items-center gap-4">
                {shop.logoKey && (
                  <div className="relative h-16 w-16 shrink-0 overflow-visible rounded-full border-[3px] border-[#0F1E3D] bg-[#FFFBF2] shadow-[3px_3px_0_#0F1E3D]">
                    <div className="absolute inset-0 overflow-hidden rounded-full">
                      <Image
                        src={getImageUrl(shop.logoKey)!}
                        alt={`Logo de ${shop.name}`}
                        fill
                        sizes="64px"
                        className="object-contain p-1"
                        unoptimized
                      />
                    </div>
                    <ShopVerificationBadge plan={effectivePlan} size={24} />
                  </div>
                )}
                <div className="min-w-0">
                  <h1 className="font-bricolage text-[clamp(2.5rem,4.6vw,4.25rem)] font-extrabold leading-[0.98] tracking-tight text-white [overflow-wrap:anywhere]">
                    {shop.name}
                  </h1>
                  {(shop.headline || shop.tagline || shop.area || shop.quartier) && (
                    <div className="mt-2 flex flex-wrap items-center gap-x-2 text-base font-medium text-white/90">
                      {(shop.headline || shop.tagline) && <span>{shop.headline || shop.tagline}</span>}
                      {(shop.headline || shop.tagline) && (shop.area || shop.quartier) && <span className="opacity-60">•</span>}
                      {(shop.area || shop.quartier) && (
                        <span className="inline-flex items-center gap-1.5">
                          <MapPin size={15} className="shrink-0 opacity-80" />
                          {shop.area || shop.quartier}
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {shop.description && (
                <p className="mb-5 max-w-3xl text-[15px] font-medium leading-relaxed text-white/90">
                  {shop.description}
                </p>
              )}

              <div className="flex flex-wrap items-center gap-3">
                {typeof shop.rating === "number" && Number.isFinite(shop.rating) && shop.rating > 0 && (
                  <span className="rounded-full border-[2.5px] border-[#0F1E3D] bg-[#FFC83D] px-4 py-2 text-sm font-bold text-[#0F1E3D] shadow-[3px_3px_0_#0F1E3D]">
                    ★ {new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 }).format(shop.rating)}
                  </span>
                )}
                <span className="rounded-full border-[2.5px] border-[#0F1E3D] bg-[#FFFBF2] px-4 py-2 text-sm font-bold text-[#0F1E3D] shadow-[3px_3px_0_#0F1E3D]">
                  Livraison {lowestDeliveryFee}
                </span>
                {shop.category && (
                  <span className="rounded-full border-[2.5px] border-[#0F1E3D] bg-[#0E7C66] px-4 py-2 text-sm font-bold text-white shadow-[3px_3px_0_#0F1E3D]">
                    {shop.category}
                  </span>
                )}
                {shop.deliveryNote && (
                  <span className="inline-flex items-center gap-2 rounded-full border-[2.5px] border-[#0F1E3D] bg-[#FFFBF2] px-4 py-2 text-sm font-bold text-[#0F1E3D] shadow-[3px_3px_0_#0F1E3D]">
                    <Truck size={16} className="shrink-0 text-[#0F1E3D]" />
                    <span>{shop.deliveryNote}</span>
                  </span>
                )}
              </div>
            </div>
          </div>
          </div>
          {/* La couverture descend jusqu’à la bande wax, comme sur mobile. */}
          <WaxBand color={themeColor} className="relative z-10 w-full" />
        </section>

      </div>

      {/* ═════════════════════════════════════════════════════════════════ */}
      {/* ─── MOBILE VIEW (100% Intact / Inchangé) ─── */}
      {/* ═════════════════════════════════════════════════════════════════ */}
      <div className="md:hidden">
        {/* Header mobile */}
        <div className="relative overflow-hidden" style={{ backgroundColor: themeColor }}>
          {shop.coverKey && (
            <>
              <Image
                src={getImageUrl(shop.coverKey)!}
                alt={`Couverture de ${shop.name}`}
                fill
                priority
                sizes="100vw"
                className="object-cover"
                unoptimized
              />
              <div
                className="absolute inset-0"
                style={{
                  background:
                    `linear-gradient(135deg, ${colorWithOpacity(themeColor, 0.72)}, rgba(15,30,61,0.62))`,
                }}
              />
            </>
          )}
          <div className="relative z-10">
            {/* Status bar mobile */}
            <div className="mx-auto flex max-w-xl items-center justify-between px-5 pb-0 pt-[calc(1rem+env(safe-area-inset-top))]">
              <ShopBackButton returnToSeller={from === "seller"} />
              {shop.whatsapp && (
                <a
                  href={waLink(shop.whatsapp)}
                  target="_blank"
                  rel="noreferrer"
                  data-ga-event="generate_lead"
                  data-ga-method="whatsapp"
                  data-ga-shop={shop.slug}
                  className="w-9 h-9 rounded-full bg-white border-[2px] border-ink flex items-center justify-center active:scale-90 transition-transform"
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#0F1E3D" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M4 5h16v11H9l-5 4z" />
                  </svg>
                </a>
              )}
            </div>

            {/* Shop name + info mobile */}
            <div className="mx-auto max-w-xl px-5 pb-4 pt-6">
              <div>
                <div className="flex items-center gap-3 mb-1">
                  {shop.logoKey && (
                    <div className="relative h-14 w-14 shrink-0 overflow-visible rounded-full border-[3px] border-white bg-white shadow-[3px_3px_0_#0F1E3D] sm:h-16 sm:w-16">
                      <div className="absolute inset-0 overflow-hidden rounded-full">
                        <Image
                          src={getImageUrl(shop.logoKey)!}
                          alt={`Logo de ${shop.name}`}
                          fill
                          sizes="56px"
                          className="object-contain"
                          unoptimized
                        />
                      </div>
                      <ShopVerificationBadge plan={effectivePlan} size={24} />
                    </div>
                  )}
                  <h1 className="min-w-0 font-bricolage font-black leading-tight" style={{ color: themeForeground, fontSize: "clamp(1.5rem, 8vw, 3rem)", letterSpacing: "-0.02em", overflowWrap: "anywhere" }}>
                    {shop.name}
                  </h1>
                </div>
                {(shop.headline || shop.tagline || shop.area || shop.quartier) && (
                  <div className="flex flex-wrap items-center gap-x-2 text-sm font-medium mb-2.5" style={{ color: themeSecondaryText }}>
                    {(shop.headline || shop.tagline) && (
                      <span>{shop.headline || shop.tagline}</span>
                    )}
                    {(shop.headline || shop.tagline) && (shop.area || shop.quartier) && (
                      <span className="opacity-60">•</span>
                    )}
                    {(shop.area || shop.quartier) && (
                      <span className="inline-flex items-center gap-1">
                        <MapPin size={13} className="shrink-0 opacity-80" />
                        <span>{shop.area || shop.quartier}</span>
                      </span>
                    )}
                  </div>
                )}

                {shop.description && (
                  <p className="mb-3.5 max-w-xl rounded-xl border border-white/15 bg-black/15 p-3 text-xs leading-relaxed backdrop-blur-sm" style={{ color: themeSecondaryText }}>
                    {shop.description}
                  </p>
                )}

                {/* Chips mobile */}
                <div className="flex flex-wrap gap-2">
                  {shop.category && (
                    <span className="text-xs font-bold px-3.5 py-1.5 rounded-full border-[2px] border-ink" style={{ backgroundColor: themeColor, color: themeForeground, boxShadow: "2px 2px 0 #0F1E3D" }}>
                      {shop.category}
                    </span>
                  )}
                  <span className="text-xs font-bold px-3.5 py-1.5 rounded-full border-[2px] border-ink bg-white" style={{ color: "#0F1E3D", boxShadow: "2px 2px 0 #0F1E3D" }}>
                    Livraison {lowestDeliveryFee}
                  </span>
                  {shop.deliveryNote && (
                    <span className="text-xs font-bold px-3.5 py-1.5 rounded-full border-[2px] border-ink bg-white/90 text-[#0F1E3D] inline-flex items-center gap-1.5" style={{ boxShadow: "2px 2px 0 #0F1E3D" }}>
                      <Truck size={13} className="shrink-0 text-[#0F1E3D]" />
                      <span>{shop.deliveryNote}</span>
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Wax band décorative mobile */}
            <WaxBand color={themeColor} className="relative md:hidden" />
          </div>
        </div>

      </div>

      {/* Une seule instance interactive du catalogue pour les deux mises en page. */}
      <div className="mx-auto max-w-xl px-4 pt-5 pb-0 md:max-w-[1280px] md:px-12 md:pt-8 md:pb-16">
        {activeProducts.length === 0 ? (
          <div className="mx-auto max-w-xl rounded-2xl border-[2.5px] border-ink bg-[#FFFBF2] py-16 text-center md:rounded-[22px] md:border-[#0F1E3D] md:shadow-[4px_4px_0_#0F1E3D]">
            <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-2xl border-2 border-ink bg-[#FFC83D]/20 shadow-[2px_2px_0_#0F1E3D] md:border-[#0F1E3D]">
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
            themeColor={themeColor}
            lowestDeliveryFee={lowestDeliveryFee}
          />
        )}
      </div>

      {/* ─── Barre panier flottante (mobile uniquement) ─── */}
      <CartButton shopId={shop.id} shopSlug={shop.slug} themeColor={themeColor} />
    </div>
  );
}
