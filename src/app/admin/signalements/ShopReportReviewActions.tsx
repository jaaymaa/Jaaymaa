"use client";

import { useState, useTransition } from "react";
import { Check, LoaderCircle, X } from "lucide-react";
import { reviewShopReportAction } from "./actions";

export default function ShopReportReviewActions({ reportId }: { reportId: string }) {
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  function review(decision: "CONFIRMED" | "DISMISSED") {
    setError("");
    setMessage("");
    startTransition(async () => {
      const result = await reviewShopReportAction(reportId, decision);
      if (result.error) setError(result.error);
      else setMessage(result.message || "Signalement traité.");
    });
  }

  return (
    <div className="mt-4 border-t border-ink/10 pt-3">
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={pending}
          onClick={() => review("CONFIRMED")}
          className="inline-flex min-h-10 items-center gap-2 rounded-full border-2 border-ink bg-sun px-4 py-2 text-xs font-black text-ink shadow-[2px_2px_0_#0F1E3D] transition-transform hover:-translate-y-0.5 disabled:opacity-60"
        >
          {pending ? <LoaderCircle size={14} className="animate-spin" /> : <Check size={14} />}
          Confirmer le signalement
        </button>
        <button
          type="button"
          disabled={pending}
          onClick={() => review("DISMISSED")}
          className="inline-flex min-h-10 items-center gap-2 rounded-full border-2 border-ink/15 bg-papier px-4 py-2 text-xs font-black text-ink transition-colors hover:bg-white disabled:opacity-60"
        >
          <X size={14} /> Classer sans suite
        </button>
      </div>
      {error && <p role="alert" className="mt-2 text-xs font-semibold text-[#9B1741]">{error}</p>}
      {message && <p role="status" className="mt-2 text-xs font-semibold text-[#086B58]">{message}</p>}
    </div>
  );
}
