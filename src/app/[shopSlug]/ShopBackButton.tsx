"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { clearExplorerReturnPath, consumeExplorerReturnPath } from "@/lib/shop-navigation";

export default function ShopBackButton({
  returnToSeller = false,
  fallbackHref = "/market",
}: {
  returnToSeller?: boolean;
  fallbackHref?: string;
}) {
  const router = useRouter();
  const fallbackPath = returnToSeller ? "/espace" : fallbackHref;
  const canPrefetch = !/^https?:\/\//i.test(fallbackPath);

  useEffect(() => {
    if (canPrefetch) void router.prefetch(fallbackPath);
  }, [canPrefetch, fallbackPath, router]);

  const handleBack = () => {
    if (returnToSeller) {
      clearExplorerReturnPath();
      router.replace("/espace", { scroll: true });
      return;
    }

    const explorerReturnPath = consumeExplorerReturnPath();
    const destination = explorerReturnPath ?? fallbackPath;
    if (/^https?:\/\//i.test(destination)) {
      window.location.assign(destination);
    } else {
      router.replace(destination, { scroll: true });
    }
  };

  return (
    <button
      type="button"
      onClick={handleBack}
      onPointerEnter={() => { if (canPrefetch) void router.prefetch(fallbackPath); }}
      onFocus={() => { if (canPrefetch) void router.prefetch(fallbackPath); }}
      onTouchStart={() => { if (canPrefetch) void router.prefetch(fallbackPath); }}
      aria-label={returnToSeller ? "Retour à l’espace vendeur" : "Retour au Market"}
      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#0F1E3D]/12 bg-white/95 text-[#0F1E3D] shadow-sm backdrop-blur transition-all hover:bg-white active:scale-90 md:w-auto md:gap-1.5 md:px-4"
    >
      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="#0F1E3D" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M15 5l-7 7 7 7" />
      </svg>
      <span className="hidden text-xs font-bold text-[#0F1E3D] md:inline">
        {returnToSeller ? "Espace vendeur" : "Market"}
      </span>
    </button>
  );
}
