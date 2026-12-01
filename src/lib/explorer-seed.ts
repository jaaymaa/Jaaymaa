export const EXPLORER_SEED_MODULUS = 2_147_483_647;

export function parseExplorerSeed(value: unknown): number | null {
  const seed = typeof value === "number" ? value : typeof value === "string" ? Number(value) : NaN;
  return Number.isSafeInteger(seed) && seed > 0 && seed < EXPLORER_SEED_MODULUS ? seed : null;
}

export function createExplorerSeed(): number {
  return Math.floor(Math.random() * (EXPLORER_SEED_MODULUS - 1)) + 1;
}

export function resolveExplorerSeed(value: unknown): number {
  return parseExplorerSeed(value) ?? createExplorerSeed();
}
