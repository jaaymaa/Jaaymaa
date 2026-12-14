import React from "react";
import Link from "next/link";
import type { OrderStatus } from "@/lib/orders";

interface TrackingMapProps {
  status: OrderStatus;
  orderReference: string;
  shopSlug: string;
  shopName: string;
  customerAddress?: string;
  customerArea?: string | null;
  backHref?: string;
  shopRouteBase?: string;
}

export default function TrackingMap({
  status,
  orderReference,
  shopSlug,
  shopName,
  customerAddress,
  customerArea,
  backHref,
  shopRouteBase = `/${shopSlug}`,
}: TrackingMapProps) {
  // Déterminer la position du coursier selon le statut de la commande
  // Coordonnées exactes selon la maquette Screen 07 :
  // Boutique : (62, 330)
  // Coursier en route : (124, 250)
  // Client destination : (190, 140)
  let courierX = 124;
  let courierY = 250;
  let courierRotation = 0;

  if (status === "new" || status === "preparing") {
    courierX = 62;
    courierY = 310;
    courierRotation = -90; // orienté vers le haut du trajet
  } else if (status === "out_for_delivery") {
    courierX = 124;
    courierY = 250;
    courierRotation = 0; // orienté selon la maquette (flèche en haut-droite)
  } else if (status === "delivered") {
    courierX = 190;
    courierY = 140;
    courierRotation = 0;
  }

  const isCancelled = status === "cancelled";
  const isDelivered = status === "delivered";

  // Référence formatée comme la maquette (ex: JY-4821)
  const displayRef = orderReference
    ? (orderReference.startsWith("#") ? orderReference : `#${orderReference}`)
    : "#JY-0000";

  return (
    <div className="relative w-full h-[360px] sm:h-[400px] md:h-full md:min-h-[540px] bg-[#0A1530] overflow-hidden select-none">
      {/* ─── Carte stylisée fidèle à l'Écran 07 de la maquette ─── */}
      <svg
        viewBox="0 0 344 380"
        preserveAspectRatio="xMidYMid slice"
        className="w-full h-full"
        aria-hidden="true"
      >
        <defs>
          <radialGradient id="pulse-gradient" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#FFC83D" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#FFC83D" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Fond map Dark Navy */}
        <rect x="0" y="0" width="344" height="380" fill="#0A1530" />

        {/* ─── Blocs urbains stylisés (exacts de l'Écran 07) ─── */}
        <rect x="20" y="80" width="90" height="110" rx="12" fill="#122349" />
        <rect x="130" y="80" width="60" height="110" rx="12" fill="#122349" />
        <rect x="210" y="80" width="114" height="110" rx="12" fill="#122349" />
        <rect x="20" y="210" width="90" height="80" rx="12" fill="#122349" />
        <rect x="130" y="310" width="90" height="50" rx="12" fill="#122349" />
        <rect x="240" y="210" width="84" height="140" rx="12" fill="#122349" />
        <rect x="20" y="310" width="90" height="50" rx="12" fill="#122349" />

        {/* ─── Trajet de livraison jaune (#FFC83D) ─── */}
        {!isCancelled && (
          <g>
            {/* Halo lumineux large */}
            <path
              d="M62 330V250H190V140"
              fill="none"
              stroke="#FFC83D"
              strokeWidth="16"
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity="0.22"
            />
            {/* Ligne principale du trajet */}
            <path
              d="M62 330V250H190V140"
              fill="none"
              stroke="#FFC83D"
              strokeWidth="5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </g>
        )}

        {/* ─── Point de départ : Boutique ─── */}
        <g>
          <circle cx="62" cy="330" r="11" fill="#FFFFFF" stroke="#FFC83D" strokeWidth="4" />
          <circle cx="62" cy="330" r="3.5" fill="#0F1E3D" />
        </g>

        {/* ─── Point d'arrivée : Destination Client (#C8265A) ─── */}
        <g>
          <title>{customerAddress ? `Adresse : ${customerAddress}` : customerArea || "Destination client"}</title>
          <circle cx="190" cy="140" r="17" fill="#C8265A" stroke="#FFFFFF" strokeWidth="4" />
          <circle cx="190" cy="140" r="5" fill="#FFFFFF" />
        </g>

        {/* ─── Coursier en transit (pastille jaune avec flèche naviguant) ─── */}
        {!isCancelled && (
          <g transform={`translate(${courierX - 124}, ${courierY - 250})`}>
            {/* Onde de pulsation radar si en cours de livraison */}
            {status === "out_for_delivery" && (
              <circle
                cx="124"
                cy="250"
                r="40"
                fill="url(#pulse-gradient)"
                className="animate-ping"
                style={{ transformOrigin: "124px 250px", animationDuration: "2s" }}
              />
            )}
            <circle cx="124" cy="250" r="40" fill="#FFC83D" opacity="0.2" />
            <circle cx="124" cy="250" r="24" fill="#FFC83D" stroke="#0A1530" strokeWidth="4" />

            {/* Curseur de navigation du livreur */}
            {isDelivered ? (
              <path
                d="M118 250 L122 254 L131 245"
                fill="none"
                stroke="#0F1E3D"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            ) : (
              <g transform={courierRotation !== 0 ? `rotate(${courierRotation} 124 250)` : undefined}>
                <path d="M124 238l8 20-8-4-8 4z" fill="#0F1E3D" />
              </g>
            )}
          </g>
        )}
      </svg>

      {/* ─── Pilule retour avec référence commande (Écran 07 exact : x=16 y=58 w=98 h=36 rx=18) ─── */}
      <div className="absolute left-4 top-[calc(1.25rem+env(safe-area-inset-top))] z-10">
        <Link
          href={backHref || shopRouteBase || "/"}
          prefetch={true}
          className="inline-flex items-center gap-2 h-9 px-3.5 rounded-full bg-white text-[#0F1E3D] font-bold text-[13px] border-[2px] border-[#0F1E3D] shadow-[2px_2px_0_#0F1E3D] active:scale-95 transition-all hover:bg-[#FFFBF2]"
          aria-label={backHref ? "Retour à la commande" : `Retour à la boutique ${shopName}`}
        >
          <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="#0F1E3D"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M15 5l-7 7 7 7" />
          </svg>
          <span className="tracking-tight">{displayRef}</span>
        </Link>
      </div>

      {/* ─── Bouton boutique flottant à droite pour faciliter la navigation ─── */}
      <div className="absolute right-4 top-[calc(1.25rem+env(safe-area-inset-top))] z-10">
        <Link
          href={shopRouteBase || "/"}
          prefetch={true}
          className="inline-flex items-center px-3 py-1.5 rounded-full bg-[#122349]/90 text-white font-semibold text-xs border border-[#2B3A63] backdrop-blur-sm hover:bg-[#122349] transition-colors"
        >
          {shopName}
        </Link>
      </div>
    </div>
  );
}
