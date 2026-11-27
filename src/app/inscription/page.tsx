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
    <div className="inline-flex items-center gap-3">
      <div className="w-10 h-10 rounded-xl bg-[#0F1E3D] flex items-center justify-center border-2 border-[#0F1E3D]">
        <span className="font-bricolage text-2xl font-black text-[#FFC83D] leading-none">j</span>
      </div>
      <span className="font-bricolage text-2xl font-black tracking-tight text-[#0F1E3D]">Jaaymaa</span>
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
    <div className="min-h-screen w-full grid grid-cols-1 lg:grid-cols-[53fr_47fr] selection:bg-[#0F1E3D] selection:text-[#FFC83D]">
      {/* ─── COLONNE GAUCHE JAUNE FULL-SCREEN (Crée ta boutique.) ─── */}
      <div className="bg-[#FFC83D] relative overflow-hidden flex flex-col justify-between lg:min-h-screen">
        {/* Texture cercles légère */}
        <div className="absolute inset-0 circle-grid-light opacity-60 pointer-events-none" />

        <div className="relative z-10 flex-1 flex flex-col justify-between px-6 pt-6 pb-8 sm:px-10 sm:pt-8 lg:px-16 lg:pt-8 lg:pb-12">
          {/* Header avec Logo Jaaymaa */}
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

          {/* Contenu Héro centré verticalement sur desktop */}
          <div className="my-8 lg:my-auto max-w-xl">
            <h1 className="font-bricolage font-black text-[#0F1E3D] text-[clamp(2.8rem,6.5vw,5.75rem)] leading-[0.94] tracking-[-0.02em]">
              Crée ta<br />boutique.
            </h1>
            {/* Soulignement rouge ondulé signature */}
            <svg viewBox="0 0 440 24" className="w-[240px] sm:w-[320px] md:w-[420px] h-6 mt-2 mb-5" fill="none">
              <path d="M4 16Q48 0 92 16T180 16T268 16T356 16T436 16" stroke="#C8265A" strokeWidth="7" strokeLinecap="round" />
            </svg>
            <p className="font-bricolage text-lg sm:text-xl lg:text-2xl font-bold text-[#0F1E3D] mb-8">
              2 minutes, sans carte bancaire.
            </p>

            {/* Liste des 3 avantages */}
            <div className="space-y-4 sm:space-y-5">
              <div className="flex items-center gap-3.5">
                <span className="w-8 h-8 rounded-full bg-[#0F1E3D] flex items-center justify-center shrink-0">
                  <Check className="w-4 h-4 text-[#FFC83D] stroke-[3]" />
                </span>
                <span className="text-base sm:text-lg lg:text-[19px] font-bold text-[#0F1E3D]">
                  Ton lien jaayma.sn à partager
                </span>
              </div>

              <div className="flex items-center gap-3.5">
                <span className="w-8 h-8 rounded-full bg-[#0F1E3D] flex items-center justify-center shrink-0">
                  <Check className="w-4 h-4 text-[#FFC83D] stroke-[3]" />
                </span>
                <span className="text-base sm:text-lg lg:text-[19px] font-bold text-[#0F1E3D]">
                  Commandes reçues sur WhatsApp
                </span>
              </div>

              <div className="flex items-center gap-3.5">
                <span className="w-8 h-8 rounded-full bg-[#0F1E3D] flex items-center justify-center shrink-0">
                  <Check className="w-4 h-4 text-[#FFC83D] stroke-[3]" />
                </span>
                <span className="text-base sm:text-lg lg:text-[19px] font-bold text-[#0F1E3D]">
                  Wave et Orange Money
                </span>
              </div>
            </div>
          </div>

          <div className="hidden lg:block" />
        </div>

        {/* Bande wax unique en bas (1 seule rangée de vagues) */}
        <div className="relative z-10 w-full h-[27px] border-t-[3px] border-[#0F1E3D] wax-vague shrink-0" />
      </div>

      {/* ─── COLONNE DROITE NUIT FULL-SCREEN (Formulaire Inscription & Boutique) ─── */}
      <div className="bg-[#0F1E3D] lg:min-h-screen flex flex-col justify-center px-6 py-10 sm:px-12 lg:px-14 xl:px-20">
        <div className="w-full max-w-[464px] mx-auto">
          <div className="mb-6">
            <span className="text-sm font-extrabold uppercase tracking-[0.12em] text-[#FFC83D]">
              Inscription
            </span>
            <h2 className="font-bricolage text-3xl sm:text-[34px] font-black text-white leading-tight mt-1">
              Bienvenue chez Jaayma
            </h2>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Numéro de téléphone */}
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

            {/* Mot de passe */}
            <div>
              <label className="block text-xs sm:text-sm font-semibold text-[#9AA6C6] mb-1.5">
                Mot de passe
              </label>
              <input
                name="password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={isLoading}
                placeholder="••••••••"
                className="w-full px-4 py-3.5 rounded-2xl text-base font-semibold outline-none border-[2.5px] border-[#0F1E3D] bg-[#FFFBF2] text-[#0F1E3D] shadow-[3px_3px_0_#0A1530] focus:border-[#FFC83D] transition-all"
              />
            </div>

            {/* Nom de la boutique */}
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

            {/* Ton lien */}
            <div>
              <label className="block text-xs sm:text-sm font-semibold text-[#9AA6C6] mb-1.5">
                Ton lien
              </label>
              <div className="w-full px-4 py-3.5 rounded-2xl text-base font-semibold border-[2.5px] border-[#0F1E3D] bg-[#FFFBF2] text-[#0F1E3D] shadow-[3px_3px_0_#0A1530] flex items-center select-all overflow-hidden text-ellipsis whitespace-nowrap">
                <span className="text-[#5B6785]">jaayma.sn/</span>
                <span className="font-bold">{currentSlug}</span>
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
  );
}
