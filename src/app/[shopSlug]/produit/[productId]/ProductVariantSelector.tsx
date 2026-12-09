"use client";

import { useState } from "react";
import type { ProductOption } from "@/types/schema";
import { formatFcfa } from "@/lib/money";
import {
  getProductOptionValueImageUrl,
  resolveProductColorSwatch,
} from "@/lib/product-variants";

interface ProductVariantSelectorProps {
  options: ProductOption[];
  selectedOptions: Record<string, string>;
  basePrice: number;
  rawImages: string[];
  productImageKeys: string[];
  onSelectOption: (optionName: string, value: string) => void;
}

const COLOR_OPTION_NAME_RE = /couleur|coloris|color|teinte|finition/i;
const MAX_COLLAPSED_RICH = 8;
const MAX_COLLAPSED_SIMPLE = 10;

function getVisibleValues(
  values: string[],
  selectedValue: string | undefined,
  limit: number,
  isExpanded: boolean
): { visible: string[]; hiddenCount: number } {
  if (isExpanded || values.length <= limit) {
    return { visible: values, hiddenCount: 0 };
  }

  const slice = values.slice(0, limit);
  if (selectedValue && !slice.includes(selectedValue)) {
    const selectedIndex = values.indexOf(selectedValue);
    if (selectedIndex >= limit) {
      return {
        visible: [...values.slice(0, limit - 1), selectedValue],
        hiddenCount: values.length - limit,
      };
    }
  }

  return { visible: slice, hiddenCount: values.length - limit };
}

/**
 * Compact, swatch-aware product variant selector.
 * Renders color variants as photo swatches (when linked) or color-dot pills,
 * and caps long option lists to avoid vertical stretching on the product page.
 */
export default function ProductVariantSelector({
  options,
  selectedOptions,
  basePrice,
  rawImages,
  productImageKeys,
  onSelectOption,
}: ProductVariantSelectorProps) {
  const [expandedOptions, setExpandedOptions] = useState<Record<string, boolean>>({});

  if (options.length === 0) return null;

  const toggleExpanded = (optionName: string) => {
    setExpandedOptions((prev) => ({ ...prev, [optionName]: !prev[optionName] }));
  };

  return (
    <div className="rounded-2xl border border-[#0F1E3D]/12 bg-white p-3.5 shadow-sm lg:rounded-none lg:border-0 lg:border-t lg:border-[#0F1E3D]/10 lg:bg-transparent lg:p-0 lg:pt-3 lg:shadow-none">
      <div className="space-y-3">
        {options.map((opt) => {
          const selectedValue = selectedOptions[opt.name];
          const isColorOption = COLOR_OPTION_NAME_RE.test(opt.name);
          const hasPriceMap = opt.priceByValue !== undefined;

          const resolvedImageUrls = opt.values.map((val) =>
            opt.imageByValue
              ? getProductOptionValueImageUrl(
                  opt.imageByValue[val],
                  rawImages,
                  productImageKeys
                )
              : null
          );
          const hasImageLinks = resolvedImageUrls.some(Boolean);
          const usePhotoSwatches = isColorOption && hasImageLinks && !hasPriceMap;
          const useColorDotPills = isColorOption && !hasImageLinks && !hasPriceMap;

          const collapseLimit =
            hasImageLinks || hasPriceMap ? MAX_COLLAPSED_RICH : MAX_COLLAPSED_SIMPLE;
          const isExpanded = Boolean(expandedOptions[opt.name]);
          const { visible, hiddenCount } = getVisibleValues(
            opt.values,
            selectedValue,
            collapseLimit,
            isExpanded
          );
          const canToggleCollapse = opt.values.length > collapseLimit;

          return (
            <div key={opt.name}>
              <div className="mb-1.5 flex items-baseline justify-between gap-2">
                <p className="min-w-0 truncate text-xs font-semibold text-[#5B6785]">
                  <span>{opt.name}</span>
                  <span className="mx-1.5 text-[#0F1E3D]/25">·</span>
                  <span className="font-black text-[#0F1E3D]">
                    {selectedValue || "À choisir"}
                  </span>
                </p>

                {canToggleCollapse && (
                  <button
                    type="button"
                    onClick={() => toggleExpanded(opt.name)}
                    className="shrink-0 text-[11px] font-bold text-[#0E7C66] hover:underline"
                  >
                    {isExpanded ? "Réduire" : `Voir tout (${opt.values.length})`}
                  </button>
                )}
              </div>

              {usePhotoSwatches ? (
                <div className="flex flex-wrap items-center gap-2">
                  {visible.map((val, idx) => {
                    const isSelected = selectedValue === val;
                    const valueIndex = opt.values.indexOf(val);
                    const imgUrl = valueIndex >= 0 ? resolvedImageUrls[valueIndex] : null;
                    const swatchBg = resolveProductColorSwatch(val);

                    return (
                      <button
                        key={`${val}-${idx}`}
                        type="button"
                        title={val}
                        aria-label={`${opt.name} : ${val}`}
                        aria-pressed={isSelected}
                        onClick={() => onSelectOption(opt.name, val)}
                        className={`relative h-12 w-12 shrink-0 overflow-hidden rounded-xl border-2 bg-white p-0.5 transition-all active:scale-95 sm:h-11 sm:w-11 ${
                          isSelected
                            ? "border-[#0F1E3D] ring-2 ring-[#FFC83D] shadow-sm"
                            : "border-[#0F1E3D]/15 opacity-80 hover:border-[#0F1E3D]/45 hover:opacity-100"
                        }`}
                      >
                        {imgUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={imgUrl}
                            alt={val}
                            className="h-full w-full rounded-[8px] object-contain"
                          />
                        ) : swatchBg ? (
                          <span
                            className="block h-full w-full rounded-[8px] border border-[#0F1E3D]/10"
                            style={{ background: swatchBg }}
                          />
                        ) : (
                          <span className="flex h-full w-full items-center justify-center rounded-[8px] bg-[#FFFBF2] px-1 text-[9px] font-black leading-tight text-[#0F1E3D]">
                            {val.slice(0, 4)}
                          </span>
                        )}
                      </button>
                    );
                  })}

                  {!isExpanded && hiddenCount > 0 && (
                    <button
                      type="button"
                      onClick={() => toggleExpanded(opt.name)}
                      aria-label={`Afficher ${hiddenCount} autres options pour ${opt.name}`}
                      className="flex h-12 min-w-[2.75rem] items-center justify-center rounded-xl border border-dashed border-[#0F1E3D]/25 bg-[#FFFBF2] px-2 text-xs font-black text-[#0F1E3D] transition-colors hover:border-[#0F1E3D] sm:h-11"
                    >
                      +{hiddenCount}
                    </button>
                  )}
                </div>
              ) : useColorDotPills ? (
                <div className="flex flex-wrap items-center gap-1.5">
                  {visible.map((val, idx) => {
                    const isSelected = selectedValue === val;
                    const swatchBg = resolveProductColorSwatch(val);

                    return (
                      <button
                        key={`${val}-${idx}`}
                        type="button"
                        aria-pressed={isSelected}
                        onClick={() => onSelectOption(opt.name, val)}
                        className={`inline-flex h-8 max-w-full items-center gap-1.5 rounded-full border px-3 text-xs font-bold transition-all active:scale-95 ${
                          isSelected
                            ? "border-[#0F1E3D] bg-[#FFF5D6] text-[#0F1E3D] ring-1 ring-[#0F1E3D]"
                            : "border-[#0F1E3D]/15 bg-white text-[#0F1E3D] hover:border-[#0F1E3D]/45"
                        }`}
                      >
                        {swatchBg && (
                          <span
                            aria-hidden="true"
                            className="h-3.5 w-3.5 shrink-0 rounded-full border border-[#0F1E3D]/20"
                            style={{ background: swatchBg }}
                          />
                        )}
                        <span className="truncate">{val}</span>
                      </button>
                    );
                  })}

                  {!isExpanded && hiddenCount > 0 && (
                    <button
                      type="button"
                      onClick={() => toggleExpanded(opt.name)}
                      className="inline-flex h-8 items-center rounded-full border border-dashed border-[#0F1E3D]/25 bg-[#FFFBF2] px-2.5 text-xs font-black text-[#0F1E3D] transition-colors hover:border-[#0F1E3D]"
                    >
                      +{hiddenCount}
                    </button>
                  )}
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-1.5">
                  {visible.map((val, idx) => {
                    const isSelected = selectedValue === val;
                    const valueIndex = opt.values.indexOf(val);
                    const imgUrl = valueIndex >= 0 ? resolvedImageUrls[valueIndex] : null;
                    const resolvedPrice = hasPriceMap
                      ? (opt.priceByValue?.[val] ?? basePrice)
                      : undefined;

                    if (resolvedPrice !== undefined) {
                      return (
                        <button
                          key={`${val}-${idx}`}
                          type="button"
                          aria-pressed={isSelected}
                          onClick={() => onSelectOption(opt.name, val)}
                          className={`inline-flex max-w-full items-center gap-2 rounded-xl border px-3 py-1.5 text-left transition-all active:scale-[0.98] ${
                            isSelected
                              ? "border-[#0F1E3D] bg-[#FFF5D6] text-[#0F1E3D] ring-1 ring-[#0F1E3D]"
                              : "border-[#0F1E3D]/15 bg-white text-[#0F1E3D] hover:border-[#0F1E3D]/45"
                          }`}
                        >
                          {imgUrl && (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={imgUrl}
                              alt=""
                              className="h-6 w-6 shrink-0 rounded-md object-contain"
                            />
                          )}
                          <span className="min-w-0">
                            <span className="block truncate text-xs font-extrabold leading-tight">
                              {val}
                            </span>
                            <span
                              className={`mt-0.5 block truncate text-[10px] font-semibold leading-tight ${
                                isSelected ? "text-[#0F1E3D]/80" : "text-[#5B6785]"
                              }`}
                            >
                              {formatFcfa(resolvedPrice)}
                            </span>
                          </span>
                        </button>
                      );
                    }

                    return (
                      <button
                        key={`${val}-${idx}`}
                        type="button"
                        aria-pressed={isSelected}
                        onClick={() => onSelectOption(opt.name, val)}
                        className={`inline-flex h-8 min-w-[2.5rem] max-w-full items-center justify-center gap-1.5 rounded-lg border px-2.5 text-xs font-bold transition-all active:scale-95 ${
                          isSelected
                            ? "border-[#0F1E3D] bg-[#FFF5D6] text-[#0F1E3D] ring-1 ring-[#0F1E3D]"
                            : "border-[#0F1E3D]/15 bg-white text-[#0F1E3D] hover:border-[#0F1E3D]/45"
                        }`}
                      >
                        {imgUrl && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={imgUrl}
                            alt=""
                            className="h-5 w-5 shrink-0 rounded object-contain"
                          />
                        )}
                        <span className="truncate">{val}</span>
                      </button>
                    );
                  })}

                  {!isExpanded && hiddenCount > 0 && (
                    <button
                      type="button"
                      onClick={() => toggleExpanded(opt.name)}
                      className={`inline-flex items-center justify-center rounded-xl border border-dashed border-[#0F1E3D]/25 bg-[#FFFBF2] px-2.5 text-xs font-black text-[#0F1E3D] transition-colors hover:border-[#0F1E3D] ${
                        hasPriceMap ? "min-h-[40px]" : "h-8 rounded-lg"
                      }`}
                    >
                      +{hiddenCount}
                    </button>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
