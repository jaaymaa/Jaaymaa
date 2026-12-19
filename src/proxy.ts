import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { isAvailableSlug } from "@/lib/slug";
import { SHOP_ROOT_DOMAIN } from "@/lib/shop-domain";

const SESSION_COOKIE = "jaay_session";

async function isMaintenanceEnabled(request: NextRequest) {
  try {
    const { env } = await getCloudflareContext({ async: true });
    const kv = (env as { JAAYMA_ROUTING?: KVNamespace }).JAAYMA_ROUTING;
    if (kv) {
      const flag = await kv.get("platform:maintenance", { cacheTtl: 60 });
      if (flag === "1") return true;
      if (flag === "0") return false;
    }
  } catch {
    // Contexte Cloudflare indisponible en dev local ou tests : fallback HTTP ci-dessous
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 2000);
  try {
    const origin = request.nextUrl.origin;
    const response = await fetch(`${origin}/api/public-features`, {
      cache: "no-store",
      signal: controller.signal,
    });
    if (!response.ok) return false;

    const features = (await response.json()) as { maintenanceEnabled?: unknown };
    return features.maintenanceEnabled === true;
  } catch {
    // Si la vérification échoue, on ne bloque pas le site public
    return false;
  } finally {
    clearTimeout(timeout);
  }
}

export async function proxy(request: NextRequest) {
  const url = request.nextUrl.clone();
  let { pathname } = url;

  // A Pro+ shop subdomain is internally served by the existing shop routes.
  // Keep app/API/assets routes at the platform level and preserve the browser URL.
  const hostname = request.nextUrl.hostname.toLowerCase();
  const suffix = `.${SHOP_ROOT_DOMAIN}`;
  const shopSlug = process.env.SHOP_SUBDOMAINS_ENABLED === "true" && hostname.endsWith(suffix)
    ? hostname.slice(0, -suffix.length)
    : "";
  const platformPaths = new Set([
    "api", "_next", "espace", "admin", "connexion", "inscription", "market", "explorer",
    "mentions-legales", "confidentialite", "maintenance", "robots.txt", "sitemap.xml",
    "manifest.webmanifest", "sw.js", "favicon.ico",
  ]);
  const hostFirstSegment = pathname.split("/").filter(Boolean)[0]?.toLowerCase() ?? "";
  const isAssetPath = /\.[a-z0-9]{1,8}$/i.test(pathname);
  const canRewriteShopDomain = Boolean(
    shopSlug &&
    isAvailableSlug(shopSlug) &&
    !platformPaths.has(hostFirstSegment) &&
    !isAssetPath
  );

  if (canRewriteShopDomain) {
    const shopPathPrefix = `/${shopSlug}`;
    const suffixPath = pathname === "/"
      ? ""
      : pathname === shopPathPrefix
        ? ""
        : pathname.startsWith(`${shopPathPrefix}/`)
          ? pathname.slice(shopPathPrefix.length)
          : pathname;
    url.pathname = `${shopPathPrefix}${suffixPath}`;
    pathname = url.pathname;
  }

  // Protect the /espace and /admin routes and all sub-routes
  if (pathname.startsWith("/espace") || pathname.startsWith("/admin")) {
    const sessionToken = request.cookies.get(SESSION_COOKIE)?.value;

    if (!sessionToken) {
      const redirectUrl = request.nextUrl.clone();
      redirectUrl.pathname = "/connexion";
      return NextResponse.redirect(redirectUrl);
    }
  }

  // Registration stays convenient for active sessions. /connexion is checked against
  // D1 by its server page, so a stale cookie cannot create a redirect loop here.
  if (pathname === "/inscription") {
    const sessionToken = request.cookies.get(SESSION_COOKIE)?.value;

    if (sessionToken) {
      const redirectUrl = request.nextUrl.clone();
      redirectUrl.pathname = "/espace";
      return NextResponse.redirect(redirectUrl);
    }
  }

  const isAdminPath = pathname === "/admin" || pathname.startsWith("/admin/");
  const isNativeAdminApi = pathname === "/api/admin/ios" || pathname.startsWith("/api/admin/ios/");
  const isMaintenanceExempt =
    isAdminPath ||
    isNativeAdminApi ||
    pathname === "/connexion" ||
    pathname === "/maintenance" ||
    pathname === "/api/cron/keepalive" ||
    pathname === "/api/public-features" ||
    pathname === "/api/health" ||
    pathname === "/api/admin/analytics/realtime";

  if (!isMaintenanceExempt && (await isMaintenanceEnabled(request))) {
    if (pathname.startsWith("/api/")) {
      return NextResponse.json(
        { error: "Le site est temporairement en maintenance." },
        {
          status: 503,
          headers: {
            "Cache-Control": "no-store, max-age=0",
            "Cloudflare-CDN-Cache-Control": "no-store",
            "Retry-After": "60",
          },
        }
      );
    }

    const maintenanceUrl = request.nextUrl.clone();
    maintenanceUrl.pathname = "/maintenance";
    maintenanceUrl.search = "";
    return NextResponse.rewrite(maintenanceUrl, {
      status: 503,
      headers: {
        "Cache-Control": "no-store, max-age=0",
        "Cloudflare-CDN-Cache-Control": "no-store",
        "Retry-After": "60",
      },
    });
  }

  const response = canRewriteShopDomain
    ? NextResponse.rewrite(url)
    : NextResponse.next();

  // En-têtes de sécurité renforcés pour toutes les réponses frontend
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set(
    "X-Frame-Options",
    pathname.startsWith("/admin") || pathname.startsWith("/espace") ? "DENY" : "SAMEORIGIN"
  );
  response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  response.headers.set("X-DNS-Prefetch-Control", "on");
  response.headers.set(
    "Permissions-Policy",
    "camera=(), microphone=(), geolocation=(), browsing-topics=()"
  );
  if (process.env.NODE_ENV === "production") {
    response.headers.set("Strict-Transport-Security", "max-age=31536000; includeSubDomains; preload");
  }
  if (request.nextUrl.hostname.endsWith(".workers.dev")) {
    response.headers.set("X-Robots-Tag", "noindex, nofollow");
  }

  const firstSegment = pathname.split("/").filter(Boolean)[0] || "";
  const isPublicShopPage =
    /^\/[^/.]+(?:\/produit\/[^/]+)?$/.test(pathname) &&
    ![
      "espace",
      "admin",
      "connexion",
      "inscription",
      "market",
      "explorer",
      "mentions-legales",
      "confidentialite",
      "maintenance",
      "api",
      "_next",
    ].includes(firstSegment);

  // Product catalog and shop pages are public. A short edge TTL absorbs repeat
  // visits without caching authenticated seller pages or delaying edits for long.
  if (request.method === "GET" && (pathname === "/market" || isPublicShopPage)) {
    response.headers.set("Cache-Control", "public, max-age=0, must-revalidate");
    response.headers.set(
      "Cloudflare-CDN-Cache-Control",
      "public, max-age=30, stale-while-revalidate=120, stale-if-error=86400"
    );
  }

  return response;
}

export const config = {
  // Keep framework assets and static files out of the page gate.
  matcher: [
    "/((?!_next/|favicon.ico|icons/|manifest.webmanifest|sw.js|offline.html|robots.txt|sitemap.xml).*)",
  ],
};
