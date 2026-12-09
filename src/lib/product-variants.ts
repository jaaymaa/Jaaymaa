import type { ProductOption } from "@/types/schema";
import { getImageUrl } from "@/lib/images";

export const DEFAULT_PRODUCT_IMAGE_KEY = "__product_main__";

export function getInitialProductOptionSelections(
  options: ProductOption[],
  firstImageUrl?: string | null,
  firstImageKey?: string | null
): Record<string, string> {
  const initial: Record<string, string> = {};
  for (const option of options) {
    if (option.values[0]) initial[option.name] = option.values[0];
  }

  const photoOption = options.find((option) => option.imageByValue !== undefined);
  if (!photoOption || (!firstImageUrl && !firstImageKey)) return initial;

  const matchingValue = photoOption.values.find((value) => {
    const imageKey = photoOption.imageByValue?.[value];
    if (!imageKey) return false;
    if (imageKey === DEFAULT_PRODUCT_IMAGE_KEY) return true;
    if (firstImageKey && imageKey === firstImageKey) return true;
    return Boolean(firstImageUrl && getImageUrl(imageKey) === firstImageUrl);
  });

  if (matchingValue) initial[photoOption.name] = matchingValue;
  return initial;
}

export function getProductImageIndex(
  imageKey: string | null | undefined,
  imageUrls: string[],
  imageKeys: string[] = []
): number {
  if (!imageKey || imageUrls.length === 0) return -1;
  if (imageKey === DEFAULT_PRODUCT_IMAGE_KEY) return 0;

  const imageUrl = getImageUrl(imageKey);
  if (!imageUrl) return -1;

  const matchingKey = imageKeys.find((key) => key === imageKey || getImageUrl(key) === imageUrl);
  if (matchingKey) {
    const matchingUrl = getImageUrl(matchingKey);
    const matchingIndex = matchingUrl ? imageUrls.indexOf(matchingUrl) : -1;
    if (matchingIndex >= 0) return matchingIndex;
  }

  return imageUrls.indexOf(imageUrl);
}

export function parseProductOptionsJson(value?: string | null): ProductOption[] {
  if (!value) return [];
  try {
    const parsed: unknown = JSON.parse(value);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((option): option is ProductOption => {
      if (!option || typeof option !== "object") return false;
      const candidate = option as Partial<ProductOption>;
      return typeof candidate.name === "string" && Array.isArray(candidate.values) &&
        candidate.values.every((entry) => typeof entry === "string");
    }).map((option) => ({
      name: option.name,
      values: option.values,
      ...(option.priceByValue && typeof option.priceByValue === "object"
        ? { priceByValue: option.priceByValue }
        : {}),
      ...(option.imageByValue && typeof option.imageByValue === "object"
        ? { imageByValue: option.imageByValue }
        : {}),
    }));
  } catch {
    return [];
  }
}

export function validateAndSerializeProductOptions(
  raw: string | null,
  imageKeys: string[]
): { value: string | null; error?: string } {
  if (!raw?.trim()) return { value: null };

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { value: null, error: "Les options du produit sont invalides." };
  }
  if (!Array.isArray(parsed)) {
    return { value: null, error: "Les options du produit sont invalides." };
  }

  const imageKeySet = new Set(imageKeys);
  const names = new Set<string>();
  let priceOptionCount = 0;
  let photoOptionCount = 0;
  const normalized: ProductOption[] = [];

  for (const rawOption of parsed) {
    if (!rawOption || typeof rawOption !== "object") {
      return { value: null, error: "Une option du produit est invalide." };
    }
    const option = rawOption as Record<string, unknown>;
    const name = typeof option.name === "string" ? option.name.trim() : "";
    const values = Array.isArray(option.values)
      ? [...new Set(option.values.filter((value): value is string => typeof value === "string").map((value) => value.trim()).filter(Boolean))]
      : [];
    if (!name || values.length === 0) continue;
    if (names.has(name.toLocaleLowerCase())) {
      return { value: null, error: "Chaque option doit avoir un nom différent." };
    }
    names.add(name.toLocaleLowerCase());

    const result: ProductOption = { name, values };
    if (Object.prototype.hasOwnProperty.call(option, "priceByValue")) {
      priceOptionCount += 1;
      if (priceOptionCount > 1) {
        return { value: null, error: "Les prix différents doivent être liés à une seule option, par exemple le stockage." };
      }
      if (!option.priceByValue || typeof option.priceByValue !== "object" || Array.isArray(option.priceByValue)) {
        return { value: null, error: "Les prix des variantes sont invalides." };
      }
      const prices = option.priceByValue as Record<string, unknown>;
      const cleanPrices: Record<string, number> = {};
      for (const [value, price] of Object.entries(prices)) {
        if (!values.includes(value)) continue;
        if (typeof price !== "number" || !Number.isSafeInteger(price) || price < 0) {
          return { value: null, error: "Le prix de « " + value + " » doit être un montant en FCFA valide." };
        }
        cleanPrices[value] = price;
      }
      result.priceByValue = cleanPrices;
    }

    if (Object.prototype.hasOwnProperty.call(option, "imageByValue")) {
      photoOptionCount += 1;
      if (photoOptionCount > 1) {
        return { value: null, error: "Les photos doivent être liées à une seule option, par exemple la couleur." };
      }
      if (!option.imageByValue || typeof option.imageByValue !== "object" || Array.isArray(option.imageByValue)) {
        return { value: null, error: "Les photos des variantes sont invalides." };
      }
      const images = option.imageByValue as Record<string, unknown>;
      const cleanImages: Record<string, string> = {};
      for (const [value, imageKey] of Object.entries(images)) {
        if (!values.includes(value) || imageKey === "") continue;
        if (typeof imageKey !== "string" || (imageKey !== DEFAULT_PRODUCT_IMAGE_KEY && !imageKeySet.has(imageKey))) {
          return { value: null, error: "La photo liée à « " + value + " » n'est plus disponible. Choisis-la à nouveau." };
        }
        cleanImages[value] = imageKey;
      }
      result.imageByValue = cleanImages;
    }

    normalized.push(result);
  }

  return { value: normalized.length ? JSON.stringify(normalized) : null };
}

export function getProductVariantPrice(
  basePrice: number,
  options: ProductOption[],
  selectedOptions?: Record<string, string>
): number {
  for (const option of options) {
    if (!option.priceByValue || !selectedOptions) continue;
    const selected = selectedOptions[option.name];
    const price = selected ? option.priceByValue[selected] : undefined;
    if (typeof price === "number" && Number.isSafeInteger(price) && price >= 0) return price;
  }
  return basePrice;
}

export function getProductStartingPrice(basePrice: number, options: ProductOption[]): number {
  const priceOption = options.find((option) => option.priceByValue !== undefined);
  if (!priceOption) return basePrice;
  const prices = priceOption.values.map((value) => priceOption.priceByValue?.[value] ?? basePrice);
  return prices.length ? Math.min(...prices) : basePrice;
}

export function getSelectedProductImageKey(
  options: ProductOption[],
  selectedOptions?: Record<string, string>
): string | null {
  if (!selectedOptions) return null;
  for (const option of options) {
    const selected = selectedOptions[option.name];
    const key = selected ? option.imageByValue?.[selected] : undefined;
    if (typeof key === "string" && key) return key;
  }
  return null;
}

export function validateProductSelections(
  options: ProductOption[],
  selectedOptions?: Record<string, string> | null
): { selections: Record<string, string>; error?: string } {
  const selections: Record<string, string> = {};
  if (!selectedOptions || typeof selectedOptions !== "object" || Array.isArray(selectedOptions)) {
    if (options.some((option) => option.priceByValue !== undefined)) {
      return { selections, error: "Choisis une variante avant de commander." };
    }
    return { selections };
  }

  for (const [name, value] of Object.entries(selectedOptions)) {
    const option = options.find((candidate) => candidate.name === name);
    if (!option || typeof value !== "string" || !option.values.includes(value)) {
      return { selections, error: "Une variante de ton panier n'est plus disponible. Retourne à la boutique et ajoute de nouveau cet article." };
    }
    selections[name] = value;
  }

  const priceOption = options.find((option) => option.priceByValue !== undefined);
  if (priceOption && !selections[priceOption.name]) {
    return { selections, error: "Choisis une variante avant de commander." };
  }

  return { selections };
}

export function getProductOptionValueImageUrl(
  imageKey: string | null | undefined,
  imageUrls: string[],
  imageKeys: string[] = []
): string | null {
  if (!imageKey) return null;
  const index = getProductImageIndex(imageKey, imageUrls, imageKeys);
  if (index >= 0) return imageUrls[index] ?? null;
  if (imageKey === DEFAULT_PRODUCT_IMAGE_KEY) return imageUrls[0] ?? null;
  return getImageUrl(imageKey) ?? null;
}

const COLOR_SWATCH_PATTERNS: Array<[RegExp, string]> = [
  [/\b(or rose|rose gold)\b/, "linear-gradient(135deg, #F5D0C5 0%, #E0A899 100%)"],
  [/\b(bleu marine|bleu nuit|navy)\b/, "#1E3A8A"],
  [/\b(bleu ciel|azur|turquoise|cyan|aqua|menthe)\b/, "#0EA5E9"],
  [/\b(vert sauge|sauge|sage)\b/, "#84A98C"],
  [/\b(vert kaki|kaki|olive)\b/, "#556B2F"],
  [/\b(multicolore|arc[- ]en[- ]ciel|rainbow)\b/, "conic-gradient(from 0deg, #EF4444, #F59E0B, #10B981, #3B82F6, #8B5CF6, #EF4444)"],
  [/\b(argent|silver|chrome|inox|platine)\b/, "linear-gradient(135deg, #F3F4F6 0%, #CBD5E1 55%, #94A3B8 100%)"],
  [/\b(titane|titanium)\b/, "linear-gradient(135deg, #D6D3CD 0%, #8E8B82 100%)"],
  [/\b(or|dore|doree|gold|champagne)\b/, "linear-gradient(135deg, #FDE68A 0%, #D97706 100%)"],
  [/\b(noir|black|ebene|carbone|minuit|midnight|obsidian)\b/, "#18181B"],
  [/\b(graphite|anthracite|sideral)\b/, "#3F3F46"],
  [/\b(blanc|white|ivoire|ivory|creme|cream|neige|nacre|etoile|starlight)\b/, "#FAF8F5"],
  [/\b(orange|corail|coral|peche|abricot|terracotta|cuivre)\b/, "#F97316"],
  [/\b(bleu|bleue|blue|indigo|cobalt|saphir)\b/, "#2563EB"],
  [/\b(bordeaux|burgundy|carmin|grenat)\b/, "#881337"],
  [/\b(rouge|red|cerise)\b/, "#DC2626"],
  [/\b(vert|verte|green|emeraude|sapin)\b/, "#16A34A"],
  [/\b(jaune|yellow|citron|moutarde|soleil)\b/, "#EAB308"],
  [/\b(rose|pink|magenta|fuchsia|saumon)\b/, "#EC4899"],
  [/\b(violet|violette|purple|mauve|lilas|lavande|prune)\b/, "#9333EA"],
  [/\b(marron|brown|chocolat|cafe|camel|cognac|bronze|taupe)\b/, "#78350F"],
  [/\b(beige|sable|sand|ecru|nude)\b/, "#E5D3B3"],
  [/\b(gris|grise|gray|grey|slate|acier)\b/, "#6B7280"],
];

/** Resolves a French/English color variant name to a CSS background color or gradient. */
export function resolveProductColorSwatch(label: string): string | null {
  const normalized = label
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s-]/g, " ")
    .trim();

  if (!normalized) return null;

  for (const [pattern, swatch] of COLOR_SWATCH_PATTERNS) {
    if (pattern.test(normalized)) return swatch;
  }
  return null;
}

export function formatProductSelections(selections?: Record<string, string> | null): string | null {
  if (!selections) return null;
  const entries = Object.entries(selections).filter(([, value]) => Boolean(value));
  return entries.length ? entries.map(([name, value]) => name + ": " + value).join(", ") : null;
}
