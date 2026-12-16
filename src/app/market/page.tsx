import { getPublicFeatures } from "@/services/admin.service";
import { exploreProducts } from "@/services/product.service";
import { exploreShops } from "@/services/shop.service";
import { getCurrentSellerId } from "@/lib/auth";
import { EXPLORE_PRODUCTS_PER_PAGE, EXPLORE_SHOPS_PER_PAGE } from "@/lib/explore-constants";
import { redirect } from "next/navigation";
import MarketFeed from "./MarketFeed";
import { areShopSubdomainsEnabled } from "@/lib/shop-domain-server";

export const metadata = {
  title: "Market — Boutiques et produits sénégalais | Jaaymaa",
  description: "Découvrez les boutiques et les produits vendus par des commerçants et créateurs sénégalais.",
};

// Cache les résultats 30s côté Next.js
export const revalidate = 30;

export default async function MarketPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; cat?: string; page?: string; view?: string }>;
}) {
  const explorerEnabled = await getPublicFeatures()
    .then(({ explorerEnabled }) => explorerEnabled)
    .catch(() => true);
  if (!explorerEnabled) redirect("/");

  const params = await searchParams;
  const query = params.q?.trim() || "";
  const selectedCategory = params.cat && params.cat !== "Tous" ? params.cat : "";
  const currentPage = Math.max(1, parseInt(params.page || "1", 10) || 1);
  const initialView = params.view === "shops" ? "shops" : "products";
  const [sellerId, productResults, shopResults] = await Promise.all([
    getCurrentSellerId(),
    initialView === "products"
      ? exploreProducts({ q: query, category: selectedCategory, page: currentPage, limit: EXPLORE_PRODUCTS_PER_PAGE })
      : Promise.resolve({ items: [], hasNextPage: false, totalCount: 0, totalPages: 1 }),
    initialView === "shops"
      ? exploreShops({ q: query, category: selectedCategory, page: currentPage, limit: EXPLORE_SHOPS_PER_PAGE })
      : Promise.resolve({ items: [], hasNextPage: false, totalCount: 0, totalPages: 1 }),
  ]);

  return (
    <MarketFeed
      initialProducts={productResults.items}
      initialCategory={selectedCategory || "Tous"}
      initialQuery={query}
      initialPage={currentPage}
      initialHasNextPage={initialView === "products" ? productResults.hasNextPage : shopResults.hasNextPage}
      initialTotalPages={initialView === "products" ? productResults.totalPages : shopResults.totalPages}
      initialShops={shopResults.items}
      initialView={initialView}
      isSellerLoggedIn={Boolean(sellerId)}
      shopSubdomainsEnabled={areShopSubdomainsEnabled()}
    />
  );
}
