"use client";

import { useActionState, useEffect, useState } from "react";
import { JaaymaLoader } from "@/components/JaaymaLoader";
import { createProduct, updateProduct } from "../../actions/product";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { Product } from "@/types/schema";
import ProductImagesUploader from "@/components/ProductImagesUploader";
import ProductOptionsEditor from "@/components/ProductOptionsEditor";
import DeleteProductButton from "./DeleteProductButton";
import ProductDescriptionEditor from "./ProductDescriptionEditor";
import ProductVideoUploader from "@/components/ProductVideoUploader";
import { getImageUrl } from "@/lib/images";
import { formatFcfa } from "@/lib/money";
import { Package } from "lucide-react";

const initialState: { error?: string; success?: boolean } = {};

export default function ProductForm({
  product,
  shopId,
  imageKeys = [],
  photoLimit,
  videoLimit = 0,
  videoKey,
}: {
  product?: Product;
  shopId: string;
  imageKeys?: string[];
  photoLimit: number;
  videoLimit?: number;
  videoKey?: string | null;
}) {
  const router = useRouter();
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [isUploadingVideo, setIsUploadingVideo] = useState(false);
  const [previewImageKeys, setPreviewImageKeys] = useState(imageKeys);
  const [draftName, setDraftName] = useState(product?.name ?? "");
  const [draftPrice, setDraftPrice] = useState(String(product?.price ?? ""));
  const [draftStock, setDraftStock] = useState(String(product?.stock ?? 10));
  const previewImageUrl = previewImageKeys[0] ? getImageUrl(previewImageKeys[0]) : null;
  const variantImages = previewImageKeys.flatMap((key) => {
    const url = getImageUrl(key);
    return url ? [{ key, url }] : [];
  });
  
  const actionToUse = product
    ? updateProduct.bind(null, product.id)
    : createProduct;
    
  const [state, formAction, isPending] = useActionState(actionToUse, initialState);

  useEffect(() => {
    if (state?.success) {
      router.push("/espace/produits");
    }
  }, [state, router]);

  return (
    <div className="mx-auto min-h-screen max-w-xl p-5 pb-24 bg-[#0F1E3D] md:min-h-0 md:bg-transparent md:max-w-6xl md:px-8 md:py-7 xl:max-w-[1400px]">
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
              <p className="mt-0.5 text-xs font-medium text-[#64748B]">Le rendu de ta fiche produit</p>
            </div>
            <span className="rounded-full bg-[#E8F5EF] px-2.5 py-1 text-[10px] font-black text-[#0E7C66]">APERÇU</span>
          </div>
          <div className="grid grid-cols-[1.05fr_0.95fr]">
            <div className="relative aspect-square min-w-0 bg-white">
              {previewImageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={previewImageUrl} alt={draftName || "Aperçu du produit"} className="h-full w-full object-contain" />
              ) : (
                <div className="flex h-full flex-col items-center justify-center gap-2 text-[#94A3B8]">
                  <Package size={34} strokeWidth={1.6} />
                  <span className="text-xs font-semibold">La photo principale apparaîtra ici</span>
                </div>
              )}
            </div>
            <div className="flex min-w-0 flex-col justify-center p-4">
              <p className="line-clamp-3 font-bricolage text-base font-black leading-snug text-[#0F1E3D]">{draftName.trim() || "Nom de l’article"}</p>
              <p className="mt-2 font-bricolage text-lg font-black text-[#C8265A]">{draftPrice.trim() ? formatFcfa(Number(draftPrice)) : "Prix à renseigner"}</p>
              <p className="mt-1 text-xs font-semibold text-[#64748B]">{Number(draftStock) > 0 ? `${draftStock} en stock` : "Rupture de stock"}</p>
              <span className="mt-4 inline-flex min-h-10 items-center justify-center rounded-xl bg-[#FFC83D] px-3 text-center text-xs font-black text-[#0F1E3D]">Ajouter au panier</span>
            </div>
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
                onChange={(event) => setDraftStock(event.target.value)}
                placeholder="10"
                className="w-full px-4 py-3.5 rounded-2xl text-sm font-bold outline-none border-[2.5px] border-ink bg-[#FFFBF2] text-[#0F1E3D] focus:border-sun placeholder:text-[#8D98AF] placeholder:font-normal md:rounded-xl md:border md:border-[#CBD5E1] md:bg-white md:focus:border-[#0F1E3D]"
              />
            </div>
          </div>

          <ProductDescriptionEditor initialValue={product?.description || ""} desktopCompact />
        </div>

        {/*  OPTIONS & VARIANTES (Shopify style)  */}
        <ProductOptionsEditor initialOptionsJson={product?.optionsJson} availableImages={variantImages} />

        {/*  TOGGLE  */}
        <div className="pt-2">
          <div className="flex items-center justify-between md:rounded-xl md:border md:border-[#E2E8F0] md:bg-[#F8FAFC] md:p-4">
            <span className="text-[15px] font-bold text-white md:text-[#0F1E3D]">Produit visible</span>
            <label className="relative inline-block w-11 h-6">
              <input
                type="checkbox"
                name="isActive"
                defaultChecked={product ? product.isActive : true}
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
            disabled={isPending || isUploadingImage || isUploadingVideo}
            className="w-full py-4 rounded-full font-bold text-[15px] border-[2.5px] border-ink bg-[#FFC83D] text-[#0F1E3D] shadow-[4px_4px_0_#0F1E3D] flex items-center justify-center gap-2 active:scale-95 transition-all disabled:opacity-60 md:rounded-xl md:border md:border-ink/10 md:shadow-sm md:hover:bg-[#ffd25d]"
          >
            {isUploadingImage ? (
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
