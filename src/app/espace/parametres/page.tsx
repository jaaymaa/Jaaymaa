import type { ReactNode } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowUpRight,
  Box,
  ChevronRight,
  ExternalLink,
  Phone,
  Sparkles,
  Store,
  UserRound,
} from "lucide-react";
import { getCurrentSellerContext } from "@/lib/auth";
import { formatPhone } from "@/lib/phone";
import { getEffectivePlan } from "@/lib/plans";
import { getShopPublicUrl } from "@/lib/shop-domain-server";
import { getRequestOrigin } from "@/lib/site-url";
import OrderNotifications from "../commandes/OrderNotifications";
import ChangePasswordForm from "./ChangePasswordForm";
import SessionLogoutCard from "./SessionLogoutCard";

export const metadata = {
  title: "Paramètres - Espace Vendeur",
};

const CARD_CLASS =
  "min-w-0 rounded-2xl border border-[#E2E8F0] bg-white p-4 text-[#0F1E3D] shadow-[0_8px_24px_rgba(4,12,33,0.18)] sm:p-5 md:p-6 md:shadow-sm";

function formatSellerPhone(rawPhone: string): string {
  const formatted = formatPhone(rawPhone);
  if (rawPhone.startsWith("+221") && formatted !== rawPhone) {
    return `+221 ${formatted}`;
  }
  return formatted;
}

function getSellerInitials(name?: string): string | null {
  const cleaned = name?.trim();
  if (!cleaned) return null;
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return null;
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

type ShortcutItem = {
  href: string;
  label: string;
  description: string;
  icon: ReactNode;
  iconBgClass: string;
  badge?: string;
  external?: boolean;
};

export default async function ParametresPage() {
  const [sellerContext, siteOrigin] = await Promise.all([
    getCurrentSellerContext(),
    getRequestOrigin(),
  ]);
  if (!sellerContext) redirect("/connexion");

  const { shop } = sellerContext;
  const sellerDisplayName = sellerContext.name?.trim() || "Compte vendeur";
  const sellerInitials = getSellerInitials(sellerContext.name);
  const displayPhone = formatSellerPhone(sellerContext.phone);

  const effectivePlan = shop ? getEffectivePlan(shop.plan, shop.planExpiresAt) : null;
  const shortPlanLabel =
    effectivePlan === "pro_plus" ? "Pro+" : effectivePlan === "pro" ? "Pro" : "Gratuit";
  const planLabel = `Plan ${shortPlanLabel}`;
  const shopPublicUrl = shop ? getShopPublicUrl(shop, siteOrigin) : null;
  const shopUrlDisplay = shopPublicUrl
    ? (() => {
        const url = new URL(shopPublicUrl);
        return `${url.host}${url.pathname}`;
      })()
    : null;
  const isShopOnline = Boolean(shop && shop.isPublished && !shop.isSuspended);
  const shopStatusText = !shop
    ? "Non configurée"
    : shop.isSuspended
      ? "Suspendue"
      : isShopOnline
        ? "En ligne"
        : "Hors ligne";

  const shortcuts: ShortcutItem[] = [
    {
      href: shop ? "/espace/boutique#profile-settings" : "/espace/boutique",
      label: shop ? "Paramètres boutique" : "Créer ma boutique",
      description: "Profil, paiements, livraison et publication",
      icon: <Store size={16} aria-hidden="true" />,
      iconBgClass: "bg-[#FBE7ED] text-[#C8265A]",
    },
    {
      href: "/espace/abonnement",
      label: "Mon abonnement",
      description: "Forfait, limites produits et renouvellement",
      icon: <Sparkles size={16} aria-hidden="true" />,
      iconBgClass: "bg-[#FFF1C2] text-[#8A5A00]",
      badge: shop ? shortPlanLabel : undefined,
    },
    {
      href: "/espace/commandes",
      label: "Commandes clients",
      description: "Consulter et suivre vos commandes en cours",
      icon: <Box size={16} aria-hidden="true" />,
      iconBgClass: "bg-[#DCE5FF] text-[#263B70]",
    },
    ...(shopPublicUrl && shopUrlDisplay
      ? [
          {
            href: `${shopPublicUrl}?from=seller`,
            label: "Voir ma boutique en ligne",
            description: shopUrlDisplay,
            icon: <ExternalLink size={16} aria-hidden="true" />,
            iconBgClass: "bg-[#D9F1E9] text-[#075F4D]",
            external: true,
          },
        ]
      : []),
  ];

  return (
    <div className="mx-auto w-full max-w-xl px-4 py-5 md:max-w-[1400px] md:px-8 md:py-7">
      <header className="mb-6 flex flex-col justify-between gap-4 md:mb-7 md:border-b md:border-[#0F1E3D]/10 md:pb-5 lg:flex-row lg:items-end">
        <div className="min-w-0">
          <p className="text-[11px] font-black uppercase tracking-[0.14em] text-[#FFC83D] md:text-xs md:text-[#C8265A]">
            Espace vendeur
          </p>
          <h1 className="mt-1 font-bricolage text-[26px] font-black leading-none tracking-[-0.02em] text-white sm:text-3xl md:tracking-tight md:text-[#0F1E3D] lg:text-4xl">
            Paramètres
          </h1>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
            <span className="font-medium text-[#C3CCE6] md:text-[#64748B]">
              Compte vendeur, sécurité et alertes sur cet appareil.
            </span>
            <span aria-hidden="true" className="hidden text-[#CBD5E1] md:inline">·</span>
            <span className="hidden items-center gap-1.5 rounded-full bg-[#D9F1E9] px-2.5 py-1 font-bold text-[#075F4D] md:inline-flex">
              <span className="h-1.5 w-1.5 rounded-full bg-[#0E7C66]" />
              Connecté
            </span>
            {shop && (
              <>
                <span
                  className={`hidden items-center gap-1.5 rounded-full px-2.5 py-1 font-bold md:inline-flex ${
                    shop.isSuspended
                      ? "bg-[#FCE7EC] text-[#C8265A]"
                      : isShopOnline
                        ? "bg-[#D9F1E9] text-[#075F4D]"
                        : "bg-[#E2E8F0] text-[#475569]"
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      shop.isSuspended
                        ? "bg-[#C8265A]"
                        : isShopOnline
                          ? "bg-[#0E7C66]"
                          : "bg-[#94A3B8]"
                    }`}
                  />
                  {shop.isSuspended
                    ? "Boutique suspendue"
                    : isShopOnline
                      ? "Boutique en ligne"
                      : "Boutique hors ligne"}
                </span>
                <Link
                  href="/espace/abonnement"
                  className="hidden rounded-full bg-[#0F1E3D]/[0.06] px-2.5 py-1 font-bold text-[#475569] transition-colors hover:bg-[#0F1E3D]/10 md:inline-flex"
                >
                  {planLabel}
                </Link>
              </>
            )}
          </div>
        </div>

        <div className="hidden flex-wrap items-center gap-2.5 md:flex">
          {shopPublicUrl && (
            <a
              href={`${shopPublicUrl}?from=seller`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-10 items-center gap-2 rounded-full border border-[#CBD5E1] bg-white px-4 py-2 text-xs font-bold text-[#0F1E3D] shadow-sm transition-colors hover:bg-[#F8FAFC]"
            >
              Voir ma boutique <ExternalLink size={14} aria-hidden="true" />
            </a>
          )}
          <Link
            href={shop ? "/espace/boutique#profile-settings" : "/espace/boutique"}
            className="inline-flex min-h-10 items-center gap-2 rounded-full bg-[#FFC83D] px-5 py-2 font-bricolage text-xs font-black text-[#0F1E3D] shadow-sm transition-colors hover:bg-[#FFD25D]"
          >
            <Store size={14} aria-hidden="true" />
            {shop ? "Paramètres boutique" : "Créer ma boutique"}
          </Link>
        </div>
      </header>

      <div className="flex flex-col gap-4 sm:gap-5 md:grid md:grid-cols-[minmax(0,1.35fr)_minmax(340px,0.95fr)] md:items-start md:gap-6">
        <div className="min-w-0 space-y-4 sm:space-y-5 md:space-y-6">
          <section className={CARD_CLASS} aria-labelledby="seller-account-title">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#FFC83D] font-bricolage text-sm font-black text-[#0F1E3D] md:h-12 md:w-12 md:text-base">
                {sellerInitials ?? <UserRound size={20} strokeWidth={2.3} aria-hidden="true" />}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-black uppercase tracking-[0.12em] text-[#C8265A]">
                  Identité du compte
                </p>
                <h2
                  id="seller-account-title"
                  className="mt-0.5 truncate font-bricolage text-base font-black leading-tight text-[#0F1E3D] sm:text-lg md:text-xl"
                >
                  {sellerDisplayName}
                </h2>
              </div>
              <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#D9F1E9] px-2.5 py-1 text-[10px] font-black text-[#075F4D]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#0E7C66]" />
                Connecté
              </span>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-3 sm:mt-5 sm:grid-cols-2">
              <div className="flex min-w-0 items-center gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#0F1E3D] text-[#FFC83D]">
                  <Phone size={16} strokeWidth={2.3} aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-bold text-[#64748B]">Téléphone de connexion</p>
                  <p className="mt-0.5 truncate text-sm font-black tabular-nums text-[#0F1E3D]">
                    {displayPhone}
                  </p>
                </div>
              </div>

              <Link
                href={shop ? "/espace/boutique#profile-settings" : "/espace/boutique"}
                className="group flex min-w-0 items-center gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 transition-colors hover:border-[#CBD5E1] hover:bg-[#F1F5F9]"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#FBE7ED] text-[#C8265A]">
                  <Store size={16} strokeWidth={2.3} aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-bold text-[#64748B]">
                    Boutique · {shopStatusText}
                  </p>
                  <p className="mt-0.5 truncate text-sm font-black text-[#0F1E3D] group-hover:text-[#0E7C66]">
                    {shop ? shop.name : "Créer ma boutique"}
                  </p>
                </div>
                <ChevronRight size={15} className="shrink-0 text-[#94A3B8]" aria-hidden="true" />
              </Link>
            </div>

            <p className="mt-3.5 text-xs leading-relaxed text-[#64748B]">
              Ce numéro est utilisé pour accéder à votre espace vendeur et sécuriser vos connexions.
            </p>
          </section>

          <ChangePasswordForm />
        </div>

        <div className="min-w-0 space-y-4 sm:space-y-5 md:space-y-6">
          <OrderNotifications
            sellerId={sellerContext.sellerId}
            variant="settings"
            className="mb-0"
            titleId="settings-notifications-title"
          />

          <section className={CARD_CLASS} aria-labelledby="settings-shortcuts-title">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-black uppercase tracking-[0.12em] text-[#C8265A]">
                  Raccourcis
                </p>
                <h2
                  id="settings-shortcuts-title"
                  className="mt-0.5 font-bricolage text-lg font-black leading-tight text-[#0F1E3D]"
                >
                  Boutique &amp; abonnement
                </h2>
              </div>
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#FFF1C2] text-[#8A5A00]">
                <Sparkles size={17} aria-hidden="true" />
              </span>
            </div>

            <div className="mt-4 space-y-2">
              {shortcuts.map((item) => {
                const rowClassName =
                  "flex min-h-12 min-w-0 items-center gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5 transition-colors hover:border-[#CBD5E1] hover:bg-[#F1F5F9]";
                const content = (
                  <>
                    <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${item.iconBgClass}`}>
                      {item.icon}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-xs font-black text-[#0F1E3D]">{item.label}</span>
                      <span className="block truncate text-[11px] text-[#64748B]">{item.description}</span>
                    </span>
                    {item.badge && (
                      <span className="shrink-0 rounded-full bg-[#0F1E3D]/[0.07] px-2.5 py-0.5 text-[10px] font-black text-[#0F1E3D]">
                        {item.badge}
                      </span>
                    )}
                    {item.external ? (
                      <ArrowUpRight size={15} className="shrink-0 text-[#94A3B8]" aria-hidden="true" />
                    ) : (
                      <ChevronRight size={15} className="shrink-0 text-[#94A3B8]" aria-hidden="true" />
                    )}
                  </>
                );

                return item.external ? (
                  <a
                    key={item.label}
                    href={item.href}
                    target="_blank"
                    rel="noreferrer"
                    className={rowClassName}
                  >
                    {content}
                  </a>
                ) : (
                  <Link key={item.label} href={item.href} className={rowClassName}>
                    {content}
                  </Link>
                );
              })}
            </div>
          </section>

          <SessionLogoutCard />
        </div>
      </div>
    </div>
  );
}
