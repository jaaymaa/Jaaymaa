import { NextRequest, NextResponse } from "next/server";
import { exploreProducts } from "@/services/product.service";
import { EXPLORE_PRODUCTS_PER_PAGE } from "@/lib/explore-constants";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const q = searchParams.get("q")?.trim() || "";
  const cat = searchParams.get("cat") || "";
  const page = parseInt(searchParams.get("page") || "1", 10) || 1;
  const rawLimit = parseInt(searchParams.get("limit") || String(EXPLORE_PRODUCTS_PER_PAGE), 10);
  const limit = Math.max(1, Math.min(30, Number.isFinite(rawLimit) ? rawLimit : EXPLORE_PRODUCTS_PER_PAGE));

  try {
    const res = await exploreProducts({
      q,
      category: cat === "Tous" ? "" : cat,
      page,
      limit,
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
