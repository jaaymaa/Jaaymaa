"use server";

import { normalizePhone } from "@/lib/phone";
import { setSessionCookie, clearSessionCookie } from "@/lib/auth";
import { registerUser, loginUser } from "@/services/auth.service";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import {
  checkLoginRateLimit,
  recordLoginFailure,
  resetLoginRateLimit,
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
  const name = (formData.get("name") as string) || "Vendeur";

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
  const rateLimit = checkLoginRateLimit({ phone, ip: clientIp });
  if (!rateLimit.allowed) {
    const minutes = Math.ceil((rateLimit.retryAfterSeconds ?? 60) / 60);
    return {
      error: `Trop de tentatives de connexion échouées. Par sécurité, réessaie dans ${minutes} minute${minutes > 1 ? "s" : ""}.`,
    };
  }

  try {
    const res = await loginUser({ phone, password });
    if (res?.token) {
      resetLoginRateLimit({ phone, ip: clientIp });
      await setSessionCookie(res.token);
      return { success: true };
    }
    recordLoginFailure({ phone, ip: clientIp });
    return { error: "Identifiants incorrects." };
  } catch (error) {
    if (error instanceof Error && error.message === "Identifiants incorrects.") {
      recordLoginFailure({ phone, ip: clientIp });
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
