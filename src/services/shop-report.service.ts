import { ulid } from "ulid";
import { and, count, desc, eq, gte } from "drizzle-orm";
import { getDb, shops, shopModerationEvents, shopReports, users, type AppDb } from "@/db";
import type { ShopModerationEventType, ShopReportStatus } from "@/lib/shop-reports";
import { invalidateExplorerProductCache } from "@/lib/explorer-cache";
import { invalidateShopKvCache } from "@/services/shop.service";

const ESCALATION_THRESHOLDS = [3, 5, 7] as const;

const ESCALATION_MESSAGES = [
  "Jaaymaa a confirmé plusieurs signalements concernant ta boutique. Merci de corriger la situation. À 5 signalements confirmés, un dernier avertissement sera envoyé.",
  "C’est le dernier avertissement concernant ta boutique. À 7 signalements confirmés, elle sera suspendue.",
  "Ta boutique a été suspendue après 7 signalements confirmés. Contacte l’équipe Jaaymaa si tu souhaites contester cette décision.",
] as const;

export type ShopReportDecision = "CONFIRMED" | "DISMISSED";

export async function createShopReport(
  input: {
    shopId: string;
    reporterHash: string;
    reason: string;
    details: string | null;
  },
  customDb?: AppDb
) {
  const db = customDb || (await getDb());
  const shop = await db
    .select({ id: shops.id, status: shops.status, deletedAt: shops.deletedAt })
    .from(shops)
    .where(eq(shops.id, input.shopId))
    .get();

  if (!shop || shop.status !== "ACTIVE" || shop.deletedAt) {
    return { error: "Cette boutique ne peut pas recevoir de signalement." } as const;
  }

  const rateLimitStart = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const [recentReports] = await db
    .select({ count: count() })
    .from(shopReports)
    .where(and(eq(shopReports.reporterHash, input.reporterHash), gte(shopReports.createdAt, rateLimitStart)));

  if (Number(recentReports?.count ?? 0) >= 5) {
    return { error: "Tu as atteint la limite de signalements pour aujourd’hui." } as const;
  }

  const inserted = await db
    .insert(shopReports)
    .values({
      id: ulid(),
      shopId: input.shopId,
      reporterHash: input.reporterHash,
      reason: input.reason,
      details: input.details,
      status: "PENDING",
      createdAt: new Date(),
    })
    .onConflictDoNothing()
    .returning({ id: shopReports.id })
    .get();

  if (!inserted) {
    return { duplicate: true } as const;
  }

  return { success: true } as const;
}

export async function getAdminShopReports(
  status: "" | ShopReportStatus = "",
  customDb?: AppDb
) {
  const db = customDb || (await getDb());
  const rows = await db
    .select({
      id: shopReports.id,
      shopId: shopReports.shopId,
      shopName: shops.name,
      shopSlug: shops.slug,
      shopStatus: shops.status,
      moderationLevel: shops.moderationLevel,
      reason: shopReports.reason,
      details: shopReports.details,
      status: shopReports.status,
      createdAt: shopReports.createdAt,
      reviewedAt: shopReports.reviewedAt,
      reviewerName: users.name,
    })
    .from(shopReports)
    .innerJoin(shops, eq(shopReports.shopId, shops.id))
    .leftJoin(users, eq(shopReports.reviewedBy, users.id))
    .where(status ? eq(shopReports.status, status) : undefined)
    .orderBy(desc(shopReports.createdAt))
    .limit(100)
    .all();

  const [pending, confirmed, dismissed] = await Promise.all([
    db.select({ count: count() }).from(shopReports).where(eq(shopReports.status, "PENDING")),
    db.select({ count: count() }).from(shopReports).where(eq(shopReports.status, "CONFIRMED")),
    db.select({ count: count() }).from(shopReports).where(eq(shopReports.status, "DISMISSED")),
  ]);

  return {
    items: rows.map((row) => ({
      ...row,
      moderationLevel: Number(row.moderationLevel ?? 0),
      status: row.status as ShopReportStatus,
    })),
    counts: {
      pending: Number(pending[0]?.count ?? 0),
      confirmed: Number(confirmed[0]?.count ?? 0),
      dismissed: Number(dismissed[0]?.count ?? 0),
    },
  };
}

export async function getShopModerationEvents(
  shopId: string,
  limit = 3,
  customDb?: AppDb
) {
  const db = customDb || (await getDb());
  const rows = await db
    .select({
      id: shopModerationEvents.id,
      type: shopModerationEvents.type,
      level: shopModerationEvents.level,
      confirmedReportCount: shopModerationEvents.confirmedReportCount,
      message: shopModerationEvents.message,
      createdAt: shopModerationEvents.createdAt,
    })
    .from(shopModerationEvents)
    .where(eq(shopModerationEvents.shopId, shopId))
    .orderBy(desc(shopModerationEvents.createdAt))
    .limit(Math.max(1, Math.min(limit, 20)))
    .all();
  return rows.map((row) => ({ ...row, type: row.type as ShopModerationEventType }));
}

export async function reviewShopReport(
  reportId: string,
  decision: ShopReportDecision,
  adminId: string,
  customDb?: AppDb
) {
  const db = customDb || (await getDb());
  const report = await db
    .select({
      id: shopReports.id,
      shopId: shopReports.shopId,
      status: shopReports.status,
      shopName: shops.name,
      shopSlug: shops.slug,
      ownerId: shops.ownerId,
      shopStatus: shops.status,
      moderationLevel: shops.moderationLevel,
    })
    .from(shopReports)
    .innerJoin(shops, eq(shopReports.shopId, shops.id))
    .where(eq(shopReports.id, reportId))
    .get();

  if (!report) throw new Error("Signalement introuvable.");
  if (report.status !== "PENDING") throw new Error("Ce signalement a déjà été traité.");

  const now = new Date();
  const updatedReport = await db
    .update(shopReports)
    .set({ status: decision, reviewedAt: now, reviewedBy: adminId })
    .where(and(eq(shopReports.id, reportId), eq(shopReports.status, "PENDING")))
    .returning({ id: shopReports.id })
    .get();

  if (!updatedReport) throw new Error("Ce signalement vient d’être traité par un autre administrateur.");

  if (decision === "DISMISSED") {
    return {
      success: true as const,
      decision,
      shopId: report.shopId,
      slug: report.shopSlug,
      shopName: report.shopName,
      ownerId: report.ownerId,
      events: [] as Array<{ type: ShopModerationEventType; level: number; message: string }>,
    };
  }

  const latestReinstatement = await db
    .select({ createdAt: shopModerationEvents.createdAt })
    .from(shopModerationEvents)
    .where(and(eq(shopModerationEvents.shopId, report.shopId), eq(shopModerationEvents.type, "REINSTATED")))
    .orderBy(desc(shopModerationEvents.createdAt))
    .get();

  const confirmedWhere = latestReinstatement
    ? and(
        eq(shopReports.shopId, report.shopId),
        eq(shopReports.status, "CONFIRMED"),
        gte(shopReports.reviewedAt, latestReinstatement.createdAt)
      )
    : and(eq(shopReports.shopId, report.shopId), eq(shopReports.status, "CONFIRMED"));
  const [confirmedCountResult] = await db
    .select({ count: count() })
    .from(shopReports)
    .where(confirmedWhere);
  const confirmedReportCount = Number(confirmedCountResult?.count ?? 0);
  const targetLevel = ESCALATION_THRESHOLDS.reduce(
    (level, threshold, index) => (confirmedReportCount >= threshold ? index + 1 : level),
    0
  );

  let newEvents: Array<{ type: ShopModerationEventType; level: number; message: string }> = [];
  if (targetLevel > 0) {
    // Compare-and-set the escalation level so simultaneous admin reviews cannot
    // create duplicate warnings or miss a level.
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const current = await db
        .select({ level: shops.moderationLevel, status: shops.status })
        .from(shops)
        .where(eq(shops.id, report.shopId))
        .get();
      if (!current) break;
      const currentLevel = Number(current.level ?? 0);
      if (currentLevel >= targetLevel) break;

      const nextLevel = targetLevel;
      const changed = await db
        .update(shops)
        .set({
          moderationLevel: nextLevel,
          status: nextLevel >= 3 ? "SUSPENDED" : current.status,
          updatedAt: now,
        })
        .where(and(eq(shops.id, report.shopId), eq(shops.moderationLevel, currentLevel)))
        .returning({ id: shops.id })
        .get();
      if (!changed) continue;

      for (let level = currentLevel + 1; level <= nextLevel; level += 1) {
        const type: ShopModerationEventType = level === 3 ? "SUSPENSION" : "WARNING";
        const message = ESCALATION_MESSAGES[level - 1];
        await db.insert(shopModerationEvents).values({
          id: ulid(),
          shopId: report.shopId,
          type,
          level,
          confirmedReportCount,
          message,
          createdAt: now,
          createdBy: adminId,
        });
        newEvents.push({ type, level, message });
      }
      break;
    }
  }

  if (!customDb && newEvents.length > 0) {
    await invalidateShopKvCache(report.shopSlug);
    await invalidateExplorerProductCache();
  }

  return {
    success: true as const,
    decision,
    shopId: report.shopId,
    slug: report.shopSlug,
    shopName: report.shopName,
    ownerId: report.ownerId,
    confirmedReportCount,
    moderationLevel: targetLevel,
    isSuspended: targetLevel >= 3,
    events: newEvents,
  };
}
