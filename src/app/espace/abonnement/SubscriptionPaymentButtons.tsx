"use client";

import { useRef, useState } from "react";
import type { FormEvent } from "react";
import Image from "next/image";
import { JaaymaLoader } from "@/components/JaaymaLoader";
import { startProSubscriptionPayment } from "@/app/actions/subscription";

export function SubscriptionPaymentButtons({
  price,
  plan = "pro",
  durationMonths = 1,
}: {
  price: string | null;
  plan?: "pro" | "pro_plus";
  durationMonths?: 1 | 6 | 12;
}) {
  const [pendingMethod, setPendingMethod] = useState<"wave" | "orange_money" | null>(null);
  const submissionStarted = useRef(false);
  const isPending = pendingMethod !== null;

  function markPending(event: FormEvent<HTMLFormElement>, method: "wave" | "orange_money") {
    if (submissionStarted.current) {
      event.preventDefault();
      return;
    }
    submissionStarted.current = true;
    setPendingMethod(method);
  }

  const paymentMethods = [
    { method: "wave", label: "Wave", logo: "/payments/wave.png" },
    { method: "orange_money", label: "Orange Money", logo: "/payments/orange-money-wordmark.svg" },
  ] as const;

  return (
    <>
      <div className="grid grid-cols-2 gap-2.5">
        {paymentMethods.map(({ method, label, logo }) => (
          <form
            key={method}
            action={startProSubscriptionPayment}
            onSubmit={(event) => markPending(event, method)}
          >
            <input type="hidden" name="method" value={method} />
            <input type="hidden" name="plan" value={plan} />
            <input type="hidden" name="durationMonths" value={durationMonths} />
            <button
              type="submit"
              disabled={isPending || !price}
              className="flex min-h-[88px] w-full flex-col items-center justify-center gap-1.5 rounded-2xl border border-[#D9DDE7] bg-white px-2 py-2 text-center text-ink transition-colors hover:border-[#0F1E3D]/40 hover:shadow-sm active:translate-y-px disabled:cursor-wait disabled:opacity-80"
            >
              {pendingMethod === method ? (
                <JaaymaLoader size={24} />
              ) : price ? (
                <Image
                  src={logo}
                  alt={label}
                  width={method === "wave" ? 38 : 100}
                  height={method === "wave" ? 38 : 28}
                  className={method === "wave" ? "h-9 w-9 rounded-full object-contain" : "h-6 w-[88px] object-contain"}
                />
              ) : null}
              <span className="text-[10px] font-black sm:text-xs">
                {pendingMethod === method
                  ? "Création du paiement…"
                  : isPending ? "Patientez…" : price ?? "Prix indisponible"}
              </span>
            </button>
          </form>
        ))}
      </div>
      {(isPending || !price) && (
        <p className="text-center text-xs font-medium text-[#5B5640]" role="status" aria-live="polite">
          {isPending
            ? "Préparation sécurisée du paiement, cela peut prendre quelques secondes. Ne fermez pas cette page."
            : "Le tarif ne peut pas être chargé. Actualisez la page pour réessayer."}
        </p>
      )}
    </>
  );
}
