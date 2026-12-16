import { AlertTriangle, CheckCircle2, Store } from "lucide-react";
import type { ShopModerationEventType } from "@/lib/shop-reports";

type ModerationEvent = {
  id: string;
  type: ShopModerationEventType;
  level: number;
  confirmedReportCount: number;
  message: string;
  createdAt: Date;
};

export default function ShopModerationNotice({
  shopStatus,
  events,
}: {
  shopStatus?: string;
  events: ModerationEvent[];
}) {
  const latest = events[0];
  const suspended = shopStatus === "SUSPENDED";
  if (!suspended && !latest) return null;
  const reinstated = !suspended && latest?.type === "REINSTATED";

  return (
    <section
      aria-live="polite"
      className={`mx-4 mb-4 rounded-2xl border-2 p-4 shadow-[3px_3px_0_#0F1E3D] md:mx-6 md:mb-5 md:p-5 ${
        suspended
          ? "border-[#C8265A]/40 bg-[#FFF0F3] text-[#781C37]"
          : reinstated
            ? "border-[#0E7C66]/30 bg-[#EAF7F2] text-[#075A4B]"
            : "border-[#9A6500]/35 bg-[#FFF7DA] text-[#513B0A]"
      }`}
    >
      <div className="flex items-start gap-3">
        <span className="mt-0.5 shrink-0">
          {suspended ? <Store size={20} /> : <AlertTriangle size={20} />}
        </span>
        <div className="min-w-0">
          <h2 className="font-bricolage text-sm font-black">
          {suspended ? "Boutique suspendue" : reinstated ? "Boutique rétablie" : latest?.type === "WARNING" ? "Avertissement concernant votre boutique" : "Information sur votre boutique"}
          </h2>
          <p className="mt-1 text-xs leading-5">
            {suspended
              ? "Votre boutique n’est plus visible publiquement. Contactez l’équipe Jaaymaa si vous souhaitez demander un réexamen."
              : latest?.message}
          </p>
          {reinstated && (
            <p className="mt-2 inline-flex items-center gap-1.5 text-[11px] font-bold text-[#086B58]">
              <CheckCircle2 size={14} /> Boutique rétablie par l’administration
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
