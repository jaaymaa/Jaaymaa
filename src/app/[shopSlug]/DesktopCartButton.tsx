"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Image from "next/image";
import Link from "next/link";
import { Minus, Plus, ShoppingBag, Trash2, X } from "lucide-react";
import { acquireBodyScrollLock } from "@/lib/body-scroll-lock";
import { useCartStore } from "@/lib/cart-store";
import { getImageUrl } from "@/lib/images";
import { formatFcfa } from "@/lib/money";

export default function DesktopCartButton({
  shopId,
  shopRouteBase,
  lowestDeliveryFee,
}: {
  shopId: string;
  shopRouteBase: string;
  lowestDeliveryFee: string;
}) {
  const [mounted, setMounted] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [isVisible, setIsVisible] = useState(false);
  const closeTimerRef = useRef<number | null>(null);
  const { items, shopId: cartShopId, removeItem, updateQuantity } = useCartStore();

  useEffect(() => {
    setMounted(true);
    return () => {
      if (closeTimerRef.current !== null) window.clearTimeout(closeTimerRef.current);
    };
  }, []);

  const openDrawer = useCallback(() => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    setIsOpen(true);
    window.requestAnimationFrame(() => setIsVisible(true));
  }, []);

  const closeDrawer = useCallback(() => {
    setIsVisible(false);
    if (closeTimerRef.current !== null) window.clearTimeout(closeTimerRef.current);
    closeTimerRef.current = window.setTimeout(() => {
      closeTimerRef.current = null;
      setIsOpen(false);
    }, 200);
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const releaseLock = acquireBodyScrollLock();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeDrawer();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      releaseLock();
    };
  }, [isOpen, closeDrawer]);

  const shopItems = mounted && cartShopId === shopId ? items : [];
  const itemCount = shopItems.reduce((sum, item) => sum + item.quantity, 0);
  const subtotal = shopItems.reduce((sum, item) => sum + item.product.price * item.quantity, 0);

  return (
    <>
      <button
        type="button"
        onClick={openDrawer}
        aria-label={itemCount > 0 ? `Ouvrir le panier (${itemCount} article${itemCount > 1 ? "s" : ""})` : "Ouvrir le panier"}
        className="hidden h-10 shrink-0 items-center gap-2 rounded-full border border-[#0F1E3D]/12 bg-white/95 px-4 text-sm font-bold text-[#0F1E3D] shadow-sm backdrop-blur transition-all hover:bg-white active:scale-95 md:inline-flex"
      >
        <ShoppingBag size={16} strokeWidth={2.2} aria-hidden="true" />
        <span>Panier</span>
        {itemCount > 0 && (
          <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[#FFC83D] px-1.5 text-[11px] font-black tabular-nums text-[#0F1E3D]">
            {itemCount}
          </span>
        )}
      </button>

      {mounted && isOpen && createPortal(
        <div
          className="fixed inset-0 z-50 hidden md:block"
          role="dialog"
          aria-modal="true"
          aria-label="Ton panier"
        >
          <div
            onClick={closeDrawer}
            aria-hidden="true"
            className={`fixed inset-0 bg-[#0A1530]/45 backdrop-blur-[1px] transition-opacity duration-200 ${
              isVisible ? "opacity-100" : "opacity-0"
            }`}
          />

          <aside
            className={`fixed bottom-5 right-5 top-5 z-10 flex w-[calc(100%-2.5rem)] max-w-[390px] flex-col rounded-[28px] border border-[#0F1E3D]/10 bg-white p-6 shadow-[0_24px_64px_rgba(10,21,48,0.28)] transition-transform duration-200 ease-out ${
              isVisible ? "translate-x-0" : "translate-x-8 opacity-0"
            }`}
          >
            {/* Header */}
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <h2 className="font-bricolage text-[22px] font-black tracking-tight text-[#0F1E3D]">
                  Ton panier
                </h2>
                <span className="rounded-full bg-[#FFC83D]/40 px-3 py-0.5 text-xs font-extrabold text-[#0F1E3D]">
                  {itemCount} {itemCount > 1 ? "articles" : "article"}
                </span>
              </div>

              <button
                type="button"
                onClick={closeDrawer}
                aria-label="Fermer le panier"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#F4F5F7] text-[#0F1E3D] transition-colors hover:bg-[#E7E9EE]"
              >
                <X size={16} strokeWidth={2.4} />
              </button>
            </div>

            {shopItems.length === 0 ? (
              <div className="flex flex-1 flex-col items-center justify-center py-12 text-center">
                <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-[#FFC83D]/25 text-[#0F1E3D]">
                  <ShoppingBag size={24} strokeWidth={2.1} />
                </div>
                <p className="font-bricolage text-lg font-black text-[#0F1E3D]">
                  Ton panier est vide
                </p>
                <p className="mt-1 max-w-[230px] text-xs font-medium leading-relaxed text-[#5B6785]">
                  Ajoute un article avec le bouton + pour commencer ta commande.
                </p>
              </div>
            ) : (
              <>
                <div className="my-5 flex-1 space-y-4 overflow-y-auto pr-1">
                  {shopItems.map((item, idx) => {
                    const thumb = item.product.imageUrl ?? item.product.images?.[0]?.url;
                    const thumbUrl = thumb ? getImageUrl(thumb) : null;
                    return (
                      <div
                        key={`${item.product.id}-${item.optionsString ?? ""}-${idx}`}
                        className="flex items-start gap-3"
                      >
                        <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-xl border border-[#0F1E3D]/10 bg-[#F6F7FA]">
                          {thumbUrl ? (
                            <Image
                              src={thumbUrl}
                              alt={item.product.name}
                              fill
                              sizes="56px"
                              className="object-cover"
                              unoptimized
                            />
                          ) : (
                            <div className="h-full w-full wax-losange" />
                          )}
                        </div>

                        <div className="min-w-0 flex-1">
                          <p className="line-clamp-2 text-sm font-bold leading-snug text-[#0F1E3D]">
                            {item.product.name}
                          </p>
                          {item.selectedOptions && (
                            <p className="mt-0.5 truncate text-[11px] font-medium text-[#5B6785]">
                              {Object.values(item.selectedOptions).join(", ")}
                            </p>
                          )}
                          <p className="mt-0.5 text-xs font-bold tabular-nums text-[#5B6785]">
                            {formatFcfa(item.product.price)}
                          </p>

                          <div className="mt-2 inline-flex items-center gap-1 rounded-full border border-[#0F1E3D]/15 bg-white px-1 py-0.5">
                            <button
                              type="button"
                              aria-label={`Diminuer ${item.product.name}`}
                              onClick={() =>
                                updateQuantity(item.product.id, item.quantity - 1, item.optionsString)
                              }
                              className="flex h-6 w-6 items-center justify-center rounded-full text-[#0F1E3D] transition-colors hover:bg-[#F4F5F7]"
                            >
                              <Minus size={12} strokeWidth={2.6} />
                            </button>
                            <span className="min-w-[1.5rem] text-center text-xs font-black tabular-nums text-[#0F1E3D]">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              aria-label={`Augmenter ${item.product.name}`}
                              onClick={() =>
                                updateQuantity(item.product.id, item.quantity + 1, item.optionsString)
                              }
                              className="flex h-6 w-6 items-center justify-center rounded-full text-[#0F1E3D] transition-colors hover:bg-[#F4F5F7]"
                            >
                              <Plus size={12} strokeWidth={2.6} />
                            </button>
                          </div>
                        </div>

                        <div className="flex shrink-0 flex-col items-end justify-between self-stretch">
                          <p className="text-sm font-black tabular-nums text-[#0F1E3D]">
                            {formatFcfa(item.product.price * item.quantity)}
                          </p>
                          <button
                            type="button"
                            aria-label={`Supprimer ${item.product.name}`}
                            onClick={() => removeItem(item.product.id, item.optionsString)}
                            className="rounded-lg p-1 text-[#8D98AF] transition-colors hover:bg-[#FFF5F7] hover:text-[#C8265A]"
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="border-t border-[#0F1E3D]/10 pt-4">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-medium text-[#5B6785]">Sous-total</span>
                    <span className="font-bold tabular-nums text-[#0F1E3D]">
                      {formatFcfa(subtotal)}
                    </span>
                  </div>

                  <div className="mt-2">
                    <div className="flex items-center justify-between text-sm">
                      <span className="font-medium text-[#5B6785]">Livraison</span>
                      <span className="font-bold text-[#0F1E3D]">{lowestDeliveryFee}</span>
                    </div>
                    <p className="mt-0.5 text-[11px] font-medium text-[#8D98AF]">
                      Tu choisis ta zone à l&apos;étape suivante.
                    </p>
                  </div>

                  <div className="my-3.5 border-t border-[#0F1E3D]/10" />

                  <div className="mb-5 flex items-baseline justify-between">
                    <span className="text-sm font-bold text-[#0F1E3D]">Total hors livraison</span>
                    <span className="font-bricolage text-[22px] font-black tabular-nums text-[#0F1E3D]">
                      {formatFcfa(subtotal)}
                    </span>
                  </div>

                  <Link
                    href={`${shopRouteBase}/checkout`}
                    onClick={closeDrawer}
                    className="flex w-full items-center justify-center rounded-full bg-[#FFC83D] py-3.5 font-bricolage text-[15px] font-black text-[#0F1E3D] shadow-sm transition-all hover:brightness-95 active:scale-[0.99]"
                  >
                    Commander
                  </Link>
                </div>
              </>
            )}
          </aside>
        </div>,
        document.body
      )}
    </>
  );
}
