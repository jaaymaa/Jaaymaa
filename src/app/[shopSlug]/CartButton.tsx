"use client";

import { useCartStore } from "@/lib/cart-store";
import { JaaymaLoader } from "@/components/JaaymaLoader";
import { ShoppingCart } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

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
  const { shopId: cartShopId, getCartCount } = useCartStore();

  useEffect(() => {
    setMounted(true);
  }, []);
  if (!mounted) return null;

  const count = getCartCount();
  if (count === 0 || cartShopId !== shopId) return null;

  return (
    <div className="fixed bottom-5 right-4 z-40 pb-[env(safe-area-inset-bottom)] md:hidden">
      <Link
        href={`${shopRouteBase}/checkout`}
        prefetch={true}
        onClick={() => setIsNavigating(true)}
        aria-label={`Voir le panier (${count} article${count > 1 ? "s" : ""})`}
        className="relative flex h-14 w-14 items-center justify-center rounded-full border-[2.5px] border-[#0F1E3D] bg-[#FFC83D] text-[#0F1E3D] shadow-[3px_3px_0_#0F1E3D] transition-transform active:scale-95"
      >
        {isNavigating ? (
          <JaaymaLoader
            variant="mini-ink"
            size={24}
            label="Ouverture du panier"
          />
        ) : (
          <ShoppingCart size={22} strokeWidth={2.4} />
        )}

        <span className="absolute -right-1 -top-1 flex h-6 min-w-6 items-center justify-center rounded-full border-[2px] border-[#0F1E3D] bg-[#0E7C66] px-1 text-[11px] font-black leading-none text-white">
          {count}
        </span>
      </Link>
    </div>
  );
}
