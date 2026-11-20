"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Phone,
  MessageCircle,
  ChevronDown,
  ChevronUp,
  Receipt,
  ArrowUpRight,
  Clock,
  AlertCircle,
} from "lucide-react";
import { formatFcfa } from "@/lib/money";
import { formatPhone } from "@/lib/phone";
import { waLink } from "@/lib/whatsapp";
import { ORDER_STATUS_LABELS, type OrderStatus, type TimelineEvent } from "@/lib/orders";
import type { Order, Shop } from "@/types/schema";

interface TrackingSheetProps {
  order: Order;
  shop: Shop;
  shopSlug: string;
  orderReference: string;
  currentStatus: OrderStatus;
  events: TimelineEvent[];
  trackingLink: string;
}

const STEP_LABELS = [
  { key: "new", label: "Reçue" },
  { key: "preparing", label: "Préparée" },
  { key: "out_for_delivery", label: "En route" },
  { key: "delivered", label: "Livrée" },
] as const;

/* ─── Ticket Card avec découpes en dents de scie ─── */
function ReceiptTicket({ children }: { children: React.ReactNode }) {
  return (
    <div className="w-full filter drop-shadow-sm">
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

function DottedLine() {
  return <div className="my-2.5 border-t border-dashed border-[#5B6785]/40" />;
}

export default function TrackingSheet({
  order,
  shop,
  shopSlug,
  orderReference,
  currentStatus,
  events,
  trackingLink,
}: TrackingSheetProps) {
  const [showReceipt, setShowReceipt] = useState(false);
  const [showTimeline, setShowTimeline] = useState(false);

  const contactPhone = shop.whatsapp || shop.waveNumber || shop.orangeMoneyNumber;
  const items = order.items ?? [];

  const itemsSummary = items
    .map((i) => `${i.name}${i.options ? ` (${i.options})` : ""} x${i.quantity}`)
    .join(", ");
  const whatsappMessage = `Bonjour ${shop.name} ! Je vous contacte au sujet de ma commande ${orderReference}${itemsSummary ? ` [${itemsSummary}]` : ""}.\nLien de suivi : ${trackingLink}`;
  const whatsappUrl = contactPhone ? waLink(contactPhone, whatsappMessage) : "";

  // Déterminer l'index actif (0 à 3)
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

  // Configuration visuelle du badge et du temps estimé (Screen 07)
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

  // Initiales pour l'avatar coursier
  const courierInitials = shop.name
    .split(" ")
    .map((w) => w[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase() || "SN";

  return (
    <div className="relative -mt-8 sm:-mt-10 bg-[#FFFBF2] rounded-t-[34px] border-t-[2.5px] border-x-[2.5px] border-[#0F1E3D] px-5 sm:px-8 pt-4 pb-12 shadow-[0_-4px_12px_rgba(15,30,61,0.08)] max-w-xl mx-auto z-20">
      {/* ─── Poignée d'onglet (Screen 07) ─── */}
      <div className="w-12 h-1.5 rounded-full bg-[#D8DCE8] mx-auto mb-5" />

      {/* ─── Entête : Arrivée estimée & Badge néobrutaliste (Screen 07) ─── */}
      <div className="flex items-start justify-between gap-4 mb-6">
        <div>
          <p className="text-xs sm:text-sm font-semibold text-[#5B6785] tracking-wide mb-1">
            {etaTitle}
          </p>
          <h1 className="font-bricolage font-black text-[#0F1E3D] text-4xl sm:text-5xl leading-none tracking-tight">
            {etaValue}
          </h1>
        </div>

        {/* Badge néobrutaliste avec ombre décalée */}
        <div className="relative shrink-0 pt-1">
          <div className="absolute inset-0 translate-x-[3px] translate-y-[3px] rounded-full bg-[#0F1E3D]" />
          <div
            className="relative px-4 py-2 rounded-full border-[2px] border-[#0F1E3D] text-xs sm:text-sm font-extrabold flex items-center gap-1.5"
            style={{ backgroundColor: badgeBg, color: badgeText }}
          >
            {currentStatus === "out_for_delivery" && (
              <span className="w-2 h-2 rounded-full bg-white animate-pulse" />
            )}
            {badgeLabel}
          </div>
        </div>
      </div>

      {/* ─── Stepper horizontal 4 barres (Screen 07) ─── */}
      {currentStatus !== "cancelled" ? (
        <div className="mb-7">
          <div className="grid grid-cols-4 gap-2.5 sm:gap-3 mb-2">
            {STEP_LABELS.map((step, idx) => {
              const isFilled = activeIndex >= idx;
              return (
                <div
                  key={step.key}
                  className="h-2 rounded-full border-[1.5px] border-[#0F1E3D] transition-all duration-300"
                  style={{
                    backgroundColor: isFilled ? (currentStatus === "delivered" ? "#0E7C66" : "#FFC83D") : "#E1E6F0",
                  }}
                />
              );
            })}
          </div>
          <div className="grid grid-cols-4 gap-2.5 sm:gap-3 text-center">
            {STEP_LABELS.map((step, idx) => {
              const isFilled = activeIndex >= idx;
              const isCurrent = activeIndex === idx;
              return (
                <span
                  key={step.key}
                  className={`text-[11px] sm:text-xs font-bold leading-tight ${
                    isCurrent
                      ? "text-[#0F1E3D] underline decoration-[#FFC83D] decoration-2 underline-offset-2"
                      : isFilled
                        ? "text-[#0F1E3D]"
                        : "text-[#5B6785]/70"
                  }`}
                >
                  {step.label}
                </span>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="mb-6 p-3.5 rounded-2xl bg-[#C8265A]/10 border border-[#C8265A] flex items-center gap-2.5 text-[#C8265A] text-xs sm:text-sm font-bold">
          <AlertCircle size={18} className="shrink-0" />
          <span>Cette commande a été annulée par la boutique.</span>
        </div>
      )}

      {/* ─── Carte Livreur / Coursier (Screen 07) ─── */}
      <div className="bg-white rounded-2xl border-[2.5px] border-[#0F1E3D] p-3.5 sm:p-4 mb-6 shadow-[2.5px_2.5px_0_#0F1E3D] flex items-center justify-between gap-3">
        {/* Avatar + Infos */}
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-12 h-12 rounded-full bg-[#FFC83D] border-[2px] border-[#0F1E3D] flex items-center justify-center font-bricolage font-black text-[#0F1E3D] text-base shrink-0">
            {courierInitials}
          </div>
          <div className="min-w-0">
            <p className="font-extrabold text-[#0F1E3D] text-sm sm:text-base leading-tight truncate">
              {currentStatus === "out_for_delivery" ? "Moussa, livreur" : `Livreur · ${shop.name}`}
            </p>
            <p className="text-xs font-semibold text-[#5B6785] truncate mt-0.5">
              {currentStatus === "out_for_delivery"
                ? "Moto, en route"
                : currentStatus === "delivered"
                  ? "Livraison effectuée"
                  : order.deliveryZone
                    ? `Zone · ${order.deliveryZone}`
                    : "Livraison à domicile"}
            </p>
          </div>
        </div>

        {/* Boutons d'action ronds (Appel + WhatsApp) */}
        <div className="flex items-center gap-2 shrink-0">
          {contactPhone && (
            <a
              href={`tel:${contactPhone}`}
              aria-label="Appeler pour la livraison"
              className="w-10 h-10 rounded-full bg-[#0F1E3D] text-[#FFC83D] flex items-center justify-center border-2 border-[#0F1E3D] shadow-[1.5px_1.5px_0_#0F1E3D] active:scale-90 transition-transform"
            >
              <Phone size={18} strokeWidth={2.4} />
            </a>
          )}
          {whatsappUrl && (
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Écrire sur WhatsApp"
              className="w-10 h-10 rounded-full bg-[#0E7C66] text-white flex items-center justify-center border-2 border-[#0F1E3D] shadow-[1.5px_1.5px_0_#0F1E3D] active:scale-90 transition-transform"
            >
              <MessageCircle size={19} strokeWidth={2.4} />
            </a>
          )}
        </div>
      </div>

      {/* ─── Accordion : Reçu de commande détaillé ─── */}
      <div className="mb-5">
        <button
          type="button"
          onClick={() => setShowReceipt(!showReceipt)}
          className="w-full py-3 px-4 rounded-xl border-[2px] border-[#0F1E3D] bg-white font-bold text-xs sm:text-sm text-[#0F1E3D] flex items-center justify-between shadow-[2px_2px_0_#0F1E3D] active:scale-[0.99] transition-transform"
        >
          <span className="flex items-center gap-2">
            <Receipt size={17} className="text-[#0E7C66]" />
            Détail de la commande ({formatFcfa(order.total)})
          </span>
          {showReceipt ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
        </button>

        {showReceipt && (
          <div className="mt-3 animate-in fade-in slide-in-from-top-2 duration-200">
            <ReceiptTicket>
              {/* Entête reçu */}
              <div className="flex justify-between items-baseline mb-1">
                <div>
                  <p className="text-[11px] font-semibold text-[#5B6785]">Commande</p>
                  <p className="font-bricolage font-black text-ink text-base">{orderReference}</p>
                </div>
                <div className="text-right">
                  <p className="text-[11px] font-semibold text-[#5B6785]">Total</p>
                  <p className="font-bricolage font-black text-ink text-xl">{formatFcfa(order.total)}</p>
                </div>
              </div>

              <DottedLine />

              {/* Articles */}
              <div className="space-y-1.5 py-1">
                {items.map((item) => (
                  <div key={item.id} className="flex justify-between items-start text-xs sm:text-sm gap-2">
                    <div className="min-w-0 flex-1">
                      <span className="font-bold text-ink">
                        {item.name} <span className="font-normal text-[#5B6785]">x{item.quantity}</span>
                      </span>
                      {item.options && (
                        <p className="text-[11px] text-[#0E7C66] font-semibold">{item.options}</p>
                      )}
                    </div>
                    <span className="font-bold text-ink shrink-0">
                      {formatFcfa(item.unitPrice * item.quantity)}
                    </span>
                  </div>
                ))}
              </div>

              {(order.deliveryFee > 0 || order.deliveryZone) && (
                <>
                  <DottedLine />
                  <div className="flex justify-between items-center text-xs text-[#5B6785]">
                    <span>{order.deliveryZone ? `Livraison (${order.deliveryZone})` : "Frais de livraison"}</span>
                    <span className="font-semibold text-ink">
                      {order.deliveryFee === 0 ? "Gratuit" : formatFcfa(order.deliveryFee)}
                    </span>
                  </div>
                </>
              )}

              {/* Paiement Wave / Orange Money */}
              <DottedLine />
              <div className="pt-1 text-xs sm:text-sm">
                {order.paymentMethod === "wave" && (
                  shop.wavePaymentLink ? (
                    <div className="space-y-2">
                      <p className="font-bold text-ink">Paiement Wave · {formatFcfa(order.total)}</p>
                      <a
                        href={shop.wavePaymentLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex w-full items-center justify-center gap-1.5 py-2.5 px-3 rounded-lg bg-[#0F1E3D] text-[#FFC83D] font-bold text-xs border border-[#0F1E3D]"
                      >
                        Ouvrir l&apos;application Wave <ArrowUpRight size={14} />
                      </a>
                    </div>
                  ) : (
                    <p className="font-semibold text-ink">
                      Wave : paie au{" "}
                      <span className="font-black">
                        {contactPhone ? formatPhone(contactPhone) : "numéro du vendeur"}
                      </span>
                    </p>
                  )
                )}
                {order.paymentMethod === "orange_money" && (
                  <p className="font-semibold text-ink">
                    Orange Money : paie au{" "}
                    <span className="font-black">
                      {contactPhone ? formatPhone(contactPhone) : "numéro du vendeur"}
                    </span>
                  </p>
                )}
                {order.paymentMethod === "cash" && (
                  <p className="font-semibold text-ink">Paiement en espèces à la livraison.</p>
                )}
              </div>
            </ReceiptTicket>
          </div>
        )}
      </div>

      {/* ─── Timeline / Historique des étapes ─── */}
      {events.length > 0 && (
        <div className="mb-6">
          <button
            type="button"
            onClick={() => setShowTimeline(!showTimeline)}
            className="w-full text-left flex items-center justify-between text-xs font-bold text-[#5B6785] hover:text-[#0F1E3D] py-1 transition-colors"
          >
            <span className="flex items-center gap-1.5">
              <Clock size={14} />
              Historique des mises à jour ({events.length})
            </span>
            {showTimeline ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
          </button>

          {showTimeline && (
            <div className="mt-2.5 p-3 rounded-xl bg-black/5 border border-black/10 space-y-2 animate-in fade-in duration-150">
              {events.map((event, idx) => {
                const isLast = idx === events.length - 1;
                return (
                  <div key={event.id} className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2">
                      <span
                        className={`w-2 h-2 rounded-full ${
                          isLast ? "bg-[#0E7C66]" : "bg-[#0F1E3D]"
                        }`}
                      />
                      <span className={isLast ? "font-bold text-[#0F1E3D]" : "text-[#5B6785]"}>
                        {ORDER_STATUS_LABELS[event.value] || event.value}
                      </span>
                    </div>
                    <span className="text-[11px] text-[#5B6785]">
                      {event.date.toLocaleString("fr-FR", {
                        hour: "2-digit",
                        minute: "2-digit",
                        day: "2-digit",
                        month: "2-digit",
                        timeZone: "Africa/Dakar",
                      })}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ─── Support boutique & Retour (Screen 07 exact wording) ─── */}
      <div className="text-center pt-2 space-y-3">
        {whatsappUrl ? (
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-block text-xs sm:text-sm font-semibold text-[#5B6785] hover:text-[#0F1E3D] hover:underline underline-offset-4 transition-colors"
          >
            Un souci avec ta commande ? Écris à <span className="font-bold text-[#0F1E3D]">{shop.name}</span>
          </a>
        ) : (
          <p className="text-xs sm:text-sm font-semibold text-[#5B6785]">
            Un souci avec ta commande ? Contacte <span className="font-bold text-[#0F1E3D]">{shop.name}</span>
          </p>
        )}

        <div>
          <Link
            href={`/${shopSlug}`}
            prefetch={true}
            className="inline-block text-xs font-bold text-[#0F1E3D] py-1 border-b border-[#0F1E3D] hover:opacity-75 transition-opacity"
          >
            Retourner à la boutique
          </Link>
        </div>
      </div>
    </div>
  );
}
