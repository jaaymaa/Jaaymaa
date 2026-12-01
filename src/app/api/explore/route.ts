import { NextRequest, NextResponse } from "next/server";
import { exploreProducts } from "@/services/product.service";
import { resolveExplorerSeed } from "@/lib/explorer-seed";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const q = searchParams.get("q")?.trim() || "";
  const cat = searchParams.get("cat") || "";
  const page = parseInt(searchParams.get("page") || "1", 10) || 1;
  const rawLimit = parseInt(searchParams.get("limit") || "12", 10);
  const limit = Math.max(1, Math.min(30, Number.isFinite(rawLimit) ? rawLimit : 12));
  const seed = resolveExplorerSeed(searchParams.get("seed"));

  try {
    const res = await exploreProducts({
      q,
      category: cat === "Tous" ? "" : cat,
      page,
      limit,
      seed,
    });

    return NextResponse.json(res, {
      headers: {
        "Cache-Control": "public, s-maxage=120, stale-while-revalidate=300",
        "CDN-Cache-Control": "public, s-maxage=120, stale-while-revalidate=300",
        "Cloudflare-CDN-Cache-Control": "public, max-age=120, stale-while-revalidate=300",
        "Vary": "Accept-Encoding",
      },
    });
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Erreur explore";
    return NextResponse.json({ error: msg, items: [], hasNextPage: false }, { status: 500 });
  }
}
