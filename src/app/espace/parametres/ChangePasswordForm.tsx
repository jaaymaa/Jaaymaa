"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { CheckCircle2, Eye, EyeOff, KeyRound, LockKeyhole } from "lucide-react";
import { JaaymaLoader } from "@/components/JaaymaLoader";
import { changePassword } from "@/app/actions/account";

const initialState: { error?: string; success?: boolean } = {};

function PasswordField({
  label,
  name,
  autoComplete,
  minLength,
  hint,
  className = "",
}: {
  label: string;
  name: string;
  autoComplete: string;
  minLength?: number;
  hint?: string;
  className?: string;
}) {
  const [visible, setVisible] = useState(false);

  return (
    <label className={`block ${className}`}>
      <span className="mb-1.5 block text-xs font-bold text-[#0F1E3D]">{label}</span>
      <div className="relative">
        <input
          name={name}
          type={visible ? "text" : "password"}
          autoComplete={autoComplete}
          minLength={minLength}
          required
          className="w-full rounded-xl border border-[#CBD5E1] bg-white px-4 py-3 pr-11 text-sm font-bold text-[#0F1E3D] outline-none transition-colors placeholder:font-normal placeholder:text-[#8D98AF] focus:border-[#0F1E3D]"
        />
        <button
          type="button"
          onClick={() => setVisible((current) => !current)}
          aria-label={visible ? `Masquer : ${label}` : `Afficher : ${label}`}
          className="absolute right-2.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-[#64748B] transition-colors hover:bg-[#F1F5F9] hover:text-[#0F1E3D]"
        >
          {visible ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
        </button>
      </div>
      {hint && <span className="mt-1.5 block text-[11px] font-medium text-[#64748B]">{hint}</span>}
    </label>
  );
}

/** Section sécurité du compte (responsive mobile & desktop). */
export default function ChangePasswordForm() {
  const [state, formAction, pending] = useActionState(changePassword, initialState);
  const [isOpen, setIsOpen] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.success) formRef.current?.reset();
  }, [state]);

  return (
    <section
      className="min-w-0 overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white p-4 text-[#0F1E3D] shadow-[0_8px_24px_rgba(4,12,33,0.18)] sm:p-5 md:p-6 md:shadow-sm"
      aria-labelledby="change-password-title"
    >
      <div className="flex items-center gap-3">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#FBE7ED] text-[#C8265A]">
          <KeyRound size={20} strokeWidth={2.3} aria-hidden="true" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-black uppercase tracking-[0.12em] text-[#C8265A]">
            Sécurité
          </p>
          <div className="mt-0.5 flex flex-wrap items-center gap-2">
            <h2 id="change-password-title" className="font-bricolage text-lg font-black leading-tight text-[#0F1E3D]">
              Mot de passe
            </h2>
            {state.success && !isOpen && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#D9F1E9] px-2.5 py-0.5 text-[10px] font-bold text-[#075F4D]">
                <CheckCircle2 size={12} aria-hidden="true" /> Mis à jour
              </span>
            )}
          </div>
        </div>
        <button
          type="button"
          aria-expanded={isOpen}
          onClick={() => setIsOpen((open) => !open)}
          className="shrink-0 rounded-full border border-[#CBD5E1] bg-white px-4 py-2 text-xs font-black text-[#0F1E3D] transition-colors hover:bg-[#F8FAFC] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8265A]"
        >
          {isOpen ? "Fermer" : "Modifier"}
        </button>
      </div>
      <p className="mt-2.5 text-xs leading-relaxed text-[#64748B]">
        {isOpen
          ? "Les autres appareils seront déconnectés après la modification."
          : "Modifiez votre mot de passe pour protéger l’accès à votre boutique."}
      </p>

      {isOpen && (
        <form ref={formRef} action={formAction} className="mt-4 border-t border-[#E2E8F0] pt-4 sm:mt-5 sm:pt-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <PasswordField
              label="Mot de passe actuel"
              name="currentPassword"
              autoComplete="current-password"
              className="sm:col-span-2"
            />
            <PasswordField
              label="Nouveau mot de passe"
              name="newPassword"
              autoComplete="new-password"
              minLength={6}
              hint="Au moins 6 caractères."
            />
            <PasswordField
              label="Confirmer le mot de passe"
              name="confirmPassword"
              autoComplete="new-password"
              minLength={6}
            />
          </div>

          {state.error && (
            <p
              role="alert"
              className="mt-4 rounded-xl border border-[#C8265A]/30 bg-[#FFF5F7] px-3.5 py-2.5 text-xs font-bold leading-5 text-[#8C1C41]"
            >
              {state.error}
            </p>
          )}
          {state.success && (
            <p
              role="status"
              className="mt-4 rounded-xl border border-[#0E7C66]/25 bg-[#E8F5EF] px-3.5 py-2.5 text-xs font-bold leading-5 text-[#075F4D]"
            >
              Mot de passe modifié. Les autres appareils ont été déconnectés.
            </p>
          )}

          <div className="mt-5 flex flex-wrap items-center justify-end gap-3">
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="hidden rounded-full px-4 py-2.5 text-xs font-bold text-[#64748B] transition-colors hover:bg-[#F8FAFC] hover:text-[#0F1E3D] sm:inline-flex"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={pending}
              className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-[#FFC83D] px-6 font-bricolage text-sm font-black text-[#0F1E3D] shadow-sm transition-colors hover:bg-[#FFD25D] disabled:cursor-wait disabled:opacity-60 sm:w-auto"
            >
              {pending ? (
                <>
                  <JaaymaLoader variant="mini-ink" size={26} />
                  <span>Enregistrement…</span>
                </>
              ) : (
                <>
                  <LockKeyhole size={16} strokeWidth={2.4} aria-hidden="true" />
                  <span>Enregistrer le nouveau mot de passe</span>
                </>
              )}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
