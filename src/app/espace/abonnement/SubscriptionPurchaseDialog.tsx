"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { MouseEvent } from "react";
import { X } from "lucide-react";
import type { SubscriptionPlan, SubscriptionPricing } from "@/lib/subscription-pricing";
import { SubscriptionOfferSelector } from "./SubscriptionOfferSelector";

export function SubscriptionPurchaseDialog({
  plan,
  pricing,
  buttonLabel,
  description,
  isRenewal = false,
  variant = "primary",
}: {
  plan: SubscriptionPlan;
  pricing: SubscriptionPricing;
  buttonLabel: string;
  description?: string;
  isRenewal?: boolean;
  variant?: "primary" | "secondary";
}) {
  const [isOpen, setIsOpen] = useState(false);
  const titleId = useId();
  const descriptionId = useId();
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const planLabel = plan === "pro_plus" ? "Pro+" : "Pro";
  const dialogTitle = isRenewal ? `Prolonger ${planLabel}` : `Passer à ${planLabel}`;

  useEffect(() => {
    if (!isOpen) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeButtonRef.current?.focus();

    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setIsOpen(false);
    }

    window.addEventListener("keydown", closeOnEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [isOpen]);

  function closeOnBackdrop(event: MouseEvent<HTMLDivElement>) {
    if (event.target === event.currentTarget) setIsOpen(false);
  }

  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        onClick={() => setIsOpen(true)}
        className={`mt-5 flex min-h-12 w-full items-center justify-center rounded-full border-2 border-[#0F1E3D] px-5 py-3 text-sm font-black transition-transform hover:-translate-y-0.5 active:translate-y-0 ${
          variant === "primary"
            ? "bg-[#0F1E3D] text-[#FFC83D] shadow-[3px_3px_0_#0A1530]"
            : "bg-white text-[#0F1E3D] shadow-[3px_3px_0_#0F1E3D]"
        }`}
      >
        {buttonLabel}
      </button>

      {isOpen && (
        <div
          className="fixed inset-0 z-[100] flex items-end justify-center bg-[#0F1E3D]/55 p-0 backdrop-blur-[2px] sm:items-center sm:p-5"
          onMouseDown={closeOnBackdrop}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            aria-describedby={descriptionId}
            tabIndex={-1}
            className="max-h-[90dvh] w-full max-w-[460px] overflow-y-auto rounded-t-[24px] border border-[#0F1E3D]/10 bg-[#FFFBF2] p-5 text-[#0F1E3D] shadow-[0_-8px_36px_rgba(15,30,61,0.2)] sm:rounded-[24px] sm:p-6 sm:shadow-[0_18px_60px_rgba(15,30,61,0.24)]"
          >
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <p className="text-[10px] font-black uppercase tracking-[0.12em] text-[#5B6785]">Abonnement {planLabel}</p>
                <h2 id={titleId} className="mt-1 font-bricolage text-xl font-black sm:text-2xl">
                  {dialogTitle}
                </h2>
                <p id={descriptionId} className="mt-1 text-xs font-medium leading-5 text-[#5B6785] sm:text-sm">
                  {description ?? "Choisis la durée, puis le moyen de paiement."}
                </p>
              </div>
              <button
                ref={closeButtonRef}
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="Fermer la fenêtre de paiement"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#0F1E3D]/5 text-[#0F1E3D] transition-colors hover:bg-[#0F1E3D]/10"
              >
                <X size={17} aria-hidden="true" />
              </button>
            </div>

            <SubscriptionOfferSelector pricing={pricing} plan={plan} />
          </section>
        </div>
      )}
    </>
  );
}
