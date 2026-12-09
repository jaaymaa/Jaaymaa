import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { LEGAL_CONFIG, type LegalPublisherField } from "@/lib/legal";

type LegalPageKey = "mentions" | "confidentialite";

type LegalPageLayoutProps = {
  activePage: LegalPageKey;
  title: string;
  intro: string;
  children: React.ReactNode;
};

function LogoMark({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 120 120" fill="none" aria-hidden="true">
      <path d="M38 4H82A34 34 0 0 1 116 38V82A34 34 0 0 1 82 116H10A6 6 0 0 1 4 110V38A34 34 0 0 1 38 4Z" fill="#FFC83D" />
      <path d="M64 46V76C64 90 57 97 44 97" stroke="#0F1E3D" strokeWidth="12" strokeLinecap="round" fill="none" />
      <circle cx="64" cy="28" r="7.5" fill="#C8265A" />
    </svg>
  );
}

function Wordmark({ color = "#0F1E3D", size = 0.24 }: { color?: string; size?: number }) {
  return (
    <svg width={Math.round(440 * size)} height={Math.round(88 * size)} viewBox="0 0 440 88" fill="none" aria-hidden="true">
      <g stroke={color} strokeWidth="10" fill="none" strokeLinecap="round" strokeLinejoin="round">
        <path d="M22 20V64C22 78 16 84 8 84" />
        <circle cx="66" cy="40" r="20" />
        <path d="M86 20V60" />
        <circle cx="130" cy="40" r="20" />
        <path d="M150 20V60" />
        <path d="M174 20V40A18 18 0 0 0 210 40M210 20V64C210 78 204 84 196 84" />
        <path d="M234 20V60M234 33A13 13 0 0 1 260 33V60M260 33A13 13 0 0 1 286 33V60" />
        <circle cx="330" cy="40" r="20" />
        <path d="M350 20V60" />
        <circle cx="390" cy="40" r="20" />
        <path d="M410 20V60" />
      </g>
      <circle cx="22" cy="4" r="6.5" fill="#C8265A" />
    </svg>
  );
}

type LegalSectionProps = {
  id: string;
  number: string;
  title: string;
  children: React.ReactNode;
};

export function LegalSection({ id, number, title, children }: LegalSectionProps) {
  return (
    <section id={id} className="scroll-mt-6 pt-7 first:pt-0">
      <h2 className="flex items-baseline gap-2.5 font-bricolage text-lg font-black tracking-tight text-[#0F1E3D] sm:text-xl">
        <span className="text-xs font-black tracking-[0.1em] text-[#0E7C66]">{number}</span>
        <span>{title}</span>
      </h2>
      <div className="mt-3 space-y-3 text-[15px] leading-7 text-[#3F4B69]">{children}</div>
    </section>
  );
}

export function LegalInfoGrid({ items }: { items: LegalPublisherField[] }) {
  return (
    <dl className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
      {items.map((item) => (
        <div
          key={item.label}
          className="rounded-2xl border border-[#0F1E3D]/12 bg-[#FFFBF2] px-4 py-3"
        >
          <dt className="text-[11px] font-bold uppercase tracking-[0.1em] text-[#5B6785]">{item.label}</dt>
          <dd className={`mt-0.5 text-sm font-semibold leading-6 ${item.pending ? "italic text-[#5B6785]" : "text-[#0F1E3D]"}`}>
            {item.value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export function LegalCallout({ children }: { children: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-[#0F1E3D]/15 bg-[#FFFBF2] px-4 py-3 text-sm leading-6 text-[#0F1E3D]">
      {children}
    </div>
  );
}

export default function LegalPageLayout({
  activePage,
  title,
  intro,
  children,
}: LegalPageLayoutProps) {
  return (
    <div className="flex min-h-screen flex-col bg-[#FFFBF2] text-[#0F1E3D]">
      {/* Fine bande wax signature Jaaymaa */}
      <div className="wax-losange h-[calc(0.625rem+env(safe-area-inset-top))] w-full border-b-2 border-[#0F1E3D]" aria-hidden="true" />

      <header className="mx-auto flex w-full max-w-3xl items-center justify-between gap-4 px-5 py-5 sm:px-8">
        <Link href="/" className="flex items-center gap-2.5" aria-label="Jaaymaa, accueil">
          <LogoMark size={28} />
          <Wordmark color="#0F1E3D" size={0.23} />
        </Link>

        <Link
          href="/"
          className="inline-flex items-center gap-1.5 rounded-full border-2 border-[#0F1E3D] bg-[#FFC83D] px-4 py-1.5 text-xs font-black text-[#0F1E3D] shadow-[2.5px_2.5px_0_#0F1E3D] transition-transform hover:-translate-y-0.5 active:translate-y-0 sm:text-sm"
        >
          <ArrowLeft size={14} aria-hidden="true" />
          <span>Accueil</span>
        </Link>
      </header>

      <main className="mx-auto w-full max-w-3xl flex-1 px-5 pb-14 pt-2 sm:px-8">
        {/* En-tête minimaliste */}
        <div className="pb-7">
          <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
            <Link
              href="/mentions-legales"
              className={`rounded-full border-[1.5px] px-3 py-1 transition-colors ${
                activePage === "mentions"
                  ? "border-[#0F1E3D] bg-[#0F1E3D] text-[#FFC83D]"
                  : "border-[#0F1E3D]/20 bg-white text-[#3F4B69] hover:border-[#0F1E3D]"
              }`}
            >
              Mentions légales
            </Link>
            <Link
              href="/confidentialite"
              className={`rounded-full border-[1.5px] px-3 py-1 transition-colors ${
                activePage === "confidentialite"
                  ? "border-[#0F1E3D] bg-[#0F1E3D] text-[#FFC83D]"
                  : "border-[#0F1E3D]/20 bg-white text-[#3F4B69] hover:border-[#0F1E3D]"
              }`}
            >
              Confidentialité
            </Link>
          </div>

          <h1 className="mt-5 font-bricolage text-3xl font-black tracking-tight text-[#0F1E3D] sm:text-4xl">
            {title}
          </h1>
          <p className="mt-2.5 text-[15px] leading-7 text-[#3F4B69] sm:text-base">{intro}</p>
          <p className="mt-2 text-xs font-semibold text-[#5B6785]">
            Mise à jour : {LEGAL_CONFIG.lastUpdated} · {LEGAL_CONFIG.territory}
          </p>
        </div>

        {/* Feuille éditoriale unique, épurée */}
        <article className="divide-y divide-[#0F1E3D]/10 rounded-[24px] border-2 border-[#0F1E3D] bg-white p-6 shadow-[4px_4px_0_#0F1E3D] sm:p-9 [&>section+section]:mt-7">
          {children}
        </article>
      </main>

      <footer className="border-t border-[#0F1E3D]/12 px-5 py-6 sm:px-8">
        <div className="mx-auto flex max-w-3xl flex-col items-center justify-between gap-3 text-xs font-semibold text-[#5B6785] sm:flex-row">
          <p>© 2026 {LEGAL_CONFIG.serviceName} · Sénégal</p>
          <div className="flex items-center gap-5">
            <Link href="/mentions-legales" className="hover:text-[#0F1E3D]">
              Mentions légales
            </Link>
            <Link href="/confidentialite" className="hover:text-[#0F1E3D]">
              Confidentialité
            </Link>
            <Link href="/" className="hover:text-[#0F1E3D]">
              Accueil
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
