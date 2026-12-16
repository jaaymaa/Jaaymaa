"use client";

import { useActionState, useEffect, useState } from "react";
import { JaaymaLoader } from "@/components/JaaymaLoader";
import { createProduct, updateProduct, type ProductFormActionState } from "../../actions/product";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { Product } from "@/types/schema";
import ProductImagesUploader from "@/components/ProductImagesUploader";
import ProductOptionsEditor from "@/components/ProductOptionsEditor";
import DeleteProductButton from "./DeleteProductButton";
import ProductDescriptionEditor from "./ProductDescriptionEditor";
import ProductVideoUploader from "@/components/ProductVideoUploader";
import { getImageUrl } from "@/lib/images";
import ShopProductCard from "@/components/ShopProductCard";
import ProductImageFrame, { WAX_PATTERNS } from "@/components/ProductImageFrame";
import { Plus } from "lucide-react";
import { DEFAULT_SHOP_THEME, getShopThemeForeground, isValidShopThemeColor } from "@/lib/shop-theme";

const initialState: ProductFormActionState = {};

export default function ProductForm({
  product,
  shopId,
  imageKeys = [],
  photoLimit,
  videoLimit = 0,
  videoKey,
  themeColor,
}: {
  product?: Product;
  shopId: string;
  imageKeys?: string[];
  photoLimit: number;
  videoLimit?: number;
  videoKey?: string | null;
  themeColor?: string | null;
}) {
  const router = useRouter();
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [isUploadingVideo, setIsUploadingVideo] = useState(false);
  const [previewImageKeys, setPreviewImageKeys] = useState(imageKeys);
  const [draftName, setDraftName] = useState(product?.name ?? "");
  const [draftPrice, setDraftPrice] = useState(String(product?.price ?? ""));
  const [draftOptionsJson, setDraftOptionsJson] = useState(product?.optionsJson ?? "");
  const previewImageUrl = previewImageKeys[0] ? getImageUrl(previewImageKeys[0]) : null;
  const previewThemeColor = isValidShopThemeColor(themeColor) ? themeColor : DEFAULT_SHOP_THEME;
  const previewThemeForeground = getShopThemeForeground(previewThemeColor);
  const previewProduct = {
    id: product?.id ?? "product-preview",
    name: draftName.trim() || "Nom de l’article",
    price: Number(draftPrice) || 0,
    optionsJson: draftOptionsJson || null,
    imageUrl: previewImageUrl,
  };
  const variantImages = previewImageKeys.flatMap((key) => {
    const url = getImageUrl(key);
    return url ? [{ key, url }] : [];
  });
  
  const isModeratedLock =
    product?.moderationStatus === "SUSPECT" || product?.moderationStatus === "BLOCKED_BY_ADMIN";
  const isSuspectLock = product?.moderationStatus === "SUSPECT";

  const actionToUse = product
    ? updateProduct.bind(null, product.id)
    : createProduct;
    
  const [state, formAction, isPending] = useActionState(actionToUse, initialState);

  useEffect(() => {
    if (state?.success) {
      if (state.flaggedSuspect) {
        const params = new URLSearchParams({ flagged: "1" });
        if (state.moderationReason) params.set("reason", state.moderationReason);
        router.push(`/espace/produits?${params.toString()}`);
      } else {
        router.push("/espace/produits");
      }
    }
  }, [state, router]);

  return (
    <div className="mx-auto min-h-screen max-w-xl px-5 pb-0 pt-5 bg-[#0F1E3D] md:min-h-0 md:bg-transparent md:max-w-6xl md:px-8 md:py-7 xl:max-w-[1400px]">
      {/*  HEADER  */}
      <div className="flex items-center gap-3 mb-8 mt-2 md:mt-0 md:mb-6">
        <Link 
          href="/espace/produits"
          className="w-10 h-10 rounded-full bg-white flex items-center justify-center shrink-0 border-[2.5px] border-ink active:scale-95 transition-all md:border md:border-[#CBD5E1] md:shadow-sm md:hover:bg-[#F8FAFC]"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#0F1E3D" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
            <path d="M15 18l-6-6 6-6" />
          </svg>
        </Link>
        <h1 className="mt-1 font-bricolage text-[1.75rem] font-black leading-none tracking-tight text-[#FFC83D]">
          {product ? "Modifier le produit" : "Ajouter un produit"}
        </h1>
      </div>

      {isModeratedLock && (
        <div
          role="alert"
          className="mb-6 rounded-2xl border-2 border-[#C8265A] bg-[#FFF5F7] p-4 text-sm text-[#8C1C41] shadow-sm"
        >
          <p className="font-bricolage text-base font-black">
            {isSuspectLock
              ? "Produit en cours de vérification"
              : "Produit désactivé par l’administration"}
          </p>
          <p className="mt-1 font-medium">
            {isSuspectLock
              ? "Ce produit a été détecté comme suspect lors de la publication. Il reste masqué tant que l’équipe Jaaymaa ne l’a pas validé."
              : "Ce produit a été désactivé par l’administration Jaaymaa. Il ne peut plus être réactivé depuis votre espace vendeur."}
          </p>
          {product?.moderationReason && (
            <p className="mt-2 rounded-xl bg-white/80 px-3 py-2 text-xs font-bold text-[#0F1E3D]">
              Motif : {product.moderationReason}
            </p>
          )}
        </div>
      )}

      <form action={formAction} className="space-y-6 md:grid md:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)] md:items-start md:gap-8 md:space-y-0">
        <div className="space-y-6 md:space-y-5 md:rounded-2xl md:border md:border-[#E2E8F0] md:bg-white md:p-6 md:shadow-sm">
        <ProductImagesUploader shopId={shopId} currentKeys={imageKeys} maxImages={photoLimit} onUploadingChange={setIsUploadingImage} onImagesChange={setPreviewImageKeys} />
        {videoLimit >= 1 && (
          <div className="mt-5 md:border-t md:border-[#F1F5F9] md:pt-5">
            <ProductVideoUploader shopId={shopId} currentKey={videoKey} onUploadingChange={setIsUploadingVideo} />
          </div>
        )}
        <section className="hidden overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-sm md:block" aria-label="Aperçu du produit">
          <div className="flex items-center justify-between gap-3 border-b border-[#E2E8F0] px-4 py-3">
            <div>
              <p className="text-[10px] font-black uppercase tracking-[0.12em] text-[#C8265A]">Aperçu en boutique</p>
              <p className="mt-0.5 text-xs font-medium text-[#64748B]">La carte telle qu’elle apparaît en boutique</p>
            </div>
            <span className="rounded-full bg-[#E8F5EF] px-2.5 py-1 text-[10px] font-black text-[#0E7C66]">APERÇU</span>
          </div>
          <div className="p-4">
            <ShopProductCard
              product={previewProduct}
              wax={WAX_PATTERNS[0]}
              className="mx-auto w-full max-w-[320px]"
              action={(
                <span
                  aria-hidden="true"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#0F1E3D]/20 shadow-sm"
                  style={{ backgroundColor: previewThemeColor, color: previewThemeForeground }}
                >
                  <Plus size={15} strokeWidth={2.8} />
                </span>
              )}
            />
          </div>
        </section>
        </div>

        <div className="space-y-6 md:space-y-5 md:rounded-2xl md:border md:border-[#E2E8F0] md:bg-white md:p-6 md:shadow-sm">
        {/*  INFOS PRODUIT  */}
        <div className="space-y-4 pt-4 md:pt-0">
          <div>
            <label htmlFor="name" className="block text-xs font-bold mb-1.5 text-[#C3CCE6] md:text-[#334155]">Nom de l&apos;article</label>
            <input
              type="text"
              id="name"
              name="name"
              required
              defaultValue={product?.name || ""}
              onChange={(event) => setDraftName(event.target.value)}
              placeholder="Ex: Robe Wax"
              className="w-full px-4 py-3.5 rounded-2xl text-sm font-bold outline-none border-[2.5px] border-ink bg-[#FFFBF2] text-[#0F1E3D] focus:border-sun placeholder:text-[#8D98AF] placeholder:font-normal md:rounded-xl md:border md:border-[#CBD5E1] md:bg-white md:focus:border-[#0F1E3D]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="price" className="block text-xs font-bold mb-1.5 text-[#C3CCE6] md:text-[#334155]">Prix de vente (FCFA)</label>
              <input
                type="number"
                id="price"
                name="price"
                required
                min="0"
                step="100"
                defaultValue={product?.price ?? ""}
                onChange={(event) => setDraftPrice(event.target.value)}
                placeholder="15000"
                className="w-full px-4 py-3.5 rounded-2xl text-sm font-bold outline-none border-[2.5px] border-ink bg-[#FFFBF2] text-[#0F1E3D] focus:border-sun placeholder:text-[#8D98AF] placeholder:font-normal md:rounded-xl md:border md:border-[#CBD5E1] md:bg-white md:focus:border-[#0F1E3D]"
              />
            </div>

            <div>
              <label htmlFor="stock" className="block text-xs font-bold mb-1.5 text-[#C3CCE6] md:text-[#334155]">Quantité en stock</label>
              <input
                type="number"
                id="stock"
                name="stock"
                min="0"
                step="1"
                defaultValue={product?.stock ?? 10}
                placeholder="10"
                className="w-full px-4 py-3.5 rounded-2xl text-sm font-bold outline-none border-[2.5px] border-ink bg-[#FFFBF2] text-[#0F1E3D] focus:border-sun placeholder:text-[#8D98AF] placeholder:font-normal md:rounded-xl md:border md:border-[#CBD5E1] md:bg-white md:focus:border-[#0F1E3D]"
              />
            </div>
          </div>

          <ProductDescriptionEditor initialValue={product?.description || ""} desktopCompact />
        </div>

        {/*  OPTIONS & VARIANTES (Shopify style)  */}
        <ProductOptionsEditor
          initialOptionsJson={product?.optionsJson}
          availableImages={variantImages}
          onOptionsJsonChange={setDraftOptionsJson}
        />

        {/*  TOGGLE  */}
        <div className="pt-2">
          <div className="flex items-center justify-between md:rounded-xl md:border md:border-[#E2E8F0] md:bg-[#F8FAFC] md:p-4">
            <div>
              <span className="text-[15px] font-bold text-white md:text-[#0F1E3D]">Produit visible</span>
              {isModeratedLock && (
                <p className="mt-0.5 text-xs font-semibold text-[#FCA5A5] md:text-[#C8265A]">
                  {isSuspectLock
                    ? "En attente de validation admin"
                    : "Désactivé par l’administration"}
                </p>
              )}
            </div>
            <label className={`relative inline-block w-11 h-6 ${isModeratedLock ? "cursor-not-allowed opacity-50" : ""}`}>
              <input
                type="checkbox"
                name="isActive"
                disabled={isModeratedLock}
                defaultChecked={isModeratedLock ? false : product ? product.isActive : true}
                className="peer sr-only"
              />
              <div className="w-11 h-6 rounded-full peer-checked:bg-[#0E7C66] bg-[#3A4A75] md:bg-[#CBD5E1] transition-colors"></div>
              <div className="absolute left-[4px] top-[4px] w-4 h-4 rounded-full bg-white transition-all peer-checked:left-[22px]"></div>
            </label>
          </div>
        </div>

        {/*  MESSAGES  */}
        {state?.error && (
          <div className="p-4 rounded-xl border-[2px] md:border text-sm font-bold mt-4" style={{ backgroundColor: "rgba(200,38,90,0.1)", borderColor: "#C8265A", color: "#C8265A" }}>
            {state.error}
          </div>
        )}

        {/*  BOUTON  */}
        <div className="pt-8 md:pt-2 space-y-3">
          <button
            type="submit"
            disabled={isPending || isUploadingImage || isUploadingVideo || isModeratedLock}
            className="w-full py-4 rounded-full font-bold text-[15px] border-[2.5px] border-ink bg-[#FFC83D] text-[#0F1E3D] shadow-[4px_4px_0_#0F1E3D] flex items-center justify-center gap-2 active:scale-95 transition-all disabled:opacity-60 md:rounded-xl md:border md:border-ink/10 md:shadow-sm md:hover:bg-[#ffd25d]"
          >
            {isModeratedLock ? (
              <span>{isSuspectLock ? "En attente de vérification" : "Désactivé par l’administration"}</span>
            ) : isUploadingImage ? (
              <>
                <JaaymaLoader variant="mini-ink" size={32} />
                <span>Téléversement de la photo...</span>
              </>
            ) : isUploadingVideo ? (
              <>
                <JaaymaLoader variant="mini-ink" size={32} />
                <span>Téléversement de la vidéo...</span>
              </>
            ) : isPending ? (
              <>
                <JaaymaLoader variant="mini-ink" size={32} />
                <span>Enregistrement en cours...</span>
              </>
            ) : (
              product ? "Enregistrer les modifications" : "Ajouter au catalogue"
            )}
          </button>

          {product && (
            <div className="pt-2">
              <DeleteProductButton
                id={product.id}
                name={product.name}
                redirectTo="/espace/produits"
                variant="button"
              />
            </div>
          )}
        </div>
        </div>
      </form>
    </div>
  );
}
