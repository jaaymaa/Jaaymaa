import { NextResponse } from "next/server";
import { getDb } from "@/db";
import { sql } from "drizzle-orm";

export const dynamic = "force-dynamic";

export async function GET() {
  const startTime = Date.now();
  let healthy = false;

  try {
    const db = await getDb();
    const result = await db.run(sql`SELECT 1 as alive`);
    healthy = Boolean(result);
  } catch (err) {
    console.error("Health check error:", err);
  }

  return NextResponse.json(
    {
      status: healthy ? "healthy" : "degraded",
      durationMs: Date.now() - startTime,
      timestamp: new Date().toISOString(),
    },
    {
      status: healthy ? 200 : 503,
      headers: {
        "Cache-Control": "no-store, max-age=0",
      },
    }
  );
}
