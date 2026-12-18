import { getRoutingKV } from "@/db";

const EXPLORE_PRODUCT_CACHE_PREFIXES = ["explore:v1:", "explore:v2:"];

export async function invalidateExplorerProductCache() {
  try {
    const kv = await getRoutingKV();
    if (!kv) return;

    for (const prefix of EXPLORE_PRODUCT_CACHE_PREFIXES) {
      let cursor: string | undefined;
      do {
        const page = await kv.list({
          prefix,
          ...(cursor ? { cursor } : {}),
        });

        await Promise.all(page.keys.map(({ name }) => kv.delete(name)));
        cursor = page.list_complete ? undefined : page.cursor;
      } while (cursor);
    }
  } catch {
    // The Market can still query D1 if its optional cache is unavailable.
  }
}
