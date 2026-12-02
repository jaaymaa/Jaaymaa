"use server";

import { normalizePhone } from "@/lib/phone";
import { setSessionCookie, clearSessionCookie } from "@/lib/auth";
import { registerUser, loginUser } from "@/services/auth.service";
import { createShop } from "@/services/shop.service";
import { isAvailableSlug, suggestSlug } from "@/lib/slug";
import { getDb, shops } from "@/db";
import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import {
  checkLoginRateLimitDistributed,
  recordLoginFailureDistributed,
  resetLoginRateLimitDistributed,
  extractClientIpFromHeaders,
} from "@/lib/rate-limit";

export type AuthResult = {
  error?: string;
  success?: boolean;
};

export async function registerSeller(
  _prevState: unknown,
  formData: FormData
): Promise<AuthResult> {
  const rawPhone = formData.get("phone") as string;
  const password = formData.get("password") as string;
  const shopName = (formData.get("shopName") as string)?.trim() || "";
  const rawSlug = (formData.get("slug") as string)?.trim() || "";
  const name = (formData.get("name") as string)?.trim() || shopName || "Vendeur";

  if (!rawPhone || !password) {
    return { error: "Tous les champs sont obligatoires." };
  }

  if (password.length < 6) {
    return { error: "Le mot de passe doit contenir au moins 6 caractères." };
  }

  const phone = normalizePhone(rawPhone);
  if (!phone) {
    return { error: "Le numéro de téléphone n'est pas valide." };
  }

  try {
    const res = await registerUser({ phone, password, name });
    if (res?.token) {
      if (res?.user?.id && shopName) {
        try {
          const baseSlug = suggestSlug(rawSlug || shopName) || "ma-boutique";
          let slug = isAvailableSlug(baseSlug) ? baseSlug : `${baseSlug}-${Math.floor(100 + Math.random() * 900)}`;
          const db = await getDb();
          let counter = 1;
          while (await db.select({ id: shops.id }).from(shops).where(eq(shops.slug, slug)).get()) {
            slug = `${baseSlug}-${counter}`;
            counter++;
          }
          await createShop(
            {
              name: shopName,
              slug,
              whatsapp: phone,
            },
            res.user.id,
            db
          );
        } catch (shopErr) {
          console.error("Erreur création boutique lors de l'inscription:", shopErr);
        }
      }

      await setSessionCookie(res.token);
      return { success: true };
    }
    return { error: "Erreur lors de l'inscription." };
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Erreur lors de l'inscription.";
    return { error: msg };
  }
}

export async function loginSeller(
  _prevState: unknown,
  formData: FormData
): Promise<AuthResult> {
  const rawPhone = formData.get("phone") as string;
  const password = formData.get("password") as string;

  if (!rawPhone || !password) {
    return { error: "Tous les champs sont obligatoires." };
  }

  const phone = normalizePhone(rawPhone);
  if (!phone) {
    return { error: "Le numéro de téléphone n'est pas valide." };
  }

  let clientIp = "unknown";
  try {
    const headerList = await headers();
    clientIp = extractClientIpFromHeaders(headerList);
  } catch {
    // Si l'accès aux headers échoue en dehors du cycle de requête
  }

  // Vérification de sécurité anti-bruteforce (par numéro et par IP)
  const rateLimit = await checkLoginRateLimitDistributed({ phone, ip: clientIp });
  if (!rateLimit.allowed) {
    const minutes = Math.ceil((rateLimit.retryAfterSeconds ?? 60) / 60);
    return {
      error: `Trop de tentatives de connexion échouées. Par sécurité, réessaie dans ${minutes} minute${minutes > 1 ? "s" : ""}.`,
    };
  }

  try {
    const res = await loginUser({ phone, password });
    if (res?.token) {
      await resetLoginRateLimitDistributed({ phone, ip: clientIp });
      await setSessionCookie(res.token);
      return { success: true };
    }
    await recordLoginFailureDistributed({ phone, ip: clientIp });
    return { error: "Identifiants incorrects." };
  } catch (error) {
    if (error instanceof Error && error.message === "Identifiants incorrects.") {
      await recordLoginFailureDistributed({ phone, ip: clientIp });
      return { error: "Identifiants incorrects." };
    }
    return { error: "La connexion est momentanément indisponible. Réessaie dans un instant." };
  }
}

export async function logoutSeller(): Promise<void> {
  await clearSessionCookie();
}

export async function logoutAndRedirectToLogin(): Promise<never> {
  await clearSessionCookie();
  redirect("/connexion");
}
