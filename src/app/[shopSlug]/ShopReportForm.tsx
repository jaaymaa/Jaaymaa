"use client";

import { useActionState, useCallback, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import {
  AlertCircle,
  AlertTriangle,
  Ban,
  Check,
  CheckCircle2,
  Flag,
  Lock,
  MessageCircle,
  MessageSquareWarning,
  PackageX,
  PhoneOff,
  Send,
  ShieldAlert,
  Store,
  X,
} from "lucide-react";
import { submitShopReportAction, type ShopReportFormState } from "@/app/actions/shop-reports";
import { JaaymaLoader } from "@/components/JaaymaLoader";
import { acquireBodyScrollLock } from "@/lib/body-scroll-lock";
import {
  getShopReportReasonLabel,
  SHOP_REPORT_REASONS,
  type ShopReportReason,
} from "@/lib/shop-reports";

const initialState: ShopReportFormState = {};
const MODAL_TRANSITION_MS = 220;

const REASON_ICONS: Record<ShopReportReason, typeof PackageX> = {
  not_delivered: PackageX,
  different_from_description: AlertTriangle,
  seller_unreachable: PhoneOff,
  fraud_or_scam: ShieldAlert,
  inappropriate_content: Ban,
  other: MessageSquareWarning,
};

export default function ShopReportForm({
  shopId,
  shopName,
  whatsappHref,
}: {
  shopId: string;
  shopName: string;
  whatsappHref: string | null;
}) {
  const [state, formAction, pending] = useActionState(
    submitShopReportAction.bind(null, shopId),
    initialState,
  );

  const [mounted, setMounted] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [isVisible, setIsVisible] = useState(false);
  const [selectedReason, setSelectedReason] = useState<ShopReportReason | "">("");
  const [details, setDetails] = useState("");
  const [localError, setLocalError] = useState<string | null>(null);
  const [hideServerError, setHideServerError] = useState(false);

  const titleId = useId();
  const detailsId = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const closeTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setMounted(true);
    return () => {
      if (closeTimerRef.current !== null) window.clearTimeout(closeTimerRef.current);
    };
  }, []);

  const openModal = () => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    setLocalError(null);
    setHideServerError(false);
    setIsVisible(false);
    setIsOpen(true);
  };

  const closeModal = useCallback(() => {
    if (pending || !isOpen) return;
    setIsVisible(false);
    if (closeTimerRef.current !== null) window.clearTimeout(closeTimerRef.current);
    closeTimerRef.current = window.setTimeout(() => {
      setIsOpen(false);
      closeTimerRef.current = null;
      triggerRef.current?.focus({ preventScroll: true });
    }, MODAL_TRANSITION_MS);
  }, [isOpen, pending]);

  useEffect(() => {
    if (!isOpen) return;
    const releaseBodyScrollLock = acquireBodyScrollLock();
    const frame = window.requestAnimationFrame(() => {
      setIsVisible(true);
      closeButtonRef.current?.focus({ preventScroll: true });
    });

    return () => {
      window.cancelAnimationFrame(frame);
      releaseBodyScrollLock();
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeModal();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [closeModal, isOpen]);

  const handleFormSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    if (!selectedReason) {
      event.preventDefault();
      setLocalError("Choisissez le motif de votre signalement.");
      return;
    }
    setLocalError(null);
    setHideServerError(false);
  };

  const activeError = localError || (!pending && !hideServerError ? state.error : undefined);
  const isSuccess = Boolean(state.success);

  return (
    <>
      <footer className="mt-auto border-t border-[#0F1E3D]/10 bg-[#FAF4E8]/80 px-4 pt-3 pb-[calc(0.625rem+env(safe-area-inset-bottom))] md:px-12 md:py-4">
        <div className="mx-auto flex w-full max-w-xl flex-col items-center justify-between gap-2 md:max-w-[1280px] md:flex-row">
          <div className="flex flex-col items-center gap-1.5 text-xs font-semibold text-[#5B6785] sm:flex-row sm:gap-5">
            <p className="font-bold text-[#0F1E3D]/80">© 2026 Jaaymaa · Sénégal</p>
            <nav
              aria-label="Contact et informations"
              className="flex flex-wrap items-center justify-center gap-x-3.5 gap-y-1"
            >
              {whatsappHref && (
                <a
                  href={whatsappHref}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 transition-colors hover:text-[#0E7C66]"
                >
                  <MessageCircle size={13} strokeWidth={2.2} aria-hidden="true" />
                  <span>Contacter</span>
                </a>
              )}
              <Link href="/mentions-legales" className="transition-colors hover:text-[#0F1E3D]">
                Informations légales
              </Link>
              <Link href="/confidentialite" className="transition-colors hover:text-[#0F1E3D]">
                Confidentialité
              </Link>
            </nav>
          </div>

          <button
            ref={triggerRef}
            type="button"
            onClick={openModal}
            aria-haspopup="dialog"
            aria-expanded={isOpen}
            className="inline-flex min-h-8 items-center justify-center gap-1.5 rounded-full border border-[#0F1E3D]/15 bg-white px-3.5 py-1 text-xs font-bold text-[#3F4B69] shadow-[0_1px_3px_rgba(15,30,61,0.05)] transition-all hover:border-[#C8265A]/45 hover:bg-[#FFF4F6] hover:text-[#9B1741] active:scale-[0.98]"
          >
            <Flag size={13} strokeWidth={2.1} className="text-[#C8265A]" aria-hidden="true" />
            <span>Signaler cette boutique</span>
          </button>
        </div>
      </footer>

      {mounted &&
        isOpen &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            onClick={(event) => {
              if (event.target === event.currentTarget) closeModal();
            }}
            className={`fixed inset-0 z-[100] flex items-end justify-center backdrop-blur-sm transition-opacity duration-200 sm:items-center sm:p-4 ${
              isVisible ? "opacity-100" : "opacity-0"
            }`}
            style={{ backgroundColor: "rgba(10, 21, 48, 0.66)" }}
          >
            <div
              onClick={(event) => event.stopPropagation()}
              className={`relative flex max-h-[90dvh] w-full flex-col overflow-hidden rounded-t-[30px] border-x-[2.5px] border-t-[2.5px] border-[#0F1E3D] bg-[#FFFBF2] text-[#0F1E3D] shadow-[0_-12px_40px_rgba(10,21,48,0.22)] transition-all duration-200 ease-out sm:max-h-[88dvh] sm:max-w-[520px] sm:rounded-[28px] sm:border-[2.5px] sm:shadow-[6px_6px_0_#0F1E3D] ${
                isVisible
                  ? "translate-y-0 sm:scale-100 sm:opacity-100"
                  : "translate-y-full sm:translate-y-3 sm:scale-[0.98] sm:opacity-0"
              }`}
            >
              {/* Mobile sheet handle */}
              <div className="flex justify-center pt-2.5 sm:hidden" aria-hidden="true">
                <span className="h-1.5 w-11 rounded-full bg-[#0F1E3D]/15" />
              </div>

              {/* Modal header */}
              <div className="flex items-center justify-between gap-3 border-b border-[#0F1E3D]/10 bg-white/80 px-5 py-3.5 sm:px-6 sm:py-4">
                <div className="flex min-w-0 items-center gap-3">
                  <div
                    className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border-2 border-[#0F1E3D] shadow-[2px_2px_0_#0F1E3D] ${
                      isSuccess ? "bg-[#E2F4EE] text-[#086B58]" : "bg-[#FCE7EC] text-[#C8265A]"
                    }`}
                  >
                    {isSuccess ? (
                      <CheckCircle2 size={20} strokeWidth={2.2} aria-hidden="true" />
                    ) : (
                      <ShieldAlert size={20} strokeWidth={2.2} aria-hidden="true" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <p
                      className={`text-[11px] font-extrabold uppercase tracking-[0.08em] ${
                        isSuccess ? "text-[#086B58]" : "text-[#C8265A]"
                      }`}
                    >
                      {isSuccess ? "Signalement enregistré" : "Confiance & sécurité"}
                    </p>
                    <h2
                      id={titleId}
                      className="truncate font-bricolage text-lg font-black leading-tight text-[#0F1E3D] sm:text-xl"
                    >
                      {isSuccess ? "Merci pour votre vigilance" : "Signaler un problème"}
                    </h2>
                  </div>
                </div>

                <button
                  ref={closeButtonRef}
                  type="button"
                  onClick={closeModal}
                  disabled={pending}
                  aria-label="Fermer la fenêtre de signalement"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#0F1E3D]/15 bg-white text-[#3F4B69] transition-all hover:border-[#0F1E3D] hover:bg-[#FFC83D]/25 hover:text-[#0F1E3D] disabled:opacity-40"
                >
                  <X size={17} strokeWidth={2.4} aria-hidden="true" />
                </button>
              </div>

              {isSuccess ? (
                <div className="flex flex-col gap-4 overflow-y-auto px-5 py-6 sm:px-6">
                  <div className="rounded-2xl border border-[#0E7C66]/25 bg-[#E6F6F2] p-4 text-center">
                    <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border-2 border-[#0F1E3D] bg-white text-[#0E7C66] shadow-[2px_2px_0_#0F1E3D]">
                      <CheckCircle2 size={24} strokeWidth={2.3} aria-hidden="true" />
                    </div>
                    <p role="status" className="font-bricolage text-base font-black text-[#085A4B]">
                      {state.success}
                    </p>
                    <p className="mt-1.5 text-xs leading-5 text-[#085A4B]/85">
                      Notre équipe examine chaque signalement manuellement. Si un manquement aux règles Jaaymaa est confirmé, des mesures seront prises sur cette boutique.
                    </p>
                  </div>

                  <div className="space-y-2.5 rounded-2xl border border-[#0F1E3D]/12 bg-white p-4 text-xs">
                    <div className="flex items-center justify-between gap-3">
                      <span className="font-semibold text-[#5B6785]">Boutique</span>
                      <span className="truncate font-bold text-[#0F1E3D]">{shopName}</span>
                    </div>
                    {selectedReason && (
                      <div className="flex items-center justify-between gap-3 border-t border-[#0F1E3D]/8 pt-2.5">
                        <span className="font-semibold text-[#5B6785]">Motif</span>
                        <span className="text-right font-bold text-[#0F1E3D]">
                          {getShopReportReasonLabel(selectedReason)}
                        </span>
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={closeModal}
                    className="mt-1 inline-flex min-h-11 w-full items-center justify-center rounded-full border-2 border-[#0F1E3D] bg-[#FFC83D] px-5 py-2.5 font-bricolage text-sm font-black text-[#0F1E3D] shadow-[3px_3px_0_#0F1E3D] transition-all hover:-translate-y-0.5 hover:shadow-[4px_4px_0_#0F1E3D] active:translate-y-0"
                  >
                    Fermer
                  </button>
                </div>
              ) : (
                <form
                  action={formAction}
                  onSubmit={handleFormSubmit}
                  className="flex min-h-0 flex-1 flex-col"
                >
                  <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-5 py-4 sm:px-6">
                    {/* Shop summary pill */}
                    <div className="flex items-center gap-3 rounded-2xl border border-[#0F1E3D]/10 bg-white px-3.5 py-2.5 shadow-[0_1px_3px_rgba(15,30,61,0.03)]">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#0F1E3D]/[0.06] text-[#0F1E3D]">
                        <Store size={15} strokeWidth={2.2} aria-hidden="true" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-[11px] font-semibold leading-none text-[#5B6785]">
                          Boutique concernée
                        </p>
                        <p className="mt-1 truncate font-bricolage text-sm font-black leading-tight text-[#0F1E3D]">
                          {shopName}
                        </p>
                      </div>
                    </div>

                    {/* Motif cards */}
                    <fieldset className="min-w-0">
                      <div className="mb-2.5 flex items-center justify-between gap-2">
                        <legend className="font-bricolage text-sm font-black text-[#0F1E3D]">
                          Quel problème rencontrez-vous ?
                        </legend>
                        <span className="rounded-full bg-[#FCE7EC] px-2.5 py-0.5 text-[10px] font-extrabold text-[#9B1741]">
                          Requis
                        </span>
                      </div>

                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        {SHOP_REPORT_REASONS.map((item) => {
                          const Icon = REASON_ICONS[item.value];
                          const selected = selectedReason === item.value;
                          return (
                            <label
                              key={item.value}
                              className={`flex min-w-0 cursor-pointer items-center gap-2.5 rounded-2xl px-3 py-2.5 transition-all focus-within:ring-2 focus-within:ring-[#FFC83D] focus-within:ring-offset-1 ${
                                selected
                                  ? "border-2 border-[#0F1E3D] bg-[#FFF5D1] shadow-[2.5px_2.5px_0_#0F1E3D]"
                                  : "border border-[#0F1E3D]/14 bg-white hover:border-[#0F1E3D]/35"
                              }`}
                            >
                              <input
                                type="radio"
                                name="reason"
                                value={item.value}
                                checked={selected}
                                onChange={() => {
                                  setSelectedReason(item.value);
                                  setLocalError(null);
                                  setHideServerError(true);
                                }}
                                className="sr-only"
                              />
                              <span
                                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl transition-colors ${
                                  selected
                                    ? "bg-[#0F1E3D] text-[#FFC83D]"
                                    : "bg-[#0F1E3D]/[0.05] text-[#5B6785]"
                                }`}
                              >
                                <Icon size={15} strokeWidth={2.2} aria-hidden="true" />
                              </span>
                              <span className="min-w-0 flex-1 text-xs font-bold leading-snug text-[#0F1E3D]">
                                {item.label}
                              </span>
                              <span
                                aria-hidden="true"
                                className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border-[1.5px] transition-colors ${
                                  selected
                                    ? "border-[#0F1E3D] bg-[#0F1E3D] text-[#FFC83D]"
                                    : "border-[#0F1E3D]/25 bg-white"
                                }`}
                              >
                                {selected && <Check size={10} strokeWidth={3.2} />}
                              </span>
                            </label>
                          );
                        })}
                      </div>
                    </fieldset>

                    {/* Optional details */}
                    <div>
                      <div className="mb-1.5 flex items-center justify-between gap-2">
                        <label
                          htmlFor={detailsId}
                          className="flex items-center gap-1.5 font-bricolage text-sm font-black text-[#0F1E3D]"
                        >
                          <span>Précisions</span>
                          <span className="rounded-full bg-[#0F1E3D]/[0.06] px-2 py-0.5 font-sans text-[10px] font-bold text-[#5B6785]">
                            Facultatif
                          </span>
                        </label>
                        <span className="text-[11px] font-semibold tabular-nums text-[#5B6785]">
                          {details.length}/1 000
                        </span>
                      </div>
                      <textarea
                        id={detailsId}
                        name="details"
                        value={details}
                        onChange={(event) => {
                          setDetails(event.target.value);
                          setHideServerError(true);
                        }}
                        maxLength={1000}
                        rows={3}
                        placeholder="Décrivez brièvement le problème rencontré (article concerné, date, échange…)"
                        className="w-full resize-none rounded-2xl border border-[#0F1E3D]/18 bg-white px-3.5 py-2.5 text-sm font-medium leading-relaxed text-[#0F1E3D] placeholder:text-[#5B6785]/65 transition-colors focus:border-[#0F1E3D] focus:outline-none focus:ring-2 focus:ring-[#FFC83D]/45"
                      />
                    </div>

                    {/* Honeypot */}
                    <label
                      aria-hidden="true"
                      className="absolute -left-[10000px] h-px w-px overflow-hidden"
                      tabIndex={-1}
                    >
                      Site web
                      <input name="website" autoComplete="off" tabIndex={-1} />
                    </label>

                    {/* Confidentiality callout */}
                    <div className="flex items-start gap-2.5 rounded-2xl border border-[#0E7C66]/20 bg-[#E6F6F2] px-3.5 py-2.5 text-xs leading-relaxed text-[#085A4B]">
                      <Lock size={14} strokeWidth={2.2} className="mt-0.5 shrink-0 text-[#0E7C66]" aria-hidden="true" />
                      <p className="font-medium">
                        Votre identité reste confidentielle vis-à-vis du vendeur. Chaque signalement est examiné par l’équipe Jaaymaa.
                      </p>
                    </div>
                  </div>

                  {/* Sticky modal footer */}
                  <div className="shrink-0 space-y-3 border-t border-[#0F1E3D]/10 bg-white/90 px-5 pt-3.5 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:px-6 sm:py-4">
                    {activeError && (
                      <div
                        role="alert"
                        className="flex items-start gap-2 rounded-2xl border border-[#C8265A]/30 bg-[#FCE7EC] px-3.5 py-2.5 text-xs font-semibold text-[#9B1741]"
                      >
                        <AlertCircle size={15} strokeWidth={2.2} className="mt-0.5 shrink-0" aria-hidden="true" />
                        <span>{activeError}</span>
                      </div>
                    )}

                    <div className="flex items-center gap-2.5">
                      <button
                        type="button"
                        onClick={closeModal}
                        disabled={pending}
                        className="inline-flex min-h-11 items-center justify-center rounded-full border border-[#0F1E3D]/20 bg-white px-4 py-2 text-xs font-bold text-[#3F4B69] transition-colors hover:border-[#0F1E3D]/40 hover:text-[#0F1E3D] disabled:opacity-50"
                      >
                        Annuler
                      </button>
                      <button
                        type="submit"
                        disabled={pending}
                        className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-full border-2 border-[#0F1E3D] bg-[#FFC83D] px-5 py-2 font-bricolage text-xs font-black text-[#0F1E3D] shadow-[3px_3px_0_#0F1E3D] transition-all hover:-translate-y-0.5 hover:shadow-[4px_4px_0_#0F1E3D] active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-65 sm:text-sm"
                      >
                        {pending ? (
                          <>
                            <JaaymaLoader variant="mini-ink" size={22} />
                            <span>Envoi en cours…</span>
                          </>
                        ) : (
                          <>
                            <Send size={14} strokeWidth={2.3} aria-hidden="true" />
                            <span>Envoyer le signalement</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </form>
              )}
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
