"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { clearExplorerReturnPath, consumeExplorerReturnPath } from "@/lib/shop-navigation";

export default function ShopBackButton({ returnToSeller = false }: { returnToSeller?: boolean }) {
  const router = useRouter();
  const fallbackPath = returnToSeller ? "/espace" : "/";

  useEffect(() => {
    void router.prefetch(fallbackPath);
  }, [fallbackPath, router]);

  const handleBack = () => {
    if (returnToSeller) {
      clearExplorerReturnPath();
      router.replace("/espace", { scroll: true });
      return;
    }

    const explorerReturnPath = consumeExplorerReturnPath();
    router.replace(explorerReturnPath ?? fallbackPath, { scroll: true });
  };

  return (
    <button
      type="button"
      onClick={handleBack}
      onPointerEnter={() => { void router.prefetch(fallbackPath); }}
      onFocus={() => { void router.prefetch(fallbackPath); }}
      onTouchStart={() => { void router.prefetch(fallbackPath); }}
      aria-label={returnToSeller ? "Retour à l’espace vendeur" : "Retour à l’accueil"}
      className="flex h-10 w-10 items-center justify-center rounded-full border-[2px] border-ink bg-white shadow-[2px_2px_0_#0F1E3D] transition-all active:scale-90 md:h-11 md:w-11 md:border-[2.5px] md:border-[#0F1E3D] md:bg-[#FFFBF2] md:shadow-[3px_3px_0_#0F1E3D] md:hover:-translate-y-0.5"
    >
      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="#0F1E3D" strokeWidth="2.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M15 5l-7 7 7 7" />
      </svg>
    </button>
  );
}
