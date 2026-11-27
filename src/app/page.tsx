import Link from "next/link";
import { ArrowRight, BellRing, Check, Clock3, CreditCard, Smartphone } from "lucide-react";
import { getCurrentSellerId } from "@/lib/auth";
import { getPublicFeatures } from "@/services/admin.service";
import TicketCard from "@/components/TicketCard";
import ProductImageFrame, { WAX_PATTERNS } from "@/components/ProductImageFrame";
import PriceDisplay from "@/components/PriceDisplay";
import { exploreProducts } from "@/services/product.service";
import { getSubscriptionPrices } from "@/services/subscription.service";
import { formatFcfa } from "@/lib/money";

export const metadata = {
  title: "Jaaymaa — Ta boutique en ligne, en un lien",
  description:
    "Crée ta boutique en ligne en 2 minutes, partage-la sur WhatsApp et reçois des commandes facilement. La solution e-commerce pensée pour les vendeurs sénégalais.",
  openGraph: {
    title: "Jaaymaa — Ta boutique en ligne, en un lien",
    description: "Crée ta boutique en ligne en 2 minutes et vends sur WhatsApp.",
    locale: "fr_SN",
    type: "website",
    images: [{ url: "/icons/icon-512.png", width: 512, height: 512, alt: "Jaaymaa" }],
  },
  twitter: {
    card: "summary_large_image",
    images: ["/icons/icon-512.png"],
  },
};

/*  SVG Logo mark (j)  */
function LogoMark({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 120 120" fill="none">
      <path d="M38 4H82A34 34 0 0 1 116 38V82A34 34 0 0 1 82 116H10A6 6 0 0 1 4 110V38A34 34 0 0 1 38 4Z" fill="#FFC83D" />
      <path d="M64 46V76C64 90 57 97 44 97" stroke="#0F1E3D" strokeWidth="12" strokeLinecap="round" fill="none" />
      <circle cx="64" cy="28" r="7.5" fill="#C8265A" />
    </svg>
  );
}

/*  SVG Wordmark "jaayma"  */
function Wordmark({ color = "#0F1E3D", size = 1 }: { color?: string; size?: number }) {
  return (
    <svg width={Math.round(360 * size)} height={Math.round(88 * size)} viewBox="0 0 360 88" fill="none">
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
      </g>
      <circle cx="22" cy="4" r="6.5" fill="#C8265A" />
    </svg>
  );
}

export default async function LandingPage() {
  const [sellerId, explorerEnabled, productResults, subscriptionPrices] = await Promise.all([
    getCurrentSellerId(),
    getPublicFeatures().then(({ explorerEnabled }) => explorerEnabled).catch(() => true),
    exploreProducts({ page: 1, limit: 6 }).catch(() => ({ items: [], hasNextPage: false })),
    getSubscriptionPrices().catch(() => null),
  ]);
  const showcaseProducts = productResults.items.slice(0, 3);
  const showcaseShop = showcaseProducts[0]?.shop;
  const marketProducts = productResults.items.slice(3, 6);
  const marketPreview = marketProducts.length > 0 ? marketProducts : showcaseProducts;
  const marketShop = marketPreview.length > 0 && marketPreview.every(({ shop }) => shop.id === marketPreview[0].shop.id)
    ? marketPreview[0].shop
    : undefined;

  return (
    <>
      {/* ─── MOBILE LANDING (identique à la maquette) ─── */}
      <div className="min-h-screen overflow-x-hidden md:hidden" style={{ backgroundColor: "#0E7C66" }}>
        <header className="flex min-h-screen flex-col" style={{ backgroundColor: "#0E7C66", minHeight: "100dvh" }}>
          {/*  NAVBAR  */}
          <nav
            className="w-full px-5 pb-2 flex items-center justify-between max-w-sm sm:max-w-md mx-auto"
            style={{ paddingTop: "calc(1.25rem + env(safe-area-inset-top))" }}
          >
            <div className="flex items-center gap-2">
              <LogoMark size={28} />
              <Wordmark color="#fff" size={0.24} />
            </div>

            {sellerId ? (
              <Link
                href="/espace"
                className="shrink-0 whitespace-nowrap rounded-full border-[2.5px] border-[#0F1E3D] px-4 py-1.5 text-xs font-black text-[#0F1E3D] shadow-[3px_3px_0_#0F1E3D] active:scale-95 transition-transform"
                style={{ backgroundColor: "#FFC83D" }}
              >
                Mon Espace
              </Link>
            ) : (
              <Link
                href="/connexion"
                className="shrink-0 whitespace-nowrap rounded-full border-[2.5px] border-[#0F1E3D] px-4 py-1.5 text-xs font-black text-[#0F1E3D] shadow-[3px_3px_0_#0F1E3D] active:scale-95 transition-transform"
                style={{ backgroundColor: "#FFC83D" }}
              >
                Connexion
              </Link>
            )}
          </nav>

          {/*  HERO  */}
          <section
            className="mx-auto flex w-full max-w-sm sm:max-w-md flex-1 flex-col justify-center px-5 pt-3 pb-6"
            style={{ paddingBottom: "calc(1.5rem + env(safe-area-inset-bottom))" }}
          >
            <h1
              className="font-bricolage font-black text-white leading-[0.98] mb-1"
              style={{ fontSize: "clamp(2.75rem, 12vw, 3.25rem)", letterSpacing: "-0.02em" }}
            >
              Ta boutique,
            </h1>
            <h1
              className="font-bricolage font-black leading-[0.98] mb-3"
              style={{ fontSize: "clamp(2.75rem, 12vw, 3.25rem)", letterSpacing: "-0.02em", color: "#FFC83D" }}
            >
              en un lien.
            </h1>
            <p className="text-[14px] min-[360px]:text-[15px] font-medium leading-[1.35] mb-5" style={{ color: "#CFEFE6" }}>
              Montre tes produits, reçois les commandes<br />et suis chaque livraison.
            </p>

            {/*  Boutique preview card (ticket Awa Couture fidèle à la maquette)  */}
            <div className="my-3 flex justify-center">
              <div
                className="relative w-[280px] min-[360px]:w-[292px] select-none"
                style={{ transform: "rotate(-4deg)", transformOrigin: "center" }}
              >
                <svg
                  viewBox="0 0 264 150"
                  className="w-full h-auto block drop-shadow-sm"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                >
                  <defs>
                    <pattern id="awa-p1" width="40" height="40" patternUnits="userSpaceOnUse">
                      <rect width="40" height="40" fill="#0E7C66" />
                      <circle cx="20" cy="20" r="11" fill="#FFC83D" />
                      <circle cx="20" cy="20" r="5" fill="#C8265A" />
                      <circle r="5" fill="#0B5E4E" />
                      <circle cx="40" cy="40" r="5" fill="#0B5E4E" />
                    </pattern>
                    <pattern id="awa-p2" width="36" height="24" patternUnits="userSpaceOnUse">
                      <rect width="36" height="24" fill="#0F1E3D" />
                      <path d="M18 3L31 12 18 21 5 12Z" fill="#FFC83D" />
                    </pattern>
                    <pattern id="awa-p3" width="40" height="40" patternUnits="userSpaceOnUse">
                      <rect width="40" height="40" fill="#C8265A" />
                      <circle cx="20" cy="20" r="15" fill="none" stroke="#FFC83D" strokeWidth="4" />
                      <circle cx="20" cy="20" r="6" fill="#0F1E3D" />
                    </pattern>
                  </defs>
                  <path
                    d="M 0,0 H 264 V 150 L 254.6,141 L 245.1,150 L 235.7,141 L 226.3,150 L 216.9,141 L 207.4,150 L 198.0,141 L 188.6,150 L 179.1,141 L 169.7,150 L 160.3,141 L 150.9,150 L 141.4,141 L 132.0,150 L 122.6,141 L 113.1,150 L 103.7,141 L 94.3,150 L 84.9,141 L 75.4,150 L 66.0,141 L 56.6,150 L 47.1,141 L 37.7,150 L 28.3,141 L 18.9,150 L 9.4,141 L 0,150 Z"
                    fill="#FFFBF2"
                    stroke="#0F1E3D"
                    strokeWidth="2.5"
                    strokeLinejoin="round"
                  />
                  <text
                    x="16"
                    y="32"
                    fill="#0F1E3D"
                    fontSize="16"
                    fontWeight="800"
                    style={{ fontFamily: "var(--font-bricolage, 'Bricolage Grotesque', sans-serif)", letterSpacing: "-0.02em" }}
                  >
                    Awa Couture
                  </text>
                  <text
                    x="16"
                    y="50"
                    fill="#0E7C66"
                    fontSize="12"
                    fontWeight="700"
                    style={{ fontFamily: "var(--font-instrument, 'Instrument Sans', sans-serif)" }}
                  >
                    jaayma.sn/awa-couture
                  </text>
                  <rect x="16" y="64" width="64" height="64" rx="14" fill="url(#awa-p1)" stroke="#0F1E3D" strokeWidth="2" />
                  <rect x="90" y="64" width="64" height="64" rx="14" fill="url(#awa-p2)" stroke="#0F1E3D" strokeWidth="2" />
                  <rect x="164" y="64" width="64" height="64" rx="14" fill="url(#awa-p3)" stroke="#0F1E3D" strokeWidth="2" />
                </svg>
              </div>
            </div>

            {/*  Badges / Chips  */}
            <div className="flex flex-col items-center gap-2.5 mb-6">
              <div className="flex items-center justify-center gap-2.5 w-full max-w-[310px]">
                <span
                  className="flex-1 text-center text-xs min-[360px]:text-[13px] font-bold py-2 px-3 rounded-full border-[2.5px] border-[#0F1E3D] whitespace-nowrap shadow-[3px_3px_0_#0F1E3D]"
                  style={{ backgroundColor: "#FFC83D", color: "#0F1E3D" }}
                >
                  Wave et Orange Money
                </span>
                <span
                  className="text-center text-xs min-[360px]:text-[13px] font-bold py-2 px-3.5 rounded-full border-[2.5px] border-[#0F1E3D] whitespace-nowrap shadow-[3px_3px_0_#0F1E3D]"
                  style={{ backgroundColor: "#C8265A", color: "#FFFFFF" }}
                >
                  Suivi livraison
                </span>
              </div>
              <span
                className="text-center text-xs min-[360px]:text-[13px] font-bold py-2 px-5 rounded-full border-[2.5px] border-[#0F1E3D] whitespace-nowrap shadow-[3px_3px_0_#0F1E3D]"
                style={{ backgroundColor: "#FFFBF2", color: "#0F1E3D" }}
              >
                Gratuit pour démarrer
              </span>
            </div>

            {/*  CTA principale  */}
            {sellerId ? (
              <div className="w-full max-w-[310px] mx-auto mb-2">
                <Link
                  href="/espace"
                  className="block w-full text-center font-bricolage font-black text-base min-[360px]:text-[17px] py-4 rounded-full border-[2.5px] border-[#0F1E3D] transition-transform active:scale-95 shadow-[4px_4px_0_#0F1E3D]"
                  style={{ backgroundColor: "#FFC83D", color: "#0F1E3D" }}
                >
                  Mon espace vendeur
                </Link>
              </div>
            ) : (
              <div className="w-full max-w-[310px] mx-auto mb-2">
                <Link
                  href="/inscription"
                  className="block w-full text-center font-bricolage font-black text-base min-[360px]:text-[17px] py-4 rounded-full border-[2.5px] border-[#0F1E3D] transition-transform active:scale-95 shadow-[4px_4px_0_#0F1E3D]"
                  style={{ backgroundColor: "#FFC83D", color: "#0F1E3D" }}
                >
                  Créer ma boutique
                </Link>
                <p className="mt-3 text-center text-[13.5px] font-semibold text-white">
                  Déjà un compte ?{" "}
                  <Link href="/connexion" className="underline underline-offset-2 hover:text-[#FFC83D] transition-colors font-bold">
                    Connecte-toi
                  </Link>
                </p>
              </div>
            )}
          </section>
        </header>

        {/*  EXPLORER section  */}
        {explorerEnabled && (
          <section className="bg-white py-14 px-5">
            <div className="max-w-2xl mx-auto">
              <p className="text-xs font-bold tracking-widest uppercase mb-3" style={{ color: "#C8265A" }}>
                Pour les acheteurs
              </p>
              <h2 className="font-bricolage font-black leading-tight mb-4" style={{ fontSize: "clamp(1.8rem, 6vw, 2.5rem)", color: "#0F1E3D", letterSpacing: "-0.02em" }}>
                Ce que tu veux,<br />livré chez toi.
              </h2>
              <p className="text-sm mb-6" style={{ color: "#3F4B69" }}>
                Découvre des boutiques sénégalaises  mode, beauté, maison  et commande en quelques secondes.
              </p>
              <Link
                href="/explorer"
                prefetch={true}
                className="inline-flex items-center gap-2 font-bold text-sm px-6 py-3 rounded-full border-[2.5px] border-ink transition-transform active:scale-95"
                style={{ backgroundColor: "#0F1E3D", color: "#FFC83D", boxShadow: "4px 4px 0 #FFC83D" }}
              >
                Explorer les boutiques
              </Link>
            </div>
          </section>
        )}

        {/*  FONCTIONNALITÉS  */}
        <section style={{ backgroundColor: "#0F1E3D" }} className="py-14 px-5">
          <div className="max-w-2xl mx-auto">
            <p className="text-xs font-bold tracking-widest uppercase mb-3" style={{ color: "#FFC83D" }}>
              Pour les vendeurs
            </p>
            <h2 className="font-bricolage font-black text-white leading-tight mb-8" style={{ fontSize: "clamp(1.8rem, 6vw, 2.5rem)", letterSpacing: "-0.02em" }}>
              Simple, puissant,<br />sénégalais.
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {[
                { num: "01", title: "Prêt en 2 minutes", desc: "Nom, produits, lien. Aucune compétence technique requise.", accent: false },
                { num: "02", title: "Pensé pour mobile", desc: "Partage ton lien sur WhatsApp. Tes clients commandent depuis leur téléphone.", accent: false },
                { num: "03", title: "Paiement à ta façon", desc: "Wave, Orange Money, espèces. Tu choisis ce qui marche pour toi.", accent: true },
                { num: "04", title: "Suivi en temps réel", desc: "Chaque commande arrive instantanément. Gère tout depuis un écran.", accent: false },
              ].map((f) => (
                <div
                  key={f.num}
                  className="p-6 rounded-2xl border-2 border-ink relative overflow-hidden"
                  style={{ backgroundColor: f.accent ? "#FFC83D" : "rgba(255,255,255,0.06)" }}
                >
                  <span
                    className="font-bricolage font-black text-6xl absolute -top-2 -right-2 select-none"
                    style={{ color: f.accent ? "rgba(15,30,61,0.08)" : "rgba(255,255,255,0.06)" }}
                  >
                    {f.num}
                  </span>
                  <h3 className="font-bricolage font-bold text-base mb-2" style={{ color: f.accent ? "#0F1E3D" : "#fff" }}>
                    {f.title}
                  </h3>
                  <p className="text-sm leading-relaxed" style={{ color: f.accent ? "rgba(15,30,61,0.65)" : "rgba(255,255,255,0.5)" }}>
                    {f.desc}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/*  CTA FINAL  */}
        <section className="py-14 px-5" style={{ backgroundColor: "#FFC83D" }}>
          <div className="max-w-2xl mx-auto text-center">
            <h2 className="font-bricolage font-black leading-tight mb-4" style={{ fontSize: "clamp(2rem, 8vw, 3rem)", color: "#0F1E3D", letterSpacing: "-0.02em" }}>
              Prêt(e) à vendre<br />en ligne ?
            </h2>
            <p className="text-sm font-medium mb-8" style={{ color: "rgba(15,30,61,0.65)" }}>
              Crée ta boutique en ligne au Sénégal.<br />C'est gratuit pour démarrer.
            </p>
            {sellerId ? (
              <Link
                href="/espace"
                className="inline-block font-bold text-base px-8 py-4 rounded-full border-[2.5px] border-ink"
                style={{ backgroundColor: "#0F1E3D", color: "#FFC83D", boxShadow: "4px 4px 0 #0F1E3D" }}
              >
                Mon espace vendeur
              </Link>
            ) : (
              <Link
                href="/inscription"
                className="inline-block font-bold text-base px-8 py-4 rounded-full border-[2.5px] border-ink"
                style={{ backgroundColor: "#0F1E3D", color: "#FFC83D", boxShadow: "4px 4px 0 #0F1E3D" }}
              >
                Créer ma boutique  C'est gratuit
              </Link>
            )}
          </div>
        </section>

        {/*  FOOTER  */}
        <footer style={{ backgroundColor: "#0F1E3D" }}>
          <div className="max-w-2xl mx-auto px-5 py-10 flex flex-col sm:flex-row items-center justify-between gap-5">
            <div className="flex items-center gap-2">
              <LogoMark size={24} />
              <Wordmark color="#fff" size={0.22} />
            </div>
            <p className="text-xs text-center" style={{ color: "rgba(255,255,255,0.25)" }}>
              © 2026 Jaaymaa. Fait au Sénégal.
            </p>
            <div className="flex gap-5 text-xs font-medium" style={{ color: "rgba(255,255,255,0.35)" }}>
              {sellerId ? (
                <Link href="/espace" className="hover:text-white transition-colors">Mon Espace</Link>
              ) : (
                <>
                  <Link href="/connexion" className="hover:text-white transition-colors">Connexion</Link>
                  <Link href="/inscription" className="hover:text-white transition-colors">Inscription</Link>
                </>
              )}
            {explorerEnabled && <Link href="/explorer" prefetch={true} className="hover:text-white transition-colors">Explorer</Link>}
            </div>
          </div>
        </footer>
      </div>

      {/* ─── DESKTOP LANDING (Identique au design jaayma-desktop.svg - 01 Accueil Jaayma) ─── */}
      <div className="hidden md:flex flex-col min-h-screen bg-[#0E7C66] text-[#0F1E3D] relative overflow-x-hidden">
        {/* Subtle geometric circle pattern background */}
        <div className="absolute inset-0 circle-grid-light opacity-[0.06] pointer-events-none" />

        {/* ─── TOP NAVBAR ─── */}
        <header className="relative z-20 w-full">
          <nav className="mx-auto flex max-w-[1280px] items-center justify-between px-12 pt-7 pb-4">
            <Link href="/" className="flex items-center gap-3 shrink-0">
              <LogoMark size={34} />
              <Wordmark color="#fff" size={0.31} />
            </Link>

            <div className="flex items-center gap-9 text-[17px] font-semibold text-white">
              {explorerEnabled && (
                <Link href="/explorer" prefetch={true} className="hover:text-[#FFC83D] transition-colors">
                  Explorer
                </Link>
              )}
              <a href="#comment-ca-marche" className="hover:text-[#FFC83D] transition-colors">
                Comment ça marche
              </a>
              <a href="#tarifs" className="hover:text-[#FFC83D] transition-colors">
                Tarifs
              </a>
            </div>

            <div className="flex items-center gap-4 shrink-0">
              {sellerId ? (
                <Link
                  href="/espace"
                  className="rounded-full border-[2.5px] border-[#0F1E3D] bg-[#FFC83D] px-6 py-2.5 text-[15px] font-bold text-[#0F1E3D] shadow-[3.5px_3.5px_0_#0F1E3D] transition-transform hover:-translate-y-0.5 active:translate-y-0"
                >
                  Mon Espace
                </Link>
              ) : (
                <Link
                  href="/connexion"
                  className="rounded-full border-[2.5px] border-[#0F1E3D] bg-[#FFC83D] px-6 py-2.5 text-[15px] font-bold text-[#0F1E3D] shadow-[3.5px_3.5px_0_#0F1E3D] transition-transform hover:-translate-y-0.5 active:translate-y-0"
                >
                  Connexion
                </Link>
              )}
            </div>
          </nav>
        </header>

        {/* ─── HERO SECTION ─── */}
        <section className="relative z-10 mx-auto flex max-w-[1280px] w-full flex-1 items-center px-12 py-8 lg:py-14">
          <div className="grid w-full grid-cols-12 items-center gap-10">
            {/* Left Column (x=64 in SVG) */}
            <div className="col-span-7">
              <h1 className="font-bricolage text-[76px] xl:text-[88px] font-black leading-[0.98] tracking-[-0.02em] text-white">
                Ta boutique,
              </h1>
              <h1 className="font-bricolage text-[76px] xl:text-[88px] font-black leading-[0.98] tracking-[-0.02em] text-[#FFC83D] mt-1">
                en un lien.
              </h1>

              <p className="mt-5 text-[22px] font-medium leading-snug text-[#D5EEE7]">
                Montre tes produits, reçois les commandes<br />et suis chaque livraison.
              </p>

              {/* 3 Neo-brutalist Feature Badges */}
              <div className="mt-8 flex flex-wrap items-center gap-3.5">
                <span className="rounded-full border-[2.5px] border-[#0F1E3D] bg-[#FFC83D] px-5 py-2.5 text-[15px] font-bold text-[#0F1E3D] shadow-[3.5px_3.5px_0_#0F1E3D]">
                  Wave et Orange Money
                </span>
                <span className="rounded-full border-[2.5px] border-[#0F1E3D] bg-[#C8265A] px-5 py-2.5 text-[15px] font-bold text-white shadow-[3.5px_3.5px_0_#0F1E3D]">
                  Suivi livraison
                </span>
                <span className="rounded-full border-[2.5px] border-[#0F1E3D] bg-[#FFFBF2] px-5 py-2.5 text-[15px] font-bold text-[#0F1E3D] shadow-[3.5px_3.5px_0_#0F1E3D]">
                  Gratuit pour démarrer
                </span>
              </div>

              {/* CTA Row */}
              <div className="mt-10 flex items-center gap-7">
                {sellerId ? (
                  <Link
                    href="/espace"
                    className="inline-flex items-center justify-center rounded-full border-[2.5px] border-[#0F1E3D] bg-[#FFC83D] px-10 py-4 font-bricolage text-[21px] font-black text-[#0F1E3D] shadow-[5px_5px_0_#0F1E3D] transition-transform hover:-translate-y-0.5 active:translate-y-0"
                  >
                    Accéder à mon espace
                  </Link>
                ) : (
                  <>
                    <Link
                      href="/inscription"
                      className="inline-flex items-center justify-center rounded-full border-[2.5px] border-[#0F1E3D] bg-[#FFC83D] px-10 py-4 font-bricolage text-[21px] font-black text-[#0F1E3D] shadow-[5px_5px_0_#0F1E3D] transition-transform hover:-translate-y-0.5 active:translate-y-0"
                    >
                      Créer ma boutique
                    </Link>
                    <Link
                      href="/connexion"
                      className="text-[17px] font-bold text-white transition-colors hover:text-[#FFC83D]"
                    >
                      Déjà un compte ? Connecte-toi
                    </Link>
                  </>
                )}
              </div>

              {/* Trust Check */}
              <div className="mt-7 flex items-center gap-2.5 text-[16px] font-semibold text-[#D5EEE7]">
                <Check size={22} className="text-[#FFC83D]" strokeWidth={3} />
                <span>2 minutes, sans carte bancaire</span>
              </div>
            </div>

            {/* Right Column: real public products from the marketplace */}
            <div className="col-span-5 flex flex-col items-center justify-center py-6">
              <div className="w-full max-w-[480px] -rotate-2 transition-transform hover:rotate-0 duration-300">
                <TicketCard
                  bg="#FFFBF2"
                  shadowOffset={5}
                  roundedTop="rounded-t-[26px]"
                  teethHeight={16}
                  className="w-full"
                >
                  <div className="p-7">
                    <h2 className="font-bricolage text-[32px] font-black leading-tight text-[#0F1E3D]">
                      Produits à découvrir
                    </h2>
                    <p className="mt-1 truncate text-[15px] font-bold text-[#0E7C66]">
                      Les produits publiés par les boutiques Jaaymaa
                    </p>

                    <div className="mt-6 grid grid-cols-3 gap-3.5">
                      {showcaseProducts.map(({ product, shop, imageUrl }, index) => (
                        <Link
                          key={product.id}
                          href={`/${shop.slug}?product=${encodeURIComponent(product.id)}`}
                          className="group min-w-0"
                        >
                          <div className="overflow-hidden rounded-[18px] border-[1.5px] border-[#0F1E3D]/15 bg-white transition-transform group-hover:-translate-y-1">
                            <ProductImageFrame
                              imageUrl={imageUrl}
                              alt={product.name}
                              wax={WAX_PATTERNS[index % WAX_PATTERNS.length]}
                              height={112}
                              loading={index === 0 ? "eager" : "lazy"}
                              fetchPriority={index === 0 ? "high" : "auto"}
                              desktopClean
                            />
                          </div>
                          <p className="mt-2 truncate text-[13px] font-bold text-[#0F1E3D]">{product.name}</p>
                          <PriceDisplay amount={product.price} className="text-[13px] font-black text-[#C8265A]" />
                          <p className="truncate text-[10px] font-medium text-[#5B6785]">{shop.name}</p>
                        </Link>
                      ))}
                      {showcaseProducts.length === 0 && (
                        <p className="col-span-3 rounded-2xl bg-[#F5F0E6] px-4 py-8 text-center text-sm font-medium text-[#5B6785]">
                          Les produits apparaîtront ici dès qu’une boutique en publiera.
                        </p>
                      )}
                    </div>
                  </div>
                </TicketCard>
              </div>

              {/* Compact shop card backed by the same public catalog */}
              <div className="w-full max-w-[380px] mt-4 self-end rotate-2 transition-transform hover:rotate-0 duration-300">
                <TicketCard
                  bg="#FFFBF2"
                  shadowOffset={5}
                  roundedTop="rounded-t-[20px]"
                  teethHeight={14}
                  className="w-full"
                >
                  {showcaseShop ? (
                    <Link href={`/${showcaseShop.slug}`} className="flex items-center justify-between gap-4 p-4">
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-[2px] border-[#0F1E3D]/15 bg-[#FFC83D] font-bricolage text-base font-black text-[#0F1E3D]">
                          {showcaseShop.name.slice(0, 2).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <p className="truncate font-bricolage text-[17px] font-black leading-tight text-[#0F1E3D]">{showcaseShop.name}</p>
                          <p className="truncate text-[12px] font-medium text-[#5B6785]">
                            {[showcaseShop.category, showcaseShop.area || showcaseShop.quartier].filter(Boolean).join(" · ")}
                          </p>
                        </div>
                      </div>
                      <span className="shrink-0 rounded-full bg-[#0E7C66] px-4 py-2 text-xs font-black text-white">Visiter</span>
                    </Link>
                  ) : (
                    <div className="p-4 text-sm font-medium text-[#5B6785]">Les boutiques Jaaymaa à découvrir.</div>
                  )}
                </TicketCard>
              </div>
            </div>
          </div>
        </section>

        {/* ─── BOTTOM WAX BORDER STRIP (from SVG) ─── */}
        <div className="relative z-20 w-full h-6 wax-losange border-t-[3px] border-[#0F1E3D]" />

        {/* ─── EXPLORER SECTION DESKTOP (présente sur mobile, ajoutée sur desktop) ─── */}
        {explorerEnabled && (
          <section className="relative z-10 border-b-[3px] border-[#0F1E3D] bg-[#FFFBF2] px-6 py-14 sm:px-10 lg:px-12 lg:py-16 xl:py-20">
            <div className="mx-auto grid max-w-[1280px] grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-12 xl:gap-20">
              <div className="lg:col-span-6">
                <p className="text-xs font-black uppercase tracking-[0.18em] text-[#C8265A]">
                  Pour les acheteurs <span className="ml-2 text-[#0E7C66]">/ Le marché Jaaymaa</span>
                </p>
                <h2 className="mt-4 max-w-xl font-bricolage text-4xl font-black leading-[1.04] tracking-tight text-[#0F1E3D] sm:text-5xl xl:text-6xl">
                  Ce que tu veux,<br />livré chez toi.
                </h2>
                <p className="mt-5 max-w-xl text-base font-medium leading-7 text-[#5B6785] xl:text-lg">
                  Découvre des boutiques sénégalaises — mode, beauté, maison — et commande directement auprès de vendeurs passionnés.
                </p>
                <div className="mt-7">
                  <Link
                    href="/explorer"
                    prefetch={true}
                    className="group inline-flex items-center gap-3 rounded-full border-[2.5px] border-[#0F1E3D] bg-[#0F1E3D] px-7 py-3.5 font-bricolage text-base font-black text-[#FFC83D] shadow-[4px_4px_0_#FFC83D] transition-transform hover:-translate-y-0.5"
                  >
                    Explorer les boutiques <ArrowRight size={18} className="transition-transform group-hover:translate-x-1" />
                  </Link>
                </div>
                <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-bold text-[#5B6785]">
                  <span className="inline-flex items-center gap-2"><span className="h-2 w-2 rounded-full bg-[#0E7C66]" />Mode</span>
                  <span className="inline-flex items-center gap-2"><span className="h-2 w-2 rounded-full bg-[#C8265A]" />Beauté</span>
                  <span className="inline-flex items-center gap-2"><span className="h-2 w-2 rounded-full bg-[#FFC83D]" />Maison</span>
                </div>
              </div>

              <div className="lg:col-span-6 lg:pl-4">
                <div className="mx-auto w-full max-w-[470px]">
                  <div className="mb-3 flex items-center justify-between px-1 text-[11px] font-black uppercase tracking-[0.16em] text-[#5B6785]">
                    <span>Un aperçu du marché</span>
                    <span className="rounded-full bg-[#0E7C66]/10 px-3 py-1 text-[#0E7C66]">Sénégal</span>
                  </div>
                  <TicketCard className="overflow-visible" bg="#FFFFFF" shadowOffset={5} teethHeight={14}>
                    <div className="p-5 sm:p-6">
                      <div className="flex items-center justify-between gap-3 border-b border-[#0F1E3D]/10 pb-4">
                        <div className="flex min-w-0 items-center gap-3">
                          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-2 border-[#0F1E3D] bg-[#FFC83D] font-bricolage text-sm font-black text-[#0F1E3D]">
                            {marketShop?.name.slice(0, 2).toUpperCase() ?? "JM"}
                          </div>
                          <div className="min-w-0">
                            <p className="truncate font-bricolage text-base font-black text-[#0F1E3D]">{marketShop?.name ?? "Produits des boutiques locales"}</p>
                            <p className="mt-0.5 truncate text-xs font-medium text-[#5B6785]">
                              {marketShop
                                ? [marketShop.category, marketShop.area || marketShop.quartier].filter(Boolean).join(" · ")
                                : "Produits publiés par les boutiques"}
                            </p>
                          </div>
                        </div>
                        <span className="shrink-0 rounded-full bg-[#0E7C66]/10 px-2.5 py-1 text-xs font-black text-[#0E7C66]">
                          {marketPreview.length} article{marketPreview.length > 1 ? "s" : ""}
                        </span>
                      </div>
                      <div className="mt-4 grid grid-cols-3 gap-3">
                        {marketPreview.map(({ product, shop, imageUrl }, index) => (
                          <Link
                            key={product.id}
                            href={`/${shop.slug}?product=${encodeURIComponent(product.id)}`}
                            className="group min-w-0"
                          >
                            <div className="overflow-hidden rounded-2xl border border-[#0F1E3D]/15 bg-white transition-transform group-hover:-translate-y-0.5">
                              <ProductImageFrame
                                imageUrl={imageUrl}
                                alt={product.name}
                                wax={WAX_PATTERNS[index % WAX_PATTERNS.length]}
                                height={104}
                                loading="lazy"
                                desktopClean
                              />
                            </div>
                            <p className="mt-2 truncate text-xs font-bold text-[#0F1E3D]">{product.name}</p>
                            <PriceDisplay amount={product.price} className="text-[11px] font-black text-[#C8265A]" />
                            <p className="truncate text-[10px] font-medium text-[#5B6785]">{shop.name}</p>
                          </Link>
                        ))}
                        {marketPreview.length === 0 && (
                          <p className="col-span-3 rounded-2xl bg-[#F5F0E6] px-4 py-8 text-center text-sm font-medium text-[#5B6785]">
                            Les produits publiés apparaîtront dans cet aperçu.
                          </p>
                        )}
                      </div>
                    </div>
                  </TicketCard>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* ─── FONCTIONNALITÉS VENDEURS DESKTOP (présentes sur mobile, ajoutées sur desktop) ─── */}
        <section className="relative z-10 border-b-[3px] border-[#0F1E3D] bg-[#0F1E3D] px-6 py-14 text-white sm:px-10 lg:px-12 lg:py-16 xl:py-20">
          <div className="mx-auto grid max-w-[1280px] grid-cols-1 items-start gap-9 lg:grid-cols-12 lg:gap-12">
            <div className="lg:col-span-4 lg:pt-2">
              <p className="text-xs font-black uppercase tracking-[0.18em] text-[#FFC83D]">Pour les vendeurs</p>
              <h2 className="mt-4 max-w-md font-bricolage text-4xl font-black leading-[1.04] tracking-tight text-white sm:text-5xl">
                Simple, puissant, sénégalais.
              </h2>
              <p className="mt-4 max-w-md text-base font-medium leading-7 text-[#B6C0D9] xl:text-lg">
                Tout ce qu’il te faut pour vendre en ligne sans friction ni complications.
              </p>
              <div className="mt-7 flex items-center gap-3 text-sm font-bold text-white/80">
                <span className="flex h-9 w-9 items-center justify-center rounded-full border border-white/20 bg-white/5 text-[#FFC83D]">
                  <Check size={17} strokeWidth={3} />
                </span>
                Une boutique prête à partager
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-8 lg:gap-5">
              {[
                { num: "01", title: "Prêt en 2 minutes", desc: "Nom, produits, lien. Aucune compétence technique requise.", accent: false, icon: Clock3 },
                { num: "02", title: "Pensé pour mobile", desc: "Partage ton lien sur WhatsApp. Tes clients commandent depuis leur téléphone.", accent: false, icon: Smartphone },
                { num: "03", title: "Paiement à ta façon", desc: "Wave, Orange Money, espèces. Tu choisis ce qui marche pour toi.", accent: true, icon: CreditCard },
                { num: "04", title: "Suivi en temps réel", desc: "Chaque commande arrive instantanément. Gère tout depuis un écran.", accent: false, icon: BellRing },
              ].map((f) => (
                <div
                  key={f.num}
                  className="group relative flex min-h-[220px] flex-col justify-between overflow-hidden rounded-[24px] border-2 p-6 transition-transform duration-200 hover:-translate-y-1 xl:p-7"
                  style={{
                    backgroundColor: f.accent ? "#FFC83D" : "rgba(255,255,255,0.045)",
                    borderColor: f.accent ? "#FFC83D" : "rgba(255,255,255,0.14)",
                    boxShadow: f.accent ? "4px 4px 0 #C8265A" : undefined,
                  }}
                >
                  <div className="flex items-center justify-between">
                    <span className="flex h-11 w-11 items-center justify-center rounded-2xl border-2 border-current/10 bg-black/[0.04]" style={{ color: f.accent ? "#0F1E3D" : "#FFC83D" }}>
                      <f.icon size={21} strokeWidth={2.4} />
                    </span>
                    <span className="font-bricolage text-sm font-black tracking-[0.14em]" style={{ color: f.accent ? "rgba(15,30,61,0.55)" : "rgba(255,255,255,0.38)" }}>{f.num} / 04</span>
                  </div>
                  <div>
                    <h3 className="mb-2 mt-7 font-bricolage text-lg font-black text-white xl:text-xl" style={{ color: f.accent ? "#0F1E3D" : "#fff" }}>
                      {f.title}
                    </h3>
                    <p className="max-w-sm text-sm font-medium leading-6" style={{ color: f.accent ? "rgba(15,30,61,0.75)" : "#B6C0D9" }}>
                      {f.desc}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ─── COMMENT ÇA MARCHE ─── */}
        <section id="comment-ca-marche" className="relative z-10 border-b border-[#0F1E3D]/10 bg-[#FFFBF2] px-6 py-12 sm:px-10 lg:px-12 lg:py-14">
          <div className="mx-auto max-w-[1280px]">
            <div className="grid gap-4 lg:grid-cols-[1fr_0.65fr] lg:items-end">
              <div>
                <p className="text-xs font-black uppercase tracking-[0.16em] text-[#C8265A]">Simple &amp; rapide</p>
                <h2 className="mt-2 font-bricolage text-3xl font-black tracking-tight text-[#0F1E3D] sm:text-4xl xl:text-[42px]">
                  Ta boutique, en trois étapes.
                </h2>
              </div>
              <p className="max-w-lg text-sm font-medium leading-6 text-[#5B6785] sm:text-base lg:justify-self-end">
                Du premier produit à la première commande, tout se passe au même endroit.
              </p>
            </div>

            <div className="mt-8 grid grid-cols-1 gap-7 border-t border-[#0F1E3D]/12 pt-7 sm:grid-cols-3 sm:gap-0">
              {[
                {
                  step: "01",
                  title: "Crée ta boutique",
                  desc: "Choisis ton nom, configure ta boutique et récupère ton lien à partager.",
                },
                {
                  step: "02",
                  title: "Ajoute tes produits",
                  desc: "Publie tes photos, tes prix et les détails utiles à tes clients.",
                },
                {
                  step: "03",
                  title: "Reçois les commandes",
                  desc: "Partage ton lien et retrouve les commandes dans ton espace vendeur.",
                },
              ].map((item) => (
                <div
                  key={item.step}
                  className="sm:border-l sm:border-[#0F1E3D]/12 sm:px-7 sm:first:border-l-0 sm:first:pl-0 sm:last:pr-0"
                >
                  <div className="flex items-center gap-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#FFC83D] font-bricolage text-sm font-black text-[#0F1E3D]">
                      {item.step}
                    </span>
                  </div>
                  <h3 className="mt-4 font-bricolage text-lg font-black text-[#0F1E3D] xl:text-xl">
                      {item.title}
                  </h3>
                  <p className="mt-2 max-w-sm text-sm font-medium leading-6 text-[#5B6785]">
                      {item.desc}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ─── TARIFS ─── */}
        <section id="tarifs" className="relative z-10 border-b-[3px] border-[#0F1E3D] bg-[#0F1E3D] px-6 py-14 text-white sm:px-10 lg:px-12 lg:py-16 xl:py-20">
          <div className="mx-auto max-w-[1280px]">
            <div className="text-center max-w-2xl mx-auto">
              <span className="inline-block rounded-full border-2 border-[#0F1E3D] bg-[#FFC83D] px-4 py-1 text-xs font-black uppercase tracking-[0.16em] text-[#0F1E3D]">
                Tarification transparente
              </span>
              <h2 className="mt-4 font-bricolage text-4xl font-black leading-[1.04] tracking-tight text-white sm:text-5xl">
                Commence gratuitement, passe à Pro ou Pro+.
              </h2>
              <p className="mx-auto mt-4 max-w-xl text-sm font-medium leading-6 text-[#B6C0D9] sm:text-base">
                Choisis la formule qui accompagne ta boutique, au rythme qui te convient.
              </p>
            </div>

            <div className="mx-auto mt-9 grid max-w-6xl grid-cols-1 gap-5 sm:mt-11 lg:grid-cols-3 lg:gap-6">
              {/* Gratuit */}
              <div className="flex flex-col rounded-[28px] border-[2.5px] border-[#0F1E3D] bg-[#FFFBF2] p-6 text-[#0F1E3D] shadow-[5px_5px_0_#FFC83D] sm:p-7">
                <span className="rounded-full border-2 border-[#0F1E3D] bg-[#FFFBF2] px-3 py-1 text-xs font-black text-[#0F1E3D]">
                  Plan Gratuit
                </span>
                <p className="mt-5 font-bricolage text-4xl font-black">0 FCFA</p>
                <p className="text-sm font-semibold text-[#5B6785]">Pour toujours, sans engagement</p>
                <ul className="mt-6 space-y-3 text-sm font-bold text-[#0F1E3D]">
                  <li className="flex items-center gap-2"><Check size={18} className="shrink-0 text-[#0E7C66]" strokeWidth={3} /> Jusqu'à 10 produits en ligne</li>
                  <li className="flex items-center gap-2"><Check size={18} className="shrink-0 text-[#0E7C66]" strokeWidth={3} /> 1 photo par produit</li>
                </ul>
                <Link
                  href="/inscription"
                  className="mt-8 block w-full text-center rounded-full border-[2.5px] border-[#0F1E3D] bg-[#FFC83D] py-3.5 font-bold text-sm text-[#0F1E3D] shadow-[3px_3px_0_#0F1E3D] transition-transform hover:-translate-y-0.5 lg:mt-auto"
                >
                  Démarrer gratuitement
                </Link>
              </div>

              {/* Pro */}
              <div className="flex flex-col rounded-[28px] border-[2.5px] border-[#FFC83D] bg-[#101B3D] p-6 text-white shadow-[5px_5px_0_#FFC83D] sm:p-7">
                <div className="flex items-center justify-between">
                  <span className="rounded-full border-2 border-[#0F1E3D] bg-[#FFC83D] px-3 py-1 text-xs font-black text-[#0F1E3D]">
                    Plan Pro
                  </span>
                  <span className="text-xs font-bold text-[#FFC83D]">Populaire</span>
                </div>
                <p className="mt-5 font-bricolage text-3xl font-black leading-tight text-[#FFC83D] sm:text-4xl">{subscriptionPrices ? formatFcfa(subscriptionPrices.proPriceXof) : "Tarif indisponible"} {subscriptionPrices && <span className="text-sm font-medium text-[#9AA6C6]">/ mois</span>}</p>
                <p className="text-sm font-semibold text-[#9AA6C6]">Pour les boutiques en pleine croissance</p>
                <ul className="mt-6 space-y-3 text-sm font-semibold text-white">
                  <li className="flex items-center gap-2"><Check size={18} className="shrink-0 text-[#FFC83D]" strokeWidth={3} /> Jusqu'à 75 produits en ligne</li>
                  <li className="flex items-center gap-2"><Check size={18} className="shrink-0 text-[#FFC83D]" strokeWidth={3} /> Jusqu'à 3 photos par produit</li>
                  <li className="flex items-center gap-2"><Check size={18} className="shrink-0 text-[#FFC83D]" strokeWidth={3} /> Badge boutique vérifiée</li>
                  <li className="flex items-center gap-2"><Check size={18} className="shrink-0 text-[#FFC83D]" strokeWidth={3} /> Pixels Meta/TikTok et catalogue XML</li>
                </ul>
                <Link
                  href="/inscription"
                  className="mt-8 block w-full text-center rounded-full border-[2.5px] border-[#0F1E3D] bg-[#FFC83D] py-3.5 font-bold text-sm text-[#0F1E3D] shadow-[3px_3px_0_#0F1E3D] transition-transform hover:-translate-y-0.5 lg:mt-auto"
                >
                  Passer à Pro
                </Link>
              </div>

              {/* Pro+ */}
              <div className="flex flex-col rounded-[28px] border-[2.5px] border-[#FFC83D] bg-[#0E7C66] p-6 text-white shadow-[5px_5px_0_#FFC83D] sm:p-7">
                <div className="flex items-center justify-between gap-3">
                  <span className="rounded-full border-2 border-[#0F1E3D] bg-[#FFC83D] px-3 py-1 text-xs font-black text-[#0F1E3D]">
                    Plan Pro+
                  </span>
                  <span className="text-xs font-bold text-[#FFDF80]">Le plus complet</span>
                </div>
                <p className="mt-5 font-bricolage text-3xl font-black leading-tight text-[#FFDF80] sm:text-4xl">{subscriptionPrices ? formatFcfa(subscriptionPrices.proPlusPriceXof) : "Tarif indisponible"} {subscriptionPrices && <span className="text-sm font-medium text-white/70">/ mois</span>}</p>
                <p className="text-sm font-semibold text-white/75">Pour les boutiques qui accélèrent</p>
                <ul className="mt-6 space-y-3 text-sm font-semibold text-white">
                  <li className="flex items-center gap-2"><Check size={18} className="shrink-0 text-[#FFDF80]" strokeWidth={3} /> Jusqu'à 150 produits en ligne</li>
                  <li className="flex items-center gap-2"><Check size={18} className="shrink-0 text-[#FFDF80]" strokeWidth={3} /> Jusqu'à 5 photos et 1 vidéo par produit</li>
                  <li className="flex items-center gap-2"><Check size={18} className="shrink-0 text-[#FFDF80]" strokeWidth={3} /> Badge Pro+ et mise en avant dans Explorer</li>
                  <li className="flex items-center gap-2"><Check size={18} className="shrink-0 text-[#FFDF80]" strokeWidth={3} /> Pixels Meta/TikTok et catalogue XML</li>
                </ul>
                <Link
                  href="/inscription"
                  className="mt-8 block w-full text-center rounded-full border-[2.5px] border-[#0F1E3D] bg-[#FFC83D] py-3.5 font-bold text-sm text-[#0F1E3D] shadow-[3px_3px_0_#0F1E3D] transition-transform hover:-translate-y-0.5 lg:mt-auto"
                >
                  Passer à Pro+
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* ─── CTA FINAL (présente sur mobile, ajoutée sur desktop) ─── */}
        <section className="relative z-10 border-b-[3px] border-[#0F1E3D] bg-[#FFC83D] px-6 py-14 sm:px-10 lg:px-12 lg:py-16 xl:py-20">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="font-bricolage text-4xl lg:text-5xl font-black text-[#0F1E3D] tracking-tight leading-tight">
              Prêt(e) à vendre<br />en ligne ?
            </h2>
            <p className="mt-4 text-lg font-medium text-[#0F1E3D]/80">
              Crée ta boutique en ligne au Sénégal. C&apos;est gratuit pour démarrer.
            </p>
            <div className="mt-8">
              {sellerId ? (
                <Link
                  href="/espace"
                  className="inline-block rounded-full border-[2.5px] border-[#0F1E3D] bg-[#0F1E3D] px-10 py-4 font-bricolage text-[20px] font-black text-[#FFC83D] shadow-[5px_5px_0_#0F1E3D] transition-transform hover:-translate-y-0.5"
                >
                  Mon espace vendeur
                </Link>
              ) : (
                <Link
                  href="/inscription"
                  className="inline-block rounded-full border-[2.5px] border-[#0F1E3D] bg-[#0F1E3D] px-10 py-4 font-bricolage text-[20px] font-black text-[#FFC83D] shadow-[5px_5px_0_#0F1E3D] transition-transform hover:-translate-y-0.5"
                >
                  Créer ma boutique — C&apos;est gratuit
                </Link>
              )}
            </div>
          </div>
        </section>

        {/* Footer */}
        <footer className="relative z-10 bg-[#0A1530] px-6 py-9 text-white sm:px-10 lg:px-12">
          <div className="mx-auto flex max-w-[1280px] flex-col items-center justify-between gap-5 text-center xl:flex-row xl:text-left">
            <div className="flex items-center gap-3">
              <LogoMark size={28} />
              <Wordmark color="#fff" size={0.25} />
            </div>
            <p className="text-xs text-[#9AA6C6]">
              © 2026 Jaayma. Tous droits réservés. Fait avec passion au Sénégal.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-sm font-semibold text-[#9AA6C6]">
              {explorerEnabled && <Link href="/explorer" className="hover:text-white transition-colors">Explorer</Link>}
              <Link href="/connexion" className="hover:text-white transition-colors">Connexion</Link>
              <Link href="/inscription" className="hover:text-white transition-colors">Inscription</Link>
            </div>
          </div>
        </footer>
      </div>
    </>
  );
}
