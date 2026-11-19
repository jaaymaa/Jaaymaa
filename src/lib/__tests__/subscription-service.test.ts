import { describe, it, expect, vi } from "vitest";
import {
  getSubscriptionPrices,
  confirmSubscriptionPayment,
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
