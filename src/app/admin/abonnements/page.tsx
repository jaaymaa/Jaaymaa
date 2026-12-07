import Link from "next/link";
import { AlertTriangle, BadgeCheck, CheckCircle2, Clock3, Download, Settings2, Zap } from "lucide-react";
import { getSessionToken } from "@/lib/auth";
import { getAdminSubscriptions } from "@/services/admin.service";
import { listAdminSubscriptionPayments } from "@/services/subscription.service";
import { formatFcfa } from "@/lib/money";
import { AdminError, AdminPageTitle, AdminPagination, adminPanelClass } from "../AdminUI";
import AdminFilterForm from "../AdminFilterForm";
import AdminShopRow from "../AdminShopRow";
import AdminSubscriptionPaymentActions from "./AdminSubscriptionPaymentActions";

export const metadata = { title: "Abonnements · Administration Jaaymaa" };
type SearchParams = Promise<{ q?: string; plan?: string; page?: string; payStatus?: string; payPage?: string }>;

export default async function AdminSubscriptionsPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const token = await getSessionToken();
  if (!token) return <AdminError message="Votre session a expiré. Reconnectez-vous." />;
  const query = params.q?.trim() || "";
  const requestedPlan = params.plan || "all";
  const plan = ["all", "pro", "pro_plus", "expired", "free"].includes(requestedPlan) ? requestedPlan : "all";
  const page = Math.max(1, Number.parseInt(params.page || "1", 10) || 1);
  const requestedPayStatus = params.payStatus || "all";
  const payStatus = ["all", "pending", "paid", "failed", "expired"].includes(requestedPayStatus) ? requestedPayStatus : "all";
  const payPage = Math.max(1, Number.parseInt(params.payPage || "1", 10) || 1);

  try {
    const [overview, paymentsData] = await Promise.all([
      getAdminSubscriptions({ q: query, plan, page }),
      listAdminSubscriptionPayments({
        q: query,
        status: payStatus === "all" ? undefined : payStatus,
        page: payPage,
        pageSize: 10,
      }),
    ]);

    const makeHref = (nextPage: number) => {
      const search = new URLSearchParams();
      if (query) search.set("q", query);
      if (plan) search.set("plan", plan);
      if (payStatus !== "all") search.set("payStatus", payStatus);
      search.set("page", String(nextPage));
      return `/admin/abonnements?${search}`;
    };
    const makePlanHref = (nextPlan: string) => {
      const search = new URLSearchParams();
      if (query) search.set("q", query);
      search.set("plan", nextPlan);
      if (payStatus !== "all") search.set("payStatus", payStatus);
      return `/admin/abonnements?${search}`;
    };
    const makePayStatusHref = (nextStatus: string, nextPayPage = 1) => {
      const search = new URLSearchParams();
      if (query) search.set("q", query);
      if (plan !== "all") search.set("plan", plan);
      if (page > 1) search.set("page", String(page));
      if (nextStatus !== "all") search.set("payStatus", nextStatus);
      if (nextPayPage > 1) search.set("payPage", String(nextPayPage));
      return `/admin/abonnements?${search}#paiements`;
    };

    return (
      <>
        <AdminPageTitle eyebrow="Offre commerciale" title="Abonnements Pro et Pro+" description="Consultez les formules actives et expirées, validez les paiements Wave/Orange Money ou modifiez les tarifs depuis les réglages." action={<Link href="/admin/reglages" className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border-2 border-ink bg-papier px-3 py-2 text-xs font-black text-ink shadow-[2px_2px_0_#0F1E3D] transition-transform hover:-translate-y-0.5"><Settings2 size={14} />Modifier les tarifs</Link>} />

        <section className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
          <SubscriptionStat label="Pro actifs" value={overview.metrics.proShops} icon={<CheckCircle2 size={16} className="text-baobab" />} />
          <SubscriptionStat label="Pro+ actifs" value={overview.metrics.proPlusShops} icon={<BadgeCheck size={16} className="text-[#9A6500]" />} />
          <SubscriptionStat label="Pro expirés" value={overview.metrics.expiredProShops} icon={<AlertTriangle size={16} className="text-[#8A5A00]" />} />
          <SubscriptionStat label="Pro+ expirés" value={overview.metrics.expiredProPlusShops} icon={<AlertTriangle size={16} className="text-[#8A5A00]" />} />
          <SubscriptionStat label="Paiements en attente" value={overview.metrics.pendingPayments} icon={<Clock3 size={16} className="text-hibiscus" />} />
          <SubscriptionStat label="Gratuit / expiré" value={Math.max(0, overview.metrics.totalShops - overview.metrics.proShops - overview.metrics.proPlusShops)} icon={<Zap size={16} className="text-muted" />} />
        </section>

        <section className={`${adminPanelClass()} overflow-hidden`}>
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ink/10 p-4 sm:p-5">
            <div className="flex flex-wrap gap-2">
              <PlanTab href={makePlanHref("all")} active={plan === "all"}>Tous</PlanTab>
              <PlanTab href={makePlanHref("pro")} active={plan === "pro"}>Pro actifs</PlanTab>
              <PlanTab href={makePlanHref("pro_plus")} active={plan === "pro_plus"}>Pro+ actifs</PlanTab>
              <PlanTab href={makePlanHref("expired")} active={plan === "expired"}>Expirés</PlanTab>
              <PlanTab href={makePlanHref("free")} active={plan === "free"}>Gratuits</PlanTab>
            </div>
            <AdminFilterForm action="/admin/abonnements" className="flex w-full gap-2 sm:w-auto">
              <input type="hidden" name="plan" value={plan} />
              <input name="q" defaultValue={query} placeholder="Boutique ou vendeur…" className="min-w-0 flex-1 rounded-lg border border-ink/10 bg-[#FFFBF2] px-3 py-2.5 text-sm text-ink outline-none placeholder:text-muted/60 focus:border-sun sm:w-64" />
              <button className="rounded-lg border-2 border-ink bg-sun px-4 text-xs font-black text-ink">Rechercher</button>
            </AdminFilterForm>
          </div>
          <div className="overflow-x-auto"><table className="w-full min-w-[1050px] border-collapse text-left md:block md:min-w-0 2xl:table 2xl:min-w-[1050px]"><thead className="md:hidden 2xl:table-header-group"><tr className="bg-[#F0EDE8] text-[10px] font-black uppercase tracking-[0.13em] text-muted"><th className="px-4 py-3.5 sm:px-5">Boutique</th><th className="px-4 py-3.5">Vendeur</th><th className="px-4 py-3.5">Activité</th><th className="px-4 py-3.5">Abonnement</th><th className="px-4 py-3.5 text-right">Changer la formule</th></tr></thead><tbody className="md:grid md:grid-cols-2 md:gap-3 md:p-3 2xl:table-row-group 2xl:gap-0 2xl:p-0">
            {overview.shops.items.length === 0 ? <tr className="md:col-span-2 md:block 2xl:table-row"><td colSpan={5} className="px-5 py-12 text-center text-sm text-muted md:block 2xl:table-cell">Aucune boutique dans cette catégorie.</td></tr> : overview.shops.items.map((shop) => {
              const isPaidPlan = shop.plan === "pro" || shop.plan === "pro_plus";
              const isExpiredPlan = isPaidPlan && Boolean(shop.planExpiresAt) && new Date(shop.planExpiresAt!).getTime() < Date.now();
              const normalizedPlan = shop.plan === "pro" || shop.plan === "pro_plus" ? shop.plan : "free";
              return <AdminShopRow key={shop.id} shop={{ id: shop.id, name: shop.name, slug: shop.slug, plan: normalizedPlan, planExpiresAt: shop.planExpiresAt ? Math.floor(new Date(shop.planExpiresAt).getTime() / 1000) : null, isPublished: shop.status === "ACTIVE", isSuspended: shop.status === "SUSPENDED", isDraft: shop.status === "DRAFT", isExpiredPlan, createdAt: Math.floor(new Date(shop.createdAt).getTime() / 1000), sellerName: shop.owner?.name || "Vendeur", sellerPhone: shop.owner?.phone || shop.whatsapp || "—", productCount: shop._count.products, orderCount: shop._count.orders }} />;
            })}
          </tbody></table></div>
          <AdminPagination page={overview.shops.page} totalPages={overview.shops.totalPages} total={overview.shops.total} pageSize={overview.shops.pageSize} noun="boutiques" hrefForPage={makeHref} />
        </section>

        {/* Paiements d'abonnements Wave / Orange Money */}
        <section id="paiements" className={`${adminPanelClass()} mt-6 overflow-hidden`}>
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ink/10 p-4 sm:p-5">
            <div>
              <p className="text-[10px] font-black uppercase tracking-[0.14em] text-[#9A6500]">Transactions U-NITech Pay</p>
              <h2 className="mt-1 font-bricolage text-lg font-black">Paiements d’abonnements</h2>
            </div>
            <div className="flex flex-wrap gap-2">
              <PlanTab href={makePayStatusHref("all")} active={payStatus === "all"}>Tous</PlanTab>
              <PlanTab href={makePayStatusHref("pending")} active={payStatus === "pending"}>En attente ({overview.metrics.pendingPayments})</PlanTab>
              <PlanTab href={makePayStatusHref("paid")} active={payStatus === "paid"}>Confirmés</PlanTab>
              <PlanTab href={makePayStatusHref("failed")} active={payStatus === "failed"}>Échoués</PlanTab>
              <Link
                href="/api/admin/export?type=payments"
                prefetch={false}
                className="inline-flex items-center gap-1.5 rounded-full border-2 border-ink bg-white px-3 py-2 text-xs font-black text-ink shadow-[2px_2px_0_#0F1E3D] hover:-translate-y-0.5 transition-transform"
              >
                <Download size={13} /> CSV
              </Link>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] border-collapse text-left text-sm">
              <thead>
                <tr className="bg-[#F0EDE8] text-[10px] font-black uppercase tracking-[0.13em] text-muted">
                  <th className="px-4 py-3.5 sm:px-5">Référence & Date</th>
                  <th className="px-4 py-3.5">Boutique / Vendeur</th>
                  <th className="px-4 py-3.5">Formule & Montant</th>
                  <th className="px-4 py-3.5">Statut</th>
                  <th className="px-4 py-3.5 text-right">Validation manuelle</th>
                </tr>
              </thead>
              <tbody>
                {paymentsData.items.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-5 py-10 text-center text-sm text-muted">
                      Aucun paiement d’abonnement enregistré dans cette catégorie.
                    </td>
                  </tr>
                ) : (
                  paymentsData.items.map((payment) => (
                    <tr key={payment.id} className="border-t border-ink/10 hover:bg-ink/[0.02]">
                      <td className="px-4 py-3.5 sm:px-5">
                        <p className="font-mono text-xs font-black text-[#9A6500]">{payment.reference || payment.id.slice(0, 10)}</p>
                        <p className="mt-0.5 text-[11px] text-muted">
                          {new Intl.DateTimeFormat("fr-FR", { dateStyle: "short", timeStyle: "short", timeZone: "Africa/Dakar" }).format(new Date(payment.createdAt))}
                        </p>
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="font-bold text-ink">{payment.shop.name}</p>
                        <p className="text-xs text-muted">{payment.seller?.name || "Vendeur"} · {payment.seller?.phone || "—"}</p>
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="font-bricolage font-black text-ink">
                          {payment.plan === "pro_plus" ? "Pro+" : "Pro"} · {formatFcfa(payment.amount)}
                        </p>
                        <p className="text-[11px] text-muted">
                          {payment.durationMonths} mois{payment.discountPercent > 0 ? ` · -${payment.discountPercent} %` : ""} · {payment.method === "orange_money" ? "Orange Money" : "Wave"}
                        </p>
                      </td>
                      <td className="px-4 py-3.5">
                        <PaymentStatusBadge status={payment.status} />
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <AdminSubscriptionPaymentActions
                          paymentId={payment.id}
                          shopName={payment.shop.name}
                          plan={payment.plan}
                          durationMonths={payment.durationMonths}
                          amountLabel={formatFcfa(payment.amount)}
                          status={payment.status}
                        />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <AdminPagination
            page={paymentsData.page}
            totalPages={paymentsData.totalPages}
            total={paymentsData.total}
            pageSize={paymentsData.pageSize}
            noun="paiements"
            hrefForPage={(nextPayPage) => makePayStatusHref(payStatus, nextPayPage)}
          />
        </section>

        <p className="mt-4 text-xs leading-5 text-muted/65">Les changements manuels dans le tableau ci-dessus appliquent la durée choisie (7j à 1 an). En bas, vous pouvez confirmer ou rejeter un paiement U-NITech Pay en attente.</p>
      </>
    );
  } catch (error) {
    return <AdminError message={error instanceof Error ? error.message : "Impossible de charger les abonnements."} />;
  }
}

function SubscriptionStat({ label, value, icon }: { label: string; value: number; icon: React.ReactNode }) {
  return <div className={`${adminPanelClass()} flex items-center gap-3 p-3 sm:p-4`}><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-ink/5">{icon}</span><div><p className="font-bricolage text-xl font-black leading-none">{value}</p><p className="mt-1 text-[10px] font-semibold text-muted">{label}</p></div></div>;
}

function PlanTab({ href, active, children }: { href: string; active: boolean; children: React.ReactNode }) {
  return <Link href={href} className={`rounded-full border px-3 py-2 text-xs font-black ${active ? "border-sun bg-sun text-ink" : "border-ink/15 text-muted hover:bg-ink/5"}`}>{children}</Link>;
}

function PaymentStatusBadge({ status }: { status: "pending" | "paid" | "failed" | "expired" }) {
  if (status === "paid") {
    return <span className="rounded-full border border-baobab/25 bg-baobab/10 px-2.5 py-1 text-[10px] font-black text-baobab">Payé</span>;
  }
  if (status === "pending") {
    return <span className="rounded-full border border-amber-500/30 bg-amber-100 px-2.5 py-1 text-[10px] font-black text-amber-900">En attente</span>;
  }
  return <span className="rounded-full border border-hibiscus/25 bg-hibiscus/10 px-2.5 py-1 text-[10px] font-black text-[#8C1C41]">{status === "expired" ? "Expiré" : "Échoué"}</span>;
}
