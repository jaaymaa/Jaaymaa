import { notFound } from "next/navigation";
import { formatFcfa } from "@/lib/money";
import { formatPhone } from "@/lib/phone";
import Link from "next/link";
import { waLink } from "@/lib/whatsapp";
import AutoRefresh from "./AutoRefresh";
import MarketingPixel from "@/components/MarketingPixel";
import { OrderStatus, buildOrderTimeline } from "@/lib/orders";
import { getRequestOrigin } from "@/lib/site-url";
import { getImageUrl } from "@/lib/images";
import { getSocialImageUrl } from "@/lib/social-metadata";
import { getOrderByPublicToken } from "@/services/order.service";
import { getShopBySlug } from "@/services/shop.service";
import { getEffectivePlan, isPaidPlan } from "@/lib/plans";
import { ArrowUpRight, Check, MessageCircle } from "lucide-react";

export async function generateMetadata({ params }: {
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
  const url = new URL(`/${encodeURIComponent(shopSlug)}/commande/${encodeURIComponent(publicToken)}`, origin).toString();
  const title = `Commande envoyée ! Chez ${shop.name} | Jaaymaa`;
  const description = `Consulte l'avancement de ta commande chez ${shop.name} sur Jaaymaa.`;
  const image = getSocialImageUrl(
    origin,
    getImageUrl(shop.coverKey ?? shop.coverUrl),
    getImageUrl(shop.logoKey ?? shop.logoUrl),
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

const STATUS_LABELS: Record<OrderStatus, string> = {
  new: "Commande reçue",
  preparing: "En préparation",
  out_for_delivery: "Livreur en route",
  delivered: "Livrée",
  cancelled: "Annulée",
};

export default async function OrderSuccessPage({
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

  const wavePaymentNumber = shop.waveNumber || shop.whatsapp;
  const orangeMoneyPaymentNumber = shop.orangeMoneyNumber || shop.whatsapp;

  const items = order.items ?? [];
  const orderReference = order.reference || order.number || "";
  const currentStatus = (order.status?.toLowerCase() || "new") as OrderStatus;
  const events = buildOrderTimeline(order);

  const trackingLink = `${await getRequestOrigin()}/${shopSlug}/commande/${publicToken}`;
  const itemsSummary = items
    .map((i) => `${i.name}${i.options ? ` (${i.options})` : ""} x${i.quantity}`)
    .join(", ");
  const whatsappMessage = `Bonjour ${shop.name} ! Je vous contacte au sujet de ma commande ${orderReference}${itemsSummary ? ` [${itemsSummary}]` : ""}.\nLien de suivi : ${trackingLink}`;

  return (
    <div className="min-h-screen bg-[#FFC83D] relative overflow-hidden flex flex-col justify-between py-6 sm:py-10 px-4 sm:px-6 md:px-10 selection:bg-[#0F1E3D] selection:text-[#FFC83D]">
      {/* Texture d'arrière-plan cercles subtile */}
      <div className="absolute inset-0 circle-grid-light opacity-10 pointer-events-none" />

      <AutoRefresh
        intervalMs={30000}
        stopIfFinished={currentStatus === "delivered" || currentStatus === "cancelled"}
      />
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

      <div className="relative z-10 w-full max-w-[1040px] mx-auto">
        {/* Header avec Logo Jaaymaa & Retour */}
        <div className="flex items-center justify-between mb-8 sm:mb-12">
          <Link href={`/${shopSlug}`} className="inline-flex items-center gap-2.5 active:scale-95 transition-transform">
            <div className="w-9 h-9 rounded-xl bg-[#0F1E3D] flex items-center justify-center border-2 border-[#0F1E3D] shadow-[2px_2px_0_#0F1E3D]">
              <span className="font-bricolage text-xl font-black text-[#FFC83D] leading-none">j</span>
            </div>
            <span className="font-bricolage text-xl font-black tracking-tight text-[#0F1E3D]">Jaaymaa</span>
          </Link>
          <Link
            href={`/${shopSlug}`}
            className="text-xs sm:text-sm font-bold uppercase tracking-wider text-[#0F1E3D]/80 hover:text-[#0F1E3D] transition-colors"
          >
            ← Retour à la boutique
          </Link>
        </div>

        {/* ─── CENTRE : Icône verte géante + Titre « Commande envoyée ! » ─── */}
        <div className="flex flex-col items-center text-center mb-8 sm:mb-10">
          {/* Badge circulaire vert succès fidèle (diamètre 128px desktop) */}
          <div className="w-24 h-24 sm:w-28 sm:h-28 md:w-32 md:h-32 rounded-full bg-[#0E7C66] border-[3px] border-[#0F1E3D] shadow-[4px_4px_0_#0F1E3D] flex items-center justify-center mb-6 sm:mb-8 shrink-0">
            <Check className="w-12 h-12 sm:w-16 sm:h-16 md:w-20 md:h-20 text-[#FFC83D] stroke-[2.8]" />
          </div>

          {/* Titre héroïque fidèlement stylisé */}
          <h1 className="font-bricolage font-black text-[#0F1E3D] text-[clamp(2.4rem,7vw,4.75rem)] leading-none tracking-tight">
            Commande envoyée !
          </h1>

          {/* Soulignement rouge ondulé signature du design */}
          <svg viewBox="0 0 320 20" className="w-[180px] sm:w-[240px] md:w-[290px] h-5 mt-1 mb-4" fill="none">
            <path
              d="M10 12Q38 0 67 12T124 12T181 12T238 12T295 12"
              stroke="#C8265A"
              strokeWidth="6"
              strokeLinecap="round"
            />
          </svg>

          {/* Sous-titre */}
          <p className="font-bricolage text-base sm:text-lg md:text-[22px] font-bold text-[#0F1E3D] max-w-2xl px-2 leading-relaxed">
            {shop.name} a reçu ta commande{" "}
            <span className="font-black underline decoration-2 decoration-[#0F1E3D]/40 select-all">
              {orderReference}
            </span>{" "}
            et te répond sur WhatsApp.
          </p>
        </div>

        {/* ─── TICKET CARD REÇU FIDÈLE À LA MAQUETTE ─── */}
        <div className="w-full max-w-[540px] mx-auto mb-8 sm:mb-10">
          <div className="relative rounded-t-[24px] border-[2.5px] border-b-0 border-[#0F1E3D] bg-[#FFFBF2] p-6 sm:p-7 shadow-[5px_5px_0_#0F1E3D]">
            {/* Ligne 1 : Commande JY-4821 + Montant Total en grand */}
            <div className="flex items-end justify-between gap-4">
              <div>
                <span className="text-xs sm:text-sm font-bold uppercase tracking-wider text-[#5B6785]">
                  Commande
                </span>
                <p className="font-bricolage font-black text-2xl sm:text-[26px] text-[#0F1E3D] leading-none mt-1">
                  {orderReference}
                </p>
              </div>
              <div className="text-right">
                <span className="font-bricolage font-black text-2xl sm:text-[26px] text-[#0F1E3D] leading-none">
                  {formatFcfa(order.total)}
                </span>
              </div>
            </div>

            {/* Ligne de séparation en tirets pointillée */}
            <div className="my-5 border-b-2 border-dashed border-[#C9D4F2]" />

            {/* Ligne d'instruction de paiement en vert émeraude */}
            <div>
              {order.paymentMethod === "wave" && (
                <p className="font-bold text-sm sm:text-[15px] text-[#0E7C66]">
                  Wave : paie au{" "}
                  <span className="font-black text-[#0F1E3D]">
                    {wavePaymentNumber ? formatPhone(wavePaymentNumber) : "numéro du vendeur"}
                  </span>
                </p>
              )}
              {order.paymentMethod === "orange_money" && (
                <p className="font-bold text-sm sm:text-[15px] text-[#0E7C66]">
                  Orange Money : paie au{" "}
                  <span className="font-black text-[#0F1E3D]">
                    {orangeMoneyPaymentNumber ? formatPhone(orangeMoneyPaymentNumber) : "numéro du vendeur"}
                  </span>
                </p>
              )}
              {order.paymentMethod === "cash" && (
                <p className="font-bold text-sm sm:text-[15px] text-[#0E7C66]">
                  Paiement en espèces à la livraison.
                </p>
              )}
            </div>

            {/* Détail des articles commandés */}
            {items.length > 0 && (
              <div className="mt-4 pt-3 border-t border-[#0F1E3D]/10 space-y-2">
                {items.map((item) => (
                  <div key={item.id} className="flex justify-between items-center text-xs sm:text-sm font-medium text-[#0F1E3D]">
                    <span className="truncate pr-2">
                      {item.name} {item.options ? `(${item.options})` : ""} <span className="text-[#5B6785]">x{item.quantity}</span>
                    </span>
                    <span className="font-bold shrink-0">{formatFcfa(item.unitPrice * item.quantity)}</span>
                  </div>
                ))}
                {(order.deliveryFee > 0 || order.deliveryZone) && (
                  <div className="flex justify-between items-center text-xs sm:text-sm font-medium text-[#5B6785] pt-1">
                    <span>{order.deliveryZone ? `Livraison · ${order.deliveryZone}` : "Livraison"}</span>
                    <span>{order.deliveryFee === 0 ? "Gratuite" : formatFcfa(order.deliveryFee)}</span>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Découpe crantée en dents de scie authentique du ticket de caisse */}
          <div className="relative -mt-[1px]">
            <svg
              viewBox="0 0 540 18"
              preserveAspectRatio="none"
              className="w-full h-[18px] block"
              style={{ filter: "drop-shadow(5px 5px 0px #0F1E3D)" }}
            >
              <path
                d="M0 0H540V18L526 9L512 18L498 9L484 18L470 9L456 18L442 9L428 18L414 9L400 18L386 9L372 18L358 9L344 18L330 9L316 18L302 9L288 18L274 9L260 18L246 9L232 18L218 9L204 18L190 9L176 18L162 9L148 18L134 9L120 18L106 9L92 18L78 9L64 18L50 9L36 18L22 9L8 18L0 9Z"
                fill="#FFFBF2"
                stroke="#0F1E3D"
                strokeWidth="2.5"
                strokeLinejoin="round"
              />
            </svg>
          </div>
        </div>

        {/* ─── BOUTONS D'ACTION FIDÈLES À LA MAQUETTE ─── */}
        <div className="flex flex-col sm:flex-row items-center justify-center gap-4 max-w-[540px] mx-auto">
          {/* Bouton 1 : Suivre ma commande (Pill sombre) */}
          <Link
            href={`/${shopSlug}/commande/${publicToken}/suivi`}
            className="w-full sm:flex-1 py-4 sm:py-4.5 px-6 rounded-full font-bricolage font-black text-base sm:text-lg text-center bg-[#0F1E3D] text-[#FFC83D] border-[2.5px] border-[#0F1E3D] shadow-[4px_4px_0_#0F1E3D] hover:-translate-y-0.5 active:translate-y-0 transition-transform flex items-center justify-center gap-2"
          >
            Suivre ma commande
          </Link>

          {/* Bouton 2 : Retour à la boutique (Pill clair) */}
          <Link
            href={`/${shopSlug}`}
            className="w-full sm:flex-1 py-4 sm:py-4.5 px-6 rounded-full font-bricolage font-black text-base sm:text-lg text-center bg-[#FFFBF2] text-[#0F1E3D] border-[2.5px] border-[#0F1E3D] shadow-[4px_4px_0_#0F1E3D] hover:-translate-y-0.5 active:translate-y-0 transition-transform flex items-center justify-center gap-2"
          >
            Retour à la boutique
          </Link>
        </div>

        {/* Bouton WhatsApp direct si configuré */}
        {shop.whatsapp && (
          <div className="mt-4 max-w-[540px] mx-auto text-center">
            <a
              href={waLink(shop.whatsapp, whatsappMessage)}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 text-xs sm:text-sm font-bold text-[#0F1E3D]/80 hover:text-[#0F1E3D] hover:underline"
            >
              <MessageCircle className="w-4 h-4 text-[#0E7C66]" />
              Un souci avec la commande ? Écris à {shop.name} sur WhatsApp
            </a>
          </div>
        )}
      </div>
    </div>
  );
}
