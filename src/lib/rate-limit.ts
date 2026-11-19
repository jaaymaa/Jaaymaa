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

/** Vide tout le store (utilitaire principalement pour les tests) */
export function clearRateLimitStore(): void {
  attemptStore.clear();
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
