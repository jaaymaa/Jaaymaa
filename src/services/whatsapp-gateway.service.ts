import type { Order } from "@/types/schema";
import { formatFcfa } from "@/lib/money";
import { normalizePhone } from "@/lib/phone";

const GATEWAY_TIMEOUT_MS = 2500;

export async function sendWhatsAppText(toPhone: string, text: string): Promise<{ sent: boolean; skipped?: boolean }> {
  const baseUrl = process.env.WHATSAPP_GATEWAY_URL?.trim().replace(/\/+$/, "");
  const secret = process.env.WHATSAPP_GATEWAY_SECRET?.trim();
  if (!baseUrl) {
    return { sent: false, skipped: true };
  }

  const normalized = normalizePhone(toPhone);
  if (!normalized || !text.trim()) {
    return { sent: false, skipped: true };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), GATEWAY_TIMEOUT_MS);

  try {
    const response = await fetch(`${baseUrl}/send`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(secret ? { Authorization: `Bearer ${secret}` } : {}),
      },
      body: JSON.stringify({
        to: normalized.replace(/\D/g, ""),
        text: text.trim().slice(0, 2000),
      }),
      signal: controller.signal,
    });

    return { sent: response.ok };
  } catch {
    return { sent: false };
  } finally {
    clearTimeout(timeout);
  }
}

export async function sendOrderWhatsAppNotification(order: Order): Promise<void> {
  const sellerWhatsapp = order.shop?.whatsapp;
  if (!sellerWhatsapp) return;

  const itemsText = (order.items || [])
    .slice(0, 5)
    .map((item) => `- ${item.name || "Article"}${item.options ? ` (${item.options})` : ""} x${item.quantity}`)
    .join("\n");
  const extraCount = (order.items?.length || 0) - 5;

  const paymentLabel =
    order.paymentMethod === "wave"
      ? "Wave"
      : order.paymentMethod === "orange_money"
        ? "Orange Money"
        : "Espèces";

  const message = [
    `Nouvelle commande *${order.reference}* sur *${order.shop?.name || "Jaaymaa"}*`,
    `Client : ${order.customerName} (${order.customerPhone})`,
    order.deliveryZone ? `Zone : ${order.deliveryZone}` : null,
    itemsText,
    extraCount > 0 ? `...et ${extraCount} autre(s) article(s)` : null,
    `Total : *${formatFcfa(order.total)}* (${paymentLabel})`,
  ]
    .filter(Boolean)
    .join("\n");

  await sendWhatsAppText(sellerWhatsapp, message);
}
