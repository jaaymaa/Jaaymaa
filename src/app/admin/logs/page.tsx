import Link from "next/link";
import { AlertTriangle, CheckCircle2, Info, ShieldAlert, Trash2 } from "lucide-react";
import { getSessionToken } from "@/lib/auth";
import { getSystemLogs } from "@/services/logger.service";
import { AdminError, AdminPageTitle, AdminPagination, adminPanelClass } from "../AdminUI";
import { purgeSystemLogsAction } from "./actions";

export const metadata = { title: "Logs & Incidents · Administration Jaaymaa" };
export const dynamic = "force-dynamic";

type SearchParams = Promise<{
  page?: string;
  level?: string;
  category?: string;
  q?: string;
}>;

const LEVELS = [
  { value: "", label: "Tous niveaux" },
  { value: "error", label: "Erreurs" },
  { value: "warn", label: "Avertissements" },
  { value: "info", label: "Infos" },
];

const CATEGORIES = [
  { value: "", label: "Toutes catégories" },
  { value: "auth", label: "Auth & OTP" },
  { value: "whatsapp", label: "WhatsApp" },
  { value: "product", label: "Produits" },
  { value: "upload", label: "Upload R2" },
  { value: "order", label: "Commandes" },
  { value: "system", label: "Système" },
];

export default async function AdminLogsPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const token = await getSessionToken();
  if (!token) return <AdminError message="Votre session a expiré. Reconnectez-vous." />;

  const page = Math.max(1, Number.parseInt(params.page || "1", 10) || 1);
  const level = params.level?.trim() || "";
  const category = params.category?.trim() || "";
  const q = params.q?.trim() || "";

  try {
    const data = await getSystemLogs({
      level: level || undefined,
      category: category || undefined,
      search: q || undefined,
      page,
      pageSize: 25,
    });

    const hrefForPage = (nextPage: number) => {
      const sp = new URLSearchParams();
      if (level) sp.set("level", level);
      if (category) sp.set("category", category);
      if (q) sp.set("q", q);
      sp.set("page", String(nextPage));
      return `/admin/logs?${sp.toString()}`;
    };

    return (
      <>
        <AdminPageTitle
          eyebrow="Observabilité & Diagnostic"
          title="Logs & Incidents"
          description="Suivez en un coup d’œil les erreurs d’inscription, d’envoi OTP WhatsApp, d’ajout de produits ou d’upload R2."
          action={
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-xl border border-hibiscus/30 bg-hibiscus/10 px-3 py-2 text-xs font-black text-[#8C1C41]">
                {data.stats.errors24h} erreur{data.stats.errors24h !== 1 ? "s" : ""} (24h)
              </span>
              <span className="rounded-xl border border-ink/15 bg-white/80 px-3 py-2 text-xs font-bold text-ink">
                {data.stats.warnings24h} alerte{data.stats.warnings24h !== 1 ? "s" : ""} (24h)
              </span>
            </div>
          }
        />

        <section className={`${adminPanelClass()} mb-6 p-4 sm:p-5`}>
          <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
            <form method="GET" action="/admin/logs" className="grid flex-1 gap-3 sm:grid-cols-4">
              <div>
                <label htmlFor="log-level" className="mb-1 block text-[11px] font-black uppercase tracking-wider text-muted">
                  Niveau
                </label>
                <select
                  id="log-level"
                  name="level"
                  defaultValue={level}
                  className="w-full rounded-xl border-2 border-ink/20 bg-white px-3 py-2.5 text-sm font-bold text-ink focus:border-ink focus:outline-none"
                >
                  {LEVELS.map((item) => (
                    <option key={item.value || "all"} value={item.value}>
                      {item.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="log-category" className="mb-1 block text-[11px] font-black uppercase tracking-wider text-muted">
                  Catégorie
                </label>
                <select
                  id="log-category"
                  name="category"
                  defaultValue={category}
                  className="w-full rounded-xl border-2 border-ink/20 bg-white px-3 py-2.5 text-sm font-bold text-ink focus:border-ink focus:outline-none"
                >
                  {CATEGORIES.map((item) => (
                    <option key={item.value || "all"} value={item.value}>
                      {item.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="log-search" className="mb-1 block text-[11px] font-black uppercase tracking-wider text-muted">
                  Recherche
                </label>
                <input
                  id="log-search"
                  name="q"
                  type="text"
                  defaultValue={q}
                  placeholder="Téléphone, message..."
                  className="w-full rounded-xl border-2 border-ink/20 bg-white px-3 py-2.5 text-sm text-ink focus:border-ink focus:outline-none"
                />
              </div>

              <div className="flex items-end gap-2">
                <button
                  type="submit"
                  className="rounded-xl border-2 border-ink bg-sun px-4 py-2.5 text-sm font-black text-ink shadow-[2px_2px_0_#0F1E3D] hover:brightness-95"
                >
                  Filtrer
                </button>
                {(level || category || q) && (
                  <Link
                    href="/admin/logs"
                    className="rounded-xl border-2 border-ink/20 bg-white px-3 py-2.5 text-sm font-bold text-muted hover:text-ink"
                  >
                    Réinitialiser
                  </Link>
                )}
              </div>
            </form>

            <form action={purgeSystemLogsAction} className="flex items-center gap-2">
              <input type="hidden" name="mode" value="old" />
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-xl border-2 border-ink/20 bg-white px-3 py-2.5 text-xs font-bold text-ink hover:border-ink"
                title="Supprimer les logs de plus de 30 jours"
              >
                <Trash2 size={14} />
                Purger &gt; 30j
              </button>
            </form>
          </div>
        </section>

        <section className={`${adminPanelClass()} overflow-hidden`}>
          <div className="flex items-center justify-between gap-3 border-b border-ink/10 px-4 py-4 sm:px-5">
            <div>
              <p className="text-[10px] font-black uppercase tracking-[0.14em] text-[#9A6500]">Journal D1</p>
              <h2 className="mt-1 font-bricolage text-lg font-black">Événements enregistrés</h2>
            </div>
            <span className="text-xs font-bold text-muted">{data.total} au total</span>
          </div>

          {data.logs.length === 0 ? (
            <div className="px-4 py-12 text-center">
              <CheckCircle2 className="mx-auto h-8 w-8 text-baobab" />
              <p className="mt-3 text-sm font-black">Aucun incident enregistré</p>
              <p className="mt-1 text-xs text-muted">
                Les erreurs OTP, WhatsApp, produits, uploads R2 ou authentification apparaîtront ici automatiquement.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-ink/10">
              {data.logs.map((entry) => (
                <article key={entry.id} className="px-4 py-4 sm:px-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <LevelBadge level={entry.level} />
                      <span className="rounded-full border border-ink/15 bg-ink/5 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-ink">
                        {entry.category}
                      </span>
                      {entry.phone && (
                        <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-bold text-ink border border-ink/10">
                          {entry.phone}
                        </span>
                      )}
                    </div>
                    <time className="text-[11px] font-semibold text-muted">
                      {formatDate(entry.createdAt)}
                    </time>
                  </div>

                  <p className="mt-2 text-sm font-bold text-ink">{entry.message}</p>

                  {entry.detailsJson && (
                    <pre className="mt-2 overflow-x-auto rounded-xl border border-ink/10 bg-white/80 p-2.5 text-[11px] leading-relaxed text-[#273756]">
                      {formatDetails(entry.detailsJson)}
                    </pre>
                  )}
                </article>
              ))}
            </div>
          )}

          <AdminPagination
            page={data.page}
            totalPages={data.totalPages}
            total={data.total}
            pageSize={data.pageSize}
            noun="logs"
            hrefForPage={hrefForPage}
          />
        </section>
      </>
    );
  } catch (error) {
    return (
      <AdminError
        message={error instanceof Error ? error.message : "Impossible de charger les logs."}
      />
    );
  }
}

function LevelBadge({ level }: { level: string }) {
  if (level === "error") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-hibiscus/30 bg-hibiscus/15 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-[#8C1C41]">
        <ShieldAlert size={11} />
        Erreur
      </span>
    );
  }
  if (level === "warn") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/30 bg-amber-100 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-amber-900">
        <AlertTriangle size={11} />
        Alerte
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-ink/15 bg-ink/5 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-muted">
      <Info size={11} />
      Info
    </span>
  );
}

function formatDate(value: Date | string) {
  return new Intl.DateTimeFormat("fr-FR", {
    dateStyle: "medium",
    timeStyle: "medium",
    timeZone: "Africa/Dakar",
  }).format(new Date(value));
}

function formatDetails(raw: string): string {
  try {
    return JSON.stringify(JSON.parse(raw), null, 2);
  } catch {
    return raw;
  }
}
