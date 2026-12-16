export type PaginationItem = number | "ellipsis";

/**
 * Compute visible page numbers with ellipsis for large page counts.
 * Never returns pages outside [1, totalPages].
 */
export function getPaginationItems(currentPage: number, totalPages: number): PaginationItem[] {
  const safeTotal = Math.max(1, Math.floor(totalPages));
  const safeCurrent = Math.min(safeTotal, Math.max(1, Math.floor(currentPage)));

  if (safeTotal <= 7) {
    return Array.from({ length: safeTotal }, (_, index) => index + 1);
  }

  const pages = new Set<number>([1, safeTotal]);

  if (safeCurrent <= 3) {
    pages.add(2);
    pages.add(3);
    pages.add(4);
  } else if (safeCurrent >= safeTotal - 2) {
    pages.add(safeTotal - 3);
    pages.add(safeTotal - 2);
    pages.add(safeTotal - 1);
  } else {
    pages.add(safeCurrent - 1);
    pages.add(safeCurrent);
    pages.add(safeCurrent + 1);
  }

  const sorted = Array.from(pages)
    .filter((p) => p >= 1 && p <= safeTotal)
    .sort((a, b) => a - b);

  const result: PaginationItem[] = [];
  for (let i = 0; i < sorted.length; i++) {
    if (i > 0 && sorted[i] - sorted[i - 1] > 1) {
      result.push("ellipsis");
    }
    result.push(sorted[i]);
  }
  return result;
}
