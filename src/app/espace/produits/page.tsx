import { getCurrentSellerContext } from "@/lib/auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import { getEffectivePlan, getProductLimit } from "@/lib/plans";
import { getImageUrl } from "@/lib/images";
import { listProductsByShop } from "@/services/product.service";
import { ProductsMobile } from "./DeleteProductButton";
import ProductsDesktop from "./ProductsDesktop";

export const metadata = {
  title: "Mes Produits - Espace Vendeur",
};

export default async function ProduitsPage() {
  const sellerContext = await getCurrentSellerContext();
  if (!sellerContext) redirect("/connexion");
  const { shop } = sellerContext;

  if (!shop) {
    return (
      <div className="mt-12 p-5 text-center">
        <p className="mb-4 text-lg font-bold text-white md:text-[#0F1E3D]">Boutique non configurée</p>
        <Link href="/espace/boutique" className="inline-block rounded-full border-[2.5px] border-ink bg-sun px-6 py-3 font-bold text-ink shadow-[4px_4px_0_#0F1E3D] md:rounded-xl md:border md:border-ink/10 md:shadow-sm">
          Configurer ma boutique
        </Link>
      </div>
    );
  }

  const allShopProducts = await listProductsByShop(shop.id);
  const shopProducts = allShopProducts.filter((product) => product.status !== "ARCHIVED");
  const archivedProducts = allShopProducts.filter((product) => product.status === "ARCHIVED");
  const toProductView = (product: (typeof allShopProducts)[number]) => {
    const image = product.imageUrl ?? product.images?.[0]?.url;
    const createdAt = product.createdAt
      ? product.createdAt instanceof Date
        ? product.createdAt.toISOString()
        : new Date(product.createdAt).toISOString()
      : null;
    return {
      id: product.id,
      name: product.name,
      description: product.description,
      price: product.price,
      stock: product.stock ?? 0,
      isActive: product.status === "ACTIVE",
      imageUrl: image ? getImageUrl(image) || image : null,
      createdAt,
    };
  };

  const effectivePlan = getEffectivePlan(shop.plan, shop.planExpiresAt);
  const limit = getProductLimit(effectivePlan);
  const activeProducts = shopProducts.map(toProductView);
  const archivedProductViews = archivedProducts.map(toProductView);

  return (
    <>
      <ProductsMobile
        products={activeProducts.map((product) => ({
          id: product.id,
          name: product.name,
          price: product.price,
          stock: product.stock,
          isActive: product.isActive,
          imageUrl: product.imageUrl,
        }))}
        archivedProducts={archivedProductViews.map((product) => ({
          id: product.id,
          name: product.name,
          price: product.price,
          stock: product.stock,
          isActive: false,
          imageUrl: product.imageUrl,
        }))}
        limit={limit}
        plan={effectivePlan}
      />
      <ProductsDesktop
        products={activeProducts}
        archivedProducts={archivedProductViews}
        limit={limit}
        plan={effectivePlan}
      />
    </>
  );
}
