import { describe, it, expect, vi } from "vitest";
import {
  getSubscriptionPrices,
  confirmSubscriptionPayment,
  parsePay221WebhookEvent,
  rejectSubscriptionPayment,
} from "@/services/subscription.service";

describe("Subscription Service — Prices & Configuration", () => {
  it("returns fallback prices when no global settings exist", async () => {
    const mockDb: any = {
      select: () => ({
        from: () => ({
          where: () => ({
            get: vi.fn().mockResolvedValue(null),
          }),
        }),
      }),
    };

    const prices = await getSubscriptionPrices(mockDb);
    expect(prices.proPriceXof).toBe(1000);
    expect(prices.proPlusPriceXof).toBe(10000);
  });

  it("returns configured prices from platformSettings", async () => {
    const mockDb: any = {
      select: () => ({
        from: () => ({
          where: () => ({
            get: vi.fn().mockResolvedValue({
              proPriceXof: 2500,
              proPlusPriceXof: 25000,
            }),
          }),
        }),
      }),
    };

    const prices = await getSubscriptionPrices(mockDb);
    expect(prices.proPriceXof).toBe(2500);
    expect(prices.proPlusPriceXof).toBe(25000);
  });
});

describe("Subscription Service — Payment Actions", () => {
  it("throws when confirming non-existent payment", async () => {
    const mockDb: any = {
      select: () => ({
        from: () => ({
          where: () => ({
            get: vi.fn().mockResolvedValue(null),
          }),
        }),
      }),
    };

    await expect(confirmSubscriptionPayment("sub_inexistant", mockDb)).rejects.toThrow(
      "Paiement introuvable."
    );
  });

  it("throws when rejecting non-existent payment", async () => {
    const mockDb: any = {
      select: () => ({
        from: () => ({
          where: () => ({
            get: vi.fn().mockResolvedValue(null),
          }),
        }),
      }),
    };

    await expect(rejectSubscriptionPayment("sub_inexistant", mockDb)).rejects.toThrow(
      "Paiement introuvable."
    );
  });
});

describe("Subscription Service — 221 Pay webhook formats", () => {
  it("accepts a signed payment event payload", () => {
    const event = parsePay221WebhookEvent({
      id: "evt_6a1f0b52-8e3c-4d7a-9f21-0c4e5b7d8a13",
      type: "payment.succeeded",
      created_at: "2026-10-07T10:00:03Z",
      livemode: false,
      object_type: "payment",
      object_id: "8d1f0c6e-3b7a-4c55-9a51-2f0e5c1d7a90",
    });

    expect(event).toMatchObject({
      id: "evt_6a1f0b52-8e3c-4d7a-9f21-0c4e5b7d8a13",
      type: "payment.succeeded",
      livemode: false,
      object_type: "payment",
      object_id: "8d1f0c6e-3b7a-4c55-9a51-2f0e5c1d7a90",
    });
  });

  it("accepts the webhook dashboard test ping", () => {
    const event = parsePay221WebhookEvent({
      id: "evt_test_ping",
      type: "test.ping",
      created_at: "2026-10-07T10:00:00Z",
      livemode: false,
      data: {},
    });

    expect(event?.type).toBe("test.ping");
  });
});
