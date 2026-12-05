"use server";

import { revalidatePath } from "next/cache";
import { getCurrentSellerContext } from "@/lib/auth";
import { isUserAdmin } from "@/services/admin.service";
import { purgeSystemLogs } from "@/services/logger.service";

export async function purgeSystemLogsAction(formData: FormData): Promise<{ deleted: number }> {
  const ctx = await getCurrentSellerContext();
  if (!ctx?.phone || !isUserAdmin(ctx.phone)) {
    throw new Error("Accès administrateur requis.");
  }

  const mode = formData.get("mode");
  const days = mode === "all" ? 0 : 30;
  const deleted = await purgeSystemLogs(days);
  revalidatePath("/admin/logs");
  return { deleted };
}
