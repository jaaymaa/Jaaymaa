import { describe, it, expect, beforeEach } from "vitest";
import {
  checkLoginRateLimit,
  recordLoginFailure,
  resetLoginRateLimit,
  checkLoginRateLimitDistributed,
  recordLoginFailureDistributed,
  resetLoginRateLimitDistributed,
  checkOrderRateLimitDistributed,
  checkOtpIpRateLimitDistributed,
  clearRateLimitStore,
  extractClientIpFromHeaders,
  RATE_LIMIT_CONFIG,
  type RateLimitKvNamespace,
} from "../rate-limit";

describe("Web Auth Rate Limiter", () => {
  beforeEach(() => {
    clearRateLimitStore();
  });

  it("extracts client IP from Cloudflare header first", () => {
    const headers = new Headers({
      "cf-connecting-ip": "197.218.80.12",
      "x-real-ip": "10.0.0.1",
      "x-forwarded-for": "10.0.0.2, 10.0.0.3",
    });
    expect(extractClientIpFromHeaders(headers)).toBe("197.218.80.12");
  });

  it("extracts client IP from x-real-ip if cf-connecting-ip is missing", () => {
    const headers = new Headers({
      "x-real-ip": "197.218.80.15",
      "x-forwarded-for": "10.0.0.2",
    });
    expect(extractClientIpFromHeaders(headers)).toBe("197.218.80.15");
  });

  it("extracts client IP from first x-forwarded-for entry if others missing", () => {
    const headers = new Headers({
      "x-forwarded-for": "197.218.80.20, 10.0.0.1",
    });
    expect(extractClientIpFromHeaders(headers)).toBe("197.218.80.20");
  });

  it("allows initial attempts", () => {
    const res = checkLoginRateLimit({ phone: "221770001122", ip: "1.2.3.4" });
    expect(res.allowed).toBe(true);
  });

  it("blocks phone number after 5 consecutive failures", () => {
    const phone = "221771234567";
    const ip = "1.2.3.4";
    const startTime = 1_000_000;

    for (let i = 0; i < RATE_LIMIT_CONFIG.PHONE_MAX_FAILURES; i++) {
      expect(checkLoginRateLimit({ phone, ip, now: startTime + i * 1000 }).allowed).toBe(true);
      recordLoginFailure({ phone, ip, now: startTime + i * 1000 });
    }

    // 6th attempt should be blocked
    const blocked = checkLoginRateLimit({ phone, ip, now: startTime + 6000 });
    expect(blocked.allowed).toBe(false);
    expect(blocked.reason).toBe("phone");
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);
  });

  it("blocks IP address after reaching IP threshold", () => {
    const ip = "41.82.10.5";
    const startTime = 1_000_000;

    for (let i = 0; i < RATE_LIMIT_CONFIG.IP_MAX_FAILURES; i++) {
      // Different phone each time (credential stuffing pattern)
      const phone = `22177000000${i}`;
      expect(checkLoginRateLimit({ phone, ip, now: startTime + i * 1000 }).allowed).toBe(true);
      recordLoginFailure({ phone, ip, now: startTime + i * 1000 });
    }

    // Next attempt with another phone from same IP is blocked
    const blocked = checkLoginRateLimit({ phone: "221779999999", ip, now: startTime + 20_000 });
    expect(blocked.allowed).toBe(false);
    expect(blocked.reason).toBe("ip");
  });

  it("resets rate limit counter upon successful login", () => {
    const phone = "221771234567";
    const ip = "1.2.3.4";

    // 3 failures
    for (let i = 0; i < 3; i++) {
      recordLoginFailure({ phone, ip });
    }

    // Login succeeds -> reset
    resetLoginRateLimit({ phone, ip });

    // Should start fresh with 0 failures
    expect(checkLoginRateLimit({ phone, ip }).allowed).toBe(true);
  });

  it("enforces distributed rate limit via KV namespace and resets on success", async () => {
    const store = new Map<string, string>();
    const kv: RateLimitKvNamespace = {
      async get(key) {
        return store.get(key) ?? null;
      },
      async put(key, value) {
        store.set(key, value);
      },
      async delete(key) {
        store.delete(key);
      },
    };

    const phone = "221771234567";
    const ip = "41.82.10.9";
    const startTime = 2_000_000;

    for (let i = 0; i < RATE_LIMIT_CONFIG.PHONE_MAX_FAILURES; i++) {
      const check = await checkLoginRateLimitDistributed({ phone, ip, now: startTime + i * 1000, kv });
      expect(check.allowed).toBe(true);
      await recordLoginFailureDistributed({ phone, ip, now: startTime + i * 1000, kv });
    }

    const blocked = await checkLoginRateLimitDistributed({ phone, ip, now: startTime + 7000, kv });
    expect(blocked.allowed).toBe(false);
    expect(blocked.reason).toBe("phone");

    await resetLoginRateLimitDistributed({ phone, ip, kv });
    const afterReset = await checkLoginRateLimitDistributed({ phone, ip, now: startTime + 8000, kv });
    expect(afterReset.allowed).toBe(true);
  });

  it("enforces order creation rate limit per IP", async () => {
    const store = new Map<string, string>();
    const kv: RateLimitKvNamespace = {
      async get(key) {
        return store.get(key) ?? null;
      },
      async put(key, value) {
        store.set(key, value);
      },
      async delete(key) {
        store.delete(key);
      },
    };

    const ip = "41.82.10.11";
    const startTime = 3_000_000;

    for (let i = 0; i < RATE_LIMIT_CONFIG.ORDER_MAX_REQUESTS; i++) {
      const res = await checkOrderRateLimitDistributed({ ip, now: startTime + i * 1000, kv });
      expect(res.allowed).toBe(true);
    }

    const blocked = await checkOrderRateLimitDistributed({ ip, now: startTime + 15_000, kv });
    expect(blocked.allowed).toBe(false);
    expect(blocked.reason).toBe("ip");
  });

  it("enforces OTP request rate limit per IP", async () => {
    const store = new Map<string, string>();
    const kv: RateLimitKvNamespace = {
      async get(key) {
        return store.get(key) ?? null;
      },
      async put(key, value) {
        store.set(key, value);
      },
      async delete(key) {
        store.delete(key);
      },
    };

    const ip = "41.82.10.22";
    const startTime = 4_000_000;

    for (let i = 0; i < RATE_LIMIT_CONFIG.OTP_IP_MAX_REQUESTS; i++) {
      const res = await checkOtpIpRateLimitDistributed({ ip, now: startTime + i * 1000, kv });
      expect(res.allowed).toBe(true);
    }

    const blocked = await checkOtpIpRateLimitDistributed({ ip, now: startTime + 10_000, kv });
    expect(blocked.allowed).toBe(false);
    expect(blocked.reason).toBe("ip");
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);
  });
});
