"use client";

import { useState } from "react";
import type { ChangeEvent } from "react";
import { X, Camera, ImagePlus } from "lucide-react";
import { JaaymaLoader } from "@/components/JaaymaLoader";
import { getImageUrl } from "@/lib/images";
import { uploadImageFile } from "@/lib/upload-client";

export default function ProductImagesUploader({
  currentKeys = [],
  maxImages,
  shopId,
  onUploadingChange,
  onImagesChange,
}: {
  currentKeys?: string[];
  maxImages: number;
  shopId: string;
  onUploadingChange?: (isUploading: boolean) => void;
  onImagesChange?: (keys: string[]) => void;
}) {
  const [keys, setKeys] = useState<string[]>(currentKeys.filter(Boolean));
  const [previews, setPreviews] = useState<Record<number, string>>({});
  const [uploadingIndex, setUploadingIndex] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || keys.length >= maxImages) return;

    const slot = keys.length;
    const localUrl = URL.createObjectURL(file);
    setPreviews((prev) => ({ ...prev, [slot]: localUrl }));
    setError(null);
    setUploadingIndex(slot);
    onUploadingChange?.(true);

    try {
      const result = await uploadImageFile(file, "products", shopId);
      if (result.error || !result.key) {
        setError(result.error || "Erreur lors de l'upload.");
        setPreviews((prev) => {
          const next = { ...prev };
          delete next[slot];
          return next;
        });
      } else {
        setKeys((prev) => [...prev, result.key!]);
        onImagesChange?.([...keys, result.key]);
      }
    } finally {
      setUploadingIndex(null);
      onUploadingChange?.(false);
    }
  }

  function handleRemove(index: number) {
    const nextKeys = keys.filter((_, i) => i !== index);
    setKeys(nextKeys);
    onImagesChange?.(nextKeys);
    setPreviews({});
  }

  const hasAddSlot = keys.length < maxImages && uploadingIndex === null;
  const emptySlotsCount = Math.max(
    0,
    maxImages - keys.length - (uploadingIndex !== null ? 1 : 0) - (hasAddSlot ? 1 : 0)
  );

  return (
    <div>
      <div className="flex items-center justify-between mb-3">
        <p className="text-xs font-bold text-[#C3CCE6] md:text-[#334155]">
          Photos de l&apos;article ({keys.length}/{maxImages})
        </p>
        <span className="text-[11px] font-semibold text-[#8991A4] md:text-[#64748B]">
          {keys.length > maxImages
            ? `${keys.length} photo(s) déjà enregistrée(s) · limite du forfait : ${maxImages}`
            : keys.length === 0
              ? "Au moins 1 photo recommandée"
              : `${maxImages - keys.length} emplacement(s) libre(s)`}
        </span>
      </div>

      <div className="flex gap-3.5 overflow-x-auto pb-2 no-scrollbar md:grid md:grid-cols-3 md:gap-3 md:overflow-visible md:pb-0">
        {/* Images existantes */}
        {keys.map((key, index) => {
          const src = previews[index] || getImageUrl(key);
          return (
            <div
              key={`${key}-${index}`}
              className="relative h-24 w-24 shrink-0 overflow-hidden rounded-2xl border-[2.5px] border-ink bg-white shadow-[3px_3px_0_#0F1E3D] md:h-[104px] md:w-full md:rounded-xl md:border md:border-[#CBD5E1] md:shadow-none"
            >
              {src ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={src}
                  alt={`Photo ${index + 1}`}
                  className="w-full h-full object-cover"
                />
              ) : null}
              {index === 0 && (
                <span className="absolute bottom-1 left-1 z-[2] px-1.5 py-0.5 rounded text-[9px] font-black bg-sun text-ink border border-ink">
                  Principale
                </span>
              )}
              <button
                type="button"
                onClick={() => handleRemove(index)}
                className="absolute top-1.5 right-1.5 z-[2] w-6 h-6 rounded-full bg-[#FFFBF2] border-[1.5px] border-ink flex items-center justify-center shadow-sm hover:bg-[#F6C3D2] transition-colors"
                aria-label="Supprimer la photo"
              >
                <X className="w-3.5 h-3.5 text-hibiscus" strokeWidth={2.5} />
              </button>
            </div>
          );
        })}

        {/* Slot en cours d'upload */}
        {uploadingIndex !== null && (
          <div
            className="flex h-24 w-24 shrink-0 flex-col items-center justify-center gap-1.5 rounded-2xl border-[2.5px] border-ink shadow-[3px_3px_0_#0F1E3D] md:h-[104px] md:w-full md:rounded-xl md:border md:shadow-none"
            style={{ backgroundColor: "#FFC83D" }}
          >
            <JaaymaLoader size={40} />
            <span className="text-[10px] font-black text-ink">Envoi...</span>
          </div>
        )}

        {/* Slot Ajouter */}
        {hasAddSlot && (
          <label
            className="relative flex h-24 w-24 shrink-0 cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl border-[2.5px] border-ink shadow-[3px_3px_0_#0F1E3D] transition-transform active:scale-95 md:h-[104px] md:w-full md:rounded-xl md:border md:shadow-none"
            style={{ backgroundColor: "#FFC83D" }}
          >
            <Camera className="w-6 h-6 text-ink stroke-[2.4]" />
            <span className="text-[11px] font-black text-ink leading-none">Ajouter</span>
            <input
              type="file"
              accept="image/*"
              className="absolute inset-0 z-[1] h-full w-full cursor-pointer opacity-0"
              onChange={handleFileChange}
              aria-label="Ajouter une photo produit"
            />
          </label>
        )}

        {/* Emplacements libres interactifs et élégants */}
        {Array.from({ length: emptySlotsCount }).map((_, i) => {
          const slotNumber = keys.length + 2 + i;
          return (
            <label
              key={`empty-${i}`}
              className="group relative flex h-24 w-24 shrink-0 cursor-pointer flex-col items-center justify-center gap-1.5 rounded-2xl border-2 border-dashed border-white/25 bg-[#16264D]/50 shadow-sm transition-all hover:border-[#FFC83D]/70 hover:bg-[#1B2E5C] active:scale-95 md:h-[104px] md:w-full md:rounded-xl md:border-[#CBD5E1] md:bg-[#F8FAFC] md:shadow-none md:hover:border-[#0F1E3D]/40 md:hover:bg-[#F1F5F9]"
              title={`Ajouter la photo ${slotNumber}`}
            >
              <div className="w-7 h-7 rounded-full bg-white/10 group-hover:bg-[#FFC83D]/20 flex items-center justify-center transition-colors md:bg-white md:border md:border-[#E2E8F0]">
                <ImagePlus className="w-4 h-4 text-[#C3CCE6] group-hover:text-[#FFC83D] md:text-[#475569] md:group-hover:text-[#0F1E3D] transition-colors" />
              </div>
              <span className="text-[10px] font-bold text-[#C3CCE6] group-hover:text-[#FFC83D] md:text-[#475569] md:group-hover:text-[#0F1E3D] transition-colors">
                Photo {slotNumber}
              </span>
              <input
                type="file"
                accept="image/*"
                className="absolute inset-0 z-[1] h-full w-full cursor-pointer opacity-0"
                onChange={handleFileChange}
                aria-label={`Ajouter la photo ${slotNumber}`}
              />
            </label>
          );
        })}
      </div>

      {error && <p className="mt-2 text-sm font-semibold text-hibiscus">{error}</p>}

      {keys.map((key) => (
        <input key={key} type="hidden" name="imageKeys" value={key} />
      ))}
    </div>
  );
}
