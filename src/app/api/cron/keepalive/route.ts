import { NextResponse } from "next/server";
import { purgeExpiredDeletedShops } from "@/services/shop.service";

export const dynamic = "force-dynamic";

export async function GET() {
  let purgedShops = 0;
  try {
    const res = await purgeExpiredDeletedShops();
    purgedShops = res.purgedCount;
  } catch {
    // Keepalive must never fail
  }

  return NextResponse.json(
    {
      ok: true,
      service: "Jaaymaa",
      purgedShops,
      timestamp: new Date().toISOString(),
    },
    {
      headers: {
        "Cache-Control": "no-store, max-age=0",
      },
    }
  );
}
