"use client";

import { useEffect, useRef, useState } from "react";
import { Plus, Trash2, X, SlidersHorizontal, AlertCircle } from "lucide-react";
import type { ProductOption } from "@/types/schema";
import { parseProductOptionsJson } from "@/lib/product-variants";
import { DEFAULT_PRODUCT_IMAGE_KEY } from "@/lib/product-variants";

const STANDARD_PRESETS = [
  {
    label: "Tailles",
    name: "Taille",
    values: ["XS", "S", "M", "L", "XL", "XXL"],
  },
  {
    label: "Pointures",
    name: "Pointure",
    values: ["38", "39", "40", "41", "42", "43", "44"],
  },
  {
    label: "Couleurs",
    name: "Couleur",
    values: ["Noir", "Blanc", "Bleu", "Rouge", "Vert", "Jaune"],
  },
];

interface ProductOptionsEditorProps {
  initialOptionsJson?: string | null;
  availableImages?: Array<{ key: string; url: string }>;
  onOptionsJsonChange?: (value: string) => void;
}

export default function ProductOptionsEditor({
  initialOptionsJson,
  availableImages = [],
  onOptionsJsonChange,
}: ProductOptionsEditorProps) {
  const [options, setOptions] = useState<ProductOption[]>(() => parseProductOptionsJson(initialOptionsJson));

  const [newValueInputs, setNewValueInputs] = useState<Record<number, string>>({});
  const [customNameInput, setCustomNameInput] = useState("");
  const [showAddCustom, setShowAddCustom] = useState(false);
  // Ref pour les inputs de valeur (non utilisé directement mais garde le DOM)
  const inputRefs = useRef<Record<number, HTMLInputElement | null>>({});

  // Fusionne les valeurs en attente dans les inputs avec les options existantes
  const computeValidOptionsJson = () => {
    const merged = options.map((opt, idx) => {
      const pending = (newValueInputs[idx] || "").trim();
      const newItems = pending ? pending.split(/[,;]+/).map((s) => s.trim()).filter(Boolean) : [];
      const combined = [...opt.values];
      for (const item of newItems) {
        if (!combined.includes(item)) combined.push(item);
      }
      const imageByValue = opt.imageByValue === undefined
        ? undefined
        : Object.fromEntries(Object.entries(opt.imageByValue).filter(([value, key]) =>
            combined.includes(value) && availableImages.some((image) => image.key === key)
          ));
      return { ...opt, values: combined, ...(imageByValue === undefined ? {} : { imageByValue }) };
    });
    const valid = merged.filter((o) => o.name.trim() && o.values.length > 0);
    return valid.length > 0 ? JSON.stringify(valid) : "";
  };

  const jsonValue = computeValidOptionsJson();
  const hasPendingValues = Object.values(newValueInputs).some((v) => v.trim());

  useEffect(() => {
    onOptionsJsonChange?.(jsonValue);
  }, [jsonValue, onOptionsJsonChange]);

  const addPreset = (preset: { name: string; values: string[] }) => {
    setOptions((prev) => {
      const existing = prev.find(
        (o) => o.name.toLowerCase() === preset.name.toLowerCase()
      );
      if (existing) return prev;
      return [...prev, { name: preset.name, values: [...preset.values] }];
    });
  };

  const addCustomOption = () => {
    const trimmed = customNameInput.trim();
    if (!trimmed) return;
    setOptions((prev) => {
      const existing = prev.find(
        (o) => o.name.toLowerCase() === trimmed.toLowerCase()
      );
      if (existing) return prev;
      return [...prev, { name: trimmed, values: [] }];
    });
    setCustomNameInput("");
    setShowAddCustom(false);
  };

  const removeOption = (index: number) => {
    setOptions((prev) => prev.filter((_, i) => i !== index));
  };

  const addValueToOption = (optionIndex: number) => {
    const raw = newValueInputs[optionIndex] || "";
    if (!raw.trim()) return;

    const newItems = raw
      .split(/[,;]+/)
      .map((s) => s.trim())
      .filter(Boolean);

    if (newItems.length === 0) return;

    setOptions((prev) => {
      const next = [...prev];
      const opt = next[optionIndex];
      if (!opt) return prev;
      const combined = [...opt.values];
      for (const item of newItems) {
        if (!combined.includes(item)) {
          combined.push(item);
        }
      }
      next[optionIndex] = { ...opt, values: combined };
      return next;
    });

    setNewValueInputs((prev) => ({ ...prev, [optionIndex]: "" }));
  };

  const removeValueFromOption = (optionIndex: number, valueIndex: number) => {
    setOptions((prev) => {
      const next = [...prev];
      const opt = next[optionIndex];
      if (!opt) return prev;
      const removedValue = opt.values[valueIndex];
      const values = opt.values.filter((_, i) => i !== valueIndex);
      const priceByValue = { ...opt.priceByValue };
      const imageByValue = { ...opt.imageByValue };
      delete priceByValue[removedValue];
      delete imageByValue[removedValue];
      next[optionIndex] = {
        ...opt,
        values,
        ...(opt.priceByValue === undefined ? {} : { priceByValue }),
        ...(opt.imageByValue === undefined ? {} : { imageByValue }),
      };
      return next;
    });
  };

  const togglePriceOption = (optionIndex: number, enabled: boolean) => {
    setOptions((prev) => prev.map((option, index) => {
      const next = { ...option };
      if (index === optionIndex && enabled) next.priceByValue = option.priceByValue ?? {};
      else if (index === optionIndex || enabled) delete next.priceByValue;
      return next;
    }));
  };

  const toggleImageOption = (optionIndex: number, enabled: boolean) => {
    setOptions((prev) => prev.map((option, index) => {
      const next = { ...option };
      if (index === optionIndex && enabled) next.imageByValue = option.imageByValue ?? {};
      else if (index === optionIndex || enabled) delete next.imageByValue;
      return next;
    }));
  };

  const updatePrice = (optionIndex: number, value: string, rawPrice: string) => {
    setOptions((prev) => prev.map((option, index) => {
      if (index !== optionIndex) return option;
      const priceByValue = { ...option.priceByValue };
      if (!rawPrice) delete priceByValue[value];
      else {
        const price = Number(rawPrice);
        if (Number.isSafeInteger(price) && price >= 0) priceByValue[value] = price;
      }
      return { ...option, priceByValue };
    }));
  };

  const updateImage = (optionIndex: number, value: string, imageKey: string) => {
    setOptions((prev) => prev.map((option, index) => {
      if (index !== optionIndex) return option;
      const imageByValue = { ...option.imageByValue };
      if (imageKey) imageByValue[value] = imageKey;
      else delete imageByValue[value];
      return { ...option, imageByValue };
    }));
  };

  // jsonValue and hasPendingValues computed above

  return (
    <div className="pt-6 border-t border-white/10 md:border-t-0 md:pt-0 space-y-4">
      {/* Hidden input for server action — always includes pending (unconfirmed) input values */}
      <input type="hidden" name="optionsJson" value={jsonValue} />

      {/* Header */}
      <div>
        <div className="flex items-center gap-2 mb-1">
          <SlidersHorizontal className="w-4 h-4 text-sun md:text-[#0E7C66]" />
          <h2 className="text-sm font-bold text-white md:text-[#0F1E3D] tracking-wide">
            Variantes et options
          </h2>
        </div>
        <p className="text-xs text-[#8D98AF] md:text-[#64748B]">
          Ajoute une capacité, une couleur ou une autre option. Active « Prix différents » pour modifier le tarif selon une valeur, ou « Lier une photo » pour afficher la bonne photo avec la couleur.
        </p>
      </div>

      {/* Presets and Add Option */}
      <div className="space-y-2">
        <span className="text-[11px] font-bold uppercase tracking-wider text-[#C3CCE6] md:text-[#475569]">
          Ajouter une option :
        </span>
        <div className="flex flex-wrap gap-2">
          {STANDARD_PRESETS.map((preset) => {
            const isAdded = options.some(
              (o) => o.name.toLowerCase() === preset.name.toLowerCase()
            );
            return (
              <button
                key={preset.name}
                type="button"
                disabled={isAdded}
                onClick={() => addPreset(preset)}
                className={`px-3 py-1.5 rounded-full text-xs font-bold border transition-all active:scale-95 ${
                  isAdded
                    ? "opacity-35 cursor-not-allowed bg-white/5 border-white/10 text-white md:bg-[#F1F5F9] md:border-[#E2E8F0] md:text-[#64748B]"
                    : "bg-[#16264D] hover:bg-[#1E3466] text-white border-white/15 hover:border-sun md:bg-[#F8FAFC] md:text-[#0F1E3D] md:border-[#CBD5E1] md:hover:bg-[#F1F5F9]"
                }`}
              >
                + {preset.label}
              </button>
            );
          })}

          {!showAddCustom && (
            <button
              type="button"
              onClick={() => setShowAddCustom(true)}
              className="px-3 py-1.5 rounded-full text-xs font-bold border border-dashed border-[#FFC83D]/60 text-sun hover:bg-[#FFC83D]/10 transition-all flex items-center gap-1 active:scale-95 md:border-[#0F1E3D]/30 md:text-[#0F1E3D]"
            >
              <Plus className="w-3.5 h-3.5" />
              Autre option
            </button>
          )}
        </div>
      </div>

      {/* Formulaire ajout option personnalisée */}
      {showAddCustom && (
        <div
          className="p-3.5 rounded-2xl border-[2px] border-ink bg-[#16264D] flex items-center gap-2 md:border md:border-[#E2E8F0] md:bg-[#F8FAFC]"
        >
          <input
            type="text"
            value={customNameInput}
            onChange={(e) => setCustomNameInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                addCustomOption();
              }
            }}
            placeholder="Nom de l'option (ex: Matière, Capacité...)"
            className="flex-1 px-3.5 py-2.5 rounded-xl text-xs font-bold outline-none text-[#0F1E3D] bg-[#FFFBF2] border-[1.5px] border-ink md:border-[#CBD5E1] md:bg-white"
            autoFocus
          />
          <button
            type="button"
            onClick={addCustomOption}
            className="px-4 py-2.5 rounded-xl text-xs font-bold bg-sun text-[#0F1E3D] border-[1.5px] border-ink active:scale-95 transition-transform md:border-0"
          >
            Ajouter
          </button>
          <button
            type="button"
            onClick={() => {
              setShowAddCustom(false);
              setCustomNameInput("");
            }}
            className="p-2 text-[#8D98AF] hover:text-white md:hover:text-[#0F1E3D]"
            aria-label="Annuler"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Liste des options créées */}
      {options.length > 0 && (
        <div className="space-y-3 pt-2">
          {options.map((opt, optIndex) => (
            <div
              key={opt.name + optIndex}
              className="p-4 rounded-2xl border-[2px] border-ink bg-[#16264D] space-y-3 md:border md:border-[#E2E8F0] md:bg-[#F8FAFC]"
            >
              {/* Entête de l'option */}
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="font-bricolage font-black text-sm text-white md:text-[#0F1E3D]">
                    {opt.name}
                  </span>
                  <span className="text-[11px] font-semibold text-[#8D98AF] md:text-[#64748B]">
                    ({opt.values.length} valeur{opt.values.length > 1 ? "s" : ""})
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => removeOption(optIndex)}
                  className="text-red-400 hover:text-red-300 md:text-[#C8265A] md:hover:text-[#9A1942] p-1.5 transition-colors rounded-lg hover:bg-white/5 md:hover:bg-[#FFF1F2]"
                  title={`Supprimer l'option ${opt.name}`}
                  aria-label={`Supprimer l'option ${opt.name}`}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => togglePriceOption(optIndex, opt.priceByValue === undefined)}
                  className={`rounded-full border px-3 py-1.5 text-[11px] font-bold ${opt.priceByValue !== undefined ? "border-[#0E7C66] bg-[#E8F5EF] text-[#0E7C66]" : "border-white/20 text-white md:border-[#CBD5E1] md:text-[#475569]"}`}
                >
                  {opt.priceByValue !== undefined ? "✓ Prix selon cette option" : "Prix différents"}
                </button>
                <button
                  type="button"
                  disabled={availableImages.length === 0}
                  onClick={() => toggleImageOption(optIndex, opt.imageByValue === undefined)}
                  className={`rounded-full border px-3 py-1.5 text-[11px] font-bold disabled:cursor-not-allowed disabled:opacity-40 ${opt.imageByValue !== undefined ? "border-[#C8265A] bg-[#FFF1F2] text-[#C8265A]" : "border-white/20 text-white md:border-[#CBD5E1] md:text-[#475569]"}`}
                  title={availableImages.length === 0 ? "Ajoute d’abord les photos du produit" : undefined}
                >
                  {opt.imageByValue !== undefined ? "✓ Photo selon cette option" : "Lier une photo"}
                </button>
              </div>

              {opt.priceByValue !== undefined && (
                <p className="text-[11px] text-[#C3CCE6] md:text-[#64748B]">
                  Le prix saisi est le montant complet. Laisse un champ vide pour garder le prix principal du produit.
                </p>
              )}

              {opt.imageByValue !== undefined && (
                <p className="text-[11px] text-[#C3CCE6] md:text-[#64748B]">
                  Choisis d’abord les photos du produit plus haut, puis associe une photo à chaque couleur.
                </p>
              )}

              {opt.values.length === 0 ? (
                <span className="text-xs italic text-[#8D98AF] md:text-[#64748B]">
                  Aucune valeur ajoutée pour cette option.
                </span>
              ) : (
                <div className="space-y-2">
                  {opt.values.map((val, valIndex) => (
                    <div key={val + valIndex} className="rounded-xl border border-white/10 bg-[#0F1E3D]/50 p-3 md:border-[#E2E8F0] md:bg-white">
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-xs font-black text-white md:text-[#0F1E3D]">{val}</span>
                        <button
                          type="button"
                          onClick={() => removeValueFromOption(optIndex, valIndex)}
                          className="rounded-md p-1 text-[#C8265A] hover:bg-[#FFF1F2]"
                          aria-label={"Supprimer la valeur " + val}
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      {opt.priceByValue !== undefined && (
                        <label className="mt-2 block text-[11px] font-semibold text-[#C3CCE6] md:text-[#64748B]">
                          Prix de cette valeur (FCFA)
                          <input
                            type="number"
                            min="0"
                            step="100"
                            value={opt.priceByValue[val] ?? ""}
                            onChange={(event) => updatePrice(optIndex, val, event.target.value)}
                            placeholder="Prix du produit par défaut"
                            className="mt-1 w-full rounded-lg border border-white/20 bg-[#FFFBF2] px-3 py-2 text-xs font-bold text-[#0F1E3D] outline-none focus:border-[#0E7C66] md:border-[#CBD5E1]"
                          />
                        </label>
                      )}

                      {opt.imageByValue !== undefined && (
                        <label className="mt-2 block text-[11px] font-semibold text-[#C3CCE6] md:text-[#64748B]">
                          Photo à afficher pour cette valeur
                          <select
                            value={
                              opt.imageByValue?.[val] === DEFAULT_PRODUCT_IMAGE_KEY ||
                              availableImages.some((image) => image.key === opt.imageByValue?.[val])
                                ? opt.imageByValue?.[val] ?? DEFAULT_PRODUCT_IMAGE_KEY
                                : DEFAULT_PRODUCT_IMAGE_KEY
                            }
                            onChange={(event) => updateImage(optIndex, val, event.target.value)}
                            className="mt-1 w-full rounded-lg border border-white/20 bg-[#FFFBF2] px-3 py-2 text-xs font-bold text-[#0F1E3D] outline-none focus:border-[#0E7C66] md:border-[#CBD5E1]"
                          >
                            <option value={DEFAULT_PRODUCT_IMAGE_KEY}>Photo principale par défaut</option>
                            {availableImages.map((image, imageIndex) => (
                              <option key={image.key} value={image.key}>Photo {imageIndex + 1}</option>
                            ))}
                          </select>
                        </label>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {/* Champ d'ajout de valeurs */}
              <div className="flex items-center gap-2 pt-1">
                <input
                  ref={(el) => { inputRefs.current[optIndex] = el; }}
                  type="text"
                  value={newValueInputs[optIndex] || ""}
                  onChange={(e) =>
                    setNewValueInputs((prev) => ({
                      ...prev,
                      [optIndex]: e.target.value,
                    }))
                  }
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addValueToOption(optIndex);
                    }
                  }}
                  onBlur={() => {
                    if ((newValueInputs[optIndex] || "").trim()) {
                      addValueToOption(optIndex);
                    }
                  }}
                  placeholder={`Ajouter (ex: ${
                    opt.name === "Taille" ? "S, M, L" : "Rouge, Bleu"
                  }) — Entrée pour valider`}
                  className="flex-1 px-3.5 py-2.5 rounded-xl text-xs font-bold outline-none text-[#0F1E3D] bg-[#FFFBF2] border-[1.5px] border-ink placeholder:text-[#8D98AF] placeholder:font-normal md:border-[#CBD5E1] md:bg-white"
                />
                <button
                  type="button"
                  onClick={() => addValueToOption(optIndex)}
                  className="px-3.5 py-2.5 rounded-xl text-xs font-bold bg-sun text-[#0F1E3D] border-[1.5px] border-ink shadow active:scale-95 transition-transform md:border-0 md:shadow-sm"
                >
                  Ajouter
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Alerte valeurs en attente */}
      {hasPendingValues && (
        <div
          className="flex items-start gap-2 px-3.5 py-2.5 rounded-xl border text-xs font-semibold bg-[#FFC83D]/10 border-[#FFC83D]/40 text-[#FFC83D] md:bg-[#FFFBEB] md:border-[#EAB308]/40 md:text-[#9A6700]"
        >
          <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          <span>
            Des valeurs sont en cours de saisie. Appuie sur{" "}
            <strong>Entrée</strong> ou le bouton{" "}
            <strong>Ajouter</strong> pour les confirmer avant d&apos;enregistrer.
          </span>
        </div>
      )}

      {/* Résumé des options valides */}
      {options.length > 0 && (
        <div className="text-[11px] font-medium text-[#8D98AF] md:text-[#64748B]">
          {(() => {
            const valid = options.filter(
              (o) => o.name.trim() && o.values.length > 0
            );
            if (valid.length === 0)
              return "⚠️ Aucune option avec des valeurs — les variantes ne seront pas enregistrées.";
            return `✓ ${valid.length} option${
              valid.length > 1 ? "s" : ""
            } : ${valid.map((o) => `${o.name} (${o.values.length})`).join(", ")}`;
          })()}
        </div>
      )}
    </div>
  );
}
