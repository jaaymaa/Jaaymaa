import { sql, type SQLWrapper } from "drizzle-orm";
import { EXPLORER_SEED_MODULUS } from "@/lib/explorer-seed";

/** Stable pseudo-random ranking for one exploration seed, suitable for SQL pagination. */
export function seededExplorerOrder(id: SQLWrapper, seed: number) {
  let hash = sql<number>`0`;

  // Shop and product IDs are ULIDs (26 characters). Hash all characters so each seed
  // produces a different deterministic order without relying on subscription priority.
  for (let position = 1; position <= 26; position += 1) {
    hash = sql<number>`((${hash} * 31 + unicode(substr(${id}, ${position}, 1))) % ${EXPLORER_SEED_MODULUS})`;
  }

  return sql<number>`((${hash} * ${seed}) % ${EXPLORER_SEED_MODULUS})`;
}
