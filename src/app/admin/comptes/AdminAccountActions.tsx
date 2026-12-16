"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Copy, KeyRound, MessageCircle, Trash2 } from "lucide-react";
import ConfirmModal from "@/components/ConfirmModal";
import { JaaymaLoader } from "@/components/JaaymaLoader";
import { deleteAccountAction, resetSellerPasswordAction } from "@/app/actions/admin";

function waUrl(phone: string) {
  const digits = phone.replace(/\D/g, "");
  return digits.length >= 8 ? `https://wa.me/${digits}` : null;
}

export default function AdminAccountActions({
  userId,
  name,
  phone,
  shopCount,
}: {
  userId: string;
  name: string;
  phone: string;
  shopCount: number;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [confirmMode, setConfirmMode] = useState<"reset" | "delete" | null>(null);
  const [tempPassword, setTempPassword] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const whatsappHref = waUrl(phone);

  async function handleConfirm() {
    const mode = confirmMode;
    setConfirmMode(null);
    if (!mode) return;

    setLoading(true);
    setError(null);
    setTempPassword(null);

    if (mode === "reset") {
      const res = await resetSellerPasswordAction(userId);
      if ("error" in res && res.error) {
        setError(res.error);
      } else if ("tempPassword" in res && res.tempPassword) {
        setTempPassword(res.tempPassword);
      }
    } else {
      const res = await deleteAccountAction(userId);
      if ("error" in res && res.error) {
        setError(res.error);
      } else {
        router.refresh();
      }
    }
    setLoading(false);
  }

  async function copyPassword() {
    if (!tempPassword) return;
    await navigator.clipboard.writeText(tempPassword).catch(() => undefined);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="flex flex-col items-end gap-1.5">
      <div className="flex flex-wrap items-center justify-end gap-1.5">
        {whatsappHref && (
          <a
            href={whatsappHref}
            target="_blank"
            rel="noreferrer"
            title="Contacter sur WhatsApp"
            className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#0E7C66]/25 bg-[#E7F5EF]/70 px-2.5 text-xs font-semibold text-[#087B5C] transition-colors hover:bg-[#E7F5EF]"
          >
            <MessageCircle size={12} /> WhatsApp
          </a>
        )}
        <button
          type="button"
          onClick={() => setConfirmMode("reset")}
          disabled={loading}
          title="Générer un mot de passe temporaire"
          className="inline-flex h-8 items-center gap-1 rounded-lg border border-ink/15 bg-white px-2.5 text-xs font-semibold text-ink transition-colors hover:bg-[#F5F2EB] disabled:opacity-50"
        >
          {loading ? <JaaymaLoader variant="mini-ink" size={16} /> : <KeyRound size={12} />}
          Reset MDP
        </button>
        {shopCount === 0 && (
          <button
            type="button"
            onClick={() => setConfirmMode("delete")}
            disabled={loading}
            title="Supprimer ce compte sans boutique"
            className="inline-flex h-8 items-center gap-1 rounded-lg border border-hibiscus/25 bg-white px-2.5 text-xs font-semibold text-[#A51F49] transition-colors hover:bg-hibiscus/[0.06] disabled:opacity-50"
          >
            <Trash2 size={12} /> Supprimer
          </button>
        )}
      </div>

      {tempPassword && (
        <div className="flex items-center gap-2 rounded-xl border-2 border-baobab bg-[#E7F5EF] px-3 py-1.5 text-[11px] font-bold text-[#087B5C]">
          <span>MDP temporaire : <code className="font-mono font-black text-ink">{tempPassword}</code></span>
          <button type="button" onClick={copyPassword} className="rounded border border-ink/20 bg-white px-1.5 py-0.5 text-[10px] text-ink">
            {copied ? <Check size={11} /> : <Copy size={11} />}
          </button>
        </div>
      )}

      {error && <p role="alert" className="text-[10px] font-bold text-[#A51F49]">{error}</p>}

      <ConfirmModal
        isOpen={confirmMode !== null}
        onClose={() => setConfirmMode(null)}
        onConfirm={handleConfirm}
        title={confirmMode === "reset" ? "Réinitialiser le mot de passe ?" : "Supprimer ce compte vendeur ?"}
        description={
          confirmMode === "reset"
            ? `Un nouveau mot de passe temporaire sera généré pour "${name || phone}" et ses sessions actives seront révoquées.`
            : `Le compte "${name || phone}" (sans boutique) sera définitivement supprimé.`
        }
        confirmLabel={confirmMode === "reset" ? "Oui, réinitialiser" : "Oui, supprimer"}
        cancelLabel="Annuler"
        variant={confirmMode === "delete" ? "danger" : "warning"}
        icon="warning"
        isLoading={loading}
      />
    </div>
  );
}
