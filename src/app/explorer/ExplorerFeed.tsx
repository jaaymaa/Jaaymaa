"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { ArrowLeft, ArrowRight, Home, Compass, Store, MapPin } from "lucide-react";
import { JaaymaLoader } from "@/components/JaaymaLoader";
import { getImageUrl } from "@/lib/images";
import ProductImageFrame, { WAX_PATTERNS } from "@/components/ProductImageFrame";
import PriceDisplay from "@/components/PriceDisplay";
import FormattedDescription from "@/components/FormattedDescription";
import ShopVerificationBadge from "@/components/ShopVerificationBadge";
import type { Product, Shop } from "@/types/schema";
import { getEffectivePlan } from "@/lib/plans";
import { formatFcfa } from "@/lib/money";
import { acquireBodyScrollLock } from "@/lib/body-scroll-lock";
import { createExplorerSeed } from "@/lib/explorer-seed";

export interface ExploreItem {
  product: Product;
  shop: Shop;
  imageUrl: string | null;
}

const CATEGORIES = ["Tous", "Mode", "Beauté", "Alimentation", "Maison", "High-Tech", "Artisanat"];


function ExploreProductSheet({
  item,
  onClose,
  onOpenShop,
}: {
  item: ExploreItem;
  onClose: () => void;
  onOpenShop: () => void;
}) {
  const { product, shop, imageUrl } = item;
  const effectivePlan = getEffectivePlan(shop.plan, shop.planExpiresAt);
  const productImages = product.imageUrls?.length ? product.imageUrls : imageUrl ? [imageUrl] : [];
  const dragStartYRef = useRef<number | null>(null);
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [isNavigating, setIsNavigating] = useState(false);
  const activeImageUrl = productImages[activeImageIndex] ?? imageUrl;

  const handleDragStart = (event: React.PointerEvent<HTMLDivElement>) => {
    dragStartYRef.current = event.clientY;
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const handleDragEnd = (event: React.PointerEvent<HTMLDivElement>) => {
    if (dragStartYRef.current !== null && event.clientY - dragStartYRef.current > 72) onClose();
    dragStartYRef.current = null;
  };

  useEffect(() => {
    const releaseBodyScrollLock = acquireBodyScrollLock();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      releaseBodyScrollLock();
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end justify-center bg-[#0F1E3D]/65 backdrop-blur-[3px] sm:items-center sm:p-5"
      onClick={onClose}
      role="presentation"
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="explore-product-title"
        className="relative max-h-[92dvh] w-full max-w-xl overflow-y-auto rounded-t-[30px] border-[2.5px] border-ink bg-[#FFFBF2] pb-[calc(1rem+env(safe-area-inset-bottom))] shadow-[0_-12px_48px_rgba(15,30,61,0.25)] animate-slide-up sm:rounded-[30px] md:grid md:h-[min(88dvh,820px)] md:max-h-[calc(100dvh-40px)] md:max-w-6xl md:grid-rows-[auto_minmax(0,1fr)] md:overflow-hidden md:border-[2.5px] md:border-[#0F1E3D] md:bg-[#FFFBF2] md:pb-0 md:shadow-[10px_10px_0_#0F1E3D]"
        onClick={(event) => event.stopPropagation()}
      >
        <div
          className="flex justify-center pt-3 sm:hidden"
          onPointerDown={handleDragStart}
          onPointerUp={handleDragEnd}
          onPointerCancel={() => { dragStartYRef.current = null; }}
          style={{ touchAction: "none" }}
          aria-hidden="true"
        >
          <div className="h-1.5 w-12 rounded-full bg-[#D8DCE8]" />
        </div>
        <div className="sticky top-0 z-10 flex items-center justify-between border-b-[2px] border-ink/15 bg-[#FFFBF2]/95 px-5 py-3 backdrop-blur md:bg-[#FFFBF2]/95">
          <span className="text-xs font-black uppercase tracking-[0.16em] text-[#3F4B69]">Fiche produit</span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer la fiche produit"
            className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-ink bg-white text-2xl font-medium leading-none text-ink active:scale-90 md:border-[2px] md:border-[#0F1E3D] md:shadow-[2px_2px_0_#0F1E3D] md:hover:bg-[#F5F3ED]"
          >×</button>
        </div>
        <div className="p-4 sm:p-5 md:grid md:min-h-0 md:grid-cols-[minmax(0,1.08fr)_minmax(330px,0.92fr)] md:gap-8 md:px-8 md:py-6 lg:gap-10 lg:px-10">
          <div className="flex flex-col gap-3 md:min-h-0">
            <div className="relative h-[300px] overflow-hidden rounded-[22px] border-2 border-ink bg-white shadow-[3px_3px_0_#0F1E3D] md:min-h-0 md:flex-1 md:rounded-[26px] md:border-0 md:bg-[#F4F0E7] md:p-2 md:shadow-inner">
              <ProductImageFrame imageUrl={activeImageUrl} alt={product.name} wax={WAX_PATTERNS[0]} height={480} loading="eager" desktopClean fillContainer />
              {productImages.length > 1 && (
                <span className="absolute bottom-4 right-4 rounded-full border border-[#0F1E3D]/10 bg-white/95 px-3 py-1.5 text-xs font-black text-[#0F1E3D] shadow-sm">
                  {activeImageIndex + 1} / {productImages.length}
                </span>
              )}
            </div>
            {productImages.length > 1 && (
              <div className="hidden gap-2.5 overflow-x-auto md:flex" aria-label="Photos du produit">
                {productImages.map((src, index) => (
                  <button
                    key={`${product.id}-image-${index}`}
                    type="button"
                    onClick={() => setActiveImageIndex(index)}
                    aria-label={`Afficher la photo ${index + 1}`}
                    aria-pressed={activeImageIndex === index}
                    className={`h-[66px] w-[66px] shrink-0 overflow-hidden rounded-xl border-2 bg-white p-1 transition-colors ${activeImageIndex === index ? "border-[#0E7C66]" : "border-[#E2E8F0] hover:border-[#0E7C66]/50"}`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={src} alt="" loading="lazy" className="h-full w-full rounded-lg object-contain" />
                  </button>
                ))}
              </div>
            )}
          </div>
          <div className="md:flex md:min-h-0 md:flex-col">
            <div className="px-1 pb-2 pt-5 md:flex md:min-h-0 md:flex-1 md:flex-col md:overflow-y-auto md:overscroll-contain md:pr-2 md:pt-1">
              <div className="mb-2 flex items-start justify-between gap-3">
                <h2 id="explore-product-title" className="font-bricolage text-2xl font-black leading-tight text-ink">{product.name}</h2>
                {shop.category && <span className="shrink-0 rounded-full border border-ink/20 bg-[#FFC83D]/50 px-3 py-1 text-[10px] font-black text-ink">{shop.category}</span>}
              </div>
              <PriceDisplay amount={product.price} className="text-[30px] leading-tight text-[#C8265A] md:text-[34px]" />
              {product.description && (
                <section className="mt-5 border-t border-ink/10 pt-4" aria-label="Description du produit">
                  <div className="mb-2.5 flex items-center gap-2">
                    <span aria-hidden="true" className="h-4 w-1 rounded-full bg-[#C8265A]" />
                    <h3 className="font-bricolage text-[13px] font-black tracking-[-0.01em] text-ink">À propos de cet article</h3>
                  </div>
                  <FormattedDescription text={product.description} className="space-y-2 text-[14px] leading-[1.8] text-[#46536F]" />
                </section>
              )}
              <div className="mt-5 flex items-center gap-3 rounded-2xl border border-ink/15 bg-white p-3 md:mt-auto md:bg-[#F8FAFC]">
                <div className="relative flex h-11 w-11 shrink-0 items-center justify-center overflow-visible rounded-full border border-ink/20 bg-[#FFC83D]/35 font-bricolage font-black text-ink">
                  <div className="absolute inset-0 flex items-center justify-center overflow-hidden rounded-full">
                    {shop.logoKey ? <Image src={getImageUrl(shop.logoKey)!} alt="" width={44} height={44} className="h-full w-full bg-white object-contain" unoptimized /> : shop.name.slice(0, 1).toUpperCase()}
                  </div>
                  <ShopVerificationBadge plan={effectivePlan} size={20} />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-[10px] font-bold uppercase tracking-wide text-[#6A748B]">Vendu par</p>
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="truncate font-bricolage font-black text-ink">{shop.name}</p>
                  </div>
                  {(shop.area || shop.quartier) && <p className="truncate text-xs text-[#3F4B69]">{shop.area || shop.quartier}</p>}
                </div>
              </div>
            </div>
            <div className="hidden shrink-0 pt-4 md:block">
              <button
                type="button"
                disabled={isNavigating}
                onClick={() => {
                  setIsNavigating(true);
                  onOpenShop();
                }}
                className="flex min-h-[54px] w-full items-center justify-center gap-2 rounded-full border-[2.5px] border-[#0F1E3D] bg-[#FFC83D] px-5 text-base font-black text-[#0F1E3D] shadow-[3px_3px_0_#0F1E3D] transition-all hover:-translate-y-0.5 hover:bg-[#FFD24D] active:translate-y-0 active:shadow-none disabled:cursor-wait disabled:opacity-80"
              >
                {isNavigating ? (
                  <>
                    <JaaymaLoader variant="mini-ink" size={32} />
                    <span>Ouverture de la boutique...</span>
                  </>
                ) : (
                  <>
                    <span>Ouvrir dans la boutique</span>
                    <span aria-hidden="true">→</span>
                  </>
                )}
              </button>
            </div>
          </div>
          <div className="mt-4 md:hidden">
            <button
              type="button"
              disabled={isNavigating}
              onClick={() => {
                setIsNavigating(true);
                onOpenShop();
              }}
              className="flex min-h-14 w-full items-center justify-center gap-2 rounded-full border-[2.5px] border-ink px-5 text-sm font-black text-[#FFC83D] shadow-[3px_3px_0_#0F1E3D] transition-all active:scale-[0.98] disabled:opacity-80"
              style={{ backgroundColor: "#0F1E3D" }}
            >
              {isNavigating ? (
                <>
                  <JaaymaLoader size={36} />
                  <span>Ouverture de la boutique...</span>
                </>
              ) : (
                <>
                  <span>Ouvrir dans la boutique</span>
                  <span aria-hidden="true">→</span>
                </>
              )}
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}

export default function ExplorerFeed({
  initialProducts,
  initialCategory,
  initialQuery,
  initialPage,
  initialHasNextPage,
  initialShops,
  initialView,
  initialSeed,
  isSellerLoggedIn,
}: {
  initialProducts: ExploreItem[];
  initialCategory: string;
  initialQuery: string;
  initialPage: number;
  initialHasNextPage: boolean;
  initialShops: Shop[];
  initialView: "products" | "shops";
  initialSeed: number;
  isSellerLoggedIn: boolean;
}) {
  const router = useRouter();
  const [selectedCat, setSelectedCat] = useState(initialCategory || "Tous");
  const [query, setQuery] = useState(initialQuery || "");
  const [view, setView] = useState<"products" | "shops">(initialView);
  const [products, setProducts] = useState<ExploreItem[]>(initialProducts);
  const [shops, setShops] = useState<Shop[]>(initialShops);
  const [page, setPage] = useState(initialPage);
  const [seed, setSeed] = useState(initialSeed);
  const [hasNextPage, setHasNextPage] = useState(initialHasNextPage);
  const visiblePageNumbers = Array.from(new Set([
    1,
    ...(page > 1 ? [page - 1] : []),
    page,
    ...(hasNextPage ? [page + 1] : []),
  ])).sort((a, b) => a - b);
  const paginationItems: Array<number | "ellipsis"> = [];
  visiblePageNumbers.forEach((pageNumber, index) => {
    if (index > 0 && pageNumber - visiblePageNumbers[index - 1] > 1) paginationItems.push("ellipsis");
    paginationItems.push(pageNumber);
  });
  const [isLoading, setIsLoading] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<ExploreItem | null>(null);
  const closeSelectedProduct = useCallback(() => setSelectedProduct(null), []);
  const spotlightShop = view === "shops" ? shops[0] : products[0]?.shop ?? shops[0];
  const spotlightProduct = view === "products" ? products[0] : undefined;
  const accountHref = isSellerLoggedIn ? "/espace" : "/connexion";

  const cacheRef = useRef<Map<string, { products: ExploreItem[]; shops: Shop[]; hasNextPage: boolean }>>(new Map());
  const abortControllerRef = useRef<AbortController | null>(null);
  const searchDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    // Précharger la page d'accueil et la connexion pour une navigation instantanée
    router.prefetch("/");
    router.prefetch("/connexion");
  }, [router]);

  useEffect(() => () => {
    abortControllerRef.current?.abort();
    if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current);
  }, []);

  useEffect(() => {
    const clearShopReturnMarker = () => sessionStorage.removeItem("jaayma:explorer-return");
    window.addEventListener("popstate", clearShopReturnMarker);
    return () => window.removeEventListener("popstate", clearShopReturnMarker);
  }, []);

  useEffect(() => {
    const key = `${initialView}__${initialCategory || "Tous"}__${initialQuery}__${initialPage}__${initialSeed}`;
    cacheRef.current.set(key, { products: initialProducts, shops: initialShops, hasNextPage: initialHasNextPage });
    setProducts(initialProducts);
    setShops(initialShops);
  }, [initialCategory, initialHasNextPage, initialPage, initialProducts, initialQuery, initialSeed, initialShops, initialView]);

  const loadResults = async (next: { view: "products" | "shops"; category: string; query: string; page: number; seed?: number }) => {
    const normalizedQuery = next.query.trim();
    const nextSeed = next.seed ?? createExplorerSeed();
    const cacheKey = `${next.view}__${next.category}__${normalizedQuery}__${next.page}__${nextSeed}`;
    setView(next.view);
    setSelectedCat(next.category);
    setQuery(next.query);
    setPage(next.page);
    setSeed(nextSeed);
    setLoadError(false);

    const urlParams = new URLSearchParams();
    if (normalizedQuery) urlParams.set("q", normalizedQuery);
    if (next.category !== "Tous") urlParams.set("cat", next.category);
    if (next.page > 1) urlParams.set("page", String(next.page));
    if (next.view === "shops") urlParams.set("view", "shops");
    urlParams.set("seed", String(nextSeed));
    const serializedParams = urlParams.toString();
    window.history.replaceState(null, "", `/explorer${serializedParams ? `?${serializedParams}` : ""}`);

    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    const cached = cacheRef.current.get(cacheKey);
    if (cached) {
      setProducts(cached.products);
      setShops(cached.shops);
      setHasNextPage(cached.hasNextPage);
      setIsLoading(false);
      return;
    }

    const controller = new AbortController();
    abortControllerRef.current = controller;
    setIsLoading(true);
    try {
      const fetchParams = new URLSearchParams();
      if (normalizedQuery) fetchParams.set("q", normalizedQuery);
      if (next.category !== "Tous") fetchParams.set("cat", next.category);
      fetchParams.set("page", String(next.page));
      fetchParams.set("seed", String(nextSeed));
      const endpoint = next.view === "shops" ? "/api/explore/shops" : "/api/explore";
      const res = await fetch(`${endpoint}?${fetchParams.toString()}`, { signal: controller.signal });
      if (!res.ok) throw new Error("La recherche n'a pas pu aboutir.");
      const data = (await res.json()) as { items?: any[]; hasNextPage?: boolean };
      const nextProducts: ExploreItem[] = next.view === "products" ? data.items || [] : [];
      const nextShops: Shop[] = next.view === "shops" ? data.items || [] : [];
      const nextHasPage = Boolean(data.hasNextPage);
      cacheRef.current.set(cacheKey, { products: nextProducts, shops: nextShops, hasNextPage: nextHasPage });
      setProducts(nextProducts);
      setShops(nextShops);
      setHasNextPage(nextHasPage);
    } catch (error) {
      if (error instanceof Error && error.name !== "AbortError") setLoadError(true);
    } finally {
      if (abortControllerRef.current === controller) setIsLoading(false);
    }
  };

  const handleCategoryClick = (category: string) => {
    if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current);
    if (view === "products" && !query.trim()) {
      if (category !== "Tous") {
        setProducts(products.filter(({ shop }) => shop.category?.toLocaleLowerCase() === category.toLocaleLowerCase()));
      }
    }
    loadResults({ view, category, query, page: 1 });
  };
  const handleViewChange = (nextView: "products" | "shops") => {
    if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current);
    loadResults({ view: nextView, category: selectedCat, query, page: 1 });
  };
  const handlePageChange = (targetPage: number) =>
    loadResults({ view, category: selectedCat, query, page: targetPage, seed });

  const openProduct = (item: ExploreItem) => {
    setSelectedProduct(item);
    void router.prefetch(`/${item.shop.slug}?product=${encodeURIComponent(item.product.id)}`);
  };

  return (
    <div className="min-h-screen bg-[#FFC83D] pb-32 sm:pb-36 md:pb-16">
      {/* ─── DESKTOP HEADER (Identique au design jaayma-desktop.svg - 02 Explorer) ─── */}
      <header className="hidden w-full bg-[#FFC83D] md:block">
        <nav className="mx-auto flex max-w-[1200px] items-center justify-between px-10 py-4">
          <Link href="/" className="flex items-center gap-3">
            <svg width={34} height={34} viewBox="0 0 120 120" fill="none">
              <path d="M38 4H82A34 34 0 0 1 116 38V82A34 34 0 0 1 82 116H10A6 6 0 0 1 4 110V38A34 34 0 0 1 38 4Z" fill="#0F1E3D" />
              <path d="M64 46V76C64 90 57 97 44 97" stroke="#FFC83D" strokeWidth="12" strokeLinecap="round" fill="none" />
              <circle cx="64" cy="28" r="7.5" fill="#C8265A" />
            </svg>
            <svg width={136} height={28} viewBox="0 0 440 88" fill="none">
              <g stroke="#0F1E3D" strokeWidth="10" fill="none" strokeLinecap="round" strokeLinejoin="round">
                <path d="M22 20V64C22 78 16 84 8 84" />
                <circle cx="66" cy="40" r="20" />
                <path d="M86 20V60" />
                <circle cx="130" cy="40" r="20" />
                <path d="M150 20V60" />
                <path d="M174 20V40A18 18 0 0 0 210 40M210 20V64C210 78 204 84 196 84" />
                <path d="M234 20V60M234 33A13 13 0 0 1 260 33V60M260 33A13 13 0 0 1 286 33V60" />
                <circle cx="330" cy="40" r="20" />
                <path d="M350 20V60" />
                <circle cx="390" cy="40" r="20" />
                <path d="M410 20V60" />
              </g>
              <circle cx="22" cy="4" r="6.5" fill="#C8265A" />
            </svg>
          </Link>

          <div className="flex items-center gap-8 text-sm font-semibold text-[#46536F]">
            <Link href="/explorer" className="font-bold text-[#0E7C66]">Explorer</Link>
            <Link href="/#comment-ca-marche" className="transition-colors hover:text-[#0F1E3D]">Comment ça marche</Link>
            <Link href="/#tarifs" className="transition-colors hover:text-[#0F1E3D]">Tarifs</Link>
          </div>

          <div className="flex items-center gap-4">
            <Link
              href={accountHref}
              className="rounded-full border-[2.5px] border-[#0F1E3D] bg-[#FFFBF2] px-6 py-2 text-sm font-black text-[#0F1E3D] shadow-[3px_3px_0_#0F1E3D] hover:-translate-y-0.5 active:translate-y-0 transition-all"
            >
              {isSellerLoggedIn ? "Mon Espace" : "Connexion"}
            </Link>
          </div>
        </nav>
      </header>

      {/* ─── DESKTOP HERO (Identique à jaayma-desktop.svg - 02 Explorer) ─── */}
      <section className="hidden bg-[#FFC83D] md:block">
        <div className="mx-auto grid max-w-[1200px] grid-cols-1 items-center gap-10 px-10 py-11 lg:grid-cols-[1fr_0.82fr] lg:gap-16">
          <div>
            <p className="text-xs font-black uppercase tracking-[0.16em] text-[#0E7C66]">Le marché Jaaymaa</p>
            <h1 className="mt-3 font-bricolage text-[46px] font-black leading-[1.03] tracking-[-0.025em] text-[#0F1E3D] xl:text-[56px]">
              Trouve tes<br />prochains coups de cœur.
            </h1>
            <p className="mt-4 max-w-xl text-base font-semibold leading-7 text-[#0F1E3D]/80">
              Des produits de boutiques sénégalaises, réunis au même endroit.
            </p>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current);
                loadResults({ view, category: selectedCat, query, page: 1 });
              }}
              className="mt-6 flex w-full max-w-[620px] items-center gap-3 rounded-full border-[2.5px] border-[#0F1E3D] bg-[#FFFBF2] p-1.5 pl-5 shadow-[4px_4px_0_#0F1E3D]"
            >
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#0F1E3D" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="shrink-0">
                <circle cx="11" cy="11" r="6.5" />
                <path d="M16 16l5 5" />
              </svg>
              <input
                type="text"
                value={query}
                onChange={(e) => {
                  const val = e.target.value;
                  setQuery(val);
                  if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current);
                  searchDebounceRef.current = setTimeout(() => {
                    loadResults({ view, category: selectedCat, query: val, page: 1 });
                  }, 400);
                }}
                placeholder="Robes, bijoux, baskets, boutiques..."
                className="w-full bg-transparent py-2.5 text-sm sm:text-base font-semibold text-[#0F1E3D] outline-none placeholder:text-[#5B6785]"
              />
              <button
                type="submit"
                disabled={isLoading}
                className="inline-flex shrink-0 items-center gap-2 rounded-full border-[2px] border-[#0F1E3D] bg-[#0F1E3D] px-6 py-3 text-sm font-black text-[#FFC83D] shadow-[2px_2px_0_#0F1E3D] hover:bg-[#16264D] active:translate-y-0.5 transition-all disabled:opacity-70"
              >
                {isLoading && <JaaymaLoader variant="mini-ink" size={18} />}
                Chercher
              </button>
            </form>

            <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
              {CATEGORIES.map((category) => {
                const active = selectedCat.toLowerCase() === category.toLowerCase();
                return (
                  <button
                    key={category}
                    type="button"
                    onClick={() => handleCategoryClick(category)}
                    className={`rounded-full border-[2px] border-[#0F1E3D] px-4 py-2 text-xs font-black transition-all ${
                      active
                        ? "bg-[#0F1E3D] text-[#FFC83D] shadow-[2.5px_2.5px_0_#0F1E3D]"
                        : "bg-[#FFFBF2] text-[#0F1E3D] shadow-[2px_2px_0_#0F1E3D] hover:-translate-y-0.5 active:translate-y-0"
                    }`}
                  >
                    {category}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex justify-end">
            <div className="w-full max-w-[430px] rounded-[28px] border-[2.5px] border-[#0F1E3D] bg-[#FFFBF2] p-5 shadow-[5px_5px_0_#0F1E3D]">
              <div className="mb-3.5 flex items-center justify-between gap-4 px-1">
                <span className="inline-block rounded-full border border-[#0F1E3D] bg-[#C8265A] px-3.5 py-1 text-xs font-black text-white shadow-[1.5px_1.5px_0_#0F1E3D]">
                  {spotlightProduct ? "À découvrir" : "Boutique du jour"}
                </span>
                {spotlightProduct?.shop.category && (
                  <span className="rounded-full border border-[#0F1E3D]/30 bg-white px-3 py-1 text-xs font-bold text-[#0F1E3D]">
                    {spotlightProduct.shop.category}
                  </span>
                )}
              </div>
              {spotlightProduct ? (
                <button type="button" onClick={() => openProduct(spotlightProduct)} className="block w-full text-left group">
                  <div className="h-[230px] overflow-hidden rounded-2xl border-[2px] border-[#0F1E3D] bg-white">
                    <ProductImageFrame imageUrl={spotlightProduct.imageUrl} alt={spotlightProduct.product.name} wax={WAX_PATTERNS[0]} height={230} loading="eager" fillContainer desktopClean cover desktopContain />
                  </div>
                  <div className="flex items-start justify-between gap-4 px-1 pb-1 pt-4">
                    <div className="min-w-0">
                      <p className="line-clamp-2 font-bricolage text-lg font-black leading-snug text-[#0F1E3D] group-hover:text-[#C8265A] transition-colors">
                        {spotlightProduct.product.name}
                      </p>
                      <p className="mt-1 truncate text-sm font-semibold text-[#5B6785]">
                        {spotlightProduct.shop.name}{spotlightProduct.shop.area ? ` · ${spotlightProduct.shop.area}` : ""}
                      </p>
                    </div>
                    <PriceDisplay amount={spotlightProduct.product.price} className="shrink-0 text-lg font-black text-[#0F1E3D]" />
                  </div>
                </button>
              ) : spotlightShop ? (
                <Link href={`/${spotlightShop.slug}`} className="flex min-h-[270px] items-center gap-5 rounded-2xl border-[2px] border-[#0F1E3D] bg-white p-6 shadow-[3px_3px_0_#0F1E3D]">
                  <div className="relative flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-2xl border-2 border-[#0F1E3D] bg-[#FFC83D] font-bricolage text-xl font-black text-[#0F1E3D]">
                    {spotlightShop.logoKey ? (
                      <Image src={getImageUrl(spotlightShop.logoKey)!} alt={`Logo ${spotlightShop.name}`} width={80} height={80} className="h-full w-full object-contain" unoptimized />
                    ) : spotlightShop.name.slice(0, 2).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <p className="font-bricolage text-xl font-black text-[#0F1E3D]">{spotlightShop.name}</p>
                    <p className="mt-2 line-clamp-2 text-sm font-medium leading-6 text-[#5B6785]">
                      {[spotlightShop.headline, spotlightShop.area || spotlightShop.quartier].filter(Boolean).join(" · ")}
                    </p>
                  </div>
                </Link>
              ) : (
                <div className="flex min-h-[270px] items-center justify-center rounded-2xl border-2 border-[#0F1E3D] bg-white px-8 text-center text-sm font-semibold text-[#5B6785]">
                  Les produits disponibles apparaîtront ici.
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* ─── MOBILE HEADER (inchangé pour le mode mobile) ─── */}
      <div className="md:hidden">
        <div className="mx-auto flex max-w-2xl items-center justify-between px-5 pt-5">
          <Link
            href="/"
            prefetch={true}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border-[2px] border-ink bg-white font-black text-xs text-ink shadow-[2.5px_2.5px_0_#0F1E3D] active:scale-95 transition-all"
            aria-label="Retour à l'accueil Jaaymaa"
          >
            <ArrowLeft size={16} strokeWidth={2.5} />
            <span>Accueil</span>
          </Link>

          <Link href="/" prefetch={true} className="flex items-center gap-2 active:scale-95 transition-transform" aria-label="Accueil Jaaymaa">
            <svg width="28" height="28" viewBox="0 0 120 120" fill="none">
              <path d="M38 4H82A34 34 0 0 1 116 38V82A34 34 0 0 1 82 116H10A6 6 0 0 1 4 110V38A34 34 0 0 1 38 4Z" fill="#0F1E3D" />
              <path d="M64 46V76C64 90 57 97 44 97" stroke="#FFC83D" strokeWidth="12" strokeLinecap="round" fill="none" />
              <circle cx="64" cy="28" r="7.5" fill="#C8265A" />
            </svg>
            <span className="font-bricolage font-black text-ink text-lg tracking-tight">Jaaymaa</span>
          </Link>

          <Link
            href={accountHref}
            prefetch={true}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border-[2px] border-ink bg-[#0F1E3D] text-[#FFC83D] text-xs font-black shadow-[2.5px_2.5px_0_#0F1E3D] active:scale-95 transition-all"
          >
            <Store size={14} />
            <span>{isSellerLoggedIn ? "Mon espace" : "Vendre"}</span>
          </Link>
        </div>

        <div className="mx-auto max-w-2xl px-5 pt-4">
          <div className="mb-3">
            <h1 className="font-bricolage font-black text-2xl tracking-tight text-ink sm:text-3xl">
              Explorer
            </h1>
            <p className="text-xs font-semibold text-[#0F1E3D]/70 mt-0.5">
              Trouve tes produits et boutiques préférés au Sénégal
            </p>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current);
              loadResults({ view, category: selectedCat, query, page: 1 });
            }}
            className="mb-3.5"
          >
            <div className="flex items-center gap-2.5 px-4 py-2.5 rounded-full border-[2px] border-ink bg-white shadow-[3px_3px_0_#0F1E3D]">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#0F1E3D" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="11" cy="11" r="6.5" />
                <path d="M16 16l5 5" />
              </svg>
              <input
                type="text"
                name="q"
                value={query}
                onChange={(e) => {
                  const nextQuery = e.target.value;
                  setQuery(nextQuery);
                  if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current);
                  searchDebounceRef.current = setTimeout(() => {
                    loadResults({ view, category: selectedCat, query: nextQuery, page: 1 });
                  }, 400);
                }}
                placeholder={view === "shops" ? "Boutique" : "Produit"}
                className="min-w-0 flex-1 bg-transparent text-sm font-semibold outline-none placeholder:text-[#3F4B69]/50"
                style={{ color: "#0F1E3D" }}
              />
              <button
                type="submit"
                disabled={isLoading}
                className="shrink-0 rounded-full border-2 border-ink bg-[#FFC83D] text-[#0F1E3D] shadow-[1.5px_1.5px_0_#0F1E3D] px-3.5 py-1.5 text-xs font-black active:scale-95 transition-transform"
              >
                {isLoading ? <JaaymaLoader variant="mini-ink" size={20} /> : "OK"}
              </button>
            </div>
          </form>

          {/* Tab mobile */}
          <div className="mb-3.5 grid grid-cols-2 gap-1.5 rounded-full border-[2px] border-ink bg-[#0F1E3D] p-1">
            {(["products", "shops"] as const).map((item) => {
              const active = view === item;
              return (
                <button
                  key={item}
                  type="button"
                  onClick={() => handleViewChange(item)}
                  className={`rounded-full py-1.5 text-xs font-black transition-all ${
                    active ? "bg-[#FFC83D] text-[#0F1E3D]" : "bg-transparent text-white/80"
                  }`}
                >
                  {item === "products" ? "Produits" : "Boutiques"}
                </button>
              );
            })}
          </div>

          {/* Catégories scrollables */}
          <div className="mb-4 flex flex-wrap justify-center gap-2 pb-2">
            {CATEGORIES.map((cat) => {
              const isSelected = selectedCat === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => handleCategoryClick(cat)}
                  className={`shrink-0 text-xs font-bold px-3.5 py-1.5 rounded-full border-[2px] border-ink ${
                    isSelected ? "bg-[#0F1E3D] text-[#FFC83D]" : "bg-white/80 text-ink"
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* ─── MAIN FEED (Desktop & Mobile) ─── */}
      <main className="mx-auto max-w-2xl px-5 md:max-w-[1200px] md:px-10 md:pt-8">
        {/* Desktop Feed Header with View Switcher */}
        <div className="mb-6 hidden items-center justify-between gap-4 md:flex">
          <div>
            <h2 className="font-bricolage text-[26px] font-black tracking-tight text-[#0F1E3D]">
              {view === "shops"
                ? query ? `Boutiques pour « ${query} »` : "Toutes les boutiques"
                : selectedCat !== "Tous" ? selectedCat : query ? `Résultats pour « ${query} »` : "Près de toi"}
            </h2>
          </div>
          <div className="flex items-center gap-3">
            <div className="inline-flex items-center rounded-full border-[2.5px] border-[#0F1E3D] bg-[#0F1E3D] p-1 shadow-[3px_3px_0_#0F1E3D]">
              <button
                type="button"
                onClick={() => handleViewChange("products")}
                className={`rounded-full px-5 py-2 text-xs font-black transition-all ${
                  view === "products"
                    ? "bg-[#FFC83D] text-[#0F1E3D] shadow-[1.5px_1.5px_0_#0F1E3D]"
                    : "text-white/80 hover:text-white"
                }`}
              >
                Produits
              </button>
              <button
                type="button"
                onClick={() => handleViewChange("shops")}
                className={`rounded-full px-5 py-2 text-xs font-black transition-all ${
                  view === "shops"
                    ? "bg-[#FFC83D] text-[#0F1E3D] shadow-[1.5px_1.5px_0_#0F1E3D]"
                    : "text-white/80 hover:text-white"
                }`}
              >
                Boutiques
              </button>
            </div>
          </div>
        </div>

        {/* Mobile Feed Header */}
        <div className="mb-6 flex items-center justify-between md:hidden">
          {(view === "shops" || selectedCat !== "Tous" || query) && (
            <h2 className="font-bricolage font-black text-2xl tracking-tight text-[#0F1E3D]">
              {view === "shops"
                ? query ? `Boutiques pour « ${query} »` : "Boutiques"
                : selectedCat !== "Tous" ? selectedCat : `Résultats pour « ${query} »`}
            </h2>
          )}
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => handleViewChange(view === "shops" ? "products" : "shops")}
              className="text-sm font-bold text-[#0F1E3D] hover:underline"
            >
              {view === "shops" ? "Voir les produits →" : "Voir toutes les boutiques →"}
            </button>
          </div>
        </div>

        {loadError && (
          <div className="mb-4 rounded-2xl border-[2.5px] border-[#0F1E3D] bg-white px-5 py-4 text-sm font-bold text-[#0F1E3D] shadow-[3.5px_3.5px_0_#0F1E3D]">
            La recherche n’a pas pu aboutir. Vérifie ta connexion et réessaie.
          </div>
        )}

        {isLoading && (view === "products" ? products.length === 0 : shops.length === 0) && (
          <div className="rounded-2xl border-[2.5px] border-[#0F1E3D] bg-white px-5 py-12 text-center shadow-[4px_4px_0_#0F1E3D]">
            <JaaymaLoader size={48} className="mx-auto mb-3" />
            <p className="font-bricolage font-bold text-[#0F1E3D]">Chargement en cours…</p>
          </div>
        )}

        {/* Produits ou boutiques */}
        {view === "products" && products.length === 0 && !isLoading && !loadError ? (
          <div className="bg-[#FFFBF2] rounded-[24px] border-[2.5px] border-[#0F1E3D] p-10 text-center shadow-[4px_4px_0_#0F1E3D]">
            <h3 className="font-bricolage font-black text-[#0F1E3D] text-xl mb-1">Aucun produit trouvé</h3>
            <p className="text-sm mb-5 text-[#5B6785]">
              {selectedCat !== "Tous"
                ? `Aucun produit disponible dans la catégorie ${selectedCat}.`
                : "Essayez un autre mot-clé ou réinitialisez les filtres."}
            </p>
            <button
              type="button"
              onClick={() => handleCategoryClick("Tous")}
              className="text-sm font-bold px-6 py-2.5 rounded-full border-[2.5px] border-[#0F1E3D] bg-[#FFC83D] text-[#0F1E3D] shadow-[3px_3px_0_#0F1E3D] active:scale-95 transition-transform"
            >
              Voir tout
            </button>
          </div>
        ) : view === "products" ? (
          <div className={`grid grid-cols-2 gap-3 transition-opacity duration-150 sm:grid-cols-2 md:grid-cols-2 md:gap-5 lg:grid-cols-3 xl:grid-cols-4 ${isLoading ? "opacity-60" : "opacity-100"}`}>
            {products.map(({ product, shop, imageUrl }, i) => (
              <div
                key={product.id}
                onClick={() => openProduct({ product, shop, imageUrl })}
                className="group relative hidden cursor-pointer flex-col justify-between overflow-hidden rounded-2xl border-[2.5px] border-[#0F1E3D] bg-[#FFFBF2] text-left shadow-[4px_4px_0_#0F1E3D] hover:shadow-[6px_6px_0_#0F1E3D] hover:-translate-y-1 transition-all md:flex"
              >
                {/* Top Image Frame with Wax pattern fallback */}
                <div className="p-2.5 pb-0">
                  <div className="relative overflow-hidden rounded-xl border border-[#0F1E3D]/15 bg-white">
                    {shop.category && (
                      <span className="absolute left-2.5 top-2.5 z-10 rounded-full border border-[#0F1E3D] bg-[#FFC83D] px-2.5 py-0.5 text-[10px] font-black text-[#0F1E3D] shadow-[1.5px_1.5px_0_#0F1E3D]">
                        {shop.category}
                      </span>
                    )}
                    <div className="transition-transform duration-300 group-hover:scale-[1.03]">
                      <ProductImageFrame
                        imageUrl={imageUrl}
                        alt={product.name}
                        wax={WAX_PATTERNS[i % WAX_PATTERNS.length]}
                        height={200}
                        loading={i < 3 ? "eager" : "lazy"}
                        fetchPriority={i === 0 ? "high" : "auto"}
                        desktopClean
                        cover
                        desktopContain
                      />
                    </div>
                  </div>
                </div>

                {/* Card Content */}
                <div className="flex flex-1 flex-col justify-between p-4 pt-3">
                  <div>
                    <h3 className="line-clamp-2 min-h-[44px] font-bricolage text-base font-black leading-snug text-[#0F1E3D] transition-colors group-hover:text-[#C8265A]">
                      {product.name}
                    </h3>
                    <PriceDisplay amount={product.price} className="mt-1.5 text-[22px] font-black leading-tight text-[#0F1E3D]" />
                  </div>

                  {/* Seller & CTA bar */}
                  <div className="mt-3.5 flex items-center justify-between gap-3 border-t border-[#0F1E3D]/15 pt-3">
                    <div className="flex min-w-0 items-center gap-2">
                      <div
                        className="relative flex h-8 w-8 shrink-0 items-center justify-center overflow-visible rounded-full border-[1.5px] border-[#0F1E3D] font-bold text-[11px] text-[#0F1E3D]"
                        style={{ backgroundColor: i % 3 === 0 ? "#FFC83D" : i % 3 === 1 ? "#F8C9D8" : "#CFEFE6" }}
                      >
                        <div className="absolute inset-0 flex items-center justify-center overflow-hidden rounded-full">
                          {shop.logoKey ? (
                            <Image src={getImageUrl(shop.logoKey)!} alt="" width={32} height={32} className="h-full w-full bg-white object-contain" unoptimized />
                          ) : (
                            shop.name.slice(0, 1).toUpperCase()
                          )}
                        </div>
                        <ShopVerificationBadge plan={getEffectivePlan(shop.plan, shop.planExpiresAt)} size={15} />
                      </div>
                      <div className="min-w-0">
                        <p className="text-[10px] font-bold uppercase tracking-wide text-[#5B6785]">Vendu par</p>
                        <p className="mt-0.5 truncate text-xs font-bold leading-tight text-[#0F1E3D]">{shop.name}</p>
                      </div>
                    </div>

                    <span className="inline-flex shrink-0 items-center gap-1 text-xs font-black text-[#0F1E3D] transition-colors group-hover:text-[#C8265A]">
                      Voir <ArrowRight size={13} strokeWidth={2.6} />
                    </span>
                  </div>
                </div>
              </div>
            ))}
            {/* Mobile products rendering (inchangé) */}
            {products.map(({ product, shop, imageUrl }, i) => (
              <button
                key={`mobile-${product.id}`}
                type="button"
                onClick={() => openProduct({ product, shop, imageUrl })}
                className="md:hidden min-w-0 overflow-hidden rounded-2xl border-[2.5px] border-ink bg-[#FFFBF2] text-left shadow-[4px_4px_0_#0F1E3D] active:scale-[0.98] transition-all"
              >
                <div className="p-2 pb-0">
                  <ProductImageFrame
                    imageUrl={imageUrl}
                    alt={product.name}
                    wax={WAX_PATTERNS[i % WAX_PATTERNS.length]}
                    height={148}
                    loading={i === 0 ? "eager" : "lazy"}
                    fetchPriority={i === 0 ? "high" : "auto"}
                    desktopClean
                    cover
                  />
                </div>
                <div className="px-3 pt-2.5 pb-3">
                  <p className="font-bold text-ink text-sm leading-snug line-clamp-2 min-h-10">{product.name}</p>
                  <PriceDisplay amount={product.price} className="mt-1 text-[25px] leading-tight text-ink" />
                  <div className="flex items-center gap-2 mt-2.5 pt-2 border-t border-ink/15 min-w-0">
                    <div className="relative h-7 w-7 shrink-0 overflow-visible rounded-full" style={{ backgroundColor: i % 3 === 0 ? "#FFC83D" : i % 3 === 1 ? "#F6C3D2" : "#CFEFE6", color: "#0F1E3D" }}>
                      <div className="absolute inset-0 flex items-center justify-center overflow-hidden rounded-full border border-ink/30 font-bold text-[10px]">
                        {shop.logoKey ? (
                          <Image src={getImageUrl(shop.logoKey)!} alt="" width={28} height={28} className="h-full w-full bg-white object-contain" unoptimized />
                        ) : shop.name.substring(0, 1).toUpperCase()}
                      </div>
                      <ShopVerificationBadge plan={getEffectivePlan(shop.plan, shop.planExpiresAt)} size={14} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[9px] uppercase tracking-wide leading-none" style={{ color: "#3F4B69" }}>Vendu par</p>
                      <div className="mt-0.5 flex min-w-0 items-center gap-1.5">
                        <p className="min-w-0 truncate font-bold text-ink text-xs">{shop.name}</p>
                      </div>
                    </div>
                  </div>
                </div>
              </button>
            ))}
          </div>
        ) : null}

        {view === "shops" && shops.length === 0 && !isLoading && !loadError && (
          <div className="bg-[#FFFBF2] rounded-[24px] border-[2.5px] border-[#0F1E3D] p-10 text-center shadow-[4px_4px_0_#0F1E3D]">
            <h3 className="font-bricolage font-black text-[#0F1E3D] text-xl mb-1">Aucune boutique trouvée</h3>
            <p className="text-sm mb-5 text-[#5B6785]">
              Essaie un autre nom, un quartier ou un produit.
            </p>
            <button
              type="button"
              onClick={() => loadResults({ view: "shops", category: "Tous", query: "", page: 1 })}
              className="text-sm font-bold px-6 py-2.5 rounded-full border-[2.5px] border-[#0F1E3D] bg-[#FFC83D] text-[#0F1E3D] shadow-[3px_3px_0_#0F1E3D] active:scale-95 transition-transform"
            >
              Voir toutes les boutiques
            </button>
          </div>
        )}

        {view === "shops" && shops.length > 0 && (
          <div className={`grid grid-cols-1 gap-4 transition-opacity duration-150 sm:grid-cols-2 md:grid-cols-2 md:gap-5 lg:grid-cols-3 ${isLoading ? "opacity-60" : "opacity-100"}`}>
            {/* Desktop shop cards */}
            {shops.map((shop, index) => {
              const effectivePlan = getEffectivePlan(shop.plan, shop.planExpiresAt);
              const deliveryFees = shop.deliveryZones?.map((zone) => zone.fee) ?? [];
              const deliveryFee = deliveryFees.length ? Math.min(...deliveryFees) : shop.deliveryFee;
              return (
                <div key={shop.id} className="hidden md:block">
                  <Link
                    href={`/${shop.slug}`}
                    prefetch={false}
                    onPointerEnter={() => { void router.prefetch(`/${shop.slug}`); }}
                    onFocus={() => { void router.prefetch(`/${shop.slug}`); }}
                    onTouchStart={() => { void router.prefetch(`/${shop.slug}`); }}
                    onClick={() => sessionStorage.setItem("jaayma:explorer-return", String(Date.now()))}
                    className="group flex flex-col justify-between rounded-2xl border-[2.5px] border-[#0F1E3D] bg-[#FFFBF2] p-5 shadow-[4px_4px_0_#0F1E3D] hover:shadow-[6px_6px_0_#0F1E3D] hover:-translate-y-1 transition-all"
                  >
                    <div>
                      {/* Top Shop Info */}
                      <div className="flex items-start gap-4">
                        <div
                          className="relative h-14 w-14 shrink-0 overflow-visible rounded-2xl border-[2px] border-[#0F1E3D] bg-white font-bricolage text-xl font-black text-[#0F1E3D] shadow-[2px_2px_0_#0F1E3D]"
                          style={{ backgroundColor: index % 3 === 0 ? "#FFC83D" : index % 3 === 1 ? "#F8C9D8" : "#CFEFE6" }}
                        >
                          <div className="absolute inset-0 flex items-center justify-center overflow-hidden rounded-2xl bg-white">
                            {shop.logoKey ? (
                              <Image src={getImageUrl(shop.logoKey)!} alt={`Logo ${shop.name}`} width={64} height={64} className="h-full w-full object-contain" unoptimized />
                            ) : (
                              <span className="font-bricolage text-xl font-black text-[#0F1E3D]">{shop.name.slice(0, 2).toUpperCase()}</span>
                            )}
                          </div>
                          <ShopVerificationBadge plan={effectivePlan} size={24} />
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-baseline justify-between gap-2">
                            <h3 className="truncate font-bricolage text-lg font-black leading-tight text-[#0F1E3D] transition-colors group-hover:text-[#C8265A]">
                              {shop.name}
                            </h3>
                            <div className="text-right shrink-0">
                              <span className="font-bricolage text-sm font-black text-[#0F1E3D]">
                                {deliveryFee === 0 ? "Gratuite" : formatFcfa(deliveryFee)}
                              </span>
                              <span className="block text-[10px] font-medium text-[#5B6785] leading-none">livraison</span>
                            </div>
                          </div>

                          <p className="mt-1.5 line-clamp-2 text-xs font-medium leading-relaxed text-[#5B6785]">
                            {shop.headline || shop.description || "Découvrez la boutique et commandez en quelques clics."}
                          </p>

                          {/* Chips */}
                          <div className="mt-2.5 flex flex-wrap gap-1.5">
                            {shop.category && (
                              <span className="rounded-full border border-[#0F1E3D]/25 bg-white px-2.5 py-1 text-[10px] font-bold text-[#0F1E3D]">
                                {shop.category}
                              </span>
                            )}
                            {(shop.area || shop.quartier) && (
                              <span className="flex items-center gap-1 rounded-full border border-[#0F1E3D]/20 bg-white px-2.5 py-1 text-[10px] font-medium text-[#0F1E3D]">
                                <MapPin size={11} className="text-[#0E7C66]" />
                                <span>{shop.area || shop.quartier}</span>
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Bottom Preview + CTA */}
                    <div className="mt-5 flex items-center justify-between border-t border-[#0F1E3D]/15 pt-4">
                      <div className="flex items-center gap-2">
                        {shop.products && shop.products.length > 0 ? (
                          <div className="flex -space-x-2">
                            {shop.products.slice(0, 3).map((product, productIndex) => {
                              const image = product.imageUrl ?? product.images?.[0]?.url;
                              const imageUrl = image ? getImageUrl(image) : null;
                              return (
                                <div
                                  key={product.id}
                                  className="h-9 w-9 overflow-hidden rounded-full border-2 border-[#0F1E3D] bg-white shadow-sm"
                                  style={{ zIndex: 3 - productIndex }}
                                >
                                  {imageUrl ? (
                                    <Image src={imageUrl} alt="" width={36} height={36} className="h-full w-full object-cover" unoptimized />
                                  ) : (
                                    <div className="flex h-full w-full items-center justify-center text-[10px] font-black bg-[#FFC83D] text-[#0F1E3D]">
                                      {productIndex + 1}
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        ) : null}
                      </div>

                      <span className="inline-flex items-center gap-1.5 text-xs font-black text-[#0F1E3D] transition-colors group-hover:text-[#C8265A]">
                        Visiter <ArrowRight size={13} strokeWidth={2.6} />
                      </span>
                    </div>
                  </Link>
                </div>
              );
            })}

            {/* Mobile shops rendering (inchangé) */}
            {shops.map((shop, index) => (
              <Link
                key={`mobile-${shop.id}`}
                href={`/${shop.slug}`}
                prefetch={false}
                onPointerEnter={() => { void router.prefetch(`/${shop.slug}`); }}
                onFocus={() => { void router.prefetch(`/${shop.slug}`); }}
                onTouchStart={() => { void router.prefetch(`/${shop.slug}`); }}
                onClick={() => sessionStorage.setItem("jaayma:explorer-return", String(Date.now()))}
                className="md:hidden group min-w-0 rounded-2xl border-[2.5px] border-ink bg-[#FFFBF2] p-4 shadow-[4px_4px_0_#0F1E3D] active:scale-[0.99] transition-all"
              >
                <div className="flex items-start gap-3">
                  <div className="relative h-14 w-14 shrink-0 overflow-visible rounded-2xl border-2 border-ink bg-white font-bricolage font-black text-xl text-ink shadow-[2px_2px_0_#0F1E3D]">
                    <div className="absolute inset-0 flex items-center justify-center overflow-hidden rounded-2xl">
                      {shop.logoKey ? (
                        <Image src={getImageUrl(shop.logoKey)!} alt={`Logo ${shop.name}`} width={56} height={56} className="h-full w-full object-contain" unoptimized />
                      ) : shop.name.slice(0, 1).toUpperCase()}
                    </div>
                    <ShopVerificationBadge plan={getEffectivePlan(shop.plan, shop.planExpiresAt)} size={24} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-bricolage font-black text-ink text-base leading-tight">{shop.name}</p>
                    <p className="mt-1 text-xs leading-snug line-clamp-2" style={{ color: "#3F4B69" }}>{shop.headline || shop.description || "Découvrez la boutique"}</p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {shop.category && <span className="rounded-full border border-ink/20 bg-[#FFC83D]/50 px-2 py-0.5 text-[10px] font-bold text-ink">{shop.category}</span>}
                      {(shop.area || shop.quartier) && <span className="rounded-full border border-ink/15 bg-white px-2 py-0.5 text-[10px] font-semibold text-ink">{shop.area || shop.quartier}</span>}
                    </div>
                  </div>
                </div>
                {shop.products && shop.products.length > 0 && (
                  <div className="mt-3 flex items-center justify-between border-t border-ink/15 pt-2.5">
                    <div className="flex -space-x-2">
                      {shop.products.slice(0, 3).map((product, productIndex) => {
                        const image = product.imageUrl ?? product.images?.[0]?.url;
                        const imageUrl = image ? getImageUrl(image) : null;
                        return (
                          <div key={product.id} className="h-8 w-8 overflow-hidden rounded-full border-2 border-[#FFFBF2] bg-white" style={{ zIndex: 3 - productIndex }}>
                            {imageUrl ? <Image src={imageUrl} alt="" width={32} height={32} className="h-full w-full object-cover" unoptimized /> : <span className="flex h-full items-center justify-center text-[9px] font-bold text-ink">{index + 1}</span>}
                          </div>
                        );
                      })}
                    </div>
                    <span className="text-xs font-black text-ink">Voir la boutique <span aria-hidden="true">→</span></span>
                  </div>
                )}
              </Link>
            ))}
          </div>
        )}

        {/* Pagination matching the boutique product catalogue */}
        {(page > 1 || hasNextPage) && (
          <nav className="mt-8 flex flex-wrap items-center justify-center gap-2" aria-label="Pages Explorer">
            <button
              type="button"
              onClick={() => handlePageChange(Math.max(1, page - 1))}
              disabled={page === 1 || isLoading}
              className="h-10 rounded-full border-2 border-ink px-4 text-sm font-bold text-ink transition-transform active:scale-95 disabled:opacity-40"
              style={{ backgroundColor: "#FFFBF2" }}
            >
              Précédent
            </button>
            {paginationItems.map((item, index) => item === "ellipsis" ? (
              <span key={`ellipsis-${index}`} aria-hidden="true" className="px-1 text-sm font-black text-[#5B6785]">…</span>
            ) : (
              <button
                key={`page-${item}`}
                type="button"
                aria-current={item === page ? "page" : undefined}
                disabled={isLoading}
                onClick={() => handlePageChange(item)}
                className="h-10 min-w-10 rounded-full border-2 border-ink px-3 text-sm font-black transition-transform active:scale-95 disabled:opacity-50"
                style={{
                  backgroundColor: item === page ? "#FFC83D" : "#FFFBF2",
                  color: "#0F1E3D",
                  boxShadow: item === page ? "2px 2px 0 #0F1E3D" : "none",
                }}
              >
                {item}
              </button>
            ))}
            <button
              type="button"
              onClick={() => handlePageChange(page + 1)}
              disabled={!hasNextPage || isLoading}
              className="h-10 rounded-full border-2 border-ink bg-[#0F1E3D] px-4 text-sm font-bold text-[#FFC83D] transition-transform active:scale-95 disabled:opacity-40 md:bg-[#FFFBF2] md:text-[#0F1E3D]"
            >
              Suivant
            </button>
          </nav>
        )}

        {selectedProduct && (
          <ExploreProductSheet
            key={selectedProduct.product.id}
            item={selectedProduct}
            onClose={closeSelectedProduct}
            onOpenShop={() => {
              sessionStorage.setItem("jaayma:explorer-return", String(Date.now()));
              router.push(`/${selectedProduct.shop.slug}?product=${encodeURIComponent(selectedProduct.product.id)}`, { scroll: true });
            }}
          />
        )}

        {/*  Lien inscription  */}
        <div className="mt-10 text-center md:col-span-2 md:justify-self-center">
          <Link href="/inscription" className="text-sm font-bold text-ink underline underline-offset-2">
            Tu es vendeur ? Créer ta boutique gratuitement
          </Link>
        </div>
      </main>

      {/* Bottom nav compacte inspirée de l'espace */}
      <nav
        aria-label="Navigation principale"
        className="fixed inset-x-0 bottom-0 z-50 bg-gradient-to-t from-[#FFC83D] via-[#FFC83D]/95 to-transparent px-3 pt-2 md:hidden"
        style={{ paddingBottom: "calc(env(safe-area-inset-bottom) + 0.75rem)" }}
      >
        <div className="mx-auto flex max-w-md items-center justify-between rounded-full border-[2.5px] border-ink bg-[#FFFBF2] p-1.5 text-ink shadow-[4px_4px_0_#0F1E3D]">
          {/* Accueil */}
          <Link
            href="/"
            prefetch={true}
            aria-label="Accueil"
            className="flex items-center justify-center gap-1.5 rounded-full px-3 py-1.5 text-[#65708A] hover:bg-white hover:text-ink transition-colors active:scale-95"
          >
            <Home size={18} strokeWidth={2.4} />
            <span className="font-bricolage text-[11px] font-bold leading-none">Accueil</span>
          </Link>

          {/* Explorer (actif) */}
          <div
            className="flex items-center justify-center gap-1.5 rounded-full border-2 border-ink bg-sun px-3.5 py-1.5 text-ink shadow-[2px_2px_0_#0F1E3D]"
          >
            <Compass size={18} strokeWidth={2.6} />
            <span className="font-bricolage text-[11px] font-black leading-none whitespace-nowrap">Explorer</span>
          </div>

          {/* Vendre */}
          <Link
            href={accountHref}
            prefetch={true}
            aria-label={isSellerLoggedIn ? "Mon espace vendeur" : "Vendre"}
            className="flex items-center justify-center gap-1.5 rounded-full px-3 py-1.5 text-[#65708A] hover:bg-white hover:text-ink transition-colors active:scale-95"
          >
            <Store size={18} strokeWidth={2.4} />
            <span className="font-bricolage text-[11px] font-bold leading-none">{isSellerLoggedIn ? "Espace" : "Vendre"}</span>
          </Link>
        </div>
      </nav>
    </div>
  );
}
