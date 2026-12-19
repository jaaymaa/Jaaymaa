"use server";

import { normalizePhone } from "@/lib/phone";
import { setSessionCookie, clearSessionCookie } from "@/lib/auth";
import { registerUser, loginUser, resetUserPasswordByPhone } from "@/services/auth.service";
import { createShop } from "@/services/shop.service";
import { isAvailableSlug, suggestSlug } from "@/lib/slug";
import { getDb, shops, users } from "@/db";
import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import {
  checkLoginRateLimitDistributed,
  checkOtpIpRateLimitDistributed,
  recordLoginFailureDistributed,
  resetLoginRateLimitDistributed,
  extractClientIpFromHeaders,
} from "@/lib/rate-limit";
import { clearOtpCode, createOtpCode, verifyOtpCode } from "@/services/otp.service";
import { isWhatsAppGatewayConfigured, sendWhatsAppOtp } from "@/services/whatsapp-gateway.service";
import { logSystemEvent } from "@/services/logger.service";

export type AuthResult = {
  error?: string;
  success?: boolean;
  requiresOtp?: boolean;
};

async function getClientIpSafe(): Promise<string> {
  try {
    const headerList = await headers();
    return extractClientIpFromHeaders(headerList);
  } catch {
    return "unknown";
  }
}

async function enforceOtpIpRateLimit(): Promise<string | null> {
  const ip = await getClientIpSafe();
  const rateLimit = await checkOtpIpRateLimitDistributed({ ip });
  if (!rateLimit.allowed) {
    await logSystemEvent({
      level: "warn",
      category: "auth",
      message: "Rate-limit OTP par IP déclenché",
      details: { ip, retryAfterSeconds: rateLimit.retryAfterSeconds },
    });
    const minutes = Math.ceil((rateLimit.retryAfterSeconds ?? 60) / 60);
    return `Trop de demandes de code. Réessaie dans ${minutes} minute${minutes > 1 ? "s" : ""}.`;
  }
  return null;
}

export async function requestRegistrationOtp(rawPhone: string): Promise<AuthResult> {
  const phone = normalizePhone(rawPhone || "");
  if (!phone) {
    return { error: "Le numéro de téléphone n'est pas valide." };
  }

  if (!isWhatsAppGatewayConfigured()) {
    return { error: "Le service de vérification WhatsApp n'est pas configuré." };
  }

  const db = await getDb();
  const existing = await db.select({ id: users.id }).from(users).where(eq(users.phone, phone)).get();
  if (existing) {
    return { error: "Un compte existe déjà avec ce numéro. Connecte-toi." };
  }

  const ipLimitError = await enforceOtpIpRateLimit();
  if (ipLimitError) {
    return { error: ipLimitError };
  }

  const otp = await createOtpCode({ phone, purpose: "register" });
  if (otp.error || !otp.code) {
    return { error: otp.error || "Impossible de générer le code." };
  }

  const sent = await sendWhatsAppOtp(phone, otp.code, "register");
  if (!sent.sent) {
    await clearOtpCode({ phone, purpose: "register" });
    return { error: sent.error || "Impossible d'envoyer le code sur WhatsApp." };
  }

  return { success: true, requiresOtp: true };
}

export async function requestPasswordResetOtp(rawPhone: string): Promise<AuthResult> {
  const phone = normalizePhone(rawPhone || "");
  if (!phone) {
    return { error: "Le numéro de téléphone n'est pas valide." };
  }

  if (!isWhatsAppGatewayConfigured()) {
    return { error: "Le service WhatsApp n'est pas disponible pour le moment." };
  }

  const db = await getDb();
  const existing = await db.select({ id: users.id }).from(users).where(eq(users.phone, phone)).get();
  if (!existing) {
    return { error: "Aucun compte n'est associé à ce numéro." };
  }

  const ipLimitError = await enforceOtpIpRateLimit();
  if (ipLimitError) {
    return { error: ipLimitError };
  }

  const otp = await createOtpCode({ phone, purpose: "reset_password" });
  if (otp.error || !otp.code) {
    return { error: otp.error || "Impossible de générer le code." };
  }

  const sent = await sendWhatsAppOtp(phone, otp.code, "reset_password");
  if (!sent.sent) {
    await clearOtpCode({ phone, purpose: "reset_password" });
    return { error: sent.error || "Impossible d'envoyer le code sur WhatsApp." };
  }

  return { success: true, requiresOtp: true };
}

export async function confirmPasswordReset(params: {
  phone: string;
  otpCode: string;
  newPassword: string;
}): Promise<AuthResult> {
  const phone = normalizePhone(params.phone || "");
  if (!phone) {
    return { error: "Le numéro de téléphone n'est pas valide." };
  }
  if (!params.newPassword || params.newPassword.length < 6) {
    return { error: "Le nouveau mot de passe doit contenir au moins 6 caractères." };
  }

  const verification = await verifyOtpCode({
    phone,
    purpose: "reset_password",
    code: params.otpCode || "",
  });
  if (!verification.valid) {
    return { error: verification.error || "Code invalide." };
  }

  const db = await getDb();
  const updated = await resetUserPasswordByPhone(db, phone, params.newPassword);
  if (!updated) {
    return { error: "Impossible de réinitialiser le mot de passe pour ce numéro." };
  }

  return { success: true };
}

export async function registerSeller(
  _prevState: unknown,
  formData: FormData
): Promise<AuthResult> {
  const rawPhone = formData.get("phone") as string;
  const password = formData.get("password") as string;
  const otpCode = (formData.get("otpCode") as string)?.trim() || "";
  const shopName = (formData.get("shopName") as string)?.trim() || "";
  const rawSlug = (formData.get("slug") as string)?.trim() || "";
  const name = (formData.get("name") as string)?.trim() || shopName || "";

  if (!name || !rawPhone || !password) {
    return { error: "Tous les champs sont obligatoires." };
  }

  if (name.length < 2 || name.length > 80) {
    return { error: "Le nom doit contenir entre 2 et 80 caractères." };
  }

  if (password.length < 6) {
    return { error: "Le mot de passe doit contenir au moins 6 caractères." };
  }

  const phone = normalizePhone(rawPhone);
  if (!phone) {
    return { error: "Le numéro de téléphone n'est pas valide." };
  }

  if (isWhatsAppGatewayConfigured()) {
    if (!otpCode) {
      const otpRes = await requestRegistrationOtp(phone);
      if (otpRes.error) return { error: otpRes.error };
      return { requiresOtp: true };
    }

    const verification = await verifyOtpCode({
      phone,
      purpose: "register",
      code: otpCode,
    });
    if (!verification.valid) {
      return { error: verification.error || "Code de vérification invalide.", requiresOtp: true };
    }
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
          await logSystemEvent({
            level: "error",
            category: "auth",
            message: "Échec création boutique lors de l'inscription",
            userId: res.user.id,
            phone,
            details: { error: shopErr instanceof Error ? shopErr.message : String(shopErr) },
          });
        }
      }

      await setSessionCookie(res.token);
      return { success: true };
    }
    return { error: "Erreur lors de l'inscription." };
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Erreur lors de l'inscription.";
    await logSystemEvent({
      level: "error",
      category: "auth",
      message: `Échec inscription vendeur : ${msg}`,
      phone,
    });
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

  const clientIp = await getClientIpSafe();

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
    await logSystemEvent({
      level: "error",
      category: "auth",
      message: "Erreur inattendue lors de la connexion vendeur",
      phone,
      details: { error: error instanceof Error ? error.message : String(error) },
    });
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
