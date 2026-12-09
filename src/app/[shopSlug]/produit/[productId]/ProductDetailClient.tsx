"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  MapPin,
  Maximize2,
  MessageCircle,
  Minus,
  PackageCheck,
  Play,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Store,
  Truck,
  Video,
  X,
} from "lucide-react";
import type { Product } from "@/types/schema";
import type { Plan } from "@/lib/plans";
import { useCartStore } from "@/lib/cart-store";
import { formatFcfa } from "@/lib/money";
import { getImageUrl } from "@/lib/images";
import { trackAnalyticsEvent } from "@/lib/analytics";
import {
  DEFAULT_PRODUCT_IMAGE_KEY,
  getProductStartingPrice,
  getInitialProductOptionSelections,
  getProductImageIndex,
  getProductVariantPrice,
  getSelectedProductImageKey,
  parseProductOptionsJson,
} from "@/lib/product-variants";
import PriceDisplay from "@/components/PriceDisplay";
import FormattedDescription from "@/components/FormattedDescription";
import ConfirmModal from "@/components/ConfirmModal";
import ProductImageFrame, { WAX_PATTERNS } from "@/components/ProductImageFrame";
import ShopVerificationBadge from "@/components/ShopVerificationBadge";
import ProductShareButton from "./ProductShareButton";

type ProductWithMedia = Product & {
  imageUrl?: string | null;
  imageUrls?: string[];
  videoUrl?: string | null;
};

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
        canvas.height = video.videoHeight || 160;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        ctx.drawImage(video, 0, 0);
        const url = canvas.toDataURL("image/jpeg", 0.75);
        if (url && url.length > 50) {
          done = true;
          setThumb(url);
        }
      } catch {
        // Fallback sur la frame native du <video>
      }
    };

    const handleLoadedData = () => {
      try {
        video.currentTime = Math.min(
          0.5,
          video.duration && !isNaN(video.duration) ? video.duration * 0.1 : 0.5
        );
      } catch {
        captureFrame();
      }
    };

    video.addEventListener("loadeddata", handleLoadedData);
    video.addEventListener("seeked", captureFrame);
    if (video.readyState >= 2) captureFrame();

    return () => {
      video.removeEventListener("loadeddata", handleLoadedData);
      video.removeEventListener("seeked", captureFrame);
    };
  }, [src]);

  const videoSrcWithFragment = src.includes("#") ? src : `${src}#t=0.001`;

  if (thumb) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={thumb} alt="" className={className} />;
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

interface ProductDetailClientProps {
  shop: {
    id: string;
    slug: string;
    name: string;
    logoUrl: string | null;
    category: string | null;
    area: string | null;
    deliveryNote: string | null;
    plan: Plan;
    themeColor: string;
    lowestDeliveryFee: string;
    acceptsCash: boolean;
    hasWave: boolean;
    hasOrangeMoney: boolean;
    whatsappHref: string | null;
  };
  product: ProductWithMedia;
  relatedProducts: ProductWithMedia[];
}

export default function ProductDetailClient({
  shop,
  product,
  relatedProducts,
}: ProductDetailClientProps) {
  const router = useRouter();
  const { addItem, items, shopId: cartShopId, clearCart } = useCartStore();
  const [mounted, setMounted] = useState(false);

  const productOptions = useMemo(
    () => parseProductOptionsJson(product.optionsJson),
    [product.optionsJson]
  );

  const firstProductImageUrl = product.imageUrls?.find(Boolean) ?? product.imageUrl ?? null;
  const productImageKeys = product.images?.map((image) => image.url) ?? [];
  const [selectedOptions, setSelectedOptions] = useState<Record<string, string>>(() =>
    getInitialProductOptionSelections(
      productOptions,
      firstProductImageUrl,
      productImageKeys[0] ?? null
    )
  );

  const [qty, setQty] = useState(1);
  const [activeMediaIndex, setActiveMediaIndex] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [addedFeedback, setAddedFeedback] = useState(false);
  const [pendingShopSwitch, setPendingShopSwitch] = useState<{
    product: Product;
    selectedOptions?: Record<string, string>;
    qty: number;
    goToCheckout?: boolean;
  } | null>(null);

  useEffect(() => {
    setMounted(true);
    trackAnalyticsEvent("view_item", {
      currency: "XOF",
      value: product.price,
      items: [{ item_id: product.id, item_name: product.name, price: product.price }],
    });
  }, [product.id, product.name, product.price]);

  const rawImages = useMemo(() => {
    const urls =
      product.imageUrls && product.imageUrls.length > 0
        ? product.imageUrls
        : product.imageUrl
          ? [product.imageUrl]
          : [];
    return urls.filter(Boolean);
  }, [product.imageUrl, product.imageUrls]);

  const mediaItems = useMemo(() => {
    const list: Array<{ type: "image" | "video"; url: string }> = rawImages.map((url) => ({
      type: "image",
      url,
    }));
    const resolvedVideo =
      product.videoUrl ?? (product.videoKey ? getImageUrl(product.videoKey) : null);
    if (resolvedVideo) {
      list.push({ type: "video", url: resolvedVideo });
    }
    return list;
  }, [rawImages, product.videoKey, product.videoUrl]);

  useEffect(() => {
    if (!lightboxOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setLightboxOpen(false);
      if (e.key === "ArrowLeft" && mediaItems.length > 1) {
        setActiveMediaIndex((idx) => (idx - 1 + mediaItems.length) % mediaItems.length);
      }
      if (e.key === "ArrowRight" && mediaItems.length > 1) {
        setActiveMediaIndex((idx) => (idx + 1) % mediaItems.length);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [lightboxOpen, mediaItems.length]);

  const selectedPrice = getProductVariantPrice(product.price, productOptions, selectedOptions);

  const handleSelectOption = (optionName: string, value: string) => {
    const nextOptions = { ...selectedOptions, [optionName]: value };
    setSelectedOptions(nextOptions);

    const linkedKey = getSelectedProductImageKey(productOptions, nextOptions);
    if (linkedKey) {
      const imageIndex = getProductImageIndex(linkedKey, rawImages, productImageKeys);
      if (imageIndex >= 0) setActiveMediaIndex(imageIndex);
    }
  };

  const commitAddToCart = (goToCheckout = false) => {
    const selectedImageKey = getSelectedProductImageKey(productOptions, selectedOptions);
    const selectedImageUrl =
      selectedImageKey === DEFAULT_PRODUCT_IMAGE_KEY
        ? rawImages[0] ?? product.imageUrl
        : selectedImageKey
          ? getImageUrl(selectedImageKey)
          : null;

    const cartProduct: Product = {
      ...product,
      price: selectedPrice,
      imageUrl: selectedImageUrl ?? product.imageUrl ?? null,
    };

    const optsToSave = Object.keys(selectedOptions).length > 0 ? selectedOptions : undefined;

    if (cartShopId && cartShopId !== shop.id) {
      setPendingShopSwitch({
        product: cartProduct,
        selectedOptions: optsToSave,
        qty,
        goToCheckout,
      });
      return;
    }

    addItem(cartProduct, optsToSave, qty);
    trackAnalyticsEvent("add_to_cart", {
      currency: "XOF",
      value: selectedPrice * qty,
      items: [
        {
          item_id: product.id,
          item_name: product.name,
          price: selectedPrice,
          quantity: qty,
        },
      ],
    });

    if (goToCheckout) {
      router.push(`/${shop.slug}/checkout`);
      return;
    }

    setAddedFeedback(true);
    setTimeout(() => setAddedFeedback(false), 3000);
  };

  const shopCartCount =
    mounted && cartShopId === shop.id
      ? items.reduce((sum, it) => sum + it.quantity, 0)
      : 0;
  const shopCartTotal =
    mounted && cartShopId === shop.id
      ? items.reduce((sum, it) => sum + it.product.price * it.quantity, 0)
      : 0;

  const activeMedia = mediaItems[activeMediaIndex] ?? null;

  return (
    <div className="min-h-screen bg-[#FFFBF2] text-[#0F1E3D]">
      <div className="lg:min-h-screen lg:w-full lg:bg-[#FFFBF2]">
      {/* ─── HEADER BOUTIQUE BLEU ENCRE + ACCENTS JAUNE & VERT ─── */}
      <header className="sticky top-0 z-30 border-b-[3px] border-[#FFC83D] bg-[#0F1E3D] text-white lg:static lg:border-b lg:border-[#0F1E3D]/10 lg:bg-[#FFFBF2] lg:text-[#0F1E3D]">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 pb-3 pt-[calc(0.75rem+env(safe-area-inset-top))] sm:px-8 lg:max-w-none lg:px-8 lg:py-4">
          <div className="flex min-w-0 items-center gap-3">
            <Link
              href={`/${shop.slug}`}
              replace
              className="inline-flex shrink-0 items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3.5 py-1.5 text-xs font-bold text-white transition-colors hover:bg-white/20 sm:text-sm lg:border-[#0F1E3D]/15 lg:bg-white lg:text-[#0F1E3D] lg:hover:bg-[#F0EDE8]"
            >
              <ArrowLeft size={15} />
              <span>Catalogue</span>
            </Link>

            <Link
              href={`/${shop.slug}`}
              className="hidden min-w-0 items-center gap-3 sm:flex hover:opacity-90"
            >
              <div className="relative h-9 w-9 shrink-0 overflow-visible rounded-full border-2 border-[#FFC83D] bg-[#FFFBF2]">
                <div className="absolute inset-0 overflow-hidden rounded-full">
                  {shop.logoUrl ? (
                    <Image
                      src={shop.logoUrl}
                      alt={shop.name}
                      fill
                      sizes="36px"
                      className="object-cover"
                      unoptimized
                    />
                  ) : (
                    <span className="flex h-full w-full items-center justify-center bg-[#0E7C66] text-xs font-black text-white">
                      {shop.name.slice(0, 1).toUpperCase()}
                    </span>
                  )}
                </div>
                <ShopVerificationBadge plan={shop.plan} size={15} />
              </div>
              <span className="truncate font-bricolage text-base font-extrabold text-white lg:text-[#0F1E3D]">
                {shop.name}
              </span>
            </Link>
          </div>

          <div className="flex items-center gap-2.5">
            {shop.whatsappHref && (
              <a
                href={shop.whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Contacter sur WhatsApp"
                className="hidden items-center gap-1.5 rounded-full bg-[#0E7C66] px-3.5 py-2 text-xs font-bold text-white transition-opacity hover:opacity-90 sm:inline-flex lg:h-9 lg:w-9 lg:justify-center lg:bg-[#0E7C66]/10 lg:p-0 lg:text-[#0E7C66]"
              >
                <MessageCircle size={14} />
                <span className="lg:sr-only">WhatsApp</span>
              </a>
            )}

            <Link
              href={`/${shop.slug}/checkout`}
              aria-label={`Panier (${shopCartCount})${shopCartTotal > 0 ? `, ${formatFcfa(shopCartTotal)}` : ""}`}
              className="relative inline-flex shrink-0 items-center gap-2 rounded-full border-[2px] border-[#0F1E3D] bg-[#FFC83D] px-4 py-1.5 text-xs font-black text-[#0F1E3D] shadow-[2px_2px_0_#000] transition-transform hover:-translate-y-0.5 sm:text-sm lg:h-9 lg:w-9 lg:justify-center lg:gap-0 lg:border-0 lg:p-0 lg:shadow-none"
            >
              <ShoppingBag size={15} />
              <span className="lg:hidden">
                Panier ({shopCartCount})
                {shopCartTotal > 0 ? ` · ${formatFcfa(shopCartTotal)}` : ""}
              </span>
              {shopCartCount > 0 && (
                <span aria-hidden="true" className="absolute -right-1 -top-1 hidden h-4 min-w-4 items-center justify-center rounded-full border border-[#FFFBF2] bg-[#0F1E3D] px-1 text-[9px] font-black text-[#FFC83D] lg:flex">
                  {shopCartCount}
                </span>
              )}
            </Link>
          </div>
        </div>
      </header>

      {/* ─── FIL D'ARIANE DISCRET ─── */}
      <div className="border-b border-[#0F1E3D]/10 bg-white/60 lg:hidden">
        <nav
          aria-label="Fil d'Ariane"
          className="mx-auto flex max-w-6xl items-center gap-2 px-4 py-2.5 text-xs font-semibold text-[#5B6785] sm:px-8"
        >
          <Link href={`/${shop.slug}`} className="hover:text-[#0F1E3D] hover:underline">
            {shop.name}
          </Link>
          {shop.category && (
            <>
              <span>›</span>
              <span className="text-[#0E7C66] font-bold">{shop.category}</span>
            </>
          )}
          <span>›</span>
          <span className="truncate font-bold text-[#0F1E3D]">{product.name}</span>
        </nav>
      </div>

      <main className="mx-auto max-w-6xl px-4 py-7 pb-24 sm:px-8 md:py-10 lg:max-w-none lg:px-8 lg:py-8 lg:pb-14">
        {/* ─── SECTION PRINCIPALE PRODUIT (2 COLONNES) ─── */}
        <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-[minmax(0,1.04fr)_minmax(0,0.96fr)] lg:gap-10">
          {/* Colonne gauche : Galerie e-commerce avec rail vertical + zoom */}
          <div className="flex flex-col-reverse gap-3 md:flex-row md:gap-4 lg:flex-col-reverse lg:gap-3">
            {mediaItems.length > 1 && (
              <div
                className="flex gap-2.5 overflow-x-auto pb-1 md:w-[78px] md:shrink-0 md:flex-col md:overflow-x-visible md:pb-0 lg:w-full lg:flex-row lg:overflow-x-auto lg:overflow-y-hidden lg:pb-1"
                role="group"
                aria-label="Galerie du produit"
              >
                {mediaItems.map((item, idx) => {
                  const isSelected = idx === activeMediaIndex;
                  return (
                    <button
                      key={`${item.type}-${idx}`}
                      type="button"
                      onClick={() => setActiveMediaIndex(idx)}
                      aria-label={item.type === "video" ? "Afficher la vidéo" : `Photo ${idx + 1}`}
                      aria-pressed={isSelected}
                      className={`relative h-16 w-16 shrink-0 overflow-hidden rounded-xl border-2 bg-white transition-all md:h-[78px] md:w-[78px] lg:h-[70px] lg:w-[70px] ${
                        isSelected
                          ? "border-[#0F1E3D] ring-2 ring-[#FFC83D] opacity-100 shadow-sm"
                          : "border-[#0F1E3D]/15 opacity-70 hover:opacity-100 hover:border-[#0F1E3D]/40"
                      }`}
                    >
                      {item.type === "video" ? (
                        <>
                          <VideoThumb
                            src={item.url}
                            className="h-full w-full object-cover"
                          />
                          <div className="absolute inset-0 flex items-center justify-center bg-black/35">
                            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#FFC83D] text-[#0F1E3D] shadow-sm">
                              <Play size={13} className="ml-0.5 fill-[#0F1E3D]" />
                            </span>
                          </div>
                        </>
                      ) : (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={item.url}
                          alt=""
                          className="h-full w-full object-cover"
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Visuel principal */}
            <div className="group relative flex-1 overflow-hidden rounded-[24px] border border-[#0F1E3D]/15 bg-white shadow-sm lg:rounded-2xl lg:border-0 lg:shadow-none">
              <div className="relative aspect-[4/4.2] w-full max-h-[580px] bg-white lg:aspect-square lg:max-h-[540px]">
                {activeMedia ? (
                  activeMedia.type === "video" ? (
                    <video
                      key={activeMedia.url}
                      src={activeMedia.url}
                      controls
                      playsInline
                      className="h-full w-full bg-black object-contain"
                    />
                  ) : (
                    <button
                      type="button"
                      onClick={() => setLightboxOpen(true)}
                      aria-label="Agrandir l'image"
                      className="relative block h-full w-full cursor-zoom-in overflow-hidden"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={activeMedia.url}
                        alt={product.name}
                        className="h-full w-full object-contain p-3 transition-transform duration-300 group-hover:scale-[1.03] sm:p-5"
                      />
                      <span className="pointer-events-none absolute right-3.5 top-3.5 flex h-9 w-9 items-center justify-center rounded-full border border-[#0F1E3D]/15 bg-white/90 text-[#0F1E3D] opacity-0 shadow-sm transition-opacity group-hover:opacity-100">
                        <Maximize2 size={15} />
                      </span>
                    </button>
                  )
                ) : (
                  <div className="flex h-full w-full items-center justify-center wax-losange">
                    <span className="rounded-full border border-[#0F1E3D]/20 bg-[#FFFBF2] px-4 py-2 text-xs font-bold text-[#0F1E3D]">
                      Aucune photo disponible
                    </span>
                  </div>
                )}
              </div>

              {mediaItems.length > 1 && (
                <>
                  <button
                    type="button"
                    aria-label="Média précédent"
                    onClick={() =>
                      setActiveMediaIndex(
                        (idx) => (idx - 1 + mediaItems.length) % mediaItems.length
                      )
                    }
                    className="absolute left-3 top-1/2 -translate-y-1/2 flex h-10 w-10 items-center justify-center rounded-full border border-[#0F1E3D]/15 bg-white/95 text-[#0F1E3D] shadow-sm transition-transform hover:scale-105"
                  >
                    <ChevronLeft size={19} />
                  </button>
                  <button
                    type="button"
                    aria-label="Média suivant"
                    onClick={() => setActiveMediaIndex((idx) => (idx + 1) % mediaItems.length)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 flex h-10 w-10 items-center justify-center rounded-full border border-[#0F1E3D]/15 bg-white/95 text-[#0F1E3D] shadow-sm transition-transform hover:scale-105"
                  >
                    <ChevronRight size={19} />
                  </button>
                  <span className="absolute bottom-3.5 right-3.5 rounded-full bg-[#0F1E3D] px-3 py-1 text-[11px] font-bold text-[#FFC83D]">
                    {activeMediaIndex + 1} / {mediaItems.length}
                  </span>
                </>
              )}

              {product.videoUrl && (
                <span className="absolute left-3.5 top-3.5 inline-flex items-center gap-1.5 rounded-full bg-[#0F1E3D] px-3 py-1 text-[11px] font-bold text-[#FFC83D]">
                  <Video size={13} />
                  Vidéo incluse
                </span>
              )}
            </div>
          </div>

          {/* Colonne droite : Panneau d'achat structuré et compact aux couleurs Jaaymaa */}
          <div className="min-w-0 space-y-4 lg:space-y-3.5">
            {/* Badges haut */}
            <div className="flex flex-wrap items-center gap-2">
              {shop.category && (
                <span className="rounded-full bg-[#0E7C66] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                  {shop.category}
                </span>
              )}
              {product.stock > 0 ? (
                <span className="inline-flex items-center gap-1 rounded-full border border-[#0E7C66]/25 bg-[#0E7C66]/10 px-2.5 py-0.5 text-[11px] font-bold text-[#0E7C66]">
                  <PackageCheck size={13} />
                  En stock
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full border border-[#0F1E3D]/15 bg-white px-2.5 py-0.5 text-[11px] font-bold text-[#0F1E3D]">
                  Sur commande
                </span>
              )}
            </div>

            {/* Titre et partage du produit */}
            <div className="flex items-start justify-between gap-3">
              <h1 className="min-w-0 flex-1 font-bricolage text-xl font-black leading-snug tracking-tight text-[#0F1E3D] sm:text-2xl lg:text-[1.65rem]">
                {product.name}
              </h1>
              <ProductShareButton
                productName={product.name}
                price={getProductStartingPrice(product.price, productOptions)}
                shopName={shop.name}
                shopSlug={shop.slug}
                productId={product.id}
              />
            </div>

            <div className="hidden items-center justify-between gap-3 lg:flex">
              <div className="flex min-w-0 items-center gap-2.5">
                <div className="relative h-9 w-9 shrink-0 overflow-visible rounded-full border-2 border-[#FFC83D] bg-[#FFFBF2]">
                  <div className="absolute inset-0 overflow-hidden rounded-full">
                    {shop.logoUrl ? (
                      <Image
                        src={shop.logoUrl}
                        alt={shop.name}
                        fill
                        sizes="36px"
                        className="object-cover"
                        unoptimized
                      />
                    ) : (
                      <span className="flex h-full w-full items-center justify-center bg-[#0E7C66] text-xs font-black text-white">
                        {shop.name.slice(0, 1).toUpperCase()}
                      </span>
                    )}
                  </div>
                  <ShopVerificationBadge plan={shop.plan} size={14} />
                </div>
                <div className="min-w-0">
                  <p className="truncate text-xs font-black text-[#0F1E3D]">{shop.name}</p>
                  {shop.area && (
                    <p className="mt-0.5 inline-flex items-center gap-1 truncate text-[10px] text-[#5B6785]">
                      <MapPin size={11} />
                      {shop.area}
                    </p>
                  )}
                </div>
              </div>
              <Link
                href={`/${shop.slug}`}
                className="shrink-0 rounded-full border border-[#0F1E3D]/15 bg-white px-3 py-1.5 text-[11px] font-bold text-[#0F1E3D] transition-colors hover:border-[#0F1E3D]/40"
              >
                Voir la boutique
              </Link>
            </div>

            {/* Bloc Prix compact */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#0F1E3D]/12 bg-white px-4 py-3 shadow-sm lg:rounded-none lg:border-x-0 lg:border-b-0 lg:bg-transparent lg:px-0 lg:py-3 lg:shadow-none">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#5B6785]">
                  Prix unitaire
                </p>
                <PriceDisplay
                  amount={selectedPrice}
                  className="font-bricolage text-xl font-black text-[#0F1E3D] sm:text-2xl"
                />
              </div>

              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#0F1E3D]/15 bg-[#FFC83D] px-3 py-1 text-[11px] font-black text-[#0F1E3D] lg:hidden">
                <Truck size={13} />
                Livraison {shop.lowestDeliveryFee}
              </span>
            </div>

            {/* Options & Variantes */}
            {productOptions.length > 0 && (
              <div className="rounded-2xl border border-[#0F1E3D]/10 bg-white p-4 shadow-[0_2px_10px_rgba(15,30,61,0.04)] sm:p-5 lg:rounded-none lg:border-0 lg:bg-transparent lg:p-0 lg:shadow-none">
                <div className="mb-4 flex items-center justify-between gap-3 border-b border-[#0F1E3D]/8 pb-3">
                  <div>
                    <p className="text-[10px] font-black uppercase tracking-[0.14em] text-[#0E7C66]">
                      Configuration
                    </p>
                    <h2 className="mt-0.5 font-bricolage text-sm font-black text-[#0F1E3D]">
                      Personnalise ton choix
                    </h2>
                  </div>
                  <span className="shrink-0 rounded-full bg-[#FFFBF2] px-2.5 py-1 text-[10px] font-bold text-[#5B6785]">
                    {productOptions.length} option{productOptions.length > 1 ? "s" : ""}
                  </span>
                </div>

                <div className="space-y-4">
                  {productOptions.map((opt, optionIndex) => {
                    const isColorOption = /couleur|coloris|color/i.test(opt.name);
                    const isStorageOption = /stockage|capacite|capacité|memoire|mémoire|storage|memory|rom/i.test(opt.name);
                    const optionHint = isColorOption
                      ? "Choisis ta finition"
                      : isStorageOption
                        ? "Choisis ta capacité"
                        : "Choisis une option";

                    return (
                      <div
                        key={opt.name}
                        className={optionIndex > 0 ? "border-t border-[#0F1E3D]/8 pt-4" : ""}
                      >
                        <div className="mb-3 flex items-center justify-between gap-3">
                          <div className="flex min-w-0 items-center gap-2.5">
                            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#0F1E3D] font-bricolage text-[10px] font-black text-[#FFC83D]">
                              {String(optionIndex + 1).padStart(2, "0")}
                            </span>
                            <div className="min-w-0">
                              <p className="truncate text-[11px] font-black uppercase tracking-[0.1em] text-[#0F1E3D]">
                                {opt.name}
                              </p>
                              <p className="mt-0.5 text-[10px] font-medium text-[#7A8498]">
                                {optionHint}
                              </p>
                            </div>
                          </div>
                          <span className="max-w-[45%] truncate rounded-full bg-[#0E7C66]/[0.08] px-2.5 py-1 text-[10px] font-bold text-[#0E7C66]">
                            {selectedOptions[opt.name] || "À choisir"}
                          </span>
                        </div>

                        <div className="grid grid-cols-2 gap-2 lg:flex lg:flex-wrap">
                          {opt.values.map((val) => {
                            const isSelected = selectedOptions[opt.name] === val;
                            const variantPrice = opt.priceByValue?.[val];

                            return (
                              <button
                                key={val}
                                type="button"
                                aria-pressed={isSelected}
                                onClick={() => handleSelectOption(opt.name, val)}
                                className={`flex min-h-[54px] min-w-0 items-center gap-2.5 rounded-xl border px-3 py-2 text-left transition-all active:scale-[0.98] sm:min-h-[46px] sm:gap-2 sm:px-3 ${
                                  isSelected
                                    ? "border-[#0F1E3D] bg-[#FFF5D6] shadow-[2px_2px_0_#0F1E3D]"
                                    : "border-[#0F1E3D]/12 bg-[#FFFBF2] hover:border-[#0F1E3D]/45"
                                }`}
                              >
                                <span className="min-w-0 flex-1">
                                  <span className={`block text-xs font-bold leading-tight text-[#0F1E3D] ${isColorOption ? "break-words text-[11px]" : "truncate"}`}>
                                    {val}
                                  </span>
                                  {variantPrice !== undefined && variantPrice !== product.price && (
                                    <span className="mt-1 block truncate text-[10px] font-semibold leading-tight text-[#5B6785]">
                                      {formatFcfa(variantPrice)}
                                    </span>
                                  )}
                                </span>

                                {isSelected && (
                                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#0F1E3D] text-[#FFC83D]">
                                    <Check size={12} strokeWidth={3} />
                                  </span>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>

                <p className="mt-4 border-t border-[#0F1E3D]/8 pt-3 text-[10px] leading-relaxed text-[#7A8498]">
                  Le prix et la photo s’adaptent à la variante sélectionnée.
                </p>
              </div>
            )}

            {/* Actions achat desktop : commande puis ajout au panier et question */}
            <div className="hidden w-fit max-w-full space-y-3 lg:block">
              <div className="flex w-fit max-w-full flex-wrap items-center gap-3">
                <div className="inline-flex h-10 shrink-0 items-center rounded-full border-[2.5px] border-[#0F1E3D] bg-white px-1 shadow-[2px_2px_0_#0F1E3D]">
                  <button
                    type="button"
                    aria-label="Diminuer la quantité"
                    onClick={() => setQty((q) => Math.max(1, q - 1))}
                    className="flex h-8 w-8 items-center justify-center rounded-full text-[#0F1E3D] transition-colors hover:bg-[#FFFBF2]"
                  >
                    <Minus size={13} />
                  </button>
                  <span className="min-w-[1.5rem] text-center font-bricolage text-sm font-black text-[#0F1E3D]">
                    {qty}
                  </span>
                  <button
                    type="button"
                    aria-label="Augmenter la quantité"
                    onClick={() => setQty((q) => Math.min(99, q + 1))}
                    className="flex h-8 w-8 items-center justify-center rounded-full text-[#0F1E3D] transition-colors hover:bg-[#FFFBF2]"
                  >
                    <Plus size={13} />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => commitAddToCart(true)}
                  className="inline-flex h-10 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-full border-[2.5px] border-[#0F1E3D] bg-[#0E7C66] px-5 font-bricolage text-sm font-black text-white shadow-[3px_3px_0_#0F1E3D] transition-all hover:-translate-y-0.5 hover:opacity-95 active:translate-y-0"
                >
                  <ShoppingBag size={14} />
                  Commander maintenant
                </button>
              </div>

              <div className="flex w-fit max-w-full flex-wrap items-stretch gap-2.5">
                <button
                  type="button"
                  onClick={() => commitAddToCart(false)}
                  className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full border-[2.5px] border-[#0F1E3D] bg-[#FFC83D] px-4 font-bricolage text-xs font-black text-[#0F1E3D] shadow-[3px_3px_0_#0F1E3D] transition-all hover:-translate-y-0.5 hover:bg-[#FFD66F] active:translate-y-0"
                >
                  {addedFeedback ? <Check size={13} /> : <ShoppingBag size={13} />}
                  <span>
                    {addedFeedback
                      ? "Ajouté au panier !"
                      : `Ajouter au panier · ${formatFcfa(selectedPrice * qty)}`}
                  </span>
                </button>
                {shop.whatsappHref && (
                  <a
                    href={shop.whatsappHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full border-[2.5px] border-[#0F1E3D] bg-white px-4 font-bricolage text-xs font-black text-[#0F1E3D] shadow-[3px_3px_0_#0F1E3D] transition-all hover:-translate-y-0.5 hover:text-[#0E7C66] active:translate-y-0"
                  >
                    <MessageCircle size={13} className="text-[#0E7C66]" />
                    <span>Poser une question</span>
                  </a>
                )}
              </div>

              {addedFeedback && shopCartCount > 0 && (
                <Link
                  href={`/${shop.slug}/checkout`}
                  className="flex w-fit max-w-full items-center justify-between gap-4 rounded-full border-2 border-[#0F1E3D] bg-[#0E7C66]/10 px-3.5 py-2 text-xs font-bold text-[#0E7C66] shadow-[2px_2px_0_#0F1E3D] hover:bg-[#0E7C66]/15"
                >
                  <span>
                    ✓ {shopCartCount} article{shopCartCount > 1 ? "s" : ""} dans ton panier ({formatFcfa(shopCartTotal)})
                  </span>
                  <span className="underline">Finaliser la commande →</span>
                </Link>
              )}
            </div>

            {/* Zone d'achat mobile et tablette */}
            <div className="space-y-2.5 lg:hidden">
              <div className="flex items-center gap-2 rounded-2xl border border-[#0F1E3D]/10 bg-white/80 p-2">
                <div className="inline-flex h-10 shrink-0 items-center rounded-full border-[2.5px] border-[#0F1E3D] bg-white px-0.5 shadow-[2px_2px_0_#0F1E3D]">
                  <button
                    type="button"
                    aria-label="Diminuer la quantité"
                    onClick={() => setQty((q) => Math.max(1, q - 1))}
                    className="flex h-8 w-7 items-center justify-center rounded-full text-[#0F1E3D] transition-colors hover:bg-[#FFFBF2]"
                  >
                    <Minus size={13} />
                  </button>
                  <span className="min-w-[1.5rem] text-center font-bricolage text-sm font-black text-[#0F1E3D]">
                    {qty}
                  </span>
                  <button
                    type="button"
                    aria-label="Augmenter la quantité"
                    onClick={() => setQty((q) => Math.min(99, q + 1))}
                    className="flex h-8 w-7 items-center justify-center rounded-full text-[#0F1E3D] transition-colors hover:bg-[#FFFBF2]"
                  >
                    <Plus size={13} />
                  </button>
                </div>
                <span className="min-w-0 flex-1 whitespace-nowrap text-right font-bricolage text-[clamp(0.65rem,3.1vw,0.8rem)] font-black leading-tight text-[#0F1E3D]">
                  {formatFcfa(selectedPrice * qty)}
                </span>
                <button
                  type="button"
                  onClick={() => commitAddToCart(false)}
                  aria-label={addedFeedback ? "Produit ajouté au panier" : `Ajouter au panier · ${formatFcfa(selectedPrice * qty)}`}
                  className="inline-flex h-10 shrink-0 items-center justify-center gap-1 rounded-full border-[2.5px] border-[#0F1E3D] bg-[#FFC83D] px-2.5 font-bricolage text-[11px] font-black text-[#0F1E3D] shadow-[2px_2px_0_#0F1E3D] transition-all active:translate-y-0.5 active:shadow-none"
                >
                  {addedFeedback ? <Check size={14} /> : <ShoppingBag size={14} />}
                  <span>{addedFeedback ? "Ajouté" : "Ajouter"}</span>
                </button>
              </div>

              <div className={shop.whatsappHref ? "grid grid-cols-2 gap-2" : ""}>
                <button
                  type="button"
                  onClick={() => commitAddToCart(true)}
                  className="inline-flex h-12 w-full min-w-0 flex-col items-center justify-center gap-0.5 rounded-full border-[2.5px] border-[#0F1E3D] bg-[#0E7C66] px-1.5 font-bricolage text-white shadow-[2px_2px_0_#0F1E3D] transition-all active:translate-y-0.5 active:shadow-none"
                >
                  <ShoppingBag size={14} />
                  <span className="whitespace-nowrap text-[10px] font-black leading-none">Commander maintenant</span>
                </button>

                {shop.whatsappHref ? (
                  <a
                    href={shop.whatsappHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-12 min-w-0 flex-col items-center justify-center gap-0.5 rounded-full border-[2.5px] border-[#0F1E3D] bg-white px-1.5 font-bricolage text-[#0F1E3D] shadow-[2px_2px_0_#0F1E3D] transition-all active:translate-y-0.5 active:shadow-none"
                  >
                    <MessageCircle size={14} className="text-[#0E7C66]" />
                    <span className="whitespace-nowrap text-[10px] font-black leading-none">Poser une question</span>
                  </a>
                ) : null}
              </div>

              {addedFeedback && shopCartCount > 0 && (
                <Link
                  href={`/${shop.slug}/checkout`}
                  className="flex items-center justify-between gap-3 rounded-full border-[2px] border-[#0E7C66]/30 bg-[#0E7C66]/10 px-4 py-2.5 text-xs font-bold text-[#0E7C66] shadow-[2px_2px_0_#0F1E3D] hover:bg-[#0E7C66]/15"
                >
                  <span>
                    ✓ {shopCartCount} article{shopCartCount > 1 ? "s" : ""} dans ton panier ({formatFcfa(shopCartTotal)})
                  </span>
                  <span className="underline">Finaliser la commande →</span>
                </Link>
              )}

            </div>

            {/* ─── BLOC RÉASSURANCE : LIVRAISON / PAIEMENTS / VENDEUR ─── */}
            <div className="divide-y divide-[#0F1E3D]/10 rounded-xl border border-[#0F1E3D]/12 bg-white">
              <div className="flex items-start gap-3 p-3.5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#FFC83D] text-[#0F1E3D]">
                  <Truck size={15} />
                </span>
                <div className="min-w-0 text-xs">
                  <p className="font-bold text-[#0F1E3D]">Livraison {shop.lowestDeliveryFee}</p>
                  {shop.deliveryNote && (
                    <p className="mt-0.5 text-[#5B6785]">{shop.deliveryNote}</p>
                  )}
                </div>
              </div>

              <div className="flex items-start gap-3 p-3.5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#0E7C66] text-white">
                  <ShieldCheck size={15} />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#0F1E3D]">Moyens de paiement acceptés</p>
                  <div className="mt-1 flex flex-wrap gap-1.5 lg:hidden">
                    {shop.hasWave && (
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-[#1BA8F0]/15 px-2.5 py-1 text-[11px] font-black text-[#0F1E3D]">
                        <Image
                          src="/payments/wave.png"
                          alt=""
                          width={20}
                          height={20}
                          className="h-5 w-5 rounded-full object-contain"
                        />
                        Wave
                      </span>
                    )}
                    {shop.hasOrangeMoney && (
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FF7900]/15 px-2.5 py-1 text-[11px] font-black text-[#0F1E3D]">
                        <span className="flex h-5 w-5 items-center justify-center rounded-full bg-white p-0.5">
                          <Image
                            src="/payments/orange-money.svg"
                            alt=""
                            width={20}
                            height={20}
                            className="h-full w-full object-contain"
                          />
                        </span>
                        Orange Money
                      </span>
                    )}
                    {shop.acceptsCash && (
                      <span className="inline-flex items-center rounded-full bg-[#0E7C66]/15 px-2.5 py-1 text-[11px] font-black text-[#0E7C66]">
                        Espèces à la livraison
                      </span>
                    )}
                  </div>
                  <div className="mt-1 hidden flex-wrap gap-1.5 lg:flex">
                    {shop.hasWave && (
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-[#1BA8F0]/15 px-2.5 py-1 text-[11px] font-black text-[#0F1E3D]">
                        <Image
                          src="/payments/wave.png"
                          alt=""
                          width={20}
                          height={20}
                          className="h-5 w-5 rounded-full object-contain"
                        />
                        Wave
                      </span>
                    )}
                    {shop.hasOrangeMoney && (
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FF7900]/15 px-2.5 py-1 text-[11px] font-black text-[#0F1E3D]">
                        <span className="flex h-5 w-5 items-center justify-center rounded-full bg-white p-0.5">
                          <Image
                            src="/payments/orange-money.svg"
                            alt=""
                            width={20}
                            height={20}
                            className="h-full w-full object-contain"
                          />
                        </span>
                        Orange Money
                      </span>
                    )}
                    {shop.acceptsCash && (
                      <span className="inline-flex items-center rounded-full bg-[#0E7C66]/15 px-2.5 py-1 text-[11px] font-black text-[#0E7C66]">
                        Espèces à la livraison
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between gap-3 p-3.5 lg:hidden">
                <div className="flex min-w-0 items-center gap-3.5">
                  <div className="relative h-10 w-10 shrink-0 overflow-visible rounded-full border-2 border-[#0F1E3D] bg-[#FFFBF2]">
                    <div className="absolute inset-0 overflow-hidden rounded-full">
                      {shop.logoUrl ? (
                        <Image
                          src={shop.logoUrl}
                          alt={shop.name}
                          fill
                          sizes="40px"
                          className="object-cover"
                          unoptimized
                        />
                      ) : (
                        <span className="flex h-full w-full items-center justify-center bg-[#0F1E3D] text-[#FFC83D]">
                          <Store size={17} />
                        </span>
                      )}
                    </div>
                    <ShopVerificationBadge plan={shop.plan} size={16} />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-[#0F1E3D] sm:text-sm">
                      {shop.name}
                    </p>
                    {shop.area && (
                      <p className="mt-0.5 inline-flex items-center gap-1 text-xs text-[#5B6785]">
                        <MapPin size={12} />
                        {shop.area}
                      </p>
                    )}
                  </div>
                </div>
                <Link
                  href={`/${shop.slug}`}
                  className="shrink-0 rounded-full border border-[#0F1E3D]/20 bg-[#FFFBF2] px-3 py-1.5 text-xs font-bold text-[#0F1E3D] hover:border-[#0F1E3D]"
                >
                  Boutique →
                </Link>
              </div>
            </div>
          </div>
        </div>

        {/* ─── DESCRIPTION DÉTAILLÉE ─── */}
        {product.description && (
          <section
            className="mt-10 rounded-3xl border border-[#0F1E3D]/12 bg-white p-6 sm:p-8"
            aria-label="Description du produit"
          >
            <div className="mb-4 flex items-center gap-2.5">
              <span aria-hidden="true" className="h-5 w-1.5 rounded-full bg-[#0E7C66]" />
              <h2 className="font-bricolage text-xl font-black text-[#0F1E3D]">
                À propos de cet article
              </h2>
            </div>
            <FormattedDescription
              text={product.description}
              className="max-w-4xl space-y-3 text-[15px] leading-7 text-[#3F4B69]"
            />
          </section>
        )}

        {/* ─── AUTRES PRODUITS DE LA BOUTIQUE ─── */}
        {relatedProducts.length > 0 && (
          <section
            className="mt-14 border-t border-[#0F1E3D]/12 pt-10"
            aria-label="Autres produits de la boutique"
          >
            <div className="mb-6 flex items-center justify-between gap-4">
              <div>
                <p className="text-[11px] font-black uppercase tracking-[0.14em] text-[#0E7C66]">
                  Continuer la visite
                </p>
                <h2 className="mt-1 font-bricolage text-2xl font-black text-[#0F1E3D]">
                  Dans la même boutique
                </h2>
              </div>
              <Link
                href={`/${shop.slug}`}
                className="rounded-full bg-[#0F1E3D] px-4 py-2 text-xs font-black text-[#FFC83D] transition-opacity hover:opacity-90 sm:text-sm"
              >
                Voir tout le catalogue →
              </Link>
            </div>

            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 lg:gap-5">
              {relatedProducts.map((rel, i) => {
                const wax = WAX_PATTERNS[i % WAX_PATTERNS.length];
                const relOptions = parseProductOptionsJson(rel.optionsJson);
                const relStartPrice = getProductStartingPrice(rel.price, relOptions);
                const hasVariable = relOptions.some((o) => o.priceByValue !== undefined);

                return (
                  <Link
                    key={rel.id}
                    href={`/${shop.slug}/produit/${rel.id}`}
                    className="group flex flex-col justify-between overflow-hidden rounded-2xl border-2 border-[#0F1E3D] bg-white shadow-[3px_3px_0_#0F1E3D] transition-all hover:-translate-y-1 hover:shadow-[5px_5px_0_#0F1E3D]"
                  >
                    <ProductImageFrame
                      imageUrl={rel.imageUrl}
                      alt={rel.name}
                      wax={wax}
                      height={220}
                      desktopClean
                      cover
                      desktopContain
                    />
                    <div className="border-t border-[#0F1E3D]/10 bg-[#FFFBF2] p-3.5">
                      <p className="line-clamp-2 min-h-[2.5rem] text-sm font-bold leading-snug text-[#0F1E3D] group-hover:underline">
                        {rel.name}
                      </p>
                      {hasVariable && (
                        <span className="mt-1 block text-[10px] font-bold text-[#0E7C66]">
                          À partir de
                        </span>
                      )}
                      <PriceDisplay
                        amount={relStartPrice}
                        className="mt-1 text-lg font-black text-[#0F1E3D]"
                      />
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>
        )}
      </main>
      </div>

      {/* ─── LIGHTBOX ZOOM PLEIN ÉCRAN ─── */}
      {lightboxOpen && activeMedia && activeMedia.type === "image" && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F1E3D]/90 p-4 backdrop-blur-sm"
          onClick={() => setLightboxOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Aperçu agrandi"
        >
          <button
            type="button"
            onClick={() => setLightboxOpen(false)}
            aria-label="Fermer l'aperçu"
            className="absolute right-5 top-5 flex h-11 w-11 items-center justify-center rounded-full bg-[#FFC83D] text-[#0F1E3D] shadow-lg hover:scale-105"
          >
            <X size={22} />
          </button>

          <div
            className="relative flex max-h-[88vh] max-w-4xl items-center justify-center"
            onClick={(e) => e.stopPropagation()}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={activeMedia.url}
              alt={product.name}
              className="max-h-[85vh] w-auto rounded-2xl bg-white object-contain p-2 shadow-2xl"
            />
          </div>
        </div>
      )}

      <ConfirmModal
        isOpen={pendingShopSwitch !== null}
        onClose={() => setPendingShopSwitch(null)}
        onConfirm={() => {
          if (!pendingShopSwitch) return;
          const next = pendingShopSwitch;
          clearCart();
          addItem(next.product, next.selectedOptions, next.qty);
          setPendingShopSwitch(null);
          if (next.goToCheckout) {
            router.push(`/${shop.slug}/checkout`);
          } else {
            setAddedFeedback(true);
            setTimeout(() => setAddedFeedback(false), 3000);
          }
        }}
        title="Changer de boutique ?"
        description="Votre panier contient des articles d'une autre boutique. En continuant, votre panier actuel sera vidé."
        confirmLabel="Vider et continuer"
        cancelLabel="Conserver mon panier"
        variant="warning"
        icon="warning"
      />
    </div>
  );
}
