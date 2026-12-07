"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { Save } from "lucide-react";
import { JaaymaLoader } from "@/components/JaaymaLoader";
import { setSubscriptionPlanSettings } from "@/app/actions/admin";
import { formatFcfa } from "@/lib/money";
import { adminPanelClass } from "../AdminUI";

type PlanSettings = {
  monthlyPrice: string;
  sixMonthDiscountPercent: string;
  twelveMonthDiscountPercent: string;
};

export default function ProPriceControl({
  initialPrice,
  initialProPlusPrice = 10000,
  initialPro6MonthDiscountPercent = 0,
  initialPro12MonthDiscountPercent = 0,
  initialProPlus6MonthDiscountPercent = 0,
  initialProPlus12MonthDiscountPercent = 0,
}: {
  initialPrice: number;
  initialProPlusPrice?: number;
  initialPro6MonthDiscountPercent?: number;
  initialPro12MonthDiscountPercent?: number;
  initialProPlus6MonthDiscountPercent?: number;
  initialProPlus12MonthDiscountPercent?: number;
}) {
  const [pro, setPro] = useState<PlanSettings>({
    monthlyPrice: String(initialPrice),
    sixMonthDiscountPercent: String(initialPro6MonthDiscountPercent),
    twelveMonthDiscountPercent: String(initialPro12MonthDiscountPercent),
  });
  const [proPlus, setProPlus] = useState<PlanSettings>({
    monthlyPrice: String(initialProPlusPrice),
    sixMonthDiscountPercent: String(initialProPlus6MonthDiscountPercent),
    twelveMonthDiscountPercent: String(initialProPlus12MonthDiscountPercent),
  });
  const [pendingPlan, setPendingPlan] = useState<"pro" | "pro_plus" | null>(null);
  const [message, setMessage] = useState<{ plan: "pro" | "pro_plus"; text: string; error: boolean } | null>(null);

  async function savePlan(plan: "pro" | "pro_plus", event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pendingPlan) return;

    const settings = plan === "pro_plus" ? proPlus : pro;
    const monthlyPrice = Number(settings.monthlyPrice);
    const sixMonthDiscountPercent = Number(settings.sixMonthDiscountPercent);
    const twelveMonthDiscountPercent = Number(settings.twelveMonthDiscountPercent);
    if (!Number.isSafeInteger(monthlyPrice) || monthlyPrice < 1 || monthlyPrice > 100_000_000) {
      setMessage({ plan, text: "Le tarif mensuel doit être un montant entier valide en FCFA.", error: true });
      return;
    }
    if (
      !Number.isSafeInteger(sixMonthDiscountPercent) || sixMonthDiscountPercent < 0 || sixMonthDiscountPercent > 90 ||
      !Number.isSafeInteger(twelveMonthDiscountPercent) || twelveMonthDiscountPercent < 0 || twelveMonthDiscountPercent > 90
    ) {
      setMessage({ plan, text: "Chaque réduction doit être comprise entre 0 et 90 %.", error: true });
      return;
    }

    setPendingPlan(plan);
    setMessage(null);
    try {
      const result = await setSubscriptionPlanSettings(
        plan,
        monthlyPrice,
        sixMonthDiscountPercent,
        twelveMonthDiscountPercent
      );
      if ("error" in result) {
        setMessage({ plan, text: result.error ?? "Impossible d’enregistrer ces réglages.", error: true });
      } else {
        const update = {
          monthlyPrice: String(result.monthlyPrice),
          sixMonthDiscountPercent: String(result.sixMonthDiscountPercent),
          twelveMonthDiscountPercent: String(result.twelveMonthDiscountPercent),
        };
        if (plan === "pro_plus") setProPlus(update);
        else setPro(update);
        setMessage({ plan, text: `Les tarifs et offres ${plan === "pro_plus" ? "Pro+" : "Pro"} ont été mis à jour.`, error: false });
      }
    } catch {
      setMessage({ plan, text: "Impossible d’enregistrer ces réglages. Réessayez.", error: true });
    } finally {
      setPendingPlan(null);
    }
  }

  const renderPlan = (plan: "pro" | "pro_plus", settings: PlanSettings, setter: (value: PlanSettings) => void) => {
    const label = plan === "pro_plus" ? "Pro+" : "Pro";
    const price = Number(settings.monthlyPrice) || 0;
    const sixPercent = Number(settings.sixMonthDiscountPercent) || 0;
    const twelvePercent = Number(settings.twelveMonthDiscountPercent) || 0;
    const pending = pendingPlan === plan;
    const currentMessage = message?.plan === plan ? message : null;

    return (
      <section key={plan} className={`${adminPanelClass()} p-5 sm:p-6`}>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <span className="rounded-full border border-ink/20 bg-sun/20 px-2.5 py-0.5 text-[10px] font-black uppercase text-ink">
              Plan {label}
            </span>
            <h2 className="mt-2 font-bricolage text-lg font-black">Tarifs et offres {label}</h2>
            <p className="mt-1 max-w-xl text-xs leading-5 text-muted">
              Le prix mensuel sert de base. Une réduction à 0 % masque l’offre correspondante sur l’accueil et dans l’abonnement.
            </p>
          </div>
        </div>

        <form onSubmit={(event) => savePlan(plan, event)} className="mt-4 space-y-3">
          <div className="grid gap-3 sm:grid-cols-3">
            <label className="text-xs font-black text-ink">
              Prix mensuel (FCFA)
              <input
                type="number"
                inputMode="numeric"
                min={1}
                max={100_000_000}
                step={1}
                required
                value={settings.monthlyPrice}
                onChange={(event) => setter({ ...settings, monthlyPrice: event.target.value })}
                disabled={pending}
                className="mt-1.5 w-full rounded-xl border-2 border-ink bg-white px-3 py-2.5 text-sm font-black text-ink outline-none focus:ring-2 focus:ring-sun disabled:opacity-70"
              />
            </label>
            <label className="text-xs font-black text-ink">
              Réduction 6 mois (%)
              <input
                type="number"
                inputMode="numeric"
                min={0}
                max={90}
                step={1}
                required
                value={settings.sixMonthDiscountPercent}
                onChange={(event) => setter({ ...settings, sixMonthDiscountPercent: event.target.value })}
                disabled={pending}
                className="mt-1.5 w-full rounded-xl border-2 border-ink bg-white px-3 py-2.5 text-sm font-black text-ink outline-none focus:ring-2 focus:ring-sun disabled:opacity-70"
              />
            </label>
            <label className="text-xs font-black text-ink">
              Réduction 12 mois (%)
              <input
                type="number"
                inputMode="numeric"
                min={0}
                max={90}
                step={1}
                required
                value={settings.twelveMonthDiscountPercent}
                onChange={(event) => setter({ ...settings, twelveMonthDiscountPercent: event.target.value })}
                disabled={pending}
                className="mt-1.5 w-full rounded-xl border-2 border-ink bg-white px-3 py-2.5 text-sm font-black text-ink outline-none focus:ring-2 focus:ring-sun disabled:opacity-70"
              />
            </label>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs font-semibold leading-5 text-muted">
              {sixPercent > 0 && `6 mois : ${formatFcfa(Math.max(1, Math.round(price * 6 * (100 - sixPercent) / 100)))} (-${sixPercent} %). `}
              {twelvePercent > 0 && `12 mois : ${formatFcfa(Math.max(1, Math.round(price * 12 * (100 - twelvePercent) / 100)))} (-${twelvePercent} %).`}
              {sixPercent === 0 && twelvePercent === 0 && "Aucune offre longue durée n’est publiée pour ce plan."}
            </p>
            <button
              type="submit"
              disabled={pending}
              className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl border-2 border-ink bg-sun px-4 text-xs font-black text-ink shadow-[2px_2px_0_#0F1E3D] transition-transform active:scale-95 disabled:cursor-wait disabled:opacity-70"
            >
              {pending ? <JaaymaLoader variant="mini-ink" size={28} /> : <Save size={15} />}
              {pending ? "Enregistrement…" : "Enregistrer le plan"}
            </button>
          </div>
        </form>
        {currentMessage && (
          <p role={currentMessage.error ? "alert" : "status"} className={`mt-3 text-xs font-bold ${currentMessage.error ? "text-hibiscus" : "text-baobab"}`}>
            {currentMessage.text}
          </p>
        )}
      </section>
    );
  };

  return <div className="mb-5 space-y-4">{renderPlan("pro", pro, setPro)}{renderPlan("pro_plus", proPlus, setProPlus)}</div>;
}
