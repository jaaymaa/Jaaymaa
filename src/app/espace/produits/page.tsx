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

export default async function ProduitsPage({
  searchParams,
}: {
  searchParams: Promise<{ flagged?: string; reason?: string }>;
}) {
  const [sellerContext, resolvedSearchParams] = await Promise.all([
    getCurrentSellerContext(),
    searchParams,
  ]);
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
  const isModerated = (p: (typeof allShopProducts)[number]) =>
    p.moderationStatus === "SUSPECT" || p.moderationStatus === "BLOCKED_BY_ADMIN";

  const shopProducts = allShopProducts.filter(
    (product) => product.status !== "ARCHIVED" && !isModerated(product)
  );
  const moderatedProducts = allShopProducts.filter((product) => isModerated(product));
  const archivedProducts = allShopProducts.filter(
    (product) => product.status === "ARCHIVED" && !isModerated(product)
  );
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
      moderationStatus: product.moderationStatus ?? "NONE",
      moderationReason: product.moderationReason ?? null,
      imageUrl: image ? getImageUrl(image) || image : null,
      createdAt,
    };
  };

  const effectivePlan = getEffectivePlan(shop.plan, shop.planExpiresAt);
  const limit = getProductLimit(effectivePlan);
  const activeProducts = shopProducts.map(toProductView);
  const moderatedProductViews = moderatedProducts.map(toProductView);
  const archivedProductViews = archivedProducts.map(toProductView);
  const flaggedBanner =
    resolvedSearchParams.flagged === "1"
      ? {
          reason: resolvedSearchParams.reason?.trim() || null,
        }
      : null;

  return (
    <>
      {flaggedBanner && (
        <div
          role="status"
          className="mx-auto mb-3 max-w-xl px-4 pt-3 md:max-w-6xl md:px-8 xl:max-w-[1400px]"
        >
          <div className="rounded-2xl border-2 border-[#C8265A] bg-[#FFF5F7] px-4 py-3 text-sm text-[#8C1C41] shadow-sm">
            <p className="font-bricolage font-black">
              Produit enregistré en attente de vérification
            </p>
            <p className="mt-0.5 text-xs font-medium">
              Notre contrôle automatique a signalé ce produit comme suspect. Il reste masqué jusqu’à validation par l’équipe Jaaymaa.
              {flaggedBanner.reason ? ` Motif : ${flaggedBanner.reason}` : ""}
            </p>
          </div>
        </div>
      )}
      <ProductsMobile
        products={activeProducts.map((product) => ({
          id: product.id,
          name: product.name,
          price: product.price,
          stock: product.stock,
          isActive: product.isActive,
          moderationStatus: product.moderationStatus,
          moderationReason: product.moderationReason,
          imageUrl: product.imageUrl,
        }))}
        moderatedProducts={moderatedProductViews.map((product) => ({
          id: product.id,
          name: product.name,
          price: product.price,
          stock: product.stock,
          isActive: false,
          moderationStatus: product.moderationStatus,
          moderationReason: product.moderationReason,
          imageUrl: product.imageUrl,
        }))}
        archivedProducts={archivedProductViews.map((product) => ({
          id: product.id,
          name: product.name,
          price: product.price,
          stock: product.stock,
          isActive: false,
          moderationStatus: product.moderationStatus,
          moderationReason: product.moderationReason,
          imageUrl: product.imageUrl,
        }))}
        limit={limit}
        plan={effectivePlan}
      />
      <ProductsDesktop
        products={activeProducts}
        moderatedProducts={moderatedProductViews}
        archivedProducts={archivedProductViews}
        limit={limit}
        plan={effectivePlan}
      />
    </>
  );
}
