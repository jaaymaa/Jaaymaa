"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { JaaymaLoader } from "@/components/JaaymaLoader";
import { registerSeller, requestRegistrationOtp } from "../actions/auth";
import { trackAnalyticsEvent } from "@/lib/analytics";
import { Check } from "lucide-react";

function JaaymaLogoDark() {
  return (
    <div className="inline-flex items-center gap-3">
      <svg width="36" height="36" viewBox="0 0 120 120" fill="none" aria-hidden="true">
        <path
          d="M38 4H82A34 34 0 0 1 116 38V82A34 34 0 0 1 82 116H10A6 6 0 0 1 4 110V38A34 34 0 0 1 38 4Z"
          fill="#FFC83D"
          stroke="#0F1E3D"
          strokeWidth="7"
        />
        <path d="M64 46V76C64 90 57 97 44 97" stroke="#0F1E3D" strokeWidth="12" strokeLinecap="round" fill="none" />
        <circle cx="64" cy="28" r="7.5" fill="#C8265A" />
      </svg>
      <span className="font-bricolage text-2xl font-black tracking-tight text-[#0F1E3D]">jaaymaa</span>
    </div>
  );
}

export default function InscriptionPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [otpStep, setOtpStep] = useState(false);
  const [otpCode, setOtpCode] = useState("");
  const [resendSeconds, setResendSeconds] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isPending, startTransition] = useTransition();
  const signupTracked = useRef(false);

  const isLoading = isSubmitting || isPending;

  useEffect(() => {
    router.prefetch("/espace");
  }, [router]);

  useEffect(() => {
    if (resendSeconds <= 0) return;
    const timer = window.setTimeout(() => setResendSeconds((s) => s - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [resendSeconds]);

  async function handleResendOtp() {
    if (isLoading || resendSeconds > 0) return;
    setError(null);
    setIsSubmitting(true);
    try {
      const res = await requestRegistrationOtp(phone);
      if (res.error) {
        setError(res.error);
      } else {
        setResendSeconds(60);
      }
    } catch {
      setError("Impossible de renvoyer le code pour le moment.");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (isLoading) return;

    setError(null);
    setIsSubmitting(true);

    const trimmedName = name.trim();
    if (trimmedName.length < 2) {
      setError("Veuillez renseigner votre nom (au moins 2 caractères).");
      setIsSubmitting(false);
      return;
    }

    const formData = new FormData();
    formData.append("name", trimmedName);
    formData.append("phone", phone);
    formData.append("password", password);
    if (otpStep && otpCode.trim()) {
      formData.append("otpCode", otpCode.trim());
    }
    try {
      const res = await registerSeller(null, formData);
      if (res?.requiresOtp && !otpStep) {
        setOtpStep(true);
        setResendSeconds(60);
        setIsSubmitting(false);
        return;
      }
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
      <div className="lg:hidden min-h-screen bg-[#FFC83D] flex flex-col px-5 pt-[calc(1.5rem+env(safe-area-inset-top))] pb-8 sm:px-10 md:px-14">
        {/* Header Mobile aligné sur la page Connexion */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="md:hidden w-9 h-9 rounded-full bg-white border-[2px] border-[#0F1E3D] flex items-center justify-center active:scale-90 transition-transform"
              aria-label="Retour à l'accueil"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#0F1E3D" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M15 5l-7 7 7 7" />
              </svg>
            </Link>
            <Link href="/" className="inline-flex items-center active:scale-95 transition-transform">
              <JaaymaLogoDark />
            </Link>
          </div>
          <Link
            href="/"
            className="hidden md:inline-block text-xs font-bold uppercase tracking-wider text-[#0F1E3D]/75 hover:text-[#0F1E3D] transition-colors"
          >
            ← Accueil
          </Link>
        </div>

        <div className="my-auto py-6 sm:py-8 w-full max-w-[344px] min-[400px]:max-w-[380px] sm:max-w-[420px] mx-auto flex flex-col">
          {/* Titre & Sous-titre Écran 08 */}
          <div>
            <h1 className="font-bricolage font-black text-[#0F1E3D] text-[34px] min-[360px]:text-[38px] leading-[1.02] tracking-tight">
              Crée ton espace vendeur
            </h1>
            <p className="text-[15px] font-medium text-[#0F1E3D] mt-1.5 mb-4">
              2 minutes, sans carte bancaire.
            </p>

            {/* Formulaire Écran 08 posé directement sur fond jaune */}
            <form onSubmit={handleSubmit} className="space-y-3">
              {!otpStep ? (
                <>
                  {/* Nom du vendeur */}
                  <div>
                    <label className="block text-[12.5px] font-semibold text-[#5A4200] mb-1">
                      Nom complet
                    </label>
                    <input
                      name="name"
                      type="text"
                      autoComplete="name"
                      required
                      minLength={2}
                      maxLength={80}
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      disabled={isLoading}
                      placeholder="Ex: Awa Diallo"
                      className="w-full px-4 py-3 rounded-2xl text-[15px] font-semibold outline-none border-[2.5px] border-[#0F1E3D] bg-white text-[#0F1E3D] shadow-[2px_2px_0_#0F1E3D] focus:border-[#0F1E3D] transition-all"
                    />
                  </div>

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
                </>
              ) : (
                <div className="space-y-3">
                  <div className="rounded-2xl border-2 border-[#0F1E3D] bg-[#FFFBF2] px-4 py-3 text-xs font-semibold text-[#0F1E3D]">
                    Un code à 6 chiffres vient d&apos;être envoyé sur WhatsApp au <strong>+221 {phone}</strong>.
                  </div>
                  <div>
                    <label className="block text-[12.5px] font-semibold text-[#5A4200] mb-1">
                      Code de confirmation (6 chiffres)
                    </label>
                    <input
                      name="otpCode"
                      type="text"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      maxLength={6}
                      required
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                      disabled={isLoading}
                      placeholder="123456"
                      className="w-full px-4 py-3 rounded-2xl text-center text-lg tracking-[0.35em] font-black outline-none border-[2.5px] border-[#0F1E3D] bg-white text-[#0F1E3D] shadow-[2px_2px_0_#0F1E3D]"
                    />
                  </div>
                  <div className="flex items-center justify-between text-xs font-bold text-[#0F1E3D]">
                    <button
                      type="button"
                      onClick={() => {
                        setOtpStep(false);
                        setOtpCode("");
                        setError(null);
                      }}
                      className="underline underline-offset-2"
                    >
                      Modifier le numéro
                    </button>
                    <button
                      type="button"
                      disabled={isLoading || resendSeconds > 0}
                      onClick={handleResendOtp}
                      className="underline underline-offset-2 disabled:opacity-50"
                    >
                      {resendSeconds > 0 ? `Renvoyer (${resendSeconds}s)` : "Renvoyer le code"}
                    </button>
                  </div>
                </div>
              )}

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
                      <span>{otpStep ? "Vérification…" : "Envoi en cours…"}</span>
                    </>
                  ) : otpStep ? (
                    "Valider et créer mon espace"
                  ) : (
                    "Créer mon espace vendeur"
                  )}
                </button>
              </div>
              {/* Lien connexion mis au premier plan */}
              <p className="pt-1 text-center text-[13.5px] font-bold text-[#0F1E3D]">
                Déjà inscrit ?{" "}
                <Link
                  href="/connexion"
                  className="underline underline-offset-4 hover:opacity-80 transition-opacity"
                >
                  Connecte-toi
                </Link>
              </p>

              <p className="text-center text-[11px] leading-4 text-[#5B6785]">
                Consulte la <Link href="/confidentialite" className="font-bold underline underline-offset-2">politique de confidentialité</Link> pour savoir comment tes données sont utilisées.
              </p>
            </form>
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
              Crée ton<br />espace vendeur.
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
                  Ton lien jaaymaa.com à partager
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
                Bienvenue chez Jaaymaa
              </h2>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {!otpStep ? (
                <>
                  <div>
                    <label className="block text-xs sm:text-sm font-semibold text-[#9AA6C6] mb-1.5">
                      Nom complet
                    </label>
                    <input
                      name="name"
                      type="text"
                      autoComplete="name"
                      required
                      minLength={2}
                      maxLength={80}
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      disabled={isLoading}
                      placeholder="Ex: Awa Diallo"
                      className="w-full px-4 py-3.5 rounded-2xl text-base font-semibold outline-none border-[2.5px] border-[#0F1E3D] bg-[#FFFBF2] text-[#0F1E3D] shadow-[3px_3px_0_#0A1530] focus:border-[#FFC83D] transition-all"
                    />
                  </div>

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
                </>
              ) : (
                <div className="space-y-3.5">
                  <div className="rounded-2xl border border-[#FFC83D]/40 bg-[#FFC83D]/15 px-4 py-3 text-sm font-medium text-[#FFFBF2]">
                    Un code à 6 chiffres a été envoyé sur WhatsApp au <strong>+221 {phone}</strong>.
                  </div>
                  <div>
                    <label className="block text-xs sm:text-sm font-semibold text-[#9AA6C6] mb-1.5">
                      Code de confirmation (6 chiffres)
                    </label>
                    <input
                      name="otpCode"
                      type="text"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      maxLength={6}
                      required
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                      disabled={isLoading}
                      placeholder="123456"
                      className="w-full px-4 py-3.5 rounded-2xl text-center text-xl tracking-[0.4em] font-black outline-none border-[2.5px] border-[#0F1E3D] bg-[#FFFBF2] text-[#0F1E3D] shadow-[3px_3px_0_#0A1530] focus:border-[#FFC83D] transition-all"
                    />
                  </div>
                  <div className="flex items-center justify-between text-xs font-bold text-[#FFC83D]">
                    <button
                      type="button"
                      onClick={() => {
                        setOtpStep(false);
                        setOtpCode("");
                        setError(null);
                      }}
                      className="underline underline-offset-4 hover:text-white"
                    >
                      Modifier le numéro
                    </button>
                    <button
                      type="button"
                      disabled={isLoading || resendSeconds > 0}
                      onClick={handleResendOtp}
                      className="underline underline-offset-4 hover:text-white disabled:opacity-50"
                    >
                      {resendSeconds > 0 ? `Renvoyer (${resendSeconds}s)` : "Renvoyer le code"}
                    </button>
                  </div>
                </div>
              )}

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
                      <span>{otpStep ? "Vérification…" : "Envoi en cours…"}</span>
                    </>
                  ) : otpStep ? (
                    "Valider et créer mon espace"
                  ) : (
                    "Créer mon espace vendeur"
                  )}
                </button>
              </div>
              <p className="pt-1 text-center text-sm sm:text-base font-bold text-white">
                Déjà inscrit ?{" "}
                <Link href="/connexion" className="text-[#FFC83D] underline underline-offset-4 hover:text-white transition-colors">
                  Connecte-toi
                </Link>
              </p>
              <p className="text-center text-xs leading-5 text-white/70">
                Consulte la <Link href="/confidentialite" className="font-bold underline underline-offset-2 hover:text-[#FFC83D]">politique de confidentialité</Link> pour savoir comment tes données sont utilisées.
              </p>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
