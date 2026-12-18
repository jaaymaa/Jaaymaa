import { getCurrentSellerContext } from "@/lib/auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import type { ReactNode } from "react";
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  Box,
  CheckCircle2,
  Circle,
  ChevronRight,
  Clock3,
  CreditCard,
  ExternalLink,
  PackagePlus,
  Sparkles,
  Store,
  Truck,
  Wallet,
} from "lucide-react";
import { formatFcfa } from "@/lib/money";
import { getRequestOrigin } from "@/lib/site-url";
import { getImageUrl } from "@/lib/images";
import { listOrdersByShop } from "@/services/order.service";
import { listProductsByShop } from "@/services/product.service";
import { getEffectivePlan, getProDaysRemaining, getProductLimit, getProUrgency } from "@/lib/plans";
import { areShopSubdomainsEnabled, getShopPublicUrl } from "@/lib/shop-domain-server";
import { getShopSubdomain } from "@/lib/shop-domain";
import type { Order } from "@/types/schema";
import ShareShopButton from "./ShareShopButton";
import ShopQrCode from "./ShopQrCode";
import SalesActivityChart from "./_components/SalesActivityChart";

export const metadata = {
  title: "Accueil - Espace Vendeur Jaaymaa",
};

const CARD_CLASS =
  "rounded-[22px] border-[2.5px] border-ink bg-[#FFFBF2] text-ink shadow-[4px_4px_0_#0F1E3D] md:rounded-2xl md:border md:border-[#E2E8F0] md:bg-white md:shadow-sm";

function ShopDomainNotice({
  slug,
  isProPlus,
  enabled,
}: {
  slug: string;
  isProPlus: boolean;
  enabled: boolean;
}) {
  if (!enabled) return null;

  return (
    <aside className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#0F1E3D]/10 bg-[#FFF9E6] px-4 py-3 text-[#0F1E3D]">
      <div className="min-w-0">
        <p className="text-[11px] font-black uppercase tracking-[0.1em] text-[#8A5A00]">Adresse de boutique Pro+</p>
        <p className="mt-1 break-all text-sm font-black">{getShopSubdomain(slug)}</p>
        <p className="mt-1 text-xs leading-5 text-[#5B647A]">
          {isProPlus
            ? "Votre sous-domaine personnalisé est actif."
            : "Cette adresse est réservée aux boutiques avec un abonnement Pro+ actif."}
        </p>
      </div>
      {!isProPlus && <Link href="/espace/abonnement" className="shrink-0 text-xs font-black text-[#0E7C66] underline underline-offset-2">Voir Pro+</Link>}
    </aside>
  );
}

function StatCard({
  label,
  value,
  hint,
  icon,
  accent,
}: {
  label: string;
  value: string;
  hint: string;
  icon: ReactNode;
  accent: string;
}) {
  return (
    <article className={`${CARD_CLASS} flex flex-col justify-between p-4 sm:p-5 md:p-6`}>
      {/* Top row: label + icon */}
      <div className="flex items-start justify-between gap-2">
        <p className="text-[10px] font-black normal-case tracking-[0.02em] text-[#3F4B69] leading-tight md:text-[11px] md:font-bold md:uppercase md:tracking-[0.12em] md:text-[#64748B]">
          {label}
        </p>
        <span
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border-2 border-ink md:h-10 md:w-10 md:border-0"
          style={{ backgroundColor: accent }}
        >
          {icon}
        </span>
      </div>
      {/* Middle: big value */}
      <p className="mt-3 break-words font-bricolage text-2xl font-black leading-none tracking-tight sm:text-3xl">
        {value}
      </p>
      {/* Bottom: hint */}
      <p className="mt-3 border-t border-ink/10 pt-2.5 text-[11px] font-semibold text-[#3F4B69] md:border-[#F1F5F9] md:text-[#64748B]">
        {hint}
      </p>
    </article>
  );
}

function toDate(value: string | number | Date) {
  return value instanceof Date ? value : new Date(value);
}

export default async function DashboardPage() {
  const [sellerContext, siteOrigin] = await Promise.all([
    getCurrentSellerContext(),
    getRequestOrigin(),
  ]);
  if (!sellerContext) redirect("/connexion");
  const { shop } = sellerContext;

  if (!shop) {
    return (
      <div className="mx-auto flex min-h-[calc(100vh-7rem)] max-w-5xl items-center px-5 py-10 md:px-8 lg:px-10 xl:max-w-[1400px]">
        <section className={`${CARD_CLASS} w-full overflow-hidden`}>
          <div className="grid gap-8 bg-[#FFC83D] p-6 sm:p-10 lg:grid-cols-[1.2fr_0.8fr] lg:items-center">
            <div>
              <span className="inline-flex items-center gap-2 rounded-full border-2 border-ink bg-[#FFFBF2] px-3 py-1 text-xs font-black uppercase tracking-[0.1em]">
                <Store size={14} /> Espace vendeur
              </span>
              <h1 className="mt-5 font-bricolage text-4xl font-black leading-[0.98] tracking-tight sm:text-5xl">
                Bienvenue sur Jaaymaa.
              </h1>
              <p className="mt-4 max-w-xl text-sm font-medium leading-6 text-[#273756] sm:text-base">
                Crée ta boutique pour publier tes produits, recevoir tes commandes et partager ton lien avec tes clients.
              </p>
              <Link
                href="/espace/boutique"
                className="mt-7 inline-flex items-center gap-2 rounded-full border-[2.5px] border-ink bg-[#0F1E3D] px-6 py-3.5 text-sm font-black text-white shadow-[4px_4px_0_#0F1E3D] transition-transform hover:-translate-y-0.5"
              >
                Créer ma boutique <ArrowUpRight size={17} />
              </Link>
            </div>
            <div className="hidden justify-center lg:flex">
              <div className="flex h-48 w-48 rotate-3 items-center justify-center rounded-[38px] border-[3px] border-ink bg-[#FFFBF2] shadow-[8px_8px_0_#0F1E3D]">
                <Store size={76} strokeWidth={1.6} />
              </div>
            </div>
          </div>
        </section>
      </div>
    );
  }

  const [ordersList, products] = await Promise.all([
    listOrdersByShop(shop.id, sellerContext.sellerId),
    listProductsByShop(shop.id),
  ]);

  // Dakar is UTC+0, so UTC midnight gives the correct Senegal business day.
  const now = new Date();
  const startOfToday = new Date(now);
  startOfToday.setUTCHours(0, 0, 0, 0);
  const startOfTomorrow = new Date(startOfToday);
  startOfTomorrow.setUTCDate(startOfTomorrow.getUTCDate() + 1);

  const paidOrders = ordersList.filter(
    (order) => String(order.paymentStatus).toLowerCase() === "paid"
  );
  const todayRevenue = paidOrders
    .filter((order) => {
      const createdAt = toDate(order.createdAt).getTime();
      return createdAt >= startOfToday.getTime() && createdAt < startOfTomorrow.getTime();
    })
    .reduce((sum, order) => sum + (order.total || 0), 0);

  const startOfYesterday = new Date(startOfToday);
  startOfYesterday.setUTCDate(startOfYesterday.getUTCDate() - 1);
  const yesterdayRevenue = paidOrders
    .filter((order) => {
      const createdAt = toDate(order.createdAt).getTime();
      return createdAt >= startOfYesterday.getTime() && createdAt < startOfToday.getTime();
    })
    .reduce((sum, order) => sum + (order.total || 0), 0);
  const revenueChangePercent = yesterdayRevenue > 0
    ? Math.round(((todayRevenue - yesterdayRevenue) / yesterdayRevenue) * 100)
    : null;

  const todayOrders = ordersList.filter((order) => {
    const createdAt = toDate(order.createdAt).getTime();
    return createdAt >= startOfToday.getTime() && createdAt < startOfTomorrow.getTime();
  }).length;

  const actionableStatuses = new Set(["new", "confirmed", "preparing"]);
  const pendingOrders = ordersList
    .filter((order) => actionableStatuses.has(String(order.status).toLowerCase()))
    .sort((a, b) => toDate(b.createdAt).getTime() - toDate(a.createdAt).getTime());
  const activeProductsList = products.filter((product) => product.isActive);
  const activeProducts = activeProductsList.length;
  const lowStockProducts = activeProductsList.filter((product) => (product.stock ?? 0) <= 2);
  const outOfStockCount = lowStockProducts.filter((product) => (product.stock ?? 0) === 0).length;

  const setupSteps = [
    {
      id: "profile",
      title: "Présente ta boutique",
      description: "Ajoute une catégorie, un logo et ton WhatsApp.",
      complete: Boolean(shop.category && (shop.logoUrl || shop.logoKey) && shop.whatsapp),
      href: "/espace/boutique#profile-settings",
      icon: <Store size={18} />,
    },
    {
      id: "product",
      title: "Mets un produit en ligne",
      description: "Ajoute au moins un article avec un prix clair.",
      complete: activeProducts > 0,
      href: "/espace/produits/nouveau",
      icon: <PackagePlus size={18} />,
    },
    {
      id: "payment-delivery",
      title: "Règle paiement et livraison",
      description: "Choisis un paiement et précise comment tu livres.",
      complete: Boolean(
        (shop.acceptsCash || shop.wavePaymentLink || shop.waveNumber || shop.orangeMoneyNumber) &&
          shop.deliveryNote?.trim()
      ),
      href: "/espace/boutique#payment-settings",
      icon: <CreditCard size={18} />,
    },
    {
      id: "publish",
      title: shop.isSuspended ? "Boutique suspendue" : "Publie ta boutique",
      description: shop.isSuspended
        ? "Suspendue par l'administration Jaaymaa."
        : "Ton lien devient accessible à tes clients.",
      complete: Boolean(shop.isPublished && !shop.isSuspended),
      href: "/espace/boutique",
      icon: <Truck size={18} />,
    },
  ];
  const completedSetupSteps = setupSteps.filter((step) => step.complete).length;
  const setupProgress = Math.round((completedSetupSteps / setupSteps.length) * 100);

  const ordersData = ordersList.map((o) => ({
    id: o.id,
    createdAt: toDate(o.createdAt).toISOString(),
    total: o.total || 0,
    paymentStatus: o.paymentStatus || "pending",
  }));

  const last30DaysStart = new Date(startOfToday);
  last30DaysStart.setUTCDate(last30DaysStart.getUTCDate() - 29);
  const last30DaysOrders = ordersList.filter(
    (order) => toDate(order.createdAt).getTime() >= last30DaysStart.getTime()
  );
  const deliveredLast30Days = last30DaysOrders.filter(
    (order) => String(order.status).toLowerCase() === "delivered"
  ).length;
  const cancelledLast30Days = last30DaysOrders.filter(
    (order) => String(order.status).toLowerCase() === "cancelled"
  ).length;

  const recentOrders = pendingOrders.slice(0, 4);
  const fullUrl = getShopPublicUrl(shop, siteOrigin);
  const publicShopUrl = new URL(fullUrl);
  const shopUrl = `${publicShopUrl.host}${publicShopUrl.pathname}`;
  const shopSubdomainsEnabled = areShopSubdomainsEnabled();
  const formattedDate = new Intl.DateTimeFormat("fr-FR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "Africa/Dakar",
  }).format(now);

  const effectivePlan = getEffectivePlan(shop.plan, shop.planExpiresAt);
  const productLimit = getProductLimit(effectivePlan);
  const isPaid = effectivePlan === "pro" || effectivePlan === "pro_plus";
  const planLabel = effectivePlan === "pro_plus" ? "Plan Pro+" : effectivePlan === "pro" ? "Plan Pro" : "Plan Gratuit";
  const subscriptionLabel = shop.plan === "pro_plus" ? "Pro+" : "Pro";
  const subscriptionPhotoLimit = shop.plan === "pro_plus" ? 5 : 3;
  const proDaysRemaining = getProDaysRemaining(shop.plan, shop.planExpiresAt);
  const proUrgency = getProUrgency(shop.plan, shop.planExpiresAt);
  const showRenewalBanner = proUrgency === "warning" || proUrgency === "critical" || proUrgency === "expired";

  const expiryFormatted = shop.planExpiresAt
    ? new Intl.DateTimeFormat("fr-FR", {
        day: "numeric",
        month: "long",
        year: "numeric",
        timeZone: "Africa/Dakar",
      }).format(
        typeof shop.planExpiresAt === "number"
          ? new Date(shop.planExpiresAt > 1e12 ? shop.planExpiresAt : shop.planExpiresAt * 1000)
          : new Date(shop.planExpiresAt)
      )
    : null;

  const deletionDate = shop.deletedAt ? toDate(shop.deletedAt) : null;
  const deletionDeadline = deletionDate ? new Date(deletionDate.getTime() + 30 * 24 * 60 * 60 * 1000) : null;
  const deletionDaysLeft = deletionDeadline
    ? Math.max(0, Math.ceil((deletionDeadline.getTime() - Date.now()) / (24 * 60 * 60 * 1000)))
    : null;
  const deletionDeadlineFormatted = deletionDeadline
    ? new Intl.DateTimeFormat("fr-FR", {
        day: "numeric",
        month: "long",
        year: "numeric",
        timeZone: "Africa/Dakar",
      }).format(deletionDeadline)
    : null;

  return (
    <>
      {/* Vue ordinateur : mêmes indicateurs, priorités et actions que sur mobile. */}
      <div className="hidden md:block mx-auto w-full max-w-[1600px] space-y-6 px-5 py-6 text-[#0F1E3D] lg:px-8">
        <ShopDomainNotice slug={shop.slug} isProPlus={effectivePlan === "pro_plus"} enabled={shopSubdomainsEnabled} />
        {deletionDaysLeft !== null && deletionDeadlineFormatted && (
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border-2 border-[#C8265A] bg-[#FFF1F2] p-4 shadow-sm">
            <div className="flex items-start gap-3">
              <AlertTriangle size={20} className="mt-0.5 shrink-0 text-[#C8265A]" />
              <div>
                <h2 className="font-bricolage text-sm font-black text-[#C8265A]">
                  Suppression programmée — {deletionDaysLeft} jour{deletionDaysLeft > 1 ? "s" : ""} restant{deletionDaysLeft > 1 ? "s" : ""}
                </h2>
                <p className="mt-0.5 text-xs text-[#334155]">
                  Votre boutique est hors ligne. Elle sera supprimée définitivement avec tous ses produits et photos le <strong>{deletionDeadlineFormatted}</strong>.
                </p>
              </div>
            </div>
            <Link
              href="/espace/boutique"
              className="shrink-0 rounded-xl bg-[#0E7C66] px-4 py-2.5 text-xs font-black text-white shadow-sm hover:brightness-110"
            >
              Réactiver ma boutique
            </Link>
          </div>
        )}
        {shop.isSuspended && (
          <div className="flex items-start gap-3 rounded-2xl border border-[#C8265A]/25 bg-[#FFF2F4] p-4 text-[#0F1E3D]">
            <span className="mt-0.5 shrink-0 text-xl" aria-hidden="true">⛔</span>
            <div><h2 className="font-bricolage text-sm font-black text-[#8C1C41]">Boutique suspendue par l’administration</h2><p className="mt-1 text-sm leading-5 text-[#475569]">Votre catalogue public et la réception de commandes sont désactivés. Contactez le support Jaaymaa pour plus d’informations.</p></div>
          </div>
        )}
        {showRenewalBanner && (
          <div role="alert" className={`flex flex-wrap items-center justify-between gap-4 rounded-2xl border p-4 ${proUrgency === "expired" || proUrgency === "critical" ? "border-[#C8265A]/25 bg-[#FFF2F4]" : "border-[#EAB308]/35 bg-[#FFF9E6]"}`}>
            <div className="flex min-w-0 items-start gap-3">
              <span className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${proUrgency === "expired" || proUrgency === "critical" ? "bg-[#C8265A]/10 text-[#C8265A]" : "bg-[#FFC83D]/30 text-[#8A5A00]"}`}>{proUrgency === "expired" || proUrgency === "critical" ? <AlertTriangle size={20} /> : <Clock3 size={20} />}</span>
              <span className="min-w-0">
                <span className="block font-bricolage text-sm font-black">{proUrgency === "expired" ? `Votre abonnement ${subscriptionLabel} a expiré` : proUrgency === "critical" ? `Votre abonnement expire dans ${proDaysRemaining} jour${(proDaysRemaining ?? 0) > 1 ? "s" : ""}` : `Pensez à renouveler votre abonnement ${subscriptionLabel}`}</span>
                <span className="mt-1 block text-xs text-[#64748B]">{expiryFormatted && `Échéance : ${expiryFormatted}. `}{proUrgency === "expired" ? "Renouvelez pour retrouver vos avantages." : "Prolongez votre abonnement pour conserver vos avantages."}</span>
              </span>
            </div>
            <Link href="/espace/abonnement" className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-[#0F1E3D] px-4 py-2.5 text-xs font-black text-white transition-colors hover:bg-[#192F5C]">{proUrgency === "expired" ? "Réactiver l’abonnement" : "Renouveler"}<ArrowRight size={14} /></Link>
          </div>
        )}

        <header className="flex flex-col justify-between gap-4 border-b border-[#0F1E3D]/10 pb-5 lg:flex-row lg:items-end">
          <div className="min-w-0">
            <p className="text-xs font-black uppercase tracking-[0.14em] text-[#C8265A]">Espace vendeur</p>
            <h1 className="mt-1 font-bricolage text-3xl font-black tracking-tight sm:text-4xl">Bonjour, {shop.name.split(" ")[0]}</h1>
            <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-[#64748B]">
              <span className="capitalize">{formattedDate}</span><span aria-hidden="true">·</span>
              <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-bold ${shop.isPublished ? "bg-[#D9F1E9] text-[#075F4D]" : "bg-[#F1F5F9] text-[#475569]"}`}><span className={`h-1.5 w-1.5 rounded-full ${shop.isPublished ? "bg-[#0E7C66]" : "bg-[#94A3B8]"}`} />{shop.isPublished ? "Boutique en ligne" : "Boutique non publiée"}</span>
              <span className="rounded-full bg-[#0F1E3D]/[0.06] px-2.5 py-1 font-bold text-[#475569]">{planLabel}</span>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <a href={`${fullUrl}?from=seller`} target="_blank" rel="noreferrer" className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-[#CBD5E1] bg-white px-4 py-2 text-xs font-bold text-[#0F1E3D] transition-colors hover:bg-[#F8FAFC]">Voir ma boutique <ExternalLink size={14} /></a>
            <Link href="/espace/produits/nouveau" className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-[#FFC83D] px-4 py-2 text-xs font-black text-[#0F1E3D] transition-colors hover:bg-[#FFD766]"><PackagePlus size={15} /> Ajouter un produit</Link>
          </div>
        </header>

        {completedSetupSteps < setupSteps.length && (
          <section className={`${CARD_CLASS} overflow-hidden`} aria-labelledby="desktop-setup-title">
            <div className="grid gap-5 p-5 xl:grid-cols-[minmax(250px,0.8fr)_minmax(0,1.2fr)] xl:items-center">
              <div>
                <p className="text-[11px] font-black uppercase tracking-[0.12em] text-[#C8265A]">Démarrage guidé</p><h2 id="desktop-setup-title" className="mt-1 font-bricolage text-xl font-black">Prépare ta boutique à recevoir ses commandes</h2><p className="mt-1.5 max-w-md text-sm leading-5 text-[#64748B]">Quelques réglages aident tes clients à te trouver, choisir et commander en confiance.</p>
                <div className="mt-4 flex items-center gap-3"><div className="h-2 flex-1 overflow-hidden rounded-full bg-[#0F1E3D]/10" role="progressbar" aria-label="Progression de la configuration" aria-valuemin={0} aria-valuemax={setupSteps.length} aria-valuenow={completedSetupSteps}><div className="h-full rounded-full bg-[#0E7C66] transition-[width]" style={{ width: `${setupProgress}%` }} /></div><span className="shrink-0 text-xs font-black text-[#475569]">{completedSetupSteps}/{setupSteps.length}</span></div>
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                {setupSteps.map((step) => <Link key={step.id} href={step.href} className={`flex min-h-[72px] items-start gap-3 rounded-xl border p-3 transition-colors ${step.complete ? "border-[#0E7C66]/20 bg-[#E8F5EF]" : "border-[#E2E8F0] bg-[#F8FAFC] hover:border-[#FFC83D]"}`}><span className={`mt-0.5 shrink-0 ${step.complete ? "text-[#0E7C66]" : "text-[#64748B]"}`}>{step.complete ? <CheckCircle2 size={18} /> : step.icon}</span><span className="min-w-0 flex-1"><span className="block text-sm font-bold">{step.title}</span><span className="mt-0.5 block text-xs leading-4 text-[#64748B]">{step.description}</span></span>{!step.complete && <ChevronRight size={15} className="mt-1 shrink-0 text-[#94A3B8]" />}</Link>)}
              </div>
            </div>
          </section>
        )}

        {lowStockProducts.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#EAB308]/35 bg-[#FFF9E6] px-4 py-3 text-xs text-[#0F1E3D]">
            <div className="flex items-center gap-2.5 font-semibold">
              <AlertTriangle size={16} className="shrink-0 text-[#8A5A00]" />
              <span>
                {lowStockProducts.length} produit{lowStockProducts.length > 1 ? "s" : ""} en stock faible
                {outOfStockCount > 0 ? ` (dont ${outOfStockCount} en rupture)` : ""} :{" "}
                <span className="font-black">
                  {lowStockProducts.slice(0, 3).map((p) => p.name).join(", ")}
                  {lowStockProducts.length > 3 ? "…" : ""}
                </span>
              </span>
            </div>
            <Link href="/espace/produits" className="shrink-0 font-black text-[#0E7C66] hover:underline">
              Mettre à jour le stock →
            </Link>
          </div>
        )}

        <section aria-label="Indicateurs de la boutique" className="grid grid-cols-2 gap-3 xl:grid-cols-4 xl:gap-4">
          <StatCard label="Ventes encaissées" value={formatFcfa(todayRevenue)} hint={revenueChangePercent === null ? "Aujourd’hui" : `${revenueChangePercent > 0 ? "+" : ""}${revenueChangePercent} % par rapport à hier`} accent="#FFC83D" icon={<Wallet size={19} />} />
          <StatCard label="Commandes" value={String(todayOrders)} hint="Reçues aujourd’hui" accent="#F6C3D2" icon={<Box size={19} />} />
          <StatCard label="À traiter" value={String(pendingOrders.length)} hint="Nouvelles et en préparation" accent="#CFEFE6" icon={<Clock3 size={19} />} />
          <StatCard label="Produits en ligne" value={String(activeProducts)} hint={`${products.length} produit${products.length > 1 ? "s" : ""} au catalogue`} accent="#DCE5FF" icon={<BadgeCheck size={19} />} />
        </section>

        <section className={`${CARD_CLASS} grid gap-4 p-5 lg:grid-cols-[minmax(220px,0.75fr)_minmax(0,1.25fr)] lg:items-center`} aria-labelledby="desktop-last-30-days-title">
          <div><p className="text-[11px] font-black uppercase tracking-[0.12em] text-[#C8265A]">Suivi de l’activité</p><h2 id="desktop-last-30-days-title" className="mt-1 font-bricolage text-lg font-black">30 derniers jours</h2><Link href="/espace/commandes" className="mt-2 inline-flex items-center gap-1 text-xs font-black text-[#0E7C66] hover:underline">Voir les commandes <ArrowUpRight size={13} /></Link></div>
          <div className="grid grid-cols-3 gap-2 sm:gap-3">{[{ label: "Commandes reçues", value: last30DaysOrders.length, tone: "bg-[#F1F5F9]" }, { label: "Livrées", value: deliveredLast30Days, tone: "bg-[#E8F5EF]" }, { label: "Annulées", value: cancelledLast30Days, tone: "bg-[#FFF2F4]" }].map((metric) => <div key={metric.label} className={`rounded-xl p-3 ${metric.tone}`}><p className="font-bricolage text-xl font-black leading-none sm:text-2xl">{metric.value}</p><p className="mt-1.5 text-[10px] font-bold leading-4 text-[#64748B] sm:text-xs">{metric.label}</p></div>)}</div>
        </section>

        <section className="grid items-stretch gap-5 xl:grid-cols-[minmax(0,1.35fr)_minmax(360px,0.85fr)]" aria-label="Ventes et commandes à traiter">
          <SalesActivityChart orders={ordersData} appearance="desktop" />
          <article className={`${CARD_CLASS} p-5 lg:p-6`}>
            <div className="flex items-start justify-between gap-3"><div><p className="text-[11px] font-black uppercase tracking-[0.12em] text-[#C8265A]">Priorité</p><h2 className="mt-1 font-bricolage text-xl font-black">Commandes à traiter</h2></div><span className="flex h-9 min-w-9 items-center justify-center rounded-full bg-[#FEF3D6] px-2 text-sm font-black text-[#8A5A00]">{pendingOrders.length}</span></div>
            {recentOrders.length === 0 ? <div className="mt-5 rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] px-4 py-8 text-center"><BadgeCheck className="mx-auto text-[#0E7C66]" size={26} /><p className="mt-2 text-sm font-bold">Tout est à jour.</p><p className="mt-1 text-xs text-[#64748B]">Les nouvelles commandes apparaîtront ici.</p></div> : (
              <div className="mt-3 divide-y divide-[#E2E8F0]">{recentOrders.map((order: Order) => { const status = String(order.status).toLowerCase(); const badge = status === "new" ? { label: "Nouvelle", tone: "bg-[#FCE7EF] text-[#8C1C41]" } : status === "preparing" ? { label: "En préparation", tone: "bg-[#E8EEFF] text-[#263B70]" } : { label: "Confirmée", tone: "bg-[#E8F5EF] text-[#075F4D]" }; return <Link key={order.id} href={`/espace/commandes/${order.id}`} className="group flex min-w-0 items-center gap-3 py-3 first:pt-1 last:pb-1"><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#FFC83D]/35 font-bricolage text-xs font-black text-[#0F1E3D]">{order.customerName.slice(0, 2).toUpperCase()}</span><span className="min-w-0 flex-1"><span className="flex min-w-0 items-center justify-between gap-2"><span className="truncate text-sm font-bold group-hover:text-[#0E7C66]">{order.customerName}</span><span className="shrink-0 text-xs font-black">{formatFcfa(order.total)}</span></span><span className="mt-1 flex min-w-0 items-center justify-between gap-2"><span className="truncate text-[11px] text-[#64748B]">{order.reference}</span><span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${badge.tone}`}>{badge.label}</span></span></span></Link>; })}</div>
            )}
            <Link href="/espace/commandes" className="mt-4 flex min-h-10 items-center justify-center gap-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-4 text-xs font-black text-[#0F1E3D] transition-colors hover:bg-[#F1F5F9]">Voir toutes les commandes <ArrowRight size={14} /></Link>
          </article>
        </section>

        <section className="grid items-stretch gap-5 xl:grid-cols-[minmax(0,1.2fr)_minmax(320px,0.8fr)]" aria-label="Boutique et actions rapides">
          <article className={`${CARD_CLASS} grid min-w-0 gap-5 p-5 lg:grid-cols-[148px_minmax(0,1fr)] lg:items-center lg:p-6 xl:grid-cols-[200px_minmax(0,1fr)]`}>
            <ShopQrCode shopName={shop.name} shopUrl={fullUrl} themeColor={shop.themeColor} shopLogoUrl={getImageUrl(shop.logoKey ?? shop.logoUrl)} appearance="desktop" />
            <div className="min-w-0"><p className="text-[11px] font-black uppercase tracking-[0.12em] text-[#C8265A]">À partager</p><h2 className="mt-1 font-bricolage text-xl font-black">Le lien de ta boutique</h2><div className="mt-3 flex min-w-0 items-center rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2.5" title={shopUrl}><span className="block min-w-0 flex-1 truncate text-sm font-semibold text-[#475569]">{shopUrl}</span></div><div className="mt-3 flex flex-wrap items-center gap-2"><ShareShopButton shopName={shop.name} shopUrl={fullUrl} variant="desktop" /><a href={`${fullUrl}?from=seller`} target="_blank" rel="noreferrer" className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-[#CBD5E1] bg-white px-3.5 text-xs font-bold text-[#0F1E3D] transition-colors hover:bg-[#F8FAFC]">Ouvrir <ExternalLink size={14} /></a></div></div>
          </article>
          <article className={`${CARD_CLASS} p-5 lg:p-6`}>
            <div className="flex items-start justify-between gap-3"><div><p className="text-[11px] font-black uppercase tracking-[0.12em] text-[#C8265A]">Raccourcis</p><h2 className="mt-1 font-bricolage text-xl font-black">Actions rapides</h2></div><Sparkles className="mt-1 text-[#9A6500]" size={18} /></div>
            <div className="mt-4 grid gap-2 sm:grid-cols-2 xl:grid-cols-1">{[{ href: "/espace/produits/nouveau", label: "Ajouter un produit", icon: <PackagePlus size={17} className="text-[#0E7C66]" /> }, { href: "/espace/boutique", label: "Modifier ma boutique", icon: <Store size={17} className="text-[#C8265A]" /> }, { href: "/espace/commandes", label: "Consulter les commandes", icon: <Box size={17} className="text-[#9A6500]" /> }, { href: "/espace/abonnement", label: "Gérer l’abonnement", icon: <Sparkles size={17} className="text-[#263B70]" /> }].map((action) => <Link key={action.href} href={action.href} className="flex min-h-11 min-w-0 items-center justify-between gap-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2.5 text-xs font-bold transition-colors hover:border-[#CBD5E1] hover:bg-[#F1F5F9]"><span className="flex min-w-0 items-center gap-2"><span className="shrink-0">{action.icon}</span><span>{action.label}</span></span><ChevronRight size={15} className="shrink-0 text-[#94A3B8]" /></Link>)}</div>
            <div className="mt-4 border-t border-[#E2E8F0] pt-4"><div className="flex items-center justify-between gap-3 text-xs"><span className="font-semibold text-[#475569]">{activeProducts} produit{activeProducts > 1 ? "s" : ""} sur {productLimit}</span><Link href="/espace/abonnement" className="shrink-0 font-black text-[#0E7C66] hover:underline">{isPaid ? "Mon plan" : "Passer Pro"}</Link></div><div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[#E2E8F0]"><div className="h-full rounded-full bg-[#FFC83D]" style={{ width: `${Math.min(100, (activeProducts / productLimit) * 100)}%` }} /></div><p className="mt-1 text-[10px] font-medium text-[#64748B]">Plan {planLabel.replace("Plan ", "")}</p></div>
          </article>
        </section>
      </div>
      {/* ═════════════════════════════════════════════════════════════════ */}
      {/* ─── MOBILE VIEW (100% Intact / Inchangé) ─── */}
      {/* ═════════════════════════════════════════════════════════════════ */}
      <div className="md:hidden mx-auto w-full max-w-6xl space-y-3 px-4 py-3 pb-0 sm:px-6 sm:py-5">
        <ShopDomainNotice slug={shop.slug} isProPlus={effectivePlan === "pro_plus"} enabled={shopSubdomainsEnabled} />
        {deletionDaysLeft !== null && deletionDeadlineFormatted && (
          <div className="rounded-[22px] border-[2.5px] border-[#C8265A] bg-[#FFF1F2] p-4 text-[#0F1E3D] shadow-[4px_4px_0_#0F1E3D]">
            <div className="flex items-start gap-2.5">
              <AlertTriangle size={18} className="mt-0.5 shrink-0 text-[#C8265A]" />
              <div className="min-w-0 flex-1">
                <p className="font-bricolage text-sm font-black text-[#C8265A]">
                  Suppression dans {deletionDaysLeft} jour{deletionDaysLeft > 1 ? "s" : ""}
                </p>
                <p className="mt-1 text-xs leading-5 text-[#334155]">
                  Boutique hors ligne. Suppression définitive le <strong>{deletionDeadlineFormatted}</strong>.
                </p>
                <Link
                  href="/espace/boutique"
                  className="mt-3 inline-flex rounded-full border-2 border-ink bg-[#0E7C66] px-4 py-2 text-xs font-black text-white shadow-[2px_2px_0_#0F1E3D]"
                >
                  Réactiver ma boutique
                </Link>
              </div>
            </div>
          </div>
        )}
      {shop.isSuspended && (
        <div className="rounded-[22px] border-[2.5px] border-[#C8265A] bg-[#C8265A]/20 p-5 text-white shadow-[4px_4px_0_#0F1E3D] flex items-start gap-4 md:rounded-2xl md:border md:bg-[#FFF1F2] md:text-[#0F1E3D] md:shadow-sm">
          <span className="text-3xl shrink-0" aria-hidden="true">⛔</span>
          <div>
            <h2 className="font-bricolage text-lg font-black text-[#FFC83D] md:text-[#C8265A]">
              Boutique suspendue par l&apos;administration
            </h2>
            <p className="mt-1 text-sm text-[#FFFBF2] md:text-[#334155] leading-relaxed">
              Votre boutique a été suspendue par l&apos;équipe Jaaymaa. Votre catalogue public et la réception de commandes sont désactivés. Pour toute information ou demande de rétablissement, veuillez contacter le support Jaaymaa.
            </p>
          </div>
        </div>
      )}
      <section className="overflow-hidden rounded-[26px] border-[2.5px] border-ink bg-[#FFC83D] shadow-[5px_5px_0_#0F1E3D] md:rounded-2xl md:border md:border-[#E2E8F0] md:bg-white md:shadow-sm">
        <div className="relative grid gap-6 p-5 sm:p-7 lg:grid-cols-[1fr_auto] lg:items-center lg:p-8">
          <div className="relative z-10">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="rounded-full border-2 border-ink bg-[#FFFBF2] px-3 py-1 text-[11px] font-black uppercase tracking-[0.12em] text-ink md:border-0 md:bg-[#FFC83D]/35">
                Espace vendeur
              </span>
              <span className="text-xs font-bold capitalize text-[#3F4B69] md:text-[#64748B]">{formattedDate}</span>
            </div>
            <h1 className="mt-4 font-bricolage text-3xl font-black leading-tight tracking-tight text-ink sm:text-4xl lg:text-4xl">
              Bonjour, {shop.name.split(" ")[0]}.
            </h1>
            <p className="mt-2 max-w-xl text-sm font-medium leading-6 text-[#273756] sm:text-base md:text-[#475569]">
              Voici les dernières nouvelles de ta boutique <span className="font-black text-ink">{shop.name}</span>.
            </p>
          </div>
          <div className="relative z-10 flex flex-wrap items-center gap-3">
            <span
              className={`inline-flex items-center gap-2 rounded-full border-2 border-ink px-3 py-2 text-xs font-black md:border ${
                shop.isPublished
                  ? "bg-[#D9F1E9] text-[#075F4D] md:border-[#0E7C66]/20"
                  : "bg-[#FFFBF2] text-[#3F4B69] md:border-[#E2E8F0] md:bg-[#F8FAFC]"
              }`}
            >
              <span className={`h-2 w-2 rounded-full ${shop.isPublished ? "bg-[#0E7C66]" : "bg-[#C8265A]"}`} />
              {shop.isPublished ? "Boutique en ligne" : "Boutique non publiée"}
            </span>
            <Link
              href="/espace/abonnement"
              className={`inline-flex items-center gap-1.5 rounded-full border-2 border-ink px-3 py-2 text-xs font-black transition-transform hover:-translate-y-0.5 md:border ${
                isPaid
                  ? "bg-[#0F1E3D] text-[#FFC83D] md:border-transparent"
                  : "bg-[#FFFBF2] text-[#3F4B69] md:border-[#E2E8F0] md:bg-[#F8FAFC]"
              }`}
            >
              <Sparkles size={13} className={isPaid ? "text-[#FFC83D]" : "text-[#B4531E]"} />
              {planLabel}
            </Link>
            <a
              href={`${fullUrl}?from=seller`}
              target="_blank"
              rel="noreferrer"
              className="flex w-full items-center justify-center gap-2 rounded-full border-[2.5px] border-ink bg-[#0F1E3D] px-4 py-3 text-sm font-black text-[#FFFBF2] shadow-[3px_3px_0_#0F1E3D] transition-all hover:-translate-y-0.5 md:rounded-xl md:border-0 md:px-5 md:py-2.5 md:shadow-sm md:hover:bg-[#192F5C]"
            >
              Voir ma boutique <ExternalLink size={15} />
            </a>
          </div>
          <div aria-hidden="true" className="pointer-events-none absolute -right-10 -top-16 h-52 w-52 rounded-full border-[24px] border-[#0F1E3D]/[0.06] sm:-right-2 sm:-top-28 sm:h-72 sm:w-72 md:hidden" />
        </div>
      </section>

      {showRenewalBanner && (
        <section
          role="alert"
          className={`overflow-hidden rounded-[22px] border-[2.5px] border-ink p-5 sm:p-6 shadow-[4px_4px_0_#0F1E3D] md:rounded-2xl md:border md:shadow-sm ${
            proUrgency === "expired" || proUrgency === "critical"
              ? "bg-[#FFF2F4] md:border-[#C8265A]/25"
              : "bg-[#FFF9E6] md:border-[#EAB308]/30"
          }`}
        >
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-4">
              <div
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border-2 border-ink shadow-[2px_2px_0_#0F1E3D] md:border-0 md:shadow-none ${
                  proUrgency === "expired" || proUrgency === "critical"
                    ? "bg-[#C8265A] text-white"
                    : "bg-[#FFC83D] text-ink"
                }`}
              >
                {proUrgency === "expired" || proUrgency === "critical" ? (
                  <AlertTriangle size={22} strokeWidth={2.4} />
                ) : (
                  <Clock3 size={22} strokeWidth={2.4} />
                )}
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full border-2 border-ink px-2.5 py-0.5 text-[10px] font-black uppercase tracking-[0.12em] md:border-0 ${
                      proUrgency === "expired" || proUrgency === "critical"
                        ? "bg-[#C8265A] text-white"
                        : "bg-[#FEF3D6] text-[#8A5A00]"
                    }`}
                  >
                    {proUrgency === "expired"
                      ? `Abonnement ${subscriptionLabel} expiré`
                      : proUrgency === "critical"
                      ? `Expire dans ${proDaysRemaining} jour${(proDaysRemaining ?? 0) > 1 ? "s" : ""}`
                      : `Expire dans ${proDaysRemaining} jours`}
                  </span>
                  {expiryFormatted && (
                    <span className="text-xs font-semibold text-[#3F4B69]">
                      {proUrgency === "expired" ? `Depuis le ${expiryFormatted}` : `Échéance le ${expiryFormatted}`}
                    </span>
                  )}
                </div>
                <h2 className="mt-1 font-bricolage text-lg font-black text-ink sm:text-xl">
                  {proUrgency === "expired"
                    ? `Ton abonnement ${subscriptionLabel} a pris fin`
                    : proUrgency === "critical"
                    ? `Renouvellement ${subscriptionLabel} urgent`
                    : `Pense à renouveler ton abonnement ${subscriptionLabel}`}
                </h2>
                <p className="mt-1 text-xs font-medium leading-5 text-[#273756] sm:text-sm">
                  {proUrgency === "expired"
                    ? `Tes fonctionnalités ${subscriptionLabel} sont en pause (jusqu'à ${subscriptionPhotoLimit} photos par produit, visibilité standard). Renouvelle dès aujourd'hui pour réactiver tes avantages.`
                    : proUrgency === "critical"
                    ? `Il ne te reste que quelques jours pour conserver jusqu'à ${subscriptionPhotoLimit} photos par produit et ton badge ${subscriptionLabel} sans interruption.`
                    : `Prolonge ton abonnement ${subscriptionLabel} via Wave ou Orange Money pour continuer à profiter de tes avantages.`}
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center">
              <Link
                href="/espace/abonnement"
                className={`inline-flex items-center justify-center gap-2 rounded-full border-[2.5px] border-ink px-5 py-2.5 text-xs font-black shadow-[3px_3px_0_#0F1E3D] transition-transform hover:-translate-y-0.5 sm:text-sm md:rounded-xl md:border-0 md:shadow-sm ${
                  proUrgency === "expired" || proUrgency === "critical"
                    ? "bg-[#C8265A] text-white"
                    : "bg-[#0F1E3D] text-[#FFC83D]"
                }`}
              >
                {proUrgency === "expired" ? `Réactiver mon ${subscriptionLabel}` : `Prolonger mon ${subscriptionLabel}`}
                <ArrowRight size={15} />
              </Link>
            </div>
          </div>
        </section>
      )}

      {completedSetupSteps < setupSteps.length && (
        <section className={`${CARD_CLASS} overflow-hidden`} aria-labelledby="setup-title">
          <div className="grid gap-5 p-5 sm:p-6 lg:grid-cols-[0.8fr_1.2fr] lg:items-center">
            <div>
              <p className="text-xs font-black uppercase tracking-[0.12em] text-[#C8265A]">Démarrage guidé</p>
              <h2 id="setup-title" className="mt-1 font-bricolage text-xl font-black sm:text-2xl">
                Prépare ta boutique à recevoir sa première commande
              </h2>
              <p className="mt-2 text-sm font-medium leading-6 text-[#3F4B69]">
                Quelques réglages aident tes clients à te trouver, choisir et commander en confiance.
              </p>
              <div className="mt-4 flex items-center gap-3">
                <div
                  className="h-2 flex-1 overflow-hidden rounded-full bg-[#0F1E3D]/10"
                  role="progressbar"
                  aria-label="Progression de la configuration"
                  aria-valuemin={0}
                  aria-valuemax={setupSteps.length}
                  aria-valuenow={completedSetupSteps}
                >
                  <div
                    className="h-full rounded-full bg-[#0E7C66] transition-[width]"
                    style={{ width: `${setupProgress}%` }}
                  />
                </div>
                <span className="shrink-0 text-xs font-black text-[#3F4B69]">
                  {completedSetupSteps}/{setupSteps.length}
                </span>
              </div>
            </div>

            <div className="grid gap-2 sm:grid-cols-2">
              {setupSteps.map((step) => (
                <Link
                  key={step.id}
                  href={step.href}
                  className={`flex min-h-[92px] items-start gap-3 rounded-2xl border-2 p-3 transition-colors ${
                    step.complete
                      ? "border-[#0E7C66]/20 bg-[#E8F5EF]"
                      : "border-ink/10 bg-white hover:border-[#FFC83D]"
                  }`}
                >
                  <span className={`mt-0.5 shrink-0 ${step.complete ? "text-[#0E7C66]" : "text-[#65708A]"}`}>
                    {step.complete ? <CheckCircle2 size={20} /> : <Circle size={20} />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2 text-sm font-black">
                      <span className="text-[#65708A]">{step.icon}</span>
                      {step.title}
                    </span>
                    <span className="mt-1 block text-xs leading-5 text-[#65708A]">{step.description}</span>
                  </span>
                  {!step.complete && <ChevronRight size={16} className="mt-1 shrink-0 text-[#65708A]" />}
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      {lowStockProducts.length > 0 && (
        <div className="flex flex-col gap-2 rounded-2xl border-2 border-ink bg-[#FFF9E6] px-4 py-3 text-xs text-[#0F1E3D] shadow-[3px_3px_0_#0F1E3D]">
          <div className="flex items-start gap-2.5 font-semibold">
            <AlertTriangle size={16} className="mt-0.5 shrink-0 text-[#8A5A00]" />
            <span>
              {lowStockProducts.length} produit{lowStockProducts.length > 1 ? "s" : ""} en stock faible
              {outOfStockCount > 0 ? ` (dont ${outOfStockCount} en rupture)` : ""} :{" "}
              <span className="font-black">
                {lowStockProducts.slice(0, 2).map((p) => p.name).join(", ")}
                {lowStockProducts.length > 2 ? "…" : ""}
              </span>
            </span>
          </div>
          <Link href="/espace/produits" className="font-black text-[#0E7C66] underline underline-offset-2">
            Mettre à jour le stock →
          </Link>
        </div>
      )}

      <section aria-label="Indicateurs de la boutique" className="grid grid-cols-2 items-stretch gap-3 xl:grid-cols-4">
        <StatCard
          label="Ventes encaissées"
          value={formatFcfa(todayRevenue)}
          hint="Aujourd'hui"
          accent="#FFC83D"
          icon={<Wallet size={19} />}
        />
        <StatCard
          label="Commandes"
          value={String(todayOrders)}
          hint="Reçues aujourd'hui"
          accent="#F6C3D2"
          icon={<Box size={19} />}
        />
        <StatCard
          label="À traiter"
          value={String(pendingOrders.length)}
          hint="Nouvelles et en préparation"
          accent="#CFEFE6"
          icon={<Clock3 size={19} />}
        />
        <StatCard
          label="Produits en ligne"
          value={String(activeProducts)}
          hint={`${products.length} produit${products.length > 1 ? "s" : ""} au catalogue`}
          accent="#DCE5FF"
          icon={<BadgeCheck size={19} />}
        />
      </section>

      <section className={`${CARD_CLASS} p-5 sm:p-6`} aria-labelledby="last-30-days-title">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 id="last-30-days-title" className="font-bricolage text-base font-black">Suivi de l’activité</h2>
            <p className="mt-0.5 text-xs font-medium text-[#65708A]">30 derniers jours</p>
          </div>
          <Link href="/espace/commandes" className="text-xs font-black text-[#C8265A]">
            Tout voir ›
          </Link>
        </div>
        <div className="mt-4 grid grid-cols-3 gap-3">
          {[
            { label: "Reçues", value: last30DaysOrders.length, tone: "bg-[#DCE5FF]" },
            { label: "Livrées", value: deliveredLast30Days, tone: "bg-[#CFEFE6]" },
            { label: "Annulées", value: cancelledLast30Days, tone: "bg-[#F6C3D2]" },
          ].map((metric) => (
            <div key={metric.label} className={`rounded-2xl border-2 border-ink/10 p-3 sm:p-4 ${metric.tone}`}>
              <p className="font-bricolage text-2xl font-black leading-none sm:text-3xl">{metric.value}</p>
              <p className="mt-2 text-[10px] font-black leading-4 text-[#3F4B69] sm:text-xs">{metric.label}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="grid gap-5 lg:grid-cols-[1.15fr_0.85fr]">
        <SalesActivityChart orders={ordersData} />

        <article className={`${CARD_CLASS} p-5 sm:p-6`}>
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="hidden text-xs font-black uppercase tracking-[0.12em] text-[#C8265A] md:block">Priorité</p>
              <h2 className="mt-1 font-bricolage text-xl font-black sm:text-2xl">Commandes à traiter</h2>
            </div>
            <span className="flex h-10 min-w-10 items-center justify-center rounded-full border-2 border-ink bg-[#FFC83D] px-2 text-sm font-black">
              {pendingOrders.length}
            </span>
          </div>

          {recentOrders.length === 0 ? (
            <div className="mt-5 rounded-2xl border-2 border-dashed border-ink/25 bg-[#FFFBF2]/60 px-4 py-8 text-center md:bg-white/60">
              <BadgeCheck className="mx-auto text-[#0E7C66]" size={26} />
              <p className="mt-2 text-sm font-bold">Tout est à jour.</p>
              <p className="mt-1 text-xs text-[#65708A]">Les nouvelles commandes apparaîtront ici.</p>
            </div>
          ) : (
            <div className="mt-4 divide-y divide-ink/10">
              {recentOrders.map((order: Order) => {
                const status = String(order.status).toLowerCase();
                const badge = status === "new"
                  ? { label: "Nouvelle", className: "bg-[#F6C3D2] text-[#8C1C41]" }
                  : status === "preparing"
                    ? { label: "En préparation", className: "bg-[#DCE5FF] text-[#263B70]" }
                    : { label: "Confirmée", className: "bg-[#CFEFE6] text-[#075F4D]" };

                return (
                  <Link
                    key={order.id}
                    href={`/espace/commandes/${order.id}`}
                    className="group flex items-center gap-3 py-3 first:pt-1 last:pb-1"
                  >
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 border-ink bg-[#FFC83D] font-bricolage text-xs font-black">
                      {order.customerName.slice(0, 2).toUpperCase()}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center justify-between gap-2">
                        <span className="truncate text-sm font-black">{order.customerName}</span>
                        <span className="shrink-0 text-xs font-black">{formatFcfa(order.total)}</span>
                      </span>
                      <span className="mt-1 flex items-center justify-between gap-2">
                        <span className="truncate text-[11px] text-[#65708A]">{order.reference}</span>
                        <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-black ${badge.className}`}>
                          {badge.label}
                        </span>
                      </span>
                    </span>
                    <ChevronRight className="shrink-0 text-[#65708A] transition-transform group-hover:translate-x-0.5" size={17} />
                  </Link>
                );
              })}
            </div>
          )}

          <Link
            href="/espace/commandes"
            className="mt-4 inline-flex items-center gap-1 text-sm font-black text-[#0F1E3D] underline decoration-[#FFC83D] decoration-[3px] underline-offset-4"
          >
            Ouvrir les commandes <ArrowUpRight size={15} />
          </Link>
        </article>
      </section>

      <section className="grid gap-3 lg:grid-cols-[1.1fr_0.9fr]">
        <article className={`${CARD_CLASS} p-4`}>
          <ShopQrCode
            shopName={shop.name}
            shopUrl={fullUrl}
            themeColor={shop.themeColor}
            shopLogoUrl={getImageUrl(shop.logoKey ?? shop.logoUrl)}
            appearance="seller-mobile"
          />
        </article>

        <article className={`${CARD_CLASS} p-4`}>
          <p className="text-xs font-black uppercase tracking-[0.12em] text-[#C8265A]">À partager</p>
          <h2 className="mt-1 font-bricolage text-xl font-black">Le lien de ta boutique</h2>
          <p className="mt-2 break-all rounded-xl border border-ink/10 bg-[#F0EDE8] px-3 py-2 text-xs font-bold text-[#3F4B69]">
            {shopUrl}
          </p>
          <div className="mt-3">
            <ShareShopButton shopName={shop.name} shopUrl={fullUrl} />
          </div>
        </article>

        <article className="rounded-[22px] border-[2.5px] border-ink bg-[#0F1E3D] p-5 text-white shadow-[4px_4px_0_#FFC83D] sm:p-6 md:rounded-2xl md:border-[#E2E8F0] md:bg-white md:text-ink md:shadow-sm">
          <h2 className="font-bricolage text-xl font-black text-white md:text-ink">Raccourcis</h2>
          <div className="mt-4 grid gap-2 sm:grid-cols-2">
            <Link
              href="/espace/produits/nouveau"
              className="flex min-h-14 items-center justify-between gap-3 rounded-2xl border-2 border-white/15 bg-white/[0.06] px-4 py-3 text-sm font-bold transition-colors hover:border-[#FFC83D]/60 hover:bg-white/10 md:rounded-xl md:border md:border-[#E2E8F0] md:bg-[#F8FAFC] md:text-ink md:hover:border-[#0F1E3D]/30 md:hover:bg-[#F1F5F9]"
            >
              <span className="flex items-center gap-3"><PackagePlus size={18} className="text-[#FFC83D] md:text-[#0E7C66]" /> Ajouter un produit</span>
              <ChevronRight size={16} className="shrink-0 text-white/50 md:text-[#64748B]" />
            </Link>
            <Link
              href="/espace/boutique"
              className="flex min-h-14 items-center justify-between gap-3 rounded-2xl border-2 border-white/15 bg-white/[0.06] px-4 py-3 text-sm font-bold transition-colors hover:border-[#FFC83D]/60 hover:bg-white/10 md:rounded-xl md:border md:border-[#E2E8F0] md:bg-[#F8FAFC] md:text-ink md:hover:border-[#0F1E3D]/30 md:hover:bg-[#F1F5F9]"
            >
              <span className="flex items-center gap-3"><Store size={18} className="text-[#FFC83D] md:text-[#C8265A]" /> Modifier ma boutique</span>
              <ChevronRight size={16} className="shrink-0 text-white/50 md:text-[#64748B]" />
            </Link>
            <Link
              href="/espace/commandes"
              className="hidden md:flex min-h-14 items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3 text-sm font-bold text-ink transition-colors hover:border-[#0F1E3D]/30 hover:bg-[#F1F5F9]"
            >
              <span className="flex items-center gap-3"><Box size={18} className="text-[#0F1E3D]" /> Gérer les commandes</span>
              <ChevronRight size={16} className="shrink-0 text-[#64748B]" />
            </Link>
            <Link
              href="/espace/abonnement"
              className="hidden md:flex min-h-14 items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3 text-sm font-bold text-ink transition-colors hover:border-[#0F1E3D]/30 hover:bg-[#F1F5F9]"
            >
              <span className="flex items-center gap-3"><Sparkles size={18} className="text-[#B4531E]" /> Gérer mon plan</span>
              <ChevronRight size={16} className="shrink-0 text-[#64748B]" />
            </Link>
          </div>
        </article>
      </section>
      </div>
    </>
  );
}
