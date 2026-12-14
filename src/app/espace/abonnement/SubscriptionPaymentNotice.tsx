"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { verifyProSubscriptionPayment } from "@/app/actions/subscription";

type PaymentStatus = "pending" | "paid" | "failed" | "expired";

export function SubscriptionPaymentNotice({
  paymentId,
  initialStatus,
  initialPlan,
  initialDurationMonths,
  returnedCancelled,
}: {
  paymentId: string;
  initialStatus: PaymentStatus | null;
  initialPlan: "pro" | "pro_plus";
  initialDurationMonths: 1 | 6 | 12;
  returnedCancelled: boolean;
}) {
  const [status, setStatus] = useState<PaymentStatus | null>(initialStatus);
  const [plan, setPlan] = useState(initialPlan);
  const [durationMonths, setDurationMonths] = useState(initialDurationMonths);
  const [paymentUrl, setPaymentUrl] = useState<string | null>(null);
  const [timedOut, setTimedOut] = useState(false);
  const [checking, setChecking] = useState(false);
  const router = useRouter();

  useEffect(() => {
    if (status !== "pending") return;
    let stopped = false;
    let attempts = 0;
    let inFlight = false;
    let timer: ReturnType<typeof setTimeout>;

    const refresh = async () => {
      if (stopped || inFlight) return;
      if (document.visibilityState === "hidden") {
        timer = setTimeout(refresh, 10_000);
        return;
      }

      inFlight = true;
      setChecking(true);
      let payment: Awaited<ReturnType<typeof verifyProSubscriptionPayment>> = null;
      try {
        // Le webhook reste prioritaire. Cette vérification relit aussi 221 Pay
        // si la confirmation du webhook prend du temps.
        payment = await verifyProSubscriptionPayment(paymentId);
      } catch {
        // Une erreur temporaire ne bloque pas la prochaine tentative automatique.
      }
      if (stopped) return;
      if (payment) {
        setStatus(payment.status);
        setPlan(payment.plan);
        setDurationMonths(payment.durationMonths);
        setPaymentUrl(payment.paymentUrl);
        if (payment.status === "paid") {
          router.refresh();
          return;
        }
        if (payment.status !== "pending") return;
      }

      attempts += 1;
      setChecking(false);
      if (attempts >= 12) setTimedOut(true);
      inFlight = false;
      const delay = Math.min(30_000, Math.round(4_000 * 1.5 ** Math.min(attempts, 5)));
      timer = setTimeout(refresh, delay);
    };

    const onVisibilityChange = () => {
      if (document.visibilityState !== "visible" || inFlight) return;
      clearTimeout(timer);
      timer = setTimeout(refresh, 0);
    };

    timer = setTimeout(refresh, 1500);
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      stopped = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [paymentId, router, status]);

  const planLabel = plan === "pro_plus" ? "Pro+" : "Pro";
  const copy = status === "paid"
    ? { title: "Paiement confirmé", body: `Votre boutique vient de passer au plan ${planLabel} pour ${durationMonths} mois. Actualisation de votre espace…`, color: "#0E7C66" }
    : status === "failed"
      ? { title: "Paiement non abouti", body: "Wave ou Orange Money n’a pas confirmé le paiement. Vérifiez votre solde avant de réessayer.", color: "#C8265A" }
      : status === "expired"
        ? { title: "Session de paiement expirée", body: `Cette session a expiré. Relancez un paiement pour activer Pro${plan === "pro_plus" ? "+" : ""}.`, color: "#8A5A00" }
        : timedOut
          ? { title: "Confirmation toujours attendue", body: "La réponse prend plus de temps que prévu. Nous continuons les vérifications automatiques auprès de 221 Pay. Si votre portefeuille a été débité, ne payez pas une deuxième fois.", color: "#8A5A00" }
          : returnedCancelled
            ? { title: "Confirmation en cours", body: "Nous vérifions automatiquement le statut auprès de 221 Pay. Si votre portefeuille a été débité, ne relancez pas le paiement : cette page se mettra à jour dès réception de la confirmation.", color: "#8A5A00" }
            : { title: "Confirmation en cours", body: `Nous vérifions automatiquement votre paiement auprès de 221 Pay. Votre formule ${planLabel} sera activée dès confirmation. Si votre portefeuille a été débité, ne payez pas une deuxième fois.`, color: "#8A5A00" };

  return (
    <div className="mb-5 rounded-2xl border-2 border-ink p-4" style={{ backgroundColor: "#FFFBF2" }} role="status" aria-live="polite">
      <p className="font-bricolage font-black text-ink" style={{ color: copy.color }}>{copy.title}</p>
      <p className="mt-1 text-sm font-medium text-ink/75">{copy.body}</p>
      {status === "pending" && paymentUrl && (
        <a
          href={paymentUrl}
          className="mt-3 inline-flex rounded-full border-2 border-ink bg-[#FFC83D] px-4 py-2 text-xs font-black text-ink"
        >
          Reprendre le paiement sur 221 Pay
        </a>
      )}
      {status === "pending" && (
        <p className="mt-3 flex items-center gap-2 text-xs font-bold text-[#5B647A]">
          <span className={`h-2 w-2 shrink-0 rounded-full bg-[#0E7C66] ${checking ? "animate-pulse" : ""}`} aria-hidden="true" />
          {checking ? "Vérification sécurisée en cours…" : "Vérification automatique active"}
        </p>
      )}
    </div>
  );
}
