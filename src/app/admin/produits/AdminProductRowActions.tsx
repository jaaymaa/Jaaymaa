"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Eye, EyeOff } from "lucide-react";
import { JaaymaLoader } from "@/components/JaaymaLoader";
import ConfirmModal from "@/components/ConfirmModal";
import { setProductStatusAction } from "@/app/actions/admin";

export default function AdminProductRowActions({
  productId,
  productName,
  status,
}: {
  productId: string;
  productName: string;
  status: string;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isArchived = status === "ARCHIVED";
  const nextStatus = isArchived ? "ACTIVE" : "ARCHIVED";

  async function handleConfirm() {
    setConfirmOpen(false);
    setLoading(true);
    setError(null);
    const res = await setProductStatusAction(productId, nextStatus);
    if ("error" in res && res.error) {
      setError(res.error);
    } else {
      router.refresh();
    }
    setLoading(false);
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <button
        type="button"
        onClick={() => setConfirmOpen(true)}
        disabled={loading}
        className={`inline-flex items-center gap-1.5 rounded-full border-2 border-ink px-3 py-1.5 text-xs font-black shadow-[2px_2px_0_#0F1E3D] transition-transform hover:-translate-y-0.5 disabled:opacity-60 ${
          isArchived ? "bg-baobab text-white" : "bg-papier text-hibiscus"
        }`}
      >
        {loading ? (
          <JaaymaLoader variant="mini-ink" size={18} />
        ) : isArchived ? (
          <Eye size={13} />
        ) : (
          <EyeOff size={13} />
        )}
        {isArchived ? "Réactiver" : "Masquer"}
      </button>
      {error && <p role="alert" className="text-[10px] font-bold text-[#A51F49]">{error}</p>}

      <ConfirmModal
        isOpen={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={handleConfirm}
        title={isArchived ? "Réactiver ce produit ?" : "Masquer ce produit ?"}
        description={
          isArchived
            ? `"${productName}" sera de nouveau visible dans la boutique et dans Explorer.`
            : `"${productName}" sera retiré d’Explorer et masqué de la boutique publique.`
        }
        confirmLabel={isArchived ? "Oui, réactiver" : "Oui, masquer"}
        cancelLabel="Annuler"
        variant={isArchived ? "primary" : "danger"}
        icon="warning"
        isLoading={loading}
      />
    </div>
  );
}
