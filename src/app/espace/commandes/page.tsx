import { getCurrentSellerContext } from "@/lib/auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import { listOrdersByShop } from "@/services/order.service";
import type { Order } from "@/types/schema";
import OrderNotifications from "./OrderNotifications";
import OrdersListClient, { type OrderListItem } from "./OrdersListClient";
import { getShopPublicUrl } from "@/lib/shop-domain-server";
import { getRequestOrigin } from "@/lib/site-url";

export const metadata = {
  title: "Commandes - Espace Vendeur",
};

const ORDERS_PER_PAGE = 20;

export default async function CommandesPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const [params, sellerContext] = await Promise.all([
    searchParams,
    getCurrentSellerContext(),
  ]);
  const currentPage = Math.max(1, parseInt(params.page || "1", 10) || 1);
  if (!sellerContext) redirect("/connexion");
  const { shop } = sellerContext;

  if (!shop) {
    return (
      <div className="p-5 text-center mt-12">
        <p className="text-white md:text-[#0F1E3D] text-lg font-bold mb-4">Boutique non configurée</p>
        <Link href="/espace/boutique" className="px-6 py-3 rounded-full font-bold border-[2.5px] border-ink bg-sun text-ink shadow-[4px_4px_0_#0F1E3D] inline-block md:rounded-xl md:border md:border-ink/10 md:shadow-sm">
          Configurer ma boutique
        </Link>
      </div>
    );
  }

  const shopPublicUrl = getShopPublicUrl(shop, await getRequestOrigin(), "?from=seller");

  const ordersList: Order[] = await listOrdersByShop(shop.id, sellerContext.sellerId);
  const startOfTodayUnix = Math.floor(Date.now() / 86_400_000) * 86_400;
  const todayCount = ordersList.filter((o) => {
    const u = Math.floor(new Date(o.createdAt).getTime() / 1000);
    return u >= startOfTodayUnix;
  }).length;
  const orderCounts = {
    all: ordersList.length,
    new: ordersList.filter((order) => String(order.status).toLowerCase() === "new").length,
    preparing: ordersList.filter((order) => {
      const status = String(order.status).toLowerCase();
      return status === "preparing" || status === "out_for_delivery";
    }).length,
    paid: ordersList.filter((order) => String(order.paymentStatus).toLowerCase() === "paid").length,
    delivered: ordersList.filter((order) => String(order.status).toLowerCase() === "delivered").length,
  };
  const dateLabel = new Intl.DateTimeFormat("fr-FR", {
    day: "numeric",
    month: "long",
    timeZone: "Africa/Dakar",
  }).format(new Date());

  const offset = (currentPage - 1) * ORDERS_PER_PAGE;
  const pageOrders = ordersList.slice(offset, offset + ORDERS_PER_PAGE);
  const hasNextPage = ordersList.length > offset + ORDERS_PER_PAGE;

  const serializedOrders: OrderListItem[] = pageOrders.map((order) => {
    const firstItem = order.items?.[0];
    const firstItemName = firstItem?.name || firstItem?.product?.name || "";
    const firstItemPreview = firstItem && firstItemName
      ? [
          firstItem.quantity > 1 ? `${firstItem.quantity} ` : "",
          firstItemName,
          firstItem.options ? ` · ${firstItem.options}` : "",
        ].join("")
      : "";
    const itemsSummary = (order.items ?? [])
      .map((i) => {
        const base = i.name || i.product?.name;
        return i.options ? `${base} (${i.options})` : base;
      })
      .filter(Boolean)
      .join(", ");
    return {
      id: order.id,
      reference: order.reference,
      customerName: order.customerName,
      customerPhone: order.customerPhone,
      status: String(order.status || "new"),
      paymentStatus: String(order.paymentStatus || "pending"),
      paymentMethod: String(order.paymentMethod || "cash"),
      total: order.total || 0,
      createdAt: new Date(order.createdAt).toISOString(),
      itemsSummary,
      firstItemPreview,
    };
  });

  return (
    <div className="mx-auto max-w-xl p-5 md:max-w-6xl md:px-8 md:py-7 xl:max-w-[1400px]">
      {/*  HEADER  */}
      <div className="mb-3 md:mb-6">
        <div className="md:hidden">
          <h1 className="font-bricolage text-[25px] font-black leading-tight tracking-[-0.02em] text-white">
            Mes commandes
          </h1>
          <p className="mt-0.5 text-[11px] font-medium text-[#C3CCE6]">
            {dateLabel} · {todayCount} aujourd’hui · {ordersList.length} au total
          </p>
        </div>
        <div className="hidden md:block">
        <p className="text-sm font-medium mb-1 text-[#64748B]">
          {todayCount > 0
            ? `Aujourd'hui, ${todayCount} ${todayCount === 1 ? "commande" : "commandes"}`
            : "Aucune commande aujourd'hui"}
        </p>
        <h1 className="font-bricolage font-black leading-none text-[#0F1E3D]" style={{ fontSize: "clamp(2rem, 8vw, 2.5rem)", letterSpacing: "-0.02em" }}>
          Commandes
        </h1>
        </div>
      </div>

      <OrderNotifications sellerId={sellerContext.sellerId} hideWhenEnabled />

      {/*  LISTE  */}
      {serializedOrders.length === 0 ? (
        <div className="py-12 px-6 text-center rounded-3xl bg-[#0F1E3D]/80 border border-white/10 relative overflow-hidden shadow-[0_20px_50px_rgba(0,0,0,0.4)] mt-4 md:rounded-2xl md:border-[#E2E8F0] md:bg-white md:shadow-sm">
          <div className="w-16 h-16 rounded-2xl bg-sun/20 border border-sun/30 flex items-center justify-center mx-auto mb-4">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#FFC83D" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <rect x="5" y="2" width="14" height="20" rx="2" /><path d="M9 7h6M9 11h6M9 15h4" />
            </svg>
          </div>
          <h3 className="font-bricolage font-black text-white md:text-[#0F1E3D] text-lg mb-1.5">
            Aucune commande pour le moment
          </h3>
          <p className="text-xs font-medium text-[#C3CCE6] md:text-[#475569] max-w-xs mx-auto mb-5">
            Partage le lien de ta boutique pour que tes clients puissent passer leurs commandes en direct.
          </p>
          <Link
            href={shopPublicUrl}
            target="_blank"
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full text-xs font-black border-[2px] border-ink bg-sun text-ink shadow-[3px_3px_0_#0F1E3D] active:scale-95 transition-transform md:rounded-xl md:border-0 md:shadow-sm"
          >
            <span>Voir ma boutique</span>
          </Link>
        </div>
      ) : (
        <OrdersListClient orders={serializedOrders} counts={orderCounts} />
      )}
      {(currentPage > 1 || hasNextPage) && (
        <nav aria-label="Pages de commandes" className="flex items-center justify-center gap-3 mt-8">
          {currentPage > 1 && (
            <Link
              href={`/espace/commandes?page=${currentPage - 1}`}
              prefetch={true}
              className="px-4 py-2 rounded-full border-[2px] border-ink text-sm font-bold bg-[#FFC83D] text-[#0F1E3D] md:rounded-xl md:border md:border-[#CBD5E1] md:bg-white"
            >
              Précédent
            </Link>
          )}
          <span className="text-sm font-semibold text-white md:text-[#475569]">Page {currentPage}</span>
          {hasNextPage && (
            <Link
              href={`/espace/commandes?page=${currentPage + 1}`}
              prefetch={true}
              className="px-4 py-2 rounded-full border-[2px] border-ink text-sm font-bold bg-[#FFC83D] text-[#0F1E3D] md:rounded-xl md:border-0"
            >
              Suivant
            </Link>
          )}
        </nav>
      )}
    </div>
  );
}
