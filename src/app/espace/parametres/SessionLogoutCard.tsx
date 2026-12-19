"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { logoutSeller } from "@/app/actions/auth";
import ConfirmModal from "@/components/ConfirmModal";

/** Carte de gestion de session et déconnexion de l'appareil courant. */
export default function SessionLogoutCard() {
  const router = useRouter();
  const [showModal, setShowModal] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState(false);

  async function handleConfirmLogout() {
    setIsLoggingOut(true);
    setLogoutError(false);
    try {
      await logoutSeller();
      router.push("/connexion");
      router.refresh();
    } catch {
      setLogoutError(true);
      setIsLoggingOut(false);
    }
  }

  return (
    <section
      className="min-w-0 rounded-2xl border border-[#E2E8F0] bg-white p-4 text-[#0F1E3D] shadow-[0_8px_24px_rgba(4,12,33,0.18)] sm:p-5 md:p-6 md:shadow-sm"
      aria-labelledby="session-card-title"
    >
      <div className="flex flex-col gap-4">
        <div className="flex items-start gap-3.5">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#FFF5F7] text-[#C8265A]">
            <LogOut size={19} strokeWidth={2.3} aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-[11px] font-black uppercase tracking-[0.12em] text-[#C8265A]">
              Session
            </p>
            <h2 id="session-card-title" className="mt-0.5 font-bricolage text-lg font-black leading-tight text-[#0F1E3D]">
              Appareil connecté
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-[#64748B]">
              Déconnectez-vous si vous utilisez un téléphone ou un ordinateur partagé.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            setLogoutError(false);
            setShowModal(true);
          }}
          className="inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-full border border-[#F5C2D0] bg-white px-5 py-2 text-xs font-black text-[#C8265A] transition-colors hover:bg-[#FFF5F7] sm:w-auto sm:self-start"
        >
          <LogOut size={14} strokeWidth={2.4} aria-hidden="true" />
          Se déconnecter
        </button>
      </div>

      <ConfirmModal
        isOpen={showModal}
        onClose={() => {
          if (!isLoggingOut) setShowModal(false);
        }}
        onConfirm={handleConfirmLogout}
        title="Se déconnecter ?"
        description={
          logoutError
            ? "La déconnexion n’a pas abouti. Vérifiez votre connexion puis réessayez."
            : "Vous devrez vous reconnecter avec votre numéro de téléphone pour gérer votre boutique."
        }
        confirmLabel="Oui, me déconnecter"
        cancelLabel="Rester connecté"
        variant="danger"
        icon="logout"
        isLoading={isLoggingOut}
      />
    </section>
  );
}
