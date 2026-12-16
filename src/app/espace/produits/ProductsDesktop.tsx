"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { MouseEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Check,
  ChevronDown,
  Ellipsis,
  Eye,
  EyeOff,
  Grid2X2,
  List,
  Package,
  Plus,
  Search,
  Trash2,
  X,
  Copy,
} from "lucide-react";
import { deleteProduct, duplicateProduct, setProductActiveState } from "@/app/actions/product";
import ConfirmModal from "@/components/ConfirmModal";
import { JaaymaLoader } from "@/components/JaaymaLoader";
import { formatFcfa } from "@/lib/money";
import type { Plan } from "@/lib/plans";
import type { ProductModerationStatus } from "@/types/schema";

type DesktopProduct = {
  id: string;
  name: string;
  description: string | null;
  price: number;
  stock: number;
  isActive: boolean;
  moderationStatus?: ProductModerationStatus;
  moderationReason?: string | null;
  imageUrl: string | null;
  createdAt: string | null;
};

type ProductFilter = "all" | "active" | "hidden";
type ProductSort = "recent" | "oldest" | "name" | "price-asc" | "price-desc";

const FILTERS: Array<{ id: ProductFilter; label: string }> = [
  { id: "all", label: "Tous" },
  { id: "active", label: "En ligne" },
  { id: "hidden", label: "Masqués" },
];

function getPlainDescription(value: string | null): string {
  if (!value) return "Aucune description";
  return value
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/\s+/g, " ")
    .trim() || "Aucune description";
}

function SelectionCheckbox({
  checked,
  mixed = false,
  label,
  onChange,
}: {
  checked: boolean;
  mixed?: boolean;
  label: string;
  onChange: () => void;
}) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={mixed ? "mixed" : checked}
      aria-label={label}
      onClick={onChange}
      className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-[5px] border-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFC83D] focus-visible:ring-offset-2 ${
        checked || mixed
          ? "border-[#0F1E3D] bg-[#0F1E3D] text-[#FFC83D]"
          : "border-[#B8C0CF] bg-white text-white hover:border-[#0F1E3D]"
      }`}
    >
      {(checked || mixed) && <Check size={13} strokeWidth={3} aria-hidden="true" />}
    </button>
  );
}

export default function ProductsDesktop({
  products,
  moderatedProducts = [],
  archivedProducts,
  limit,
  plan,
}: {
  products: DesktopProduct[];
  moderatedProducts?: DesktopProduct[];
  archivedProducts: DesktopProduct[];
  limit: number;
  plan: Plan;
}) {
  const router = useRouter();
  const menuRef = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<ProductFilter>("all");
  const [sort, setSort] = useState<ProductSort>("recent");
  const [view, setView] = useState<"list" | "grid">("list");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [activeOverrides, setActiveOverrides] = useState<Record<string, boolean>>({});
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [menuPosition, setMenuPosition] = useState({ top: 0, left: 0 });
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [bulkAction, setBulkAction] = useState<"visibility" | "duplicate" | "delete" | null>(null);
  const [isDeleteConfirmOpen, setIsDeleteConfirmOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const getActive = useCallback(
    (product: DesktopProduct) => activeOverrides[product.id] ?? product.isActive,
    [activeOverrides]
  );

  const counts = useMemo(() => {
    const active = products.filter(getActive).length;
    return { all: products.length, active, hidden: products.length - active };
  }, [products, getActive]);

  const visibleProducts = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase("fr");
    const filtered = products.filter((product) => {
      const isActive = getActive(product);
      const matchesFilter = filter === "all" || (filter === "active" ? isActive : !isActive);
      const matchesQuery =
        !normalizedQuery ||
        `${product.name} ${getPlainDescription(product.description)}`
          .toLocaleLowerCase("fr")
          .includes(normalizedQuery);
      return matchesFilter && matchesQuery;
    });

    return filtered.sort((a, b) => {
      if (sort === "name") return a.name.localeCompare(b.name, "fr");
      if (sort === "price-asc") return a.price - b.price;
      if (sort === "price-desc") return b.price - a.price;
      const aTime = a.createdAt ? new Date(a.createdAt).getTime() : 0;
      const bTime = b.createdAt ? new Date(b.createdAt).getTime() : 0;
      return sort === "oldest" ? aTime - bTime : bTime - aTime;
    });
  }, [products, query, filter, sort, getActive]);

  const selectedProducts = useMemo(
    () => products.filter((product) => selectedIds.has(product.id)),
    [products, selectedIds]
  );
  const selectedAreAllHidden =
    selectedProducts.length > 0 && selectedProducts.every((product) => !getActive(product));
  const selectedVisibleCount = visibleProducts.filter((product) => selectedIds.has(product.id)).length;
  const allVisibleSelected = visibleProducts.length > 0 && selectedVisibleCount === visibleProducts.length;
  const hasPartialSelection = selectedVisibleCount > 0 && !allVisibleSelected;
  const planLabel = plan === "pro_plus" ? "plan Pro+" : plan === "pro" ? "plan Pro" : "plan gratuit";
  const isLimitReached = counts.active >= limit;
  const menuProduct = products.find(({ id }) => id === openMenuId);

  function toggleRowMenu(event: MouseEvent<HTMLButtonElement>, id: string) {
    if (openMenuId === id) {
      setOpenMenuId(null);
      return;
    }
    const rect = event.currentTarget.getBoundingClientRect();
    setMenuPosition({
      top: Math.min(rect.bottom + 8, window.innerHeight - 160),
      left: Math.max(12, Math.min(rect.right - 176, window.innerWidth - 188)),
    });
    setOpenMenuId(id);
  }

  useEffect(() => {
    if (!openMenuId) return;
    const closeOnOutsidePress = (event: PointerEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) setOpenMenuId(null);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpenMenuId(null);
    };
    document.addEventListener("pointerdown", closeOnOutsidePress);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsidePress);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [openMenuId]);

  function toggleSelected(id: string) {
    setSelectedIds((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
    setError(null);
  }

  function toggleVisibleSelection() {
    setSelectedIds((current) => {
      const next = new Set(current);
      if (allVisibleSelected) visibleProducts.forEach(({ id }) => next.delete(id));
      else visibleProducts.forEach(({ id }) => next.add(id));
      return next;
    });
    setError(null);
  }

  async function toggleProduct(product: DesktopProduct) {
    if (pendingId || bulkAction) return;
    const nextActive = !getActive(product);
    if (nextActive && counts.active >= limit) {
      setError(`La limite de ${limit} produits en ligne de votre formule est atteinte.`);
      return;
    }
    setPendingId(product.id);
    setError(null);
    const result = await setProductActiveState(product.id, nextActive);
    if (result.error) {
      setError(result.error);
      setPendingId(null);
      return;
    }
    setActiveOverrides((current) => ({ ...current, [product.id]: nextActive }));
    setPendingId(null);
    router.refresh();
  }

  async function handleBulkVisibility() {
    if (bulkAction || selectedProducts.length === 0) return;
    const nextActive = selectedAreAllHidden;
    const hiddenSelected = selectedProducts.filter((product) => !getActive(product)).length;
    if (nextActive && counts.active + hiddenSelected > limit) {
      setError(`La limite de ${limit} produits en ligne de votre formule ne permet pas d’afficher toute cette sélection.`);
      return;
    }

    setBulkAction("visibility");
    setError(null);
    const succeeded: Record<string, boolean> = {};
    const failures: string[] = [];
    for (const product of selectedProducts) {
      const result = await setProductActiveState(product.id, nextActive);
      if (result.error) failures.push(`${product.name} : ${result.error}`);
      else succeeded[product.id] = nextActive;
    }
    setActiveOverrides((current) => ({ ...current, ...succeeded }));
    if (failures.length) setError(failures[0]);
    else setSelectedIds(new Set());
    setBulkAction(null);
    router.refresh();
  }

  async function handleBulkDuplicate() {
    if (bulkAction || selectedProducts.length === 0) return;
    setBulkAction("duplicate");
    setError(null);
    const failures: string[] = [];
    for (const product of selectedProducts) {
      const result = await duplicateProduct(product.id);
      if (result.error) failures.push(`${product.name} : ${result.error}`);
    }
    if (failures.length) setError(failures[0]);
    setBulkAction(null);
    setSelectedIds(new Set());
    router.refresh();
  }

  async function handleBulkDelete() {
    if (bulkAction || selectedProducts.length === 0) return;
    setBulkAction("delete");
    setError(null);
    const deletedIds = new Set<string>();
    const failures: string[] = [];
    for (const product of selectedProducts) {
      const result = await deleteProduct(product.id);
      if (result.error) failures.push(`${product.name} : ${result.error}`);
      else deletedIds.add(product.id);
    }
    setSelectedIds((current) => new Set([...current].filter((id) => !deletedIds.has(id))));
    setIsDeleteConfirmOpen(false);
    if (failures.length) setError(failures[0]);
    setBulkAction(null);
    router.refresh();
  }

  function renderProductRow(product: DesktopProduct) {
    const isActive = getActive(product);
    const isSelected = selectedIds.has(product.id);
    const description = getPlainDescription(product.description);
    const stock = product.stock ?? 0;
    const stockTone = stock <= 0 ? "text-[#C8265A]" : stock <= 2 ? "text-[#B7791F]" : "text-[#0E7C66]";

    return (
      <tr key={product.id} className={`border-b border-[#F0F1F4] transition-colors hover:bg-[#FFFCF3] ${isSelected ? "bg-[#FFF8DE]" : "bg-white"}`}>
        <td className="w-12 px-3 py-2.5 text-center">
          <SelectionCheckbox checked={isSelected} label={`Sélectionner ${product.name}`} onChange={() => toggleSelected(product.id)} />
        </td>
        <td className="min-w-[320px] px-2 py-2.5">
          <Link href={`/espace/produits/${product.id}`} prefetch className="flex min-w-0 items-center gap-3 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0E7C66]">
            {product.imageUrl ? (
              <span className="relative h-12 w-12 shrink-0 overflow-hidden rounded-xl bg-[#F5F3EE]">
                <Image src={product.imageUrl} alt="" fill sizes="48px" unoptimized className="object-cover" />
              </span>
            ) : (
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#E6F4F0] text-[#0E7C66]">
                <Package size={21} strokeWidth={2.2} aria-hidden="true" />
              </span>
            )}
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-black text-ink">{product.name}</span>
              <span className="mt-0.5 block truncate text-xs text-[#7A849C]">{description}</span>
            </span>
          </Link>
        </td>
        <td className="w-36 whitespace-nowrap px-3 py-2.5 text-right">
          <span className="font-bricolage text-sm font-black text-ink">{formatFcfa(product.price)}</span>
        </td>
        <td className="w-36 whitespace-nowrap px-3 py-2.5">
          <span className={`inline-flex items-center gap-2 text-xs font-bold ${stockTone}`}>
            <span className="h-2 w-2 rounded-full bg-current" />
            {stock > 0 ? `${stock} en stock` : "Rupture"}
          </span>
        </td>
        <td className="w-32 px-3 py-2.5">
          <button
            type="button"
            role="switch"
            aria-checked={isActive}
            aria-label={`${isActive ? "Masquer" : "Afficher"} ${product.name}`}
            disabled={pendingId === product.id || Boolean(bulkAction) || (counts.active >= limit && !isActive)}
            onClick={() => void toggleProduct(product)}
            className="inline-flex items-center gap-2.5 rounded-full text-xs font-bold text-[#0E7C66] disabled:cursor-not-allowed disabled:opacity-55"
          >
            <span className={`relative h-6 w-11 rounded-full transition-colors ${isActive ? "bg-[#0E7C66]" : "bg-[#C7CDD8]"}`}>
              <span className={`absolute top-1 h-4 w-4 rounded-full bg-white shadow-sm transition-all ${isActive ? "left-[24px]" : "left-1"}`} />
            </span>
            <span>{isActive ? "En ligne" : "Masqué"}</span>
          </button>
        </td>
        <td className="w-12 px-2 py-2.5 text-right">
          <button
            type="button"
            aria-label={`Actions pour ${product.name}`}
            aria-expanded={openMenuId === product.id}
            onClick={(event) => toggleRowMenu(event, product.id)}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#E2E8F0] text-[#475569] transition-colors hover:bg-[#F8FAFC] hover:text-ink"
          >
            <Ellipsis size={19} />
          </button>
        </td>
      </tr>
    );
  }

  function renderProductCard(product: DesktopProduct) {
    const isActive = getActive(product);
    const isSelected = selectedIds.has(product.id);
    const stock = product.stock ?? 0;
    return (
      <article key={product.id} className={`rounded-2xl border p-4 shadow-sm transition-colors ${isSelected ? "border-[#E7BD45] bg-[#FFF8DE]" : "border-[#E2E8F0] bg-white hover:border-[#CBD5E1]"}`}>
        <div className="flex items-start justify-between gap-3">
          <SelectionCheckbox checked={isSelected} label={`Sélectionner ${product.name}`} onChange={() => toggleSelected(product.id)} />
          <button type="button" aria-label={`Actions pour ${product.name}`} aria-expanded={openMenuId === product.id} onClick={(event) => toggleRowMenu(event, product.id)} className="flex h-8 w-8 items-center justify-center rounded-full border border-[#E2E8F0] text-[#475569] hover:bg-[#F8FAFC]">
            <Ellipsis size={18} />
          </button>
        </div>
        <Link href={`/espace/produits/${product.id}`} className="mt-3 block rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0E7C66]">
          <div className="relative mb-3 flex h-32 items-center justify-center overflow-hidden rounded-xl bg-[#F7F6F2]">
            {product.imageUrl ? (
              <Image src={product.imageUrl} alt="" fill sizes="(min-width: 1280px) 25vw, 33vw" unoptimized className="object-contain p-3" />
            ) : (
              <Package size={38} className="text-[#8A94A9]" />
            )}
          </div>
          <p className="truncate text-sm font-black text-ink">{product.name}</p>
          <p className="mt-1 line-clamp-2 min-h-9 text-xs text-[#7A849C]">{getPlainDescription(product.description)}</p>
        </Link>
        <div className="mt-3 flex items-center justify-between gap-3 border-t border-[#F0F1F4] pt-3">
          <div>
            <p className="font-bricolage text-sm font-black text-ink">{formatFcfa(product.price)}</p>
            <p className={`mt-0.5 text-xs font-semibold ${stock <= 2 ? "text-[#C8265A]" : "text-[#0E7C66]"}`}>{stock > 0 ? `${stock} en stock` : "Rupture"}</p>
          </div>
          <button type="button" role="switch" aria-checked={isActive} aria-label={`${isActive ? "Masquer" : "Afficher"} ${product.name}`} disabled={pendingId === product.id || Boolean(bulkAction) || (counts.active >= limit && !isActive)} onClick={() => void toggleProduct(product)} className={`relative h-6 w-11 rounded-full transition-colors disabled:opacity-55 ${isActive ? "bg-[#0E7C66]" : "bg-[#C7CDD8]"}`}>
            <span className={`absolute top-1 h-4 w-4 rounded-full bg-white shadow-sm transition-all ${isActive ? "left-[24px]" : "left-1"}`} />
          </button>
        </div>
      </article>
    );
  }

  return (
    <main className="hidden min-h-[calc(100vh-4rem)] text-ink md:block">
      <div className="mx-auto max-w-[1400px] px-8 py-7">
        <header className="mb-7 flex items-start justify-between gap-6">
          <div>
            <p className="mb-1 text-sm font-medium text-[#7A849C]">Ma boutique</p>
            <h1 className="font-bricolage text-4xl font-black leading-none tracking-[-0.025em] text-ink">Produits</h1>
            <div className="mt-2 flex items-center gap-2 text-sm font-semibold text-[#7A849C]">
              <span>{counts.active} produits sur {limit} · {planLabel}</span>
              <span className="h-1.5 w-32 overflow-hidden rounded-full bg-[#E8E6E1]" role="progressbar" aria-label="Utilisation de la limite produits" aria-valuemin={0} aria-valuemax={limit} aria-valuenow={Math.min(counts.active, limit)}>
                <span className={`block h-full rounded-full ${isLimitReached ? "bg-[#C8265A]" : "bg-[#FFC83D]"}`} style={{ width: `${Math.min(100, (counts.active / limit) * 100)}%` }} />
              </span>
            </div>
          </div>
          <Link href="/espace/produits/nouveau" prefetch className="inline-flex min-h-[50px] shrink-0 items-center gap-2 rounded-full bg-[#FFC83D] px-7 text-sm font-black text-ink shadow-sm transition-colors hover:bg-[#FFD25D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2">
            <Plus size={19} strokeWidth={2.8} /> Ajouter un produit
          </Link>
        </header>

        <div className="mb-5 flex flex-wrap items-center gap-3">
          <label className="flex h-11 min-w-[250px] flex-1 items-center gap-3 rounded-full border border-[#D9DCE3] bg-white px-4 text-[#7A849C] transition-shadow focus-within:border-[#CBD5E1] focus-within:shadow-sm">
            <Search size={18} aria-hidden="true" />
            <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Rechercher un produit…" aria-label="Rechercher un produit" className="min-w-0 flex-1 border-0 bg-transparent p-0 text-sm text-ink outline-none placeholder:text-[#9AA3B4] focus:ring-0" />
            {query && <button type="button" onClick={() => setQuery("")} aria-label="Effacer la recherche" className="flex h-7 w-7 items-center justify-center rounded-full hover:bg-[#F1F3F5]"><X size={15} /></button>}
          </label>

          <div className="flex items-center gap-2" role="group" aria-label="Filtrer les produits">
            {FILTERS.map(({ id, label }) => {
              const selected = filter === id;
              return (
                <button key={id} type="button" aria-pressed={selected} onClick={() => setFilter(id)} className={`inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full border px-4 text-xs font-bold transition-colors ${selected ? "border-ink bg-ink text-white" : "border-[#D9DCE3] bg-white text-ink hover:bg-[#F8FAFC]"}`}>
                  {label} · {counts[id]}
                </button>
              );
            })}
          </div>

          <label className="relative flex h-10 shrink-0 items-center gap-2 rounded-full border border-[#D9DCE3] bg-white pl-4 pr-9 text-xs font-bold text-ink">
            <span className="sr-only">Trier les produits</span>
            <select value={sort} onChange={(event) => setSort(event.target.value as ProductSort)} aria-label="Trier les produits" className="appearance-none border-0 bg-transparent p-0 pr-1 text-xs font-bold text-ink outline-none focus:ring-0">
              <option value="recent">Trier : Récents</option>
              <option value="oldest">Trier : Anciens</option>
              <option value="name">Trier : Nom A-Z</option>
              <option value="price-asc">Trier : Prix croissant</option>
              <option value="price-desc">Trier : Prix décroissant</option>
            </select>
            <ChevronDown size={14} className="pointer-events-none absolute right-3" aria-hidden="true" />
          </label>

          <div className="inline-flex h-10 shrink-0 items-center rounded-full bg-[#F0EEE9] p-1" role="group" aria-label="Affichage des produits">
            <button type="button" onClick={() => setView("list")} aria-pressed={view === "list"} aria-label="Afficher en liste" className={`flex h-8 w-8 items-center justify-center rounded-full transition-colors ${view === "list" ? "bg-white text-ink shadow-sm" : "text-[#7A849C] hover:text-ink"}`}><List size={17} /></button>
            <button type="button" onClick={() => setView("grid")} aria-pressed={view === "grid"} aria-label="Afficher en grille" className={`flex h-8 w-8 items-center justify-center rounded-full transition-colors ${view === "grid" ? "bg-white text-ink shadow-sm" : "text-[#7A849C] hover:text-ink"}`}><Grid2X2 size={16} /></button>
          </div>
        </div>

        {selectedIds.size > 0 && (
          <div className="mb-3 flex min-h-[56px] items-center gap-4 rounded-2xl bg-ink px-4 py-2.5 text-white shadow-sm">
            <button type="button" onClick={() => setSelectedIds(new Set())} aria-label="Effacer la sélection" className="flex h-8 w-8 items-center justify-center rounded-full text-white/75 hover:bg-white/10 hover:text-white"><X size={18} /></button>
            <p className="text-sm font-bold">{selectedIds.size} sélectionné{selectedIds.size > 1 ? "s" : ""}</p>
            <div className="ml-auto flex items-center gap-2">
              <button type="button" disabled={Boolean(bulkAction)} onClick={() => void handleBulkVisibility()} className="inline-flex min-h-9 items-center gap-2 rounded-full bg-white px-4 text-xs font-bold text-ink transition-colors hover:bg-[#F1F3F5] disabled:opacity-60">
                {bulkAction === "visibility" ? <JaaymaLoader variant="mini-ink" size={20} /> : selectedAreAllHidden ? <Eye size={14} /> : <EyeOff size={14} />}
                {selectedAreAllHidden ? "Afficher" : "Masquer"}
              </button>
              <button type="button" disabled={Boolean(bulkAction)} onClick={() => void handleBulkDuplicate()} className="inline-flex min-h-9 items-center gap-2 rounded-full bg-white px-4 text-xs font-bold text-ink transition-colors hover:bg-[#F1F3F5] disabled:opacity-60">
                {bulkAction === "duplicate" ? <JaaymaLoader variant="mini-ink" size={20} /> : <Copy size={13} />}
                Dupliquer
              </button>
              <button type="button" disabled={Boolean(bulkAction)} onClick={() => setIsDeleteConfirmOpen(true)} className="inline-flex min-h-9 items-center gap-2 rounded-full bg-[#C8265A] px-4 text-xs font-bold text-white transition-colors hover:bg-[#AD1E4C] disabled:opacity-60">
                {bulkAction === "delete" ? <JaaymaLoader size={20} /> : <Trash2 size={13} />}
                Supprimer
              </button>
            </div>
          </div>
        )}

        {error && <p className="mb-3 rounded-xl border border-[#C8265A]/20 bg-[#C8265A]/[0.06] px-4 py-3 text-sm font-semibold text-[#9E1F49]" role="alert">{error}</p>}

        {visibleProducts.length === 0 ? (
          <div className="rounded-2xl border border-[#E2E8F0] bg-white px-6 py-14 text-center shadow-sm">
            <Package size={34} className="mx-auto text-[#7A849C]" aria-hidden="true" />
            <h2 className="mt-3 font-bricolage text-lg font-black text-ink">{products.length === 0 ? "Votre catalogue est encore vide" : "Aucun produit trouvé"}</h2>
            <p className="mt-1 text-sm text-[#7A849C]">{products.length === 0 ? "Ajoutez vos premiers articles pour commencer à vendre." : "Modifiez la recherche ou le filtre pour voir d’autres produits."}</p>
            {products.length === 0 && <Link href="/espace/produits/nouveau" className="mt-5 inline-flex min-h-10 items-center gap-2 rounded-full bg-[#FFC83D] px-5 text-sm font-black text-ink"><Plus size={17} /> Ajouter un produit</Link>}
          </div>
        ) : view === "list" ? (
          <div className="overflow-x-auto rounded-2xl border border-[#E6E7EA] bg-white">
            <table className="w-full min-w-[900px] table-fixed border-collapse text-left">
              <thead>
                <tr className="h-11 border-b border-[#E6E7EA] bg-[#FAF8F2] text-[10px] font-black uppercase tracking-[0.12em] text-[#7A849C]">
                  <th className="w-12 px-3 text-center"><SelectionCheckbox checked={allVisibleSelected} mixed={hasPartialSelection} label="Sélectionner les produits affichés" onChange={toggleVisibleSelection} /></th>
                  <th className="px-2">Produit</th>
                  <th className="w-36 px-3 text-right">Prix</th>
                  <th className="w-36 px-3">Stock</th>
                  <th className="w-32 px-3">Statut</th>
                  <th className="w-12 px-2"><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody>{visibleProducts.map(renderProductRow)}</tbody>
            </table>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-4 xl:grid-cols-3 2xl:grid-cols-4">
            {visibleProducts.map(renderProductCard)}
          </div>
        )}

        {moderatedProducts.length > 0 && (
          <details open className="mt-7 rounded-2xl border border-[#C8265A]/30 bg-[#FFF5F7] p-5 shadow-sm">
            <summary className="cursor-pointer list-none font-bricolage text-sm font-black text-[#8C1C41]">
              Produits bloqués ou en vérification{" "}
              <span className="ml-1 font-semibold text-[#8C1C41]/75">· {moderatedProducts.length}</span>
            </summary>
            <div className="mt-4 space-y-2 border-t border-[#C8265A]/15 pt-3">
              {moderatedProducts.map((product) => (
                <Link
                  key={product.id}
                  href={`/espace/produits/${product.id}`}
                  className="flex items-center justify-between gap-3 rounded-xl bg-white/80 px-3.5 py-3 text-sm hover:bg-white"
                >
                  <div className="min-w-0">
                    <p className="truncate font-bold text-ink">{product.name}</p>
                    {product.moderationReason && (
                      <p className="mt-0.5 truncate text-xs font-medium text-[#8C1C41]">
                        Motif : {product.moderationReason}
                      </p>
                    )}
                  </div>
                  <span className="shrink-0 rounded-full bg-[#C8265A]/12 px-2.5 py-1 text-[11px] font-black text-[#8C1C41]">
                    {product.moderationStatus === "SUSPECT" ? "En vérification" : "Désactivé par Jaaymaa"}
                  </span>
                </Link>
              ))}
            </div>
          </details>
        )}

        {archivedProducts.length > 0 && (
          <details className="mt-7 rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-sm">
            <summary className="cursor-pointer list-none font-bricolage text-sm font-black text-ink">
              Produits archivés <span className="ml-1 font-semibold text-[#7A849C]">· {archivedProducts.length}</span>
            </summary>
            <div className="mt-4 space-y-2 border-t border-[#F0F1F4] pt-3">
              {archivedProducts.map((product) => (
                <Link key={product.id} href={`/espace/produits/${product.id}`} className="flex items-center justify-between gap-3 rounded-xl px-3 py-3 text-sm hover:bg-[#F8FAFC]">
                  <span className="min-w-0 truncate font-bold text-ink">{product.name}</span>
                  <span className="shrink-0 text-xs font-bold text-[#7A849C]">Voir / restaurer</span>
                </Link>
              ))}
            </div>
          </details>
        )}
      </div>

      {openMenuId && menuProduct && (
        <div ref={menuRef} className="fixed z-50 w-44 rounded-2xl border border-[#E2E8F0] bg-white p-1.5 shadow-[0_12px_32px_rgba(15,30,61,0.18)]" style={menuPosition}>
          <Link href={`/espace/produits/${menuProduct.id}`} onClick={() => setOpenMenuId(null)} className="flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs font-bold text-ink hover:bg-[#F8FAFC]">
            Modifier
          </Link>
          <button type="button" onClick={async () => { setPendingId(menuProduct.id); setOpenMenuId(null); const result = await duplicateProduct(menuProduct.id); setPendingId(null); if (result.error) setError(result.error); else router.refresh(); }} className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs font-bold text-ink hover:bg-[#F8FAFC]">
            <Copy size={14} /> Dupliquer
          </button>
          <button type="button" onClick={() => { setSelectedIds(new Set([menuProduct.id])); setIsDeleteConfirmOpen(true); setOpenMenuId(null); }} className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs font-bold text-[#C8265A] hover:bg-[#C8265A]/[0.06]">
            <Trash2 size={14} /> Supprimer
          </button>
        </div>
      )}

      <ConfirmModal
        isOpen={isDeleteConfirmOpen}
        onClose={() => { if (!bulkAction) setIsDeleteConfirmOpen(false); }}
        onConfirm={handleBulkDelete}
        title={selectedIds.size > 1 ? `Supprimer ${selectedIds.size} produits ?` : "Supprimer ce produit ?"}
        description={selectedIds.size > 1
          ? "Les articles seront retirés de votre vitrine. Ceux liés à des commandes seront archivés pour conserver leur historique."
          : `« ${selectedProducts[0]?.name ?? "Ce produit"} » sera retiré de votre vitrine. S’il est lié à des commandes, il sera archivé pour conserver leur historique.`}
        confirmLabel={bulkAction === "delete" ? "Suppression…" : "Oui, supprimer"}
        cancelLabel="Garder"
        variant="danger"
        icon="trash"
        isLoading={bulkAction === "delete"}
      />
    </main>
  );
}
