import Link from "next/link";
import { AlertTriangle, CheckCircle2, Clock3, Flag, ShieldAlert, Store } from "lucide-react";
import { getSessionToken } from "@/lib/auth";
import { getAdminShopReports } from "@/services/shop-report.service";
import { SHOP_REPORT_ESCALATION, getShopReportReasonLabel, type ShopReportStatus } from "@/lib/shop-reports";
import { AdminError, AdminPageTitle, adminPanelClass } from "../AdminUI";
import ShopReportReviewActions from "./ShopReportReviewActions";

export const metadata = { title: "Signalements · Administration Jaaymaa" };
type SearchParams = Promise<{ status?: string }>;

const filters: Array<{ value: "" | ShopReportStatus; label: string }> = [
  { value: "PENDING", label: "À examiner" },
  { value: "CONFIRMED", label: "Confirmés" },
  { value: "DISMISSED", label: "Classés" },
  { value: "", label: "Tous" },
];

export default async function ShopReportsAdminPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const token = await getSessionToken();
  if (!token) return <AdminError message="Votre session a expiré. Reconnectez-vous." />;

  const status: "" | ShopReportStatus = params.status === "CONFIRMED" || params.status === "DISMISSED" || params.status === "PENDING"
    ? params.status
    : "";

  try {
    const data = await getAdminShopReports(status);
    return (
      <>
        <AdminPageTitle
          eyebrow="Confiance et sécurité"
          title="Signalements de boutiques"
          description="Examinez les signalements envoyés depuis les boutiques, confirmez les problèmes vérifiés ou classez les demandes sans suite."
          action={<span className="inline-flex items-center gap-2 rounded-full border-2 border-ink bg-papier px-3 py-2 text-xs font-black text-ink shadow-[2px_2px_0_#0F1E3D]"><Flag size={15} />{data.counts.pending} à examiner</span>}
        />

        <section className={`${adminPanelClass()} mb-5 grid grid-cols-1 gap-3 p-4 sm:grid-cols-3 sm:p-5`} aria-label="Résumé des signalements">
          <Summary icon={<Clock3 size={17} />} label="À examiner" value={data.counts.pending} tone="amber" />
          <Summary icon={<CheckCircle2 size={17} />} label="Confirmés" value={data.counts.confirmed} tone="green" />
          <Summary icon={<ShieldAlert size={17} />} label="Classés sans suite" value={data.counts.dismissed} tone="muted" />
        </section>

        <section className={`${adminPanelClass()} mb-5 flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5`}>
          <div className="flex items-start gap-3">
            <AlertTriangle size={18} className="mt-0.5 shrink-0 text-[#9A6500]" />
            <p className="text-xs leading-5 text-muted">
              Seuls les signalements confirmés par un administrateur déclenchent une mesure : {SHOP_REPORT_ESCALATION.map((item, index) => `${item.reports} confirmés → ${item.label.toLowerCase()}${index < SHOP_REPORT_ESCALATION.length - 1 ? "; " : "."}`)}
            </p>
          </div>
          <Link href="/admin/boutiques?status=SUSPENDED" className="shrink-0 text-xs font-black text-[#0F1E3D] underline decoration-[#FFC83D] decoration-2 underline-offset-4">Voir les boutiques suspendues</Link>
        </section>

        <nav aria-label="Filtrer les signalements" className="mb-4 flex flex-wrap gap-2">
          {filters.map((filter) => (
            <Link
              key={filter.label}
              href={filter.value ? `/admin/signalements?status=${filter.value}` : "/admin/signalements"}
              aria-current={filter.value === status ? "page" : undefined}
              className={`rounded-full border-2 px-4 py-2 text-xs font-black transition-colors ${filter.value === status ? "border-ink bg-ink text-white" : "border-ink/10 bg-papier text-muted hover:border-ink/30 hover:text-ink"}`}
            >
              {filter.label}
              {filter.value === "PENDING" ? ` · ${data.counts.pending}` : ""}
            </Link>
          ))}
        </nav>

        {data.items.length === 0 ? (
          <div className={`${adminPanelClass()} px-5 py-12 text-center`}>
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-ink/5 text-muted"><CheckCircle2 size={22} /></span>
            <h2 className="mt-3 font-bricolage text-base font-black">Aucun signalement dans cette vue</h2>
            <p className="mt-1 text-xs text-muted">Les nouveaux signalements apparaîtront ici.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {data.items.map((report) => (
              <article key={report.id} className={`${adminPanelClass()} p-4 sm:p-5`}>
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-bricolage text-base font-black">{report.shopName}</h2>
                      <StatusBadge status={report.status} />
                    </div>
                    <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-muted">
                      <span>{formatDate(report.createdAt)}</span>
                      <span aria-hidden="true">·</span>
                      <span>{getShopReportReasonLabel(report.reason)}</span>
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    <span className={`rounded-full px-3 py-1.5 text-[10px] font-black ${report.shopStatus === "SUSPENDED" ? "bg-[#C8265A]/10 text-[#9B1741]" : "bg-ink/5 text-muted"}`}>
                      {report.shopStatus === "SUSPENDED" ? "Boutique suspendue" : `Niveau ${report.moderationLevel}/3`}
                    </span>
                    <Link href={`/${report.shopSlug}`} target="_blank" className="inline-flex items-center gap-1.5 rounded-full border border-ink/15 bg-white px-3 py-1.5 text-[10px] font-black text-ink hover:bg-sun/30">
                      <Store size={13} /> Voir la boutique
                    </Link>
                  </div>
                </div>

                {report.details && <p className="mt-4 whitespace-pre-wrap rounded-xl border border-ink/10 bg-white/70 p-3 text-xs leading-5 text-ink">{report.details}</p>}
                {report.reviewedAt && <p className="mt-3 text-[10px] text-muted">Traité le {formatDate(report.reviewedAt)}{report.reviewerName ? ` par ${report.reviewerName}` : ""}</p>}
                {report.status === "PENDING" && <ShopReportReviewActions reportId={report.id} />}
              </article>
            ))}
            <p className="px-2 py-1 text-center text-[10px] text-muted">Les {data.items.length} signalements les plus récents sont affichés.</p>
          </div>
        )}
      </>
    );
  } catch (error) {
    return <AdminError message={error instanceof Error ? error.message : "Impossible de charger les signalements."} />;
  }
}

function Summary({ icon, label, value, tone }: { icon: React.ReactNode; label: string; value: number; tone: "amber" | "green" | "muted" }) {
  const classes = tone === "amber" ? "bg-[#FFF4CC] text-[#785800]" : tone === "green" ? "bg-[#E2F4EE] text-[#086B58]" : "bg-ink/5 text-muted";
  return <div className="flex items-center gap-3 rounded-2xl border border-ink/10 bg-white/75 p-3"><span className={`flex h-9 w-9 items-center justify-center rounded-xl ${classes}`}>{icon}</span><div><p className="font-bricolage text-xl font-black leading-none">{value}</p><p className="mt-1 text-[10px] font-semibold text-muted">{label}</p></div></div>;
}

function StatusBadge({ status }: { status: ShopReportStatus }) {
  const label = status === "PENDING" ? "À examiner" : status === "CONFIRMED" ? "Confirmé" : "Classé sans suite";
  const classes = status === "PENDING" ? "bg-[#FFF4CC] text-[#785800]" : status === "CONFIRMED" ? "bg-[#E2F4EE] text-[#086B58]" : "bg-ink/5 text-muted";
  return <span className={`rounded-full px-2.5 py-1 text-[9px] font-black uppercase tracking-wide ${classes}`}>{label}</span>;
}

function formatDate(value: Date | string | number) {
  return new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Dakar" }).format(new Date(value));
}
