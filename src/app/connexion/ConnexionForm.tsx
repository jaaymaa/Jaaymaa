"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { JaaymaLoader } from "@/components/JaaymaLoader";
import { loginSeller } from "../actions/auth";

function JaymaLogo() {
  return (
    <svg width="30" height="30" viewBox="0 0 120 120" fill="none">
      <path d="M38 4H82A34 34 0 0 1 116 38V82A34 34 0 0 1 82 116H10A6 6 0 0 1 4 110V38A34 34 0 0 1 38 4Z" fill="#FFC83D" />
      <path d="M64 46V76C64 90 57 97 44 97" stroke="#0F1E3D" strokeWidth="12" strokeLinecap="round" fill="none" />
      <circle cx="64" cy="28" r="7.5" fill="#C8265A" />
    </svg>
  );
}

export default function ConnexionForm({ sessionNotice = false }: { sessionNotice?: boolean }) {
  const router = useRouter();
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isPending, startTransition] = useTransition();

  const isLoading = isSubmitting || isPending;

  // Prefetch /espace as soon as page mounts for instant redirection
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
      const res = await loginSeller(null, formData);
      if (res?.error) {
        setError(res.error);
        setIsSubmitting(false);
        return;
      }

      if (res?.success) {
        // Keep isSubmitting = true so inputs stay filled and spinner stays active until page transition completes
        startTransition(() => {
          router.push("/espace");
          router.refresh();
        });
      } else {
        setIsSubmitting(false);
      }
    } catch {
      setError("Une erreur inattendue est survenue lors de la connexion.");
      setIsSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#C8265A] md:bg-[#F5F6FA] md:justify-center md:py-10 md:px-6">
      {/*  HEADER MOBILE  */}
      <div className="px-5 pt-6 flex items-center gap-3 md:hidden">
        <Link href="/" className="w-9 h-9 rounded-full bg-white border-[2px] border-ink flex items-center justify-center active:scale-90 transition-transform">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#0F1E3D" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M15 5l-7 7 7 7" />
          </svg>
        </Link>
      </div>

      <div className="flex-1 flex flex-col md:flex-none md:mx-auto md:w-full md:max-w-md lg:max-w-4xl lg:grid lg:grid-cols-[0.95fr_1.05fr] lg:overflow-hidden lg:rounded-3xl lg:border lg:border-[#E2E8F0] lg:bg-white lg:shadow-[0_24px_60px_rgba(15,30,61,0.08)]">
        {/*  PANNEAU DESKTOP GAUCHE  */}
        <div className="hidden lg:flex lg:flex-col lg:justify-between bg-[#0F1E3D] p-10 text-white relative overflow-hidden">
          <div className="dot-grid-light absolute inset-0 opacity-40 pointer-events-none" />
          <div className="relative z-10">
            <Link href="/" className="inline-flex items-center gap-2.5 text-xs font-bold text-[#C3CCE6] hover:text-white transition-colors">
              <span>← Retour à l&apos;accueil</span>
            </Link>
            <div className="mt-10 flex items-center gap-3">
              <JaymaLogo />
              <span className="font-bricolage text-xl font-black tracking-tight text-white">Jaaymaa</span>
            </div>
            <h2 className="mt-8 font-bricolage text-3xl font-black leading-tight tracking-tight text-white lg:text-[42px] xl:text-[48px]">
              Gère ta boutique en ligne depuis un seul espace.
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#C3CCE6]">
              Retrouve tes commandes en temps réel, mets à jour ton catalogue et partage ton lien en un clic.
            </p>
          </div>
          <div className="relative z-10 space-y-3 border-t border-white/10 pt-6 text-xs text-[#C3CCE6] lg:text-sm">
            <p className="flex items-center gap-2"><span className="h-2 w-2 rounded-full bg-[#FFC83D]" /> Suivi instantané des commandes</p>
            <p className="flex items-center gap-2"><span className="h-2 w-2 rounded-full bg-[#0E7C66]" /> Paiements Wave, Orange Money &amp; espèces</p>
            <p className="flex items-center gap-2"><span className="h-2 w-2 rounded-full bg-[#C8265A]" /> QR code HD prêt à partager</p>
          </div>
        </div>

        <div className="flex-1 flex flex-col md:bg-white md:rounded-3xl md:border md:border-[#E2E8F0] md:p-8 md:shadow-[0_20px_50px_rgba(15,30,61,0.08)] lg:rounded-none lg:border-0 lg:p-10 lg:shadow-none">
          {/*  DESKTOP BACK + LOGO (tablette)  */}
          <div className="hidden md:flex lg:hidden items-center justify-between mb-6">
            <Link href="/" className="text-xs font-bold text-[#3F4B69] hover:text-ink transition-colors">
              ← Accueil
            </Link>
            <div className="flex items-center gap-2">
              <JaymaLogo />
              <span className="font-bricolage font-black text-ink">Jaaymaa</span>
            </div>
          </div>

          {/*  LOGO + TITRE  */}
          <div className="px-5 pt-8 pb-6 md:px-0 md:pt-0 md:pb-6">
            <div className="flex items-center gap-2 mb-8 md:hidden">
              <JaymaLogo />
            </div>
            <p className="hidden md:block text-xs font-bold uppercase tracking-widest text-[#C8265A] mb-2">
              Espace vendeur
            </p>
            <h1 className="font-bricolage font-black leading-tight mb-1 text-white md:text-[#0F1E3D] md:hidden" style={{ fontSize: "clamp(2.5rem, 10vw, 3.5rem)", letterSpacing: "-0.02em" }}>
              Content de
            </h1>
            <h1 className="font-bricolage font-black leading-tight md:hidden" style={{ fontSize: "clamp(2.5rem, 10vw, 3.5rem)", color: "#FFC83D", letterSpacing: "-0.02em" }}>
              te revoir.
            </h1>
            <h1 className="hidden md:block font-bricolage font-black text-3xl tracking-tight text-[#0F1E3D]">
              Connexion à ton espace
            </h1>
            <p className="hidden md:block mt-1.5 text-sm text-[#475569]">
              Entre ton numéro de téléphone et ton mot de passe.
            </p>
          </div>

          {/*  FORMULAIRE  */}
          <div className="flex-1 px-5 md:px-0">
            <form onSubmit={handleSubmit}>
              <div
                className="rounded-3xl border-[2.5px] border-ink bg-[#FFFBF2] p-5 space-y-4 mb-5 shadow-[5px_5px_0_#0F1E3D] md:rounded-none md:border-0 md:bg-transparent md:p-0 md:shadow-none md:mb-6"
              >
                {sessionNotice && (
                  <div
                    role="status"
                    className="rounded-2xl border-2 px-4 py-3 text-sm font-medium md:rounded-xl md:border"
                    style={{ backgroundColor: "#FEF3D6", borderColor: "#D9A928", color: "#3F4B69" }}
                  >
                    Ta session a expiré. Reconnecte-toi pour retrouver ton espace vendeur.
                  </div>
                )}
                <div>
                  <label className="block text-xs font-bold mb-1.5 md:text-sm" style={{ color: "#3F4B69" }}>Numéro de téléphone</label>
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
                      className="w-full pl-14 pr-4 py-3.5 rounded-2xl text-sm font-medium outline-none border-[2.5px] border-ink focus:border-sun disabled:opacity-80 md:rounded-xl md:border md:border-[#CBD5E1] md:text-base md:focus:border-[#0F1E3D] md:focus:ring-2 md:focus:ring-[#0F1E3D]/10"
                      style={{ backgroundColor: "#fff", color: "#0F1E3D" }}
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold mb-1.5 md:text-sm" style={{ color: "#3F4B69" }}>Mot de passe</label>
                  <input
                    name="password"
                    type="password"
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    disabled={isLoading}
                    className="w-full px-4 py-3.5 rounded-2xl text-sm font-medium outline-none border-[2.5px] border-ink focus:border-sun disabled:opacity-80 md:rounded-xl md:border md:border-[#CBD5E1] md:text-base md:focus:border-[#0F1E3D] md:focus:ring-2 md:focus:ring-[#0F1E3D]/10"
                    style={{ backgroundColor: "#fff", color: "#0F1E3D" }}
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
                  className="w-full py-4 rounded-full font-bold text-sm border-[2.5px] border-ink bg-[#FFC83D] text-[#0F1E3D] shadow-[4px_4px_0_#0F1E3D] flex items-center justify-center gap-2 active:scale-95 transition-all disabled:opacity-80 md:rounded-xl md:border md:border-ink/15 md:bg-[#FFC83D] md:text-[#0F1E3D] md:text-base lg:text-lg md:shadow-sm md:hover:bg-[#FFD24D] md:hover:shadow"
                >
                  {isLoading ? (
                    <>
                      <JaaymaLoader variant="mini-ink" size={32} />
                      <span>Connexion en cours...</span>
                    </>
                  ) : (
                    "Se connecter"
                  )}
                </button>
              </div>
            </form>

            <p className="text-center text-sm font-medium text-[#FFE3EC] md:text-[#64748B] md:text-sm">
              Mot de passe oublié ? Écris-nous sur WhatsApp, on t&apos;aide.
            </p>

            <div className="mt-6 text-center md:border-t md:border-[#E2E8F0] md:pt-5">
              <Link href="/inscription" className="text-sm font-bold underline underline-offset-2 text-white md:text-base md:text-[#0F1E3D] md:hover:text-[#0E7C66]">
                Pas encore inscrit(e) ? Créer ma boutique
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
