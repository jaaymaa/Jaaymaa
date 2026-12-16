/**
 * Business logic and helpers for Jaay orders.
 */

export type OrderStatus = "new" | "preparing" | "out_for_delivery" | "delivered" | "cancelled";
export type PaymentStatus = "pending" | "paid";
export type PaymentMethod = "wave" | "orange_money" | "cash";

export const ORDER_TRACKING_STEPS: ReadonlyArray<{ key: OrderStatus; label: string }> = [
  { key: "new", label: "Reçue" },
  { key: "preparing", label: "Préparée" },
  { key: "out_for_delivery", label: "En route" },
  { key: "delivered", label: "Livrée" },
];

export function getOrderTrackingStepIndex(status: OrderStatus): number {
  switch (status) {
    case "new":
      return 0;
    case "preparing":
      return 1;
    case "out_for_delivery":
      return 2;
    case "delivered":
      return 3;
    case "cancelled":
      return -1;
    default:
      return 0;
  }
}

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  new: "Nouvelle",
  preparing: "En préparation",
  out_for_delivery: "En cours de livraison",
  delivered: "Livrée",
  cancelled: "Annulée",
};

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  pending: "En attente",
  paid: "Payé",
};

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  wave: "Wave",
  orange_money: "Orange Money",
  cash: "Espèces à la livraison",
};

/**
 * Validates forward-only status transitions according to business rules:
 * - 'new' -> 'preparing' or 'cancelled'
 * - 'preparing' -> 'out_for_delivery' or 'cancelled'
 * - 'out_for_delivery' -> 'delivered' or 'cancelled'
 * - 'delivered' -> no transition allowed (terminal)
 * - 'cancelled' -> no transition allowed (terminal)
 */
export function isValidStatusTransition(
  current: OrderStatus,
  next: OrderStatus
): boolean {
  if (current === next) return false;

  switch (current) {
    case "new":
      return next === "preparing" || next === "cancelled";
    case "preparing":
      return next === "out_for_delivery" || next === "cancelled";
    case "out_for_delivery":
      return next === "delivered" || next === "cancelled";
    case "delivered":
    case "cancelled":
      return false;
    default:
      return false;
  }
}

export function getNextOrderStatus(current: OrderStatus): OrderStatus | null {
  switch (current) {
    case "new":
      return "preparing";
    case "preparing":
      return "out_for_delivery";
    case "out_for_delivery":
      return "delivered";
    default:
      return null;
  }
}

export interface OrderItemCalculationInput {
  productId: string;
  name: string;
  unitPrice: number;
  quantity: number;
  optionLabel?: string | null;
}

export interface CalculatedOrderTotals {
  subtotal: number;
  deliveryFee: number;
  total: number;
  itemCount: number;
}

/**
 * Recalculates order totals strictly on the server.
 * Never trust client calculations.
 */
export function calculateOrderTotals(
  items: Array<{ unitPrice: number; quantity: number }>,
  deliveryFee: number
): CalculatedOrderTotals {
  if (!items || items.length === 0) {
    return {
      subtotal: 0,
      deliveryFee: Math.max(0, Math.round(deliveryFee || 0)),
      total: Math.max(0, Math.round(deliveryFee || 0)),
      itemCount: 0,
    };
  }

  const safeDeliveryFee = Math.max(0, Math.round(deliveryFee || 0));

  let subtotal = 0;
  let itemCount = 0;

  for (const item of items) {
    const qty = Math.max(1, Math.floor(item.quantity || 1));
    const price = Math.max(0, Math.round(item.unitPrice || 0));
    subtotal += price * qty;
    itemCount += qty;
  }

  const total = subtotal + safeDeliveryFee;

  return {
    subtotal,
    deliveryFee: safeDeliveryFee,
    total,
    itemCount,
  };
}

/**
 * Generates an order number in format JY-XXXX.
 * Uses unambiguous characters (no 0, O, 1, I).
 */
export function generateOrderNumber(): string {
  const chars = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
  let code = "";
  for (let i = 0; i < 4; i++) {
    const randomIndex = Math.floor(Math.random() * chars.length);
    code += chars[randomIndex];
  }
  return `JY-${code}`;
}

export interface TimelineEvent {
  id: string;
  value: OrderStatus;
  date: Date;
}

/**
 * Builds the chronological timeline events for customer order tracking.
 */
export function buildOrderTimeline(order: {
  status: string;
  createdAt: string | number | Date;
  updatedAt?: string | number | Date | null;
}): TimelineEvent[] {
  const createdDate = new Date(order.createdAt);
  const updatedDate = order.updatedAt ? new Date(order.updatedAt) : createdDate;
  const rawStatus = (order.status || "new").toLowerCase();
  const currentStatus: OrderStatus =
    rawStatus === "preparing" || rawStatus === "confirmed"
      ? "preparing"
      : rawStatus === "out_for_delivery"
        ? "out_for_delivery"
        : rawStatus === "delivered"
          ? "delivered"
          : rawStatus === "cancelled"
            ? "cancelled"
            : "new";

  const events: TimelineEvent[] = [
    {
      id: "status-new",
      value: "new",
      date: createdDate,
    },
  ];

  if (currentStatus === "cancelled") {
    events.push({
      id: "status-cancelled",
      value: "cancelled",
      date: updatedDate,
    });
  } else {
    if (currentStatus === "preparing" || currentStatus === "out_for_delivery" || currentStatus === "delivered") {
      events.push({
        id: "status-preparing",
        value: "preparing",
        date: currentStatus === "preparing" ? updatedDate : createdDate,
      });
    }
    if (currentStatus === "out_for_delivery" || currentStatus === "delivered") {
      events.push({
        id: "status-out_for_delivery",
        value: "out_for_delivery",
        date: currentStatus === "out_for_delivery" ? updatedDate : createdDate,
      });
    }
    if (currentStatus === "delivered") {
      events.push({
        id: "status-delivered",
        value: "delivered",
        date: updatedDate,
      });
    }
  }

  return events;
}

function addMonthsClamped(date: Date, count: number): Date {
  const result = new Date(date.getTime());
  const targetMonth = result.getMonth() + count;
  const originalDay = result.getDate();
  result.setDate(1);
  result.setMonth(targetMonth);
  const daysInTargetMonth = new Date(result.getFullYear(), result.getMonth() + 1, 0).getDate();
  result.setDate(Math.min(originalDay, daysInTargetMonth));
  return result;
}

function pluralize(count: number, singular: string, plural = `${singular}s`): string {
  return `${count} ${count === 1 ? singular : plural}`;
}

/**
 * Formats an order creation timestamp as a natural French relative duration
 * across minutes, hours, days, weeks, months, and years.
 */
export function formatRelativeOrderTime(
  createdAt: string | number | Date,
  now: Date = new Date()
): string {
  const created = new Date(createdAt);
  const createdMs = created.getTime();
  if (!Number.isFinite(createdMs)) return "Date indisponible";

  const diffMs = Math.max(0, now.getTime() - createdMs);
  const diffMins = Math.floor(diffMs / 60000);
  if (diffMins < 1) return "À l’instant";
  if (diffMins < 60) return `Il y a ${pluralize(diffMins, "minute")}`;

  const elapsedHours = Math.floor(diffMins / 60);
  if (elapsedHours < 24) return `Il y a ${pluralize(elapsedHours, "heure")}`;

  const DAY_MS = 24 * 60 * 60 * 1000;
  const elapsedDays = Math.floor(elapsedHours / 24);
  if (elapsedDays < 7) {
    const remainingHours = elapsedHours % 24;
    const dayLabel = pluralize(elapsedDays, "jour");
    return remainingHours > 0
      ? `Il y a ${dayLabel} et ${pluralize(remainingHours, "heure")}`
      : `Il y a ${dayLabel}`;
  }

  let months =
    (now.getFullYear() - created.getFullYear()) * 12 +
    (now.getMonth() - created.getMonth());
  while (months > 0 && addMonthsClamped(created, months).getTime() > now.getTime()) {
    months -= 1;
  }

  if (months < 1) {
    const weeks = Math.floor(elapsedDays / 7);
    const remainingDays = elapsedDays % 7;
    const weekLabel = pluralize(weeks, "semaine");
    return remainingDays > 0
      ? `Il y a ${weekLabel} et ${pluralize(remainingDays, "jour")}`
      : `Il y a ${weekLabel}`;
  }

  if (months < 12) {
    const anchor = addMonthsClamped(created, months);
    const remainingDays = Math.max(0, Math.floor((now.getTime() - anchor.getTime()) / DAY_MS));
    const monthLabel = `${months} mois`;
    return remainingDays > 0
      ? `Il y a ${monthLabel} et ${pluralize(remainingDays, "jour")}`
      : `Il y a ${monthLabel}`;
  }

  const years = Math.floor(months / 12);
  const remainingMonths = months % 12;
  const yearLabel = pluralize(years, "an");
  return remainingMonths > 0
    ? `Il y a ${yearLabel} et ${remainingMonths} mois`
    : `Il y a ${yearLabel}`;
}
