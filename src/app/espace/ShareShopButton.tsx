"use client";

import { useState } from "react";
import { Check, Copy, Share2 } from "lucide-react";

export default function ShareShopButton({
  shopName,
  shopUrl,
  variant = "default",
}: {
  shopName: string;
  shopUrl: string;
  variant?: "default" | "desktop";
}) {
  const [copied, setCopied] = useState(false);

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

  async function copyShopUrl() {
    try {
      await navigator.clipboard.writeText(shopUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      window.prompt("Copie le lien de ta boutique :", shopUrl);
    }
  }

  return (
    <div className="flex gap-2">
      <button
        type="button"
        onClick={shareShop}
        className={`inline-flex items-center justify-center gap-2 rounded-full border-[2.5px] border-ink bg-[#FFC83D] px-4 py-3 text-sm font-black text-[#0F1E3D] shadow-[3px_3px_0_#0F1E3D] transition-all hover:-translate-y-0.5 active:translate-y-0 md:rounded-xl md:px-4 md:py-2.5 ${variant === "desktop" ? "md:border-[#0F1E3D] md:bg-[#0F1E3D] md:text-white md:shadow-none md:hover:bg-[#192F5C]" : ""}`}
      >
        <Share2 size={16} /> Partager
      </button>
      <button
        type="button"
        onClick={copyShopUrl}
        aria-label={copied ? "Lien copié" : "Copier le lien de la boutique"}
        title={copied ? "Lien copié" : "Copier le lien"}
        className={`inline-flex h-12 w-12 items-center justify-center rounded-full border-[2.5px] border-ink bg-white text-[#0F1E3D] shadow-[3px_3px_0_#0F1E3D] transition-all hover:-translate-y-0.5 active:translate-y-0 md:h-11 md:w-11 md:rounded-xl ${variant === "desktop" ? "md:border-[#CBD5E1] md:shadow-none md:hover:bg-[#F8FAFC]" : ""}`}
      >
        {copied ? <Check size={17} className="text-[#0E7C66]" /> : <Copy size={17} />}
      </button>
    </div>
  );
}
