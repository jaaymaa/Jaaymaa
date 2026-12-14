"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Settings } from "lucide-react";
import { logoutSeller } from "../../actions/auth";
import ConfirmModal from "@/components/ConfirmModal";

const NAV = [
  {
    name: "Accueil",
    mobileName: "Accueil",
    href: "/espace",
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M3 12L12 3l9 9" /><path d="M9 21V12h6v9" />
      </svg>
    ),
  },
  {
    name: "Produits",
    mobileName: "Produits",
    href: "/espace/produits",
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M5 8h14l-1 12H6z" /><path d="M9 8V6a3 3 0 0 1 6 0v2" />
      </svg>
    ),
  },
  {
    name: "Commandes",
    mobileName: "Commandes",
    href: "/espace/commandes",
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="5" y="2" width="14" height="20" rx="2" /><path d="M9 7h6M9 11h6M9 15h4" />
      </svg>
    ),
  },
  {
    name: "Ma boutique",
    mobileName: "Boutique",
    href: "/espace/boutique",
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="12" r="3" /><path d="M19.07 4.93A10 10 0 1 0 21 12h-1" />
      </svg>
    ),
  },
  {
    name: "Abonnement",
    mobileName: "Plan",
    href: "/espace/abonnement",
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z" />
      </svg>
    ),
  },
];

function LogoMark({ size = 34, plain = false }: { size?: number; plain?: boolean }) {
  return (
    <span
      className={`flex shrink-0 items-center justify-center bg-sun ${plain ? "rounded-md" : "rounded-xl border-2 border-ink"}`}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <svg width={size * 0.64} height={size * 0.64} viewBox="0 0 120 120" fill="none">
        <path d="M38 4H82A34 34 0 0 1 116 38V82A34 34 0 0 1 82 116H10A6 6 0 0 1 4 110V38A34 34 0 0 1 38 4Z" fill="#0F1E3D" />
        <path d="M64 46V76C64 90 57 97 44 97" stroke="#FFC83D" strokeWidth="12" strokeLinecap="round" />
        <circle cx="64" cy="28" r="7.5" fill="#C8265A" />
      </svg>
    </span>
  );
}

export default function EspaceNav() {
  const pathname = usePathname();
  const router = useRouter();
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState(false);

  const isItemActive = (href: string) => {
    if (href === "/espace") return pathname === href;
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  async function handleConfirmLogout() {
    setIsLoggingOut(true);
    setLogoutError(false);
    try {
      await logoutSeller();
      router.push("/connexion");
      router.refresh();
    } catch {
      setLogoutError(true);
      setIsLoggingOut(false);
    }
  }

  return (
    <>
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col justify-between overflow-y-auto border-r-2 border-[#25365F] bg-[#0A1530] p-5 text-white lg:flex">
        <div>
          <Link href="/espace" className="mb-7 flex items-center gap-3 rounded-2xl px-2 py-2 hover:bg-white/5 transition-colors">
            <LogoMark size={40} />
            <span>
              <span className="block font-bricolage text-lg font-black leading-tight tracking-tight text-white">Jaaymaa</span>
              <span className="mt-0.5 block text-[11px] font-medium text-[#94A3B8]">Espace vendeur</span>
            </span>
          </Link>

          <p className="mb-2.5 px-3 text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#64748B]">
            Gérer mon activité
          </p>
          <nav aria-label="Navigation espace vendeur" className="space-y-1">
            {[
              ...NAV,
              {
                name: "Paramètres",
                mobileName: "Paramètres",
                href: "/espace/parametres",
                icon: <Settings size={19} strokeWidth={2.2} />,
              },
            ].map((item) => {
              const active = isItemActive(item.href);
              return (
                <Link
                  key={item.name}
                  href={item.href}
                  prefetch={true}
                  aria-current={active ? "page" : undefined}
                  className={`flex items-center gap-3 rounded-full px-4 py-2.5 text-sm font-semibold transition-all ${
                    active
                      ? "bg-[#FFC83D] text-[#0F1E3D] font-bold shadow-sm"
                      : "text-[#C9D4F2] hover:bg-white/[0.07] hover:text-white"
                  }`}
                >
                  {item.icon}
                  <span>{item.name}</span>
                  {active && <span className="ml-auto h-2 w-2 rounded-full bg-[#C8265A]" />}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="space-y-1 border-t border-white/10 pt-4">
          <Link
            href="/"
            prefetch={true}
            className="flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-xs font-semibold text-[#CBD5E1] transition-colors hover:bg-white/[0.07] hover:text-white"
          >
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M15 3h6v6" /><path d="M10 14 21 3" /><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
            </svg>
            Voir le site Jaaymaa
          </Link>
          <button
            type="button"
            onClick={() => setShowLogoutModal(true)}
            className="flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-xs font-semibold text-[#CBD5E1] transition-colors hover:bg-[#C8265A]/20 hover:text-[#FDA4AF]"
          >
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><polyline points="16 17 21 12 16 7" /><line x1="21" y1="12" x2="9" y2="12" />
            </svg>
            Se déconnecter
          </button>
        </div>
      </aside>

      <header className="fixed inset-x-0 top-0 z-40 h-[calc(3.5rem+env(safe-area-inset-top))] w-full border-b border-white/10 bg-[#141F42] px-4 pb-1 pt-[calc(0.5rem+env(safe-area-inset-top))] text-white shadow-[0_4px_18px_rgba(4,12,33,0.16)] md:hidden">
        <div className="flex h-11 w-full items-center justify-between">
          <Link
            href="/"
            prefetch={true}
            aria-label="Accueil du site Jaaymaa"
            className="flex min-w-0 items-center gap-2.5 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8265A]"
          >
            <LogoMark size={36} plain />
            <span className="min-w-0">
              <span className="block truncate font-bricolage text-sm font-black leading-tight text-white">Jaaymaa</span>
              <span className="block truncate text-[10px] font-semibold text-[#94A3B8]">Espace vendeur</span>
            </span>
          </Link>
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => setShowLogoutModal(true)}
              className="rounded-full border border-white/10 bg-white/[0.1] px-3 py-2 text-[11px] font-black text-white transition-colors hover:bg-[#C8265A]/30"
            >
              Quitter
            </button>
            <Link
              href="/espace/parametres"
              prefetch={true}
              aria-label="Paramètres du compte"
              title="Paramètres"
              className="flex h-9 w-9 items-center justify-center rounded-full border border-white/10 bg-white/[0.1] text-white transition-colors hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8265A]"
            >
              <Settings size={17} strokeWidth={2.4} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </header>

      <header className="sticky top-0 z-40 hidden border-b border-white/10 bg-[#0A1530] text-white md:block lg:hidden">
        <div className="mx-auto max-w-[1600px] px-6 py-3">
          <div className="flex items-center justify-between gap-4">
            <Link href="/espace" prefetch={true} className="flex items-center gap-2.5">
              <LogoMark size={34} />
              <span>
                <span className="block font-bricolage text-sm font-black leading-tight text-white">Jaaymaa</span>
                <span className="block text-[10px] font-medium text-[#94A3B8]">Espace vendeur</span>
              </span>
            </Link>
            <button
              type="button"
              onClick={() => setShowLogoutModal(true)}
              className="rounded-xl border border-white/15 px-3.5 py-2 text-xs font-bold text-[#CBD5E1] transition-colors hover:bg-[#C8265A]/20 hover:text-white"
            >
              Se déconnecter
            </button>
          </div>
          <nav aria-label="Navigation espace vendeur" className="mt-3 grid grid-cols-6 gap-2">
            {[
              ...NAV,
              {
                name: "Paramètres",
                mobileName: "Paramètres",
                href: "/espace/parametres",
                icon: <Settings size={18} strokeWidth={2.2} />,
              },
            ].map((item) => {
              const active = isItemActive(item.href);
              return (
                <Link
                  key={item.name}
                  href={item.href}
                  prefetch={true}
                  aria-current={active ? "page" : undefined}
                  className={`flex min-h-10 items-center justify-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-bold transition-colors ${
                    active
                      ? "bg-[#FFC83D] text-[#0F1E3D]"
                      : "text-[#CBD5E1] hover:bg-white/[0.07] hover:text-white"
                  }`}
                >
                  {item.icon}
                  <span>{item.name}</span>
                </Link>
              );
            })}
          </nav>
        </div>
      </header>

      <nav
        aria-label="Navigation espace vendeur"
        className="pointer-events-none fixed inset-x-0 bottom-0 z-50 px-3 pt-2 md:hidden"
        style={{ paddingBottom: "max(0.5rem, calc(env(safe-area-inset-bottom) - 1rem))" }}
      >
        <div className="pointer-events-auto relative mx-auto grid min-h-[64px] w-full max-w-md grid-cols-5 items-center gap-0.5 rounded-[28px] border border-white/65 bg-[#F0EDE8]/90 p-1 text-ink shadow-[0_8px_26px_rgba(7,19,46,0.24),inset_0_1px_0_rgba(255,255,255,0.85)] backdrop-blur-2xl">
          {NAV.map((item) => {
            const active = isItemActive(item.href);
            return (
              <Link
                key={item.name}
                href={item.href}
                prefetch={true}
                aria-label={item.name}
                aria-current={active ? "page" : undefined}
                className={`flex min-w-0 min-h-[54px] flex-col items-center justify-center gap-0.5 rounded-[22px] px-1 py-1 transition-[background-color,color,transform] duration-200 active:scale-[0.96] ${
                  active
                    ? "bg-sun text-ink shadow-[0_3px_8px_rgba(15,30,61,0.12)]"
                    : "text-[#65708A] hover:bg-white/70 hover:text-ink"
                }`}
              >
                <span className="flex h-5 w-5 items-center justify-center [&>svg]:!h-5 [&>svg]:!w-5">
                  {item.icon}
                </span>
                <span className={`max-w-full truncate font-bricolage text-[10px] leading-none whitespace-nowrap ${active ? "font-black" : "font-semibold"}`}>
                  {item.mobileName}
                </span>
              </Link>
            );
          })}
        </div>
      </nav>

      <ConfirmModal
        isOpen={showLogoutModal}
        onClose={() => {
          if (!isLoggingOut) setShowLogoutModal(false);
        }}
        onConfirm={handleConfirmLogout}
        title="Se déconnecter ?"
        description={logoutError
          ? "La déconnexion n’a pas abouti. Vérifie ta connexion puis réessaie."
          : "Vous devrez vous reconnecter avec votre numéro de téléphone pour gérer votre boutique."}
        confirmLabel="Oui, me déconnecter"
        cancelLabel="Rester connecté"
        variant="danger"
        icon="logout"
        isLoading={isLoggingOut}
      />
    </>
  );
}
