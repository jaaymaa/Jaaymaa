import { describe, it, expect } from "vitest";
import {
  hashClientIp,
  extractClientIp,
  nativeAdminJson,
  requireNativeAdmin,
} from "../native-admin-api";

describe("Native Admin API — Helpers", () => {
  it("hashes client IP with sha256 to a 64-char hex string", () => {
    const hash1 = hashClientIp("196.207.240.10");
    const hash2 = hashClientIp("196.207.240.10");
    const hash3 = hashClientIp("127.0.0.1");

    expect(hash1).toHaveLength(64);
    expect(hash1).toMatch(/^[0-9a-f]{64}$/);
    expect(hash1).toBe(hash2);
    expect(hash1).not.toBe(hash3);
  });

  it("handles empty or whitespace IP gracefully", () => {
    const hash = hashClientIp("   ");
    expect(hash).toHaveLength(64);
    expect(hash).toBe(hashClientIp("unknown"));
  });

  it("extracts client IP prioritizing Cloudflare header", () => {
    const req1 = new Request("https://jaaymaa.com", {
      headers: {
        "cf-connecting-ip": "41.82.128.5",
        "x-real-ip": "10.0.0.1",
      },
    });
    expect(extractClientIp(req1)).toBe("41.82.128.5");

    const req2 = new Request("https://jaaymaa.com", {
      headers: {
        "x-real-ip": "10.0.0.2",
      },
    });
    expect(extractClientIp(req2)).toBe("10.0.0.2");

    const req3 = new Request("https://jaaymaa.com", {
      headers: {
        "x-forwarded-for": "197.149.12.1, 10.0.0.1",
      },
    });
    expect(extractClientIp(req3)).toBe("197.149.12.1");

    const req4 = new Request("https://jaaymaa.com");
    expect(extractClientIp(req4)).toBe("unknown");
  });

  it("produces standard JSON responses with no-store cache control", async () => {
    const res = nativeAdminJson({ success: true, count: 42 }, 201);
    expect(res.status).toBe(201);
    expect(res.headers.get("cache-control")).toBe("no-store, max-age=0");
    const data = await res.json();
    expect(data).toEqual({ success: true, count: 42 });
  });

  it("rejects missing or malformed Bearer authorization in requireNativeAdmin", async () => {
    const noHeaderReq = new Request("https://jaaymaa.com/api/admin/ios/overview");
    const res1 = await requireNativeAdmin(noHeaderReq);
    expect(res1.ok).toBe(false);
    if (!res1.ok) {
      expect(res1.response.status).toBe(401);
    }

    const badBearerReq = new Request("https://jaaymaa.com/api/admin/ios/overview", {
      headers: { authorization: "Bearer trop_court" },
    });
    const res2 = await requireNativeAdmin(badBearerReq);
    expect(res2.ok).toBe(false);
    if (!res2.ok) {
      expect(res2.response.status).toBe(401);
    }
  });
});
