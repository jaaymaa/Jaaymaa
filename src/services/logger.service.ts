import { getDb, systemLogs } from "@/db";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { and, count, desc, eq, gte, like, lt, or } from "drizzle-orm";
import { sendNativeAdminLogAlert } from "@/services/native-push.service";

export type LogLevel = "info" | "warn" | "error";
export type LogCategory = "auth" | "whatsapp" | "product" | "upload" | "order" | "system" | "admin";

export interface SystemLogEntry {
  id: string;
  level: LogLevel;
  category: LogCategory;
  message: string;
  userId: string | null;
  phone: string | null;
  detailsJson: string | null;
  createdAt: Date;
}

const LOG_RETENTION_DAYS = 30;

async function scheduleNativeAdminLogAlert(input: {
  level: "warn" | "error";
  category: LogCategory;
  message: string;
}): Promise<void> {
  const delivery = sendNativeAdminLogAlert(input);
  try {
    const { ctx } = await getCloudflareContext({ async: true });
    ctx.waitUntil(delivery);
  } catch {
    await delivery;
  }
}

function serializeDetails(details?: Record<string, unknown>): string | null {
  if (!details) return null;
  try {
    return JSON.stringify(details).slice(0, 4000);
  } catch {
    return null;
  }
}

async function sendWebhookAlertIfConfigured(params: {
  level: LogLevel;
  category: LogCategory;
  message: string;
  phone?: string | null;
  detailsJson: string | null;
}): Promise<void> {
  if (params.level !== "error") return;
  const webhookUrl = process.env.ALERT_WEBHOOK_URL?.trim();
  if (!webhookUrl) return;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 3000);
  try {
    const summary = `[Jaaymaa][${params.category.toUpperCase()}] ${params.message}${
      params.phone ? ` (${params.phone})` : ""
    }`;
    await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        content: summary,
        text: summary,
        details: params.detailsJson,
      }),
      signal: controller.signal,
    });
  } catch {
    // Never fail caller because of webhook delivery
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * Enregistre un événement ou une erreur applicative dans Cloudflare Logs + table D1 system_logs.
 * Ne lève jamais d'exception pour ne pas interrompre le flux utilisateur.
 */
export async function logSystemEvent(params: {
  level?: LogLevel;
  category: LogCategory;
  message: string;
  userId?: string | null;
  phone?: string | null;
  details?: Record<string, unknown>;
}): Promise<void> {
  const level: LogLevel = params.level ?? "error";
  const message = params.message.trim().slice(0, 500) || "Erreur inconnue";
  const detailsJson = serializeDetails(params.details);
  const now = new Date();

  const consolePayload = {
    category: params.category,
    message,
    userId: params.userId ?? undefined,
    phone: params.phone ?? undefined,
    details: params.details,
  };

  if (level === "error") {
    console.error("[system_log]", consolePayload);
  } else if (level === "warn") {
    console.warn("[system_log]", consolePayload);
  } else {
    console.info("[system_log]", consolePayload);
  }

  try {
    const db = await getDb();
    await db.insert(systemLogs).values({
      id: crypto.randomUUID(),
      level,
      category: params.category,
      message,
      userId: params.userId ?? null,
      phone: params.phone ?? null,
      detailsJson,
      createdAt: now,
    });
  } catch (err) {
    console.error("[system_log] Failed to persist log in D1:", err);
  }

  await sendWebhookAlertIfConfigured({
    level,
    category: params.category,
    message,
    phone: params.phone,
    detailsJson,
  });

  if (level === "error" || level === "warn") {
    await scheduleNativeAdminLogAlert({ level, category: params.category, message });
  }
}

export async function getSystemLogs(params: {
  level?: string;
  category?: string;
  search?: string;
  page?: number;
  pageSize?: number;
}) {
  const db = await getDb();
  const pageSize = Math.min(Math.max(params.pageSize ?? 25, 1), 100);
  const page = Math.max(params.page ?? 1, 1);

  const conditions = [];
  if (params.level && ["info", "warn", "error"].includes(params.level)) {
    conditions.push(eq(systemLogs.level, params.level));
  }
  if (
    params.category &&
    ["auth", "whatsapp", "product", "upload", "order", "system", "admin"].includes(params.category)
  ) {
    conditions.push(eq(systemLogs.category, params.category));
  }
  const q = params.search?.trim();
  if (q) {
    const pattern = `%${q}%`;
    conditions.push(
      or(
        like(systemLogs.message, pattern),
        like(systemLogs.phone, pattern),
        like(systemLogs.detailsJson, pattern)
      )
    );
  }

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

  const [{ value: total }] = await db
    .select({ value: count() })
    .from(systemLogs)
    .where(whereClause);

  const since24h = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const [{ value: errors24h }] = await db
    .select({ value: count() })
    .from(systemLogs)
    .where(and(eq(systemLogs.level, "error"), gte(systemLogs.createdAt, since24h)));

  const [{ value: warnings24h }] = await db
    .select({ value: count() })
    .from(systemLogs)
    .where(and(eq(systemLogs.level, "warn"), gte(systemLogs.createdAt, since24h)));

  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(page, totalPages);
  const offset = (safePage - 1) * pageSize;

  const rows = await db
    .select()
    .from(systemLogs)
    .where(whereClause)
    .orderBy(desc(systemLogs.createdAt))
    .limit(pageSize)
    .offset(offset);

  return {
    logs: rows as SystemLogEntry[],
    total,
    page: safePage,
    pageSize,
    totalPages,
    stats: {
      errors24h,
      warnings24h,
    },
  };
}

export async function purgeSystemLogs(olderThanDays = LOG_RETENTION_DAYS): Promise<number> {
  const db = await getDb();
  if (olderThanDays <= 0) {
    const [{ value: before }] = await db.select({ value: count() }).from(systemLogs);
    await db.delete(systemLogs);
    return Number(before || 0);
  }
  const cutoff = new Date(Date.now() - olderThanDays * 24 * 60 * 60 * 1000);
  const [{ value: before }] = await db
    .select({ value: count() })
    .from(systemLogs)
    .where(lt(systemLogs.createdAt, cutoff));
  await db.delete(systemLogs).where(lt(systemLogs.createdAt, cutoff));
  return Number(before || 0);
}
