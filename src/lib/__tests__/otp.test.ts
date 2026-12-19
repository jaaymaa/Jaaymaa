import { describe, it, expect, beforeEach } from "vitest";
import { clearOtpCode, createOtpCode, verifyOtpCode, clearMemoryOtpStore } from "@/services/otp.service";

describe("OTP service", () => {
  beforeEach(() => {
    clearMemoryOtpStore();
  });

  it("generates and verifies a 6-digit registration OTP once", async () => {
    const phone = "221771234567";
    const created = await createOtpCode({ phone, purpose: "register", now: 1_000_000, kv: null });
    expect(created.code).toMatch(/^\d{6}$/);

    const ok = await verifyOtpCode({ phone, purpose: "register", code: created.code!, now: 1_010_000, kv: null });
    expect(ok.valid).toBe(true);

    // One-time use: second verification must fail
    const reused = await verifyOtpCode({ phone, purpose: "register", code: created.code!, now: 1_011_000, kv: null });
    expect(reused.valid).toBe(false);
  });

  it("enforces resend cooldown and invalidates after 5 failed attempts", async () => {
    const phone = "221771234567";
    const created = await createOtpCode({ phone, purpose: "reset_password", now: 1_000_000, kv: null });
    expect(created.code).toBeDefined();

    const tooSoon = await createOtpCode({ phone, purpose: "reset_password", now: 1_020_000, kv: null });
    expect(tooSoon.error).toBeDefined();
    expect(tooSoon.retryAfterSeconds).toBeGreaterThan(0);

    for (let i = 0; i < 5; i++) {
      const bad = await verifyOtpCode({ phone, purpose: "reset_password", code: "000000", now: 1_030_000 + i * 1000, kv: null });
      expect(bad.valid).toBe(false);
    }

    const lockedOut = await verifyOtpCode({ phone, purpose: "reset_password", code: created.code!, now: 1_040_000, kv: null });
    expect(lockedOut.valid).toBe(false);
  });

  it("clears stored OTP so resend cooldown does not block after a send failure", async () => {
    const phone = "221771234567";
    const first = await createOtpCode({ phone, purpose: "reset_password", now: 1_000_000, kv: null });
    expect(first.code).toMatch(/^\d{6}$/);

    await clearOtpCode({ phone, purpose: "reset_password", kv: null });

    const retry = await createOtpCode({ phone, purpose: "reset_password", now: 1_005_000, kv: null });
    expect(retry.error).toBeUndefined();
    expect(retry.code).toMatch(/^\d{6}$/);
  });
});
