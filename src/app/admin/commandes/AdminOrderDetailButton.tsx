"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ExternalLink, Eye, MapPin, MessageCircle, Package, X } from "lucide-react";
import { formatFcfa } from "@/lib/money";
import { JaaymaLoader } from "@/components/JaaymaLoader";
import { updateOrderStatusAction } from "@/app/actions/admin";

export type AdminOrderDetailProps = {
  id: string;
  reference: string;
  publicToken: string;
  customerName: string;
  customerPhone: string;
  deliveryAddress: string;
  deliveryZone: string | null;
  note: string | null;
  subtotal: number;
  deliveryFee: number;
  total: number;
  status: string;
  statusLabel: string;
  paymentLabel: string;
  createdAtLabel: string;
  shop: { name: string; slug: string };
  items: Array<{
    id: string;
    name: string;
    quantity: number;
    unitPrice: number;
    options: string | null;
  }>;
};

const ORDER_STATUS_OPTIONS = [
  { value: "NEW", label: "Nouvelle" },
  { value: "CONFIRMED", label: "Confirmée" },
  { value: "PAID", label: "Payée" },
  { value: "PREPARING", label: "En préparation" },
  { value: "OUT_FOR_DELIVERY", label: "En livraison" },
  { value: "DELIVERED", label: "Livrée" },
  { value: "CANCELLED", label: "Annulée" },
];

export default function AdminOrderDetailButton({ order }: { order: AdminOrderDetailProps }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [selectedStatus, setSelectedStatus] = useState(order.status);
  const [saving, setSaving] = useState(false);
  const [statusFeedback, setStatusFeedback] = useState<string | null>(null);

  const clientDigits = order.customerPhone.replace(/\D/g, "");
  const clientWaHref = clientDigits.length >= 8 ? `https://wa.me/${clientDigits}` : null;

  async function handleSaveStatus() {
    if (saving || selectedStatus === order.status) return;
    setSaving(true);
    setStatusFeedback(null);
    const res = await updateOrderStatusAction(order.id, selectedStatus);
    if ("error" in res && res.error) {
      setStatusFeedback(res.error);
    } else {
      setStatusFeedback("Statut mis à jour.");
      router.refresh();
    }
    setSaving(false);
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1 rounded-full border-2 border-ink bg-papier px-3 py-1 text-[11px] font-black text-ink shadow-[2px_2px_0_#0F1E3D] transition-transform hover:-translate-y-0.5"
      >
        <Eye size={12} /> Détails
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0A1530]/65 p-4 backdrop-blur-[2px]"
          onClick={() => setOpen(false)}
          role="presentation"
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-label={`Détail commande ${order.reference}`}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[88dvh] w-full max-w-lg overflow-y-auto rounded-[26px] border-[2.5px] border-ink bg-[#FFFBF2] p-5 text-ink shadow-[6px_6px_0_#0F1E3D] sm:p-6"
          >
            <div className="flex items-start justify-between gap-3 border-b border-ink/10 pb-4">
              <div>
                <p className="font-mono text-xs font-black text-[#9A6500]">{order.reference}</p>
                <h2 className="mt-1 font-bricolage text-xl font-black">{order.customerName}</h2>
                <p className="mt-0.5 text-xs text-muted">{order.createdAtLabel} · {order.shop.name}</p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Fermer"
                className="rounded-xl border-2 border-ink bg-white p-1.5 text-ink hover:bg-sun"
              >
                <X size={16} />
              </button>
            </div>

            <div className="mt-4 space-y-3 text-xs">
              <div className="rounded-xl border border-ink/15 bg-white p-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[10px] font-black uppercase tracking-wider text-muted">Client & Livraison</p>
                  {clientWaHref && (
                    <a
                      href={clientWaHref}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded-full border border-baobab/30 bg-[#E7F5EF] px-2.5 py-0.5 text-[10px] font-black text-[#087B5C] hover:brightness-95"
                    >
                      <MessageCircle size={11} /> WhatsApp client
                    </a>
                  )}
                </div>
                <p className="mt-1 font-bold text-ink">{order.customerPhone}</p>
                <p className="mt-1 flex items-start gap-1.5 text-muted">
                  <MapPin size={13} className="mt-0.5 shrink-0 text-[#9A6500]" />
                  <span>
                    {order.deliveryAddress}
                    {order.deliveryZone ? ` (${order.deliveryZone})` : ""}
                  </span>
                </p>
                {order.note && (
                  <p className="mt-2 rounded-lg bg-[#FFFBF2] px-2.5 py-1.5 text-[11px] italic text-ink">
                    Note : « {order.note} »
                  </p>
                )}
              </div>

              <div className="rounded-xl border border-ink/15 bg-white p-3">
                <p className="mb-2 flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-muted">
                  <Package size={12} /> Articles ({order.items.length})
                </p>
                <div className="divide-y divide-ink/10">
                  {order.items.map((item) => (
                    <div key={item.id} className="flex items-start justify-between gap-2 py-2">
                      <div className="min-w-0">
                        <p className="font-bold text-ink">
                          {item.quantity} × {item.name}
                        </p>
                        {item.options && (
                          <p className="text-[10px] text-muted">{item.options}</p>
                        )}
                      </div>
                      <p className="shrink-0 font-bold text-ink">{formatFcfa(item.unitPrice * item.quantity)}</p>
                    </div>
                  ))}
                </div>
                <div className="mt-2 space-y-1 border-t border-ink/10 pt-2 text-[11px]">
                  <div className="flex justify-between text-muted">
                    <span>Sous-total</span>
                    <span>{formatFcfa(order.subtotal)}</span>
                  </div>
                  <div className="flex justify-between text-muted">
                    <span>Livraison</span>
                    <span>{formatFcfa(order.deliveryFee)}</span>
                  </div>
                  <div className="flex justify-between font-bricolage text-sm font-black text-ink">
                    <span>Total ({order.paymentLabel})</span>
                    <span>{formatFcfa(order.total)}</span>
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-ink/15 bg-white p-3">
                <p className="mb-2 text-[10px] font-black uppercase tracking-wider text-muted">Intervention Support (Statut)</p>
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    aria-label="Modifier le statut de la commande"
                    value={selectedStatus}
                    onChange={(e) => setSelectedStatus(e.target.value)}
                    disabled={saving}
                    className="min-w-0 flex-1 rounded-xl border-2 border-ink bg-papier px-3 py-2 text-xs font-bold text-ink"
                  >
                    {ORDER_STATUS_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>{opt.label}</option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={handleSaveStatus}
                    disabled={saving || selectedStatus === order.status}
                    className="inline-flex items-center gap-1 rounded-xl border-2 border-ink bg-sun px-3.5 py-2 text-xs font-black text-ink shadow-[2px_2px_0_#0F1E3D] disabled:opacity-50"
                  >
                    {saving && <JaaymaLoader variant="mini-ink" size={16} />}
                    Appliquer
                  </button>
                </div>
                {statusFeedback && <p className="mt-1.5 text-[11px] font-bold text-baobab">{statusFeedback}</p>}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <span className="rounded-full border border-ink/15 bg-ink/5 px-3 py-1 text-[11px] font-black text-ink">
                  Statut actuel : {order.statusLabel}
                </span>
                <a
                  href={`/${order.shop.slug}/commande/${order.publicToken}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-full border-2 border-ink bg-sun px-3.5 py-1.5 text-xs font-black text-ink shadow-[2px_2px_0_#0F1E3D] hover:-translate-y-0.5"
                >
                  Page de suivi <ExternalLink size={12} />
                </a>
              </div>
            </div>
          </section>
        </div>
      )}
    </>
  );
}

