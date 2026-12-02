"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ChevronRight, Download, Search } from "lucide-react";
import { formatFcfa } from "@/lib/money";

export type OrderListItem = {
  id: string;
  reference: string;
  customerName: string;
  customerPhone: string;
  status: string;
  paymentStatus: string;
  paymentMethod: string;
  total: number;
  createdAt: string;
  itemsSummary: string;
};

type FilterKey = "all" | "new" | "paid" | "preparing" | "delivered";

const FILTERS: { key: FilterKey; label: string }[] = [
  { key: "all", label: "Toutes" },
  { key: "new", label: "Nouvelles" },
  { key: "preparing", label: "En prép." },
  { key: "paid", label: "Payées" },
  { key: "delivered", label: "Livrées" },
];

const PAYMENT_METHOD_LABEL: Record<string, string> = {
  wave: "Wave",
  orange_money: "Orange Money",
  cash: "Espèces",
};

function sanitizeCsvCell(value: string | number): string {
  const str = String(value ?? "");
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

function getStatusBadge(status: string) {
  switch (status.toLowerCase()) {
    case "new":
      return { label: "Nouvelle", mobileLabel: "NOUVELLE", mobileColor: "#C8265A", desktopClass: "bg-[#FCE7EC] text-[#C8265A]" };
    case "preparing":
      return { label: "En préparation", mobileLabel: "EN PRÉP.", mobileColor: "#0E7C66", desktopClass: "bg-[#D9F1E9] text-[#075F4D]" };
    case "out_for_delivery":
      return { label: "En route", mobileLabel: "EN ROUTE", mobileColor: "#B4531E", desktopClass: "bg-[#FEF3D6] text-[#8A5A00]" };
    case "delivered":
      return { label: "Livrée", mobileLabel: "LIVRÉE", mobileColor: "#3F4B69", desktopClass: "bg-[#E2E8F0] text-[#334155]" };
    case "cancelled":
      return { label: "Annulée", mobileLabel: "ANNULÉE", mobileColor: "#64748B", desktopClass: "bg-[#F1F5F9] text-[#64748B]" };
    default:
      return { label: status, mobileLabel: status.toUpperCase(), mobileColor: "#3F4B69", desktopClass: "bg-[#F1F5F9] text-[#334155]" };
  }
}

export default function OrdersListClient({ orders }: { orders: OrderListItem[] }) {
  const [filter, setFilter] = useState<FilterKey>("all");
  const [search, setSearch] = useState("");

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLocaleLowerCase();
    return orders.filter((order) => {
      const st = order.status.toLowerCase();
      const pay = order.paymentStatus.toLowerCase();
      if (filter === "new" && st !== "new") return false;
      if (filter === "preparing" && st !== "preparing" && st !== "out_for_delivery") return false;
      if (filter === "paid" && pay !== "paid") return false;
      if (filter === "delivered" && st !== "delivered") return false;

      if (!q) return true;
      return (
        order.customerName.toLocaleLowerCase().includes(q) ||
        order.reference.toLocaleLowerCase().includes(q) ||
        order.itemsSummary.toLocaleLowerCase().includes(q)
      );
    });
  }, [orders, filter, search]);

  return (
    <>
      {/* Filtres et recherche, accessibles sur toutes les tailles d’écran */}
      <div className="flex flex-col gap-3 pb-4 md:flex-row md:items-center md:justify-between md:pb-5">
        <div className="flex flex-wrap gap-2">
          {FILTERS.map((f) => {
            const active = filter === f.key;
            return (
              <button
                key={f.key}
                type="button"
                onClick={() => setFilter(f.key)}
                className={`px-4 py-2 rounded-full font-bold text-[13px] border-[2px] shrink-0 transition-colors md:rounded-xl md:border md:px-4 md:py-2 md:text-xs ${
                  active
                    ? "border-sun bg-[#FFC83D] text-[#0F1E3D] md:border-[#0F1E3D] md:bg-[#0F1E3D] md:text-[#FFC83D]"
                    : "border-[#3A4A75] text-white md:border-[#E2E8F0] md:bg-white md:text-[#475569] md:hover:bg-[#F8FAFC]"
                }`}
              >
                {f.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <label className="flex w-full items-center gap-2.5 rounded-xl border border-[#3A4A75] bg-[#16264D] px-3.5 py-3 focus-within:border-[#FFC83D] md:w-72 md:border-[#CBD5E1] md:bg-white md:px-3.5 md:py-2 md:shadow-sm md:focus-within:border-[#0F1E3D]">
            <Search size={15} className="shrink-0 text-[#C3CCE6] md:text-[#64748B]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Rechercher client ou réf..."
              aria-label="Rechercher une commande par client ou référence"
              className="min-w-0 flex-1 bg-transparent text-xs font-semibold text-white outline-none placeholder:font-normal placeholder:text-[#94A3B8] md:text-[#0F1E3D]"
            />
          </label>
          {filteredOrders.length > 0 && (
            <button
              type="button"
              onClick={() => {
                const header = ["Reference", "Date", "Client", "Telephone", "Articles", "Paiement", "Statut paiement", "Statut commande", "Total (FCFA)"];
                const rows = filteredOrders.map((o) => [
                  o.reference,
                  new Date(o.createdAt).toLocaleString("fr-FR", { timeZone: "Africa/Dakar" }),
                  o.customerName,
                  o.customerPhone,
                  o.itemsSummary,
                  PAYMENT_METHOD_LABEL[o.paymentMethod] || o.paymentMethod,
                  o.paymentStatus,
                  getStatusBadge(o.status).label,
                  o.total,
                ]);
                const csv = "\uFEFF" + [header, ...rows].map((row) => row.map(sanitizeCsvCell).join(";")).join("\r\n");
                const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
                const url = URL.createObjectURL(blob);
                const a = document.createElement("a");
                a.href = url;
                a.download = `jaaymaa-commandes-${new Date().toISOString().slice(0, 10)}.csv`;
                document.body.appendChild(a);
                a.click();
                a.remove();
                window.setTimeout(() => URL.revokeObjectURL(url), 1000);
              }}
              className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl border border-[#3A4A75] bg-[#16264D] px-3.5 py-2.5 text-xs font-bold text-white transition-colors hover:border-[#FFC83D] md:border-[#CBD5E1] md:bg-white md:py-2 md:text-[#0F1E3D] md:shadow-sm md:hover:bg-[#F8FAFC]"
              title="Exporter les commandes affichées au format CSV (Excel)"
            >
              <Download size={14} />
              <span>Export CSV</span>
            </button>
          )}
        </div>
      </div>

      {filteredOrders.length === 0 ? (
        <div className="rounded-2xl border border-white/10 bg-[#16264D] p-8 text-center text-sm font-semibold text-[#C3CCE6] md:border-[#E2E8F0] md:bg-white md:text-[#475569] md:shadow-sm">
          Aucune commande ne correspond à ce filtre.
        </div>
      ) : (
        <>
          {/* ─── MOBILE LIST (Tickets en dents de scie inchangés) ─── */}
          <div className="space-y-4 md:hidden">
            {filteredOrders.map((order) => {
              const st = order.status?.toLowerCase();
              const isNew = st === "new";
              const isDelivered = st === "delivered";
              const isPreparing = st === "preparing";
              const initials = order.customerName.substring(0, 2).toUpperCase();
              const desc = order.itemsSummary.substring(0, 30);

              return (
                <div key={order.id} className="relative">
                  {/* Dents haut */}
                  <svg viewBox="0 0 344 18" preserveAspectRatio="none" style={{ width: "100%", height: 18, display: "block" }}>
                    <path d="M0 18H344V0L334.6 9L325.1 0L315.7 9L306.3 0L296.9 9L287.4 0L278.0 9L268.6 0L259.1 9L249.7 0L240.3 9L230.9 0L221.4 9L212.0 0L202.6 9L193.1 0L183.7 9L174.3 0L164.9 9L155.4 0L146.0 9L136.6 0L127.1 9L117.7 0L108.3 9L98.9 0L89.4 9L80.0 0L70.6 9L61.0 0L51.8 9L42.5 0L33.2 9L23.4 0L14.0 9L4.6 0L0 9Z" fill="#FFFBF2" stroke="#0F1E3D" strokeWidth="2" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
                  </svg>

                  {/* Corps */}
                  <div className="px-5 py-4 flex items-start sm:items-center gap-3 relative" style={{ backgroundColor: "#FFFBF2" }}>
                    {isNew && (
                      <div className="absolute right-4 top-2">
                        <span className="text-[10px] font-black px-2 py-0.5 rounded border-[2px]" style={{ borderColor: "#C8265A", color: "#C8265A", transform: "rotate(-5deg)", display: "inline-block" }}>
                          NOUVELLE
                        </span>
                      </div>
                    )}
                    {isDelivered && (
                      <div className="absolute right-4 top-2">
                        <span className="text-[10px] font-black px-2 py-0.5 rounded border-[2px]" style={{ borderColor: "#3F4B69", color: "#3F4B69", transform: "rotate(-5deg)", display: "inline-block" }}>
                          LIVRÉE
                        </span>
                      </div>
                    )}
                    {isPreparing && (
                      <div className="absolute right-4 top-2">
                        <span className="text-[10px] font-black px-2 py-0.5 rounded border-[2px]" style={{ borderColor: "#0E7C66", color: "#0E7C66", transform: "rotate(-5deg)", display: "inline-block" }}>
                          EN PRÉP.
                        </span>
                      </div>
                    )}

                    <div
                      className="w-10 h-10 rounded-full flex items-center justify-center shrink-0 border-[2px] border-ink shadow-sm"
                      style={{
                        backgroundColor:
                          ["#FFC83D", "#F6C3D2", "#CFEFE6", "#DCE5FF"][
                            Math.abs((order.customerName || "CL").charCodeAt(0)) % 4
                          ],
                      }}
                    >
                      <span className="font-bricolage font-black text-ink text-sm">{initials}</span>
                    </div>

                    <div className="flex-1 min-w-0 pr-16 mt-3">
                      <p className="font-bold text-ink text-[15px] truncate">{order.customerName}</p>
                      <p className="text-xs truncate" style={{ color: "#3F4B69" }}>{desc || "..."}</p>
                      <p className="mt-2 whitespace-nowrap font-bricolage font-black text-ink text-xs leading-tight sm:hidden">{formatFcfa(order.total)}</p>
                    </div>

                    <div className="absolute right-5 bottom-4 hidden sm:block">
                      <p className="font-bricolage font-black text-ink text-lg">{formatFcfa(order.total)}</p>
                    </div>
                  </div>

                  {/* Dents bas */}
                  <svg viewBox="0 0 344 18" preserveAspectRatio="none" style={{ width: "100%", height: 18, display: "block" }}>
                    <path d="M0 0H344V18L334.6 9L325.1 18L315.7 9L306.3 18L296.9 9L287.4 18L278.0 9L268.6 18L259.1 9L249.7 18L240.3 9L230.9 18L221.4 9L212.0 18L202.6 9L193.1 18L183.7 9L174.3 18L164.9 9L155.4 18L146.0 9L136.6 18L127.1 9L117.7 18L108.3 9L98.9 18L89.4 9L80.0 18L70.6 9L61.1 18L51.7 9L42.3 18L32.9 9L23.4 18L14.0 9L4.6 18L0 9Z" fill="#FFFBF2" stroke="#0F1E3D" strokeWidth="2" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
                  </svg>

                  <Link href={`/espace/commandes/${order.id}`} prefetch={true} className="absolute inset-0 z-10 block" />
                </div>
              );
            })}
          </div>

          {/* Desktop order tickets follow the broad paper cards in the mockup. */}
          <div className="hidden gap-4 md:grid">
            {filteredOrders.map((order) => {
              const badge = getStatusBadge(order.status);
              const isPaid = order.paymentStatus.toLowerCase() === "paid";
              const initials = order.customerName.substring(0, 2).toUpperCase();
              const dateLabel = new Intl.DateTimeFormat("fr-FR", {
                day: "2-digit",
                month: "short",
                hour: "2-digit",
                minute: "2-digit",
                timeZone: "Africa/Dakar",
              }).format(new Date(order.createdAt));

              return (
                <Link
                  key={order.id}
                  href={`/espace/commandes/${order.id}`}
                  prefetch={true}
                  aria-label={`Ouvrir la commande ${order.reference} de ${order.customerName}`}
                  className="group rounded-2xl border border-[#E2E8F0] bg-white p-4 text-left shadow-sm transition-all hover:border-[#CBD5E1] hover:shadow-md xl:p-5"
                >
                  <div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)_minmax(150px,0.8fr)] lg:items-center">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                        <span className="font-bricolage text-sm font-black text-[#0F1E3D] group-hover:text-[#0E7C66]">{order.reference}</span>
                        <span className="text-[11px] font-semibold text-[#64748B]">{dateLabel}</span>
                      </div>
                      <div className="mt-3 flex min-w-0 items-center gap-3">
                        <span
                          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#0F1E3D]/10 font-bricolage text-xs font-black text-[#0F1E3D]"
                          style={{
                            backgroundColor: ["#FFC83D", "#F6C3D2", "#CFEFE6", "#DCE5FF"][Math.abs((order.customerName || "CL").charCodeAt(0)) % 4],
                          }}
                        >
                          {initials}
                        </span>
                        <span className="min-w-0">
                          <span className="block truncate text-sm font-bold text-[#0F1E3D]">{order.customerName}</span>
                          <span className="block truncate text-[11px] text-[#64748B]">{order.customerPhone}</span>
                        </span>
                      </div>
                    </div>

                    <div className="min-w-0 border-y border-[#E2E8F0] py-3 lg:border-y-0 lg:border-l lg:py-0 lg:pl-5">
                      <p className="text-[10px] font-black uppercase tracking-[0.1em] text-[#C8265A]">Articles</p>
                      <p className="mt-1 line-clamp-2 text-sm font-semibold leading-5 text-[#3F4B69]">{order.itemsSummary || "—"}</p>
                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        <span className="text-xs font-bold text-[#0F1E3D]">{PAYMENT_METHOD_LABEL[order.paymentMethod] || order.paymentMethod}</span>
                        <span className={`rounded-full px-2.5 py-1 text-[10px] font-black ${isPaid ? "bg-[#D9F1E9] text-[#075F4D]" : "bg-[#FEF3D6] text-[#8A5A00]"}`}>
                          {isPaid ? "Payée" : "En attente"}
                        </span>
                      </div>
                    </div>

                    <div className="flex min-w-0 items-center justify-between gap-3 lg:flex-col lg:items-end lg:justify-center">
                      <span className={`inline-flex max-w-full rounded-full px-3 py-1.5 text-[11px] font-black ${badge.desktopClass}`}>
                        {badge.label}
                      </span>
                      <span className="flex shrink-0 items-center gap-2">
                        <span className="whitespace-nowrap font-bricolage text-base font-black text-[#0F1E3D] xl:text-lg">{formatFcfa(order.total)}</span>
                        <ChevronRight size={17} className="shrink-0 text-[#64748B] transition-transform group-hover:translate-x-0.5" />
                      </span>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        </>
      )}
    </>
  );
}
