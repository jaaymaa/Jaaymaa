import { notFound } from "next/navigation";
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
import { ArrowLeft, Banknote, Check, MessageCircle, ShoppingBag, Truck } from "lucide-react";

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
  new: "Envoyée",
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
  if (!shop || shop.slug.toLowerCase() !== shopSlug.toLowerCase()) notFound();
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

  const deliveryZoneText = order.deliveryZone?.trim() || "";
  const zoneMatch = deliveryZoneText.match(/^([^(]+?)\s*\(([^)]+)\)\s*$/);
  const deliveryTitle = zoneMatch
    ? `Livraison - ${zoneMatch[1].trim()}`
    : deliveryZoneText
      ? `Livraison - ${deliveryZoneText}`
      : "Livraison";
  const deliverySubtitle = zoneMatch ? zoneMatch[2].trim() : null;

  const formatAmountOnly = (amount: number) =>
    amount.toLocaleString("fr-FR").replace(/\s/g, " ");

  return (
    <>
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

      {/* ─── VERSION MOBILE ORIGINALE (< lg) ─── */}
      <div className="lg:hidden min-h-screen bg-[#FFC83D] relative overflow-hidden flex flex-col justify-between px-4 pb-6 pt-[calc(1.5rem+env(safe-area-inset-top))] sm:px-6 sm:pb-10 sm:pt-[calc(2.5rem+env(safe-area-inset-top))] selection:bg-[#0F1E3D] selection:text-[#FFC83D]">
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

          {/* Centre : Icône verte + Titre */}
          <div className="flex flex-col items-center text-center mb-8 sm:mb-10">
            <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-full bg-[#0E7C66] border-[3px] border-[#0F1E3D] shadow-[4px_4px_0_#0F1E3D] flex items-center justify-center mb-6 sm:mb-8 shrink-0">
              <Check className="w-12 h-12 sm:w-16 sm:h-16 text-[#FFC83D] stroke-[2.8]" />
            </div>

            <h1 className="font-bricolage font-black text-[#0F1E3D] text-[clamp(2.4rem,7vw,4.75rem)] leading-none tracking-tight">
              Commande envoyée !
            </h1>

            <svg viewBox="0 0 320 20" className="w-[180px] sm:w-[240px] h-5 mt-1 mb-4" fill="none">
              <path
                d="M10 12Q38 0 67 12T124 12T181 12T238 12T295 12"
                stroke="#C8265A"
                strokeWidth="6"
                strokeLinecap="round"
              />
            </svg>

            <p className="font-bricolage text-base sm:text-lg font-bold text-[#0F1E3D] max-w-2xl px-2 leading-relaxed">
              {shop.name} a reçu ta commande{" "}
              <span className="font-black underline decoration-2 decoration-[#0F1E3D]/40 select-all">
                {orderReference}
              </span>{" "}
              et te répond sur WhatsApp.
            </p>
          </div>

          {/* Ticket card reçu mobile */}
          <div className="w-full max-w-[540px] mx-auto mb-8 sm:mb-10">
            <div className="relative rounded-t-[24px] border-[2.5px] border-b-0 border-[#0F1E3D] bg-[#FFFBF2] p-6 sm:p-7 shadow-[5px_5px_0_#0F1E3D]">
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
                    {formatAmountOnly(order.total)} FCFA
                  </span>
                </div>
              </div>

              <div className="my-5 border-b-2 border-dashed border-[#C9D4F2]" />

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

              {items.length > 0 && (
                <div className="mt-4 pt-3 border-t border-[#0F1E3D]/10 space-y-2">
                  {items.map((item) => (
                    <div key={item.id} className="flex justify-between items-center text-xs sm:text-sm font-medium text-[#0F1E3D]">
                      <span className="truncate pr-2">
                        {item.name} {item.options ? `(${item.options})` : ""} <span className="text-[#5B6785]">x{item.quantity}</span>
                      </span>
                      <span className="font-bold shrink-0">{formatAmountOnly(item.unitPrice * item.quantity)} FCFA</span>
                    </div>
                  ))}
                  {(order.deliveryFee > 0 || order.deliveryZone) && (
                    <div className="flex justify-between items-center text-xs sm:text-sm font-medium text-[#5B6785] pt-1">
                      <span>{order.deliveryZone ? `Livraison · ${order.deliveryZone}` : "Livraison"}</span>
                      <span>{order.deliveryFee === 0 ? "Gratuite" : `${formatAmountOnly(order.deliveryFee)} FCFA`}</span>
                    </div>
                  )}
                </div>
              )}
            </div>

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

          {/* Boutons d'action mobile */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 max-w-[540px] mx-auto">
            <Link
              href={`/${shopSlug}/commande/${publicToken}/suivi`}
              className="w-full sm:flex-1 py-4 px-6 rounded-full font-bricolage font-black text-base text-center bg-[#0F1E3D] text-[#FFC83D] border-[2.5px] border-[#0F1E3D] shadow-[4px_4px_0_#0F1E3D] hover:-translate-y-0.5 active:translate-y-0 transition-transform flex items-center justify-center gap-2"
            >
              Suivre ma commande
            </Link>
            <Link
              href={`/${shopSlug}`}
              className="w-full sm:flex-1 py-4 px-6 rounded-full font-bricolage font-black text-base text-center bg-[#FFFBF2] text-[#0F1E3D] border-[2.5px] border-[#0F1E3D] shadow-[4px_4px_0_#0F1E3D] hover:-translate-y-0.5 active:translate-y-0 transition-transform flex items-center justify-center gap-2"
            >
              Retour à la boutique
            </Link>
          </div>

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

      {/* ─── VERSION DESKTOP (lg+) ─── */}
      <div className="hidden lg:grid min-h-screen w-full lg:grid-cols-[43%_57%] selection:bg-[#0F1E3D] selection:text-[#FFC83D]">

      {/* ─── PANNEAU GAUCHE (JAUNE) ─── */}
      <div className="relative bg-[#FFC83D] px-6 py-8 sm:px-10 sm:py-10 lg:px-14 lg:py-12 flex flex-col justify-between overflow-hidden">
        {/* Petits losanges décoratifs */}
        <span
          aria-hidden="true"
          className="hidden lg:block absolute top-24 right-14 w-3.5 h-3.5 rotate-45 rounded-[2px] bg-[#C8265A]"
        />
        <span
          aria-hidden="true"
          className="hidden lg:block absolute top-32 right-9 w-2.5 h-2.5 rotate-45 rounded-[2px] bg-[#0E7C66]"
        />
        <span
          aria-hidden="true"
          className="hidden lg:block absolute bottom-8 left-8 w-3 h-3 rotate-45 rounded-[2px] bg-[#E5AE24]"
        />

        {/* Logo Jaaymaa */}
        <div className="relative z-10">
          <Link href={`/${shopSlug}`} className="inline-flex items-center gap-2.5 active:scale-95 transition-transform">
            <div className="w-8 h-8 rounded-lg bg-[#0F1E3D] flex items-center justify-center">
              <span className="font-bricolage text-lg font-black text-[#FFC83D] leading-none">j</span>
            </div>
            <span className="font-bricolage text-xl font-bold tracking-tight text-[#0F1E3D]">jaaymaa</span>
          </Link>
        </div>

        {/* Contenu principal gauche */}
        <div className="relative z-10 my-10 lg:my-auto max-w-[400px]">
          {/* Badge circulaire vert succès */}
          <div className="w-20 h-20 rounded-full bg-[#0E7C66] shadow-[3px_3px_0_#0F1E3D] flex items-center justify-center mb-7">
            <Check className="w-10 h-10 text-[#FFC83D] stroke-[3]" />
          </div>

          <h1 className="font-bricolage font-black text-[#0F1E3D] text-4xl sm:text-[46px] leading-[1.04] tracking-tight">
            Commande
            <br />
            envoyée !
          </h1>

          {/* Soulignement rouge ondulé */}
          <svg viewBox="0 0 240 16" className="w-[175px] h-4 mt-2 mb-5" fill="none" aria-hidden="true">
            <path
              d="M4 10Q24 2 44 10T84 10T124 10T164 10T204 10T236 10"
              stroke="#C8265A"
              strokeWidth="4.5"
              strokeLinecap="round"
            />
          </svg>

          <p className="text-[15px] sm:text-base font-medium text-[#0F1E3D]/90 leading-relaxed mb-8">
            {shop.name} a reçu ta commande{" "}
            <span className="font-extrabold text-[#0F1E3D] underline decoration-2 decoration-[#0F1E3D]/50 select-all">
              {orderReference}
            </span>{" "}
            et te répond sur WhatsApp.
          </p>

          {/* Boutons empilés */}
          <div className="flex flex-col gap-3 max-w-[360px]">
            <Link
              href={`/${shopSlug}/commande/${publicToken}/suivi`}
              className="w-full py-3.5 px-6 rounded-full font-bricolage font-bold text-sm sm:text-base text-center bg-[#0F1E3D] text-[#FFC83D] hover:bg-[#16294F] transition-colors"
            >
              Suivre ma commande
            </Link>
            <Link
              href={`/${shopSlug}`}
              className="w-full py-3.5 px-6 rounded-full font-semibold text-sm sm:text-base text-center border border-[#0F1E3D] text-[#0F1E3D] hover:bg-[#0F1E3D]/5 transition-colors inline-flex items-center justify-center gap-2"
            >
              <ArrowLeft className="w-4 h-4" />
              Retour à la boutique
            </Link>
          </div>
        </div>

        <div className="hidden lg:block" />
      </div>

      {/* ─── PANNEAU DROIT (CRÈME + TICKET REÇU) ─── */}
      <div className="bg-[#FFFBF2] px-4 py-8 sm:px-8 sm:py-12 lg:px-14 flex flex-col items-center justify-center">
        <div className="w-full max-w-[540px]">
          <div className="bg-white rounded-t-2xl px-6 pt-7 pb-7 sm:px-9 sm:pt-9 sm:pb-8 shadow-[0_14px_40px_rgba(15,30,61,0.08)]">
            {/* En-tête du ticket */}
            <div className="flex items-start justify-between gap-4">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#64748B]">
                  Commande
                </span>
                <p className="font-bricolage font-black text-[26px] sm:text-[28px] text-[#0F1E3D] leading-tight tracking-tight mt-0.5">
                  {orderReference}
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E6F4F1] text-[#0E7C66] px-3.5 py-1.5 text-xs font-bold shrink-0 mt-1">
                <span className="w-1.5 h-1.5 rounded-full bg-[#0E7C66]" />
                {STATUS_LABELS[currentStatus] || "Envoyée"}
              </span>
            </div>

            <div className="my-6 border-b border-dashed border-[#E2E8F0]" />

            {/* Liste des articles + livraison */}
            <div className="space-y-5">
              {items.map((item) => {
                const itemImage = getImageUrl(item.product?.imageUrl);
                return (
                  <div key={item.id} className="flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div className="w-12 h-12 rounded-xl bg-[#F1F5F9] border border-[#E2E8F0]/70 overflow-hidden flex items-center justify-center shrink-0">
                        {itemImage ? (
                          <img
                            src={itemImage}
                            alt={item.name || "Produit"}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <ShoppingBag className="w-5 h-5 text-[#0E7C66]" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-[#0F1E3D] leading-snug line-clamp-2">
                          {item.name}
                        </p>
                        {(item.options || item.quantity > 1) && (
                          <p className="text-xs text-[#64748B] mt-0.5 truncate">
                            {item.options ? `${item.options}` : ""}
                            {item.options && item.quantity > 1 ? " · " : ""}
                            {item.quantity > 1 ? `Qté : ${item.quantity}` : ""}
                          </p>
                        )}
                      </div>
                    </div>
                    <span className="text-[15px] font-bold text-[#0F1E3D] shrink-0 whitespace-nowrap">
                      {formatAmountOnly(item.unitPrice * item.quantity)}
                      <span className="text-[11px] font-semibold text-[#0F1E3D]/75 ml-1">FCFA</span>
                    </span>
                  </div>
                );
              })}

              {(order.deliveryFee > 0 || order.deliveryZone) && (
                <div className="flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-12 h-12 rounded-full bg-[#FEF3C7] flex items-center justify-center shrink-0">
                      <Truck className="w-5 h-5 text-[#0F1E3D]" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[#0F1E3D] leading-snug">
                        {deliveryTitle}
                      </p>
                      {deliverySubtitle && (
                        <p className="text-xs text-[#64748B] mt-0.5 leading-snug">
                          {deliverySubtitle}
                        </p>
                      )}
                    </div>
                  </div>
                  <span className="text-[15px] font-bold text-[#0F1E3D] shrink-0 whitespace-nowrap">
                    {order.deliveryFee === 0 ? (
                      "Gratuite"
                    ) : (
                      <>
                        {formatAmountOnly(order.deliveryFee)}
                        <span className="text-[11px] font-semibold text-[#0F1E3D]/75 ml-1">FCFA</span>
                      </>
                    )}
                  </span>
                </div>
              )}
            </div>

            <div className="my-6 border-b border-dashed border-[#E2E8F0]" />

            {/* Total à payer */}
            <div className="flex items-baseline justify-between gap-4">
              <span className="text-sm font-medium text-[#64748B]">
                Total à payer
              </span>
              <span className="font-bricolage font-black text-3xl sm:text-[34px] text-[#0F1E3D] leading-none tracking-tight whitespace-nowrap">
                {formatAmountOnly(order.total)}
                <span className="text-xs sm:text-sm font-bold text-[#0F1E3D] ml-1.5">FCFA</span>
              </span>
            </div>

            {/* Mode de paiement */}
            <div className="mt-6 rounded-xl bg-[#E6F4F1] px-4 py-3.5 flex items-center gap-3 text-xs sm:text-[13px] font-semibold text-[#0E7C66]">
              <Banknote className="w-4 h-4 shrink-0" />
              <span>
                {order.paymentMethod === "wave" && (
                  <>
                    Wave : paie au{" "}
                    <span className="font-bold text-[#0F1E3D]">
                      {wavePaymentNumber ? formatPhone(wavePaymentNumber) : "numéro du vendeur"}
                    </span>
                  </>
                )}
                {order.paymentMethod === "orange_money" && (
                  <>
                    Orange Money : paie au{" "}
                    <span className="font-bold text-[#0F1E3D]">
                      {orangeMoneyPaymentNumber ? formatPhone(orangeMoneyPaymentNumber) : "numéro du vendeur"}
                    </span>
                  </>
                )}
                {order.paymentMethod === "cash" && "Paiement en espèces à la livraison"}
              </span>
            </div>
          </div>

          {/* Découpe crantée blanche du ticket */}
          <svg
            viewBox="0 0 540 16"
            preserveAspectRatio="none"
            className="w-full h-[16px] block drop-shadow-[0_8px_12px_rgba(15,30,61,0.06)]"
            aria-hidden="true"
          >
            <path
              d="M0 0H540V16L526 5L512 16L498 5L484 16L470 5L456 16L442 5L428 16L414 5L400 16L386 5L372 16L358 5L344 16L330 5L316 16L302 5L288 16L274 5L260 16L246 5L232 16L218 5L204 16L190 5L176 16L162 5L148 16L134 5L120 16L106 5L92 16L78 5L64 16L50 5L36 16L22 5L8 16L0 9Z"
              fill="#FFFFFF"
            />
          </svg>
        </div>

        {/* Bouton WhatsApp en dessous du ticket */}
        {shop.whatsapp && (
          <div className="mt-8 text-center">
            <a
              href={waLink(shop.whatsapp, whatsappMessage)}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2.5 rounded-full border border-[#0E7C66]/55 bg-white px-7 py-3 text-xs sm:text-sm font-semibold text-[#0F1E3D] hover:bg-[#E6F4F1]/40 transition-colors"
            >
              <MessageCircle className="w-4 h-4 text-[#0E7C66]" />
              Un souci ? Écris à {shop.name} sur WhatsApp
            </a>
          </div>
        )}
      </div>
      </div>
    </>
  );
}
