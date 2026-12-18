import { describe, expect, it, vi } from "vitest";
import { enforceShopProductLimit } from "@/services/product-limit.service";

function createMockDb(activeIds: string[]) {
  const updateSetCalls: Array<{ status?: string }> = [];

  const db: any = {
    select: () => ({
      from: () => ({
        where: () => ({
          orderBy: () => ({
            all: vi.fn().mockResolvedValue(activeIds.map((id) => ({ id }))),
          }),
        }),
      }),
    }),
    update: () => ({
      set: (values: { status?: string }) => {
        updateSetCalls.push(values);
        return {
          where: vi.fn().mockResolvedValue(undefined),
        };
      },
    }),
  };

  return { db, updateSetCalls };
}

describe("enforceShopProductLimit", () => {
  it("keeps up to 75 active products while Pro is active", async () => {
    const activeIds = Array.from({ length: 15 }, (_, index) => `prod_${index + 1}`);
    const { db, updateSetCalls } = createMockDb(activeIds);

    const deactivated = await enforceShopProductLimit(
      db,
      {
        id: "shop_1",
        slug: "test-shop",
        plan: "pro",
        planExpiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      },
      { skipCacheInvalidation: true }
    );

    expect(deactivated).toBe(0);
    expect(updateSetCalls).toHaveLength(0);
  });

  it("deactivates excess active products to DRAFT when Pro expires", async () => {
    const activeIds = Array.from({ length: 14 }, (_, index) => `prod_${index + 1}`);
    const { db, updateSetCalls } = createMockDb(activeIds);

    const deactivated = await enforceShopProductLimit(
      db,
      {
        id: "shop_1",
        slug: "test-shop",
        plan: "pro",
        planExpiresAt: new Date(Date.now() - 60 * 1000),
      },
      { skipCacheInvalidation: true }
    );

    expect(deactivated).toBe(4);
    expect(updateSetCalls).toHaveLength(1);
    expect(updateSetCalls[0]).toMatchObject({ status: "DRAFT" });
  });

  it("does nothing on Free plan when 10 or fewer products are active", async () => {
    const activeIds = Array.from({ length: 10 }, (_, index) => `prod_${index + 1}`);
    const { db, updateSetCalls } = createMockDb(activeIds);

    const deactivated = await enforceShopProductLimit(
      db,
      {
        id: "shop_1",
        slug: "test-shop",
        plan: "free",
        planExpiresAt: null,
      },
      { skipCacheInvalidation: true }
    );

    expect(deactivated).toBe(0);
    expect(updateSetCalls).toHaveLength(0);
  });
});
