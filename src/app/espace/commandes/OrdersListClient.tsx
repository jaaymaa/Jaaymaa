"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { MouseEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  CreditCard,
  Download,
  Ellipsis,
  ExternalLink,
  PackageCheck,
  Search,
  Truck,
  X,
  XCircle,
} from "lucide-react";
import { updateOrderStatus, updatePaymentStatus } from "@/app/actions/order";
import ConfirmModal from "@/components/ConfirmModal";
import { JaaymaLoader } from "@/components/JaaymaLoader";
import { formatFcfa } from "@/lib/money";
import type { OrderStatus, PaymentStatus } from "@/lib/orders";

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
type OrderSort = "recent" | "oldest" | "customer" | "total-asc" | "total-desc";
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

const AVATAR_COLORS = ["#FFC83D", "#F6C3D2", "#CFEFE6", "#DCE5FF"];

function sanitizeCsvCell(value: string | number): string {
  const str = String(value ?? "");
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

function getInitials(name: string): string {
  const nameParts = (name || "CL").trim().split(/\s+/);
  return nameParts.length >= 2
    ? `${nameParts[0][0]}${nameParts[1][0]}`.toUpperCase()
    : (nameParts[0] || "CL").substring(0, 2).toUpperCase();
}

function getStatusBadge(status: string) {
  switch (status.toLowerCase()) {
    case "new":
      return {
        label: "Nouvelle",
        mobileLabel: "NOUVELLE",
        mobileColor: "#C8265A",
        desktopClass: "bg-[#FCE7EC] text-[#C8265A]",
        dotClass: "bg-[#C8265A]",
      };
    case "preparing":
      return {
        label: "En préparation",
        mobileLabel: "EN PRÉP.",
        mobileColor: "#0E7C66",
        desktopClass: "bg-[#D9F1E9] text-[#075F4D]",
        dotClass: "bg-[#0E7C66]",
      };
    case "out_for_delivery":
      return {
        label: "En route",
        mobileLabel: "EN ROUTE",
        mobileColor: "#B4531E",
        desktopClass: "bg-[#FEF3D6] text-[#8A5A00]",
        dotClass: "bg-[#D97706]",
      };
    case "delivered":
      return {
        label: "Livrée",
        mobileLabel: "LIVRÉE",
        mobileColor: "#3F4B69",
        desktopClass: "bg-[#E2E8F0] text-[#334155]",
        dotClass: "bg-[#475569]",
      };
    case "cancelled":
      return {
        label: "Annulée",
        mobileLabel: "ANNULÉE",
        mobileColor: "#64748B",
        desktopClass: "bg-[#F1F5F9] text-[#64748B]",
        dotClass: "bg-[#94A3B8]",
      };
    default:
      return {
        label: status,
        mobileLabel: status.toUpperCase(),
        mobileColor: "#3F4B69",
        desktopClass: "bg-[#F1F5F9] text-[#334155]",
        dotClass: "bg-[#64748B]",
      };
  }
}

function SelectionCheckbox({
  checked,
  mixed = false,
  label,
  onChange,
}: {
  checked: boolean;
  mixed?: boolean;
  label: string;
  onChange: () => void;
}) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={mixed ? "mixed" : checked}
      aria-label={label}
      onClick={onChange}
      className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-[5px] border-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFC83D] focus-visible:ring-offset-2 ${
        checked || mixed
          ? "border-[#0F1E3D] bg-[#0F1E3D] text-[#FFC83D]"
          : "border-[#B8C0CF] bg-white text-white hover:border-[#0F1E3D]"
      }`}
    >
      {(checked || mixed) && <Check size={13} strokeWidth={3} aria-hidden="true" />}
    </button>
  );
}

function exportOrdersCsv(rowsToExport: OrderListItem[]) {
  const header = [
    "Reference",
    "Date",
    "Client",
    "Telephone",
    "Articles",
    "Paiement",
    "Statut paiement",
    "Statut commande",
    "Total (FCFA)",
  ];
  const rows = rowsToExport.map((o) => [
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
  const csv =
    "\uFEFF" +
    [header, ...rows].map((row) => row.map(sanitizeCsvCell).join(";")).join("\r\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `jaaymaa-commandes-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function OrdersListClient({
  orders,
  counts,
}: {
  orders: OrderListItem[];
  counts: OrderCounts;
}) {
  const router = useRouter();
  const menuRef = useRef<HTMLDivElement>(null);
  const [filter, setFilter] = useState<FilterKey>("all");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<OrderSort>("recent");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [statusOverrides, setStatusOverrides] = useState<Record<string, OrderStatus>>({});
  const [paymentOverrides, setPaymentOverrides] = useState<Record<string, PaymentStatus>>({});
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [menuPosition, setMenuPosition] = useState({ top: 0, left: 0 });
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [bulkAction, setBulkAction] = useState<
    "preparing" | "out_for_delivery" | "delivered" | "paid" | "cancelled" | null
  >(null);
  const [isCancelConfirmOpen, setIsCancelConfirmOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const getStatus = useCallback(
    (order: OrderListItem) =>
      (statusOverrides[order.id] ?? order.status).toLowerCase() as OrderStatus,
    [statusOverrides]
  );

  const getPaymentStatus = useCallback(
    (order: OrderListItem) =>
      (paymentOverrides[order.id] ?? order.paymentStatus).toLowerCase() as PaymentStatus,
    [paymentOverrides]
  );

  const effectiveCounts = useMemo<OrderCounts>(() => {
    const next: OrderCounts = { ...counts };
    for (const order of orders) {
      const origStatus = order.status.toLowerCase();
      const currStatus = getStatus(order);
      if (origStatus !== currStatus) {
        if (origStatus === "new") next.new = Math.max(0, next.new - 1);
        if (currStatus === "new") next.new += 1;
        const origPrep = origStatus === "preparing" || origStatus === "out_for_delivery";
        const currPrep = currStatus === "preparing" || currStatus === "out_for_delivery";
        if (origPrep && !currPrep) next.preparing = Math.max(0, next.preparing - 1);
        if (!origPrep && currPrep) next.preparing += 1;
        if (origStatus === "delivered") next.delivered = Math.max(0, next.delivered - 1);
        if (currStatus === "delivered") next.delivered += 1;
      }

      const origPay = order.paymentStatus.toLowerCase();
      const currPay = getPaymentStatus(order);
      if (origPay !== currPay) {
        if (origPay === "paid") next.paid = Math.max(0, next.paid - 1);
        if (currPay === "paid") next.paid += 1;
      }
    }
    return next;
  }, [counts, orders, getStatus, getPaymentStatus]);

  const effectiveOrders = useMemo(
    () =>
      orders.map((order) => ({
        ...order,
        status: getStatus(order),
        paymentStatus: getPaymentStatus(order),
      })),
    [orders, getStatus, getPaymentStatus]
  );

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLocaleLowerCase("fr");
    const filtered = effectiveOrders.filter((order) => {
      const st = order.status.toLowerCase();
      const pay = order.paymentStatus.toLowerCase();
      if (filter === "new" && st !== "new") return false;
      if (filter === "preparing" && st !== "preparing" && st !== "out_for_delivery") return false;
      if (filter === "paid" && pay !== "paid") return false;
      if (filter === "delivered" && st !== "delivered") return false;

      if (!q) return true;
      return (
        order.customerName.toLocaleLowerCase("fr").includes(q) ||
        order.customerPhone.toLocaleLowerCase("fr").includes(q) ||
        order.reference.toLocaleLowerCase("fr").includes(q) ||
        order.itemsSummary.toLocaleLowerCase("fr").includes(q)
      );
    });

    return filtered.sort((a, b) => {
      if (sort === "customer") return a.customerName.localeCompare(b.customerName, "fr");
      if (sort === "total-asc") return a.total - b.total;
      if (sort === "total-desc") return b.total - a.total;
      const aTime = new Date(a.createdAt).getTime();
      const bTime = new Date(b.createdAt).getTime();
      return sort === "oldest" ? aTime - bTime : bTime - aTime;
    });
  }, [effectiveOrders, filter, search, sort]);

  const selectedOrders = useMemo(
    () => effectiveOrders.filter((order) => selectedIds.has(order.id)),
    [effectiveOrders, selectedIds]
  );
  const selectedVisibleCount = filteredOrders.filter((order) => selectedIds.has(order.id)).length;
  const allVisibleSelected =
    filteredOrders.length > 0 && selectedVisibleCount === filteredOrders.length;
  const hasPartialSelection = selectedVisibleCount > 0 && !allVisibleSelected;
  const menuOrder = effectiveOrders.find(({ id }) => id === openMenuId);

  function toggleRowMenu(event: MouseEvent<HTMLButtonElement>, id: string) {
    if (openMenuId === id) {
      setOpenMenuId(null);
      return;
    }
    const rect = event.currentTarget.getBoundingClientRect();
    setMenuPosition({
      top: Math.min(rect.bottom + 8, window.innerHeight - 250),
      left: Math.max(12, Math.min(rect.right - 208, window.innerWidth - 220)),
    });
    setOpenMenuId(id);
  }

  useEffect(() => {
    if (!openMenuId) return;
    const closeOnOutsidePress = (event: PointerEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) setOpenMenuId(null);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpenMenuId(null);
    };
    document.addEventListener("pointerdown", closeOnOutsidePress);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsidePress);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [openMenuId]);

  function toggleSelected(id: string) {
    setSelectedIds((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
    setError(null);
  }

  function toggleVisibleSelection() {
    setSelectedIds((current) => {
      const next = new Set(current);
      if (allVisibleSelected) filteredOrders.forEach(({ id }) => next.delete(id));
      else filteredOrders.forEach(({ id }) => next.add(id));
      return next;
    });
    setError(null);
  }

  async function handleSingleStatus(order: OrderListItem, nextStatus: OrderStatus) {
    if (pendingId || bulkAction) return;
    setPendingId(order.id);
    setOpenMenuId(null);
    setError(null);
    const result = await updateOrderStatus(order.id, nextStatus);
    if (result.error) {
      setError(result.error);
    } else {
      setStatusOverrides((current) => ({ ...current, [order.id]: nextStatus }));
      router.refresh();
    }
    setPendingId(null);
  }

  async function handleSinglePayment(order: OrderListItem, nextPayment: PaymentStatus) {
    if (pendingId || bulkAction) return;
    setPendingId(order.id);
    setOpenMenuId(null);
    setError(null);
    const result = await updatePaymentStatus(order.id, nextPayment);
    if (result.error) {
      setError(result.error);
    } else {
      setPaymentOverrides((current) => ({ ...current, [order.id]: nextPayment }));
      router.refresh();
    }
    setPendingId(null);
  }

  async function handleBulkStatus(targetStatus: Exclude<OrderStatus, "new">) {
    if (bulkAction || selectedOrders.length === 0) return;
    setBulkAction(targetStatus);
    setError(null);
    const succeeded: Record<string, OrderStatus> = {};
    const failures: string[] = [];
    for (const order of selectedOrders) {
      const result = await updateOrderStatus(order.id, targetStatus);
      if (result.error) failures.push(`${order.reference} : ${result.error}`);
      else succeeded[order.id] = targetStatus;
    }
    setStatusOverrides((current) => ({ ...current, ...succeeded }));
    setIsCancelConfirmOpen(false);
    if (failures.length) setError(failures[0]);
    else setSelectedIds(new Set());
    setBulkAction(null);
    router.refresh();
  }

  async function handleBulkPaid() {
    if (bulkAction || selectedOrders.length === 0) return;
    setBulkAction("paid");
    setError(null);
    const succeeded: Record<string, PaymentStatus> = {};
    const failures: string[] = [];
    for (const order of selectedOrders) {
      const result = await updatePaymentStatus(order.id, "paid");
      if (result.error) failures.push(`${order.reference} : ${result.error}`);
      else succeeded[order.id] = "paid";
    }
    setPaymentOverrides((current) => ({ ...current, ...succeeded }));
    if (failures.length) setError(failures[0]);
    else setSelectedIds(new Set());
    setBulkAction(null);
    router.refresh();
  }

  return (
    <>
      {/* ─── MOBILE TOOLBAR (inchangé) ─── */}
      <div className="flex flex-col gap-3 pb-4 md:hidden">
        <label className="flex h-[40px] w-full items-center gap-2 rounded-full border border-[#D9DCE3] bg-white px-3 text-[#65708A] focus-within:border-[#0E7C66] focus-within:ring-2 focus-within:ring-[#0E7C66]/15">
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
        <div className="my-1 flex gap-1.5 overflow-x-auto pb-0.5">
          {FILTERS.map((f) => {
            const active = filter === f.key;
            return (
              <button
                key={f.key}
                type="button"
                aria-pressed={active}
                onClick={() => setFilter(f.key)}
                className={`inline-flex h-[27px] shrink-0 items-center gap-1.5 rounded-full border px-3 text-[10px] font-black transition-colors ${
                  active
                    ? "border-[#FFC83D] bg-[#FFC83D] text-[#0F1E3D]"
                    : "border-[#D4D7DF] bg-white text-[#0F1E3D]"
                }`}
              >
                {f.label}: {effectiveCounts[f.key]}
              </button>
            );
          })}
        </div>
      </div>

      {/* ─── DESKTOP TOOLBAR (alignée sur Produits) ─── */}
      <div className="mb-5 hidden flex-wrap items-center gap-3 md:flex">
        <label className="flex h-11 min-w-[250px] flex-1 items-center gap-3 rounded-full border border-[#D9DCE3] bg-white px-4 text-[#7A849C] transition-shadow focus-within:border-[#CBD5E1] focus-within:shadow-sm">
          <Search size={18} aria-hidden="true" />
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Rechercher un client, une référence ou un article…"
            aria-label="Rechercher une commande"
            className="min-w-0 flex-1 border-0 bg-transparent p-0 text-sm text-ink outline-none placeholder:text-[#9AA3B4] focus:ring-0"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch("")}
              aria-label="Effacer la recherche"
              className="flex h-7 w-7 items-center justify-center rounded-full hover:bg-[#F1F3F5]"
            >
              <X size={15} />
            </button>
          )}
        </label>

        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filtrer les commandes">
          {FILTERS.map(({ key, label }) => {
            const selected = filter === key;
            return (
              <button
                key={key}
                type="button"
                aria-pressed={selected}
                onClick={() => setFilter(key)}
                className={`inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full border px-4 text-xs font-bold transition-colors ${
                  selected
                    ? "border-ink bg-ink text-white"
                    : "border-[#D9DCE3] bg-white text-ink hover:bg-[#F8FAFC]"
                }`}
              >
                {label} · {effectiveCounts[key]}
              </button>
            );
          })}
        </div>

        <label className="relative flex h-10 shrink-0 items-center gap-2 rounded-full border border-[#D9DCE3] bg-white pl-4 pr-9 text-xs font-bold text-ink">
          <span className="sr-only">Trier les commandes</span>
          <select
            value={sort}
            onChange={(event) => setSort(event.target.value as OrderSort)}
            aria-label="Trier les commandes"
            className="appearance-none border-0 bg-transparent p-0 pr-1 text-xs font-bold text-ink outline-none focus:ring-0"
          >
            <option value="recent">Trier : Récents</option>
            <option value="oldest">Trier : Anciens</option>
            <option value="customer">Trier : Client A-Z</option>
            <option value="total-asc">Trier : Total croissant</option>
            <option value="total-desc">Trier : Total décroissant</option>
          </select>
          <ChevronDown size={14} className="pointer-events-none absolute right-3" aria-hidden="true" />
        </label>

        {filteredOrders.length > 0 && (
          <button
            type="button"
            onClick={() => exportOrdersCsv(filteredOrders)}
            title="Exporter les commandes affichées au format CSV (Excel)"
            className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full border border-[#D9DCE3] bg-white px-4 text-xs font-bold text-ink transition-colors hover:bg-[#F8FAFC]"
          >
            <Download size={14} />
            <span>Export CSV</span>
          </button>
        )}
      </div>

      {/* ─── DESKTOP BULK ACTION BAR ─── */}
      {selectedIds.size > 0 && (
        <div className="mb-3 hidden min-h-[56px] flex-wrap items-center gap-3 rounded-2xl bg-ink px-4 py-2.5 text-white shadow-sm md:flex">
          <button
            type="button"
            onClick={() => setSelectedIds(new Set())}
            aria-label="Effacer la sélection"
            className="flex h-8 w-8 items-center justify-center rounded-full text-white/75 hover:bg-white/10 hover:text-white"
          >
            <X size={18} />
          </button>
          <p className="text-sm font-bold">
            {selectedIds.size} sélectionnée{selectedIds.size > 1 ? "s" : ""}
          </p>
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={Boolean(bulkAction)}
              onClick={() => void handleBulkStatus("preparing")}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-white px-3.5 text-xs font-bold text-ink transition-colors hover:bg-[#F1F3F5] disabled:opacity-60"
            >
              {bulkAction === "preparing" ? <JaaymaLoader variant="mini-ink" size={18} /> : <Clock size={13} />}
              En prép.
            </button>
            <button
              type="button"
              disabled={Boolean(bulkAction)}
              onClick={() => void handleBulkStatus("out_for_delivery")}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-white px-3.5 text-xs font-bold text-ink transition-colors hover:bg-[#F1F3F5] disabled:opacity-60"
            >
              {bulkAction === "out_for_delivery" ? <JaaymaLoader variant="mini-ink" size={18} /> : <Truck size={13} />}
              En route
            </button>
            <button
              type="button"
              disabled={Boolean(bulkAction)}
              onClick={() => void handleBulkStatus("delivered")}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-white px-3.5 text-xs font-bold text-ink transition-colors hover:bg-[#F1F3F5] disabled:opacity-60"
            >
              {bulkAction === "delivered" ? <JaaymaLoader variant="mini-ink" size={18} /> : <PackageCheck size={13} />}
              Livrée
            </button>
            <button
              type="button"
              disabled={Boolean(bulkAction)}
              onClick={() => void handleBulkPaid()}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-[#D9F1E9] px-3.5 text-xs font-bold text-[#075F4D] transition-colors hover:bg-[#C6EADB] disabled:opacity-60"
            >
              {bulkAction === "paid" ? <JaaymaLoader variant="mini-ink" size={18} /> : <CheckCircle2 size={13} />}
              Payée
            </button>
            <button
              type="button"
              disabled={Boolean(bulkAction)}
              onClick={() => exportOrdersCsv(selectedOrders)}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3.5 text-xs font-bold text-white transition-colors hover:bg-white/20 disabled:opacity-60"
            >
              <Download size={13} />
              CSV
            </button>
            <button
              type="button"
              disabled={Boolean(bulkAction)}
              onClick={() => setIsCancelConfirmOpen(true)}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-[#C8265A] px-3.5 text-xs font-bold text-white transition-colors hover:bg-[#AD1E4C] disabled:opacity-60"
            >
              {bulkAction === "cancelled" ? <JaaymaLoader size={18} /> : <XCircle size={13} />}
              Annuler
            </button>
          </div>
        </div>
      )}

      {error && (
        <p
          className="mb-3 hidden rounded-xl border border-[#C8265A]/20 bg-[#C8265A]/[0.06] px-4 py-3 text-sm font-semibold text-[#9E1F49] md:block"
          role="alert"
        >
          {error}
        </p>
      )}

      {filteredOrders.length === 0 ? (
        <div className="rounded-2xl border border-white/10 bg-[#16264D] p-8 text-center text-sm font-semibold text-[#C3CCE6] md:border-[#E2E8F0] md:bg-white md:text-[#475569] md:shadow-sm">
          Aucune commande ne correspond à ce filtre.
        </div>
      ) : (
        <>
          {/* ─── MOBILE LIST (inchangé) ─── */}
          <div className="space-y-4 md:hidden">
            {filteredOrders.map((order) => {
              const badge = getStatusBadge(order.status);
              const initials = getInitials(order.customerName);
              const formattedPrice = `${order.total.toLocaleString("fr-FR").replace(/\s/g, " ")} F`;

              return (
                <Link
                  key={order.id}
                  href={`/espace/commandes/${order.id}`}
                  prefetch={true}
                  className="block transition-transform active:scale-[0.99]"
                >
                  <div className="flex items-center justify-between gap-3 rounded-2xl bg-[#FFFBF2] p-4 shadow-sm">
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#FFE3A3]">
                        <span className="font-bricolage text-xs font-black text-[#0F1E3D]">
                          {initials}
                        </span>
                      </div>
                      <div className="min-w-0">
                        <p className="truncate font-bricolage text-[15px] font-bold leading-tight text-[#0F1E3D]">
                          {order.customerName}
                        </p>
                        <p
                          className="mt-0.5 overflow-hidden whitespace-nowrap text-clip text-xs text-[#64748B]"
                          title={order.firstItemPreview}
                        >
                          {order.firstItemPreview || "Produit indisponible"}
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 flex-col items-end gap-1.5">
                      <p className="whitespace-nowrap font-bricolage text-[15px] font-black leading-none text-[#0F1E3D]">
                        {formattedPrice}
                      </p>
                      <span
                        className="inline-block -rotate-3 rounded-md border-[1.5px] px-2.5 py-0.5 text-[10px] font-black tracking-wide"
                        style={{
                          borderColor: badge.mobileColor,
                          color: badge.mobileColor,
                        }}
                      >
                        {badge.mobileLabel}
                      </span>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>

          {/* ─── DESKTOP TABLE (style identique à Produits) ─── */}
          <div className="hidden overflow-x-auto rounded-2xl border border-[#E6E7EA] bg-white md:block">
            <table className="w-full min-w-[900px] table-fixed border-collapse text-left">
              <thead>
                <tr className="h-11 border-b border-[#E6E7EA] bg-[#FAF8F2] text-[10px] font-black uppercase tracking-[0.12em] text-[#7A849C]">
                  <th className="w-12 px-3 text-center">
                    <SelectionCheckbox
                      checked={allVisibleSelected}
                      mixed={hasPartialSelection}
                      label="Sélectionner les commandes affichées"
                      onChange={toggleVisibleSelection}
                    />
                  </th>
                  <th className="w-36 px-3">Commande</th>
                  <th className="w-48 px-3">Client</th>
                  <th className="px-3">Articles</th>
                  <th className="w-36 px-3">Paiement</th>
                  <th className="w-36 px-3">Statut</th>
                  <th className="w-28 px-3 text-right">Total</th>
                  <th className="w-12 px-2">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {filteredOrders.map((order) => {
                  const badge = getStatusBadge(order.status);
                  const isPaid = order.paymentStatus.toLowerCase() === "paid";
                  const isSelected = selectedIds.has(order.id);
                  const isBusy = pendingId === order.id;
                  const initials = getInitials(order.customerName);
                  const avatarBg =
                    AVATAR_COLORS[
                      Math.abs((order.customerName || "CL").charCodeAt(0)) % AVATAR_COLORS.length
                    ];
                  const dateLabel = new Intl.DateTimeFormat("fr-FR", {
                    day: "2-digit",
                    month: "short",
                    hour: "2-digit",
                    minute: "2-digit",
                    timeZone: "Africa/Dakar",
                  }).format(new Date(order.createdAt));

                  return (
                    <tr
                      key={order.id}
                      className={`border-b border-[#F0F1F4] transition-colors last:border-b-0 hover:bg-[#FFFCF3] ${
                        isSelected ? "bg-[#FFF8DE]" : "bg-white"
                      }`}
                    >
                      <td className="w-12 px-3 py-3 text-center">
                        <SelectionCheckbox
                          checked={isSelected}
                          label={`Sélectionner la commande ${order.reference}`}
                          onChange={() => toggleSelected(order.id)}
                        />
                      </td>
                      <td className="w-36 px-3 py-3">
                        <Link
                          href={`/espace/commandes/${order.id}`}
                          prefetch
                          className="block rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0E7C66]"
                        >
                          <span className="block truncate font-bricolage text-sm font-black text-ink hover:text-[#0E7C66]">
                            {order.reference}
                          </span>
                          <span className="mt-0.5 block truncate text-xs text-[#7A849C]">
                            {dateLabel}
                          </span>
                        </Link>
                      </td>
                      <td className="w-48 px-3 py-3">
                        <Link
                          href={`/espace/commandes/${order.id}`}
                          prefetch
                          className="flex min-w-0 items-center gap-2.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0E7C66]"
                        >
                          <span
                            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#0F1E3D]/10 font-bricolage text-[11px] font-black text-[#0F1E3D]"
                            style={{ backgroundColor: avatarBg }}
                          >
                            {initials}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-bold text-ink">
                              {order.customerName}
                            </span>
                            <span className="block truncate text-xs text-[#7A849C]">
                              {order.customerPhone}
                            </span>
                          </span>
                        </Link>
                      </td>
                      <td className="px-3 py-3">
                        <Link
                          href={`/espace/commandes/${order.id}`}
                          prefetch
                          title={order.itemsSummary || undefined}
                          className="line-clamp-2 text-xs font-medium leading-5 text-[#3F4B69] hover:text-ink"
                        >
                          {order.itemsSummary || "—"}
                        </Link>
                      </td>
                      <td className="w-36 whitespace-nowrap px-3 py-3">
                        <span className="block text-xs font-bold text-ink">
                          {PAYMENT_METHOD_LABEL[order.paymentMethod] || order.paymentMethod}
                        </span>
                        <span
                          className={`mt-1 inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-black ${
                            isPaid
                              ? "bg-[#D9F1E9] text-[#075F4D]"
                              : "bg-[#FEF3D6] text-[#8A5A00]"
                          }`}
                        >
                          {isPaid ? "Payée" : "En attente"}
                        </span>
                      </td>
                      <td className="w-36 whitespace-nowrap px-3 py-3">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-black ${badge.desktopClass}`}
                        >
                          <span className={`h-1.5 w-1.5 rounded-full ${badge.dotClass}`} />
                          {badge.label}
                        </span>
                      </td>
                      <td className="w-28 whitespace-nowrap px-3 py-3 text-right">
                        <span className="font-bricolage text-sm font-black text-ink">
                          {formatFcfa(order.total)}
                        </span>
                      </td>
                      <td className="w-12 px-2 py-3 text-center">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={(event) => toggleRowMenu(event, order.id)}
                          aria-label={`Actions pour ${order.reference}`}
                          aria-expanded={openMenuId === order.id}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[#7A849C] transition-colors hover:bg-[#F1F3F5] hover:text-ink disabled:opacity-60"
                        >
                          {isBusy ? (
                            <JaaymaLoader variant="mini-ink" size={18} />
                          ) : (
                            <Ellipsis size={18} />
                          )}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}

      {/* ─── DESKTOP ROW ACTION MENU ─── */}
      {openMenuId && menuOrder && (
        <div
          ref={menuRef}
          className="fixed z-50 hidden w-52 rounded-2xl border border-[#E2E8F0] bg-white p-1.5 shadow-[0_12px_32px_rgba(15,30,61,0.18)] md:block"
          style={menuPosition}
        >
          <Link
            href={`/espace/commandes/${menuOrder.id}`}
            onClick={() => setOpenMenuId(null)}
            className="flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs font-bold text-ink hover:bg-[#F8FAFC]"
          >
            <ExternalLink size={14} /> Ouvrir la commande
          </Link>
          <div className="my-1 border-t border-[#F0F1F4]" />
          {menuOrder.status !== "preparing" && (
            <button
              type="button"
              onClick={() => void handleSingleStatus(menuOrder, "preparing")}
              className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs font-bold text-ink hover:bg-[#F8FAFC]"
            >
              <Clock size={14} /> Passer en préparation
            </button>
          )}
          {menuOrder.status !== "out_for_delivery" && (
            <button
              type="button"
              onClick={() => void handleSingleStatus(menuOrder, "out_for_delivery")}
              className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs font-bold text-ink hover:bg-[#F8FAFC]"
            >
              <Truck size={14} /> Marquer en route
            </button>
          )}
          {menuOrder.status !== "delivered" && (
            <button
              type="button"
              onClick={() => void handleSingleStatus(menuOrder, "delivered")}
              className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs font-bold text-ink hover:bg-[#F8FAFC]"
            >
              <PackageCheck size={14} /> Marquer livrée
            </button>
          )}
          <button
            type="button"
            onClick={() =>
              void handleSinglePayment(
                menuOrder,
                menuOrder.paymentStatus.toLowerCase() === "paid" ? "pending" : "paid"
              )
            }
            className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs font-bold text-[#075F4D] hover:bg-[#D9F1E9]/40"
          >
            <CreditCard size={14} />
            {menuOrder.paymentStatus.toLowerCase() === "paid"
              ? "Marquer en attente"
              : "Marquer payée"}
          </button>
          {menuOrder.status !== "cancelled" && (
            <>
              <div className="my-1 border-t border-[#F0F1F4]" />
              <button
                type="button"
                onClick={() => {
                  setSelectedIds(new Set([menuOrder.id]));
                  setIsCancelConfirmOpen(true);
                  setOpenMenuId(null);
                }}
                className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs font-bold text-[#C8265A] hover:bg-[#C8265A]/[0.06]"
              >
                <XCircle size={14} /> Annuler la commande
              </button>
            </>
          )}
        </div>
      )}

      <ConfirmModal
        isOpen={isCancelConfirmOpen}
        onClose={() => {
          if (!bulkAction) setIsCancelConfirmOpen(false);
        }}
        onConfirm={() => void handleBulkStatus("cancelled")}
        title={
          selectedIds.size > 1
            ? `Annuler ${selectedIds.size} commandes ?`
            : "Annuler cette commande ?"
        }
        description={
          selectedIds.size > 1
            ? "Les commandes sélectionnées passeront au statut « Annulée ». Vous pourrez toujours modifier leur statut plus tard."
            : `La commande ${selectedOrders[0]?.reference ?? ""} passera au statut « Annulée ».`
        }
        confirmLabel={bulkAction === "cancelled" ? "Annulation…" : "Oui, annuler"}
        cancelLabel="Garder"
        variant="danger"
        icon="warning"
        isLoading={bulkAction === "cancelled"}
      />
    </>
  );
}
