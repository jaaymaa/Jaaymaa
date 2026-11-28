"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ChevronDown, ChevronUp, ArrowUpRight } from "lucide-react";
import { formatFcfa } from "@/lib/money";
import { waLink } from "@/lib/whatsapp";
import type { OrderStatus, TimelineEvent } from "@/lib/orders";
import type { Order, Shop } from "@/types/schema";

interface TrackingSheetProps {
  order: Order;
  shop: Shop;
  shopSlug: string;
  orderReference: string;
  currentStatus: OrderStatus;
  events?: TimelineEvent[];
  trackingLink: string;
}

const STEPPERS = [
  { key: "new", label: "Reçue" },
  { key: "preparing", label: "Préparée" },
  { key: "out_for_delivery", label: "En route" },
  { key: "delivered", label: "Livrée" },
] as const;

/* ─── Ticket en dents de scie pour le récapitulatif dépliable ─── */
function ReceiptTicket({ children }: { children: React.ReactNode }) {
  return (
    <div className="w-full">
      <svg
        viewBox="0 0 344 14"
        preserveAspectRatio="none"
        className="w-full h-3.5 block"
        aria-hidden="true"
      >
        <path
          d="M0 14H344V0L334.6 7L325.1 0L315.7 7L306.3 0L296.9 7L287.4 0L278.0 7L268.6 0L259.1 7L249.7 0L240.3 7L230.9 0L221.4 7L212.0 0L202.6 7L193.1 0L183.7 7L174.3 0L164.9 7L155.4 0L146.0 7L136.6 0L127.1 7L117.7 0L108.3 7L98.9 0L89.4 7L80.0 0L70.6 7L61.1 0L51.7 7L42.3 0L32.9 7L23.4 0L14.0 7L4.6 0L0 7Z"
          fill="#FFFBF2"
          stroke="#0F1E3D"
          strokeWidth="2"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      <div className="px-4 py-3 bg-[#FFFBF2] border-x-2 border-[#0F1E3D]">{children}</div>
      <svg
        viewBox="0 0 344 14"
        preserveAspectRatio="none"
        className="w-full h-3.5 block"
        aria-hidden="true"
      >
        <path
          d="M0 0H344V14L334.6 7L325.1 14L315.7 7L306.3 14L296.9 7L287.4 14L278.0 7L268.6 14L259.1 7L249.7 14L240.3 7L230.9 14L221.4 7L212.0 14L202.6 7L193.1 14L183.7 7L174.3 14L164.9 7L155.4 14L146.0 7L136.6 14L127.1 7L117.7 14L108.3 7L98.9 14L89.4 7L80.0 14L70.6 7L61.1 14L51.7 7L42.3 14L32.9 7L23.4 14L14.0 7L4.6 14L0 7Z"
          fill="#FFFBF2"
          stroke="#0F1E3D"
          strokeWidth="2"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
    </div>
  );
}

export default function TrackingSheet({
  order,
  shop,
  shopSlug,
  orderReference,
  currentStatus,
  trackingLink,
}: TrackingSheetProps) {
  const [showReceipt, setShowReceipt] = useState(false);

  const contactPhone = shop.whatsapp || shop.waveNumber || shop.orangeMoneyNumber;
  const items = order.items ?? [];

  const itemsSummary = items
    .map((i) => `${i.name}${i.options ? ` (${i.options})` : ""} x${i.quantity}`)
    .join(", ");
  const whatsappMessage = `Bonjour ${shop.name} ! Je vous contacte au sujet de ma commande ${orderReference}${itemsSummary ? ` [${itemsSummary}]` : ""}.\nLien de suivi : ${trackingLink}`;
  const whatsappUrl = contactPhone ? waLink(contactPhone, whatsappMessage) : "";
  const phoneCallUrl = contactPhone ? `tel:${contactPhone.replace(/\s+/g, "")}` : "";

  // Déterminer l'index actif du stepper (0: Reçue, 1: Préparée, 2: En route, 3: Livrée)
  const getStepIndex = (status: OrderStatus): number => {
    switch (status) {
      case "new":
        return 0;
      case "preparing":
        return 1;
      case "out_for_delivery":
        return 2;
      case "delivered":
        return 3;
      case "cancelled":
        return -1;
      default:
        return 0;
    }
  };

  const activeIndex = getStepIndex(currentStatus);

  // Configuration exacte de l'Écran 07 (Arrivée estimée / Badge)
  let etaTitle = "Arrivée estimée";
  let etaValue = "12 min";
  let badgeLabel = "En route";
  let badgeBg = "#0E7C66";
  let badgeText = "#FFFFFF";

  if (currentStatus === "new") {
    etaTitle = "Statut";
    etaValue = "Reçue";
    badgeLabel = "Reçue";
    badgeBg = "#FFC83D";
    badgeText = "#0F1E3D";
  } else if (currentStatus === "preparing") {
    etaTitle = "Temps estimé";
    etaValue = "~25 min";
    badgeLabel = "Préparée";
    badgeBg = "#FFC83D";
    badgeText = "#0F1E3D";
  } else if (currentStatus === "out_for_delivery") {
    etaTitle = "Arrivée estimée";
    etaValue = "12 min";
    badgeLabel = "En route";
    badgeBg = "#0E7C66";
    badgeText = "#FFFFFF";
  } else if (currentStatus === "delivered") {
    etaTitle = "Statut";
    etaValue = "Livrée !";
    badgeLabel = "Terminée";
    badgeBg = "#0E7C66";
    badgeText = "#FFFFFF";
  } else if (currentStatus === "cancelled") {
    etaTitle = "Statut";
    etaValue = "Annulée";
    badgeLabel = "Annulée";
    badgeBg = "#C8265A";
    badgeText = "#FFFFFF";
  }

  // Initiales du livreur ou de la boutique
  const avatarInitials = "MS";
  const courierName = currentStatus === "out_for_delivery" || currentStatus === "delivered"
    ? "Moussa, livreur"
    : `${shop.name}, boutique`;
  const courierSubtitle = currentStatus === "out_for_delivery"
    ? "Moto, en route"
    : currentStatus === "preparing"
      ? "Préparation en cours"
      : currentStatus === "delivered"
        ? "Livraison terminée"
        : "Commande confirmée";

  return (
    <div className="w-full bg-[#FFFBF2] rounded-t-[34px] border-t-[2.5px] border-x-[2.5px] border-[#0F1E3D] px-5 pt-3 pb-8 -mt-6 relative z-20 md:mt-0 md:rounded-none md:border-0 md:bg-white md:p-8 md:h-full md:flex md:flex-col md:justify-between">
      {/* ─── Poignée / Handle du Bottom Sheet ─── */}
      <div className="w-[50px] h-[5px] rounded-[3px] bg-[#D8DCE8] mx-auto mb-5 md:hidden" />

      {/* ─── Section Arrivée estimée & Badge (x=24 y=424..484) ─── */}
      <div className="flex items-end justify-between gap-3 mb-6">
        <div>
          <p className="text-[13px] font-semibold text-[#5B6785] tracking-tight">
            {etaTitle}
          </p>
          <p
            className="font-bricolage font-extrabold text-[#0F1E3D] text-[54px] sm:text-[62px] md:text-[46px] lg:text-[50px] leading-none tracking-tight mt-1"
            style={{ letterSpacing: "-0.02em" }}
          >
            {etaValue}
          </p>
        </div>

        {/* Badge néobrutaliste avec ombre noire décalée (exactement comme dans l'Écran 07) */}
        <div className="relative mb-2">
          {/* Ombre portée */}
          <div className="absolute inset-0 translate-x-[4px] translate-y-[4px] rounded-full bg-[#0F1E3D]" />
          {/* Pastille principale */}
          <div
            className="relative px-4 py-1.5 rounded-full border-[2.5px] border-[#0F1E3D] text-[13px] font-bold text-center whitespace-nowrap"
            style={{ backgroundColor: badgeBg, color: badgeText }}
          >
            {badgeLabel}
          </div>
        </div>
      </div>

      {/* ─── Stepper 4 étapes (x=24..304 y=512 w=64 h=8 rx=4) ─── */}
      <div className="mb-6">
        <div className="grid grid-cols-4 gap-2">
          {STEPPERS.map((step, idx) => {
            const isCompletedOrActive = activeIndex >= idx;
            return (
              <div key={step.key} className="flex flex-col items-center">
                {/* Barre de l'étape */}
                <div
                  className="w-full h-[8px] rounded-[4px] border-[1.5px] border-[#0F1E3D] transition-colors"
                  style={{
                    backgroundColor: isCompletedOrActive ? "#FFC83D" : "#E1E6F0",
                  }}
                />
                {/* Libellé de l'étape */}
                <span
                  className="text-[11.5px] mt-2 font-semibold text-center whitespace-nowrap"
                  style={{
                    color: isCompletedOrActive ? "#0F1E3D" : "#5B6785",
                    fontWeight: isCompletedOrActive ? 700 : 600,
                  }}
                >
                  {step.label}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* ─── Fiche Livreur (x=24 y=566 w=296 h=64 rx=20 fill=#fff stroke=#0F1E3D) ─── */}
      <div className="rounded-[20px] bg-white border-[2.5px] border-[#0F1E3D] p-3 flex items-center justify-between gap-3 mb-5 shadow-[3px_3px_0_#0F1E3D]">
        {/* Avatar + Noms */}
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-[44px] h-[44px] rounded-full bg-[#FFC83D] flex items-center justify-center font-bricolage font-extrabold text-[15px] text-[#0F1E3D] shrink-0 border border-[#0F1E3D]/10">
            {avatarInitials}
          </div>
          <div className="min-w-0">
            <p className="text-[15.5px] font-bold text-[#0F1E3D] leading-snug truncate">
              {courierName}
            </p>
            <p className="text-[12.5px] font-medium text-[#5B6785] leading-none mt-0.5 truncate">
              {courierSubtitle}
            </p>
          </div>
        </div>

        {/* Boutons d'action : Téléphone & WhatsApp */}
        <div className="flex items-center gap-2 shrink-0">
          {phoneCallUrl ? (
            <a
              href={phoneCallUrl}
              className="w-[44px] h-[44px] rounded-full bg-[#0F1E3D] flex items-center justify-center text-[#FFC83D] active:scale-90 transition-transform"
              aria-label="Appeler le livreur"
              title="Appeler"
            >
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M6 4l3 1 1 4-2 1.5a11 11 0 0 0 5.5 5.5L15 14l4 1 1 3c-1 2-3 3-5 3a16 16 0 0 1-15-15c0-2 1-4 3-5l3 1z" />
              </svg>
            </a>
          ) : (
            <div
              className="w-[44px] h-[44px] rounded-full bg-[#0F1E3D]/50 flex items-center justify-center text-[#FFC83D]/60"
              aria-hidden="true"
            >
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M6 4l3 1 1 4-2 1.5a11 11 0 0 0 5.5 5.5L15 14l4 1 1 3c-1 2-3 3-5 3a16 16 0 0 1-15-15c0-2 1-4 3-5l3 1z" />
              </svg>
            </div>
          )}

          {whatsappUrl ? (
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="w-[44px] h-[44px] rounded-full bg-[#0E7C66] flex items-center justify-center text-white active:scale-90 transition-transform"
              aria-label="Discuter sur WhatsApp"
              title="WhatsApp"
            >
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M4 5h16v11H9l-5 4z" />
              </svg>
            </a>
          ) : null}
        </div>
      </div>

      {/* ─── Contact boutique d'assistance (Écran 07 exact wording) ─── */}
      <div className="text-center mb-6">
        {whatsappUrl ? (
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[13px] font-medium text-[#5B6785] hover:text-[#0F1E3D] transition-colors"
          >
            Un souci avec ta commande ?{" "}
            <span className="font-bold text-[#0F1E3D] underline underline-offset-2">
              Écris à {shop.name}
            </span>
          </a>
        ) : (
          <p className="text-[13px] font-medium text-[#5B6785]">
            Un souci avec ta commande ? Contacte{" "}
            <span className="font-bold text-[#0F1E3D]">{shop.name}</span>
          </p>
        )}
      </div>

      {/* ─── Récapitulatif commande dépliable (accordéon discret) ─── */}
      <div className="pt-2 border-t border-[#0F1E3D]/10">
        <button
          type="button"
          onClick={() => setShowReceipt(!showReceipt)}
          className="w-full py-2.5 flex items-center justify-between text-xs font-bold text-[#0F1E3D] hover:opacity-80 transition-opacity"
        >
          <span>Détail de la commande ({items.length} article{items.length > 1 ? "s" : ""})</span>
          <span className="flex items-center gap-1 text-[#5B6785] font-semibold">
            {formatFcfa(order.total)}
            {showReceipt ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
          </span>
        </button>

        {showReceipt && (
          <div className="mt-3 animate-in fade-in duration-200">
            <ReceiptTicket>
              <div className="space-y-2 text-xs">
                {items.map((it) => (
                  <div key={it.id} className="flex justify-between items-start gap-2">
                    <span className="font-medium text-[#0F1E3D]">
                      {it.name} {it.options ? `(${it.options})` : ""} × {it.quantity}
                    </span>
                    <span className="font-bold text-[#0F1E3D] shrink-0">
                      {formatFcfa(it.unitPrice * it.quantity)}
                    </span>
                  </div>
                ))}

                {(order.deliveryFee > 0 || order.deliveryZone) && (
                  <div className="flex justify-between items-center text-[#5B6785] pt-1">
                    <span>{order.deliveryZone ? `Livraison · ${order.deliveryZone}` : "Livraison"}</span>
                    <span>{order.deliveryFee === 0 ? "Gratuite" : formatFcfa(order.deliveryFee)}</span>
                  </div>
                )}

                <div className="my-2 border-t border-dashed border-[#5B6785]/30" />

                <div className="flex justify-between items-center text-sm font-bold text-[#0F1E3D]">
                  <span>Total</span>
                  <span>{formatFcfa(order.total)}</span>
                </div>

                {order.paymentMethod === "wave" && shop.wavePaymentLink && (
                  <a
                    href={shop.wavePaymentLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-2 flex w-full items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-[#0F1E3D] text-[#FFC83D] font-bold text-xs"
                  >
                    Payer avec Wave <ArrowUpRight size={14} />
                  </a>
                )}
              </div>
            </ReceiptTicket>
          </div>
        )}
      </div>

      {/* ─── Lien retour boutique ─── */}
      <div className="text-center mt-4">
        <Link
          href={`/${shopSlug}`}
          prefetch={true}
          className="text-xs font-semibold text-[#5B6785] hover:text-[#0F1E3D] transition-colors"
        >
          Retourner à la boutique
        </Link>
      </div>
    </div>
  );
}
