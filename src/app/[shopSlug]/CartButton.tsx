"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, ShoppingBag } from "lucide-react";
import { JaaymaLoader } from "@/components/JaaymaLoader";
import { useCartStore } from "@/lib/cart-store";
import { formatFcfa } from "@/lib/money";

export default function CartButton({
  shopId,
  shopRouteBase,
}: {
  shopId: string;
  shopRouteBase: string;
  themeColor?: string;
}) {
  const [mounted, setMounted] = useState(false);
  const [isNavigating, setIsNavigating] = useState(false);
  const { shopId: cartShopId, getCartCount, getCartTotal } = useCartStore();

  useEffect(() => {
    setMounted(true);
  }, []);
  if (!mounted) return null;

  const count = getCartCount();
  if (count === 0 || cartShopId !== shopId) return null;

  const total = getCartTotal();
  const formattedTotal = formatFcfa(total);

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-3.5 z-40 flex justify-center px-4 pb-[env(safe-area-inset-bottom)] md:hidden">
      <Link
        href={`${shopRouteBase}/checkout`}
        prefetch={true}
        onClick={() => setIsNavigating(true)}
        aria-label={`Voir le panier (${count} article${count > 1 ? "s" : ""}, ${formattedTotal})`}
        className="pointer-events-auto flex min-h-12 w-full max-w-[360px] items-center justify-between gap-3 rounded-full border-2 border-[#0F1E3D] bg-[#0F1E3D] px-2 py-1.5 text-white shadow-[0_12px_28px_rgba(15,30,61,0.28)] transition-transform active:scale-[0.98]"
      >
        <span className="flex min-w-0 items-center gap-2.5">
          <span className="inline-flex h-8 min-w-8 shrink-0 items-center justify-center gap-1 rounded-full bg-[#FFC83D] px-2.5 text-xs font-black tabular-nums text-[#0F1E3D]">
            {isNavigating ? (
              <JaaymaLoader
                variant="mini-ink"
                size={18}
                label="Ouverture du panier"
              />
            ) : (
              <>
                <ShoppingBag size={14} strokeWidth={2.4} aria-hidden="true" />
                <span>{count}</span>
              </>
            )}
          </span>
          <span className="truncate font-bricolage text-sm font-extrabold tracking-tight text-white">
            {isNavigating ? "Ouverture…" : "Voir le panier"}
          </span>
        </span>

        <span className="flex shrink-0 items-center gap-2 pr-1">
          <span className="whitespace-nowrap font-bricolage text-sm font-black tabular-nums text-[#FFC83D]">
            {formattedTotal}
          </span>
          <span
            aria-hidden="true"
            className="flex h-7 w-7 items-center justify-center rounded-full bg-white/10 text-white"
          >
            <ArrowRight size={14} strokeWidth={2.5} />
          </span>
        </span>
      </Link>
    </div>
  );
}
