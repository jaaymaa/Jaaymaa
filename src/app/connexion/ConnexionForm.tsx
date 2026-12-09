"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { JaaymaLoader } from "@/components/JaaymaLoader";
import { confirmPasswordReset, loginSeller, requestPasswordResetOtp } from "../actions/auth";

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
  const [mode, setMode] = useState<"login" | "forgot_request" | "forgot_verify">("login");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [resendSeconds, setResendSeconds] = useState(0);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isPending, startTransition] = useTransition();

  const isLoading = isSubmitting || isPending;

  useEffect(() => {
    router.prefetch("/espace");
  }, [router]);

  useEffect(() => {
    if (resendSeconds <= 0) return;
    const timer = window.setTimeout(() => setResendSeconds((s) => s - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [resendSeconds]);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (isLoading) return;

    setError(null);
    setSuccessMsg(null);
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

  async function handleForgotRequest(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (isLoading) return;

    setError(null);
    setIsSubmitting(true);
    try {
      const res = await requestPasswordResetOtp(phone);
      if (res.error) {
        setError(res.error);
      } else {
        setMode("forgot_verify");
        setResendSeconds(60);
      }
    } catch {
      setError("Impossible d'envoyer le code pour le moment.");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleResendResetOtp() {
    if (isLoading || resendSeconds > 0) return;
    setError(null);
    setIsSubmitting(true);
    try {
      const res = await requestPasswordResetOtp(phone);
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

  async function handleConfirmReset(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (isLoading) return;

    setError(null);
    setIsSubmitting(true);
    try {
      const res = await confirmPasswordReset({ phone, otpCode, newPassword });
      if (res.error) {
        setError(res.error);
        setIsSubmitting(false);
        return;
      }
      setMode("login");
      setPassword("");
      setOtpCode("");
      setNewPassword("");
      setSuccessMsg("Mot de passe mis à jour ! Tu peux maintenant te connecter.");
    } catch {
      setError("Une erreur est survenue lors de la réinitialisation.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen w-full relative overflow-hidden flex flex-col justify-between bg-[#C8265A] selection:bg-[#FFC83D] selection:text-[#0F1E3D]">
      {/* ─── CONTENU PRINCIPAL PLEIN ÉCRAN ─── */}
    <div className="relative z-10 flex-1 flex flex-col w-full max-w-[1280px] mx-auto px-5 pt-[calc(1.5rem+env(safe-area-inset-top))] pb-8 sm:px-10 md:px-14 lg:px-16">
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
              {mode === "login" ? (
                <>
                  Content de<br />
                  <span className="text-[#FFC83D]">te revoir.</span>
                </>
              ) : (
                <>
                  Nouveau<br />
                  <span className="text-[#FFC83D]">mot de passe.</span>
                </>
              )}
            </h1>
            <p className="hidden lg:block mt-4 sm:mt-5 text-lg sm:text-xl lg:text-2xl font-medium text-[#FBE0EA]">
              {mode === "login" ? "Tes commandes t'attendent." : "Reçois un code à 6 chiffres sur WhatsApp."}
            </p>
          </div>

          {/* Colonne droite : Carte crème néo-brutaliste */}
          <div className="w-full max-w-[344px] min-[400px]:max-w-[380px] sm:max-w-[420px] lg:max-w-[464px] mx-auto lg:ml-auto lg:mr-0">
            <div className="rounded-[28px] border-[2.5px] border-[#0F1E3D] bg-[#FFFBF2] p-5 sm:p-7 lg:p-8 shadow-[5px_5px_0_#0F1E3D]">
              <h2 className="hidden lg:block font-bricolage text-2xl sm:text-[30px] font-black text-[#0F1E3D] mb-5">
                {mode === "login" ? "Connexion" : "Réinitialisation"}
              </h2>

              {mode === "login" && (
                <form onSubmit={handleSubmit} className="space-y-3.5 sm:space-y-4">
                  {sessionNotice && (
                    <div
                      role="status"
                      className="rounded-2xl border-2 px-4 py-3 text-sm font-medium bg-[#FEF3D6] border-[#D9A928] text-[#3F4B69]"
                    >
                      Ta session a expiré. Reconnecte-toi pour retrouver ton espace vendeur.
                    </div>
                  )}

                  {successMsg && (
                    <div
                      role="status"
                      className="rounded-2xl border-2 border-[#0E7C66] bg-[#D9F1E9] px-4 py-3 text-sm font-semibold text-[#075F4D]"
                    >
                      {successMsg}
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
              )}

              {mode === "forgot_request" && (
                <form onSubmit={handleForgotRequest} className="space-y-4">
                  <p className="text-xs sm:text-sm font-medium text-[#5B6785]">
                    Entre le numéro de ta boutique pour recevoir un code de vérification sur WhatsApp.
                  </p>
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

                  {error && (
                    <div className="px-4 py-3 rounded-xl border-2 border-[#C8265A] bg-[#C8265A]/10 text-[#C8265A] text-sm font-semibold">
                      {error}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={isLoading}
                    className="w-full py-3.5 rounded-full font-bricolage font-black text-base border-[2.5px] border-[#0F1E3D] bg-[#FFC83D] text-[#0F1E3D] shadow-[4px_4px_0_#0F1E3D] hover:-translate-y-0.5 active:translate-y-0 flex items-center justify-center gap-2 transition-all disabled:opacity-80"
                  >
                    {isLoading ? (
                      <>
                        <JaaymaLoader variant="mini-ink" size={24} />
                        <span>Envoi du code...</span>
                      </>
                    ) : (
                      "Recevoir le code WhatsApp"
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setMode("login");
                      setError(null);
                    }}
                    className="block w-full text-center text-xs font-bold text-[#5B6785] underline underline-offset-2 hover:text-[#0F1E3D]"
                  >
                    Retour à la connexion
                  </button>
                </form>
              )}

              {mode === "forgot_verify" && (
                <form onSubmit={handleConfirmReset} className="space-y-3.5">
                  <div className="rounded-2xl border border-[#0F1E3D]/15 bg-white px-4 py-2.5 text-xs font-semibold text-[#0F1E3D]">
                    Si ce numéro correspond à un compte, un code à 6 chiffres a été envoyé sur WhatsApp au <strong>+221 {phone}</strong>.
                  </div>

                  <div>
                    <label className="block text-[12.5px] sm:text-sm font-semibold text-[#5B6785] mb-1.5">
                      Code WhatsApp (6 chiffres)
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
                      className="w-full px-4 py-3 rounded-2xl text-center text-lg tracking-[0.35em] font-black outline-none border-[2.5px] border-[#0F1E3D] bg-white text-[#0F1E3D] shadow-[2px_2px_0_#0F1E3D] focus:border-[#C8265A]"
                    />
                  </div>

                  <div>
                    <label className="block text-[12.5px] sm:text-sm font-semibold text-[#5B6785] mb-1.5">
                      Nouveau mot de passe (6 caractères min.)
                    </label>
                    <input
                      name="newPassword"
                      type="password"
                      autoComplete="new-password"
                      minLength={6}
                      required
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      disabled={isLoading}
                      placeholder="••••••••"
                      className="w-full px-4 py-3 rounded-2xl text-base font-semibold outline-none border-[2.5px] border-[#0F1E3D] bg-white text-[#0F1E3D] shadow-[2px_2px_0_#0F1E3D] focus:border-[#C8265A]"
                    />
                  </div>

                  {error && (
                    <div className="px-4 py-3 rounded-xl border-2 border-[#C8265A] bg-[#C8265A]/10 text-[#C8265A] text-sm font-semibold">
                      {error}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={isLoading}
                    className="w-full py-3.5 rounded-full font-bricolage font-black text-base border-[2.5px] border-[#0F1E3D] bg-[#FFC83D] text-[#0F1E3D] shadow-[4px_4px_0_#0F1E3D] hover:-translate-y-0.5 active:translate-y-0 flex items-center justify-center gap-2 transition-all disabled:opacity-80"
                  >
                    {isLoading ? (
                      <>
                        <JaaymaLoader variant="mini-ink" size={24} />
                        <span>Validation...</span>
                      </>
                    ) : (
                      "Changer le mot de passe"
                    )}
                  </button>

                  <div className="flex items-center justify-between pt-1 text-xs font-bold text-[#5B6785]">
                    <button
                      type="button"
                      onClick={() => {
                        setMode("login");
                        setError(null);
                      }}
                      className="underline underline-offset-2 hover:text-[#0F1E3D]"
                    >
                      Retour
                    </button>
                    <button
                      type="button"
                      disabled={isLoading || resendSeconds > 0}
                      onClick={handleResendResetOtp}
                      className="underline underline-offset-2 hover:text-[#0F1E3D] disabled:opacity-50"
                    >
                      {resendSeconds > 0 ? `Renvoyer (${resendSeconds}s)` : "Renvoyer le code"}
                    </button>
                  </div>
                </form>
              )}
            </div>

            {/* Assistance & Inscription sous la carte */}
            <div className="mt-5 text-center space-y-1">
              {mode === "login" && (
                <button
                  type="button"
                  onClick={() => {
                    setMode("forgot_request");
                    setError(null);
                    setSuccessMsg(null);
                  }}
                  className="inline-block text-[13.5px] font-semibold text-[#FFE3EC] hover:text-white transition-colors underline underline-offset-2"
                >
                  Mot de passe oublié ? Réinitialiser par WhatsApp
                </button>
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
