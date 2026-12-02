"use client";

import { useState } from "react";
import { Check, Copy, MessageSquareText, Share2 } from "lucide-react";

export default function ShareShopButton({
  shopName,
  shopUrl,
  variant = "default",
}: {
  shopName: string;
  shopUrl: string;
  variant?: "default" | "desktop";
}) {
  const [copiedMode, setCopiedMode] = useState<"link" | "status" | null>(null);

  async function shareShop() {
    const shareData = {
      title: shopName,
      text: `Découvre ma boutique ${shopName} sur Jaaymaa :`,
      url: shopUrl,
    };

    if (navigator.share) {
      try {
        await navigator.share(shareData);
      } catch (error) {
        if (error instanceof Error && error.name !== "AbortError") {
          window.open(
            `https://wa.me/?text=${encodeURIComponent(`${shareData.text} ${shopUrl}`)}`,
            "_blank",
            "noopener,noreferrer"
          );
        }
      }
      return;
    }

    window.open(
      `https://wa.me/?text=${encodeURIComponent(`${shareData.text} ${shopUrl}`)}`,
      "_blank",
      "noopener,noreferrer"
    );
  }

  async function copyText(text: string, mode: "link" | "status", promptLabel: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedMode(mode);
      window.setTimeout(() => setCopiedMode(null), 2200);
    } catch {
      window.prompt(promptLabel, text);
    }
  }

  const whatsappStatusCaption = `Nouveautés disponibles chez ${shopName} ! Découvre tous nos articles et commande directement en ligne ici : ${shopUrl}`;

  return (
    <div className="flex flex-wrap gap-2">
      <button
        type="button"
        onClick={shareShop}
        className={`inline-flex items-center justify-center gap-2 rounded-full border-[2.5px] border-ink bg-[#FFC83D] px-4 py-3 text-sm font-black text-[#0F1E3D] shadow-[3px_3px_0_#0F1E3D] transition-all hover:-translate-y-0.5 active:translate-y-0 md:rounded-xl md:px-4 md:py-2.5 ${variant === "desktop" ? "md:border-[#0F1E3D] md:bg-[#0F1E3D] md:text-white md:shadow-none md:hover:bg-[#192F5C]" : ""}`}
      >
        <Share2 size={16} /> Partager
      </button>
      <button
        type="button"
        onClick={() => copyText(shopUrl, "link", "Copie le lien de ta boutique :")}
        aria-label={copiedMode === "link" ? "Lien copié" : "Copier le lien de la boutique"}
        title={copiedMode === "link" ? "Lien copié" : "Copier le lien"}
        className={`inline-flex h-12 w-12 items-center justify-center rounded-full border-[2.5px] border-ink bg-white text-[#0F1E3D] shadow-[3px_3px_0_#0F1E3D] transition-all hover:-translate-y-0.5 active:translate-y-0 md:h-11 md:w-11 md:rounded-xl ${variant === "desktop" ? "md:border-[#CBD5E1] md:shadow-none md:hover:bg-[#F8FAFC]" : ""}`}
      >
        {copiedMode === "link" ? <Check size={17} className="text-[#0E7C66]" /> : <Copy size={17} />}
      </button>
      <button
        type="button"
        onClick={() => copyText(whatsappStatusCaption, "status", "Copie le texte pour ton statut WhatsApp :")}
        title="Copier un texte prêt pour ton statut WhatsApp ou Instagram"
        className={`inline-flex items-center justify-center gap-1.5 rounded-full border-[2.5px] border-ink bg-white px-3.5 py-2.5 text-xs font-black text-[#0F1E3D] shadow-[3px_3px_0_#0F1E3D] transition-all hover:-translate-y-0.5 active:translate-y-0 md:rounded-xl ${variant === "desktop" ? "md:border-[#CBD5E1] md:shadow-none md:hover:bg-[#F8FAFC]" : ""}`}
      >
        {copiedMode === "status" ? (
          <>
            <Check size={14} className="text-[#0E7C66]" />
            <span className="text-[#0E7C66]">Statut copié</span>
          </>
        ) : (
          <>
            <MessageSquareText size={14} />
            <span>Texte statut</span>
          </>
        )}
      </button>
    </div>
  );
}
