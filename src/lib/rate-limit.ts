/**
 * Rate Limiter en mémoire pour protéger l'authentification web contre le brute-force.
 * Fonctionne par IP et par identifiant (numéro de téléphone).
 */

export interface RateLimitStatus {
  allowed: boolean;
  retryAfterSeconds?: number;
  reason?: "phone" | "ip";
}

interface AttemptRecord {
  failures: number;
  firstFailureAt: number;
  blockedUntil?: number;
}

// Map en mémoire par Worker isolate
const attemptStore = new Map<string, AttemptRecord>();

// Configurations par défaut
export const RATE_LIMIT_CONFIG = {
  // Limites par numéro de téléphone (protection contre le ciblage d'un compte précis)
  PHONE_MAX_FAILURES: 5,
  PHONE_WINDOW_MS: 5 * 60 * 1000, // 5 minutes
  PHONE_BLOCK_DURATION_MS: 15 * 60 * 1000, // 15 minutes de blocage

  // Limites par IP (protection contre le credential stuffing / dictionnaire multi-comptes)
  IP_MAX_FAILURES: 15,
  IP_WINDOW_MS: 5 * 60 * 1000, // 5 minutes
  IP_BLOCK_DURATION_MS: 15 * 60 * 1000, // 15 minutes de blocage

  // Limites de création de commande par IP (anti-spam checkout)
  ORDER_MAX_REQUESTS: 10,
  ORDER_WINDOW_MS: 5 * 60 * 1000, // 5 minutes
  ORDER_BLOCK_DURATION_MS: 10 * 60 * 1000, // 10 minutes

  // Limites d'envoi de codes OTP WhatsApp par IP (anti-spam / anti-énumération)
  OTP_IP_MAX_REQUESTS: 5,
  OTP_IP_WINDOW_MS: 10 * 60 * 1000, // 10 minutes
  OTP_IP_BLOCK_DURATION_MS: 15 * 60 * 1000, // 15 minutes de blocage
};

/** Nettoie les entrées expirées du store en mémoire */
function pruneExpiredEntries(now: number) {
  if (attemptStore.size < 500) return;
  for (const [key, record] of attemptStore.entries()) {
    const isBlockExpired = record.blockedUntil && record.blockedUntil <= now;
    const isWindowExpired = !record.blockedUntil && now - record.firstFailureAt > 600_000;
    if (isBlockExpired || isWindowExpired) {
      attemptStore.delete(key);
    }
  }
}

function checkKeyLimit(
  key: string,
  maxFailures: number,
  windowMs: number,
  blockDurationMs: number,
  now: number
): { allowed: boolean; retryAfterSeconds?: number } {
  const record = attemptStore.get(key);
  if (!record) return { allowed: true };

  // Toujours sous le coup d'un blocage ?
  if (record.blockedUntil && record.blockedUntil > now) {
    return {
      allowed: false,
      retryAfterSeconds: Math.ceil((record.blockedUntil - now) / 1000),
    };
  }

  // La fenêtre de temps précédente est-elle passée sans blocage ?
  if (now - record.firstFailureAt > windowMs) {
    attemptStore.delete(key);
    return { allowed: true };
  }

  // Seuil de tentatives atteint ?
  if (record.failures >= maxFailures) {
    record.blockedUntil = now + blockDurationMs;
    return {
      allowed: false,
      retryAfterSeconds: Math.ceil(blockDurationMs / 1000),
    };
  }

  return { allowed: true };
}

/**
 * Vérifie si la tentative de connexion est autorisée pour le téléphone et l'IP donnés.
 */
export function checkLoginRateLimit(params: {
  phone?: string;
  ip?: string;
  now?: number;
}): RateLimitStatus {
  const now = params.now ?? Date.now();
  pruneExpiredEntries(now);

  // 1. Vérification par numéro de téléphone
  if (params.phone) {
    const phoneKey = `phone:${params.phone.trim()}`;
    const phoneCheck = checkKeyLimit(
      phoneKey,
      RATE_LIMIT_CONFIG.PHONE_MAX_FAILURES,
      RATE_LIMIT_CONFIG.PHONE_WINDOW_MS,
      RATE_LIMIT_CONFIG.PHONE_BLOCK_DURATION_MS,
      now
    );
    if (!phoneCheck.allowed) {
      return {
        allowed: false,
        retryAfterSeconds: phoneCheck.retryAfterSeconds,
        reason: "phone",
      };
    }
  }

  // 2. Vérification par adresse IP
  if (params.ip && params.ip !== "unknown") {
    const ipKey = `ip:${params.ip.trim()}`;
    const ipCheck = checkKeyLimit(
      ipKey,
      RATE_LIMIT_CONFIG.IP_MAX_FAILURES,
      RATE_LIMIT_CONFIG.IP_WINDOW_MS,
      RATE_LIMIT_CONFIG.IP_BLOCK_DURATION_MS,
      now
    );
    if (!ipCheck.allowed) {
      return {
        allowed: false,
        retryAfterSeconds: ipCheck.retryAfterSeconds,
        reason: "ip",
      };
    }
  }

  return { allowed: true };
}

/**
 * Enregistre un échec de connexion pour le téléphone et l'IP.
 */
export function recordLoginFailure(params: {
  phone?: string;
  ip?: string;
  now?: number;
}): void {
  const now = params.now ?? Date.now();

  const recordFor = (key: string, windowMs: number) => {
    const existing = attemptStore.get(key);
    if (!existing || now - existing.firstFailureAt > windowMs) {
      attemptStore.set(key, { failures: 1, firstFailureAt: now });
    } else {
      existing.failures += 1;
    }
  };

  if (params.phone) {
    recordFor(`phone:${params.phone.trim()}`, RATE_LIMIT_CONFIG.PHONE_WINDOW_MS);
  }
  if (params.ip && params.ip !== "unknown") {
    recordFor(`ip:${params.ip.trim()}`, RATE_LIMIT_CONFIG.IP_WINDOW_MS);
  }
}

/**
 * Réinitialise le compteur après une connexion réussie.
 */
export function resetLoginRateLimit(params: {
  phone?: string;
  ip?: string;
}): void {
  if (params.phone) {
    attemptStore.delete(`phone:${params.phone.trim()}`);
  }
  if (params.ip && params.ip !== "unknown") {
    attemptStore.delete(`ip:${params.ip.trim()}`);
  }
}

export interface RateLimitKvNamespace {
  get(key: string): Promise<string | null>;
  put(key: string, value: string, options?: { expirationTtl?: number }): Promise<void>;
  delete(key: string): Promise<void>;
}

/** Vide tout le store (utilitaire principalement pour les tests) */
export function clearRateLimitStore(): void {
  attemptStore.clear();
}

async function resolveRateLimitKv(provided?: RateLimitKvNamespace | null): Promise<RateLimitKvNamespace | null> {
  if (provided !== undefined) return provided;
  try {
    const { getRoutingKV } = await import("@/db/client");
    return await getRoutingKV();
  } catch {
    return null;
  }
}

async function checkKvKeyLimit(
  kv: RateLimitKvNamespace,
  key: string,
  maxFailures: number,
  windowMs: number,
  blockDurationMs: number,
  now: number
): Promise<{ allowed: boolean; retryAfterSeconds?: number }> {
  const raw = await kv.get(`rl:${key}`);
  if (!raw) return { allowed: true };

  let record: AttemptRecord;
  try {
    record = JSON.parse(raw) as AttemptRecord;
  } catch {
    return { allowed: true };
  }

  if (record.blockedUntil && record.blockedUntil > now) {
    return {
      allowed: false,
      retryAfterSeconds: Math.ceil((record.blockedUntil - now) / 1000),
    };
  }

  if (now - record.firstFailureAt > windowMs) {
    await kv.delete(`rl:${key}`);
    return { allowed: true };
  }

  if (record.failures >= maxFailures) {
    const blockedUntil = now + blockDurationMs;
    await kv.put(
      `rl:${key}`,
      JSON.stringify({ ...record, blockedUntil }),
      { expirationTtl: Math.max(60, Math.ceil(blockDurationMs / 1000)) }
    );
    return {
      allowed: false,
      retryAfterSeconds: Math.ceil(blockDurationMs / 1000),
    };
  }

  return { allowed: true };
}

/**
 * Vérifie le rate-limit de connexion via Cloudflare KV (partagé entre isolates),
 * avec repli automatique sur le store en mémoire.
 */
export async function checkLoginRateLimitDistributed(params: {
  phone?: string;
  ip?: string;
  now?: number;
  kv?: RateLimitKvNamespace | null;
}): Promise<RateLimitStatus> {
  const now = params.now ?? Date.now();
  const kv = await resolveRateLimitKv(params.kv);
  if (!kv) {
    return checkLoginRateLimit(params);
  }

  try {
    if (params.phone) {
      const phoneCheck = await checkKvKeyLimit(
        kv,
        `phone:${params.phone.trim()}`,
        RATE_LIMIT_CONFIG.PHONE_MAX_FAILURES,
        RATE_LIMIT_CONFIG.PHONE_WINDOW_MS,
        RATE_LIMIT_CONFIG.PHONE_BLOCK_DURATION_MS,
        now
      );
      if (!phoneCheck.allowed) {
        return { allowed: false, retryAfterSeconds: phoneCheck.retryAfterSeconds, reason: "phone" };
      }
    }

    if (params.ip && params.ip !== "unknown") {
      const ipCheck = await checkKvKeyLimit(
        kv,
        `ip:${params.ip.trim()}`,
        RATE_LIMIT_CONFIG.IP_MAX_FAILURES,
        RATE_LIMIT_CONFIG.IP_WINDOW_MS,
        RATE_LIMIT_CONFIG.IP_BLOCK_DURATION_MS,
        now
      );
      if (!ipCheck.allowed) {
        return { allowed: false, retryAfterSeconds: ipCheck.retryAfterSeconds, reason: "ip" };
      }
    }

    return { allowed: true };
  } catch {
    return checkLoginRateLimit(params);
  }
}

export async function recordLoginFailureDistributed(params: {
  phone?: string;
  ip?: string;
  now?: number;
  kv?: RateLimitKvNamespace | null;
}): Promise<void> {
  const now = params.now ?? Date.now();
  const kv = await resolveRateLimitKv(params.kv);
  if (!kv) {
    recordLoginFailure(params);
    return;
  }

  const recordForKv = async (key: string, windowMs: number, blockDurationMs: number) => {
    const storageKey = `rl:${key}`;
    const raw = await kv.get(storageKey);
    let next: AttemptRecord = { failures: 1, firstFailureAt: now };

    if (raw) {
      try {
        const existing = JSON.parse(raw) as AttemptRecord;
        if (now - existing.firstFailureAt <= windowMs) {
          next = {
            failures: existing.failures + 1,
            firstFailureAt: existing.firstFailureAt,
            blockedUntil: existing.blockedUntil,
          };
        }
      } catch {
        // Ignore corrupted entry and restart window
      }
    }

    const ttlSeconds = Math.max(60, Math.ceil((windowMs + blockDurationMs) / 1000));
    await kv.put(storageKey, JSON.stringify(next), { expirationTtl: ttlSeconds });
  };

  try {
    if (params.phone) {
      await recordForKv(
        `phone:${params.phone.trim()}`,
        RATE_LIMIT_CONFIG.PHONE_WINDOW_MS,
        RATE_LIMIT_CONFIG.PHONE_BLOCK_DURATION_MS
      );
    }
    if (params.ip && params.ip !== "unknown") {
      await recordForKv(
        `ip:${params.ip.trim()}`,
        RATE_LIMIT_CONFIG.IP_WINDOW_MS,
        RATE_LIMIT_CONFIG.IP_BLOCK_DURATION_MS
      );
    }
  } catch {
    recordLoginFailure(params);
  }
}

export async function resetLoginRateLimitDistributed(params: {
  phone?: string;
  ip?: string;
  kv?: RateLimitKvNamespace | null;
}): Promise<void> {
  const kv = await resolveRateLimitKv(params.kv);
  if (!kv) {
    resetLoginRateLimit(params);
    return;
  }

  try {
    if (params.phone) {
      await kv.delete(`rl:phone:${params.phone.trim()}`);
    }
    if (params.ip && params.ip !== "unknown") {
      await kv.delete(`rl:ip:${params.ip.trim()}`);
    }
  } catch {
    resetLoginRateLimit(params);
  }
}

async function checkIpWindowRateLimitDistributed(params: {
  prefix: string;
  ip?: string;
  maxRequests: number;
  windowMs: number;
  blockDurationMs: number;
  now?: number;
  kv?: RateLimitKvNamespace | null;
}): Promise<RateLimitStatus> {
  const ip = params.ip?.trim();
  if (!ip || ip === "unknown") return { allowed: true };

  const now = params.now ?? Date.now();
  const key = `${params.prefix}:${ip}`;
  const kv = await resolveRateLimitKv(params.kv);

  if (!kv) {
    pruneExpiredEntries(now);
    const check = checkKeyLimit(
      key,
      params.maxRequests,
      params.windowMs,
      params.blockDurationMs,
      now
    );
    if (!check.allowed) {
      return { allowed: false, retryAfterSeconds: check.retryAfterSeconds, reason: "ip" };
    }
    const existing = attemptStore.get(key);
    if (!existing || now - existing.firstFailureAt > params.windowMs) {
      attemptStore.set(key, { failures: 1, firstFailureAt: now });
    } else {
      existing.failures += 1;
    }
    return { allowed: true };
  }

  try {
    const check = await checkKvKeyLimit(
      kv,
      key,
      params.maxRequests,
      params.windowMs,
      params.blockDurationMs,
      now
    );
    if (!check.allowed) {
      return { allowed: false, retryAfterSeconds: check.retryAfterSeconds, reason: "ip" };
    }

    const storageKey = `rl:${key}`;
    const raw = await kv.get(storageKey);
    let next: AttemptRecord = { failures: 1, firstFailureAt: now };
    if (raw) {
      try {
        const existing = JSON.parse(raw) as AttemptRecord;
        if (now - existing.firstFailureAt <= params.windowMs) {
          next = {
            failures: existing.failures + 1,
            firstFailureAt: existing.firstFailureAt,
            blockedUntil: existing.blockedUntil,
          };
        }
      } catch {
        // Restart window on invalid payload
      }
    }
    const ttlSeconds = Math.max(
      60,
      Math.ceil((params.windowMs + params.blockDurationMs) / 1000)
    );
    await kv.put(storageKey, JSON.stringify(next), { expirationTtl: ttlSeconds });
    return { allowed: true };
  } catch {
    return { allowed: true };
  }
}

/**
 * Protège la création de commandes contre le spam automatisé (par IP).
 * Utilise Cloudflare KV lorsqu'il est disponible, avec repli mémoire local.
 */
export async function checkOrderRateLimitDistributed(params: {
  ip?: string;
  now?: number;
  kv?: RateLimitKvNamespace | null;
}): Promise<RateLimitStatus> {
  return checkIpWindowRateLimitDistributed({
    prefix: "order-ip",
    ip: params.ip,
    maxRequests: RATE_LIMIT_CONFIG.ORDER_MAX_REQUESTS,
    windowMs: RATE_LIMIT_CONFIG.ORDER_WINDOW_MS,
    blockDurationMs: RATE_LIMIT_CONFIG.ORDER_BLOCK_DURATION_MS,
    now: params.now,
    kv: params.kv,
  });
}

/**
 * Protège l'envoi de codes OTP WhatsApp contre le spam automatisé (par IP).
 * Utilise Cloudflare KV lorsqu'il est disponible, avec repli mémoire local.
 */
export async function checkOtpIpRateLimitDistributed(params: {
  ip?: string;
  now?: number;
  kv?: RateLimitKvNamespace | null;
}): Promise<RateLimitStatus> {
  return checkIpWindowRateLimitDistributed({
    prefix: "otp-ip",
    ip: params.ip,
    maxRequests: RATE_LIMIT_CONFIG.OTP_IP_MAX_REQUESTS,
    windowMs: RATE_LIMIT_CONFIG.OTP_IP_WINDOW_MS,
    blockDurationMs: RATE_LIMIT_CONFIG.OTP_IP_BLOCK_DURATION_MS,
    now: params.now,
    kv: params.kv,
  });
}

/**
 * Extrait l'IP cliente depuis un objet Headers ou Next.js headers().
 */
export function extractClientIpFromHeaders(headers: { get(name: string): string | null }): string {
  const cfIp = headers.get("cf-connecting-ip");
  if (cfIp && cfIp.trim()) return cfIp.trim();

  const realIp = headers.get("x-real-ip");
  if (realIp && realIp.trim()) return realIp.trim();

  const forwardedFor = headers.get("x-forwarded-for");
  if (forwardedFor) {
    const first = forwardedFor.split(",")[0]?.trim();
    if (first) return first;
  }

  return "unknown";
}
