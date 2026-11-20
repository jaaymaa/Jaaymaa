import React from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import type { OrderStatus } from "@/lib/orders";

interface TrackingMapProps {
  status: OrderStatus;
  orderReference: string;
  shopSlug: string;
  shopName: string;
  customerAddress?: string;
  customerArea?: string | null;
  backHref?: string;
}

export default function TrackingMap({
  status,
  orderReference,
  shopSlug,
  shopName,
  customerAddress,
  customerArea,
  backHref,
}: TrackingMapProps) {
  // Déterminer la position du coursier selon le statut
  let courierCoords = { x: 62, y: 310, rotation: -45 }; // Près de la boutique
  if (status === "preparing") {
    courierCoords = { x: 62, y: 275, rotation: 0 };
  } else if (status === "out_for_delivery") {
    courierCoords = { x: 124, y: 250, rotation: 45 }; // En plein trajet
  } else if (status === "delivered") {
    courierCoords = { x: 190, y: 155, rotation: 0 }; // Arrivé chez le client
  }

  const isDelivered = status === "delivered";
  const isCancelled = status === "cancelled";

  return (
    <div className="relative w-full h-[320px] sm:h-[380px] bg-[#0A1530] overflow-hidden select-none">
      {/* ─── Carte stylisée Jaayma (Dark Navy Map) ─── */}
      <svg
        viewBox="0 0 344 380"
        preserveAspectRatio="xMidYMid slice"
        className="w-full h-full"
        aria-hidden="true"
      >
        <defs>
          <radialGradient id="pulse-gradient" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#FFC83D" stopOpacity="0.4" />
            <stop offset="100%" stopColor="#FFC83D" stopOpacity="0" />
          </radialGradient>
          <filter id="glow" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="6" result="blur" />
            <feComposite in="SourceGraphic" in2="blur" operator="over" />
          </filter>
        </defs>

        {/* Fond map */}
        <rect width="344" height="380" fill="#0A1530" />

        {/* Lignes de trame urbaine / grille discrète */}
        <path
          d="M0 60H344 M0 140H344 M0 220H344 M0 300H344 M80 0V380 M180 0V380 M280 0V380"
          stroke="#101D3F"
          strokeWidth="1.5"
          strokeDasharray="4 6"
        />

        {/* ─── Blocs urbains / Bâtiments stylisés (écran 07) ─── */}
        <rect x="20" y="50" width="85" height="110" rx="10" fill="#122349" />
        <rect x="125" y="50" width="60" height="90" rx="10" fill="#122349" />
        <rect x="205" y="40" width="115" height="85" rx="10" fill="#122349" />
        <rect x="20" y="180" width="85" height="70" rx="10" fill="#122349" />
        <rect x="135" y="270" width="80" height="70" rx="10" fill="#122349" />
        <rect x="235" y="145" width="85" height="135" rx="10" fill="#122349" />
        <rect x="20" y="270" width="85" height="80" rx="10" fill="#122349" />
        <rect x="235" y="300" width="85" height="60" rx="10" fill="#122349" />

        {/* ─── Trajet de livraison (Jaune Jaayma vibrant #FFC83D) ─── */}
        {!isCancelled && (
          <>
            {/* Halo lumineux */}
            <path
              d="M62 330V250H190V140"
              fill="none"
              stroke="#FFC83D"
              strokeWidth="16"
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity="0.2"
            />
            {/* Trajet principal */}
            <path
              d="M62 330V250H190V140"
              fill="none"
              stroke="#FFC83D"
              strokeWidth="5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </>
        )}

        {/* ─── Point de départ : Boutique ─── */}
        <g>
          <circle cx="62" cy="330" r="14" fill="#FFC83D" opacity="0.2" />
          <circle cx="62" cy="330" r="10" fill="#FFFBF2" stroke="#FFC83D" strokeWidth="4" />
          <circle cx="62" cy="330" r="3.5" fill="#0F1E3D" />
          <rect x="20" y="348" width="84" height="18" rx="9" fill="#0F1E3D" opacity="0.9" />
          <text
            x="62"
            y="360"
            fontSize="9"
            fontWeight="700"
            fill="#FFC83D"
            textAnchor="middle"
            fontFamily="sans-serif"
          >
            {shopName.length > 12 ? `${shopName.slice(0, 10)}…` : shopName}
          </text>
        </g>

        {/* ─── Point d'arrivée : Destination Client (#C8265A) ─── */}
        <g>
          <title>{customerAddress ? `Adresse : ${customerAddress}` : customerArea || "Destination"}</title>
          <circle cx="190" cy="140" r="22" fill="#C8265A" opacity="0.18" />
          <circle cx="190" cy="140" r="16" fill="#C8265A" stroke="#FFFFFF" strokeWidth="3.5" />
          <circle cx="190" cy="140" r="4.5" fill="#FFFFFF" />
          <rect x="145" y="105" width="90" height="20" rx="10" fill="#0F1E3D" stroke="#C8265A" strokeWidth="1.5" />
          <text
            x="190"
            y="118"
            fontSize="9.5"
            fontWeight="700"
            fill="#FFFFFF"
            textAnchor="middle"
            fontFamily="sans-serif"
          >
            {customerArea || "Destination"}
          </text>
        </g>

        {/* ─── Coursier en transit (Pastille animée) ─── */}
        {!isCancelled && (
          <g transform={`translate(${courierCoords.x}, ${courierCoords.y})`}>
            {/* Onde radar pulsée */}
            {status === "out_for_delivery" && (
              <circle cx="0" cy="0" r="36" fill="url(#pulse-gradient)" className="animate-ping" style={{ transformOrigin: "center", animationDuration: "2.5s" }} />
            )}
            <circle cx="0" cy="0" r="28" fill="#FFC83D" opacity="0.25" />
            <circle cx="0" cy="0" r="18" fill="#FFC83D" stroke="#0A1530" strokeWidth="3.5" />

            {/* Icône du coursier : flèche d'orientation ou checkmark */}
            {isDelivered ? (
              <path
                d="M-5 0 L-1 4 L6 -4"
                fill="none"
                stroke="#0F1E3D"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            ) : (
              <g transform={`rotate(${courierCoords.rotation})`}>
                <path d="M0 -10 L6 8 L0 4 L-6 8 Z" fill="#0F1E3D" />
              </g>
            )}
          </g>
        )}
      </svg>

      {/* ─── Bouton retour & Référence commande flottants ─── */}
      <div className="absolute top-4 left-4 z-10 flex items-center gap-2">
        <Link
          href={backHref || `/${shopSlug}`}
          prefetch={true}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white text-[#0F1E3D] font-black text-xs border-[2px] border-[#0F1E3D] shadow-[2px_2px_0_#0F1E3D] active:scale-95 transition-transform"
          aria-label={backHref ? "Retour à la confirmation" : `Retour à la boutique ${shopName}`}
        >
          <ArrowLeft size={14} strokeWidth={2.8} />
          <span>{orderReference || "Boutique"}</span>
        </Link>
      </div>

      {/* ─── Badge statut discret en haut à droite ─── */}
      <div className="absolute top-4 right-4 z-10">
        <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#122349]/90 text-[#9AA6C6] border border-[#2B3A63] backdrop-blur-sm">
          {status === "out_for_delivery" ? "En direct 🟢" : "Suivi Jaaymaa"}
        </span>
      </div>
    </div>
  );
}
