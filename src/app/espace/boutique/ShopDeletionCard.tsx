"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, RotateCcw, Trash2 } from "lucide-react";
import ConfirmModal from "@/components/ConfirmModal";
import { JaaymaLoader } from "@/components/JaaymaLoader";
import { cancelShopDeletion, requestShopDeletion } from "@/app/actions/shop";

const GRACE_DAYS = 30;
const GRACE_MS = GRACE_DAYS * 24 * 60 * 60 * 1000;

export default function ShopDeletionCard({
  shopName,
  deletedAt,
}: {
  shopName: string;
  deletedAt: string | number | Date | null | undefined;
}) {
  const router = useRouter();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (deletedAt) {
    const deletedDate = deletedAt instanceof Date ? deletedAt : new Date(deletedAt);
    const permanentDate = new Date(deletedDate.getTime() + GRACE_MS);
    const remainingDays = Math.max(0, Math.ceil((permanentDate.getTime() - Date.now()) / (24 * 60 * 60 * 1000)));
    const permanentFormatted = new Intl.DateTimeFormat("fr-FR", {
      day: "numeric",
      month: "long",
      year: "numeric",
      timeZone: "Africa/Dakar",
    }).format(permanentDate);

    async function handleReactivate() {
      setLoading(true);
      setError(null);
      const res = await cancelShopDeletion();
      if (res.error) {
        setError(res.error);
      } else {
        router.refresh();
      }
      setLoading(false);
    }

    return (
      <div className="mb-6 rounded-2xl border-[2.5px] border-[#C8265A] bg-[#C8265A]/15 p-5 text-[#FFFBF2] shadow-[4px_4px_0_#0F1E3D] md:border-2 md:bg-[#FFF1F2] md:text-[#0F1E3D] md:shadow-sm">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#C8265A] text-white">
              <AlertTriangle size={20} />
            </span>
            <div>
              <h2 className="font-bricolage text-base font-black text-[#FFC83D] md:text-[#C8265A]">
                Suppression programmée — {remainingDays} jour{remainingDays > 1 ? "s" : ""} restant{remainingDays > 1 ? "s" : ""}
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-[#E1E6F0] md:text-[#334155]">
                La boutique <strong>{shopName}</strong> est actuellement hors ligne. Sans action de votre part, toutes ses données (produits, photos, vidéos et commandes) seront supprimées définitivement le <strong>{permanentFormatted}</strong>.
              </p>
              {error && <p role="alert" className="mt-2 text-xs font-bold text-[#FFC83D] md:text-[#C8265A]">{error}</p>}
            </div>
          </div>

          <button
            type="button"
            onClick={handleReactivate}
            disabled={loading}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full border-[2.5px] border-ink bg-[#0E7C66] px-5 py-3 text-xs font-black text-white shadow-[3px_3px_0_#0F1E3D] transition-transform hover:-translate-y-0.5 active:scale-95 disabled:opacity-60 md:rounded-xl md:border-0 md:shadow-sm"
          >
            {loading ? <JaaymaLoader size={20} /> : <RotateCcw size={15} />}
            Réactiver ma boutique
          </button>
        </div>
      </div>
    );
  }

  async function handleConfirmDelete() {
    setConfirmOpen(false);
    setLoading(true);
    setError(null);
    const res = await requestShopDeletion();
    if (res.error) {
      setError(res.error);
    } else {
      router.refresh();
    }
    setLoading(false);
  }

  return (
    <section className="mt-8 rounded-2xl border-[2.5px] border-[#C8265A]/60 bg-[#C8265A]/10 p-5 text-[#FFFBF2] md:col-span-2 md:border md:border-[#FECDD3] md:bg-[#FFF1F2] md:text-[#0F1E3D]">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-bricolage text-base font-black text-[#FF8BA7] md:text-[#BE123C]">
            Zone de danger — Supprimer ma boutique
          </h2>
          <p className="mt-1 max-w-2xl text-xs leading-5 text-[#E1E6F0] md:text-[#475569]">
            Votre boutique sera mise hors ligne immédiatement. Vous disposerez de <strong>30 jours</strong> pour changer d&apos;avis et la réactiver. Passé ces 30 jours, la boutique, ses produits, photos, vidéos et commandes seront supprimés définitivement.
          </p>
          {error && <p role="alert" className="mt-2 text-xs font-bold text-[#FFC83D] md:text-[#BE123C]">{error}</p>}
        </div>

        <button
          type="button"
          onClick={() => setConfirmOpen(true)}
          disabled={loading}
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full border-2 border-[#C8265A] bg-[#C8265A] px-5 py-3 text-xs font-black text-white shadow-[3px_3px_0_#0F1E3D] transition-transform hover:-translate-y-0.5 active:scale-95 disabled:opacity-60 md:rounded-xl md:border-0 md:shadow-sm"
        >
          {loading ? <JaaymaLoader size={20} /> : <Trash2 size={15} />}
          Supprimer ma boutique
        </button>
      </div>

      <ConfirmModal
        isOpen={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={handleConfirmDelete}
        title="Supprimer votre boutique ?"
        description={`"${shopName}" sera immédiatement retirée du web et d'Explorer. Vous aurez 30 jours pour la réactiver depuis votre espace vendeur avant suppression définitive de toutes vos photos, produits et données.`}
        confirmLabel="Oui, programmer la suppression"
        cancelLabel="Annuler"
        variant="danger"
        icon="warning"
        isLoading={loading}
      />
    </section>
  );
}
