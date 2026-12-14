"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { KeyRound, LockKeyhole } from "lucide-react";
import { JaaymaLoader } from "@/components/JaaymaLoader";
import { changePassword } from "@/app/actions/account";

const initialState: { error?: string; success?: boolean } = {};

/** Original mobile card. Keep this separate from the desktop accordion. */
export default function ChangePasswordForm() {
  const [state, formAction, pending] = useActionState(changePassword, initialState);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.success) formRef.current?.reset();
  }, [state]);

  return (
    <section
      className="overflow-hidden rounded-[26px] border-[2.5px] border-ink bg-[#FFFBF2] p-5 text-ink shadow-[4px_4px_0_#0F1E3D] sm:p-6 md:rounded-2xl md:border md:border-[#E2E8F0] md:bg-white md:shadow-sm"
      aria-labelledby="change-password-title"
    >
      <div className="flex items-center gap-3.5">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border-2 border-ink bg-[#F6C3D2] text-ink shadow-[2px_2px_0_#0F1E3D] md:border-0 md:shadow-none">
          <KeyRound size={21} strokeWidth={2.4} aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <p className="text-[10px] font-black uppercase tracking-[0.13em] text-[#C8265A]">Sécurité du compte</p>
          <h2 id="change-password-title" className="mt-0.5 font-bricolage text-lg font-black leading-tight sm:text-xl">
            Modifier le mot de passe
          </h2>
        </div>
      </div>

      <p className="mt-3 text-xs leading-relaxed text-[#65708A]">
        Confirmez votre mot de passe actuel pour en choisir un nouveau. Les autres appareils seront déconnectés après la modification.
      </p>

      <form ref={formRef} action={formAction} className="mt-5 space-y-4">
        <label className="block">
          <span className="mb-1.5 block text-xs font-bold text-[#46536F]">Mot de passe actuel</span>
          <input
            name="currentPassword"
            type="password"
            autoComplete="current-password"
            required
            className="w-full rounded-xl border border-ink/15 bg-white px-3.5 py-3 text-sm font-semibold text-ink outline-none transition-colors placeholder:text-[#8B94A8] focus:border-[#C8265A] focus:ring-2 focus:ring-[#C8265A]/10"
          />
        </label>

        <label className="block">
          <span className="mb-1.5 block text-xs font-bold text-[#46536F]">Nouveau mot de passe</span>
          <input
            name="newPassword"
            type="password"
            autoComplete="new-password"
            minLength={6}
            required
            className="w-full rounded-xl border border-ink/15 bg-white px-3.5 py-3 text-sm font-semibold text-ink outline-none transition-colors placeholder:text-[#8B94A8] focus:border-[#C8265A] focus:ring-2 focus:ring-[#C8265A]/10"
          />
          <span className="mt-1.5 block text-[11px] text-[#65708A]">Au moins 6 caractères.</span>
        </label>

        <label className="block">
          <span className="mb-1.5 block text-xs font-bold text-[#46536F]">Confirmer le nouveau mot de passe</span>
          <input
            name="confirmPassword"
            type="password"
            autoComplete="new-password"
            minLength={6}
            required
            className="w-full rounded-xl border border-ink/15 bg-white px-3.5 py-3 text-sm font-semibold text-ink outline-none transition-colors placeholder:text-[#8B94A8] focus:border-[#C8265A] focus:ring-2 focus:ring-[#C8265A]/10"
          />
        </label>

        {state.error && (
          <p role="alert" className="rounded-xl border border-[#C8265A]/25 bg-[#C8265A]/[0.08] p-3 text-xs leading-5 text-[#8C1C41]">
            {state.error}
          </p>
        )}
        {state.success && (
          <p role="status" className="rounded-xl border border-[#0E7C66]/25 bg-[#0E7C66]/[0.08] p-3 text-xs leading-5 text-[#075F4D]">
            Mot de passe modifié. Les autres appareils ont été déconnectés.
          </p>
        )}

        <button
          type="submit"
          disabled={pending}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl border-2 border-ink bg-[#FFC83D] px-5 py-3.5 text-sm font-black text-ink shadow-[3px_3px_0_#0F1E3D] transition-all hover:-translate-y-0.5 disabled:cursor-wait disabled:opacity-65 md:border md:border-ink/10 md:shadow-sm"
        >
          {pending ? <><JaaymaLoader variant="mini-ink" size={30} /> Modification…</> : <><LockKeyhole size={16} strokeWidth={2.4} /> Enregistrer le nouveau mot de passe</>}
        </button>
      </form>
    </section>
  );
}

/** Compact desktop row matching the desktop settings reference. */
export function DesktopChangePasswordForm() {
  const [state, formAction, pending] = useActionState(changePassword, initialState);
  const [isOpen, setIsOpen] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.success) formRef.current?.reset();
  }, [state]);

  return (
    <div className="px-6 py-5">
      <div className="flex items-center gap-5">
        <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-[#FBE7ED] text-[#C8265A]">
          <KeyRound size={24} strokeWidth={2.3} aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="font-bricolage text-lg font-black leading-tight text-ink">Mot de passe</h3>
          <p className="mt-1 text-sm text-[#65708A]">
            {isOpen ? "Les autres appareils seront déconnectés après la modification." : "Modifier le mot de passe"}
          </p>
        </div>
        <button
          type="button"
          aria-expanded={isOpen}
          onClick={() => setIsOpen((open) => !open)}
          className="shrink-0 rounded-full border border-[#CBD5E1] bg-white px-5 py-2.5 text-sm font-black text-ink transition-colors hover:bg-[#F8FAFC] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8265A]"
        >
          {isOpen ? "Fermer" : "Modifier"}
        </button>
      </div>

      {isOpen && (
        <form ref={formRef} action={formAction} className="mt-5 border-t border-[#E7E5E4] pt-5">
          <div className="grid grid-cols-2 gap-x-4 gap-y-5">
            <label className="col-span-2 block">
              <span className="mb-1.5 block text-sm font-bold text-ink">Mot de passe actuel</span>
              <input name="currentPassword" type="password" autoComplete="current-password" required className="w-full rounded-xl border border-[#D5D9E1] bg-white px-4 py-3.5 text-sm font-semibold text-ink outline-none focus:border-[#0F1E3D] focus:ring-2 focus:ring-[#0F1E3D]/10" />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-sm font-bold text-ink">Nouveau mot de passe</span>
              <input name="newPassword" type="password" autoComplete="new-password" minLength={6} required className="w-full rounded-xl border border-[#D5D9E1] bg-white px-4 py-3.5 text-sm font-semibold text-ink outline-none focus:border-[#0F1E3D] focus:ring-2 focus:ring-[#0F1E3D]/10" />
              <span className="mt-1.5 block text-xs text-[#65708A]">Au moins 6 caractères.</span>
            </label>
            <label className="block">
              <span className="mb-1.5 block text-sm font-bold text-ink">Confirmer le nouveau mot de passe</span>
              <input name="confirmPassword" type="password" autoComplete="new-password" minLength={6} required className="w-full rounded-xl border border-[#D5D9E1] bg-white px-4 py-3.5 text-sm font-semibold text-ink outline-none focus:border-[#0F1E3D] focus:ring-2 focus:ring-[#0F1E3D]/10" />
            </label>
          </div>

          {state.error && <p role="alert" className="mt-4 rounded-xl border border-[#C8265A]/25 bg-[#C8265A]/[0.08] p-3 text-sm leading-5 text-[#8C1C41]">{state.error}</p>}
          {state.success && <p role="status" className="mt-4 rounded-xl border border-[#0E7C66]/25 bg-[#0E7C66]/[0.08] p-3 text-sm leading-5 text-[#075F4D]">Mot de passe modifié. Les autres appareils ont été déconnectés.</p>}

          <button type="submit" disabled={pending} className="mt-5 inline-flex min-h-14 w-full items-center justify-center gap-3 rounded-full bg-[#FFC83D] px-6 text-base font-black text-ink transition-colors hover:bg-[#FFD25D] disabled:cursor-wait disabled:opacity-65">
            {pending ? <><JaaymaLoader variant="mini-ink" size={30} /> Modification…</> : <><LockKeyhole size={18} strokeWidth={2.4} /> Enregistrer le nouveau mot de passe</>}
          </button>
        </form>
      )}
    </div>
  );
}
