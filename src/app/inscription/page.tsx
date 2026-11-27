"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { JaaymaLoader } from "@/components/JaaymaLoader";
import { registerSeller } from "../actions/auth";
import { trackAnalyticsEvent } from "@/lib/analytics";
import { suggestSlug } from "@/lib/slug";
import { Check } from "lucide-react";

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
  const currentSlug = shopName.trim() ? suggestSlug(shopName) : "ta-boutique";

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
    <div className="min-h-screen bg-[#0A1126] flex items-center justify-center p-0 md:p-6 lg:p-10">
      {/* Conteneur principal fidèle à la maquette 1280px */}
      <div className="w-full max-w-[1280px] min-h-screen md:min-h-[760px] md:rounded-[28px] overflow-hidden border-0 md:border-[2.5px] md:border-[#25365F] grid grid-cols-1 lg:grid-cols-[1.12fr_0.88fr] shadow-2xl">
        
        {/* ─── COLONNE GAUCHE JAUNE (Crée ta boutique) ─── */}
        <div className="bg-[#FFC83D] relative overflow-hidden flex flex-col justify-between p-6 sm:p-10 lg:p-14">
          {/* Texture cercles légère */}
          <div className="absolute inset-0 circle-grid-light opacity-10 pointer-events-none" />

          <div className="relative z-10">
            {/* Header avec Logo Jaaymaa */}
            <div className="flex items-center justify-between mb-8 md:mb-12">
              <Link href="/" className="inline-flex items-center gap-3 active:scale-95 transition-transform">
                <div className="w-10 h-10 rounded-xl bg-[#0F1E3D] flex items-center justify-center border-2 border-[#0F1E3D] shadow-[2px_2px_0_#0F1E3D]">
                  <span className="font-bricolage text-2xl font-black text-[#FFC83D] leading-none">j</span>
                </div>
                <span className="font-bricolage text-2xl font-black tracking-tight text-[#0F1E3D]">Jaaymaa</span>
              </Link>
              <Link
                href="/"
                className="text-xs font-bold uppercase tracking-wider text-[#0F1E3D]/80 hover:text-[#0F1E3D] transition-colors"
              >
                ← Accueil
              </Link>
            </div>

            {/* Titre héro bold */}
            <div className="mt-4 md:mt-8">
              <h1 className="font-bricolage font-black text-[#0F1E3D] text-[clamp(2.7rem,7vw,5.5rem)] leading-[0.92] tracking-tight">
                Crée ta<br />boutique.
              </h1>
              {/* Soulignement rouge ondulé signature */}
              <svg viewBox="0 0 440 24" className="w-[240px] sm:w-[320px] md:w-[400px] h-6 mt-1 mb-4" fill="none">
                <path d="M4 16Q48 0 92 16T180 16T268 16T356 16T436 16" stroke="#C8265A" strokeWidth="7" strokeLinecap="round" />
              </svg>
              <p className="font-bricolage text-lg sm:text-xl md:text-2xl font-bold text-[#0F1E3D] mt-2 mb-8">
                2 minutes, sans carte bancaire.
              </p>
            </div>

            {/* Liste des 3 points forts avec puces sombres */}
            <div className="space-y-4 sm:space-y-5 my-6">
              <div className="flex items-center gap-3.5">
                <span className="w-8 h-8 rounded-full bg-[#0F1E3D] flex items-center justify-center shrink-0 border border-[#0F1E3D] shadow-sm">
                  <Check className="w-4 h-4 text-[#FFC83D] stroke-[3]" />
                </span>
                <span className="text-base sm:text-lg font-bold text-[#0F1E3D]">
                  Ton lien jaayma.sn à partager
                </span>
              </div>

              <div className="flex items-center gap-3.5">
                <span className="w-8 h-8 rounded-full bg-[#0F1E3D] flex items-center justify-center shrink-0 border border-[#0F1E3D] shadow-sm">
                  <Check className="w-4 h-4 text-[#FFC83D] stroke-[3]" />
                </span>
                <span className="text-base sm:text-lg font-bold text-[#0F1E3D]">
                  Commandes reçues sur WhatsApp
                </span>
              </div>

              <div className="flex items-center gap-3.5">
                <span className="w-8 h-8 rounded-full bg-[#0F1E3D] flex items-center justify-center shrink-0 border border-[#0F1E3D] shadow-sm">
                  <Check className="w-4 h-4 text-[#FFC83D] stroke-[3]" />
                </span>
                <span className="text-base sm:text-lg font-bold text-[#0F1E3D]">
                  Wave et Orange Money
                </span>
              </div>
            </div>
          </div>

          {/* Bande inférieure wax signature (wax-vague) */}
          <div className="relative -mx-6 sm:-mx-10 lg:-mx-14 -mb-6 sm:-mb-10 lg:-mb-14 h-[51px] border-t-[3px] border-[#0F1E3D] wax-vague mt-8 shrink-0" />
        </div>

        {/* ─── COLONNE DROITE NUIT (Formulaire Inscription & Boutique) ─── */}
        <div className="bg-[#0F1E3D] flex flex-col justify-center p-6 sm:p-10 lg:p-12 relative">
          <div className="max-w-[464px] mx-auto w-full">
            {/* Header du formulaire */}
            <div className="mb-6">
              <span className="text-xs font-black uppercase tracking-[0.2em] text-[#FFC83D]">
                Inscription
              </span>
              <h2 className="font-bricolage text-2xl sm:text-3xl lg:text-[34px] font-black text-white leading-tight mt-1">
                Bienvenue chez Jaayma
              </h2>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Numéro de téléphone */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#9AA6C6] mb-1.5">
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
                    className="w-full pl-16 pr-4 py-3.5 rounded-2xl text-base font-semibold outline-none border-[2.5px] border-[#0F1E3D] bg-[#FFFBF2] text-[#0F1E3D] shadow-[3px_3px_0_#0F1E3D] focus:border-[#FFC83D] transition-all"
                  />
                </div>
              </div>

              {/* Mot de passe */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#9AA6C6] mb-1.5">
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
                  className="w-full px-4 py-3.5 rounded-2xl text-base font-semibold outline-none border-[2.5px] border-[#0F1E3D] bg-[#FFFBF2] text-[#0F1E3D] shadow-[3px_3px_0_#0F1E3D] focus:border-[#FFC83D] transition-all"
                />
              </div>

              {/* Nom de la boutique */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#9AA6C6] mb-1.5">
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
                  className="w-full px-4 py-3.5 rounded-2xl text-base font-semibold outline-none border-[2.5px] border-[#0F1E3D] bg-[#FFFBF2] text-[#0F1E3D] shadow-[3px_3px_0_#0F1E3D] focus:border-[#FFC83D] transition-all"
                />
              </div>

              {/* Ton lien */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#9AA6C6] mb-1.5">
                  Ton lien
                </label>
                <div className="w-full px-4 py-3.5 rounded-2xl text-base font-bold border-[2.5px] border-[#0F1E3D] bg-[#FFFBF2] text-[#0F1E3D] shadow-[3px_3px_0_#0F1E3D] flex items-center select-all overflow-hidden text-ellipsis whitespace-nowrap">
                  <span className="text-[#0E7C66]">jaayma.sn/</span>
                  <span>{currentSlug}</span>
                </div>
              </div>

              {/* Message d'erreur */}
              {error && (
                <div className="p-3.5 rounded-xl border-2 border-[#C8265A] bg-[#C8265A]/20 text-[#FF85A5] text-sm font-semibold">
                  {error}
                </div>
              )}

              {/* Bouton Créer ma boutique */}
              <div className="pt-2">
                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full py-4 px-6 rounded-full font-bricolage font-black text-lg sm:text-xl text-[#0F1E3D] bg-[#FFC83D] border-[2.5px] border-[#0F1E3D] shadow-[4px_4px_0_#FFC83D] hover:shadow-[2px_2px_0_#FFC83D] hover:translate-x-0.5 hover:translate-y-0.5 active:translate-x-1 active:translate-y-1 transition-all flex items-center justify-center gap-2 disabled:opacity-75"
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

            {/* Lien Déjà inscrit ? Connecte-toi */}
            <p className="text-center text-sm font-bold text-white mt-6">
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
