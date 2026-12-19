"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { Ellipsis, Package, Plus, Search, Pencil, X, Trash2 } from "lucide-react";
import { formatFcfa } from "@/lib/money";
import type { Plan } from "@/lib/plans";
import type { ProductModerationStatus } from "@/types/schema";
import DuplicateProductButton from "./DuplicateProductButton";
import { deleteProduct, setProductActiveState } from "../../actions/product";
import { JaaymaLoader } from "@/components/JaaymaLoader";
import ConfirmModal from "@/components/ConfirmModal";

export default function DeleteProductButton({
  id,
  name,
  redirectTo,
  variant = "icon",
}: {
  id: string;
  name: string;
  redirectTo?: string;
  variant?: "icon" | "button" | "menu-item";
}) {
  const router = useRouter();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function handleConfirmDelete() {
    setIsDeleting(true);
    setErrorMsg(null);
    try {
      const res = await deleteProduct(id);
      if (res.error) {
        setErrorMsg(res.error);
        setIsDeleting(false);
      } else {
        setIsModalOpen(false);
        if (redirectTo) {
          router.push(redirectTo);
        } else {
          router.refresh();
        }
      }
    } catch {
      setErrorMsg("Une erreur est survenue lors de la suppression.");
      setIsDeleting(false);
    }
  }

  return (
    <>
      {variant === "button" ? (
        <button
          type="button"
          onClick={() => setIsModalOpen(true)}
          disabled={isDeleting}
          className="w-full py-3.5 rounded-full font-bold text-sm border-[2px] border-[#C8265A]/40 text-[#C8265A] bg-[#C8265A]/10 hover:bg-[#C8265A]/20 transition-all flex items-center justify-center gap-2 active:scale-95 disabled:opacity-50 md:rounded-2xl md:border md:border-[#F5C2D0] md:bg-white md:shadow-sm md:hover:bg-[#FFF5F7]"
        >
          {isDeleting ? (
            <JaaymaLoader size={28} />
          ) : (
            <Trash2 className="w-4 h-4" />
          )}
          <span>Supprimer ce produit</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setIsModalOpen(true);
          }}
          disabled={isDeleting}
          className={variant === "menu-item"
            ? "flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs font-bold text-[#C8265A] transition-colors hover:bg-[#C8265A]/10 disabled:opacity-50"
            : "p-2 text-[#7A87A5] hover:text-[#C8265A] hover:bg-[#C8265A]/10 rounded-xl transition-colors disabled:opacity-50"}
          title="Supprimer l'article"
          aria-label={`Supprimer ${name}`}
        >
          {isDeleting ? (
            <JaaymaLoader size={28} />
          ) : (
            <Trash2 className="w-3.5 h-3.5" />
          )}
          {variant === "menu-item" && <span>Supprimer</span>}
        </button>
      )}

      <ConfirmModal
        isOpen={isModalOpen}
        onClose={() => {
          if (!isDeleting) setIsModalOpen(false);
        }}
        onConfirm={handleConfirmDelete}
        title="Supprimer cet article ?"
        description={
          errorMsg ||
          `Êtes-vous sûr de vouloir supprimer "${name}" ? Il sera retiré de votre vitrine. S'il est lié à des commandes, il sera archivé pour préserver leur historique.`
        }
        confirmLabel="Oui, supprimer"
        cancelLabel="Garder l'article"
        variant="danger"
        icon="trash"
        isLoading={isDeleting}
      />
    </>
  );
}


type MobileProduct = {
  id: string;
  name: string;
  price: number;
  stock: number;
  isActive: boolean;
  moderationStatus?: ProductModerationStatus;
  moderationReason?: string | null;
  imageUrl: string | null;
};

type ProductFilter = "all" | "active" | "hidden";

const FILTERS: Array<{ key: ProductFilter; label: string }> = [
  { key: "all", label: "Tous" },
  { key: "active", label: "Actifs" },
  { key: "hidden", label: "Masqués" },
];

const EMPTY_PALETTE = [
  { background: "#CFEFE6", foreground: "#075F4D" },
  { background: "#F6C3D2", foreground: "#8C1C41" },
  { background: "#FFE7A3", foreground: "#7B5700" },
  { background: "#DCE5FF", foreground: "#263B70" },
];

export function ProductsMobile({
  products,
  moderatedProducts = [],
  archivedProducts,
  limit,
  plan,
}: {
  products: MobileProduct[];
  moderatedProducts?: MobileProduct[];
  archivedProducts: MobileProduct[];
  limit: number;
  plan: Plan;
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<ProductFilter>("all");
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [activeOverrides, setActiveOverrides] = useState<Record<string, boolean>>({});
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const getActive = useCallback(
    (product: MobileProduct) => activeOverrides[product.id] ?? product.isActive,
    [activeOverrides]
  );

  const counts = useMemo(() => {
    const active = products.filter(getActive).length;
    return { all: products.length, active, hidden: products.length - active };
  }, [products, getActive]);

  const visibleProducts = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase("fr");
    return products.filter((product) => {
      const isActive = getActive(product);
      const matchesFilter =
        filter === "all" || (filter === "active" ? isActive : !isActive);
      const matchesQuery =
        !normalizedQuery || product.name.toLocaleLowerCase("fr").includes(normalizedQuery);
      return matchesFilter && matchesQuery;
    });
  }, [products, query, filter, getActive]);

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

  async function toggleProduct(product: MobileProduct) {
    if (pendingId) return;
    const nextActive = !getActive(product);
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

  function renderProduct(product: MobileProduct, archived = false) {
    const isActive = getActive(product);
    const paletteIndex = Math.abs(product.name.charCodeAt(0) || 0) % EMPTY_PALETTE.length;
    const palette = EMPTY_PALETTE[paletteIndex];
    const stockText =
      product.stock <= 0
        ? "Rupture de stock"
        : product.stock <= 2
          ? `Plus que ${product.stock}`
          : `${product.stock} en stock`;

    return (
      <article
        key={product.id}
        className={`relative flex min-w-0 items-center gap-2.5 rounded-[19px] border border-[#0F1E3D]/[0.08] bg-white p-2.5 transition-opacity ${
          !isActive || archived ? "opacity-65" : ""
        }`}
      >
        <Link
          href={`/espace/produits/${product.id}`}
          prefetch={true}
          className="flex min-w-0 flex-1 items-center gap-2.5 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0E7C66]"
        >
          <span
            className="relative flex h-[54px] w-[54px] shrink-0 items-center justify-center overflow-hidden rounded-[15px]"
            style={{ backgroundColor: product.imageUrl ? "#FFFFFF" : palette.background }}
          >
            {product.imageUrl ? (
              <Image
                src={product.imageUrl}
                alt=""
                fill
                sizes="54px"
                unoptimized
                className="object-cover"
              />
            ) : (
              <Package
                size={27}
                strokeWidth={2.4}
                style={{ color: palette.foreground }}
                aria-hidden="true"
              />
            )}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate font-bricolage text-[13px] font-black leading-[1.15] text-[#0F1E3D]">
              {product.name}
            </span>
            <span className="mt-0.5 block truncate font-bricolage text-[13px] font-black leading-tight text-[#0F1E3D]">
              {formatFcfa(product.price)} <span className="text-[9px]">FCFA</span>
            </span>
            <span
              className={`mt-1 block truncate text-[10px] font-semibold leading-none ${
                product.stock <= 2 ? "text-[#C8265A]" : "text-[#0E7C66]"
              }`}
            >
              <span className="mr-1 inline-block h-1.5 w-1.5 rounded-full bg-current align-middle" />
              {product.moderationStatus === "SUSPECT"
                ? "En vérification"
                : product.moderationStatus === "BLOCKED_BY_ADMIN"
                  ? "Désactivé par Jaaymaa"
                  : archived
                    ? "Archivé"
                    : !isActive
                      ? "Masqué"
                      : stockText}
            </span>
          </span>
        </Link>

        {!archived && product.moderationStatus !== "SUSPECT" && product.moderationStatus !== "BLOCKED_BY_ADMIN" && (
          <div ref={menuRef} className="relative flex h-full shrink-0 flex-col items-end justify-between gap-1.5 self-stretch">
            <button
              type="button"
              aria-label={`Actions pour ${product.name}`}
              aria-expanded={openMenuId === product.id}
              onClick={() => setOpenMenuId((current) => current === product.id ? null : product.id)}
              className="flex h-7 w-7 items-center justify-center rounded-full border border-[#0F1E3D]/10 text-[#0F1E3D] transition-colors hover:bg-[#F0EDE8]"
            >
              <Ellipsis size={17} strokeWidth={2.5} />
            </button>

            <button
              type="button"
              role="switch"
              aria-checked={isActive}
              aria-label={`${isActive ? "Masquer" : "Afficher"} ${product.name}`}
              disabled={pendingId === product.id || (counts.active >= limit && !isActive)}
              onClick={() => void toggleProduct(product)}
              className={`relative h-5 w-[35px] shrink-0 rounded-full transition-colors disabled:cursor-not-allowed disabled:opacity-55 ${
                isActive ? "bg-[#0E7C66]" : "bg-[#C9CED8]"
              }`}
            >
              <span
                className={`absolute top-[3px] h-3.5 w-3.5 rounded-full bg-white shadow-sm transition-all duration-200 ${
                  isActive ? "left-[18px]" : "left-[3px]"
                }`}
              />
            </button>

            {openMenuId === product.id && (
              <div
                className="absolute right-2 top-10 z-30 w-36 overflow-hidden rounded-[18px] border border-[#0F1E3D]/10 bg-white p-1.5 shadow-[0_12px_32px_rgba(15,30,61,0.20)]"
              >
                <Link
                  href={`/espace/produits/${product.id}`}
                  prefetch={true}
                  onClick={() => setOpenMenuId(null)}
                  className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs font-bold text-[#0F1E3D] hover:bg-[#F0EDE8]"
                >
                  <Pencil size={14} /> Modifier
                </Link>
                <DuplicateProductButton id={product.id} name={product.name} variant="menu-item" />
                <div className="my-1 border-t border-[#0F1E3D]/[0.08]" />
                <DeleteProductButton id={product.id} name={product.name} variant="menu-item" />
              </div>
            )}
          </div>
        )}
      </article>
    );
  }

  const planLabel = plan === "pro_plus" ? "Pro+" : plan === "pro" ? "Pro" : "gratuit";

  return (
    <section className="relative -mt-2 min-h-[calc(100dvh-3.5rem-env(safe-area-inset-top))] bg-[#0F1E3D] px-4 pb-0 pt-5 text-white md:hidden">
      <div className="mx-auto w-full max-w-[430px]">
        <header className="mb-3">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <h1 className="font-bricolage text-[24px] font-black leading-tight tracking-[-0.02em]">
                Mes produits
              </h1>
              <p className="mt-0.5 text-[11px] font-medium text-[#C3CCE6]">
                {counts.active} produits sur {limit} · plan {planLabel}
              </p>
            </div>
            <Link
              href="/espace/produits/nouveau"
              prefetch={true}
              aria-label="Ajouter un produit"
              className="inline-flex h-9 shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-[#FFC83D] px-3 text-[11px] font-black text-[#0F1E3D] shadow-sm transition-colors hover:bg-[#FFD25D] active:scale-95"
            >
              <Plus size={14} strokeWidth={2.8} />
              Ajouter un produit
            </Link>
          </div>
          <div
            className="mt-2 h-[5px] overflow-hidden rounded-full bg-[#2A3B66]"
            role="progressbar"
            aria-label="Produits actifs utilisés"
            aria-valuemin={0}
            aria-valuemax={limit}
            aria-valuenow={Math.min(counts.active, limit)}
          >
            <span
              className="block h-full rounded-full bg-[#FFC83D]"
              style={{ width: `${Math.min(100, (counts.active / limit) * 100)}%` }}
            />
          </div>
        </header>

        <label className="flex h-[40px] items-center gap-2 rounded-full border border-[#D9DCE3] bg-white px-3 text-[#65708A] focus-within:border-[#0E7C66] focus-within:ring-2 focus-within:ring-[#0E7C66]/15">
          <Search size={17} strokeWidth={2} aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Rechercher dans mes produits"
            aria-label="Rechercher dans mes produits"
            className="min-w-0 flex-1 border-0 bg-transparent p-0 text-xs text-[#0F1E3D] outline-none placeholder:text-[#8A94A9] focus:ring-0"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="Effacer la recherche"
              className="flex h-6 w-6 items-center justify-center rounded-full hover:bg-[#F0EDE8]"
            >
              <X size={14} />
            </button>
          )}
        </label>

        <div className="my-3 flex gap-1.5 overflow-x-auto pb-0.5" role="group" aria-label="Filtrer les produits">
          {FILTERS.map((item) => {
            const selected = filter === item.key;
            return (
              <button
                key={item.key}
                type="button"
                aria-pressed={selected}
                onClick={() => setFilter(item.key)}
                className={`inline-flex h-[27px] shrink-0 items-center gap-1.5 rounded-full border px-3 text-[10px] font-black transition-colors ${
                  selected
                    ? "border-[#FFC83D] bg-[#FFC83D] text-[#0F1E3D]"
                    : "border-[#D4D7DF] bg-white text-[#0F1E3D]"
                }`}
              >
                {item.label}: {counts[item.key]}
              </button>
            );
          })}
        </div>

        {error && (
          <p className="mb-3 rounded-xl border border-[#C8265A]/20 bg-[#C8265A]/10 px-3 py-2 text-xs font-semibold text-[#9E1F49]" role="alert">
            {error}
          </p>
        )}

        {visibleProducts.length > 0 ? (
          <div className="space-y-2">
            {visibleProducts.map((product) => renderProduct(product))}
          </div>
        ) : (
          <div className="rounded-[20px] border border-[#0F1E3D]/[0.08] bg-white px-5 py-9 text-center text-[#0F1E3D]">
            <Package size={28} className="mx-auto text-[#65708A]" />
            <p className="mt-2 font-bricolage text-sm font-black">
              {products.length === 0 ? "Aucun produit pour le moment" : "Aucun produit trouvé"}
            </p>
            <p className="mt-1 text-xs text-[#65708A]">
              {products.length === 0
                ? "Ajoute ton premier produit pour le voir apparaître ici."
                : "Essaie un autre nom ou un autre filtre."}
            </p>
          </div>
        )}

        {moderatedProducts.length > 0 && (
          <details open className="mt-4 rounded-[18px] border border-[#C8265A]/30 bg-[#FFF5F7] px-3.5 py-3">
            <summary className="cursor-pointer list-none text-xs font-black text-[#8C1C41]">
              Produits bloqués / en vérification <span className="text-[#8C1C41]/75">· {moderatedProducts.length}</span>
            </summary>
            <div className="mt-2 space-y-2 border-t border-[#C8265A]/15 pt-2">
              {moderatedProducts.map((product) => (
                <div key={product.id} className="space-y-1">
                  {renderProduct(product, true)}
                  {product.moderationReason && (
                    <p className="px-2 text-[11px] font-semibold text-[#8C1C41]">
                      Motif : {product.moderationReason}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </details>
        )}

        {archivedProducts.length > 0 && (
          <details className="mt-4 rounded-[18px] border border-[#0F1E3D]/[0.08] bg-white px-3.5 py-3">
            <summary className="cursor-pointer list-none text-xs font-black text-[#0F1E3D]">
              Produits archivés <span className="text-[#65708A]">· {archivedProducts.length}</span>
            </summary>
            <div className="mt-2 space-y-2 border-t border-[#0F1E3D]/[0.08] pt-2">
              {archivedProducts.map((product) => renderProduct(product, true))}
            </div>
          </details>
        )}
      </div>
    </section>
  );
}
