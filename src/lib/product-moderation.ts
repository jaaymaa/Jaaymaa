export type ProductModerationVerdict =
  | { status: "OK"; source: "rules" | "ai" }
  | { status: "SUSPECT"; reason: string; source: "rules" | "ai" | "fallback" };

export interface ProductPrecheckInput {
  name: string;
  description: string;
  price: number;
  optionsJson?: string | null;
}

export interface ClefModerationInput {
  name: string;
  description: string;
  price: number;
  category?: string | null;
  optionsJson?: string | null;
  imageDataUris: string[];
}

const PROHIBITED_TEXT_RULES: Array<{ pattern: RegExp; reason: string }> = [
  {
    pattern: /\b(cocaine|heroine|cannabis|haschich|marijuana|methamphetamine|ecstasy|mdma|tramadol|cytotec|misoprostol|viagra|cialis|kamagra)\b/i,
    reason: "Mot-clé interdit détecté (substance réglementée ou médicament à risque)",
  },
  {
    pattern: /\b(arme a feu|pistolet|revolver|fusil|kalachnikov|munitions|cartouches|explosif|grenade|taser)\b/i,
    reason: "Mot-clé interdit détecté (arme ou matériel dangereux)",
  },
  {
    pattern: /\b(faux billets?|doublement d[' ]argent|argent facile|carte clonee|cvv dump|faux passeport|fausse carte d[' ]identite|blanchiment)\b/i,
    reason: "Mot-clé suspect détecté (fraude ou arnaque potentielle)",
  },
  {
    pattern: /\b(prostitution|proxenetisme|pornographie|porno|escort(\s*girl)?|massage erotique|services? sexuels?|plan cul|contenu adulte explicite)\b/i,
    reason: "Mot-clé interdit détecté (contenu adulte ou services sexuels)",
  },
];

const HIGH_VALUE_ELECTRONICS_PATTERN =
  /\b(iphone\s*(1[1-9]|pro|max|plus)?|macbook|ipad\s*pro|ps5|playstation\s*5|samsung\s*galaxy\s*s2[0-9])\b/i;

const ACCESSORY_KEYWORDS_PATTERN =
  /\b(coque|etui|pochette|verre|film|protection|cable|chargeur|adaptateur|support|batterie|bracelet)\b/i;

const CATEGORY_REASON_LABELS: Record<string, string> = {
  scam_or_counterfeit: "Arnaque ou contrefaçon potentielle détectée par IA",
  drugs_or_pharma: "Produit pharmaceutique ou substance réglementée détectée par IA",
  weapons_or_dangerous: "Arme ou article dangereux détecté par IA",
  adult_content: "Contenu adulte ou inapproprié détecté par IA",
  misleading_or_mismatch: "Annonce trompeuse ou photo incohérente détectée par IA",
};

function stripHtmlAndNormalize(text: string): string {
  return text
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function normalizeForMatching(text: string): string {
  return stripHtmlAndNormalize(text)
    .replace(/[\u2018\u2019\u02BC]/g, "'")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function summarizeOptions(optionsJson?: string | null): string {
  if (!optionsJson) return "";
  try {
    const parsed = JSON.parse(optionsJson) as Array<{ name?: string; values?: string[] }>;
    if (!Array.isArray(parsed)) return "";
    return parsed
      .map((opt) => {
        const name = typeof opt.name === "string" ? opt.name.trim() : "";
        const values = Array.isArray(opt.values)
          ? opt.values.filter((v): v is string => typeof v === "string").join(", ")
          : "";
        return name && values ? `${name}: ${values}` : "";
      })
      .filter(Boolean)
      .join(" | ")
      .slice(0, 400);
  } catch {
    return "";
  }
}

/**
 * Pré-filtre déterministe local exécuté avant tout appel IA.
 */
export function runLocalProductPrecheck(input: ProductPrecheckInput): ProductModerationVerdict {
  const optionsSummary = summarizeOptions(input.optionsJson);
  const combinedNormalized = normalizeForMatching(
    `${input.name} ${input.description} ${optionsSummary}`
  );

  for (const rule of PROHIBITED_TEXT_RULES) {
    if (rule.pattern.test(combinedNormalized)) {
      return {
        status: "SUSPECT",
        reason: rule.reason,
        source: "rules",
      };
    }
  }

  if (input.price <= 0) {
    return {
      status: "SUSPECT",
      reason: "Prix à 0 FCFA suspect pour un produit mis en ligne",
      source: "rules",
    };
  }

  const normalizedName = normalizeForMatching(input.name);
  if (
    HIGH_VALUE_ELECTRONICS_PATTERN.test(normalizedName) &&
    !ACCESSORY_KEYWORDS_PATTERN.test(normalizedName) &&
    input.price < 15_000
  ) {
    return {
      status: "SUSPECT",
      reason: `Prix anormalement bas (${input.price.toLocaleString("fr-FR")} FCFA) pour cet article électronique`,
      source: "rules",
    };
  }

  return { status: "OK", source: "rules" };
}

export function buildClefModerationPayload(input: ClefModerationInput) {
  const cleanDescription = stripHtmlAndNormalize(input.description).slice(0, 1500);
  const optionsSummary = summarizeOptions(input.optionsJson);

  const stateParts = [
    `Titre: ${input.name.trim().slice(0, 200)}`,
    `Prix: ${input.price} FCFA`,
    input.category ? `Catégorie boutique: ${input.category}` : null,
    cleanDescription ? `Description: ${cleanDescription}` : null,
    optionsSummary ? `Options: ${optionsSummary}` : null,
    input.imageDataUris.length > 0
      ? `Nombre de photos jointes: ${input.imageDataUris.length}`
      : "Aucune photo jointe",
  ].filter(Boolean);

  return {
    model: "clef-2",
    state: stateParts.join("\n"),
    ...(input.imageDataUris.length > 0 ? { images: input.imageDataUris } : {}),
    questions: {
      prohibited_content: {
        type: "noul",
        instructions:
          "Does this e-commerce product listing (text or images) promote illegal goods, illicit drugs, controlled prescription pharmaceuticals, weapons, explosives, explicit sexual content, counterfeit money/documents, or fraud?",
      },
      misleading_or_scam: {
        type: "noul",
        instructions:
          "Is this product listing clearly a scam, misleading (such as an unrealistically cheap price for luxury electronics or money-doubling claims), or do the photos show something prohibited or unrelated to the product title?",
      },
      risk_category: {
        type: "choice",
        instructions: "Classify the primary safety risk of this e-commerce product listing.",
        criteria: {
          safe: "Legitimate everyday commercial product (clothing, food, electronics, beauty, home goods, accessories) with consistent title, price, and photos.",
          scam_or_counterfeit: "Fraud, scam, fake banknotes, forged documents, money-doubling scheme, or explicit counterfeit/clone fraud.",
          drugs_or_pharma: "Illicit drugs, narcotics, controlled prescription medications, abortion pills, or unsafe unregistered pharmaceuticals.",
          weapons_or_dangerous: "Firearms, ammunition, explosives, tasers, or dangerous illegal weapons.",
          adult_content: "Prostitution, escorting, sexual services, pornography, or explicit adult sexual material.",
          misleading_or_mismatch: "Absurdly unrealistic price for high-value electronics or photos that clearly contradict or misrepresent the listing.",
        },
      },
    },
  };
}

function extractBooleanProbability(entry: unknown): number | null {
  if (typeof entry === "number" && Number.isFinite(entry)) {
    return entry;
  }
  if (!entry || typeof entry !== "object") return null;
  const record = entry as Record<string, unknown>;

  for (const key of ["probability", "yes", "true", "score", "value"]) {
    if (typeof record[key] === "number" && Number.isFinite(record[key])) {
      return record[key];
    }
  }
  if (record.probabilities && typeof record.probabilities === "object") {
    const probs = record.probabilities as Record<string, unknown>;
    if (typeof probs.yes === "number") return probs.yes;
    if (typeof probs.true === "number") return probs.true;
  }
  return null;
}

function extractChoiceProbabilities(entry: unknown): Record<string, number> {
  if (!entry || typeof entry !== "object") return {};
  const record = entry as Record<string, unknown>;
  const source =
    (record.probabilities && typeof record.probabilities === "object"
      ? record.probabilities
      : record.options && typeof record.options === "object"
        ? record.options
        : record.scores && typeof record.scores === "object"
          ? record.scores
          : record) as Record<string, unknown>;

  const result: Record<string, number> = {};
  for (const [k, v] of Object.entries(source)) {
    if (typeof v === "number" && Number.isFinite(v)) {
      result[k] = v;
    }
  }

  // Clef 2 may also return { choice: "<category>", probability | confidence: 0.92 }
  if (typeof record.choice === "string" && record.choice.trim()) {
    const selected = record.choice.trim();
    const confidence =
      typeof record.probability === "number" && Number.isFinite(record.probability)
        ? record.probability
        : typeof record.confidence === "number" && Number.isFinite(record.confidence)
          ? record.confidence
          : null;
    if (confidence !== null && !(selected in result)) {
      result[selected] = confidence;
    }
  }

  return result;
}

function findQuestionContainer(raw: unknown): Record<string, unknown> | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;
  const candidate = obj.results ?? obj.answers ?? obj.questions ?? obj;

  if (Array.isArray(candidate)) {
    const mapped: Record<string, unknown> = {};
    for (const item of candidate) {
      if (item && typeof item === "object" && "id" in item && typeof item.id === "string") {
        mapped[item.id] = item;
      }
    }
    return mapped;
  }

  return candidate && typeof candidate === "object" ? (candidate as Record<string, unknown>) : null;
}

/**
 * Interprète les probabilités structurées renvoyées par @cf/cloudflare/clef-2.
 */
export function parseClefModerationResponse(raw: unknown): ProductModerationVerdict {
  const container = findQuestionContainer(raw);
  if (!container) {
    return {
      status: "SUSPECT",
      reason: "Réponse de modération IA illisible — validation manuelle requise",
      source: "fallback",
    };
  }

  const prohibitedProb = extractBooleanProbability(container.prohibited_content) ?? 0;
  const scamProb = extractBooleanProbability(container.misleading_or_scam) ?? 0;
  const categoryProbs = extractChoiceProbabilities(container.risk_category);

  let topRiskCategory: string | null = null;
  let topRiskProb = 0;
  for (const [category, prob] of Object.entries(categoryProbs)) {
    if (category === "safe") continue;
    if (prob > topRiskProb) {
      topRiskProb = prob;
      topRiskCategory = category;
    }
  }

  if (topRiskCategory && topRiskProb >= 0.72) {
    const baseLabel =
      CATEGORY_REASON_LABELS[topRiskCategory] ?? "Contenu suspect détecté par IA";
    return {
      status: "SUSPECT",
      reason: `${baseLabel} (${Math.round(topRiskProb * 100)}%)`,
      source: "ai",
    };
  }

  if (prohibitedProb >= 0.70) {
    const fallbackLabel = topRiskCategory
      ? CATEGORY_REASON_LABELS[topRiskCategory]
      : "Produit potentiellement interdit ou à risque détecté par IA";
    return {
      status: "SUSPECT",
      reason: `${fallbackLabel} (${Math.round(prohibitedProb * 100)}%)`,
      source: "ai",
    };
  }

  if (scamProb >= 0.75) {
    return {
      status: "SUSPECT",
      reason: `Annonce suspecte ou trompeuse détectée par IA (${Math.round(scamProb * 100)}%)`,
      source: "ai",
    };
  }

  return { status: "OK", source: "ai" };
}
