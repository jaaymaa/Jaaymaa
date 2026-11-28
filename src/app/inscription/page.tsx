"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { JaaymaLoader } from "@/components/JaaymaLoader";
import { registerSeller } from "../actions/auth";
import { trackAnalyticsEvent } from "@/lib/analytics";
import { suggestSlug } from "@/lib/slug";
import { Check } from "lucide-react";

function JaaymaLogoDark() {
  return (
    <div className="inline-flex items-center gap-2.5">
      <div className="w-9 h-9 rounded-xl bg-[#0F1E3D] flex items-center justify-center border-2 border-[#0F1E3D]">
        <span className="font-bricolage text-2xl font-black text-[#FFC83D] leading-none">j</span>
      </div>
      <span className="font-bricolage text-2xl font-black tracking-tight text-[#0F1E3D]">jaayma</span>
    </div>
  );
}

export default function InscriptionPage() {
  const router = useRouter();
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [shopName, setShopName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isPending, startTransition] = useTransition();
  const signupTracked = useRef(false);

  const isLoading = isSubmitting || isPending;
  const currentSlug = shopName.trim() ? suggestSlug(shopName) : "awa-couture";

  useEffect(() => {
    router.prefetch("/espace");
  }, [router]);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (isLoading) return;

    setError(null);
    setIsSubmitting(true);

    const formData = new FormData();
    formData.append("phone", phone);
    formData.append("password", password);
    if (shopName.trim()) {
      formData.append("shopName", shopName.trim());
      formData.append("slug", currentSlug);
    }

    try {
      const res = await registerSeller(null, formData);
      if (res?.error) {
        setError(res.error);
        setIsSubmitting(false);
        return;
      }

      if (res?.success) {
        if (!signupTracked.current) {
          signupTracked.current = true;
          trackAnalyticsEvent("sign_up", { method: "phone" });
        }
        startTransition(() => {
          router.push("/espace");
          router.refresh();
        });
      } else {
        setIsSubmitting(false);
      }
    } catch {
      setError("Une erreur inattendue est survenue lors de l'inscription.");
      setIsSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen w-full selection:bg-[#0F1E3D] selection:text-[#FFC83D]">
      {/* ═════════════════════════════════════════════════════════════════
          VUE MOBILE ULTRA-FIDÈLE (Écran 08 Maquette - Plein écran Jaune)
          ═════════════════════════════════════════════════════════════════ */}
      <div className="lg:hidden min-h-screen bg-[#FFC83D] flex flex-col justify-between px-5 pt-6 pb-8 min-[400px]:px-6">
        <div className="w-full max-w-[344px] min-[400px]:max-w-[380px] sm:max-w-[420px] mx-auto flex-1 flex flex-col justify-between">
          {/* Header Mobile avec bouton retour circulaire blanc */}
          <div className="flex items-center justify-between mb-6">
            <Link
              href="/"
              className="w-9 h-9 rounded-full bg-white border-2 border-[#0F1E3D] flex items-center justify-center shadow-[2px_2px_0_#0F1E3D] active:scale-90 transition-transform"
              aria-label="Retour à l'accueil"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#0F1E3D" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
                <path d="M15 5l-7 7 7 7" />
              </svg>
            </Link>
            <Link href="/" className="active:scale-95 transition-transform">
              <JaaymaLogoDark />
            </Link>
          </div>

          {/* Titre & Sous-titre Écran 08 */}
          <div>
            <h1 className="font-bricolage font-black text-[#0F1E3D] text-[34px] min-[360px]:text-[38px] leading-[1.02] tracking-tight">
              Crée ta boutique
            </h1>
            <p className="text-[15px] font-medium text-[#0F1E3D] mt-1.5 mb-6">
              2 minutes, sans carte bancaire.
            </p>

            {/* Formulaire Écran 08 posé directement sur fond jaune */}
            <form onSubmit={handleSubmit} className="space-y-3.5">
              {/* Numéro de téléphone */}
              <div>
                <label className="block text-[12.5px] font-semibold text-[#5A4200] mb-1">
                  Numéro de téléphone
                </label>
                <div className="relative">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 text-sm font-bold text-[#0F1E3D]">
                    +221
                  </span>
                  <input
                    name="phone"
                    type="tel"
                    autoComplete="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    disabled={isLoading}
                    placeholder="77 123 45 67"
                    className="w-full pl-16 pr-4 py-3 rounded-2xl text-[15px] font-semibold outline-none border-[2.5px] border-[#0F1E3D] bg-white text-[#0F1E3D] shadow-[2px_2px_0_#0F1E3D] focus:border-[#0F1E3D] transition-all"
                  />
                </div>
              </div>

              {/* Mot de passe */}
              <div>
                <label className="block text-[12.5px] font-semibold text-[#5A4200] mb-1">
                  Mot de passe
                </label>
                <input
                  name="password"
                  type="password"
                  autoComplete="new-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={isLoading}
                  placeholder="••••••••"
                  className="w-full px-4 py-3 rounded-2xl text-[15px] font-semibold outline-none border-[2.5px] border-[#0F1E3D] bg-white text-[#0F1E3D] shadow-[2px_2px_0_#0F1E3D] focus:border-[#0F1E3D] transition-all"
                />
              </div>

              {/* Nom de ta boutique */}
              <div>
                <label className="block text-[12.5px] font-semibold text-[#5A4200] mb-1">
                  Nom de ta boutique
                </label>
                <input
                  name="shopName"
                  type="text"
                  required
                  value={shopName}
                  onChange={(e) => setShopName(e.target.value)}
                  disabled={isLoading}
                  placeholder="Awa Couture"
                  className="w-full px-4 py-3 rounded-2xl text-[15px] font-semibold outline-none border-[2.5px] border-[#0F1E3D] bg-white text-[#0F1E3D] shadow-[2px_2px_0_#0F1E3D] focus:border-[#0F1E3D] transition-all"
                />
              </div>

              {/* Ton lien */}
              <div>
                <label className="block text-[12.5px] font-semibold text-[#5A4200] mb-1">
                  Ton lien
                </label>
                <div className="w-full px-4 py-3 rounded-2xl text-[15px] font-semibold border-[2.5px] border-[#0F1E3D] bg-white text-[#0F1E3D] shadow-[2px_2px_0_#0F1E3D] flex items-center select-all overflow-hidden text-ellipsis whitespace-nowrap">
                  <span className="text-[#5B6785]">jaayma.sn/</span>
                  <span className="font-bold text-[#0F1E3D]">{currentSlug}</span>
                </div>
              </div>

              {error && (
                <div className="p-3 rounded-xl border-2 border-[#C8265A] bg-[#C8265A]/15 text-[#8A163B] text-sm font-semibold">
                  {error}
                </div>
              )}

              {/* Bouton Sombre Écran 08 (Fond #0F1E3D + Texte #FFC83D) */}
              <div className="pt-2">
                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full py-3.5 sm:py-4 rounded-full font-bricolage font-black text-base sm:text-lg text-[#FFC83D] bg-[#0F1E3D] border-[2.5px] border-[#0F1E3D] shadow-[4px_4px_0_#0F1E3D] hover:-translate-y-0.5 active:translate-y-0 transition-all flex items-center justify-center gap-2 disabled:opacity-75"
                >
                  {isLoading ? (
                    <>
                      <JaaymaLoader size={24} variant="mini-ink" />
                      <span>Création de ta boutique…</span>
                    </>
                  ) : (
                    "Créer ma boutique"
                  )}
                </button>
              </div>
            </form>
          </div>

          {/* Lien connexion mobile */}
          <div className="mt-6 text-center">
            <Link
              href="/connexion"
              className="text-[13.5px] font-bold text-[#0F1E3D] hover:underline underline-offset-4 transition-colors"
            >
              Déjà inscrit ? Connecte-toi
            </Link>
          </div>
        </div>
      </div>

      {/* ═════════════════════════════════════════════════════════════════
          VUE DESKTOP (Split 2 colonnes Héro Jaune + Formulaire Nuit)
          ═════════════════════════════════════════════════════════════════ */}
      <div className="hidden lg:grid lg:min-h-screen lg:grid-cols-[53fr_47fr]">
        {/* Colonne gauche Jaune */}
        <div className="bg-[#FFC83D] relative overflow-hidden flex flex-col justify-between p-12 xl:p-16">
          {/* Header Desktop */}
          <div className="flex items-center justify-between">
            <Link href="/" className="active:scale-95 transition-transform">
              <JaaymaLogoDark />
            </Link>
            <Link
              href="/"
              className="text-xs font-bold uppercase tracking-wider text-[#0F1E3D]/75 hover:text-[#0F1E3D] transition-colors"
            >
              ← Accueil
            </Link>
          </div>

          {/* Héro Typo Desktop */}
          <div className="my-auto max-w-xl">
            <h1 className="font-bricolage font-black text-[#0F1E3D] text-[clamp(2.8rem,4.8vw,4.25rem)] leading-[0.94] tracking-[-0.02em]">
              Crée ta<br />boutique.
            </h1>
            <svg viewBox="0 0 440 24" className="w-[320px] xl:w-[420px] h-6 mt-2 mb-5" fill="none">
              <path d="M4 16Q48 0 92 16T180 16T268 16T356 16T436 16" stroke="#C8265A" strokeWidth="7" strokeLinecap="round" />
            </svg>
            <p className="font-bricolage text-xl xl:text-2xl font-bold text-[#0F1E3D] mb-8">
              2 minutes, sans carte bancaire.
            </p>

            <div className="space-y-4 xl:space-y-5">
              <div className="flex items-center gap-3.5">
                <span className="w-8 h-8 rounded-full bg-[#0F1E3D] flex items-center justify-center shrink-0">
                  <Check className="w-4 h-4 text-[#FFC83D] stroke-[3]" />
                </span>
                <span className="text-lg xl:text-[19px] font-bold text-[#0F1E3D]">
                  Ton lien jaayma.sn à partager
                </span>
              </div>

              <div className="flex items-center gap-3.5">
                <span className="w-8 h-8 rounded-full bg-[#0F1E3D] flex items-center justify-center shrink-0">
                  <Check className="w-4 h-4 text-[#FFC83D] stroke-[3]" />
                </span>
                <span className="text-lg xl:text-[19px] font-bold text-[#0F1E3D]">
                  Commandes reçues sur WhatsApp
                </span>
              </div>

              <div className="flex items-center gap-3.5">
                <span className="w-8 h-8 rounded-full bg-[#0F1E3D] flex items-center justify-center shrink-0">
                  <Check className="w-4 h-4 text-[#FFC83D] stroke-[3]" />
                </span>
                <span className="text-lg xl:text-[19px] font-bold text-[#0F1E3D]">
                  Wave et Orange Money
                </span>
              </div>
            </div>
          </div>

          <div />
        </div>

        {/* Colonne droite Nuit */}
        <div className="bg-[#0F1E3D] flex flex-col justify-center px-12 xl:px-20 py-12">
          <div className="w-full max-w-[464px] mx-auto">
            <div className="mb-6">
              <span className="text-sm font-extrabold uppercase tracking-[0.12em] text-[#FFC83D]">
                Inscription
              </span>
              <h2 className="font-bricolage text-3xl xl:text-[34px] font-black text-white leading-tight mt-1">
                Bienvenue chez Jaayma
              </h2>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs sm:text-sm font-semibold text-[#9AA6C6] mb-1.5">
                  Numéro de téléphone
                </label>
                <div className="relative">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 text-sm sm:text-base font-bold text-[#0F1E3D]">
                    +221
                  </span>
                  <input
                    name="phone"
                    type="tel"
                    autoComplete="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    disabled={isLoading}
                    placeholder="77 123 45 67"
                    className="w-full pl-16 pr-4 py-3.5 rounded-2xl text-base font-semibold outline-none border-[2.5px] border-[#0F1E3D] bg-[#FFFBF2] text-[#0F1E3D] shadow-[3px_3px_0_#0A1530] focus:border-[#FFC83D] transition-all"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs sm:text-sm font-semibold text-[#9AA6C6] mb-1.5">
                  Mot de passe
                </label>
                <input
                  name="password"
                  type="password"
                  autoComplete="new-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={isLoading}
                  placeholder="••••••••"
                  className="w-full px-4 py-3.5 rounded-2xl text-base font-semibold outline-none border-[2.5px] border-[#0F1E3D] bg-[#FFFBF2] text-[#0F1E3D] shadow-[3px_3px_0_#0A1530] focus:border-[#FFC83D] transition-all"
                />
              </div>

              <div>
                <label className="block text-xs sm:text-sm font-semibold text-[#9AA6C6] mb-1.5">
                  Nom de la boutique
                </label>
                <input
                  name="shopName"
                  type="text"
                  required
                  value={shopName}
                  onChange={(e) => setShopName(e.target.value)}
                  disabled={isLoading}
                  placeholder="Awa Couture"
                  className="w-full px-4 py-3.5 rounded-2xl text-base font-semibold outline-none border-[2.5px] border-[#0F1E3D] bg-[#FFFBF2] text-[#0F1E3D] shadow-[3px_3px_0_#0A1530] focus:border-[#FFC83D] transition-all"
                />
              </div>

              <div>
                <label className="block text-xs sm:text-sm font-semibold text-[#9AA6C6] mb-1.5">
                  Ton lien
                </label>
                <div className="w-full px-4 py-3.5 rounded-2xl text-base font-semibold border-[2.5px] border-[#0F1E3D] bg-[#FFFBF2] text-[#0F1E3D] shadow-[3px_3px_0_#0A1530] flex items-center select-all overflow-hidden text-ellipsis whitespace-nowrap">
                  <span className="text-[#5B6785]">jaayma.sn/</span>
                  <span className="font-bold text-[#0F1E3D]">{currentSlug}</span>
                </div>
              </div>

              {error && (
                <div className="p-3.5 rounded-xl border-2 border-[#C8265A] bg-[#C8265A]/20 text-[#FF85A5] text-sm font-semibold">
                  {error}
                </div>
              )}

              <div className="pt-3">
                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full py-4 px-6 rounded-full font-bricolage font-black text-lg sm:text-xl text-[#0F1E3D] bg-[#FFC83D] border-[2.5px] border-[#0F1E3D] shadow-[4px_4px_0_#0A1530] hover:-translate-y-0.5 active:translate-y-0 transition-all flex items-center justify-center gap-2 disabled:opacity-75"
                >
                  {isLoading ? (
                    <>
                      <JaaymaLoader size={26} />
                      <span>Création de ta boutique…</span>
                    </>
                  ) : (
                    "Créer ma boutique"
                  )}
                </button>
              </div>
            </form>

            <p className="text-center text-sm sm:text-base font-bold text-white mt-6">
              Déjà inscrit ?{" "}
              <Link href="/connexion" className="underline underline-offset-4 hover:text-[#FFC83D] transition-colors">
                Connecte-toi
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
