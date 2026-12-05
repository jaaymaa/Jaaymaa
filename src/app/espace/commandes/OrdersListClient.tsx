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
  firstItemPreview: string;
};

type FilterKey = "all" | "new" | "paid" | "preparing" | "delivered";
type OrderCounts = Record<FilterKey, number>;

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

export default function OrdersListClient({
  orders,
  counts,
}: {
  orders: OrderListItem[];
  counts: OrderCounts;
}) {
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
        <div className="order-2 my-3 flex gap-1.5 overflow-x-auto pb-0.5 md:order-1 md:my-0 md:flex-wrap md:gap-2 md:overflow-visible md:pb-0">
          {FILTERS.map((f) => {
            const active = filter === f.key;
            return (
              <button
                key={f.key}
                type="button"
                aria-pressed={active}
                onClick={() => setFilter(f.key)}
                className={`inline-flex h-[27px] shrink-0 items-center gap-1.5 rounded-full border px-3 text-[10px] font-black transition-colors md:h-auto md:rounded-xl md:border md:px-4 md:py-2 md:text-xs ${
                  active
                    ? "border-[#FFC83D] bg-[#FFC83D] text-[#0F1E3D] md:border-[#0F1E3D] md:bg-[#0F1E3D] md:text-[#FFC83D]"
                    : "border-[#D4D7DF] bg-white text-[#0F1E3D] md:border-[#E2E8F0] md:text-[#475569] md:hover:bg-[#F8FAFC]"
                }`}
              >
                {f.label}: {counts[f.key]}
              </button>
            );
          })}
        </div>

        <div className="order-1 flex flex-col gap-2 sm:flex-row sm:items-center md:order-2">
          <label className="flex h-[40px] w-full items-center gap-2 rounded-full border border-[#D9DCE3] bg-white px-3 text-[#65708A] focus-within:border-[#0E7C66] focus-within:ring-2 focus-within:ring-[#0E7C66]/15 md:h-auto md:w-72 md:rounded-xl md:border-[#CBD5E1] md:px-3.5 md:py-2 md:shadow-sm md:focus-within:border-[#0F1E3D] md:focus-within:ring-0">
            <Search size={17} className="shrink-0 text-[#65708A]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Rechercher dans mes commandes"
              aria-label="Rechercher une commande par client ou référence"
              className="min-w-0 flex-1 bg-transparent text-xs font-semibold text-[#0F1E3D] outline-none placeholder:font-normal placeholder:text-[#8A94A9]"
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
              className="hidden shrink-0 items-center justify-center gap-1.5 rounded-xl border border-[#CBD5E1] bg-white px-3.5 py-2.5 text-xs font-bold text-[#0F1E3D] transition-colors md:inline-flex md:py-2 md:shadow-sm md:hover:bg-[#F8FAFC]"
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
          {/* ─── MOBILE LIST (Tickets plats en haut, dents de scie en bas) ─── */}
          <div className="space-y-4 md:hidden">
            {filteredOrders.map((order) => {
              const badge = getStatusBadge(order.status);
              const nameParts = (order.customerName || "CL").trim().split(/\s+/);
              const initials =
                nameParts.length >= 2
                  ? `${nameParts[0][0]}${nameParts[1][0]}`.toUpperCase()
                  : (nameParts[0] || "CL").substring(0, 2).toUpperCase();
              const formattedPrice = `${order.total.toLocaleString("fr-FR").replace(/\s/g, " ")} F`;

              return (
                <Link
                  key={order.id}
                  href={`/espace/commandes/${order.id}`}
                  prefetch={true}
                  className="block active:scale-[0.99] transition-transform"
                >
                  <div className="bg-[#FFFBF2] px-4 pt-4 pb-2 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-full bg-[#FFE3A3] flex items-center justify-center shrink-0">
                        <span className="font-bricolage font-black text-[#0F1E3D] text-xs">
                          {initials}
                        </span>
                      </div>
                      <div className="min-w-0">
                        <p className="font-bricolage font-bold text-[#0F1E3D] text-[15px] leading-tight truncate">
                          {order.customerName}
                        </p>
                        <p className="mt-0.5 overflow-hidden whitespace-nowrap text-clip text-xs text-[#64748B]" title={order.firstItemPreview}>
                          {order.firstItemPreview || "Produit indisponible"}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-col items-end shrink-0 gap-1.5">
                      <p className="font-bricolage font-black text-[#0F1E3D] text-[15px] leading-none whitespace-nowrap">
                        {formattedPrice}
                      </p>
                      <span
                        className="inline-block text-[10px] font-black tracking-wide px-2.5 py-0.5 rounded-md border-[1.5px] -rotate-3"
                        style={{
                          borderColor: badge.mobileColor,
                          color: badge.mobileColor,
                        }}
                      >
                        {badge.mobileLabel}
                      </span>
                    </div>
                  </div>

                  {/* Dents bas */}
                  <svg
                    viewBox="0 0 344 12"
                    preserveAspectRatio="none"
                    className="w-full h-[12px] block"
                    aria-hidden="true"
                  >
                    <path
                      d="M0 0H344V12L334.6 3L325.1 12L315.7 3L306.3 12L296.9 3L287.4 12L278.0 3L268.6 12L259.1 3L249.7 12L240.3 3L230.9 12L221.4 3L212.0 12L202.6 3L193.1 12L183.7 3L174.3 12L164.9 3L155.4 12L146.0 3L136.6 12L127.1 3L117.7 12L108.3 3L98.9 12L89.4 3L80.0 12L70.6 3L61.1 12L51.7 3L42.3 12L32.9 3L23.4 12L14.0 3L4.6 12L0 6Z"
                      fill="#FFFBF2"
                    />
                  </svg>
                </Link>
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
