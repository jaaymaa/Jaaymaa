import { describe, expect, it } from "vitest";
import { getPaginationItems } from "../pagination";

describe("getPaginationItems", () => {
  it("never shows page 3 when only 2 pages exist", () => {
    expect(getPaginationItems(1, 2)).toEqual([1, 2]);
    expect(getPaginationItems(2, 2)).toEqual([1, 2]);
  });

  it("shows all pages when totalPages <= 7", () => {
    expect(getPaginationItems(4, 7)).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });

  it("inserts ellipsis properly when totalPages > 7", () => {
    expect(getPaginationItems(1, 10)).toEqual([1, 2, 3, 4, "ellipsis", 10]);
    expect(getPaginationItems(5, 10)).toEqual([1, "ellipsis", 4, 5, 6, "ellipsis", 10]);
    expect(getPaginationItems(10, 10)).toEqual([1, "ellipsis", 7, 8, 9, 10]);
  });

  it("clamps out-of-range page numbers safely", () => {
    expect(getPaginationItems(0, 1)).toEqual([1]);
    expect(getPaginationItems(5, 2)).toEqual([1, 2]);
  });
});
