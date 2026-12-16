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
          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-ink bg-ink px-3 text-xs font-bold text-white transition-colors hover:bg-ink/90 disabled:opacity-50"
        >
          {loading ? <JaaymaLoader variant="mini-ink" size={16} /> : <Check size={12} />}
          Valider ({durationMonths} mois)
        </button>
        {status === "pending" && (
          <button
            type="button"
            onClick={() => setConfirmMode("reject")}
            disabled={loading}
            className="inline-flex h-8 items-center gap-1 rounded-lg border border-hibiscus/25 bg-white px-2.5 text-xs font-semibold text-[#A51F49] transition-colors hover:bg-hibiscus/[0.06] disabled:opacity-50"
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
