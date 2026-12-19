import { createHash, randomInt, timingSafeEqual } from "node:crypto";
import type { RateLimitKvNamespace } from "@/lib/rate-limit";

export type OtpPurpose = "register" | "reset_password";

interface StoredOtpRecord {
  codeHash: string;
  attempts: number;
  createdAt: number;
  expiresAt: number;
}

const OTP_TTL_SECONDS = 10 * 60; // 10 minutes
const OTP_COOLDOWN_MS = 60 * 1000; // 60 secondes entre deux envois
const OTP_MAX_ATTEMPTS = 5;

const memoryOtpStore = new Map<string, StoredOtpRecord>();

function hashOtpCode(purpose: OtpPurpose, phone: string, code: string): string {
  return createHash("sha256").update(`${purpose}:${phone}:${code}`).digest("hex");
}

function getStorageKey(purpose: OtpPurpose, phone: string): string {
  return `otp:${purpose}:${phone}`;
}

async function resolveOtpKv(provided?: RateLimitKvNamespace | null): Promise<RateLimitKvNamespace | null> {
  if (provided !== undefined) return provided;
  try {
    const { getRoutingKV } = await import("@/db/client");
    return await getRoutingKV();
  } catch {
    return null;
  }
}

async function readOtpRecord(
  key: string,
  kv: RateLimitKvNamespace | null
): Promise<StoredOtpRecord | null> {
  if (!kv) {
    return memoryOtpStore.get(key) ?? null;
  }
  const raw = await kv.get(key);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as StoredOtpRecord;
  } catch {
    return null;
  }
}

async function writeOtpRecord(
  key: string,
  record: StoredOtpRecord,
  kv: RateLimitKvNamespace | null
): Promise<void> {
  if (!kv) {
    memoryOtpStore.set(key, record);
    return;
  }
  await kv.put(key, JSON.stringify(record), { expirationTtl: OTP_TTL_SECONDS });
}

async function deleteOtpRecord(
  key: string,
  kv: RateLimitKvNamespace | null
): Promise<void> {
  if (!kv) {
    memoryOtpStore.delete(key);
    return;
  }
  await kv.delete(key);
}

export async function createOtpCode(params: {
  phone: string;
  purpose: OtpPurpose;
  now?: number;
  kv?: RateLimitKvNamespace | null;
}): Promise<{ code?: string; error?: string; retryAfterSeconds?: number }> {
  const now = params.now ?? Date.now();
  const key = getStorageKey(params.purpose, params.phone);
  const kv = await resolveOtpKv(params.kv);

  const existing = await readOtpRecord(key, kv);
  if (existing && existing.expiresAt > now) {
    const elapsed = now - existing.createdAt;
    if (elapsed < OTP_COOLDOWN_MS) {
      const retryAfterSeconds = Math.ceil((OTP_COOLDOWN_MS - elapsed) / 1000);
      return {
        error: `Patiente ${retryAfterSeconds}s avant de demander un nouveau code.`,
        retryAfterSeconds,
      };
    }
  }

  const code = String(randomInt(100000, 1000000));
  const record: StoredOtpRecord = {
    codeHash: hashOtpCode(params.purpose, params.phone, code),
    attempts: 0,
    createdAt: now,
    expiresAt: now + OTP_TTL_SECONDS * 1000,
  };

  await writeOtpRecord(key, record, kv);
  return { code };
}

export async function verifyOtpCode(params: {
  phone: string;
  purpose: OtpPurpose;
  code: string;
  now?: number;
  kv?: RateLimitKvNamespace | null;
}): Promise<{ valid: boolean; error?: string }> {
  const now = params.now ?? Date.now();
  const cleanCode = params.code.replace(/\D/g, "");
  if (cleanCode.length !== 6) {
    return { valid: false, error: "Entre le code à 6 chiffres reçu sur WhatsApp." };
  }

  const key = getStorageKey(params.purpose, params.phone);
  const kv = await resolveOtpKv(params.kv);
  const record = await readOtpRecord(key, kv);

  if (!record || record.expiresAt <= now) {
    await deleteOtpRecord(key, kv);
    return { valid: false, error: "Ce code a expiré ou n'est plus valide. Demande un nouveau code." };
  }

  if (record.attempts >= OTP_MAX_ATTEMPTS) {
    await deleteOtpRecord(key, kv);
    return { valid: false, error: "Trop d'essais incorrects. Demande un nouveau code." };
  }

  const expectedBuf = Buffer.from(record.codeHash, "hex");
  const actualBuf = Buffer.from(hashOtpCode(params.purpose, params.phone, cleanCode), "hex");
  const matches = expectedBuf.length === actualBuf.length && timingSafeEqual(expectedBuf, actualBuf);

  if (!matches) {
    const nextAttempts = record.attempts + 1;
    if (nextAttempts >= OTP_MAX_ATTEMPTS) {
      await deleteOtpRecord(key, kv);
      return { valid: false, error: "Trop d'essais incorrects. Demande un nouveau code." };
    }
    await writeOtpRecord(key, { ...record, attempts: nextAttempts }, kv);
    return { valid: false, error: "Code incorrect. Vérifie ton message WhatsApp." };
  }

  await deleteOtpRecord(key, kv);
  return { valid: true };
}

export async function clearOtpCode(params: {
  phone: string;
  purpose: OtpPurpose;
  kv?: RateLimitKvNamespace | null;
}): Promise<void> {
  const key = getStorageKey(params.purpose, params.phone);
  const kv = await resolveOtpKv(params.kv);
  await deleteOtpRecord(key, kv);
}

export function clearMemoryOtpStore(): void {
  memoryOtpStore.clear();
}
