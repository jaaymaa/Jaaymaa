import { NextResponse } from "next/server";
import { getPublicFeatures } from "@/services/admin.service";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const features = await getPublicFeatures();
    return NextResponse.json(features, {
      headers: {
        "Cache-Control": "public, s-maxage=60, stale-while-revalidate=120",
        "CDN-Cache-Control": "public, s-maxage=60, stale-while-revalidate=120",
        "Cloudflare-CDN-Cache-Control": "public, max-age=60, stale-while-revalidate=120",
      },
    });
  } catch {
    return NextResponse.json(
      { explorerEnabled: true, maintenanceEnabled: false },
      {
        headers: {
          "Cache-Control": "public, s-maxage=30, stale-while-revalidate=60",
          "Cloudflare-CDN-Cache-Control": "public, max-age=30, stale-while-revalidate=60",
        },
      }
    );
  }
}

