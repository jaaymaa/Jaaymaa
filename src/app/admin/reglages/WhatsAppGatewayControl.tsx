"use client";

import { useState } from "react";
import { CheckCircle2, CircleAlert, MessageSquare, QrCode, RefreshCw, Send, WifiOff, X } from "lucide-react";
import { JaaymaLoader } from "@/components/JaaymaLoader";
import { checkWhatsAppGatewayStatusAction, sendWhatsAppTestAction } from "@/app/actions/admin";
import { adminPanelClass } from "../AdminUI";

type GatewayStatus = {
  configured: boolean;
  reachable: boolean;
  connected: boolean;
  hasQr?: boolean;
  error?: string;
};

type LatestWhatsappLog = {
  level: "info" | "warn" | "error";
  message: string;
  detailsJson: string | null;
  createdAt: string;
};

type QrPayload = {
  configured: boolean;
  connected: boolean;
  hasQr: boolean;
  qrDataUrl: string | null;
  error: string | null;
};

function formatShortTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString("fr-FR", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Africa/Dakar",
  });
}

function summarizeLogDetail(detailsJson: string | null): string | null {
  if (!detailsJson) return null;
  try {
    const parsed = JSON.parse(detailsJson) as { code?: number | string; detail?: string; error?: string };
    const parts = [
      parsed.code !== undefined ? `code ${parsed.code}` : null,
      parsed.detail || parsed.error || null,
    ].filter(Boolean);
    return parts.length ? parts.join(" · ") : null;
  } catch {
    return null;
  }
}

export default function WhatsAppGatewayControl({
  initialStatus,
  latestLog = null,
}: {
  initialStatus: GatewayStatus;
  latestLog?: LatestWhatsappLog | null;
}) {
  const [status, setStatus] = useState<GatewayStatus>(initialStatus);
  const [checking, setChecking] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testNotice, setTestNotice] = useState<string | null>(null);
  const [qrOpen, setQrOpen] = useState(false);
  const [qrLoading, setQrLoading] = useState(false);
  const [qrData, setQrData] = useState<QrPayload | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  async function handleSendTest() {
    if (testing) return;
    setTesting(true);
    setActionError(null);
    setTestNotice(null);
    const res = await sendWhatsAppTestAction();
    if ("error" in res && res.error) {
      setActionError(res.error);
    } else if ("success" in res && res.success) {
      setTestNotice(`Message test envoyé au ${res.phone}.`);
    }
    setTesting(false);
  }

  async function handleRefreshStatus() {
    if (checking) return;
    setChecking(true);
    setActionError(null);
    const res = await checkWhatsAppGatewayStatusAction();
    if ("error" in res && res.error) {
      setActionError(res.error);
    } else if ("status" in res && res.status) {
      setStatus(res.status);
    }
    setChecking(false);
  }

  async function loadQrCode() {
    setQrOpen(true);
    setQrLoading(true);
    setActionError(null);
    try {
      const response = await fetch("/api/admin/whatsapp/qr", { cache: "no-store" });
      const payload = (await response.json()) as QrPayload & { error?: string };
      if (!response.ok) {
        setActionError(payload.error || "Impossible de récupérer le QR code.");
      } else {
        setQrData(payload);
        setStatus((prev) => ({
          ...prev,
          configured: payload.configured,
          connected: payload.connected,
          hasQr: payload.hasQr,
          reachable: !payload.error,
        }));
      }
    } catch {
      setActionError("Erreur réseau lors de la récupération du QR code.");
    } finally {
      setQrLoading(false);
    }
  }

  const badge = !status.configured
    ? { text: "Non configurée", cls: "border-ink/20 bg-ink/5 text-muted" }
    : !status.reachable
      ? { text: "Hors ligne / Réveil", cls: "border-hibiscus/30 bg-hibiscus/10 text-[#8C1C41]" }
      : status.connected
        ? { text: "WhatsApp connecté", cls: "border-baobab/30 bg-baobab/10 text-baobab" }
        : { text: status.hasQr ? "QR prêt à scanner" : "Session déconnectée", cls: "border-amber-500/30 bg-amber-100 text-amber-900" };

  return (
    <section className={`${adminPanelClass()} mb-5 p-5 sm:p-6`}>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <span
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-ink/10 ${
              status.connected
                ? "bg-baobab/10 text-baobab"
                : status.reachable
                  ? "bg-sun/20 text-[#9A6500]"
                  : "bg-hibiscus/10 text-hibiscus"
            }`}
          >
            {status.connected ? <CheckCircle2 size={18} /> : status.reachable ? <MessageSquare size={18} /> : <WifiOff size={18} />}
          </span>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-bricolage text-lg font-black">Passerelle WhatsApp (OTP)</h2>
              <span className={`rounded-full border px-2.5 py-0.5 text-[10px] font-black uppercase ${badge.cls}`}>
                {badge.text}
              </span>
            </div>
            <p className="mt-1 max-w-2xl text-xs leading-5 text-muted">
              {!status.configured
                ? "Configurez WHATSAPP_GATEWAY_URL et WHATSAPP_GATEWAY_SECRET sur le Worker Cloudflare."
                : status.connected
                  ? "La session Baileys est active. Les codes OTP et confirmations peuvent être envoyés sur WhatsApp."
                  : status.reachable
                    ? "La passerelle répond mais aucune session WhatsApp n’est connectée. Scannez le QR code ci-contre sans exposer le secret."
                    : `Passerelle injoignable${status.error ? ` (${status.error})` : ""}. Si le serveur Render était en veille, réessayez dans quelques secondes.`}
            </p>
            {latestLog && (
              <p
                className={`mt-2 flex flex-wrap items-center gap-1.5 text-[11px] font-semibold ${
                  latestLog.level === "error"
                    ? "text-[#8C1C41]"
                    : latestLog.level === "warn"
                      ? "text-[#8A5A00]"
                      : "text-baobab"
                }`}
              >
                {latestLog.level === "error" && <CircleAlert size={13} className="shrink-0" />}
                <span>
                  Dernier événement ({formatShortTimestamp(latestLog.createdAt)}) : {latestLog.message}
                  {summarizeLogDetail(latestLog.detailsJson) ? ` — ${summarizeLogDetail(latestLog.detailsJson)}` : ""}
                </span>
              </p>
            )}
            {testNotice && <p role="status" className="mt-2 text-xs font-bold text-baobab">{testNotice}</p>}
            {actionError && <p role="alert" className="mt-2 text-xs font-bold text-hibiscus">{actionError}</p>}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:shrink-0">
          <button
            type="button"
            onClick={handleRefreshStatus}
            disabled={checking}
            className="inline-flex min-h-10 items-center gap-2 rounded-xl border-2 border-ink bg-white px-3.5 py-2 text-xs font-black text-ink shadow-[2px_2px_0_#0F1E3D] transition-transform hover:-translate-y-0.5 disabled:opacity-60"
          >
            {checking ? <JaaymaLoader variant="mini-ink" size={22} /> : <RefreshCw size={14} />}
            Vérifier l’état
          </button>
          {status.configured && status.connected && (
            <button
              type="button"
              onClick={handleSendTest}
              disabled={testing}
              className="inline-flex min-h-10 items-center gap-2 rounded-xl border-2 border-ink bg-sun px-3.5 py-2 text-xs font-black text-ink shadow-[2px_2px_0_#0F1E3D] transition-transform hover:-translate-y-0.5 disabled:opacity-60"
            >
              {testing ? <JaaymaLoader variant="mini-ink" size={22} /> : <Send size={14} />}
              Tester l’envoi
            </button>
          )}
          {status.configured && !status.connected && (
            <button
              type="button"
              onClick={loadQrCode}
              disabled={qrLoading}
              className="inline-flex min-h-10 items-center gap-2 rounded-xl border-2 border-ink bg-sun px-3.5 py-2 text-xs font-black text-ink shadow-[2px_2px_0_#0F1E3D] transition-transform hover:-translate-y-0.5 disabled:opacity-60"
            >
              <QrCode size={14} />
              Afficher le QR Code
            </button>
          )}
        </div>
      </div>

      {qrOpen && (
        <div className="mt-4 rounded-2xl border-2 border-ink bg-white p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-bricolage text-sm font-black text-ink">Jumelage WhatsApp sécurisé</h3>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={loadQrCode}
                disabled={qrLoading}
                className="inline-flex items-center gap-1 rounded-lg border border-ink/15 bg-papier px-2.5 py-1 text-[11px] font-bold text-ink hover:bg-sun/30"
              >
                <RefreshCw size={12} /> Actualiser QR
              </button>
              <button
                type="button"
                onClick={() => setQrOpen(false)}
                aria-label="Fermer l’aperçu QR"
                className="rounded-lg border border-ink/15 p-1 text-muted hover:text-ink"
              >
                <X size={14} />
              </button>
            </div>
          </div>

          {qrLoading ? (
            <div className="flex items-center justify-center gap-2 py-8 text-xs font-bold text-muted">
              <JaaymaLoader size={28} /> Récupération du QR code depuis la passerelle…
            </div>
          ) : qrData?.connected ? (
            <div className="py-6 text-center text-sm font-bold text-baobab">
              WhatsApp est maintenant connecté ✅
            </div>
          ) : qrData?.qrDataUrl ? (
            <div className="mt-3 flex flex-col items-center text-center">
              <div className="overflow-hidden rounded-2xl border-2 border-ink bg-white p-2 shadow-[3px_3px_0_#0F1E3D]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={qrData.qrDataUrl}
                  alt="QR code de jumelage WhatsApp"
                  width={260}
                  height={260}
                  className="block h-[260px] w-[260px]"
                />
              </div>
              <p className="mt-3 text-xs font-semibold text-muted">
                Ouvrez WhatsApp &gt; Appareils connectés &gt; Connecter un appareil, puis scannez ce code.
              </p>
            </div>
          ) : (
            <div className="py-6 text-center text-xs text-muted">
              {qrData?.error || "QR code en cours de génération côté passerelle. Cliquez sur Actualiser QR dans 3 secondes."}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
