"use client";

import { useState } from "react";
import { Check, Copy, Share2 } from "lucide-react";
import { formatFcfa } from "@/lib/money";

interface ProductShareButtonProps {
  productName: string;
  price: number;
  shopName: string;
  shopSlug: string;
  productId: string;
}

async function copyText(text: string) {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return;
  }

  const input = document.createElement("textarea");
  input.value = text;
  input.setAttribute("readonly", "");
  input.style.position = "fixed";
  input.style.opacity = "0";
  document.body.appendChild(input);
  input.select();
  const copied = document.execCommand("copy");
  input.remove();
  if (!copied) throw new Error("Impossible de copier le lien.");
}

export default function ProductShareButton({
  productName,
  price,
  shopName,
  shopSlug,
  productId,
}: ProductShareButtonProps) {
  const [copied, setCopied] = useState(false);

  function getProductUrl() {
    const path = `/${encodeURIComponent(shopSlug)}/produit/${encodeURIComponent(productId)}`;
    return new URL(path, window.location.origin).toString();
  }

  async function copyLink() {
    try {
      await copyText(getProductUrl());
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      window.prompt("Copie le lien du produit :", getProductUrl());
    }
  }

  async function shareProduct() {
    const url = getProductUrl();
    const text = `Découvre ${productName} chez ${shopName} sur Jaaymaa · ${formatFcfa(price)}.`;

    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title: productName, text, url });
      } catch (error) {
        if (error instanceof Error && error.name === "AbortError") return;
        try {
          await copyText(url);
          setCopied(true);
          window.setTimeout(() => setCopied(false), 2200);
        } catch {
          window.prompt("Copie le lien du produit :", url);
        }
      }
      return;
    }

    const message = `${text}\n${url}`;
    window.open(
      `https://wa.me/?text=${encodeURIComponent(message)}`,
      "_blank",
      "noopener,noreferrer"
    );
  }

  return (
    <div className="flex shrink-0 items-center gap-1.5">
      <button
        type="button"
        onClick={shareProduct}
        aria-label={`Partager ${productName}`}
        title="Partager ce produit"
        className="group inline-flex h-10 items-center gap-2 rounded-full border border-[#0F1E3D]/15 bg-white p-1.5 pr-3 text-xs font-black text-[#0F1E3D] shadow-sm transition-all hover:-translate-y-0.5 hover:border-[#0F1E3D]/30 hover:shadow-md active:translate-y-0"
      >
        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#FFC83D] text-[#0F1E3D] transition-colors group-hover:bg-[#FFD66F]">
          <Share2 size={15} strokeWidth={2.2} />
        </span>
        <span className="hidden sm:inline">Partager</span>
      </button>
      <button
        type="button"
        onClick={copyLink}
        aria-label={copied ? "Lien du produit copié" : "Copier le lien du produit"}
        title={copied ? "Lien copié" : "Copier le lien"}
        className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#0F1E3D]/15 bg-white text-[#0F1E3D] shadow-sm transition-all hover:-translate-y-0.5 hover:border-[#0F1E3D]/30 hover:bg-[#FFFBF2] hover:shadow-md active:translate-y-0"
      >
        {copied ? <Check size={16} className="text-[#0E7C66]" /> : <Copy size={15} />}
      </button>
      <span className="sr-only" role="status" aria-live="polite">
        {copied ? "Lien du produit copié dans le presse-papiers." : ""}
      </span>
    </div>
  );
}
