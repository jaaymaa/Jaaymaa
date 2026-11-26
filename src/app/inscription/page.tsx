"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { JaaymaLoader } from "@/components/JaaymaLoader";
import { registerSeller } from "../actions/auth";
import { trackAnalyticsEvent } from "@/lib/analytics";

export default function InscriptionPage() {
  const router = useRouter();
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isPending, startTransition] = useTransition();
  const signupTracked = useRef(false);

  const isLoading = isSubmitting || isPending;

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

  const inputClass =
    "w-full px-4 py-3.5 rounded-2xl text-sm font-medium outline-none border-[2.5px] border-ink focus:border-sun disabled:opacity-80 md:rounded-xl md:border md:border-[#CBD5E1] md:text-base md:focus:border-[#0F1E3D] md:focus:ring-2 md:focus:ring-[#0F1E3D]/10";
  const inputStyle = { backgroundColor: "#fff", color: "#0F1E3D" };

  return (
    <div className="min-h-screen pb-10 bg-[#FFC83D] md:bg-[#F5F6FA] md:flex md:items-center md:justify-center md:py-10 md:px-6">
      {/*  HEADER MOBILE  */}
      <div className="px-5 pt-6 flex items-center gap-3 md:hidden">
        <Link href="/" className="w-9 h-9 rounded-full bg-ink border-[2px] border-ink flex items-center justify-center active:scale-90 transition-transform">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#FFC83D" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M15 5l-7 7 7 7" />
          </svg>
        </Link>
      </div>

      <div className="md:w-full md:max-w-md lg:max-w-4xl lg:grid lg:grid-cols-[0.95fr_1.05fr] lg:overflow-hidden lg:rounded-3xl lg:border lg:border-[#E2E8F0] lg:bg-white lg:shadow-[0_24px_60px_rgba(15,30,61,0.08)]">
        {/*  PANNEAU DESKTOP GAUCHE  */}
        <div className="hidden lg:flex lg:flex-col lg:justify-between bg-[#0E7C66] p-10 text-white relative overflow-hidden">
          <div className="dot-grid-light absolute inset-0 opacity-35 pointer-events-none" />
          <div className="relative z-10">
            <Link href="/" className="inline-flex items-center gap-2 text-xs font-bold text-[#CFEFE6] hover:text-white transition-colors">
              ← Retour à l&apos;accueil
            </Link>
            <div className="mt-10 flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FFC83D] font-bricolage text-lg font-black text-[#0F1E3D]">j</span>
              <span className="font-bricolage text-xl font-black tracking-tight text-white">Jaaymaa</span>
            </div>
            <h2 className="mt-8 font-bricolage text-3xl font-black leading-tight tracking-tight text-white lg:text-[42px] xl:text-[48px]">
              Lance ta boutique en ligne en 2 minutes.
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#CFEFE6]">
              Crée ton compte gratuitement, ajoute tes produits et partage ton lien directement sur WhatsApp.
            </p>
          </div>
          <div className="relative z-10 space-y-3 border-t border-white/15 pt-6 text-xs font-medium text-[#CFEFE6] lg:text-sm">
            <p className="flex items-center gap-2"><span className="h-2 w-2 rounded-full bg-[#FFC83D]" /> Gratuit pour démarrer</p>
            <p className="flex items-center gap-2"><span className="h-2 w-2 rounded-full bg-[#FFFBF2]" /> Aucune compétence technique requise</p>
            <p className="flex items-center gap-2"><span className="h-2 w-2 rounded-full bg-[#FFC83D]" /> Wave, Orange Money et paiement à la livraison</p>
          </div>
        </div>

        <div className="md:bg-white md:rounded-3xl md:border md:border-[#E2E8F0] md:p-8 md:shadow-[0_20px_50px_rgba(15,30,61,0.08)] lg:rounded-none lg:border-0 lg:p-10 lg:shadow-none">
          <div className="hidden md:flex lg:hidden items-center justify-between mb-6">
            <Link href="/" className="text-xs font-bold text-[#3F4B69] hover:text-ink transition-colors">
              ← Accueil
            </Link>
            <span className="font-bricolage font-black text-ink">Jaaymaa</span>
          </div>

          {/*  TITRE  */}
          <div className="px-5 pt-8 pb-6 md:px-0 md:pt-0 md:pb-6">
            <p className="hidden md:block text-xs font-bold uppercase tracking-widest text-[#0E7C66] mb-2">
              Nouveau vendeur
            </p>
            <h1 className="font-bricolage font-black leading-none text-[#0F1E3D] text-[clamp(2.2rem,9vw,3rem)] md:text-[34px]" style={{ letterSpacing: "-0.02em" }}>
              Crée ton compte
            </h1>
            <p className="text-sm font-medium mt-1.5 text-[#0F1E3D]/60 md:text-[#475569]">
              Crée ton compte, puis configure ta boutique depuis ton espace vendeur.
            </p>
          </div>

          {/*  FORMULAIRE  */}
          <div className="px-5 md:px-0">
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold mb-1.5 text-[#5A4200] md:text-sm md:text-[#3F4B69]">Numéro de téléphone</label>
                <div className="relative">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 text-sm font-medium md:text-base" style={{ color: "#3F4B69" }}>+221</span>
                  <input
                    name="phone"
                    type="tel"
                    autoComplete="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    disabled={isLoading}
                    placeholder="77 123 45 67"
                    className={`${inputClass} pl-14`}
                    style={inputStyle}
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold mb-1.5 text-[#5A4200] md:text-sm md:text-[#3F4B69]">Mot de passe</label>
                <input
                  name="password"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={isLoading}
                  className={inputClass}
                  style={inputStyle}
                />
              </div>

              {error && (
                <div className="px-4 py-3 rounded-xl border-[2px] md:border text-sm font-medium" style={{ backgroundColor: "rgba(200,38,90,0.1)", borderColor: "#C8265A", color: "#C8265A" }}>
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={isLoading}
                className="w-full py-4 rounded-full font-bold text-sm border-[2.5px] border-ink bg-[#0F1E3D] text-[#FFC83D] shadow-[4px_4px_0_#0F1E3D] flex items-center justify-center gap-2 active:scale-95 transition-all disabled:opacity-80 mt-2 md:rounded-xl md:border md:border-transparent md:bg-[#FFC83D] md:text-[#0F1E3D] md:text-base lg:text-lg md:shadow-sm md:hover:bg-[#FFD24D] md:hover:shadow"
              >
                {isLoading ? (
                  <>
                    <JaaymaLoader size={32} />
                    <span>Création en cours...</span>
                  </>
                ) : (
                  "Créer mon compte"
                )}
              </button>
            </form>

            <p className="text-center text-sm font-bold mt-6 text-ink md:border-t md:border-[#E2E8F0] md:pt-5 md:text-base">
              Déjà inscrit ?{" "}
              <Link href="/connexion" className="underline underline-offset-2 md:hover:text-[#0E7C66]">
                Connecte-toi
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
