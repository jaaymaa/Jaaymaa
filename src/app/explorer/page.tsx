import { permanentRedirect } from "next/navigation";

type LegacySearchParams = Record<string, string | string[] | undefined>;

export default async function LegacyExplorerPage({
  searchParams,
}: {
  searchParams: Promise<LegacySearchParams>;
}) {
  const params = await searchParams;
  const query = new URLSearchParams();

  for (const [key, value] of Object.entries(params)) {
    if (Array.isArray(value)) {
      value.forEach((item) => query.append(key, item));
    } else if (typeof value === "string") {
      query.set(key, value);
    }
  }

  const suffix = query.size > 0 ? `?${query.toString()}` : "";
  permanentRedirect(`/market${suffix}`);
}
