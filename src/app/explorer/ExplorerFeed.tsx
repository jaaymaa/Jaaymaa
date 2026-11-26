"use client";

import { useState, useRef, useEffect } from "react";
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
  const dragStartYRef = useRef<number | null>(null);
  const [isNavigating, setIsNavigating] = useState(false);

  const handleDragStart = (event: React.PointerEvent<HTMLDivElement>) => {
    dragStartYRef.current = event.clientY;
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const handleDragEnd = (event: React.PointerEvent<HTMLDivElement>) => {
    if (dragStartYRef.current !== null && event.clientY - dragStartYRef.current > 72) onClose();
    dragStartYRef.current = null;
  };

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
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
        className="relative max-h-[92dvh] w-full max-w-xl overflow-y-auto rounded-t-[30px] border-[2.5px] border-ink bg-[#FFFBF2] pb-[calc(1rem+env(safe-area-inset-bottom))] shadow-[0_-12px_48px_rgba(15,30,61,0.25)] animate-slide-up sm:rounded-[30px] md:max-w-3xl md:border md:border-[#E2E8F0] md:bg-white md:pb-0 md:shadow-2xl"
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
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-ink/10 bg-[#FFFBF2]/95 px-5 py-3 backdrop-blur md:bg-white/95">
          <span className="text-xs font-black uppercase tracking-[0.16em] text-[#3F4B69]">Fiche produit</span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer la fiche produit"
            className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-ink bg-white text-2xl font-medium leading-none text-ink active:scale-90 md:border md:border-[#E2E8F0] md:hover:bg-[#F8FAFC]"
          >×</button>
        </div>
        <div className="p-4 sm:p-5 md:grid md:grid-cols-[1fr_1fr] md:gap-6 md:p-6">
          <div className="overflow-hidden rounded-[22px] border-2 border-ink bg-white shadow-[3px_3px_0_#0F1E3D] md:h-[340px] md:rounded-2xl md:border md:border-[#E2E8F0] md:shadow-none">
            <ProductImageFrame imageUrl={imageUrl} alt={product.name} wax={WAX_PATTERNS[0]} height={300} loading="eager" desktopClean fillContainer />
          </div>
          <div className="px-1 pb-2 pt-5 md:flex md:flex-col md:p-0">
            <div className="mb-2 flex items-start justify-between gap-3">
              <h2 id="explore-product-title" className="font-bricolage text-2xl font-black leading-tight text-ink">{product.name}</h2>
              {shop.category && <span className="shrink-0 rounded-full border border-ink/20 bg-[#FFC83D]/50 px-3 py-1 text-[10px] font-black text-ink">{shop.category}</span>}
            </div>
            <PriceDisplay amount={product.price} className="text-[30px] leading-tight text-[#C8265A] md:text-2xl" />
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
        </div>
        <div className="sticky bottom-0 border-t border-ink/10 bg-[#FFFBF2]/95 px-4 py-3 backdrop-blur sm:rounded-b-[28px] md:bg-white md:px-6 md:py-4">
          <button
            type="button"
            disabled={isNavigating}
            onClick={() => {
              setIsNavigating(true);
              onOpenShop();
            }}
            className="flex min-h-14 w-full items-center justify-center gap-2 rounded-full border-[2.5px] border-ink px-5 text-sm font-black text-[#FFC83D] shadow-[3px_3px_0_#0F1E3D] transition-all active:scale-[0.98] disabled:opacity-80 md:min-h-12 md:rounded-xl md:border md:border-transparent md:shadow-sm md:hover:bg-[#192F5C]"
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
}: {
  initialProducts: ExploreItem[];
  initialCategory: string;
  initialQuery: string;
  initialPage: number;
  initialHasNextPage: boolean;
  initialShops: Shop[];
  initialView: "products" | "shops";
}) {
  const router = useRouter();
  const [selectedCat, setSelectedCat] = useState(initialCategory || "Tous");
  const [query, setQuery] = useState(initialQuery || "");
  const [view, setView] = useState<"products" | "shops">(initialView);
  const [products, setProducts] = useState<ExploreItem[]>(initialProducts);
  const [shops, setShops] = useState<Shop[]>(initialShops);
  const [page, setPage] = useState(initialPage);
  const [hasNextPage, setHasNextPage] = useState(initialHasNextPage);
  const [isLoading, setIsLoading] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<ExploreItem | null>(null);
  const spotlightShop = view === "shops" ? shops[0] : products[0]?.shop ?? shops[0];
  const spotlightRating = typeof spotlightShop?.rating === "number" && Number.isFinite(spotlightShop.rating) && spotlightShop.rating > 0
    ? new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 }).format(spotlightShop.rating)
    : null;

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
    const key = `${initialView}__${initialCategory || "Tous"}__${initialQuery}__${initialPage}`;
    cacheRef.current.set(key, { products: initialProducts, shops: initialShops, hasNextPage: initialHasNextPage });
    setProducts(initialProducts);
    setShops(initialShops);
  }, [initialCategory, initialHasNextPage, initialPage, initialProducts, initialQuery, initialShops, initialView]);

  const loadResults = async (next: { view: "products" | "shops"; category: string; query: string; page: number }) => {
    const normalizedQuery = next.query.trim();
    const cacheKey = `${next.view}__${next.category}__${normalizedQuery}__${next.page}`;
    setView(next.view);
    setSelectedCat(next.category);
    setQuery(next.query);
    setPage(next.page);
    setLoadError(false);

    const urlParams = new URLSearchParams();
    if (normalizedQuery) urlParams.set("q", normalizedQuery);
    if (next.category !== "Tous") urlParams.set("cat", next.category);
    if (next.page > 1) urlParams.set("page", String(next.page));
    if (next.view === "shops") urlParams.set("view", "shops");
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
    loadResults({ view, category: selectedCat, query, page: targetPage });

  const openProduct = (item: ExploreItem) => {
    setSelectedProduct(item);
    void router.prefetch(`/${item.shop.slug}?product=${encodeURIComponent(item.product.id)}`);
  };

  return (
    <div className="min-h-screen pb-20 sm:pb-24 md:pb-16 bg-[#FFC83D]">
      {/* ─── DESKTOP HEADER (Identique au design jaayma-desktop.svg - 02 Explorer) ─── */}
      <header className="hidden md:block w-full border-b-[2.5px] border-[#0F1E3D] bg-[#FFC83D]">
        <nav className="mx-auto flex max-w-[1280px] items-center justify-between px-12 py-5">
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

          <div className="flex items-center gap-9 text-[17px] font-semibold text-[#0F1E3D]">
            <Link href="/explorer" className="text-[#0F1E3D] font-bold">Explorer</Link>
            <Link href="/#comment-ca-marche" className="hover:opacity-75 transition-opacity">Comment ça marche</Link>
            <Link href="/#tarifs" className="hover:opacity-75 transition-opacity">Tarifs</Link>
          </div>

          <div className="flex items-center gap-4">
            <Link
              href="/connexion"
              className="rounded-full border-[2.5px] border-[#0F1E3D] bg-[#FFFBF2] px-6 py-2.5 font-bold text-[15px] text-[#0F1E3D] shadow-[3.5px_3.5px_0_#0F1E3D] transition-transform hover:-translate-y-0.5"
            >
              Connexion
            </Link>
          </div>
        </nav>
      </header>

      {/* ─── DESKTOP HERO (Identique à jaayma-desktop.svg - 02 Explorer) ─── */}
      <section className="hidden md:block relative overflow-hidden bg-[#FFC83D] border-b-[2.5px] border-[#0F1E3D]">
        <div className="mx-auto max-w-[1280px] px-12 py-10 grid grid-cols-12 gap-10 items-center">
          {/* Left Column */}
          <div className="col-span-7">
            <h1 className="font-bricolage text-[58px] xl:text-[68px] font-black leading-[1.0] text-[#0F1E3D] tracking-[-0.02em]">
              Ce que tu veux,<br />livré chez toi.
            </h1>
            {/* Pink squiggly underline from SVG */}
            <svg className="w-80 h-4 my-2.5" viewBox="0 0 360 16" fill="none">
              <path d="M0 8 Q45 0 90 8 T180 8 T270 8 T360 8" stroke="#C8265A" strokeWidth="6" strokeLinecap="round" />
            </svg>

            {/* Big Search Bar from SVG */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current);
                loadResults({ view, category: selectedCat, query, page: 1 });
              }}
              className="mt-6 flex items-center w-full max-w-[620px] rounded-full border-[2.5px] border-[#0F1E3D] bg-[#FFFBF2] p-2 pl-5 shadow-[4px_4px_0_#0F1E3D]"
            >
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#0F1E3D" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="shrink-0 mr-3">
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
                placeholder="Robes, bijoux, baskets..."
                className="w-full bg-transparent text-[18px] font-semibold text-[#0F1E3D] outline-none placeholder:text-[#5B6785]"
              />
              <button
                type="submit"
                disabled={isLoading}
                className="shrink-0 rounded-full bg-[#0F1E3D] px-7 py-3 font-bold text-[16px] text-[#FFC83D] transition-transform hover:scale-[1.02] active:scale-95 flex items-center gap-2"
              >
                {isLoading && <JaaymaLoader variant="mini" size={20} />}
                <span>Chercher</span>
              </button>
            </form>

            {/* Category Pills with SVG matching colors */}
            <div className="mt-6 flex flex-wrap items-center gap-3">
              {[
                { label: "Mode", bg: "#C8265A", text: "#fff" },
                { label: "Beauté", bg: "#0E7C66", text: "#fff" },
                { label: "Maison", bg: "#0F1E3D", text: "#fff" },
                { label: "Bijoux", bg: "#FFFBF2", text: "#0F1E3D" },
                { label: "Alimentation", bg: "#FFFBF2", text: "#0F1E3D" },
                { label: "Tous", bg: "#FFC83D", text: "#0F1E3D" },
              ].map((pill) => {
                const isSelected = selectedCat.toLowerCase() === pill.label.toLowerCase();
                return (
                  <button
                    key={pill.label}
                    type="button"
                    onClick={() => handleCategoryClick(pill.label)}
                    className="rounded-full border-[2.5px] border-[#0F1E3D] px-5 py-2 text-[15px] font-bold shadow-[3px_3px_0_#0F1E3D] transition-transform hover:-translate-y-0.5 active:translate-y-0"
                    style={{
                      backgroundColor: isSelected ? "#0F1E3D" : pill.bg,
                      color: isSelected ? "#FFC83D" : pill.text,
                    }}
                  >
                    {pill.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right Column: boutique réelle issue des résultats */}
          <div className="col-span-5 flex justify-end">
            <div className="relative w-[440px] xl:w-[476px] h-[340px] rounded-[32px] border-[2.5px] border-[#0F1E3D] wax-soleil shadow-[6px_6px_0_#0F1E3D] p-6 flex flex-col justify-between">
              <div>
                <span className="inline-block rounded-full border-[2.5px] border-[#0F1E3D] bg-[#C8265A] px-5 py-2 text-[15px] font-black text-white shadow-[3px_3px_0_#0F1E3D]">
                  À découvrir
                </span>
              </div>

              <div className="rounded-[26px] border-[2.5px] border-[#0F1E3D] bg-[#FFFBF2] p-4 shadow-[4px_4px_0_#0F1E3D] flex items-center justify-between">
                <div className="flex items-center gap-3.5">
                  <div className="relative flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-full border-[2.5px] border-[#0F1E3D] bg-[#FFC83D] font-bricolage text-[18px] font-black text-[#0F1E3D]">
                    {spotlightShop?.logoKey ? (
                      <Image src={getImageUrl(spotlightShop.logoKey)!} alt={`Logo ${spotlightShop.name}`} width={56} height={56} className="h-full w-full bg-white object-contain" unoptimized />
                    ) : (
                      spotlightShop?.name.slice(0, 2).toUpperCase() ?? "SN"
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate font-bricolage text-[21px] font-black leading-tight text-[#0F1E3D]">
                      {spotlightShop?.name ?? "Boutiques sénégalaises"}
                    </p>
                    <p className="text-[14px] font-medium text-[#5B6785] line-clamp-1">
                      {spotlightShop
                        ? [spotlightShop.headline || spotlightShop.category, spotlightShop.area || spotlightShop.quartier].filter(Boolean).join(" · ") || "Boutique à découvrir sur Jaayma"
                        : "Mode, beauté, maison et artisanat"}
                    </p>
                  </div>
                </div>
                {spotlightRating && <p className="shrink-0 text-right text-[17px] font-black text-[#0F1E3D]">★ {spotlightRating}</p>}
              </div>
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
            href="/connexion"
            prefetch={true}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border-[2px] border-ink bg-[#0F1E3D] text-[#FFC83D] text-xs font-black shadow-[2.5px_2.5px_0_#0F1E3D] active:scale-95 transition-all"
          >
            <Store size={14} />
            <span>Vendre</span>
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
          <div className="flex gap-2 overflow-x-auto scrollbar-none pb-2 mb-4">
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
      <main className="mx-auto max-w-2xl px-5 md:max-w-[1280px] md:px-12 md:pt-10">
        {/* Desktop Feed Header with View Switcher */}
        <div className="mb-8 hidden md:flex items-center justify-between gap-4">
          <div>
            <h2 className="font-bricolage font-black text-[32px] tracking-tight text-[#0F1E3D]">
              {view === "shops"
                ? query ? `Boutiques pour « ${query} »` : "Toutes les boutiques"
                : selectedCat !== "Tous" ? selectedCat : query ? `Résultats pour « ${query} »` : "Près de toi"}
            </h2>
            <p className="text-sm font-medium text-[#5B6785] mt-0.5">
              {view === "shops"
                ? `${shops.length} boutique${shops.length > 1 ? "s" : ""} disponible${shops.length > 1 ? "s" : ""}`
                : `${products.length} produit${products.length > 1 ? "s" : ""} disponible${products.length > 1 ? "s" : ""}`}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <div className="inline-flex items-center rounded-full border-[2.5px] border-[#0F1E3D] bg-[#0F1E3D] p-1 shadow-[3px_3px_0_#0F1E3D]">
              <button
                type="button"
                onClick={() => handleViewChange("products")}
                className={`rounded-full px-5 py-2 text-xs font-black transition-all ${
                  view === "products"
                    ? "bg-[#FFC83D] text-[#0F1E3D]"
                    : "text-white hover:text-[#FFC83D]"
                }`}
              >
                Produits ({products.length})
              </button>
              <button
                type="button"
                onClick={() => handleViewChange("shops")}
                className={`rounded-full px-5 py-2 text-xs font-black transition-all ${
                  view === "shops"
                    ? "bg-[#FFC83D] text-[#0F1E3D]"
                    : "text-white hover:text-[#FFC83D]"
                }`}
              >
                Boutiques ({shops.length})
              </button>
            </div>
          </div>
        </div>

        {/* Mobile Feed Header */}
        <div className="mb-6 flex items-center justify-between md:hidden">
          <div>
            <h2 className="font-bricolage font-black text-2xl tracking-tight text-[#0F1E3D]">
              {view === "shops"
                ? query ? `Boutiques pour « ${query} »` : "Près de toi"
                : selectedCat !== "Tous" ? selectedCat : query ? `Résultats pour « ${query} »` : "Près de toi"}
            </h2>
          </div>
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
          <div className={`grid grid-cols-2 gap-3 transition-opacity duration-150 sm:grid-cols-2 md:grid-cols-3 md:gap-6 ${isLoading ? "opacity-60" : "opacity-100"}`}>
            {products.map(({ product, shop, imageUrl }, i) => (
              <div
                key={product.id}
                onClick={() => openProduct({ product, shop, imageUrl })}
                className="hidden md:flex group relative flex-col justify-between overflow-hidden rounded-[26px] border-[2.5px] border-[#0F1E3D] bg-[#FFFBF2] text-left shadow-[5px_5px_0_#0F1E3D] transition-all duration-200 hover:-translate-y-1.5 hover:shadow-[7px_7px_0_#0F1E3D] cursor-pointer"
              >
                {/* Top Image Frame with Wax pattern fallback */}
                <div className="p-3 pb-0">
                  <div className="relative overflow-hidden rounded-[20px] border-[2px] border-[#0F1E3D] bg-white">
                    {shop.category && (
                      <span className="absolute top-2.5 left-2.5 z-10 rounded-full border-[1.5px] border-[#0F1E3D] bg-[#FFFBF2]/95 backdrop-blur-sm px-3 py-1 text-[11px] font-black uppercase tracking-wider text-[#0F1E3D] shadow-[2px_2px_0_#0F1E3D]">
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
                      />
                    </div>
                  </div>
                </div>

                {/* Card Content */}
                <div className="p-4 pt-3.5 flex flex-col flex-1 justify-between">
                  <div>
                    <h3 className="font-bricolage font-black text-[#0F1E3D] text-[18px] leading-snug line-clamp-2 min-h-[44px] group-hover:text-[#C8265A] transition-colors">
                      {product.name}
                    </h3>
                    <PriceDisplay amount={product.price} className="mt-2 text-[26px] font-black leading-tight text-[#0F1E3D]" />
                  </div>

                  {/* Seller & CTA bar */}
                  <div className="mt-4 pt-3 border-t-[2px] border-[#0F1E3D]/12 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className="relative h-8 w-8 shrink-0 overflow-visible rounded-full border-[1.5px] border-[#0F1E3D] font-bold text-[11px] flex items-center justify-center text-[#0F1E3D]"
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
                        <p className="text-[10px] font-bold uppercase tracking-wider text-[#5B6785] leading-none">Vendu par</p>
                        <p className="truncate font-bricolage font-bold text-xs text-[#0F1E3D] leading-tight mt-0.5">{shop.name}</p>
                      </div>
                    </div>

                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full border-[1.5px] border-[#0F1E3D] bg-[#FFC83D] px-3 py-1 font-bricolage text-[11px] font-black text-[#0F1E3D] shadow-[2px_2px_0_#0F1E3D] group-hover:bg-[#0F1E3D] group-hover:text-[#FFC83D] transition-colors">
                      Voir <ArrowRight size={12} strokeWidth={2.5} />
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
          <div className={`grid grid-cols-1 gap-4 transition-opacity duration-150 sm:grid-cols-2 md:grid-cols-3 md:gap-6 ${isLoading ? "opacity-60" : "opacity-100"}`}>
            {/* Desktop card for shops (Mobile-inspired high-craft neo-brutalist) */}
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
                    className="group flex flex-col justify-between rounded-[26px] border-[2.5px] border-[#0F1E3D] bg-[#FFFBF2] p-6 shadow-[5px_5px_0_#0F1E3D] transition-all duration-200 hover:-translate-y-1.5 hover:shadow-[7px_7px_0_#0F1E3D]"
                  >
                    <div>
                      {/* Top Shop Info */}
                      <div className="flex items-start gap-4">
                        <div
                          className="relative h-16 w-16 shrink-0 overflow-visible rounded-2xl border-[2.5px] border-[#0F1E3D] bg-white font-bricolage font-black text-2xl text-[#0F1E3D] shadow-[3px_3px_0_#0F1E3D]"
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
                            <h3 className="truncate font-bricolage text-[20px] font-black leading-tight text-[#0F1E3D] group-hover:text-[#C8265A] transition-colors">
                              {shop.name}
                            </h3>
                            <div className="text-right shrink-0">
                              <span className="font-bricolage text-sm font-black text-[#0F1E3D]">
                                {deliveryFee === 0 ? "Gratuite" : formatFcfa(deliveryFee)}
                              </span>
                              <span className="block text-[10px] font-medium text-[#5B6785] leading-none">livraison</span>
                            </div>
                          </div>

                          <p className="mt-1.5 text-xs text-[#46536F] line-clamp-2 leading-relaxed">
                            {shop.headline || shop.description || "Découvrez la boutique et commandez en quelques clics."}
                          </p>

                          {/* Chips */}
                          <div className="mt-2.5 flex flex-wrap gap-1.5">
                            {shop.category && (
                              <span className="rounded-full border-[1.5px] border-[#0F1E3D]/30 bg-[#FFC83D]/45 px-2.5 py-0.5 text-[10px] font-extrabold text-[#0F1E3D]">
                                {shop.category}
                              </span>
                            )}
                            {(shop.area || shop.quartier) && (
                              <span className="rounded-full border-[1.5px] border-[#0F1E3D]/20 bg-white px-2.5 py-0.5 text-[10px] font-semibold text-[#0F1E3D] flex items-center gap-1">
                                <MapPin size={11} className="text-[#C8265A]" />
                                <span>{shop.area || shop.quartier}</span>
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Bottom Preview + CTA */}
                    <div className="mt-5 flex items-center justify-between border-t-[2px] border-[#0F1E3D]/12 pt-4">
                      <div className="flex items-center gap-2">
                        {shop.products && shop.products.length > 0 ? (
                          <div className="flex -space-x-2">
                            {shop.products.slice(0, 3).map((product, productIndex) => {
                              const image = product.imageUrl ?? product.images?.[0]?.url;
                              const imageUrl = image ? getImageUrl(image) : null;
                              return (
                                <div
                                  key={product.id}
                                  className="h-9 w-9 overflow-hidden rounded-full border-2 border-[#0F1E3D] bg-white shadow-[1.5px_1.5px_0_#0F1E3D]"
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
                        <span className="text-xs font-bold text-[#5B6785]">
                          {shop.products?.length || 0} produit{shop.products && shop.products.length > 1 ? "s" : ""}
                        </span>
                      </div>

                      <span className="inline-flex items-center gap-1.5 rounded-full border-[2px] border-[#0F1E3D] bg-[#FFC83D] px-4 py-1.5 font-bricolage text-xs font-black text-[#0F1E3D] shadow-[2.5px_2.5px_0_#0F1E3D] group-hover:bg-[#0F1E3D] group-hover:text-[#FFC83D] transition-colors">
                        Visiter <ArrowRight size={13} strokeWidth={2.5} />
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

        {/*  Pagination  */}
        {(page > 1 || hasNextPage) && (
          <div className="flex items-center justify-center gap-3 mt-8">
            {page > 1 && (
              <button
                type="button"
                disabled={isLoading}
                onClick={() => handlePageChange(page - 1)}
                className="px-5 py-2.5 rounded-full border-[2px] border-ink font-bold text-sm active:scale-95 transition-transform disabled:opacity-40 disabled:cursor-not-allowed"
                style={{ backgroundColor: "#0F1E3D", color: "#FFC83D" }}
              >Précédent</button>
            )}
            <span className="text-sm font-semibold text-ink">Page {page}</span>
            {hasNextPage && (
              <button
                type="button"
                disabled={isLoading}
                onClick={() => handlePageChange(page + 1)}
                className="px-5 py-2.5 rounded-full border-[2px] border-ink font-bold text-sm active:scale-95 transition-transform disabled:opacity-50 disabled:cursor-wait"
                style={{ backgroundColor: "#0F1E3D", color: "#FFC83D" }}
              >
                Suivant
              </button>
            )}
          </div>
        )}

        {selectedProduct && (
          <ExploreProductSheet
            item={selectedProduct}
            onClose={() => setSelectedProduct(null)}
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
        className="fixed bottom-3 left-1/2 z-50 w-[calc(100%-1.5rem)] max-w-md -translate-x-1/2 md:hidden"
      >
        <div className="flex items-center justify-between rounded-full border-[2.5px] border-ink bg-[#FFFBF2] p-1.5 text-ink shadow-[4px_4px_0_#0F1E3D]">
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
            href="/connexion"
            prefetch={true}
            aria-label="Vendre"
            className="flex items-center justify-center gap-1.5 rounded-full px-3 py-1.5 text-[#65708A] hover:bg-white hover:text-ink transition-colors active:scale-95"
          >
            <Store size={18} strokeWidth={2.4} />
            <span className="font-bricolage text-[11px] font-bold leading-none">Vendre</span>
          </Link>
        </div>
      </nav>
    </div>
  );
}
