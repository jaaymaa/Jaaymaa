import type { MetadataRoute } from "next";
import { getRequestOrigin } from "@/lib/site-url";
import { getPublicFeatures } from "@/services/admin.service";
import { listPublicShopSlugs } from "@/services/shop.service";
import { getPlatformOrigin, getShopPublicUrl } from "@/lib/shop-domain-server";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = getPlatformOrigin(await getRequestOrigin());

  const explorerEnabled = await getPublicFeatures()
    .then(({ explorerEnabled }) => explorerEnabled)
    .catch(() => true);
  const staticRoutes: MetadataRoute.Sitemap = [
    {
      url: baseUrl,
      lastModified: new Date(),
      changeFrequency: "daily",
      priority: 1.0,
    },
    {
      url: `${baseUrl}/mentions-legales`,
      lastModified: new Date(),
      changeFrequency: "yearly",
      priority: 0.2,
    },
    {
      url: `${baseUrl}/confidentialite`,
      lastModified: new Date(),
      changeFrequency: "yearly",
      priority: 0.2,
    },
  ];
  if (explorerEnabled) {
    staticRoutes.push({
      url: `${baseUrl}/market`,
      lastModified: new Date(),
      changeFrequency: "hourly",
      priority: 0.9,
    });
  }

  try {
    const publishedShops = await listPublicShopSlugs();

    const shopRoutes: MetadataRoute.Sitemap = publishedShops.map((shop) => ({
      url: getShopPublicUrl(shop, baseUrl),
      lastModified: shop.updatedAt ? new Date(shop.updatedAt) : new Date(),
      changeFrequency: "weekly",
      priority: 0.8,
    }));

    return [...staticRoutes, ...shopRoutes];
  } catch (error) {
    console.error("Error generating sitemap:", error);
    return staticRoutes;
  }
}
