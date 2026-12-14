import { getRoutingKV } from "@/db";

const EXPLORE_PRODUCT_CACHE_PREFIX = "explore:v1:";

export async function invalidateExplorerProductCache() {
  try {
    const kv = await getRoutingKV();
    if (!kv) return;

    let cursor: string | undefined;
    do {
      const page = await kv.list({
        prefix: EXPLORE_PRODUCT_CACHE_PREFIX,
        ...(cursor ? { cursor } : {}),
      });

      await Promise.all(page.keys.map(({ name }) => kv.delete(name)));
      cursor = page.list_complete ? undefined : page.cursor;
    } while (cursor);
  } catch {
    // The Market can still query D1 if its optional cache is unavailable.
  }
}
