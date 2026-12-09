import { createHash } from "node:crypto";
import { eq, lt } from "drizzle-orm";
import { NextResponse } from "next/server";
import { adminMobileLoginAttempts, getDb, type AppDb } from "@/db";
import { validateSession } from "@/services/auth.service";
import { isUserAdmin } from "@/services/admin.service";

export const LOGIN_WINDOW_MS = 15 * 60 * 1000;
export const LOGIN_ATTEMPT_LIMIT = 8;

export type NativeAdminIdentity = {
  token: string;
  phone: string;
  userId: string;
};

export function hashClientIp(ip: string): string {
  return createHash("sha256").update(ip.trim() || "unknown").digest("hex");
}

export function extractClientIp(request: Request): string {
  return (
    request.headers.get("cf-connecting-ip") ||
    request.headers.get("x-real-ip") ||
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    "unknown"
  );
}

export async function pruneExpiredLoginAttempts(customDb?: AppDb, maxAgeHours = 24) {
  try {
    const db = customDb || (await getDb());
    const cutoff = new Date(Date.now() - maxAgeHours * 60 * 60 * 1000);
    await db
      .delete(adminMobileLoginAttempts)
      .where(lt(adminMobileLoginAttempts.windowStartedAt, cutoff));
  } catch (error) {
    console.error("Failed to prune expired admin login attempts:", error);
  }
}

export function nativeAdminJson(data: unknown, status = 200) {
  return NextResponse.json(data, {
    status,
    headers: { "Cache-Control": "no-store, max-age=0" },
  });
}

/** Store only a hash of the client IP and cap password attempts over a rolling window. */
export async function allowNativeAdminLogin(request: Request, customDb?: AppDb): Promise<boolean> {
  try {
    const ip = extractClientIp(request);
    const id = hashClientIp(ip);
    const db = customDb || (await getDb());
    const now = new Date();
    const cutoff = new Date(now.getTime() - LOGIN_WINDOW_MS);

    const current = await db
      .select({ attempts: adminMobileLoginAttempts.attempts, windowStartedAt: adminMobileLoginAttempts.windowStartedAt })
      .from(adminMobileLoginAttempts)
      .where(eq(adminMobileLoginAttempts.id, id))
      .get();

    if (current && current.windowStartedAt > cutoff) {
      if (current.attempts >= LOGIN_ATTEMPT_LIMIT) {
        return false;
      }
      await db
        .update(adminMobileLoginAttempts)
        .set({ attempts: current.attempts + 1 })
        .where(eq(adminMobileLoginAttempts.id, id));
    } else {
      await db
        .insert(adminMobileLoginAttempts)
        .values({ id, windowStartedAt: now, attempts: 1 })
        .onConflictDoUpdate({
          target: adminMobileLoginAttempts.id,
          set: { attempts: 1, windowStartedAt: now },
        });
    }

    // Prune expired IP hashes occasionally so this table stays small.
    if (Math.random() < 0.02) {
      pruneExpiredLoginAttempts(db);
    }

    return true;
  } catch (error) {
    console.error("Rate-limit check skipped on error:", error);
    return true; // Fail-open: do not block legitimate admin login if rate limiter encounters an error
  }
}

export async function requireNativeAdmin(request: Request): Promise<
  | { ok: true; identity: NativeAdminIdentity }
  | { ok: false; response: NextResponse }
> {
  const authorization = request.headers.get("authorization") || "";
  const match = authorization.match(/^Bearer ([a-f\d]{64})$/i);
  if (!match) {
    return { ok: false, response: nativeAdminJson({ error: "Session requise." }, 401) };
  }

  try {
    const token = match[1];
    const db = await getDb();
    const session = await validateSession(db, token);
    if (!session) {
      return { ok: false, response: nativeAdminJson({ error: "Session expirée. Reconnecte-toi." }, 401) };
    }
    if (!isUserAdmin(session.user.phone)) {
      return { ok: false, response: nativeAdminJson({ error: "Accès administrateur refusé." }, 403) };
    }
    return { ok: true, identity: { token, phone: session.user.phone, userId: session.user.id } };
  } catch {
    return { ok: false, response: nativeAdminJson({ error: "Service temporairement indisponible." }, 503) };
  }
}
