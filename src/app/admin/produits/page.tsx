import Image from "next/image";
import Link from "next/link";
import { ExternalLink, Package, Search } from "lucide-react";
import { getSessionToken } from "@/lib/auth";
import { getImageUrl } from "@/lib/images";
import { formatFcfa } from "@/lib/money";
import { getAdminProducts } from "@/services/admin.service";
import { AdminError, AdminPageTitle, AdminPagination, adminPanelClass } from "../AdminUI";
import AdminFilterForm from "../AdminFilterForm";
import AdminProductRowActions from "./AdminProductRowActions";

export const metadata = { title: "Modération Explorer · Administration Jaaymaa" };
type SearchParams = Promise<{ q?: string; status?: string; page?: string }>;

export default async function AdminProductsPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const token = await getSessionToken();
  if (!token) return <AdminError message="Votre session a expiré. Reconnectez-vous." />;

  const query = params.q?.trim() || "";
  const status = params.status || "";
  const page = Math.max(1, Number.parseInt(params.page || "1", 10) || 1);

  try {
    const data = await getAdminProducts({ q: query, status, page });
    const makeHref = (nextPage: number) => {
      const search = new URLSearchParams();
      if (query) search.set("q", query);
      if (status) search.set("status", status);
      search.set("page", String(nextPage));
      return `/admin/produits?${search}`;
    };

    return (
      <>
        <AdminPageTitle
          eyebrow="Sécurité du marché public"
          title="Modération Explorer"
          description="Masquez d’Explorer et des boutiques publiques tout produit signalé ou non conforme. L’administration ne gère pas les catalogues marchands."
          action={
            <span className="rounded-xl border border-ink/10 bg-ink/5 px-3 py-2 text-xs font-bold text-muted">
              <Package size={14} className="mr-1.5 inline text-[#9A6500]" />
              {data.total} produit{data.total !== 1 ? "s" : ""}
            </span>
          }
        />

        <AdminFilterForm
          action="/admin/produits"
          className={`${adminPanelClass()} grid gap-3 p-4 sm:grid-cols-[minmax(230px,1fr)_180px_auto] sm:items-center sm:p-5`}
        >
          <label className="relative block">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <input
              type="search"
              name="q"
              defaultValue={query}
              placeholder="Nom du produit, boutique ou slug…"
              className="w-full rounded-xl border border-ink/15 bg-papier py-3 pl-10 pr-3 text-sm font-semibold text-ink outline-none focus:border-sun"
            />
          </label>
          <select
            name="status"
            defaultValue={status}
            aria-label="Filtrer par statut"
            className="rounded-xl border border-ink/10 bg-[#FFFBF2] px-3 py-3 text-sm font-semibold text-ink outline-none focus:border-sun"
          >
            <option value="">Tous les statuts</option>
            <option value="ACTIVE">En ligne</option>
            <option value="ARCHIVED">Masqué / Archivé</option>
            <option value="DRAFT">Brouillon</option>
          </select>
          <button className="rounded-xl border-2 border-ink bg-sun px-5 py-3 text-sm font-black text-ink shadow-[3px_3px_0_#000]">
            Rechercher
          </button>
        </AdminFilterForm>

        <section className={`${adminPanelClass()} mt-5 overflow-hidden`}>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] border-collapse text-left text-sm">
              <thead>
                <tr className="bg-[#F0EDE8] text-[10px] font-black uppercase tracking-[0.13em] text-muted">
                  <th className="px-4 py-3.5 sm:px-5">Produit public</th>
                  <th className="px-4 py-3.5">Boutique</th>
                  <th className="px-4 py-3.5">Prix affiché</th>
                  <th className="px-4 py-3.5">Statut</th>
                  <th className="px-4 py-3.5 text-right">Modération</th>
                </tr>
              </thead>
              <tbody>
                {data.items.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-5 py-12 text-center text-sm text-muted">
                      Aucun produit ne correspond à ces filtres.
                    </td>
                  </tr>
                ) : (
                  data.items.map((item) => {
                    const imgSrc = item.imageUrl ? getImageUrl(item.imageUrl) : null;
                    return (
                      <tr key={item.id} className="border-t border-ink/10 hover:bg-ink/[0.02]">
                        <td className="px-4 py-3.5 sm:px-5">
                          <div className="flex items-center gap-3">
                            <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-xl border-2 border-ink/15 bg-white">
                              {imgSrc ? (
                                <Image
                                  src={imgSrc}
                                  alt={item.name}
                                  fill
                                  sizes="48px"
                                  className="object-cover"
                                  unoptimized
                                />
                              ) : (
                                <div className="flex h-full w-full items-center justify-center text-muted">
                                  <Package size={16} />
                                </div>
                              )}
                            </div>
                            <div className="min-w-0">
                              <p className="truncate font-bold text-ink">{item.name}</p>
                              <p className="text-[11px] text-muted">
                                {new Intl.DateTimeFormat("fr-FR", { dateStyle: "short", timeZone: "Africa/Dakar" }).format(
                                  new Date(item.createdAt)
                                )}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3.5">
                          <Link
                            href={`/admin/boutiques?q=${encodeURIComponent(item.shop.slug)}`}
                            className="font-bold text-ink hover:text-[#9A6500]"
                          >
                            {item.shop.name}
                          </Link>
                          <a
                            href={`/${item.shop.slug}?product=${encodeURIComponent(item.id)}`}
                            target="_blank"
                            rel="noreferrer"
                            className="mt-0.5 flex items-center gap-1 font-mono text-[11px] text-muted hover:text-[#9A6500]"
                          >
                            /{item.shop.slug} <ExternalLink size={11} />
                          </a>
                        </td>
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <p className="font-bricolage font-black text-ink">{formatFcfa(item.price)}</p>
                        </td>
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          {item.status === "ACTIVE" ? (
                            <span className="inline-block whitespace-nowrap rounded-full border border-baobab/30 bg-baobab/10 px-2.5 py-1 text-[10px] font-black text-baobab">
                              En ligne
                            </span>
                          ) : item.status === "ARCHIVED" ? (
                            <span className="inline-block whitespace-nowrap rounded-full border border-hibiscus/30 bg-hibiscus/10 px-2.5 py-1 text-[10px] font-black text-[#8C1C41]">
                              Masqué
                            </span>
                          ) : (
                            <span className="inline-block whitespace-nowrap rounded-full border border-ink/15 bg-ink/5 px-2.5 py-1 text-[10px] font-black text-muted">
                              Brouillon
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3.5 text-right">
                          <AdminProductRowActions
                            productId={item.id}
                            productName={item.name}
                            status={item.status}
                          />
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
          <AdminPagination
            page={data.page}
            totalPages={data.totalPages}
            total={data.total}
            pageSize={data.pageSize}
            noun="produits"
            hrefForPage={makeHref}
          />
        </section>
      </>
    );
  } catch (error) {
    return (
      <AdminError
        message={error instanceof Error ? error.message : "Impossible de charger les produits."}
      />
    );
  }
}
