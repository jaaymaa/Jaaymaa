import { notFound } from "next/navigation";
import { formatPhone } from "@/lib/phone";
import Link from "next/link";
import { waLink } from "@/lib/whatsapp";
import AutoRefresh from "./AutoRefresh";
import MarketingPixel from "@/components/MarketingPixel";
import {
  getOrderTrackingStepIndex,
  ORDER_TRACKING_STEPS,
  type OrderStatus,
} from "@/lib/orders";
import { getRequestOrigin } from "@/lib/site-url";
import { getImageUrl } from "@/lib/images";
import { getSocialImageUrl } from "@/lib/social-metadata";
import { getOrderByPublicToken } from "@/services/order.service";
import { getShopBySlug } from "@/services/shop.service";
import { getEffectivePlan, isPaidPlan } from "@/lib/plans";
import { getShopPublicUrl, getShopRouteBase } from "@/lib/shop-domain-server";
import { ArrowLeft, Banknote, Check, MessageCircle, ShoppingBag, Truck, X } from "lucide-react";
import CopyOrderValue from "./CopyOrderValue";

const STATUS_LABELS: Record<OrderStatus, string> = {
  new: "Envoyée",
  preparing: "En préparation",
  out_for_delivery: "Livreur en route",
  delivered: "Livrée",
  cancelled: "Annulée",
};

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
  const url = getShopPublicUrl(shop, origin, `/commande/${encodeURIComponent(publicToken)}`);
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
  const shopRouteBase = await getShopRouteBase(shop.slug, shop.plan, shop.planExpiresAt);
  const shopHomeHref = shopRouteBase || "/";

  const wavePaymentNumber = shop.waveNumber || shop.whatsapp;
  const orangeMoneyPaymentNumber = shop.orangeMoneyNumber || shop.whatsapp;
  const isWavePayment = order.paymentMethod === "wave";
  const isOrangeMoneyPayment = order.paymentMethod === "orange_money";
  const paymentNumber = isWavePayment ? wavePaymentNumber : isOrangeMoneyPayment ? orangeMoneyPaymentNumber : null;
  const formattedPaymentNumber = paymentNumber ? formatPhone(paymentNumber) : null;

  const items = order.items ?? [];
  const orderReference = order.reference || order.number || "";
  const currentStatus = (order.status?.toLowerCase() || "new") as OrderStatus;
  const activeTrackingStepIndex = getOrderTrackingStepIndex(currentStatus);
  const trackingStatusMessage: Record<OrderStatus, string> = {
    new: "La boutique a reçu ta commande.",
    preparing: "La boutique prépare ta commande.",
    out_for_delivery: "Le livreur est en route.",
    delivered: "Ta commande est livrée.",
    cancelled: "Cette commande a été annulée.",
  };
  const trackingOrigin = await getRequestOrigin();
  const trackingLink = getShopPublicUrl(shop, trackingOrigin, `/commande/${encodeURIComponent(publicToken)}`);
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
        intervalMs={20000}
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

      <main className="lg:hidden min-h-screen bg-[#FFC83D] px-4 pb-[calc(1.5rem+env(safe-area-inset-bottom))] pt-[calc(0.75rem+env(safe-area-inset-top))] text-[#0F1E3D] selection:bg-[#0F1E3D] selection:text-[#FFC83D] sm:px-6 sm:pt-[calc(1rem+env(safe-area-inset-top))]">
        <div className="mx-auto w-full max-w-[560px]">
          <div className="mb-5 flex items-center justify-between sm:mb-7">
            <div
              aria-label="Commande confirmée"
              className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full border-2 border-[#0F1E3D] bg-[#0E7C66] shadow-[3px_3px_0_#0F1E3D] sm:h-16 sm:w-16"
            >
              <Check className="h-7 w-7 text-[#FFC83D] stroke-[2.8] sm:h-8 sm:w-8" />
            </div>
            <Link
              href={shopHomeHref}
              aria-label="Fermer et retourner à la boutique"
              title="Retour à la boutique"
              className="flex h-11 w-11 items-center justify-center rounded-full border border-white bg-[#FFFBF2] text-[#0F1E3D] transition-transform active:scale-95"
            >
              <X className="h-5 w-5" />
            </Link>
          </div>

          <header className="mb-5">
            <h1 className="max-w-[520px] font-bricolage text-[clamp(2rem,8.5vw,3.5rem)] font-black leading-[1.02] tracking-tight">
              {currentStatus === "cancelled" ? "Commande annulée" : "Commande envoyée !"}
            </h1>
            <p className="mt-2 text-base leading-snug text-[#0F1E3D]/80 sm:text-lg">
              {trackingStatusMessage[currentStatus] || trackingStatusMessage.new}
            </p>
          </header>

          <section aria-label="Avancement réel de la commande" className="mb-5 grid grid-cols-4 gap-2.5 sm:gap-3.5">
            {ORDER_TRACKING_STEPS.map((step, index) => {
              const isReached = activeTrackingStepIndex >= index;
              return (
                <div key={step.key} className="min-w-0 text-center">
                  <div
                    className="h-[6px] rounded-full border border-[#0F1E3D] transition-colors"
                    style={{ backgroundColor: isReached ? "#FFC83D" : "#E1E6F0" }}
                  />
                  <p className={`mt-1.5 truncate text-[10px] leading-tight sm:text-xs ${isReached ? "font-bold text-[#0F1E3D]" : "font-medium text-[#5B6785]"}`}>
                    {step.label}
                  </p>
                </div>
              );
            })}
          </section>

          <section aria-label="Informations de paiement" className="rounded-[22px] bg-[#0F1E3D] px-4 py-5 text-[#FFFBF2] shadow-[3px_3px_0_#0F1E3D] sm:rounded-[26px] sm:px-6 sm:py-5">
            <div className="flex items-center justify-between gap-3">
              <p className="text-base font-medium text-white/75 sm:text-lg">
                {isWavePayment ? "Paie par Wave" : isOrangeMoneyPayment ? "Paie par Orange Money" : "Paiement à la livraison"}
              </p>
              {order.paymentStatus?.toLowerCase() === "paid" && (
                <span className="shrink-0 rounded-full bg-[#0E7C66] px-2.5 py-1 text-[11px] font-bold text-white">Payé</span>
              )}
            </div>

            <p className="mt-2 font-bricolage text-[clamp(2.1rem,8vw,3.25rem)] font-black leading-none tracking-tight text-[#FFC83D]">
              {formatAmountOnly(order.total)}
              <span className="ml-1.5 text-[0.38em] font-bold tracking-normal text-[#FFFBF2]">FCFA</span>
            </p>

            {isWavePayment || isOrangeMoneyPayment ? (
              <>
                <p className="mt-4 flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
                  <span className="text-sm text-white/65 sm:text-base">au</span>
                  <span className="font-bricolage text-xl font-black text-white sm:text-2xl">
                    {formattedPaymentNumber || "numéro du vendeur"}
                  </span>
                </p>
                {formattedPaymentNumber && paymentNumber && (
                  <CopyOrderValue
                    value={formattedPaymentNumber}
                    label={isWavePayment ? "Copier le numéro Wave" : "Copier le numéro Orange Money"}
                    className="mt-4 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-[#FFC83D] px-4 py-2.5 text-center font-bricolage text-sm font-bold text-[#0F1E3D] transition-colors hover:bg-[#FFD663] active:scale-[0.99] sm:text-base"
                  />
                )}
              </>
            ) : (
              <p className="mt-3 text-sm leading-relaxed text-white/75 sm:text-base">
                Prépare le montant à régler lors de la livraison.
              </p>
            )}
          </section>

          <section aria-label="Récapitulatif de la commande" className="mt-4 rounded-[22px] bg-[#FFFBF2] px-4 py-4 shadow-[0_2px_0_rgba(15,30,61,0.12)] sm:rounded-[26px] sm:px-5 sm:py-5">
            <div className="flex items-center justify-between gap-3 border-b border-[#0F1E3D]/10 pb-3">
              <span className="text-sm text-[#5B6785] sm:text-base">Commande</span>
              <div className="flex min-w-0 items-center gap-2">
                <span className="truncate font-bricolage text-base font-black sm:text-lg">{orderReference}</span>
                <CopyOrderValue
                  value={orderReference}
                  label="Copier la référence de commande"
                  iconOnly
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[#0F1E3D] transition-colors hover:bg-[#0F1E3D]/5"
                />
              </div>
            </div>

            <div className="divide-y divide-[#0F1E3D]/10">
              {items.map((item) => {
                const itemImage = getImageUrl(item.product?.imageUrl ?? item.product?.images?.[0]?.url);
                return (
                  <div key={item.id} className="flex items-center gap-2.5 py-3 sm:gap-3">
                    <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-[#FFC83D]/25 sm:h-16 sm:w-16">
                      {itemImage ? (
                        <img src={itemImage} alt={item.name || "Produit commandé"} className="h-full w-full object-cover" loading="lazy" decoding="async" />
                      ) : (
                        <ShoppingBag className="h-6 w-6 text-[#0E7C66]" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="line-clamp-2 text-sm font-medium leading-snug text-[#0F1E3D] sm:text-base">{item.name || "Produit"}</p>
                      <p className="mt-0.5 text-xs text-[#5B6785] sm:text-sm">
                        {shop.name}{item.quantity > 1 ? <> · Qté {item.quantity}</> : null}
                      </p>
                      {item.options && <p className="mt-0.5 truncate text-xs text-[#5B6785]">{item.options}</p>}
                    </div>
                    <span className="shrink-0 whitespace-nowrap text-right text-sm font-medium sm:text-base">
                      {formatAmountOnly(item.unitPrice * item.quantity)}
                    </span>
                  </div>
                );
              })}
            </div>

            {(order.deliveryFee > 0 || order.deliveryZone) && (
              <div className="flex items-center gap-2.5 border-t border-[#0F1E3D]/10 py-3 sm:gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#FFC83D]/35">
                  <Truck className="h-5 w-5 text-[#0F1E3D]" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium">{deliveryTitle}</p>
                  {deliverySubtitle && <p className="mt-0.5 text-xs text-[#5B6785]">{deliverySubtitle}</p>}
                </div>
                <span className="shrink-0 whitespace-nowrap text-right text-sm font-medium">
                  {order.deliveryFee === 0 ? "Gratuite" : formatAmountOnly(order.deliveryFee)}
                </span>
              </div>
            )}

            <div className="flex items-end justify-between gap-3 border-t border-[#0F1E3D]/10 pt-3">
              <span className="text-sm leading-tight text-[#5B6785] sm:text-base">Total</span>
              <span className="font-bricolage text-[clamp(1.5rem,5vw,2rem)] font-black leading-none tracking-tight">
                {formatAmountOnly(order.total)}
                <span className="ml-1.5 text-[0.45em] font-bold tracking-normal">FCFA</span>
              </span>
            </div>
          </section>

          <Link
            href={shopRouteBase + "/commande/" + publicToken + "/suivi"}
            className="mt-5 flex min-h-14 w-full items-center justify-center rounded-full border-2 border-[#0F1E3D] bg-[#FFFBF2] px-5 py-3 text-center font-bricolage text-base font-black text-[#0F1E3D] shadow-[3px_3px_0_#0F1E3D] transition-transform hover:-translate-y-0.5 active:translate-y-0 sm:text-lg"
          >
            Suivre ma commande
          </Link>

          {shop.whatsapp && (
            <div className="mt-5 text-center">
              <p className="text-xs text-[#0F1E3D]/75 sm:text-sm">Un souci avec la commande ?</p>
              <a
                href={waLink(shop.whatsapp, whatsappMessage)}
                target="_blank"
                rel="noreferrer"
                className="mt-1 inline-flex items-center justify-center gap-1.5 text-center text-sm font-bold text-[#0F1E3D] underline decoration-2 underline-offset-2 hover:text-[#0E7C66]"
              >
                <MessageCircle className="h-4 w-4 shrink-0 text-[#0E7C66]" />
                Écris à {shop.name} sur WhatsApp
              </a>
            </div>
          )}
        </div>
      </main>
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
          <Link href={shopHomeHref} className="inline-flex items-center gap-2.5 active:scale-95 transition-transform">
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
              href={`${shopRouteBase}/commande/${publicToken}/suivi`}
              className="w-full py-3.5 px-6 rounded-full font-bricolage font-bold text-sm sm:text-base text-center bg-[#0F1E3D] text-[#FFC83D] hover:bg-[#16294F] transition-colors"
            >
              Suivre ma commande
            </Link>
            <Link
              href={shopHomeHref}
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
