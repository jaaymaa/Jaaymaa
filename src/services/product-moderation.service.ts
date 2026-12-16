import { getMediaBucket, getWorkersAi } from "@/db";
import {
  buildClefModerationPayload,
  parseClefModerationResponse,
  runLocalProductPrecheck,
  type ProductModerationVerdict,
} from "@/lib/product-moderation";
import { logSystemEvent } from "@/services/logger.service";

const MAX_MODERATION_IMAGES = 4;
const MAX_IMAGE_BYTES = 3 * 1024 * 1024;
const MAX_TOTAL_IMAGE_BYTES = 10 * 1024 * 1024;

function inferImageMimeType(key: string, headerType?: string | null): string {
  const normalizedHeader = headerType?.split(";")[0].trim().toLowerCase();
  if (
    normalizedHeader === "image/jpeg" ||
    normalizedHeader === "image/png" ||
    normalizedHeader === "image/webp"
  ) {
    return normalizedHeader;
  }

  const lower = key.toLowerCase();
  if (lower.endsWith(".png")) return "image/png";
  if (lower.endsWith(".webp")) return "image/webp";
  return "image/jpeg";
}

async function loadImageDataUrisFromR2(imageKeys: string[]): Promise<string[]> {
  if (imageKeys.length === 0) return [];

  let bucket: R2Bucket;
  try {
    bucket = await getMediaBucket();
  } catch {
    return [];
  }

  const dataUris: string[] = [];
  let totalBytes = 0;

  for (const key of imageKeys.slice(0, MAX_MODERATION_IMAGES)) {
    const trimmed = key.trim();
    if (!trimmed || /^https?:\/\//i.test(trimmed)) continue;

    try {
      const object = await bucket.get(trimmed);
      if (!object) continue;
      if (object.size <= 0 || object.size > MAX_IMAGE_BYTES) continue;
      if (totalBytes + object.size > MAX_TOTAL_IMAGE_BYTES) break;

      const bytes = await object.arrayBuffer();
      totalBytes += bytes.byteLength;
      const mimeType = inferImageMimeType(trimmed, object.httpMetadata?.contentType);
      const base64 = Buffer.from(bytes).toString("base64");
      dataUris.push(`data:${mimeType};base64,${base64}`);
    } catch {
      // Ignore single image fetch failure so moderation can still inspect remaining content
    }
  }

  return dataUris;
}

/**
 * Contrôle automatique d'un produit (pré-filtre local + analyse multimodale @cf/cloudflare/clef-2).
 * Stratégie fail-closed : en cas d'indisponibilité, d'alerte ou de quota atteint,
 * le produit n'est jamais publié automatiquement — il est mis en vérification (SUSPECT)
 * et journalisé pour validation manuelle par l'administrateur.
 */
export async function moderateProductSubmission(input: {
  name: string;
  description: string;
  price: number;
  category?: string | null;
  optionsJson?: string | null;
  imageKeys?: string[];
  sellerId?: string;
}): Promise<ProductModerationVerdict> {
  const localVerdict = runLocalProductPrecheck({
    name: input.name,
    description: input.description,
    price: input.price,
    optionsJson: input.optionsJson,
  });

  if (localVerdict.status === "SUSPECT") {
    return localVerdict;
  }

  const ai = await getWorkersAi();
  if (!ai) {
    await logSystemEvent({
      level: "warn",
      category: "product",
      message: "Modération IA Clef-2 non configurée — produit placé en vérification",
      userId: input.sellerId,
      details: { productName: input.name.slice(0, 120) },
    });
    return {
      status: "SUSPECT",
      reason: "Vérification IA indisponible — validation manuelle requise",
      source: "fallback",
    };
  }

  try {
    const imageDataUris = await loadImageDataUrisFromR2(input.imageKeys ?? []);
    const payload = buildClefModerationPayload({
      name: input.name,
      description: input.description,
      price: input.price,
      category: input.category,
      optionsJson: input.optionsJson,
      imageDataUris,
    });

    const rawResponse = await ai.run(
      "@cf/cloudflare/clef-2" as keyof AiModels,
      payload as never
    );

    return parseClefModerationResponse(rawResponse);
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    await logSystemEvent({
      level: "warn",
      category: "product",
      message: `Modération IA Clef-2 indisponible (${msg.slice(0, 180)})`,
      userId: input.sellerId,
      details: { productName: input.name.slice(0, 120) },
    });
    return {
      status: "SUSPECT",
      reason: "Alerte lors de la vérification IA — validation manuelle requise",
      source: "fallback",
    };
  }
}
