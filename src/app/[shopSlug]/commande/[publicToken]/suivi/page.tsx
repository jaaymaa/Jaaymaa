import { notFound } from "next/navigation";
import AutoRefresh from "../AutoRefresh";
import MarketingPixel from "@/components/MarketingPixel";
import { OrderStatus, buildOrderTimeline } from "@/lib/orders";
import { getRequestOrigin } from "@/lib/site-url";
import { getImageUrl } from "@/lib/images";
import { getSocialImageUrl } from "@/lib/social-metadata";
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
  const url = new URL(
    `/${encodeURIComponent(shopSlug)}/commande/${encodeURIComponent(publicToken)}/suivi`,
    origin
  ).toString();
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
  if (!shop) notFound();

  const hasMarketingTools = isPaidPlan(getEffectivePlan(shop.plan, shop.planExpiresAt));
  const orderReference = order.reference || order.number || "";
  const currentStatus = (order.status?.toLowerCase() || "new") as OrderStatus;
  const events = buildOrderTimeline(order);
  const origin = await getRequestOrigin();
  const trackingLink = `${origin}/${shopSlug}/commande/${publicToken}/suivi`;
  const items = order.items ?? [];

  return (
    <div className="min-h-screen bg-[#0A1530] overflow-x-hidden flex flex-col">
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

      {/* ─── Écran 07 : Carte stylisée Dark Navy Map ─── */}
      <header className="w-full">
        <TrackingMap
          status={currentStatus}
          orderReference={orderReference}
          shopSlug={shopSlug}
          shopName={shop.name}
          customerAddress={order.customerAddress}
          customerArea={order.deliveryZone || shop.area}
          backHref={`/${shopSlug}/commande/${publicToken}`}
        />
      </header>

      {/* ─── Écran 07 : Bottom Sheet & Contenu de suivi ─── */}
      <main className="w-full flex-1 bg-[#FFFBF2]">
        <TrackingSheet
          order={order}
          shop={shop}
          shopSlug={shopSlug}
          orderReference={orderReference}
          currentStatus={currentStatus}
          events={events}
          trackingLink={trackingLink}
        />
      </main>
    </div>
  );
}
