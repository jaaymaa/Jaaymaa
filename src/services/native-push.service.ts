import "server-only";

import { and, eq, inArray } from "drizzle-orm";
import { ulid } from "ulid";
import { getDb, nativePushTokens, orders, users } from "@/db";
import { formatFcfa } from "@/lib/money";
import { normalizePhone } from "@/lib/phone";
import type { Order } from "@/types/schema";

export type ApnsEnvironment = "sandbox" | "production";

type ApnsConfig = {
  keyId: string;
  teamId: string;
  topic: string;
  privateKey: string;
};

type ProviderTokenCache = {
  keyId: string;
  teamId: string;
  token: string;
  expiresAt: number;
};

let providerTokenCache: ProviderTokenCache | null = null;

function getApnsConfig(topicValue = process.env.APNS_TOPIC): ApnsConfig | null {
  const keyId = (process.env.APNS_KEY_ID || "").trim();
  const teamId = (process.env.APNS_TEAM_ID || "").trim();
  const topic = (topicValue || "").trim();
  const privateKey = (process.env.APNS_AUTH_KEY || "").replace(/\\n/g, "\n").trim();
  if (!keyId || !teamId || !topic || !privateKey) return null;

  try {
    pemBytes(privateKey);
    return { keyId, teamId, topic, privateKey };
  } catch {
    return null;
  }
}

export function isNativePushConfigured(): boolean {
  return getApnsConfig() !== null;
}

export function isNativeAdminPushConfigured(): boolean {
  return getApnsConfig() !== null;
}

function pemBytes(value: string): Uint8Array {
  const base64 = value
    .replace(/-----BEGIN PRIVATE KEY-----/g, "")
    .replace(/-----END PRIVATE KEY-----/g, "")
    .replace(/\s/g, "");
  if (!base64 || !/^[A-Za-z0-9+/=]+$/.test(base64)) throw new Error("Invalid APNs key.");
  const binary = atob(base64);
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}

function encodeBase64Url(value: string | Uint8Array): string {
  const bytes = typeof value === "string" ? new TextEncoder().encode(value) : value;
  let binary = "";
  for (let offset = 0; offset < bytes.length; offset += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000));
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
}

async function createProviderToken(config: ApnsConfig): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  if (
    providerTokenCache &&
    providerTokenCache.keyId === config.keyId &&
    providerTokenCache.teamId === config.teamId &&
    providerTokenCache.expiresAt > now + 60
  ) {
    return providerTokenCache.token;
  }

  const key = await crypto.subtle.importKey(
    "pkcs8",
    toArrayBuffer(pemBytes(config.privateKey)),
    { name: "ECDSA", namedCurve: "P-256" },
    false,
    ["sign"]
  );
  const unsignedToken = [
    encodeBase64Url(JSON.stringify({ alg: "ES256", kid: config.keyId })),
    encodeBase64Url(JSON.stringify({ iss: config.teamId, iat: now })),
  ].join(".");
  const signature = new Uint8Array(await crypto.subtle.sign(
    { name: "ECDSA", hash: "SHA-256" },
    key,
    toArrayBuffer(new TextEncoder().encode(unsignedToken))
  ));
  const token = `${unsignedToken}.${encodeBase64Url(signature)}`;
  providerTokenCache = {
    keyId: config.keyId,
    teamId: config.teamId,
    token,
    expiresAt: now + 50 * 60,
  };
  return token;
}

export async function registerNativePushToken(input: {
  userId: string;
  token: string;
  environment: ApnsEnvironment;
}) {
  const db = await getDb();
  const now = new Date();
  await db
    .insert(nativePushTokens)
    .values({
      id: ulid(),
      userId: input.userId,
      token: input.token,
      environment: input.environment,
      createdAt: now,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: nativePushTokens.token,
      set: {
        userId: input.userId,
        environment: input.environment,
        updatedAt: now,
      },
    });
}

export async function removeNativePushToken(userId: string, token: string) {
  const db = await getDb();
  await db
    .delete(nativePushTokens)
    .where(and(eq(nativePushTokens.userId, userId), eq(nativePushTokens.token, token)));
}

async function sendToDevice(input: {
  token: string;
  environment: ApnsEnvironment;
  title: string;
  body: string;
  path: string;
  threadId?: string;
}, config: ApnsConfig, providerToken: string) {
  const host = input.environment === "sandbox"
    ? "https://api.sandbox.push.apple.com"
    : "https://api.push.apple.com";
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8_000);
  try {
    const response = await fetch(`${host}/3/device/${encodeURIComponent(input.token)}`, {
      method: "POST",
      signal: controller.signal,
      headers: {
        authorization: `bearer ${providerToken}`,
        "apns-topic": config.topic,
        "apns-push-type": "alert",
        "apns-priority": "10",
        "apns-expiration": String(Math.floor(Date.now() / 1000) + 24 * 60 * 60),
        "content-type": "application/json",
      },
      body: JSON.stringify({
        aps: {
          alert: { title: input.title, body: input.body },
          sound: "default",
          "thread-id": input.threadId ?? "jaaymaa-orders",
        },
        path: input.path,
      }),
    });

    const responseBody = await response.json().catch(() => null) as { reason?: string } | null;
    return {
      accepted: response.ok,
      expired: response.status === 410 || (response.status === 400 && responseBody?.reason === "BadDeviceToken"),
      reason: responseBody?.reason,
    };
  } finally {
    clearTimeout(timeout);
  }
}

export async function sendNativeAdminLogAlert(input: {
  level: "warn" | "error";
  category: string;
  message: string;
}): Promise<void> {
  const config = getApnsConfig();
  if (!config) return;

  try {
    const configuredAdminPhones = new Set(
      (process.env.ADMIN_PHONES || "")
        .split(",")
        .map((phone) => normalizePhone(phone.trim()))
        .filter((phone): phone is string => Boolean(phone))
    );
    if (configuredAdminPhones.size === 0) return;

    const db = await getDb();
    const accounts = await db.select({ id: users.id, phone: users.phone }).from(users).all();
    const adminIds = accounts
      .filter((account) => {
        const phone = normalizePhone(account.phone);
        return phone !== null && configuredAdminPhones.has(phone);
      })
      .map((account) => account.id);
    if (adminIds.length === 0) return;

    const devices = await db
      .select({ userId: nativePushTokens.userId, token: nativePushTokens.token, environment: nativePushTokens.environment })
      .from(nativePushTokens)
      .where(inArray(nativePushTokens.userId, adminIds))
      .all();
    if (devices.length === 0) return;

    const providerToken = await createProviderToken(config);
    const title = input.level === "error" ? "Incident Jaaymaa" : "Alerte Jaaymaa";
    const body = `[${input.category.toUpperCase()}] ${input.message}`.slice(0, 220);
    await Promise.all(devices.map(async (device) => {
      try {
        const result = await sendToDevice({
          token: device.token,
          environment: device.environment === "sandbox" ? "sandbox" : "production",
          title,
          body,
          path: "/admin/logs",
          threadId: "jaaymaa-admin-logs",
        }, config, providerToken);
        if (result.expired) await removeNativePushToken(device.userId, device.token);
        if (!result.accepted) console.warn("APNs rejected a Jaaymaa admin alert:", result.reason || "unknown reason");
      } catch (error) {
        console.error("APNs admin alert failed:", error instanceof Error ? error.message : "unknown error");
      }
    }));
  } catch (error) {
    console.error("APNs admin alert setup failed:", error instanceof Error ? error.message : "unknown error");
  }
}

export async function sendNativeOrderPushNotification(
  sellerId: string,
  orderId: string,
  orderInput?: Partial<Order> | null
): Promise<void> {
  const config = getApnsConfig();
  if (!config) return;

  try {
    const db = await getDb();
    const devices = await db
      .select({ token: nativePushTokens.token, environment: nativePushTokens.environment })
      .from(nativePushTokens)
      .where(eq(nativePushTokens.userId, sellerId))
      .all();
    if (devices.length === 0) return;

    let order = orderInput;
    if (!order?.reference || typeof order.total !== "number") {
      const record = await db
        .select({ reference: orders.reference, total: orders.total })
        .from(orders)
        .where(eq(orders.id, orderId))
        .get();
      if (record) order = { ...order, reference: record.reference, total: record.total };
    }

    const reference = order?.reference ? ` · ${order.reference}` : "";
    const total = typeof order?.total === "number" ? formatFcfa(order.total) : "";
    const title = `Nouvelle commande${reference}`;
    const body = total ? `${total} · Ouvre Jaaymaa pour voir les détails.` : "Ouvre Jaaymaa pour voir les détails.";
    const path = `/espace/commandes/${encodeURIComponent(orderId)}`;
    const providerToken = await createProviderToken(config);
    for (let offset = 0; offset < devices.length; offset += 10) {
      const batch = devices.slice(offset, offset + 10);
      await Promise.all(batch.map(async (device) => {
        try {
          const result = await sendToDevice({
            token: device.token,
            environment: device.environment === "sandbox" ? "sandbox" : "production",
            title,
            body,
            path,
          }, config, providerToken);
          if (result.expired) await removeNativePushToken(sellerId, device.token);
          if (!result.accepted) console.warn("APNs rejected a Jaaymaa order notification:", result.reason || "unknown reason");
        } catch (error) {
          console.error("APNs order notification failed:", error instanceof Error ? error.message : "unknown error");
        }
      }));
    }
  } catch (error) {
    console.error("APNs order notification setup failed:", error instanceof Error ? error.message : "unknown error");
  }
}
