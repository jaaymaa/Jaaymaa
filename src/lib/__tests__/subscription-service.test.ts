import { describe, it, expect, vi } from "vitest";
import {
  getSubscriptionPrices,
  confirmSubscriptionPayment,
  parseUnitechPayTransactionResponse,
  parseUnitechPayWebhookEvent,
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

    await expect(confirmSubscriptionPayment("sub_inexistant", 30, mockDb)).rejects.toThrow(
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

describe("Subscription Service — UnitechPay webhook formats", () => {
  it("accepts the current dashboard payment_success example", () => {
    const event = parseUnitechPayWebhookEvent({
      event: "payment_success",
      reference: "TXN_123456",
      amount: 5000,
      net_amount: 4925,
      status: "completed",
      timestamp: 1796625086,
    });

    expect(event).toMatchObject({
      event: "payment_completed",
      rawEvent: "payment_success",
      reference: "TXN_123456",
      amount: 5000,
      status: "completed",
      signedAt: 1796625086,
    });
    expect(event?.signature).toBeUndefined();
  });

  it("continues to accept signed payment_completed events", () => {
    const event = parseUnitechPayWebhookEvent({
      event: "payment_completed",
      reference: "wave_123456",
      amount: "5000",
      status: "paid",
      signed_at: 1796625086,
      signature: "a".repeat(64),
    });

    expect(event?.event).toBe("payment_completed");
    expect(event?.rawEvent).toBe("payment_completed");
  });

  it("reads a gross transaction amount without confusing it with net_amount", () => {
    expect(parseUnitechPayTransactionResponse({
      success: true,
      data: {
        reference: "TXN_123456",
        amount: 5000,
        net_amount: 4925,
        status: "completed",
      },
    })).toEqual({
      reference: "TXN_123456",
      amount: 5000,
      status: "paid",
    });
  });
});
