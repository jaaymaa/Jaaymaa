import { NextResponse } from "next/server";
import { getDb } from "@/db";
import { validateSession } from "@/services/auth.service";
import { isUserAdmin } from "@/services/admin.service";
import type { Shop } from "@/types/schema";

export type NativeSellerIdentity = {
  token: string;
  sellerId: string;
  phone: string;
  name: string;
  shop: Shop | null;
};

export function nativeSellerJson(data: unknown, status = 200) {
  return NextResponse.json(data, {
    status,
    headers: { "Cache-Control": "no-store, max-age=0" },
  });
}

export async function requireNativeSeller(request: Request): Promise<
  | { ok: true; identity: NativeSellerIdentity }
  | { ok: false; response: NextResponse }
> {
  const authorization = request.headers.get("authorization") || "";
  const match = authorization.match(/^Bearer ([a-f\d]{64})$/i);
  if (!match) {
    return { ok: false, response: nativeSellerJson({ error: "Session requise." }, 401) };
  }

  try {
    const token = match[1];
    const session = await validateSession(await getDb(), token);
    if (!session) {
      return { ok: false, response: nativeSellerJson({ error: "Session expirée. Reconnecte-toi." }, 401) };
    }
    if (isUserAdmin(session.user.phone)) {
      return { ok: false, response: nativeSellerJson({ error: "Utilise la connexion administrateur pour ce compte." }, 403) };
    }
    return {
      ok: true,
      identity: {
        token,
        sellerId: session.user.id,
        phone: session.user.phone,
        name: session.user.name || "Vendeur",
        shop: session.shop,
      },
    };
  } catch {
    return { ok: false, response: nativeSellerJson({ error: "Service temporairement indisponible." }, 503) };
  }
}
