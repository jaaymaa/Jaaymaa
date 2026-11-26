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
import { ArrowUpRight } from "lucide-react";
import Image from "next/image";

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
  const title = `Suivi de commande chez ${shop.name} | Jaaymaa`;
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
  new:             "Commande reçue",
  preparing:       "En préparation",
  out_for_delivery:"Livreur en route",
  delivered:       "Livrée",
  cancelled:       "Annulée",
};

const STATUS_COLORS: Record<OrderStatus, { bg: string; color: string; border: string }> = {
  new:             { bg: "transparent", color: "#C8265A", border: "#C8265A" },
  preparing:       { bg: "transparent", color: "#FFC83D", border: "#FFC83D" },
  out_for_delivery:{ bg: "transparent", color: "#FFC83D", border: "#FFC83D" },
  delivered:       { bg: "transparent", color: "#0E7C66", border: "#0E7C66" },
  cancelled:       { bg: "transparent", color: "#C3CCE6", border: "#C3CCE6" },
};

/* ─── Ticket card (haut et bas en dents de scie sur mobile, carte propre sur desktop) ─── */
function TicketCard({ children }: { children: React.ReactNode }) {
  return (
    <div className="w-full md:overflow-hidden md:rounded-[22px] md:border-[2px] md:border-[#0F1E3D] md:bg-[#FFFBF2] md:shadow-[5px_5px_0_#0F1E3D]">
      <svg viewBox="0 0 344 18" preserveAspectRatio="none" className="md:hidden" style={{ width: "100%", height: 18, display: "block" }}>
        <path
          d="M0 18H344V0L334.6 9L325.1 0L315.7 9L306.3 0L296.9 9L287.4 0L278.0 9L268.6 0L259.1 9L249.7 0L240.3 9L230.9 0L221.4 9L212.0 0L202.6 9L193.1 0L183.7 9L174.3 0L164.9 9L155.4 0L146.0 9L136.6 0L127.1 9L117.7 0L108.3 9L98.9 0L89.4 9L80.0 0L70.6 9L61.1 0L51.7 9L42.3 0L32.9 9L23.4 0L14.0 9L4.6 0L0 9Z"
          fill="#FFFBF2" stroke="#0F1E3D" strokeWidth="2" strokeLinejoin="round" vectorEffect="non-scaling-stroke"
        />
      </svg>
      <div className="px-4 sm:px-5 py-4 bg-[#FFFBF2] md:bg-[#FFFBF2] md:p-6">{children}</div>
      <svg viewBox="0 0 344 18" preserveAspectRatio="none" className="md:hidden" style={{ width: "100%", height: 18, display: "block" }}>
        <path
          d="M0 0H344V18L334.6 9L325.1 18L315.7 9L306.3 18L296.9 9L287.4 18L278.0 9L268.6 18L259.1 9L249.7 18L240.3 9L230.9 18L221.4 9L212.0 18L202.6 9L193.1 18L183.7 9L174.3 18L164.9 9L155.4 18L146.0 9L136.6 18L127.1 9L117.7 18L108.3 9L98.9 18L89.4 9L80.0 18L70.6 9L61.1 18L51.7 9L42.3 18L32.9 9L23.4 18L14.0 9L4.6 18L0 9Z"
          fill="#FFFBF2" stroke="#0F1E3D" strokeWidth="2" strokeLinejoin="round" vectorEffect="non-scaling-stroke"
        />
      </svg>
    </div>
  );
}

function DottedDivider() {
  return <div className="my-3" style={{ borderTop: "1.5px dashed rgba(91,103,133,0.4)" }} />;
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
  if (!shop) notFound();
  const hasMarketingTools = isPaidPlan(getEffectivePlan(shop.plan, shop.planExpiresAt));

  const wavePaymentNumber = shop.waveNumber || shop.whatsapp;
  const orangeMoneyPaymentNumber = shop.orangeMoneyNumber || shop.whatsapp;

  const items = order.items ?? [];
  const orderReference = order.reference || order.number || "";

  const currentStatus = (order.status?.toLowerCase() || "new") as OrderStatus;
  const statusStyle = STATUS_COLORS[currentStatus] || STATUS_COLORS.new;
  const events = buildOrderTimeline(order);

  const trackingLink = `${await getRequestOrigin()}/${shopSlug}/commande/${publicToken}`;
  const itemsSummary = items
    .map((i) => `${i.name}${i.options ? ` (${i.options})` : ""} x${i.quantity}`)
    .join(", ");
  const whatsappMessage = `Bonjour ${shop.name} ! Je vous contacte au sujet de ma commande ${orderReference}${itemsSummary ? ` [${itemsSummary}]` : ""}.\nLien de suivi : ${trackingLink}`;

  return (
    <div className="min-h-screen overflow-x-hidden bg-[#FFC83D] pb-10 md:circle-grid-light md:py-8">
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

      <div className="mx-auto w-full max-w-xl px-4 sm:px-5 md:max-w-[1040px] md:px-8">
        <div className="mb-8 hidden md:flex items-center">
          <Image src="/logo.svg" alt="Jaaymaa" width={150} height={28} priority />
        </div>
        {/* ─── HEADER CONFIRMATION ─── */}
        <div className="md:mb-7 md:flex md:flex-col md:items-center md:justify-center md:bg-transparent md:p-2">
          <div className="md:flex md:flex-col md:items-center md:gap-4">
            {/* ─── CHECK ICON ─── */}
            <div className="flex justify-center pb-6 pt-14 md:p-0">
              <div
                className="flex h-28 w-28 items-center justify-center rounded-full border-[3px] border-ink md:h-20 md:w-20 md:border-[3px] md:shadow-[4px_4px_0_#0F1E3D]"
                style={{ backgroundColor: "#0E7C66" }}
              >
                <svg width="56" height="56" className="md:h-8 md:w-8" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M5 12.5l4.5 4.5L19 7.5" />
                </svg>
              </div>
            </div>

            {/* ─── TITRE ─── */}
            <div className="mb-3 text-center md:mb-0 md:max-w-2xl">
              <div className="md:hidden">
                <h1 className="font-bricolage font-black leading-none text-ink" style={{ fontSize: "clamp(2.2rem, 10vw, 3.5rem)", letterSpacing: "-0.02em" }}>
                  Commande{" "}
                </h1>
                <h1 className="mb-2 font-bricolage font-black leading-none text-ink" style={{ fontSize: "clamp(2.2rem, 10vw, 3.5rem)", letterSpacing: "-0.02em" }}>
                  envoyée !
                </h1>
              </div>
              <h1 className="mb-2 hidden font-bricolage text-[clamp(3rem,5vw,4.25rem)] font-black leading-none tracking-[-0.03em] text-ink md:block">
                Commande envoyée !
              </h1>
              {/* Soulignement rouge */}
              <svg viewBox="0 0 140 10" className="mx-auto mb-4" style={{ width: 140, height: 10 }}>
                <path d="M10 5Q70 1 130 5" stroke="#C8265A" strokeWidth="5" fill="none" strokeLinecap="round" />
              </svg>
              <p className="break-words text-sm font-medium text-ink md:mx-auto md:mt-3 md:max-w-xl md:text-center">
                {shop.name} a reçu ta commande{" "}
                <span className="font-bold break-all select-all text-[#0F1E3D]">{orderReference}</span>
                {shop.whatsapp ? " et te répond sur WhatsApp." : "."}
              </p>
            </div>
          </div>

          {/* ─── STATUT badge ─── */}
          <div className="mb-5 flex justify-center md:mb-0 md:mt-5">
            <span
              className="-rotate-2 text-xs font-black px-4 py-1.5 rounded-full border-[2px] md:rotate-0"
              style={statusStyle}
            >
              {STATUS_LABELS[currentStatus]?.toUpperCase()}
            </span>
          </div>
        </div>

        <div className="md:mx-auto md:grid md:max-w-[760px] md:grid-cols-1 md:items-start md:gap-5">
        {/* ─── TICKET récapitulatif ─── */}
        <div className="mb-5 md:mb-0">
          <TicketCard>
            {/* Numéro + total */}
            <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2 mb-1">
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold" style={{ color: "#3F4B69" }}>Commande</p>
                <p
                  className="font-bricolage font-black text-ink text-base sm:text-xl break-all select-all leading-tight mt-0.5"
                  style={{ letterSpacing: "-0.02em" }}
                >
                  {orderReference}
                </p>
              </div>
              <div className="shrink-0 text-left sm:text-right">
                <p className="text-xs font-semibold sm:hidden" style={{ color: "#3F4B69" }}>Total</p>
                <p
                  className="font-bricolage font-black text-ink text-2xl whitespace-nowrap leading-tight mt-0.5"
                  style={{ letterSpacing: "-0.02em" }}
                >
                  {formatFcfa(order.total)}
                </p>
              </div>
            </div>

            <DottedDivider />

            {/* Articles */}
            {items.map((item) => (
              <div key={item.id} className="flex justify-between items-start gap-3 py-1.5 text-sm">
                <div className="min-w-0 flex-1 break-words">
                  <span className="font-medium text-ink">
                    {item.name}{" "}
                    <span className="text-xs font-normal shrink-0" style={{ color: "#3F4B69" }}>
                      x{item.quantity}
                    </span>
                  </span>
                  {item.options && (
                    <p className="text-xs text-[#0E7C66] font-semibold break-words">{item.options}</p>
                  )}
                </div>
                <span className="font-bold text-ink shrink-0 whitespace-nowrap">
                  {formatFcfa(item.unitPrice * item.quantity)}
                </span>
              </div>
            ))}

            {(order.deliveryFee > 0 || order.deliveryZone) && (
              <div className="flex justify-between items-center gap-3 py-1 text-sm">
                <span style={{ color: "#3F4B69" }}>{order.deliveryZone ? `Livraison · ${order.deliveryZone}` : "Livraison"}</span>
                <span className="shrink-0" style={{ color: "#3F4B69" }}>{order.deliveryFee === 0 ? "Gratuite" : formatFcfa(order.deliveryFee)}</span>
              </div>
            )}

            <DottedDivider />

            {/* Paiement */}
            {order.paymentMethod === "wave" && (
              shop.wavePaymentLink ? (
                <div className="space-y-2.5 text-sm text-ink">
                  <p className="font-bold">Paiement Wave · {formatFcfa(order.total)}</p>
                  <a
                    href={shop.wavePaymentLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex w-full items-center justify-center gap-2 rounded-xl border-[2px] border-ink px-4 py-3 font-black text-sm transition-transform active:scale-[0.98]"
                    style={{ backgroundColor: "#0F1E3D", color: "#FFC83D", boxShadow: "3px 3px 0 #0F1E3D" }}
                  >
                    Ouvrir le lien Wave <ArrowUpRight size={18} aria-hidden="true" />
                  </a>
                  <p className="text-xs leading-relaxed" style={{ color: "#3F4B69" }}>
                    Dans Wave, vérifie ou saisis le total indiqué ci-dessus. La boutique confirmera ensuite la réception du paiement.
                  </p>
                </div>
              ) : (
                <p className="text-sm font-semibold text-ink">
                  Wave : paie au{" "}
                  <span className="font-black">
                    {wavePaymentNumber ? formatPhone(wavePaymentNumber) : "numéro du vendeur"}
                  </span>
                </p>
              )
            )}
            {order.paymentMethod === "orange_money" && (
              <p className="text-sm font-semibold text-ink">
                Orange Money : paie au{" "}
                <span className="font-black">
                  {orangeMoneyPaymentNumber
                    ? formatPhone(orangeMoneyPaymentNumber)
                    : "numéro du vendeur"}
                </span>
              </p>
            )}
            {order.paymentMethod === "cash" && (
              <p className="text-sm font-semibold text-ink">Paiement en espèces à la livraison.</p>
            )}
          </TicketCard>
        </div>

        <div>
        {/* ─── Timeline ─── */}
        {events.length > 0 && (
          <div className="rounded-2xl border-[2px] border-ink bg-[#0F1E3D]/[0.08] p-4 mb-5 md:rounded-[22px] md:border-[2px] md:border-[#0F1E3D] md:bg-[#FFFBF2] md:p-6 md:shadow-[4px_4px_0_#0F1E3D]">
            <p className="text-xs font-bold text-ink mb-3 uppercase tracking-widest">Chronologie</p>
            <div className="space-y-2 md:space-y-3">
              {events.map((event, index) => {
                const isCurrent = index === events.length - 1;
                return (
                  <div key={event.id} className="flex items-center gap-2.5 text-xs">
                    <div
                      className="w-2.5 h-2.5 rounded-full shrink-0 border border-ink"
                      style={{
                        backgroundColor: isCurrent ? "#0F1E3D" : "#0E7C66",
                      }}
                    />
                    <span className={`font-medium ${isCurrent ? "font-bold text-ink" : "text-ink/80"}`}>
                      {STATUS_LABELS[event.value]}
                    </span>
                    <span className="ml-auto" style={{ color: "#3F4B69" }}>
                      {event.date.toLocaleString("fr-FR", {
                        day: "2-digit",
                        month: "2-digit",
                        hour: "2-digit",
                        minute: "2-digit",
                        timeZone: "Africa/Dakar",
                      })}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ─── CTA SUIVRE → nouvelle page /suivi ─── */}
          <div className="md:grid md:grid-cols-2 md:gap-3">
          <Link
            href={`/${shopSlug}/commande/${publicToken}/suivi`}
            className="mb-3 block w-full rounded-full border-[2.5px] border-ink bg-[#0F1E3D] py-4 text-center text-base font-bold text-[#FFC83D] shadow-[4px_4px_0_#0F1E3D] transition-all active:scale-95 md:order-1 md:mb-0 md:rounded-xl md:hover:bg-[#192F5C]"
          >
            Suivre ma commande
          </Link>

        {/* WhatsApp */}
        {shop.whatsapp && (
          <a
            href={waLink(shop.whatsapp, whatsappMessage)}
            target="_blank"
            rel="noreferrer"
            className="mb-3 block w-full rounded-full border-[2px] border-ink py-3 text-center text-sm font-bold transition-all active:scale-95 md:order-3 md:col-span-2 md:mb-0 md:rounded-xl md:hover:opacity-95"
            style={{ backgroundColor: "#25D366", color: "#fff" }}
          >
            Contacter sur WhatsApp
          </a>
        )}

        {/* Retour boutique */}
        <Link
          href={`/${shopSlug}`}
          className="block py-3 text-center text-sm font-bold text-ink transition-colors md:order-2 md:rounded-xl md:border-2 md:border-ink md:bg-[#FFFBF2] md:shadow-[2px_2px_0_#0F1E3D] md:hover:text-[#0E7C66]"
        >
          Retour à la boutique
        </Link>
        </div>
        </div>
        </div>
      </div>
    </div>
  );
}
