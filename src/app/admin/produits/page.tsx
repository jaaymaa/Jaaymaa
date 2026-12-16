import Image from "next/image";
import Link from "next/link";
import { AlertTriangle, ExternalLink, Package, Search } from "lucide-react";
import { getSessionToken } from "@/lib/auth";
import { getImageUrl } from "@/lib/images";
import { formatFcfa } from "@/lib/money";
import { getAdminProducts } from "@/services/admin.service";
import { AdminError, AdminPageTitle, AdminPagination, adminPanelClass } from "../AdminUI";
import AdminFilterForm from "../AdminFilterForm";
import AdminProductRowActions from "./AdminProductRowActions";

export const metadata = { title: "Modération Market · Administration Jaaymaa" };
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
          title="Modération Market"
          description="Vérifiez les produits signalés comme suspects avant publication ou masquez définitivement tout article non conforme."
          action={
            <div className="flex flex-wrap items-center gap-2">
              {data.suspectCount > 0 && (
                <Link
                  href="/admin/produits?status=SUSPECT"
                  className="rounded-xl border border-hibiscus/35 bg-hibiscus/10 px-3 py-2 text-xs font-black text-[#8C1C41] hover:bg-hibiscus/15"
                >
                  <AlertTriangle size={14} className="mr-1.5 inline" />
                  {data.suspectCount} suspect{data.suspectCount !== 1 ? "s" : ""} à vérifier
                </Link>
              )}
              <span className="rounded-xl border border-ink/10 bg-ink/5 px-3 py-2 text-xs font-bold text-muted">
                <Package size={14} className="mr-1.5 inline text-[#9A6500]" />
                {data.total} produit{data.total !== 1 ? "s" : ""}
              </span>
            </div>
          }
        />

        {data.suspectCount > 0 && status !== "SUSPECT" && (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-hibiscus/35 bg-[#FFF5F7] px-4 py-3 text-sm text-[#8C1C41]">
            <p className="font-bold">
              <AlertTriangle size={15} className="mr-1.5 inline" />
              {data.suspectCount} produit{data.suspectCount > 1 ? "s suspects attendent" : " suspect attend"} votre vérification avant publication.
            </p>
            <Link
              href="/admin/produits?status=SUSPECT"
              className="rounded-full border-2 border-ink bg-sun px-4 py-1.5 text-xs font-black text-ink shadow-[2px_2px_0_#0F1E3D]"
            >
              Voir les suspects
            </Link>
          </div>
        )}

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
            <option value="SUSPECT">Suspects à vérifier ({data.suspectCount})</option>
            <option value="BLOCKED_BY_ADMIN">Désactivés par l’admin</option>
            <option value="ACTIVE">En ligne</option>
            <option value="ARCHIVED">Masqué / Archivé</option>
            <option value="DRAFT">Brouillon</option>
          </select>
          <button className="rounded-xl border-2 border-ink bg-sun px-5 py-3 text-sm font-black text-ink shadow-[3px_3px_0_#000]">
            Rechercher
          </button>
        </AdminFilterForm>

        <section className={`${adminPanelClass()} mt-5 overflow-hidden`}>
          {/* Vue mobile en cartes (aucun scroll horizontal) */}
          <div className="divide-y divide-ink/10 lg:hidden">
            {data.items.length === 0 ? (
              <p className="px-5 py-12 text-center text-sm text-muted">
                Aucun produit ne correspond à ces filtres.
              </p>
            ) : (
              data.items.map((item) => {
                const imgSrc = item.imageUrl ? getImageUrl(item.imageUrl) : null;
                return (
                  <div key={item.id} className="space-y-3 p-4">
                    <div className="flex items-start gap-3">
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
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="truncate font-bold text-ink">{item.name}</p>
                          {item.moderationStatus === "SUSPECT" ? (
                            <span className="inline-block whitespace-nowrap rounded-full border border-amber-500/40 bg-amber-100 px-2.5 py-0.5 text-[10px] font-black text-amber-900">
                              Suspect à vérifier
                            </span>
                          ) : item.moderationStatus === "BLOCKED_BY_ADMIN" ? (
                            <span className="inline-block whitespace-nowrap rounded-full border border-hibiscus/35 bg-hibiscus/10 px-2.5 py-0.5 text-[10px] font-black text-[#8C1C41]">
                              Désactivé admin
                            </span>
                          ) : item.status === "ACTIVE" ? (
                            <span className="inline-block whitespace-nowrap rounded-full border border-baobab/30 bg-baobab/10 px-2.5 py-0.5 text-[10px] font-black text-baobab">
                              En ligne
                            </span>
                          ) : item.status === "ARCHIVED" ? (
                            <span className="inline-block whitespace-nowrap rounded-full border border-hibiscus/30 bg-hibiscus/10 px-2.5 py-0.5 text-[10px] font-black text-[#8C1C41]">
                              Masqué
                            </span>
                          ) : (
                            <span className="inline-block whitespace-nowrap rounded-full border border-ink/15 bg-ink/5 px-2.5 py-0.5 text-[10px] font-black text-muted">
                              Brouillon
                            </span>
                          )}
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
                          <span className="font-bricolage font-black text-ink">{formatFcfa(item.price)}</span>
                          <span>·</span>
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
                            className="inline-flex items-center gap-1 font-mono text-[11px] text-muted hover:text-[#9A6500]"
                          >
                            /{item.shop.slug} <ExternalLink size={11} />
                          </a>
                        </div>
                        {item.moderationReason && (
                          <p className="mt-1.5 text-xs font-semibold text-[#8C1C41]">
                            {item.moderationReason}
                          </p>
                        )}
                      </div>
                    </div>
                    <div className="flex justify-end">
                      <AdminProductRowActions
                        productId={item.id}
                        productName={item.name}
                        status={item.status}
                        moderationStatus={item.moderationStatus}
                      />
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Vue desktop sans défilement horizontal */}
          <div className="hidden lg:block">
            <table className="w-full table-fixed border-collapse text-left text-sm">
              <thead>
                <tr className="bg-[#F0EDE8] text-[10px] font-black uppercase tracking-[0.13em] text-muted">
                  <th className="px-4 py-3.5">Produit public</th>
                  <th className="w-[155px] px-3 py-3.5 xl:w-[175px]">Boutique</th>
                  <th className="w-[110px] px-3 py-3.5">Prix</th>
                  <th className="w-[130px] px-3 py-3.5">Statut</th>
                  <th className="w-[215px] px-4 py-3.5 text-right">Modération</th>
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
                        <td className="px-4 py-3.5">
                          <div className="flex min-w-0 items-center gap-3">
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
                            <div className="min-w-0 flex-1">
                              <p className="truncate font-bold text-ink" title={item.name}>{item.name}</p>
                              <p className="text-[11px] text-muted">
                                {new Intl.DateTimeFormat("fr-FR", { dateStyle: "short", timeZone: "Africa/Dakar" }).format(
                                  new Date(item.createdAt)
                                )}
                              </p>
                              {item.moderationReason && (
                                <p className="mt-0.5 line-clamp-2 text-[11px] font-semibold leading-snug text-[#8C1C41]">
                                  {item.moderationReason}
                                </p>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="px-3 py-3.5">
                          <Link
                            href={`/admin/boutiques?q=${encodeURIComponent(item.shop.slug)}`}
                            className="block truncate font-bold text-ink hover:text-[#9A6500]"
                            title={item.shop.name}
                          >
                            {item.shop.name}
                          </Link>
                          <a
                            href={`/${item.shop.slug}?product=${encodeURIComponent(item.id)}`}
                            target="_blank"
                            rel="noreferrer"
                            className="mt-0.5 flex items-center gap-1 truncate font-mono text-[11px] text-muted hover:text-[#9A6500]"
                          >
                            <span className="truncate">/{item.shop.slug}</span> <ExternalLink size={11} className="shrink-0" />
                          </a>
                        </td>
                        <td className="px-3 py-3.5 whitespace-nowrap">
                          <p className="font-bricolage font-black text-ink">{formatFcfa(item.price)}</p>
                        </td>
                        <td className="px-3 py-3.5 whitespace-nowrap">
                          {item.moderationStatus === "SUSPECT" ? (
                            <span className="inline-block whitespace-nowrap rounded-full border border-amber-500/40 bg-amber-100 px-2.5 py-1 text-[10px] font-black text-amber-900">
                              Suspect à vérifier
                            </span>
                          ) : item.moderationStatus === "BLOCKED_BY_ADMIN" ? (
                            <span className="inline-block whitespace-nowrap rounded-full border border-hibiscus/35 bg-hibiscus/10 px-2.5 py-1 text-[10px] font-black text-[#8C1C41]">
                              Désactivé admin
                            </span>
                          ) : item.status === "ACTIVE" ? (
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
                            moderationStatus={item.moderationStatus}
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
