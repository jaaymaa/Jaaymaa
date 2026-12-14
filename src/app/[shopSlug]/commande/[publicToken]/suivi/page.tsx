import { notFound } from "next/navigation";
import AutoRefresh from "../AutoRefresh";
import MarketingPixel from "@/components/MarketingPixel";
import { OrderStatus, buildOrderTimeline } from "@/lib/orders";
import { getRequestOrigin } from "@/lib/site-url";
import { getImageUrl } from "@/lib/images";
import { getSocialImageUrl } from "@/lib/social-metadata";
import { getShopPublicUrl, getShopRouteBase } from "@/lib/shop-domain-server";
import { getOrderByPublicToken } from "@/services/order.service";
import { getShopBySlug } from "@/services/shop.service";
import { getEffectivePlan, isPaidPlan } from "@/lib/plans";
import TrackingMap from "../TrackingMap";
import TrackingSheet from "../TrackingSheet";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ shopSlug: string; publicToken: string }>;
}) {
  const { shopSlug, publicToken } = await params;
  const order = await getOrderByPublicToken(publicToken);
  const shop = order?.shop ?? (order ? await getShopBySlug(shopSlug) : null);

  if (!order || !shop) {
    return {
      title: "Suivi de commande | Jaaymaa",
      robots: { index: false, follow: false },
    };
  }

  const origin = await getRequestOrigin();
  const url = getShopPublicUrl(shop, origin, `/commande/${encodeURIComponent(publicToken)}/suivi`);
  const title = `Suivi en direct #${order.reference || order.number || ""} chez ${shop.name} | Jaaymaa`;
  const description = `Consulte l’avancement en direct de ta commande chez ${shop.name} sur Jaaymaa.`;
  const image = getSocialImageUrl(
    origin,
    getImageUrl(shop.coverKey ?? shop.coverUrl),
    getImageUrl(shop.logoKey ?? shop.logoUrl)
  );

  return {
    title,
    description,
    alternates: { canonical: url },
    robots: { index: false, follow: false },
    openGraph: {
      type: "website",
      siteName: "Jaaymaa",
      locale: "fr_SN",
      title,
      description,
      url,
      images: [{ url: image, alt: `Boutique ${shop.name}` }],
    },
    twitter: { card: "summary_large_image", title, description, images: [image] },
  };
}

export default async function OrderTrackingLivePage({
  params,
}: {
  params: Promise<{ shopSlug: string; publicToken: string }>;
}) {
  const { shopSlug, publicToken } = await params;

  const order = await getOrderByPublicToken(publicToken);
  if (!order) notFound();

  const shop = order.shop ?? (await getShopBySlug(shopSlug));
  if (!shop || shop.slug.toLowerCase() !== shopSlug.toLowerCase()) notFound();

  const hasMarketingTools = isPaidPlan(getEffectivePlan(shop.plan, shop.planExpiresAt));
  const shopRouteBase = await getShopRouteBase(shop.slug, shop.plan, shop.planExpiresAt);
  const orderReference = order.reference || order.number || "";
  const currentStatus = (order.status?.toLowerCase() || "new") as OrderStatus;
  const events = buildOrderTimeline(order);
  const origin = await getRequestOrigin();
  const trackingLink = getShopPublicUrl(shop, origin, `/commande/${encodeURIComponent(publicToken)}/suivi`);
  const items = order.items ?? [];

  return (
    <div className="min-h-screen bg-[#070D1F] md:bg-[#F5F6FA] flex flex-col items-center justify-start md:justify-center md:p-8 overflow-x-hidden selection:bg-[#FFC83D] selection:text-[#0F1E3D]">
      {/* ─── Auto-actualisation en direct (20s) ─── */}
      <AutoRefresh
        intervalMs={20000}
        stopIfFinished={currentStatus === "delivered" || currentStatus === "cancelled"}
      />

      {/* ─── Pixels Marketing ─── */}
      <MarketingPixel
        facebookPixelId={hasMarketingTools ? shop.facebookPixelId : null}
        tiktokPixelId={hasMarketingTools ? shop.tiktokPixelId : null}
        event="Purchase"
        eventData={{
          content_name: shop.name,
          content_type: "product",
          content_ids: items.map((i: any) => i.productId || i.id),
          value: order.total || 0,
          currency: "XOF",
          num_items: items.length,
          order_id: order.reference,
        }}
      />

      {/* ─── Châssis mobile ultra-fidèle (Écran 07) / Vue 2 colonnes sur desktop ─── */}
      <div className="w-full max-w-[420px] mx-auto min-h-screen flex flex-col bg-[#0A1530] relative shadow-2xl md:max-w-5xl md:min-h-0 md:rounded-3xl md:overflow-hidden md:border md:border-[#E2E8F0] md:bg-white md:grid md:grid-cols-[1fr_1.05fr] md:shadow-[0_24px_60px_rgba(15,30,61,0.12)]">
        {/* Carte stylisée Dark Navy Map */}
        <header className="w-full shrink-0 md:bg-[#0A1530] md:flex md:items-center md:justify-center">
          <TrackingMap
            status={currentStatus}
            orderReference={orderReference}
            shopSlug={shopSlug}
            shopName={shop.name}
            customerAddress={order.customerAddress}
            customerArea={order.deliveryZone || shop.area}
            backHref={`${shopRouteBase}/commande/${publicToken}`}
            shopRouteBase={shopRouteBase}
          />
        </header>

        {/* Bottom Sheet sur mobile / Colonne droite propre sur desktop */}
        <main className="w-full flex-1 flex flex-col justify-end bg-transparent md:justify-start md:bg-white">
          <TrackingSheet
            order={order}
            shop={shop}
            shopSlug={shopSlug}
            shopRouteBase={shopRouteBase}
            orderReference={orderReference}
            currentStatus={currentStatus}
            events={events}
            trackingLink={trackingLink}
          />
        </main>
      </div>
    </div>
  );
}
