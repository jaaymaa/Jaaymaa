"use client";

import { useCartStore } from "@/lib/cart-store";
import ProductImageFrame, { WAX_PATTERNS } from "@/components/ProductImageFrame";
import PriceDisplay from "@/components/PriceDisplay";
import type { Product, ProductOption } from "@/types/schema";
import { formatFcfa } from "@/lib/money";
import { useCallback, useEffect, useRef, useState } from "react";
import ConfirmModal from "@/components/ConfirmModal";
import FormattedDescription from "@/components/FormattedDescription";
import { trackAnalyticsEvent } from "@/lib/analytics";
import { getImageUrl } from "@/lib/images";
import { acquireBodyScrollLock } from "@/lib/body-scroll-lock";
import { getShopThemeForeground } from "@/lib/shop-theme";
import { DEFAULT_PRODUCT_IMAGE_KEY, getInitialProductOptionSelections, getProductImageIndex, getProductStartingPrice, getProductVariantPrice, getSelectedProductImageKey, parseProductOptionsJson } from "@/lib/product-variants";
import { Video, Play, ShoppingBag, MessageCircle, Search } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import ShopBackButton from "./ShopBackButton";
import ShopVerificationBadge from "@/components/ShopVerificationBadge";
import type { Plan } from "@/lib/plans";

/* ─── VideoThumb : capture la 1ère frame via canvas avec fallback video ─── */
function VideoThumb({ src, className }: { src: string; className?: string }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [thumb, setThumb] = useState<string | null>(null);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    let done = false;

    const captureFrame = () => {
      if (done || video.readyState < 2) return;
      try {
        const canvas = document.createElement("canvas");
        canvas.width = video.videoWidth || 160;
        canvas.height = video.videoHeight || 90;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        ctx.drawImage(video, 0, 0);
        const url = canvas.toDataURL("image/jpeg", 0.75);
        if (url && url.length > 50) {
          done = true;
          setThumb(url);
        }
      } catch {
        // canvas tainted or CORS — browser native video frame remains visible
      }
    };

    const handleLoadedData = () => {
      try {
        video.currentTime = Math.min(0.5, video.duration && !isNaN(video.duration) ? video.duration * 0.1 : 0.5);
      } catch {
        captureFrame();
      }
    };

    const handleSeeked = () => captureFrame();

    video.addEventListener("loadeddata", handleLoadedData);
    video.addEventListener("seeked", handleSeeked);
    if (video.readyState >= 2) {
      captureFrame();
    }

    return () => {
      video.removeEventListener("loadeddata", handleLoadedData);
      video.removeEventListener("seeked", handleSeeked);
    };
  }, [src]);

  const videoSrcWithFragment = src.includes("#") ? src : `${src}#t=0.001`;

  if (thumb) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={thumb} alt="" className={className} />
    );
  }

  return (
    <video
      ref={videoRef}
      src={videoSrcWithFragment}
      muted
      playsInline
      preload="metadata"
      crossOrigin="anonymous"
      className={className}
      style={{ pointerEvents: "none" }}
    />
  );
}

/* ─── Product modal (fiche produit — design 04) ─── */
type ProductCard = Product & { imageUrl?: string | null; imageUrls?: string[]; _count?: { images: number } };
const MOBILE_PRODUCTS_PER_PAGE = 12;
const DESKTOP_PRODUCTS_PER_PAGE = 24;
const DESKTOP_PRODUCT_LIST_QUERY = "(min-width: 768px)";

function normalizeSearchText(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase();
}

function ProductModal({
  product,
  themeColor,
  onClose,
  onAdd,
}: {
  product: ProductCard;
  themeColor: string;
  onClose: () => void;
  onAdd: (product: Product, selectedOptions?: Record<string, string>, qty?: number) => void;
}) {
  const [qty, setQty] = useState(1);
  const [activeMediaIndex, setActiveMediaIndex] = useState(0);
  const [dragOffsetY, setDragOffsetY] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [isOpening, setIsOpening] = useState(true);
  const [isClosing, setIsClosing] = useState(false);
  const touchGestureRef = useRef<{
    startX: number;
    startY: number;
    startScrollTop: number;
    scrollContainer: HTMLElement;
    startedAt: number;
    canDismiss: boolean;
    dragging: boolean;
    cancelled: boolean;
  } | null>(null);
  const closeTimeoutRef = useRef<number | null>(null);
  const isClosingRef = useRef(false);
  const sheetRef = useRef<HTMLDivElement>(null);
  const releaseBodyScrollLockRef = useRef<(() => void) | null>(null);
  const dragOffsetYRef = useRef(0);
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);
  const themeForeground = getShopThemeForeground(themeColor);

  const productOptions: ProductOption[] = parseProductOptionsJson(product.optionsJson)
    .filter((option) => option.name && option.values.length > 0);

  const imageUrls = product.imageUrls?.length
    ? product.imageUrls
    : product.imageUrl
      ? [product.imageUrl]
      : [];
  const productImageKeys = product.images?.map((image) => image.url) ?? [];
  const [selectedOptions, setSelectedOptions] = useState<Record<string, string>>(() =>
    getInitialProductOptionSelections(
      productOptions,
      imageUrls[0] ?? product.imageUrl ?? null,
      productImageKeys[0] ?? null
    )
  );

  const videoUrl = product.videoUrl ?? (product.videoKey ? getImageUrl(product.videoKey) : null);
  const mediaItems: Array<{ type: "image"; url: string } | { type: "video"; url: string }> = [
    ...imageUrls.map((url) => ({ type: "image" as const, url })),
    ...(videoUrl ? [{ type: "video" as const, url: videoUrl }] : []),
  ];
  const videoIndex = mediaItems.findIndex((m) => m.type === "video");
  const wax = WAX_PATTERNS[Math.abs(product.name.charCodeAt(0)) % WAX_PATTERNS.length];
  const selectedPrice = getProductVariantPrice(product.price, productOptions, selectedOptions);

  const selectOption = (optionName: string, value: string) => {
    const nextOptions = { ...selectedOptions, [optionName]: value };
    setSelectedOptions(nextOptions);
    const imageKey = getSelectedProductImageKey(productOptions, nextOptions);
    if (!imageKey) return;
    const imageIndex = getProductImageIndex(imageKey, imageUrls, productImageKeys);
    if (imageIndex >= 0) setActiveMediaIndex(imageIndex);
  };

  const requestClose = useCallback(() => {
    if (isClosingRef.current) return;
    isClosingRef.current = true;
    setIsDragging(false);
    setIsClosing(true);
    releaseBodyScrollLockRef.current?.();
    closeTimeoutRef.current = window.setTimeout(() => onCloseRef.current(), 260);
  }, []);

  useEffect(() => {
    const openingFrame = window.requestAnimationFrame(() => setIsOpening(false));
    const releaseBodyScrollLock = acquireBodyScrollLock();
    releaseBodyScrollLockRef.current = releaseBodyScrollLock;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") requestClose();
    };
    const handleTouchStart = (event: TouchEvent) => {
      const touch = event.touches[0];
      const sheet = sheetRef.current;
      if (!touch || !sheet || event.touches.length !== 1) {
        touchGestureRef.current = null;
        return;
      }
      const detailsScroller = event.target instanceof HTMLElement
        ? event.target.closest<HTMLElement>("[data-product-details-scroll]")
        : null;
      const scrollContainer = detailsScroller ?? sheet;
      touchGestureRef.current = {
        startX: touch.clientX,
        startY: touch.clientY,
        startScrollTop: scrollContainer.scrollTop,
        scrollContainer,
        startedAt: performance.now(),
        canDismiss: scrollContainer.scrollTop <= 1,
        dragging: false,
        cancelled: false,
      };
    };
    const handleTouchMove = (event: TouchEvent) => {
      const gesture = touchGestureRef.current;
      const touch = event.touches[0];
      const sheet = sheetRef.current;
      if (!gesture || !touch || !sheet || gesture.cancelled || !gesture.canDismiss || gesture.scrollContainer.scrollTop > 1 || isClosingRef.current) return;

      const deltaX = touch.clientX - gesture.startX;
      const deltaY = touch.clientY - gesture.startY;
      if (Math.abs(deltaX) > Math.abs(deltaY) + 5) {
        gesture.cancelled = true;
        return;
      }
      if (deltaY <= 0) {
        if (deltaY < -6) gesture.cancelled = true;
        return;
      }
      if (deltaY < 6) return;

      event.preventDefault();
      gesture.dragging = true;
      setIsDragging(true);
      dragOffsetYRef.current = deltaY;
      setDragOffsetY(deltaY);
    };
    const finishTouchGesture = (touch?: Touch) => {
      const gesture = touchGestureRef.current;
      touchGestureRef.current = null;
      if (!gesture?.dragging) return;
      const finalDelta = touch ? touch.clientY - gesture.startY : dragOffsetYRef.current;
      const gestureDuration = performance.now() - gesture.startedAt;
      if (finalDelta >= 90 || (finalDelta >= 55 && gestureDuration < 240)) {
        requestClose();
      } else {
        setIsDragging(false);
        dragOffsetYRef.current = 0;
        setDragOffsetY(0);
      }
    };
    const handleTouchEnd = (event: TouchEvent) => {
      if (event.touches.length > 0) return;
      finishTouchGesture(event.changedTouches[0]);
    };
    const handleTouchCancel = () => {
      touchGestureRef.current = null;
      setIsDragging(false);
      dragOffsetYRef.current = 0;
      setDragOffsetY(0);
    };

    window.addEventListener("keydown", handleKeyDown);
    const sheet = sheetRef.current;
    sheet?.addEventListener("touchstart", handleTouchStart, { passive: true });
    sheet?.addEventListener("touchmove", handleTouchMove, { passive: false });
    sheet?.addEventListener("touchend", handleTouchEnd, { passive: true });
    sheet?.addEventListener("touchcancel", handleTouchCancel, { passive: true });

    return () => {
      window.cancelAnimationFrame(openingFrame);
      window.removeEventListener("keydown", handleKeyDown);
      sheet?.removeEventListener("touchstart", handleTouchStart);
      sheet?.removeEventListener("touchmove", handleTouchMove);
      sheet?.removeEventListener("touchend", handleTouchEnd);
      sheet?.removeEventListener("touchcancel", handleTouchCancel);
      if (closeTimeoutRef.current !== null) window.clearTimeout(closeTimeoutRef.current);
      if (releaseBodyScrollLockRef.current === releaseBodyScrollLock) {
        releaseBodyScrollLockRef.current = null;
      }
      releaseBodyScrollLock();
    };
  }, [requestClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center md:items-center md:p-6 md:backdrop-blur-[2px]"
      style={{
        backgroundColor: "rgba(10,21,48,0.62)",
        opacity: isClosing ? 0 : isOpening ? 0 : Math.max(0.15, 1 - dragOffsetY / 250),
        transition: isDragging ? "none" : "opacity 240ms ease-out",
      }}
      onClick={requestClose}
    >
      <div
        ref={sheetRef}
        className="relative flex h-[min(92dvh,820px)] w-full max-w-xl flex-col overflow-hidden overscroll-y-contain rounded-t-[34px] border-[2.5px] border-ink bg-[#FFFBF2] md:block md:h-[min(86dvh,820px)] md:max-h-[86dvh] md:w-[min(1120px,calc(100vw-3rem))] md:max-w-none md:rounded-[28px] md:border-[2.5px] md:border-ink md:bg-[#FFFBF2] md:shadow-[6px_6px_0_#0F1E3D]"
        style={{
          touchAction: "pan-y",
          transform: isClosing ? "translate3d(0, 100%, 0)" : `translate3d(0, ${isOpening ? "100%" : `${dragOffsetY}px`}, 0)`,
          transition: isDragging
            ? "none"
            : isOpening
              ? "transform 360ms cubic-bezier(0.22, 1, 0.36, 1)"
              : "transform 240ms cubic-bezier(0.22, 1, 0.36, 1)",
          overscrollBehaviorY: "contain",
          WebkitOverflowScrolling: "touch",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drag handle mobile */}
        <div
          className="flex flex-col items-center pt-2.5 pb-1 select-none md:hidden"
          aria-hidden="true"
        >
          <div className="w-12 h-1.5 rounded-full" style={{ backgroundColor: "#D8DCE8" }} />
        </div>

        {/* Bouton fermer desktop */}
        <button
          type="button"
          onClick={requestClose}
          aria-label="Fermer la fiche produit"
          className="hidden md:flex absolute top-4 right-4 z-20 h-9 w-9 items-center justify-center rounded-full border-2 border-ink bg-[#FFC83D] text-xl font-medium leading-none text-ink shadow-[2px_2px_0_#0F1E3D] transition-transform hover:-translate-y-0.5"
        >
          ×
        </button>

        <div className="flex min-h-0 flex-1 flex-col md:grid md:h-full md:min-h-0 md:flex-none md:grid-rows-[minmax(0,1fr)] md:grid-cols-[minmax(0,1.1fr)_minmax(340px,0.9fr)]">
          {/* Colonne gauche média */}
          <div className="shrink-0 bg-[#FFFBF2] pb-1 pt-1 md:min-h-0 md:p-4 lg:p-5 md:border-r-2 md:border-ink md:flex md:flex-col md:bg-white">
            {/* Image / Média produit */}
            <div
              className="mx-4 h-[260px] rounded-2xl border-[2px] border-ink overflow-hidden relative shadow-[3px_3px_0_#0F1E3D] md:mx-0 md:h-full md:flex-1 md:min-h-0 md:border-[2.5px] md:border-ink md:bg-white md:shadow-[4px_4px_0_#0F1E3D]"
            >
              {mediaItems[activeMediaIndex]?.type === "video" ? (
                <div className="w-full h-full bg-black flex items-center justify-center">
                  <video
                    src={mediaItems[activeMediaIndex].url.includes("#") ? mediaItems[activeMediaIndex].url : `${mediaItems[activeMediaIndex].url}#t=0.001`}
                    controls
                    playsInline
                    preload="metadata"
                    className="w-full h-full object-contain"
                  />
                </div>
              ) : (
                <ProductImageFrame
                  imageUrl={mediaItems[activeMediaIndex]?.url}
                  alt={`${product.name}, média ${activeMediaIndex + 1}`}
                  wax={wax}
                  height={260}
                  loading="eager"
                  desktopClean
                  whiteOnDesktop
                  fillContainer
                />
              )}
              {/* Badge Nouveau */}
              <span
                className="absolute top-3 left-3 text-xs font-bold px-3 py-1.5 rounded-full border-[2px] border-ink z-10 md:border md:border-ink/10"
                style={{ backgroundColor: themeColor, color: themeForeground }}
              >
                Nouveau
              </span>
              {/* Bouton direct "Voir la vidéo" si activeMedia n'est pas la vidéo */}
              {videoIndex !== -1 && activeMediaIndex !== videoIndex && (
                <button
                  type="button"
                  onClick={() => setActiveMediaIndex(videoIndex)}
                  className="absolute top-3 right-3 text-xs font-black px-3 py-1.5 rounded-full border-[2px] border-ink bg-[#0F1E3D] text-[#FFC83D] flex items-center gap-1.5 shadow-[2px_2px_0_#0F1E3D] z-10 hover:scale-105 active:scale-95 transition-transform md:border-0 md:shadow-md"
                >
                  <Video className="w-3.5 h-3.5 text-[#FFC83D]" />
                  <span>Voir la vidéo</span>
                </button>
              )}
              {mediaItems.length > 1 && (
                <>
                  <button
                    type="button"
                    aria-label="Média précédent"
                    onClick={() => setActiveMediaIndex((index) => (index - 1 + mediaItems.length) % mediaItems.length)}
                    className="absolute left-2 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full border-2 border-ink bg-white/95 flex items-center justify-center font-black text-ink shadow z-10 md:border-[#E2E8F0]"
                  >
                    ‹
                  </button>
                  <button
                    type="button"
                    aria-label="Média suivant"
                    onClick={() => setActiveMediaIndex((index) => (index + 1) % mediaItems.length)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full border-2 border-ink bg-white/95 flex items-center justify-center font-black text-ink shadow z-10 md:border-[#E2E8F0]"
                  >
                    ›
                  </button>
                  <span className="absolute bottom-3 right-3 rounded-full border border-white/60 bg-ink/85 px-2.5 py-1 text-xs font-bold text-white z-10">
                    {activeMediaIndex + 1} / {mediaItems.length}
                  </span>
                </>
              )}
            </div>
            {mediaItems.length > 1 && (
              <div className="mx-4 mt-2 flex gap-2 overflow-x-auto pb-1 md:mx-0 md:mt-3 md:shrink-0" role="group" aria-label="Médias du produit">
                {mediaItems.map((item, index) => {
                  const isSelected = activeMediaIndex === index;
                  if (item.type === "video") {
                    return (
                      <button
                        key={`video-${index}`}
                        type="button"
                        aria-label="Afficher la vidéo"
                        aria-pressed={isSelected}
                        onClick={() => setActiveMediaIndex(index)}
                        className={`h-14 w-14 shrink-0 overflow-hidden rounded-lg border-2 relative transition-all ${
                          isSelected ? "border-[#FFC83D] ring-2 ring-[#FFC83D]/40" : "border-ink/30 opacity-80"
                        }`}
                      >
                        <VideoThumb
                          src={item.url}
                          className="w-full h-full object-cover"
                        />
                        {/* Play overlay */}
                        <div className="absolute inset-0 flex items-center justify-center bg-black/30">
                          <div className="w-5 h-5 rounded-full bg-white/90 flex items-center justify-center">
                            <Play className="w-2.5 h-2.5 text-ink fill-ink ml-0.5" />
                          </div>
                        </div>
                      </button>
                    );
                  }
                  return (
                    <button
                      key={`${item.url}-${index}`}
                      type="button"
                      aria-label={`Afficher la photo ${index + 1}`}
                      aria-pressed={isSelected}
                      onClick={() => setActiveMediaIndex(index)}
                      className={`h-14 w-14 shrink-0 overflow-hidden rounded-lg border-2 ${
                        isSelected ? "border-[#C8265A]" : "border-ink/30"
                      }`}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={item.url} alt="" loading="lazy" className="h-full w-full bg-white object-contain p-0.5" />
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Contenu colonne droite */}
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden px-5 pb-4 pt-4 md:bg-[#FFFBF2] md:p-7 lg:p-8">
            <div data-product-details-scroll className="min-h-0 flex-1 overflow-y-auto overscroll-contain pr-1 md:pr-3 md:-mr-3">
            <h2 className="font-bricolage font-black text-2xl text-ink mb-1 md:pr-10 md:text-[clamp(1.5rem,2.2vw,2rem)] md:leading-tight" style={{ letterSpacing: "-0.02em" }}>
              {product.name}
            </h2>
            <PriceDisplay amount={selectedPrice} className="mb-2 text-[25px] leading-tight text-[#C8265A]" />
            {product.description && (
              <section className="mb-5 mt-5 border-t border-ink/10 pt-4" aria-label="Description du produit">
                <div className="mb-2.5 flex items-center gap-2">
                  <span aria-hidden="true" className="h-4 w-1 rounded-full bg-[#C8265A]" />
                  <h3 className="font-bricolage text-[13px] font-black tracking-[-0.01em] text-ink">À propos de cet article</h3>
                </div>
                <FormattedDescription text={product.description} className="space-y-2 text-[14px] leading-[1.8] text-[#46536F]" />
              </section>
            )}

            {/* Options & Variantes dynamiques (Taille, Couleur, Pointure...) */}
            {productOptions.length > 0 && (
              <div className="space-y-4 mb-5 pt-1">
                {productOptions.map((opt) => (
                  <div key={opt.name}>
                    <div className="flex items-center justify-between mb-2">
                      <p className="text-xs font-bold text-ink uppercase tracking-wider">
                        {opt.name}
                      </p>
                      <span className="text-xs font-bold" style={{ color: themeColor }}>
                        {selectedOptions[opt.name] || "Sélectionne"}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {opt.values.map((val) => {
                        const isSelected = selectedOptions[opt.name] === val;
                        return (
                          <button
                            key={val}
                            type="button"
                            onClick={() => selectOption(opt.name, val)}
                            className="px-3.5 py-2 rounded-xl text-xs font-bold border-[2px] transition-all active:scale-95 md:border"
                            style={{
                              backgroundColor: isSelected ? themeColor : "#FFFBF2",
                              borderColor: isSelected ? "#0F1E3D" : "#CBD5E1",
                              color: isSelected ? themeForeground : "#0F1E3D",
                              boxShadow: isSelected ? "2px 2px 0 #0F1E3D" : "none",
                              transform: isSelected ? "scale(1.02)" : "scale(1)",
                            }}
                          >
                            {val}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}
            </div>

            {/* Quantité + Ajouter */}
            <div className="flex shrink-0 items-center gap-3 md:mt-3 md:pt-4 md:border-t md:border-[#E2E8F0] md:bg-[#FFFBF2]">
              {/* Qty selector */}
              <div className="flex items-center border-[2.5px] border-ink rounded-full overflow-hidden md:rounded-xl md:border md:border-[#CBD5E1]">
                <button
                  onClick={() => setQty((q) => Math.max(1, q - 1))}
                  className="w-11 h-12 flex items-center justify-center text-xl font-bold text-ink hover:bg-[#F8FAFC]"
                >
                  −
                </button>
                <span className="w-8 text-center text-base font-black font-bricolage text-ink">{qty}</span>
                <button
                  onClick={() => setQty((q) => q + 1)}
                  className="w-11 h-12 flex items-center justify-center text-xl font-bold text-ink hover:bg-[#F8FAFC]"
                >
                  +
                </button>
              </div>

              {/* CTA */}
              <button
                onClick={() => {
                  onAdd(product, selectedOptions, qty);
                  onClose();
                }}
                className="flex-1 py-3.5 rounded-full font-bold text-sm border-[2.5px] border-ink shadow-[4px_4px_0_#0F1E3D] transition-all active:scale-95 md:rounded-xl md:border md:border-ink/10 md:shadow-sm md:hover:opacity-95"
                style={{ backgroundColor: themeColor, color: themeForeground }}
              >
                Ajouter {formatFcfa(selectedPrice * qty)}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ─── Product Grid ─── */
export default function ProductList({
  products,
  shopId,
  shopSlug,
  shopName = "",
  shopInitials = "JM",
  shopLogoUrl = null,
  shopPlan = "free",
  whatsappHref = null,
  returnToSeller = false,
  themeColor,
  lowestDeliveryFee,
}: {
  products: ProductCard[];
  shopId: string;
  shopSlug: string;
  shopName?: string;
  shopInitials?: string;
  shopLogoUrl?: string | null;
  shopPlan?: Plan;
  whatsappHref?: string | null;
  returnToSeller?: boolean;
  themeColor: string;
  lowestDeliveryFee: string;
}) {
  const router = useRouter();
  const { addItem, items, shopId: cartShopId, clearCart, removeItem, updateQuantity } = useCartStore();
  const [modalProduct, setModalProduct] = useState<ProductCard | null>(null);
  const skipNextModalScrollRef = useRef(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [page, setPage] = useState(1);
  const [productsPerPage, setProductsPerPage] = useState(MOBILE_PRODUCTS_PER_PAGE);
  const [showStickyHeader, setShowStickyHeader] = useState(false);
  const stickySentinelRef = useRef<HTMLDivElement>(null);
  const hashHandledRef = useRef(false);
  const themeForeground = getShopThemeForeground(themeColor);
  const [pendingShopSwitch, setPendingShopSwitch] = useState<{
    product: Product;
    selectedOptions?: Record<string, string>;
    qty: number;
  } | null>(null);

  const handleAdd = (
    product: Product,
    selectedOptions?: Record<string, string>,
    qty: number = 1
  ) => {
    const productOptions = parseProductOptionsJson(product.optionsJson);
    const selectedPrice = getProductVariantPrice(product.price, productOptions, selectedOptions);
    const selectedImageKey = getSelectedProductImageKey(productOptions, selectedOptions);
    const selectedImageUrl = selectedImageKey === DEFAULT_PRODUCT_IMAGE_KEY
      ? product.imageUrls?.[0] ?? product.imageUrl
      : selectedImageKey ? getImageUrl(selectedImageKey) : null;
    const cartProduct = {
      ...product,
      price: selectedPrice,
      imageUrl: selectedImageUrl ?? product.imageUrl,
    };
    if (cartShopId && cartShopId !== shopId) {
      setPendingShopSwitch({ product: cartProduct, selectedOptions, qty });
      return;
    }
    addItem(cartProduct, selectedOptions, qty);
    trackAnalyticsEvent("add_to_cart", {
      currency: "XOF",
      value: selectedPrice * qty,
      items: [{ item_id: product.id, item_name: product.name, price: selectedPrice, quantity: qty }],
    });
  };

  const handleCardAdd = (e: React.MouseEvent, product: ProductCard) => {
    e.stopPropagation();
    const hasOptions = parseProductOptionsJson(product.optionsJson).length > 0;

    if (hasOptions) {
      router.push(`/${encodeURIComponent(shopSlug)}/produit/${encodeURIComponent(product.id)}`);
    } else {
      handleAdd(product);
    }
  };

  const normalizedQuery = normalizeSearchText(searchQuery.trim());
  const filteredProducts = normalizedQuery
    ? products.filter((product) =>
        normalizeSearchText(`${product.name} ${product.description || ""}`).includes(normalizedQuery)
      )
    : products;
  const pageCount = Math.max(1, Math.ceil(filteredProducts.length / productsPerPage));
  const currentPage = Math.min(page, pageCount);
  const visibleProducts = filteredProducts.slice(
    (currentPage - 1) * productsPerPage,
    currentPage * productsPerPage
  );
  const firstVisiblePage = Math.min(Math.max(1, currentPage - 2), Math.max(1, pageCount - 4));
  const visiblePageNumbers = Array.from(
    { length: Math.min(5, pageCount) },
    (_, index) => firstVisiblePage + index
  );

  useEffect(() => {
    const desktopQuery = window.matchMedia(DESKTOP_PRODUCT_LIST_QUERY);
    const syncProductsPerPage = () => {
      const nextProductsPerPage = desktopQuery.matches
        ? DESKTOP_PRODUCTS_PER_PAGE
        : MOBILE_PRODUCTS_PER_PAGE;
      if (nextProductsPerPage === productsPerPage) return;

      const firstVisibleProductIndex = (page - 1) * productsPerPage;
      setProductsPerPage(nextProductsPerPage);
      setPage(Math.floor(firstVisibleProductIndex / nextProductsPerPage) + 1);
    };

    syncProductsPerPage();
    desktopQuery.addEventListener("change", syncProductsPerPage);
    return () => desktopQuery.removeEventListener("change", syncProductsPerPage);
  }, [page, productsPerPage]);

  useEffect(() => {
    if (hashHandledRef.current) return;
    const hashMatch = window.location.hash.match(/^#product-(.+)$/);
    const requestedProductId = new URLSearchParams(window.location.search).get("product")
      ?? (hashMatch ? hashMatch[1] : null);
    if (!requestedProductId) return;

    let productId: string;
    try {
      productId = decodeURIComponent(requestedProductId);
    } catch {
      return;
    }
    const target = products.find((product) => product.id === productId);
    if (!target) return;

    hashHandledRef.current = true;
    if (!window.matchMedia(DESKTOP_PRODUCT_LIST_QUERY).matches) {
      router.replace(`/${encodeURIComponent(shopSlug)}/produit/${encodeURIComponent(target.id)}`);
      return;
    }

    const productIndex = products.findIndex((product) => product.id === productId);
    skipNextModalScrollRef.current = true;
    const responsivePageSize = window.matchMedia(DESKTOP_PRODUCT_LIST_QUERY).matches
      ? DESKTOP_PRODUCTS_PER_PAGE
      : MOBILE_PRODUCTS_PER_PAGE;
    setPage(Math.floor(productIndex / responsivePageSize) + 1);
    setModalProduct(target);
    window.scrollTo(0, 0);
  }, [products, router, shopSlug]);

  useEffect(() => {
    const sentinel = stickySentinelRef.current;
    if (!sentinel || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        setShowStickyHeader(!entry.isIntersecting && entry.boundingClientRect.top < 0);
      },
      { threshold: 0 }
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!modalProduct) return;
    if (skipNextModalScrollRef.current) {
      skipNextModalScrollRef.current = false;
      return;
    }
    const frame = window.requestAnimationFrame(() => {
      document.getElementById(`product-${modalProduct.id}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [modalProduct, currentPage]);

  useEffect(() => {
    if (!modalProduct || (modalProduct._count && modalProduct._count.images <= 1) || (modalProduct.imageUrls?.length ?? 0) > 1) return;
    let cancelled = false;
    void fetch(`/api/shops/${encodeURIComponent(shopSlug)}/products/${encodeURIComponent(modalProduct.id)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data: unknown) => {
        const fullProduct = data as (Product & { imageUrls?: string[] }) | null;
        const imageUrls = fullProduct?.imageUrls ?? [];
        if (cancelled || imageUrls.length === 0) return;
        setModalProduct((current) => current?.id === modalProduct.id
          ? { ...current, ...(fullProduct || {}), imageUrls, imageUrl: imageUrls[0] }
          : current);
      }).catch(() => {
      // Keep the cover photo visible if the optional gallery request fails.
    });
    return () => { cancelled = true; };
  }, [modalProduct, shopSlug]);

  const closeProductModal = () => {
    setModalProduct(null);
    const url = new URL(window.location.href);
    url.searchParams.delete("product");
    if (url.hash.startsWith("#product-")) url.hash = "";
    window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
  };

  const renderProductCard = (product: ProductCard, index: number, idPrefix: string, isMobile: boolean) => {
    const wax = WAX_PATTERNS[index % WAX_PATTERNS.length];
    const qty = items
      .filter((it) => it.product.id === product.id)
      .reduce((sum, it) => sum + it.quantity, 0);

    const variantOptions = parseProductOptionsJson(product.optionsJson);
    const optionCount = variantOptions.length;
    const hasVariablePrice = variantOptions.some((option) => option.priceByValue !== undefined);
    const startingPrice = getProductStartingPrice(product.price, variantOptions);
    const productHref = `/${encodeURIComponent(shopSlug)}/produit/${encodeURIComponent(product.id)}`;

    return (
      <div
        key={`${idPrefix}-${product.id}`}
        id={`${idPrefix}-${product.id}`}
        className={`group flex flex-col justify-between overflow-hidden rounded-2xl border border-[#0F1E3D]/15 bg-[#FFFBF2] shadow-[0_2px_8px_rgba(15,30,61,0.05)] transition-all ${
          isMobile ? "" : "hover:-translate-y-0.5 hover:border-[#0F1E3D]/35 hover:shadow-[0_6px_18px_rgba(15,30,61,0.08)]"
        }`}
      >
        <Link href={productHref} className={`relative isolate block ${isMobile ? "active:scale-[0.99]" : "cursor-pointer"}`}>
          <ProductImageFrame
            imageUrl={product.imageUrl}
            alt={product.name}
            wax={wax}
            height={isMobile ? 190 : 270}
            desktopClean
            cover
            desktopContain={!isMobile}
            thinFrame
          />
          <span
            className="absolute right-2.5 top-2.5 z-20 h-2.5 w-2.5 rounded-full border border-[#0F1E3D]/40"
            style={{ backgroundColor: "#C8265A" }}
          />
        </Link>

        <div className={isMobile ? "flex items-end justify-between gap-1.5 px-2.5 pb-3 pt-2" : "flex items-end justify-between gap-2 px-3.5 pb-3.5 pt-2.5"}>
          <Link href={productHref} className="min-w-0 flex-1 cursor-pointer">
            <p className={isMobile ? "line-clamp-2 min-h-[2rem] text-xs font-semibold leading-tight text-ink" : "line-clamp-2 min-h-[2.5rem] text-sm font-bold leading-tight text-ink group-hover:underline"}>
              {product.name}
            </p>
            {hasVariablePrice && (
              <span className={`${isMobile ? "block" : "mt-1 block"} text-[10px] font-semibold text-muted`}>
                À partir de
              </span>
            )}
            <PriceDisplay
              amount={startingPrice}
              className={isMobile ? "text-[clamp(1.125rem,6vw,1.5625rem)] leading-tight text-ink" : "mt-1 text-xl font-black leading-tight text-ink"}
            />
          </Link>

          <button
            type="button"
            onClick={(e) => handleCardAdd(e, product)}
            className={`flex shrink-0 items-center justify-center rounded-full border border-[#0F1E3D]/20 shadow-sm transition-transform active:scale-90 ${
              isMobile ? "h-8 w-8" : "h-9 w-9 hover:scale-105"
            }`}
            style={{
              backgroundColor: qty > 0 ? "#0E7C66" : themeColor,
              color: qty > 0 ? "#FFFFFF" : themeForeground,
            }}
            aria-label={optionCount > 0 ? `Choisir les options pour ${product.name}` : `Ajouter ${product.name} au panier`}
          >
            {qty > 0 ? (
              <span className="text-xs font-black text-white">{qty}</span>
            ) : (
              <svg width={isMobile ? "14" : "15"} height={isMobile ? "14" : "15"} viewBox="0 0 24 24" fill="none" stroke={themeForeground} strokeWidth="2.8" strokeLinecap="round">
                <path d="M12 5v14M5 12h14" />
              </svg>
            )}
          </button>
        </div>
      </div>
    );
  };

  return (
    <>
      {/* ─── HEADER STICKY COMPACT AU SCROLL (MOBILE) ─── */}
      {showStickyHeader && (
        <div className="fixed inset-x-0 top-0 z-40 border-b border-[#0F1E3D]/12 bg-[#FFFBF2]/95 shadow-sm backdrop-blur-md md:hidden">
          <div className="mx-auto max-w-xl px-4 pb-2.5 pt-[calc(0.6rem+env(safe-area-inset-top))]">
            <div className="flex items-center justify-between gap-2.5">
              <div className="flex min-w-0 items-center gap-2.5">
                <ShopBackButton returnToSeller={returnToSeller} />
                <div className="relative h-8 w-8 shrink-0 overflow-visible rounded-full bg-[#0F1E3D]">
                  <div className="absolute inset-0 flex items-center justify-center overflow-hidden rounded-full">
                    {shopLogoUrl ? (
                      <Image
                        src={shopLogoUrl}
                        alt={shopName}
                        fill
                        sizes="32px"
                        className="bg-white object-contain p-0.5"
                        unoptimized
                      />
                    ) : (
                      <span className="font-bricolage text-[11px] font-black text-[#FFC83D]">
                        {shopInitials}
                      </span>
                    )}
                  </div>
                  <ShopVerificationBadge plan={shopPlan} size={13} />
                </div>
                <span className="truncate font-bricolage text-sm font-black text-[#0F1E3D]">
                  {shopName}
                </span>
              </div>

              {whatsappHref && (
                <a
                  href={whatsappHref}
                  target="_blank"
                  rel="noreferrer"
                  data-ga-event="generate_lead"
                  data-ga-method="whatsapp"
                  data-ga-shop={shopSlug}
                  aria-label="Contacter sur WhatsApp"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#0E7C66] text-white shadow-sm transition-transform active:scale-90"
                >
                  <MessageCircle size={17} strokeWidth={2.2} />
                </a>
              )}
            </div>

            {products.length > 0 && (
              <label className="mt-2 flex items-center gap-2 rounded-full border border-[#0F1E3D]/12 bg-[#FFFBF2] px-3.5 py-2 focus-within:border-[#0F1E3D]/35">
                <Search size={15} className="shrink-0 text-[#5B6785]" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(event) => {
                    setSearchQuery(event.target.value);
                    setPage(1);
                  }}
                  placeholder="Rechercher un produit..."
                  aria-label="Rechercher un produit dans la boutique"
                  className="min-w-0 flex-1 bg-transparent text-xs font-semibold text-[#0F1E3D] outline-none placeholder:font-medium placeholder:text-[#5B6785]"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => { setSearchQuery(""); setPage(1); }}
                    className="text-[11px] font-black text-[#C8265A]"
                  >
                    Effacer
                  </button>
                )}
              </label>
            )}
          </div>
        </div>
      )}

      <div ref={stickySentinelRef} aria-hidden="true" className="h-px w-full" />

      <section id="catalogue-top" aria-label="Catalogue de la boutique" className="mb-6">
        <div className="mb-3 flex items-baseline justify-between gap-3 md:mb-4">
          <h2 className="font-bricolage text-xl font-black leading-tight text-[#0F1E3D] md:text-2xl">
            Les produits
          </h2>
          <p className="text-xs font-semibold text-[#5B6785] md:text-sm">
            {filteredProducts.length} article{filteredProducts.length > 1 ? "s" : ""}{searchQuery.trim() ? " trouvé(s)" : ""}
          </p>
        </div>

        {products.length > 0 && (
          <label className="mb-5 flex w-full items-center gap-3 rounded-full border-[2.5px] border-[#0F1E3D] bg-[#FFFBF2] px-4 py-2.5 shadow-[3.5px_3.5px_0_#0F1E3D] focus-within:ring-2 focus-within:ring-[#FFC83D] md:mb-6 md:max-w-md md:px-5">
            <Search size={18} strokeWidth={2.4} className="shrink-0 text-[#0F1E3D]" />
            <input
              type="search"
              value={searchQuery}
              onChange={(event) => {
                setSearchQuery(event.target.value);
                setPage(1);
              }}
              placeholder="Rechercher un produit..."
              aria-label="Rechercher un produit dans la boutique"
              className="min-w-0 flex-1 bg-transparent text-sm font-bold text-[#0F1E3D] outline-none placeholder:font-medium placeholder:text-[#5B6785]"
            />
            {searchQuery && (
              <button type="button" onClick={() => { setSearchQuery(""); setPage(1); }} className="rounded-full px-2 py-0.5 text-xs font-black text-[#C8265A] hover:underline" aria-label="Effacer la recherche">
                Effacer
              </button>
            )}
          </label>
        )}

        {visibleProducts.length === 0 ? (
          <div className="rounded-2xl border-[2.5px] border-ink bg-white px-5 py-10 text-center shadow-[3px_3px_0_#0F1E3D]">
            <p className="font-bricolage text-lg font-black text-ink">Aucun produit trouvé</p>
            <p className="mt-1 text-sm text-[#3F4B69]">Essaie un autre nom ou efface ta recherche.</p>
          </div>
        ) : (
          <>
            {/* ─── DESKTOP VIEW (Grille + Panier latéral) ─── */}
            <div className="hidden md:grid md:grid-cols-1 lg:grid-cols-[minmax(0,1fr)_340px] xl:grid-cols-[minmax(0,1fr)_340px] gap-8 items-start">
              {/* Colonne gauche : Produits desktop */}
              <div className="min-w-0">
                <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-5">
                  {visibleProducts.map((product, i) => renderProductCard(product, i, "product-desktop", false))}
                </div>

                {pageCount > 1 && (
                  <nav className="mt-8 flex flex-wrap items-center justify-center gap-2" aria-label="Pages de produits desktop">
                    <button
                      type="button"
                      onClick={() => { setPage(Math.max(1, currentPage - 1)); }}
                      disabled={currentPage === 1}
                      className="h-10 rounded-full border-[2px] border-[#0F1E3D] bg-[#FFFBF2] px-4 text-sm font-bold text-[#0F1E3D] transition-transform active:scale-95 disabled:opacity-40"
                    >
                      Précédent
                    </button>
                    {visiblePageNumbers.map((pageNumber) => (
                      <button
                        key={pageNumber}
                        type="button"
                        aria-current={pageNumber === currentPage ? "page" : undefined}
                        className="h-10 min-w-10 rounded-full border-[2px] border-[#0F1E3D] px-3 text-sm font-black transition-transform active:scale-95"
                        onClick={() => { setPage(pageNumber); }}
                        style={
                          pageNumber === currentPage
                            ? { backgroundColor: themeColor, color: themeForeground, boxShadow: "2px 2px 0 #0F1E3D" }
                            : { backgroundColor: "#FFFBF2", color: "#0F1E3D" }
                        }
                      >
                        {pageNumber}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => { setPage(Math.min(pageCount, currentPage + 1)); }}
                      disabled={currentPage === pageCount}
                      className="h-10 rounded-full border-[2px] border-[#0F1E3D] bg-[#0F1E3D] px-4 text-sm font-bold text-[#FFC83D] transition-transform active:scale-95 disabled:opacity-40"
                    >
                      Suivant
                    </button>
                  </nav>
                )}
              </div>

              {/* Colonne droite : Panier Desktop */}
              <div className="w-full shrink-0 sticky top-8 lg:w-[340px]">
                <div className="rounded-[26px] border-[2.5px] border-[#0F1E3D] bg-[#FFFBF2] p-6 shadow-[5px_5px_0_#0F1E3D]">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="font-bricolage text-[24px] font-black text-[#0F1E3D]">Ton panier</h3>
                    <div className="flex items-center gap-2">
                      {cartShopId === shopId && items.length > 0 && (
                        <button
                          type="button"
                          onClick={clearCart}
                          className="rounded-full border border-[#0F1E3D]/15 bg-white px-2.5 py-1 text-[11px] font-bold text-[#C8265A] transition-colors hover:border-[#C8265A]"
                        >
                          Vider
                        </button>
                      )}
                      <span className="rounded-full border border-[#0F1E3D]/20 bg-[#FFC83D]/40 px-3 py-1 text-xs font-bold text-[#0F1E3D]">
                        {cartShopId === shopId ? `${items.reduce((sum, it) => sum + it.quantity, 0)} article${items.reduce((sum, it) => sum + it.quantity, 0) > 1 ? "s" : ""}` : "0 article"}
                      </span>
                    </div>
                  </div>

                  {cartShopId !== shopId || items.length === 0 ? (
                    <div className="py-12 text-center text-[#5B6785]">
                      <div className="w-12 h-12 rounded-full border-2 border-[#0F1E3D] bg-[#FFC83D]/30 flex items-center justify-center mx-auto mb-2 text-[#0F1E3D]">
                        <ShoppingBag size={22} />
                      </div>
                      <p className="font-bricolage font-bold text-base text-[#0F1E3D]">Panier vide</p>
                      <p className="text-xs mt-1">Ajoute un article avec le bouton +</p>
                    </div>
                  ) : (
                    <>
                      <div className="space-y-3 max-h-[300px] overflow-y-auto pr-1 mb-4">
                        {items.map((item, idx) => {
                          const thumb = item.product.imageUrl ?? item.product.images?.[0]?.url;
                          return (
                            <div key={`${item.product.id}-${idx}`} className="flex items-center gap-3">
                              <div className="relative h-12 w-12 shrink-0 rounded-xl border-[2px] border-[#0F1E3D] overflow-hidden bg-white">
                                {thumb ? (
                                  <Image src={getImageUrl(thumb)!} alt="" fill className="object-cover" unoptimized />
                                ) : (
                                  <div className="w-full h-full wax-losange" />
                                )}
                              </div>
                              <div className="min-w-0 flex-1">
                                <p className="line-clamp-2 text-sm font-bold leading-tight text-[#0F1E3D]">{item.product.name}</p>
                                {item.selectedOptions && (
                                  <p className="text-[11px] text-[#5B6785] mt-0.5 truncate">
                                    {Object.values(item.selectedOptions).join(", ")}
                                  </p>
                                )}
                                <div className="mt-1.5 flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    aria-label={`Diminuer ${item.product.name}`}
                                    onClick={() => updateQuantity(item.product.id, item.quantity - 1, item.optionsString)}
                                    className="flex h-6 w-6 items-center justify-center rounded-full border border-[#0F1E3D]/20 bg-white text-xs font-black text-[#0F1E3D] hover:border-[#0F1E3D]"
                                  >
                                    -
                                  </button>
                                  <span className="min-w-[1.25rem] text-center text-xs font-black text-[#0F1E3D]">
                                    {item.quantity}
                                  </span>
                                  <button
                                    type="button"
                                    aria-label={`Augmenter ${item.product.name}`}
                                    onClick={() => updateQuantity(item.product.id, item.quantity + 1, item.optionsString)}
                                    className="flex h-6 w-6 items-center justify-center rounded-full border border-[#0F1E3D]/20 bg-white text-xs font-black text-[#0F1E3D] hover:border-[#0F1E3D]"
                                  >
                                    +
                                  </button>
                                </div>
                              </div>
                              <div className="flex flex-col items-end gap-1 shrink-0">
                                <p className="text-sm font-black text-[#0F1E3D]">
                                  {formatFcfa(item.product.price * item.quantity)}
                                </p>
                                <button
                                  type="button"
                                  aria-label={`Supprimer ${item.product.name}`}
                                  onClick={() => removeItem(item.product.id, item.optionsString)}
                                  className="text-[11px] font-bold text-[#C8265A] hover:underline"
                                >
                                  Supprimer
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      <div className="border-t-2 border-dashed border-[#0F1E3D]/15 my-4" />

                      <div className="flex items-center justify-between text-sm mb-2">
                        <span className="font-medium text-[#5B6785]">Livraison</span>
                        <span className="font-bold text-[#0F1E3D]">{lowestDeliveryFee}</span>
                      </div>

                      <div className="flex items-baseline justify-between mb-4">
                        <span className="font-bold text-[#0F1E3D]">Total</span>
                        <span className="font-bricolage text-[28px] font-black text-[#0F1E3D]">
                          {formatFcfa(items.reduce((sum, it) => sum + it.product.price * it.quantity, 0))}
                        </span>
                      </div>

                      <div className="flex items-center gap-2 mb-5">
                        <span className="rounded-full border-[2px] border-[#0F1E3D] bg-[#FFC83D] px-3 py-0.5 text-[11px] font-bold text-[#0F1E3D]">
                          Wave
                        </span>
                        <span className="rounded-full border-[2px] border-[#0F1E3D] bg-[#FFFBF2] px-3 py-0.5 text-[11px] font-bold text-[#0F1E3D]">
                          Orange Money
                        </span>
                        <span className="rounded-full border-[2px] border-[#0F1E3D] bg-[#FFFBF2] px-3 py-0.5 text-[11px] font-bold text-[#0F1E3D]">
                          Espèces
                        </span>
                      </div>

                      <Link
                        href={`/${shopSlug}/checkout`}
                        className="flex items-center justify-center w-full py-3.5 rounded-full border-[2.5px] border-[#0F1E3D] bg-[#FFC83D] text-[#0F1E3D] font-bricolage font-black text-base shadow-[3.5px_3.5px_0_#0F1E3D] hover:-translate-y-0.5 active:translate-y-0 transition-all text-center"
                      >
                        Commander {formatFcfa(items.reduce((sum, it) => sum + it.product.price * it.quantity, 0))}
                      </Link>
                    </>
                  )}
                </div>
              </div>
            </div>

      {/* ─── MOBILE PRODUCT CARDS ─── */}
      <div className="grid grid-cols-1 gap-3 min-[390px]:grid-cols-2 md:hidden">
        {visibleProducts.map((product, i) => renderProductCard(product, i, "product", true))}
      </div>
          </>
        )}

        {pageCount > 1 && (
          <nav className="mt-7 flex flex-wrap items-center justify-center gap-2 md:hidden" aria-label="Pages de produits">
            <button
              type="button"
              onClick={() => { setPage(Math.max(1, currentPage - 1)); document.getElementById("catalogue-top")?.scrollIntoView({ behavior: "smooth" }); }}
              disabled={currentPage === 1}
              className="h-10 rounded-full border-2 border-ink bg-[#FFFBF2] px-4 text-sm font-bold text-ink transition-transform active:scale-95 disabled:opacity-40"
            >Précédent</button>
            {visiblePageNumbers.map((pageNumber) => (
              <button
                key={pageNumber}
                type="button"
                aria-current={pageNumber === currentPage ? "page" : undefined}
                className="h-10 min-w-10 rounded-full border-2 border-ink px-3 text-sm font-black transition-transform active:scale-95"
                onClick={() => { setPage(pageNumber); document.getElementById("catalogue-top")?.scrollIntoView({ behavior: "smooth" }); }}
                style={{
                  backgroundColor: pageNumber === currentPage ? themeColor : "#FFFBF2",
                  color: pageNumber === currentPage ? themeForeground : "#0F1E3D",
                  boxShadow: pageNumber === currentPage ? "2px 2px 0 #0F1E3D" : "none",
                }}
              >{pageNumber}</button>
            ))}
            <button
              type="button"
              onClick={() => { setPage(Math.min(pageCount, currentPage + 1)); document.getElementById("catalogue-top")?.scrollIntoView({ behavior: "smooth" }); }}
              disabled={currentPage === pageCount}
              className="h-10 rounded-full border-2 border-ink bg-[#0F1E3D] px-4 text-sm font-bold text-[#FFC83D] transition-transform active:scale-95 disabled:opacity-40"
            >Suivant</button>
          </nav>
        )}

        {whatsappHref && (
          <div className="mt-7 flex items-center justify-between gap-4 rounded-2xl border-[2px] border-[#0F1E3D] bg-[#0E7C66]/10 p-4 shadow-[3px_3px_0_#0F1E3D] md:mt-10 md:px-6 md:py-5">
            <div className="min-w-0">
              <p className="font-bricolage text-sm font-black text-[#0F1E3D] md:text-base">
                Une question ?
              </p>
              <p className="mt-0.5 text-xs font-medium text-[#3F4B69] md:text-sm">
                Écris directement à la boutique.
              </p>
            </div>
            <a
              href={whatsappHref}
              target="_blank"
              rel="noreferrer"
              data-ga-event="generate_lead"
              data-ga-method="whatsapp"
              data-ga-shop={shopSlug}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-full border-[2px] border-[#0F1E3D] bg-[#0E7C66] px-4 py-2 text-xs font-black text-white shadow-[2px_2px_0_#0F1E3D] transition-transform hover:-translate-y-0.5 active:translate-y-0 md:px-5 md:py-2.5 md:text-sm"
            >
              <MessageCircle size={15} strokeWidth={2.2} />
              <span>Écrire</span>
            </a>
          </div>
        )}
      </section>

      {/* Modal fiche produit */}
      {modalProduct && (
        <ProductModal
          key={modalProduct.id}
          product={modalProduct}
          themeColor={themeColor}
          onClose={closeProductModal}
          onAdd={handleAdd}
        />
      )}

      {/* Modal confirmation changement de boutique */}
      <ConfirmModal
        isOpen={pendingShopSwitch !== null}
        onClose={() => setPendingShopSwitch(null)}
        onConfirm={() => {
          if (pendingShopSwitch) {
            clearCart();
            addItem(
              pendingShopSwitch.product,
              pendingShopSwitch.selectedOptions,
              pendingShopSwitch.qty
            );
            trackAnalyticsEvent("add_to_cart", {
              currency: "XOF",
              value: pendingShopSwitch.product.price * pendingShopSwitch.qty,
              items: [{
                item_id: pendingShopSwitch.product.id,
                item_name: pendingShopSwitch.product.name,
                price: pendingShopSwitch.product.price,
                quantity: pendingShopSwitch.qty,
              }],
            });
            setPendingShopSwitch(null);
          }
        }}
        title="Changer de boutique ?"
        description="Votre panier contient des articles d'une autre boutique. En continuant, votre panier actuel sera vidé."
        confirmLabel="Vider et continuer"
        cancelLabel="Conserver mon panier"
        variant="warning"
        icon="warning"
      />
    </>
  );
}
