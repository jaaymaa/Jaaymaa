"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { JaaymaLoader } from "@/components/JaaymaLoader";
import { loginSeller } from "../actions/auth";

function JaymaLogo() {
  return (
    <svg width="36" height="36" viewBox="0 0 120 120" fill="none">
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
    <div className="min-h-screen w-full relative overflow-hidden flex flex-col justify-between bg-[#C8265A] selection:bg-[#FFC83D] selection:text-[#0F1E3D]">
      {/* ─── CONTENU PRINCIPAL PLEIN ÉCRAN ─── */}
      <div className="relative z-10 flex-1 flex flex-col w-full max-w-[1280px] mx-auto px-5 pt-6 pb-8 sm:px-10 md:px-14 lg:px-16">
        {/* Header Logo + Retour */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link href="/" className="md:hidden w-9 h-9 rounded-full bg-white border-[2px] border-[#0F1E3D] flex items-center justify-center active:scale-90 transition-transform">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#0F1E3D" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M15 5l-7 7 7 7" />
              </svg>
            </Link>
            <Link href="/" className="inline-flex items-center gap-3 active:scale-95 transition-transform">
              <JaymaLogo />
              <span className="font-bricolage text-2xl font-black tracking-tight text-white">jaaymaa</span>
            </Link>
          </div>
          <Link
            href="/"
            className="hidden md:inline-block text-xs font-bold uppercase tracking-wider text-white/85 hover:text-white transition-colors"
          >
            ← Accueil
          </Link>
        </div>

        {/* Grille responsive : Héro gauche (ou haut sur mobile) + Carte crème */}
        <div className="my-auto py-6 sm:py-8 lg:py-6 grid grid-cols-1 lg:grid-cols-[1.1fr_0.9fr] items-center gap-6 sm:gap-8 lg:gap-12">
          {/* Colonne gauche : Héro typo */}
          <div className="text-left">
            <h1 className="font-bricolage font-black leading-[0.98] tracking-[-0.02em] text-white text-[38px] min-[360px]:text-[42px] sm:text-5xl lg:text-[clamp(2.7rem,4.8vw,4.25rem)]">
              Content de<br />
              <span className="text-[#FFC83D]">te revoir.</span>
            </h1>
            <p className="hidden lg:block mt-4 sm:mt-5 text-lg sm:text-xl lg:text-2xl font-medium text-[#FBE0EA]">
              Tes commandes t&apos;attendent.
            </p>
          </div>

          {/* Colonne droite : Carte crème néo-brutaliste (Écran 09 maquette) */}
          <div className="w-full max-w-[344px] min-[400px]:max-w-[380px] sm:max-w-[420px] lg:max-w-[464px] mx-auto lg:ml-auto lg:mr-0">
            <div className="rounded-[28px] border-[2.5px] border-[#0F1E3D] bg-[#FFFBF2] p-5 sm:p-7 lg:p-8 shadow-[5px_5px_0_#0F1E3D]">
              <h2 className="hidden lg:block font-bricolage text-2xl sm:text-[30px] font-black text-[#0F1E3D] mb-5">
                Connexion
              </h2>

              <form onSubmit={handleSubmit} className="space-y-3.5 sm:space-y-4">
                {sessionNotice && (
                  <div
                    role="status"
                    className="rounded-2xl border-2 px-4 py-3 text-sm font-medium bg-[#FEF3D6] border-[#D9A928] text-[#3F4B69]"
                  >
                    Ta session a expiré. Reconnecte-toi pour retrouver ton espace vendeur.
                  </div>
                )}

                <div>
                  <label className="block text-[12.5px] sm:text-sm font-semibold text-[#5B6785] mb-1.5">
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
                      className="w-full pl-16 pr-4 py-3 sm:py-3.5 rounded-2xl text-base font-semibold outline-none border-[2.5px] border-[#0F1E3D] bg-white text-[#0F1E3D] shadow-[2px_2px_0_#0F1E3D] focus:border-[#C8265A] disabled:opacity-80 transition-all"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[12.5px] sm:text-sm font-semibold text-[#5B6785] mb-1.5">
                    Mot de passe
                  </label>
                  <input
                    name="password"
                    type="password"
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    disabled={isLoading}
                    placeholder="••••••••"
                    className="w-full px-4 py-3 sm:py-3.5 rounded-2xl text-base font-semibold outline-none border-[2.5px] border-[#0F1E3D] bg-white text-[#0F1E3D] shadow-[2px_2px_0_#0F1E3D] focus:border-[#C8265A] disabled:opacity-80 transition-all"
                  />
                </div>

                {error && (
                  <div className="px-4 py-3 rounded-xl border-2 border-[#C8265A] bg-[#C8265A]/10 text-[#C8265A] text-sm font-semibold">
                    {error}
                  </div>
                )}

                <div className="pt-2">
                  <button
                    type="submit"
                    disabled={isLoading}
                    className="w-full py-3.5 sm:py-4 rounded-full font-bricolage font-black text-base sm:text-lg border-[2.5px] border-[#0F1E3D] bg-[#FFC83D] text-[#0F1E3D] shadow-[4px_4px_0_#0F1E3D] hover:-translate-y-0.5 active:translate-y-0 flex items-center justify-center gap-2 transition-all disabled:opacity-80"
                  >
                    {isLoading ? (
                      <>
                        <JaaymaLoader variant="mini-ink" size={26} />
                        <span>Connexion en cours...</span>
                      </>
                    ) : (
                      "Se connecter"
                    )}
                  </button>
                </div>
              </form>
            </div>

            {/* Assistance & Inscription sous la carte */}
            <div className="mt-5 text-center space-y-1">
              {process.env.NEXT_PUBLIC_SUPPORT_WHATSAPP?.replace(/\D/g, "") ? (
                <a
                  href={`https://wa.me/${process.env.NEXT_PUBLIC_SUPPORT_WHATSAPP.replace(/\D/g, "")}?text=Bonjour%20Jaaymaa%2C%20j%27ai%20oubli%C3%A9%20mon%20mot%20de%20passe`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-block text-[13.5px] font-semibold text-[#FFE3EC] hover:text-white transition-colors"
                >
                  Mot de passe oublié ? Écris-nous<br />
                  <span className="underline underline-offset-2">sur WhatsApp, on t&apos;aide.</span>
                </a>
              ) : (
                <Link
                  href="/mentions-legales#editeur"
                  className="inline-block text-[13.5px] font-semibold text-[#FFE3EC] hover:text-white transition-colors"
                >
                  Mot de passe oublié ?<br />
                  <span className="underline underline-offset-2">Contacter le support Jaaymaa</span>
                </Link>
              )}
              <div className="pt-3">
                <Link
                  href="/inscription"
                  className="text-xs sm:text-sm font-bold text-white/90 underline underline-offset-4 hover:text-[#FFC83D] transition-colors"
                >
                  Pas encore de compte ? Créer ma boutique
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
