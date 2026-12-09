import { getDb } from "@/db";
import { normalizePhone } from "@/lib/phone";
import { allowNativeAdminLogin, nativeAdminJson } from "@/lib/native-admin-api";
import { nativeSellerJson, requireNativeSeller } from "@/lib/native-seller-api";
import { loginUser, revokeSession } from "@/services/auth.service";
import { isUserAdmin } from "@/services/admin.service";

const SESSION_SECONDS = 30 * 24 * 60 * 60;

export async function GET(request: Request) {
  const auth = await requireNativeSeller(request);
  if (!auth.ok) return auth.response;
  return nativeSellerJson({
    ok: true,
    seller: {
      phone: auth.identity.phone,
      name: auth.identity.name,
      hasShop: Boolean(auth.identity.shop),
    },
  });
}

export async function POST(request: Request) {
  let body: { phone?: unknown; password?: unknown };
  try {
    body = await request.json();
  } catch {
    return nativeSellerJson({ error: "Requête invalide." }, 400);
  }

  if (typeof body.phone !== "string" || body.phone.length > 32 || typeof body.password !== "string" || body.password.length < 1 || body.password.length > 1024) {
    return nativeSellerJson({ error: "Numéro ou mot de passe invalide." }, 400);
  }

  try {
    if (!(await allowNativeAdminLogin(request))) {
      const response = nativeAdminJson({ error: "Trop de tentatives. Réessaie dans 15 minutes." }, 429);
      response.headers.set("Retry-After", "900");
      return response;
    }

    const phone = normalizePhone(body.phone);
    if (!phone) return nativeSellerJson({ error: "Identifiants incorrects." }, 401);

    const result = await loginUser({ phone, password: body.password });
    if (isUserAdmin(result.user.phone)) {
      try {
        await revokeSession(await getDb(), result.token);
      } catch {
        // Ne jamais retourner de session administrateur depuis la connexion vendeur.
      }
      return nativeSellerJson({ error: "Ce compte utilise la connexion administrateur." }, 403);
    }

    return nativeSellerJson({
      accessToken: result.token,
      tokenType: "Bearer",
      expiresIn: SESSION_SECONDS,
      seller: { phone: result.user.phone, name: result.user.name || "Vendeur", hasShop: Boolean(result.shop) },
    });
  } catch (error) {
    if (error instanceof Error && error.message === "Identifiants incorrects.") {
      return nativeSellerJson({ error: "Identifiants incorrects." }, 401);
    }
    return nativeSellerJson({ error: "Connexion indisponible. Réessaie dans un instant." }, 503);
  }
}

export async function DELETE(request: Request) {
  const auth = await requireNativeSeller(request);
  if (!auth.ok) return auth.response;
  try {
    await revokeSession(await getDb(), auth.identity.token);
    return nativeSellerJson({ success: true });
  } catch {
    return nativeSellerJson({ error: "Déconnexion indisponible. Réessaie." }, 503);
  }
}
