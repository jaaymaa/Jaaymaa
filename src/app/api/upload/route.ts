import { NextRequest, NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { getCurrentSellerContext } from "@/lib/auth";
import { getDb, getMediaBucket, shops } from "@/db";
import { logSystemEvent } from "@/services/logger.service";
import { ulid } from "ulid";

export const runtime = "nodejs";

const ALLOWED_IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
  "image/heic",
  "image/heif",
]);
const ALLOWED_IMAGE_EXTENSIONS = new Set(["jpg", "jpeg", "png", "webp", "avif", "heic", "heif"]);

const ALLOWED_VIDEO_TYPES = new Set([
  "video/mp4",
  "video/webm",
  "video/quicktime",
  "video/x-msvideo",
]);
const ALLOWED_VIDEO_EXTENSIONS = new Set(["mp4", "webm", "mov", "avi"]);

const ALLOWED_FOLDERS = new Set(["logos", "covers", "products", "misc"]);
const MAX_IMAGE_SIZE_BYTES = 8 * 1024 * 1024; // 8 MB
const MAX_VIDEO_SIZE_BYTES = 60 * 1024 * 1024; // 60 MB

function hasAsciiAt(bytes: Uint8Array, offset: number, expected: string): boolean {
  if (bytes.length < offset + expected.length) return false;
  for (let i = 0; i < expected.length; i++) {
    if (bytes[offset + i] !== expected.charCodeAt(i)) return false;
  }
  return true;
}

function matchesImageSignature(bytes: Uint8Array): boolean {
  if (bytes.length < 12) return false;
  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return true;
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return true;
  }
  // WebP: RIFF....WEBP
  if (hasAsciiAt(bytes, 0, "RIFF") && hasAsciiAt(bytes, 8, "WEBP")) return true;
  // ISO BMFF (AVIF / HEIC / HEIF): ....ftyp
  if (hasAsciiAt(bytes, 4, "ftyp")) {
    const brand = String.fromCharCode(...bytes.subarray(8, 12));
    return ["avif", "avis", "heic", "heix", "hevc", "hevx", "mif1", "msf1"].includes(brand);
  }
  return false;
}

function matchesVideoSignature(bytes: Uint8Array): boolean {
  if (bytes.length < 12) return false;
  // MP4 / MOV (ISO BMFF): ....ftyp
  if (hasAsciiAt(bytes, 4, "ftyp")) return true;
  // WebM / Matroska (EBML): 1A 45 DF A3
  if (bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3) return true;
  // AVI: RIFF....AVI
  if (hasAsciiAt(bytes, 0, "RIFF") && hasAsciiAt(bytes, 8, "AVI ")) return true;
  return false;
}

function resolveImageType(file: File): { mimeType: string; extension: string } {
  const mimeType = file.type?.toLowerCase() || "";
  const lowerName = file.name?.toLowerCase() || "";
  const extension = lowerName.includes(".") ? lowerName.split(".").pop() || "" : "";

  if (mimeType && ALLOWED_IMAGE_TYPES.has(mimeType)) {
    const ext = mimeType.split("/")[1]?.replace("jpeg", "jpg") || extension;
    return { mimeType, extension: ext || "jpg" };
  }

  if (extension && ALLOWED_IMAGE_EXTENSIONS.has(extension)) {
    const normalizedMime =
      extension === "jpg" || extension === "jpeg"
        ? "image/jpeg"
        : extension === "heic"
          ? "image/heic"
          : extension === "heif"
            ? "image/heif"
            : `image/${extension}`;

    return { mimeType: normalizedMime, extension };
  }

  throw new Error("Type de fichier non supporté.");
}

function resolveVideoType(file: File): { mimeType: string; extension: string } {
  const mimeType = file.type?.toLowerCase() || "";
  const lowerName = file.name?.toLowerCase() || "";
  const extension = lowerName.includes(".") ? lowerName.split(".").pop() || "" : "";

  if (mimeType && ALLOWED_VIDEO_TYPES.has(mimeType)) {
    const ext =
      mimeType === "video/quicktime" ? "mov" : mimeType.split("/")[1] || extension || "mp4";
    return { mimeType, extension: ext };
  }

  if (extension && ALLOWED_VIDEO_EXTENSIONS.has(extension)) {
    const normalizedMime =
      extension === "mov"
        ? "video/quicktime"
        : extension === "webm"
          ? "video/webm"
          : "video/mp4";
    return { mimeType: normalizedMime, extension };
  }

  throw new Error("Type de vidéo non supporté.");
}

export async function POST(request: NextRequest) {
  try {
    const sellerContext = await getCurrentSellerContext();
    if (!sellerContext) {
      return NextResponse.json({ error: "Non autorisé. Connectez-vous." }, { status: 401 });
    }
    const sellerId = sellerContext.sellerId;

    const formData = await request.formData();
    const file = formData.get("file") as File | null;
    const rawFolder = (formData.get("folder") as string) || "misc";
    const folder = ALLOWED_FOLDERS.has(rawFolder) ? rawFolder : "misc";
    const folderName = folder;
    const requestedShopId = formData.get("shopId");
    const shopId =
      (typeof requestedShopId === "string" ? requestedShopId.trim() : "") ||
      sellerContext.shop?.id ||
      "";
    const fileType = (formData.get("fileType") as string) || "image"; // "image" | "video"

    if (!file) {
      return NextResponse.json({ error: "Aucun fichier fourni." }, { status: 400 });
    }

    let keyPrefix = "misc";
    if (folderName === "misc") {
      keyPrefix = "misc";
    } else if (shopId) {
      const db = await getDb();
      const ownedShop = await db
        .select({ id: shops.id })
        .from(shops)
        .where(and(eq(shops.id, shopId), eq(shops.ownerId, sellerId)))
        .get();

      if (!ownedShop) {
        return NextResponse.json({ error: "Boutique introuvable ou accès refusé." }, { status: 403 });
      }
      keyPrefix = `shops/${ownedShop.id}/${folderName}`;
    } else if (folderName === "logos" || folderName === "covers") {
      keyPrefix = `pending/${sellerId}/${folderName}`;
    } else {
      return NextResponse.json({ error: "Sélectionne une boutique avant d’envoyer un média produit." }, { status: 400 });
    }

    if (fileType === "video") {
      let videoMeta: { mimeType: string; extension: string };
      try {
        videoMeta = resolveVideoType(file);
      } catch {
        return NextResponse.json(
          { error: "Type de vidéo non supporté. Utilisez MP4, WebM ou MOV." },
          { status: 400 }
        );
      }

      if (file.size > MAX_VIDEO_SIZE_BYTES) {
        return NextResponse.json(
          { error: "La vidéo est trop grande (max 60 MB)." },
          { status: 400 }
        );
      }

      const arrayBuffer = await file.arrayBuffer();
      if (!matchesVideoSignature(new Uint8Array(arrayBuffer))) {
        return NextResponse.json(
          { error: "Le contenu du fichier vidéo ne correspond pas à un format supporté." },
          { status: 400 }
        );
      }

      const mediaBucket = await getMediaBucket();
      const key = `${keyPrefix}/${ulid()}.${videoMeta.extension}`;

      await mediaBucket.put(key, arrayBuffer, {
        httpMetadata: {
          contentType: videoMeta.mimeType,
          cacheControl: "public, max-age=31536000, immutable",
        },
        customMetadata: {
          uploadedBy: sellerId,
          ...(shopId ? { shopId } : {}),
          originalName: file.name || "video",
        },
      });

      return NextResponse.json({ key });
    }

    // --- Image upload (default) ---
    let imageMeta: { mimeType: string; extension: string };
    try {
      imageMeta = resolveImageType(file);
    } catch {
      return NextResponse.json(
        { error: "Type de fichier non supporté. Utilisez JPEG, PNG, WebP, AVIF, HEIC ou HEIF." },
        { status: 400 }
      );
    }

    if (file.size > MAX_IMAGE_SIZE_BYTES) {
      return NextResponse.json(
        { error: "Le fichier est trop grand (max 8 MB)." },
        { status: 400 }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    if (!matchesImageSignature(new Uint8Array(arrayBuffer))) {
      return NextResponse.json(
        { error: "Le contenu du fichier image est invalide ou corrompu." },
        { status: 400 }
      );
    }

    const mediaBucket = await getMediaBucket();
    const key = `${keyPrefix}/${ulid()}.${imageMeta.extension}`;

    await mediaBucket.put(key, arrayBuffer, {
      httpMetadata: {
        contentType: imageMeta.mimeType,
        cacheControl: "public, max-age=31536000, immutable",
      },
      customMetadata: {
        uploadedBy: sellerId,
        ...(shopId ? { shopId } : {}),
        originalName: file.name || "image",
      },
    });

    return NextResponse.json({ key });
  } catch (error) {
    console.error("Erreur lors de l'envoi du fichier sur R2:", error);
    await logSystemEvent({
      level: "error",
      category: "upload",
      message: "Échec envoi fichier sur R2",
      details: { error: error instanceof Error ? error.message : String(error) },
    });
    return NextResponse.json(
      { error: "Erreur lors de l'enregistrement du fichier." },
      { status: 500 }
    );
  }
}
