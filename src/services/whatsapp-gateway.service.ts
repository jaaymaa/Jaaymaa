import { normalizePhone } from "@/lib/phone";
import { logSystemEvent } from "@/services/logger.service";

const GATEWAY_TIMEOUT_MS = 25000;

export function isWhatsAppGatewayConfigured(): boolean {
  return Boolean(process.env.WHATSAPP_GATEWAY_URL?.trim());
}

export async function getWhatsAppGatewayHealth(): Promise<{
  configured: boolean;
  reachable: boolean;
  connected: boolean;
  hasQr?: boolean;
  error?: string;
}> {
  const baseUrl = process.env.WHATSAPP_GATEWAY_URL?.trim().replace(/\/+$/, "");
  const secret = process.env.WHATSAPP_GATEWAY_SECRET?.trim();
  if (!baseUrl) {
    return { configured: false, reachable: false, connected: false };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);
  try {
    const healthRes = await fetch(`${baseUrl}/health`, {
      cache: "no-store",
      signal: controller.signal,
    });
    if (!healthRes.ok) {
      return {
        configured: true,
        reachable: false,
        connected: false,
        error: `HTTP ${healthRes.status}`,
      };
    }
    const healthData = (await healthRes.json().catch(() => ({}))) as { ok?: boolean; connected?: boolean };
    const connected = Boolean(healthData.connected);

    let hasQr = false;
    if (!connected && secret) {
      const qrRes = await fetch(`${baseUrl}/qr`, {
        headers: { Authorization: `Bearer ${secret}` },
        cache: "no-store",
        signal: AbortSignal.timeout(4000),
      }).catch(() => null);
      if (qrRes?.ok) {
        const qrData = (await qrRes.json().catch(() => null)) as { hasQr?: boolean } | null;
        hasQr = Boolean(qrData?.hasQr);
      }
    }

    return {
      configured: true,
      reachable: true,
      connected,
      hasQr,
    };
  } catch (err) {
    return {
      configured: true,
      reachable: false,
      connected: false,
      error: err instanceof Error ? err.message : "Service injoignable",
    };
  } finally {
    clearTimeout(timeout);
  }
}

export async function getWhatsAppGatewayQr(): Promise<{
  configured: boolean;
  connected: boolean;
  hasQr: boolean;
  qr: string | null;
  error?: string;
}> {
  const baseUrl = process.env.WHATSAPP_GATEWAY_URL?.trim().replace(/\/+$/, "");
  const secret = process.env.WHATSAPP_GATEWAY_SECRET?.trim();
  if (!baseUrl) {
    return { configured: false, connected: false, hasQr: false, qr: null, error: "Passerelle non configurée." };
  }

  try {
    const res = await fetch(`${baseUrl}/qr`, {
      headers: secret ? { Authorization: `Bearer ${secret}` } : {},
      cache: "no-store",
      signal: AbortSignal.timeout(7000),
    });
    if (!res.ok) {
      return {
        configured: true,
        connected: false,
        hasQr: false,
        qr: null,
        error: `Passerelle HTTP ${res.status}`,
      };
    }
    const data = (await res.json()) as { connected?: boolean; hasQr?: boolean; qr?: string | null };
    return {
      configured: true,
      connected: Boolean(data.connected),
      hasQr: Boolean(data.hasQr),
      qr: data.qr ?? null,
    };
  } catch (err) {
    return {
      configured: true,
      connected: false,
      hasQr: false,
      qr: null,
      error: err instanceof Error ? err.message : "Passerelle inaccessible.",
    };
  }
}

export async function sendWhatsAppText(
  toPhone: string,
  text: string
): Promise<{ sent: boolean; skipped?: boolean; error?: string }> {
  const baseUrl = process.env.WHATSAPP_GATEWAY_URL?.trim().replace(/\/+$/, "");
  const secret = process.env.WHATSAPP_GATEWAY_SECRET?.trim();
  if (!baseUrl) {
    return { sent: false, skipped: true };
  }

  const normalized = normalizePhone(toPhone);
  if (!normalized || !text.trim()) {
    return { sent: false, error: "Numéro ou message invalide." };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), GATEWAY_TIMEOUT_MS);

  try {
    const response = await fetch(`${baseUrl}/send`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(secret ? { Authorization: `Bearer ${secret}` } : {}),
      },
      body: JSON.stringify({
        to: normalized.replace(/\D/g, ""),
        text: text.trim().slice(0, 2000),
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      const payload = (await response.json().catch(() => null)) as {
        error?: string;
        code?: number | string | null;
        detail?: string;
      } | null;
      await logSystemEvent({
        level: "error",
        category: "whatsapp",
        message: `Passerelle WhatsApp HTTP ${response.status}`,
        phone: normalized,
        details: {
          status: response.status,
          ...(payload?.error ? { error: payload.error } : {}),
          ...(payload?.code !== undefined && payload?.code !== null ? { code: payload.code } : {}),
          ...(payload?.detail ? { detail: payload.detail } : {}),
        },
      });
      return { sent: false, error: "Le service WhatsApp est momentanément indisponible." };
    }

    return { sent: true };
  } catch (err) {
    await logSystemEvent({
      level: "error",
      category: "whatsapp",
      message: "Impossible de joindre la passerelle WhatsApp",
      phone: normalized,
      details: { error: err instanceof Error ? err.message : String(err) },
    });
    return { sent: false, error: "Impossible de joindre le service WhatsApp." };
  } finally {
    clearTimeout(timeout);
  }
}

export async function sendWhatsAppOtp(
  toPhone: string,
  code: string,
  purpose: "register" | "reset_password"
): Promise<{ sent: boolean; skipped?: boolean; error?: string }> {
  const message =
    purpose === "register"
      ? `Jaaymaa : ton code de confirmation d'inscription est *${code}*. Valable 10 minutes. Ne le partage avec personne.`
      : `Jaaymaa : ton code pour réinitialiser ton mot de passe est *${code}*. Valable 10 minutes. Ne le partage avec personne.`;

  return sendWhatsAppText(toPhone, message);
}
