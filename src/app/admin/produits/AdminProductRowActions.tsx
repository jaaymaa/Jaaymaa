"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Eye, EyeOff, Trash2 } from "lucide-react";
import { JaaymaLoader } from "@/components/JaaymaLoader";
import ConfirmModal from "@/components/ConfirmModal";
import { deleteAdminProductAction, setProductStatusAction } from "@/app/actions/admin";

export default function AdminProductRowActions({
  productId,
  productName,
  status,
  moderationStatus = "NONE",
}: {
  productId: string;
  productName: string;
  status: string;
  moderationStatus?: string;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [confirmMode, setConfirmMode] = useState<"toggle" | "delete" | null>(null);
  const [error, setError] = useState<string | null>(null);

  const isSuspect = moderationStatus === "SUSPECT";
  const isArchivedOrModerated = status === "ARCHIVED" || isSuspect || moderationStatus === "BLOCKED_BY_ADMIN";
  const nextStatus = isArchivedOrModerated ? "ACTIVE" : "ARCHIVED";

  async function handleConfirmToggle() {
    setConfirmMode(null);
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

  async function handleConfirmDelete() {
    setConfirmMode(null);
    setLoading(true);
    setError(null);
    const res = await deleteAdminProductAction(productId);
    if ("error" in res && res.error) {
      setError(res.error);
    } else {
      router.refresh();
    }
    setLoading(false);
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex flex-wrap items-center justify-end gap-1.5">
        <button
          type="button"
          onClick={() => setConfirmMode("toggle")}
          disabled={loading}
          className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-bold transition-colors disabled:opacity-50 ${
            isArchivedOrModerated
              ? "border-[#0E7C66]/30 bg-[#E7F5EF] text-[#087B5C] hover:bg-[#D5EFE5]"
              : "border-ink/15 bg-white text-ink hover:bg-[#F5F2EB]"
          }`}
        >
          {loading ? (
            <JaaymaLoader variant="mini-ink" size={16} />
          ) : isSuspect ? (
            <CheckCircle2 size={12} />
          ) : isArchivedOrModerated ? (
            <Eye size={12} />
          ) : (
            <EyeOff size={12} />
          )}
          {isSuspect ? "Publier" : isArchivedOrModerated ? "Réactiver" : "Désactiver"}
        </button>

        <button
          type="button"
          onClick={() => setConfirmMode("delete")}
          disabled={loading}
          className="inline-flex h-8 items-center gap-1 rounded-lg border border-hibiscus/25 bg-white px-2.5 text-xs font-semibold text-[#A51F49] transition-colors hover:bg-hibiscus/[0.06] disabled:opacity-50"
        >
          <Trash2 size={12} />
          Supprimer
        </button>
      </div>
      {error && <p role="alert" className="text-[10px] font-bold text-[#A51F49]">{error}</p>}

      <ConfirmModal
        isOpen={confirmMode === "toggle"}
        onClose={() => setConfirmMode(null)}
        onConfirm={handleConfirmToggle}
        title={
          isSuspect
            ? "Publier ce produit ?"
            : isArchivedOrModerated
              ? "Réactiver ce produit ?"
              : "Désactiver ce produit ?"
        }
        description={
          isSuspect
            ? `« ${productName} » sera approuvé et immédiatement publié dans la boutique et sur le Market.`
            : isArchivedOrModerated
              ? `« ${productName} » sera de nouveau visible dans la boutique et dans le Market.`
              : `« ${productName} » sera retiré du Market et verrouillé : le vendeur ne pourra plus le réactiver.`
        }
        confirmLabel={isSuspect ? "Oui, publier" : isArchivedOrModerated ? "Oui, réactiver" : "Oui, désactiver"}
        cancelLabel="Annuler"
        variant={isArchivedOrModerated ? "primary" : "danger"}
        icon="warning"
        isLoading={loading}
      />

      <ConfirmModal
        isOpen={confirmMode === "delete"}
        onClose={() => setConfirmMode(null)}
        onConfirm={handleConfirmDelete}
        title="Supprimer ce produit ?"
        description={`« ${productName} » sera supprimé définitivement (ou archivé de façon irréversible s'il est lié à des commandes).`}
        confirmLabel="Oui, supprimer"
        cancelLabel="Annuler"
        variant="danger"
        icon="trash"
        isLoading={loading}
      />
    </div>
  );
}
