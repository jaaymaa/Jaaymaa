import { headers } from "next/headers";
import { SHOP_ROOT_DOMAIN } from "@/lib/shop-domain";

const FALLBACK_ORIGIN = process.env.SHOP_SUBDOMAINS_ENABLED === "true"
  ? `https://${SHOP_ROOT_DOMAIN}`
  : process.env.NEXT_PUBLIC_BASE_URL || "https://jaaymaa.com";

/** Build public URLs from the domain that actually served this request. */
export async function getRequestOrigin(): Promise<string> {
  const requestHeaders = await headers();
  const host = requestHeaders.get("host")?.trim();

  if (host && /^[a-z\d.[\]:-]+$/i.test(host)) {
    const isLocalHost = /^(localhost|127(?:\.\d{1,3}){3}|\[::1\])(?::\d+)?$/i.test(host);
    const forwardedProtocol = requestHeaders.get("x-forwarded-proto")?.split(",")[0]?.trim();
    const protocol = isLocalHost
      ? (forwardedProtocol === "https" ? "https" : "http")
      : "https";

    try {
      return new URL(`${protocol}://${host}`).origin;
    } catch {
      // Fall through to the configured canonical origin if the host is malformed.
    }
  }

  try {
    return new URL(FALLBACK_ORIGIN).origin;
  } catch {
    return "https://jaaymaa.com";
  }
}
