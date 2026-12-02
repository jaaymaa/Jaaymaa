import type { MetadataRoute } from "next";
import { getRequestOrigin } from "@/lib/site-url";
import { getPublicFeatures } from "@/services/admin.service";

export const dynamic = "force-dynamic";

export default async function robots(): Promise<MetadataRoute.Robots> {
  const [baseUrl, explorerEnabled] = await Promise.all([
    getRequestOrigin(),
    getPublicFeatures().then(({ explorerEnabled }) => explorerEnabled).catch(() => true),
  ]);

  return {
    rules: {
      userAgent: "*",
      allow: explorerEnabled ? ["/", "/explorer", "/*"] : ["/", "/*"],
      disallow: explorerEnabled
        ? ["/espace/", "/admin/", "/api/", "/connexion", "/inscription", "/maintenance"]
        : ["/explorer", "/espace/", "/admin/", "/api/", "/connexion", "/inscription", "/maintenance"],
    },
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
