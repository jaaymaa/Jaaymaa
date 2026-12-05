"use client";

import { useState } from "react";
import { ExternalLink, Eye, MapPin, Package, X } from "lucide-react";
import { formatFcfa } from "@/lib/money";

export type AdminOrderDetailProps = {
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

export default function AdminOrderDetailButton({ order }: { order: AdminOrderDetailProps }) {
  const [open, setOpen] = useState(false);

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
                <p className="text-[10px] font-black uppercase tracking-wider text-muted">Client & Livraison</p>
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

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <span className="rounded-full border border-ink/15 bg-ink/5 px-3 py-1 text-[11px] font-black text-ink">
                  Statut : {order.statusLabel}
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
