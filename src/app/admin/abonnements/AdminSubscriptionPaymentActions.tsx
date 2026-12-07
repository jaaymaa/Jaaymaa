"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, X } from "lucide-react";
import ConfirmModal from "@/components/ConfirmModal";
import { JaaymaLoader } from "@/components/JaaymaLoader";
import {
  confirmSubscriptionPaymentAction,
  rejectSubscriptionPaymentAction,
} from "@/app/actions/admin";

export default function AdminSubscriptionPaymentActions({
  paymentId,
  shopName,
  plan,
  durationMonths,
  amountLabel,
  status,
}: {
  paymentId: string;
  shopName: string;
  plan: "pro" | "pro_plus";
  durationMonths: 1 | 6 | 12;
  amountLabel: string;
  status: "pending" | "paid" | "failed" | "expired";
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [confirmMode, setConfirmMode] = useState<"confirm" | "reject" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [doneMessage, setDoneMessage] = useState<string | null>(null);

  if (status === "paid") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-baobab/25 bg-baobab/10 px-2.5 py-1 text-[10px] font-black text-baobab">
        <Check size={12} /> Confirmé
      </span>
    );
  }

  async function handleAction(action: "confirm" | "reject") {
    setConfirmMode(null);
    setLoading(true);
    setError(null);
    setDoneMessage(null);
    const res =
      action === "confirm"
        ? await confirmSubscriptionPaymentAction(paymentId)
        : await rejectSubscriptionPaymentAction(paymentId);

    if ("error" in res && res.error) {
      setError(res.error);
    } else {
      setDoneMessage(action === "confirm" ? `Paiement validé (${durationMonths} mois).` : "Paiement rejeté.");
      router.refresh();
    }
    setLoading(false);
  }

  const planLabel = plan === "pro_plus" ? "Pro+" : "Pro";

  return (
    <div className="flex flex-col items-end gap-1.5">
      <div className="flex flex-wrap items-center justify-end gap-1.5">
        <button
          type="button"
          onClick={() => setConfirmMode("confirm")}
          disabled={loading}
          className="inline-flex min-h-8 items-center gap-1 rounded-full border-2 border-ink bg-sun px-3 py-1 text-[11px] font-black text-ink shadow-[2px_2px_0_#0F1E3D] transition-transform hover:-translate-y-0.5 disabled:opacity-60"
        >
          {loading ? <JaaymaLoader variant="mini-ink" size={18} /> : <Check size={12} />}
          Valider ({durationMonths} mois)
        </button>
        {status === "pending" && (
          <button
            type="button"
            onClick={() => setConfirmMode("reject")}
            disabled={loading}
            className="inline-flex min-h-8 items-center gap-1 rounded-full border-2 border-ink bg-papier px-3 py-1 text-[11px] font-bold text-hibiscus transition-colors hover:bg-hibiscus/10 disabled:opacity-60"
          >
            <X size={12} />
            Rejeter
          </button>
        )}
      </div>

      {error && <p role="alert" className="text-[10px] font-bold text-[#A51F49]">{error}</p>}
      {doneMessage && <p role="status" className="text-[10px] font-bold text-baobab">{doneMessage}</p>}

      <ConfirmModal
        isOpen={confirmMode !== null}
        onClose={() => setConfirmMode(null)}
        onConfirm={() => handleAction(confirmMode || "confirm")}
        title={confirmMode === "confirm" ? "Confirmer ce paiement ?" : "Rejeter ce paiement ?"}
        description={
          confirmMode === "confirm"
            ? `Activer le plan ${planLabel} pour "${shopName}" pendant ${durationMonths} mois (${amountLabel}) ?`
            : `Marquer la tentative de paiement de "${shopName}" (${amountLabel}) comme échouée ?`
        }
        confirmLabel={confirmMode === "confirm" ? "Oui, valider et activer" : "Oui, rejeter"}
        cancelLabel="Annuler"
        variant={confirmMode === "confirm" ? "primary" : "danger"}
        icon="warning"
        isLoading={loading}
      />
    </div>
  );
}
