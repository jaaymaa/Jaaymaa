import { describe, it, expect, beforeEach } from "vitest";
import {
  checkLoginRateLimit,
  recordLoginFailure,
  resetLoginRateLimit,
  clearRateLimitStore,
  extractClientIpFromHeaders,
  RATE_LIMIT_CONFIG,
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
});
