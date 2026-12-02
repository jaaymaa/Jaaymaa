"use server";

import { cookies } from "next/headers";

const DAILY_VISIT_COOKIE = "jv_daily";
const MAX_TRACKED_SHOPS_PER_COOKIE = 25;

/**
 * Records a shop visit once per visitor per day (Africa/Dakar timezone)
 * inside a single compact cookie to keep HTTP headers bounded.
 */
export async function recordShopVisit(shopId: string) {
  const cleanShopId = shopId?.replace(/[^a-zA-Z0-9_-]/g, "");
  if (!cleanShopId) return;

  try {
    const today = new Intl.DateTimeFormat("fr-CA", {
      timeZone: "Africa/Dakar",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date());

    const cookieStore = await cookies();
    const raw = cookieStore.get(DAILY_VISIT_COOKIE)?.value || "";
    const [storedDate, rawIds = ""] = raw.split(":");
    const visitedIds =
      storedDate === today
        ? rawIds
            .split(",")
            .map((id) => id.trim())
            .filter(Boolean)
        : [];

    if (visitedIds.includes(cleanShopId)) {
      return;
    }

    const updatedIds = [...visitedIds, cleanShopId].slice(-MAX_TRACKED_SHOPS_PER_COOKIE);

    cookieStore.set(DAILY_VISIT_COOKIE, `${today}:${updatedIds.join(",")}`, {
      maxAge: 86400,
      path: "/",
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
    });
  } catch (err) {
    console.error("Failed to track shop visit:", err);
  }
}
