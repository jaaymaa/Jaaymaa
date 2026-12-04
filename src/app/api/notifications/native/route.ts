import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb, nativePushTokens } from "@/db";
import { getCurrentSellerContextStrict } from "@/lib/auth";
import {
  isNativePushConfigured,
  registerNativePushToken,
  removeNativePushToken,
  type ApnsEnvironment,
} from "@/services/native-push.service";

function json(data: unknown, status = 200) {
  return NextResponse.json(data, {
    status,
    headers: { "Cache-Control": "no-store, max-age=0" },
  });
}

type SellerResult = { sellerId: string } | { response: NextResponse };

async function getSeller(): Promise<SellerResult> {
  try {
    const context = await getCurrentSellerContextStrict();
    if (!context) return { response: json({ error: "Connecte-toi à ton espace vendeur." }, 401) };
    if (!context.shop || context.shop.ownerId !== context.sellerId) {
      return { response: json({ error: "Une boutique vendeuse est nécessaire pour activer les alertes de commande." }, 403) };
    }
    return { sellerId: context.sellerId };
  } catch {
    return { response: json({ error: "Service temporairement indisponible." }, 503) };
  }
}

export async function GET(request: Request) {
  const seller = await getSeller();
  if ("response" in seller) return seller.response;

  try {
    const deviceToken = request.headers.get("x-jaaymaa-device-token")?.toLowerCase();
    if (deviceToken && !/^(?:[a-f0-9]{2}){16,128}$/.test(deviceToken)) {
      return json({ error: "Jeton Apple invalide." }, 400);
    }
    const db = await getDb();
    const devices = await db
      .select({ id: nativePushTokens.id })
      .from(nativePushTokens)
      .where(deviceToken
        ? and(eq(nativePushTokens.userId, seller.sellerId), eq(nativePushTokens.token, deviceToken))
        : eq(nativePushTokens.userId, seller.sellerId))
      .all();
    return json({ enabled: devices.length > 0, configured: isNativePushConfigured() });
  } catch {
    return json({ error: "Les notifications de cet appareil ne sont pas encore disponibles." }, 503);
  }
}

export async function POST(request: Request) {
  const seller = await getSeller();
  if ("response" in seller) return seller.response;

  let body: { token?: unknown; environment?: unknown };
  try {
    body = await request.json();
  } catch {
    return json({ error: "Requête invalide." }, 400);
  }

  const token = typeof body.token === "string" ? body.token : "";
  const environment = body.environment;
  if (!/^(?:[a-fA-F0-9]{2}){16,128}$/.test(token)) {
    return json({ error: "Jeton Apple invalide." }, 400);
  }
  if (environment !== "sandbox" && environment !== "production") {
    return json({ error: "Environnement Apple invalide." }, 400);
  }

  try {
    await registerNativePushToken({
      userId: seller.sellerId,
      token: token.toLowerCase(),
      environment: environment as ApnsEnvironment,
    });
    return json({ success: true, configured: isNativePushConfigured() });
  } catch {
    return json({ error: "Impossible d’enregistrer les notifications sur cet appareil." }, 503);
  }
}

export async function DELETE(request: Request) {
  const seller = await getSeller();
  if ("response" in seller) return seller.response;

  let body: { token?: unknown };
  try {
    body = await request.json();
  } catch {
    return json({ error: "Requête invalide." }, 400);
  }
  const token = typeof body.token === "string" ? body.token : "";
  if (!/^(?:[a-fA-F0-9]{2}){16,128}$/.test(token)) {
    return json({ error: "Jeton Apple invalide." }, 400);
  }

  try {
    await removeNativePushToken(seller.sellerId, token.toLowerCase());
    return json({ success: true });
  } catch {
    return json({ error: "Impossible de désactiver les notifications sur cet appareil." }, 503);
  }
}
