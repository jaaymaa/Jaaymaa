import { describe, it, expect } from "vitest";
import { chunkArray } from "@/lib/db-helpers";
import { isManagedR2Key } from "@/lib/r2-cleanup";

describe("chunkArray", () => {
  it("splits large arrays into bounded chunks for D1 IN queries", () => {
    const ids = Array.from({ length: 150 }, (_, i) => `id-${i}`);
    const chunks = chunkArray(ids, 40);
    expect(chunks).toHaveLength(4);
    expect(chunks[0]).toHaveLength(40);
    expect(chunks[3]).toHaveLength(30);
    expect(chunks.flat()).toEqual(ids);
  });

  it("returns empty array for empty input", () => {
    expect(chunkArray([], 40)).toEqual([]);
  });
});

describe("isManagedR2Key", () => {
  it("accepts keys inside managed upload folders", () => {
    expect(isManagedR2Key("products/01ABC.webp")).toBe(true);
    expect(isManagedR2Key("logos/01ABC.png")).toBe(true);
    expect(isManagedR2Key("covers/01ABC.jpg")).toBe(true);
  });

  it("rejects external URLs and unexpected paths", () => {
    expect(isManagedR2Key("https://cdn.example.com/a.jpg")).toBe(false);
    expect(isManagedR2Key("/icons/icon.svg")).toBe(false);
    expect(isManagedR2Key("other/secret.txt")).toBe(false);
    expect(isManagedR2Key(null)).toBe(false);
  });
});
