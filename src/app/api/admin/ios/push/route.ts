import { nativeAdminJson, requireNativeAdmin } from "@/lib/native-admin-api";
import {
  isNativeAdminPushConfigured,
  registerNativePushToken,
  removeNativePushToken,
  type ApnsEnvironment,
} from "@/services/native-push.service";

function validDeviceToken(value: unknown): value is string {
  return typeof value === "string" && /^(?:[a-fA-F0-9]{2}){16,128}$/.test(value);
}

export async function POST(request: Request) {
  const auth = await requireNativeAdmin(request);
  if (!auth.ok) return auth.response;

  let body: { token?: unknown; environment?: unknown };
  try {
    body = await request.json();
  } catch {
    return nativeAdminJson({ error: "Requête invalide." }, 400);
  }

  if (!validDeviceToken(body.token)) {
    return nativeAdminJson({ error: "Jeton Apple invalide." }, 400);
  }
  if (body.environment !== "sandbox" && body.environment !== "production") {
    return nativeAdminJson({ error: "Environnement Apple invalide." }, 400);
  }

  try {
    await registerNativePushToken({
      userId: auth.identity.userId,
      token: body.token.toLowerCase(),
      environment: body.environment as ApnsEnvironment,
    });
    return nativeAdminJson({ success: true, configured: isNativeAdminPushConfigured() });
  } catch {
    return nativeAdminJson({ error: "Impossible d’enregistrer cet iPhone pour les notifications." }, 503);
  }
}

export async function DELETE(request: Request) {
  const auth = await requireNativeAdmin(request);
  if (!auth.ok) return auth.response;

  let body: { token?: unknown };
  try {
    body = await request.json();
  } catch {
    return nativeAdminJson({ error: "Requête invalide." }, 400);
  }

  if (!validDeviceToken(body.token)) {
    return nativeAdminJson({ error: "Jeton Apple invalide." }, 400);
  }

  try {
    await removeNativePushToken(auth.identity.userId, body.token.toLowerCase());
    return nativeAdminJson({ success: true });
  } catch {
    return nativeAdminJson({ error: "Impossible de désactiver les notifications sur cet iPhone." }, 503);
  }
}
