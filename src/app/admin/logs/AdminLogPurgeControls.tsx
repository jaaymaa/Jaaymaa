"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import ConfirmModal from "@/components/ConfirmModal";
import { JaaymaLoader } from "@/components/JaaymaLoader";
import { purgeSystemLogsAction } from "./actions";

export default function AdminLogPurgeControls({ totalLogs }: { totalLogs: number }) {
  const router = useRouter();
  const [confirmMode, setConfirmMode] = useState<"old" | "all" | null>(null);
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  async function handleConfirmPurge() {
    if (!confirmMode) return;
    const mode = confirmMode;
    setConfirmMode(null);
    setLoading(true);
    setFeedback(null);
    try {
      const fd = new FormData();
      fd.set("mode", mode);
      const res = await purgeSystemLogsAction(fd);
      setFeedback(
        res.deleted > 0
          ? `${res.deleted} événement${res.deleted > 1 ? "s" : ""} supprimé${res.deleted > 1 ? "s" : ""}.`
          : "Aucun événement à supprimer."
      );
      router.refresh();
    } catch {
      setFeedback("Erreur lors de la purge des logs.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex flex-col items-end gap-1.5">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setConfirmMode("old")}
          disabled={loading || totalLogs === 0}
          className="inline-flex items-center gap-1.5 rounded-xl border-2 border-ink/20 bg-white px-3 py-2.5 text-xs font-bold text-ink hover:border-ink disabled:opacity-50"
          title="Supprimer les logs de plus de 30 jours"
        >
          {loading ? <JaaymaLoader variant="mini-ink" size={18} /> : <Trash2 size={14} />}
          Purger &gt; 30j
        </button>
        <button
          type="button"
          onClick={() => setConfirmMode("all")}
          disabled={loading || totalLogs === 0}
          className="inline-flex items-center gap-1.5 rounded-xl border-2 border-hibiscus/30 bg-hibiscus/10 px-3 py-2.5 text-xs font-black text-[#8C1C41] hover:border-hibiscus disabled:opacity-50"
          title="Vider tout le journal D1"
        >
          <Trash2 size={14} />
          Tout vider
        </button>
      </div>
      {feedback && <p role="status" className="text-[11px] font-bold text-baobab">{feedback}</p>}

      <ConfirmModal
        isOpen={confirmMode !== null}
        onClose={() => setConfirmMode(null)}
        onConfirm={handleConfirmPurge}
        title={confirmMode === "all" ? "Vider tous les logs ?" : "Purger les anciens logs ?"}
        description={
          confirmMode === "all"
            ? "Tous les événements enregistrés dans le journal D1 seront supprimés définitivement."
            : "Tous les événements datant de plus de 30 jours seront supprimés."
        }
        confirmLabel={confirmMode === "all" ? "Oui, tout vider" : "Oui, purger > 30j"}
        cancelLabel="Annuler"
        variant={confirmMode === "all" ? "danger" : "warning"}
        icon="warning"
        isLoading={loading}
      />
    </div>
  );
}
