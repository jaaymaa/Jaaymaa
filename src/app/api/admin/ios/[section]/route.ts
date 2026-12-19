import { revalidatePath } from "next/cache";
import { getImageUrl } from "@/lib/images";
import { nativeAdminJson, requireNativeAdmin } from "@/lib/native-admin-api";
import {
  adminDeleteProduct,
  adminUpdateProductStatus,
  adminDeleteAccount,
  adminDeleteShop,
  adminResetUserPassword,
  adminUpdateShopPlan,
  adminUpdateShopStatus,
  getAdminAccounts,
  getAdminAnalytics,
  getAdminAnalyticsRealtime,
  getAdminNotificationHistory,
  getAdminOverview,
  getAdminProducts,
  getAdminSettings,
  getAdminShops,
  getAdminSubscriptions,
  setExplorerEnabled,
  setMaintenanceEnabled,
  setSubscriptionPlanSettings,
} from "@/services/admin.service";
import {
  listAdminSubscriptionPayments,
  confirmSubscriptionPayment,
  rejectSubscriptionPayment,
} from "@/services/subscription.service";
import { getSystemLogs, logSystemEvent, purgeSystemLogs } from "@/services/logger.service";
import { sendAdminPushAnnouncement } from "@/services/notification.service";
import { getWhatsAppGatewayHealth, sendWhatsAppText } from "@/services/whatsapp-gateway.service";

type RouteContext = { params: Promise<{ section: string }> };

function absoluteImageUrl(image: string | null | undefined, origin: string): string | null {
  if (!image) return null;
  return new URL(getImageUrl(image) || image, origin).toString();
}

function revalidateAfterAdminMutation(paths: Array<string | { path: string; type: "page" | "layout" }>) {
  for (const entry of paths) {
    const path = typeof entry === "string" ? entry : entry.path;
    const type = typeof entry === "string" ? undefined : entry.type;
    try {
      revalidatePath(path, type);
    } catch (error) {
      // A cache refresh must never turn a committed admin update into a failed response.
      console.error(`[native-admin] Could not revalidate ${path} after a successful update:`, error);
    }
  }
}

export async function GET(request: Request, { params }: RouteContext) {
  const auth = await requireNativeAdmin(request);
  if (!auth.ok) return auth.response;

  const { section } = await params;
  const url = new URL(request.url);
  const page = boundedInteger(url.searchParams.get("page"), 1, 1, 10_000);
  const q = (url.searchParams.get("q") || "").trim().slice(0, 100);

  try {
    switch (section) {
      case "overview":
        return nativeAdminJson(await getAdminOverview());
      case "products": {
        const result = await getAdminProducts({
          q,
          status: boundedEnum(url.searchParams.get("status"), [
            "ACTIVE",
            "DRAFT",
            "ARCHIVED",
            "SUSPECT",
            "BLOCKED_BY_ADMIN",
          ]),
          page,
        });
        return nativeAdminJson({
          ...result,
          items: result.items.map((product) => ({
            ...product,
            imageUrl: absoluteImageUrl(product.imageUrl, url.origin),
          })),
        });
      }
      case "shops":
        {
          const result = await getAdminShops({
            q,
            status: boundedEnum(url.searchParams.get("status"), ["ACTIVE", "DRAFT", "SUSPENDED"]),
            plan: boundedEnum(url.searchParams.get("plan"), ["free", "pro", "pro_plus", "expired"]),
            page,
          });
          return nativeAdminJson({
            ...result,
            items: result.items.map((shop) => ({
              ...shop,
              logoUrl: absoluteImageUrl(shop.logoUrl, url.origin),
            })),
          });
        }
      case "accounts":
        return nativeAdminJson(await getAdminAccounts({
          q,
          hasShop: boundedEnum(url.searchParams.get("hasShop"), ["true", "false"]),
          page,
        }));
      case "subscriptions":
        {
          const result = await getAdminSubscriptions({
            q,
            plan: boundedEnum(url.searchParams.get("plan"), ["all", "pro", "pro_plus", "expired", "free"]),
            page,
          });
          return nativeAdminJson({
            ...result,
            shops: {
              ...result.shops,
              items: result.shops.items.map((shop) => ({
                ...shop,
                logoUrl: absoluteImageUrl(shop.logoUrl, url.origin),
              })),
            },
          });
        }
      case "logs": {
        const level = boundedEnum(url.searchParams.get("level"), ["error", "warn", "info"]);
        const category = boundedEnum(url.searchParams.get("category"), ["auth", "whatsapp", "product", "upload", "order", "system", "admin"]);
        return nativeAdminJson(await getSystemLogs({
          level,
          category,
          search: q || undefined,
          page,
          pageSize: 25,
        }));
      }
      case "subscription-payments":
      case "payments": {
        const paymentStatus = boundedEnum(url.searchParams.get("status"), ["pending", "paid", "failed", "expired"]);
        return nativeAdminJson(await listAdminSubscriptionPayments({ q, status: paymentStatus, page }));
      }
      case "analytics": {
        if (url.searchParams.get("realtime") === "true") {
          return nativeAdminJson(await getAdminAnalyticsRealtime());
        }
        const requestedDays = Number(url.searchParams.get("days"));
        const days = ([7, 28, 90, 365].includes(requestedDays) ? requestedDays : 28) as 7 | 28 | 90 | 365;
        return nativeAdminJson(await getAdminAnalytics(days));
      }
      case "notifications": {
        const [history, settings] = await Promise.all([
          getAdminNotificationHistory(page),
          getAdminSettings(),
        ]);
        return nativeAdminJson({ history, subscriberCount: settings.pushSubscriptions, pushConfigured: settings.push.configured });
      }
      case "settings": {
        const [settings, whatsappGateway] = await Promise.all([
          getAdminSettings(),
          getWhatsAppGatewayHealth(),
        ]);
        return nativeAdminJson({
          databaseConnected: settings.databaseConnected,
          adminCount: settings.admins.length,
          pushSubscriptions: settings.pushSubscriptions,
          pushConfigured: settings.push.configured,
          explorerEnabled: settings.explorerEnabled,
          maintenanceEnabled: settings.maintenanceEnabled,
          proPriceXof: settings.proPriceXof,
          proPlusPriceXof: settings.proPlusPriceXof,
          pro6MonthDiscountPercent: settings.pro6MonthDiscountPercent,
          pro12MonthDiscountPercent: settings.pro12MonthDiscountPercent,
          proPlus6MonthDiscountPercent: settings.proPlus6MonthDiscountPercent,
          proPlus12MonthDiscountPercent: settings.proPlus12MonthDiscountPercent,
          whatsappGateway,
        });
      }
      default:
        return nativeAdminJson({ error: "Section introuvable." }, 404);
    }
  } catch {
    return nativeAdminJson({ error: "Impossible de charger ces données pour le moment." }, 503);
  }
}

export async function PATCH(request: Request, { params }: RouteContext) {
  const auth = await requireNativeAdmin(request);
  if (!auth.ok) return auth.response;

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return nativeAdminJson({ error: "Requête invalide." }, 400);
  }

  const { section } = await params;
  try {
    if (section === "products") {
      const productId = typeof body.productId === "string" ? body.productId.trim().slice(0, 64) : "";
      const action = typeof body.action === "string" ? body.action : "";
      if (action === "delete" && productId) {
        const result = await adminDeleteProduct(productId);
        await logSystemEvent({
          level: "warn",
          category: "admin",
          message: `Produit supprimé par l’admin iOS (${result.productName})`,
          phone: auth.identity.phone,
          details: { productId, shopSlug: result.shopSlug, deletedCompletely: result.deletedCompletely },
        });
        revalidateAfterAdminMutation(["/admin/produits", "/admin/logs", "/market", `/${result.shopSlug}`, "/espace/produits"]);
        return nativeAdminJson({ success: true });
      }
      const status = body.status;
      if (!productId || (status !== "ACTIVE" && status !== "ARCHIVED")) {
        return nativeAdminJson({ error: "Modification de produit invalide." }, 400);
      }
      const result = await adminUpdateProductStatus(productId, status);
      await logSystemEvent({
        level: status === "ARCHIVED" ? "warn" : "info",
        category: "admin",
        message: status === "ARCHIVED"
          ? `Produit désactivé par l’admin iOS (${result.productName})`
          : `Produit publié/réactivé par l’admin iOS (${result.productName})`,
        phone: auth.identity.phone,
        details: { productId, shopSlug: result.shopSlug, status },
      });
      revalidateAfterAdminMutation(["/admin/produits", "/admin/logs", "/market", `/${result.shopSlug}`, "/espace/produits"]);
      return nativeAdminJson({ success: true });
    }

    if (section === "accounts") {
      const userId = typeof body.userId === "string" ? body.userId.trim().slice(0, 64) : "";
      const action = typeof body.action === "string" ? body.action : "";
      if (!userId || (action !== "reset_password" && action !== "delete")) {
        return nativeAdminJson({ error: "Action sur le compte invalide." }, 400);
      }

      try {
        if (action === "reset_password") {
          const result = await adminResetUserPassword(userId);
          await logSystemEvent({
            level: "warn",
            category: "admin",
            message: `Mot de passe vendeur réinitialisé (${result.phone})`,
            phone: auth.identity.phone,
            details: { userId, targetPhone: result.phone },
          });
          revalidateAfterAdminMutation(["/admin/logs"]);
          return nativeAdminJson({ success: true, tempPassword: result.tempPassword, phone: result.phone });
        }

        const result = await adminDeleteAccount(userId);
        await logSystemEvent({
          level: "warn",
          category: "admin",
          message: `Compte vendeur supprimé (${result.phone})`,
          phone: auth.identity.phone,
          details: { userId, targetPhone: result.phone },
        });
        revalidateAfterAdminMutation(["/admin", "/admin/comptes", "/admin/logs"]);
        return nativeAdminJson({ success: true });
      } catch (error) {
        return nativeAdminJson({ error: error instanceof Error ? error.message : "Action sur le compte impossible." }, 400);
      }
    }

    if (section === "logs") {
      const action = typeof body.action === "string" ? body.action : "";
      const mode = body.mode;
      if (action !== "purge" || (mode !== "old" && mode !== "all")) {
        return nativeAdminJson({ error: "Action de purge invalide." }, 400);
      }
      const deleted = await purgeSystemLogs(mode === "all" ? 0 : 30);
      await logSystemEvent({
        level: "info",
        category: "admin",
        message: mode === "all" ? `Journal des logs vidé (${deleted} événements)` : `Anciens logs purgés (${deleted} événements)`,
        phone: auth.identity.phone,
        details: { mode, deleted },
      });
      revalidateAfterAdminMutation(["/admin/logs"]);
      return nativeAdminJson({ deleted });
    }

    if (
      section === "shops" ||
      section === "subscriptions" ||
      section === "subscription-payments" ||
      section === "payments"
    ) {
      if (typeof body.paymentId === "string" && body.paymentId.trim()) {
        const paymentId = body.paymentId.trim().slice(0, 64);
        const action = typeof body.action === "string" ? body.action : typeof body.status === "string" ? body.status : "";

        if (action === "confirm" || action === "paid") {
          const result = await confirmSubscriptionPayment(paymentId);
          revalidateAfterAdminMutation(["/admin/abonnements", "/espace/abonnement"]);
          return nativeAdminJson(result);
        }
        if (action === "reject" || action === "failed") {
          const result = await rejectSubscriptionPayment(paymentId);
          revalidateAfterAdminMutation(["/admin/abonnements", "/espace/abonnement"]);
          return nativeAdminJson(result);
        }
        return nativeAdminJson({ error: "Action de paiement invalide." }, 400);
      }

      const shopId = typeof body.shopId === "string" ? body.shopId.slice(0, 64) : "";
      if (!shopId) return nativeAdminJson({ error: "Boutique invalide." }, 400);

      if (body.action === "delete" && (section === "shops" || section === "subscriptions")) {
        try {
          const result = await adminDeleteShop(shopId);
          await logSystemEvent({
            level: "warn",
            category: "admin",
            message: `Boutique supprimée (${result.name} · /${result.slug})`,
            phone: auth.identity.phone,
            details: { shopId, slug: result.slug },
          });
          revalidateAfterAdminMutation(["/admin", "/admin/boutiques", "/admin/abonnements", "/admin/comptes", "/admin/logs", "/market"]);
          return nativeAdminJson({ success: true });
        } catch (error) {
          return nativeAdminJson({ error: error instanceof Error ? error.message : "Impossible de supprimer cette boutique." }, 400);
        }
      }

      if (body.plan !== undefined) {
        if (body.plan !== "free" && body.plan !== "pro" && body.plan !== "pro_plus") {
          return nativeAdminJson({ error: "Formule invalide." }, 400);
        }
        const durationDays = typeof body.durationDays === "number" && Number.isSafeInteger(body.durationDays) && body.durationDays > 0
          ? body.durationDays
          : 30;
        await adminUpdateShopPlan(shopId, body.plan, body.plan === "free" ? 0 : durationDays);
        revalidateAfterAdminMutation(["/admin/boutiques", "/admin/abonnements", "/espace/abonnement"]);
        return nativeAdminJson({ success: true, durationDays: body.plan === "free" ? 0 : durationDays });
      }

      if ((section === "shops" || section === "subscriptions") && (body.status === "ACTIVE" || body.status === "DRAFT" || body.status === "SUSPENDED")) {
        const result = await adminUpdateShopStatus(shopId, body.status);
        revalidateAfterAdminMutation([
          "/admin/boutiques",
          "/admin/abonnements",
          { path: "/espace", type: "layout" },
          "/market",
        ]);
        if (result?.slug) {
          revalidateAfterAdminMutation([`/${result.slug}`]);
        }
        return nativeAdminJson({ success: true });
      }
      return nativeAdminJson({ error: "Modification invalide." }, 400);
    }

    if (section === "settings") {
      if (typeof body.action === "string" && body.action === "send_whatsapp_test") {
        const stamp = new Date().toISOString().slice(0, 16).replace("T", " ");
        const sent = await sendWhatsAppText(
          auth.identity.phone,
          `Jaaymaa : message test de la passerelle WhatsApp (${stamp} UTC).`
        );
        if (!sent.sent) {
          return nativeAdminJson({ error: sent.error || "Échec de l'envoi du message test WhatsApp." }, 502);
        }
        await logSystemEvent({
          level: "info",
          category: "whatsapp",
          message: "Message test WhatsApp envoyé depuis l'app iOS admin",
          phone: auth.identity.phone,
        });
        revalidatePath("/admin/reglages");
        revalidatePath("/admin/logs");
        return nativeAdminJson({ success: true, phone: auth.identity.phone });
      }

      let changed = false;
      const pathsToRevalidate = new Set<string>();
      if (typeof body.explorerEnabled === "boolean") {
        await setExplorerEnabled(body.explorerEnabled);
        pathsToRevalidate.add("/");
        pathsToRevalidate.add("/market");
        changed = true;
      }
      if (typeof body.maintenanceEnabled === "boolean") {
        await setMaintenanceEnabled(body.maintenanceEnabled);
        pathsToRevalidate.add("/");
        pathsToRevalidate.add("/maintenance");
        changed = true;
      }
      const proKeys = ["proPriceXof", "pro6MonthDiscountPercent", "pro12MonthDiscountPercent"];
      const proPlusKeys = ["proPlusPriceXof", "proPlus6MonthDiscountPercent", "proPlus12MonthDiscountPercent"];
      const updatePro = proKeys.some((key) => key in body);
      const updateProPlus = proPlusKeys.some((key) => key in body);
      if (updatePro || updateProPlus) {
        const current = await getAdminSettings();
        const proSettings = {
          monthlyPrice: body.proPriceXof === undefined ? current.proPriceXof : body.proPriceXof,
          sixMonthDiscountPercent: body.pro6MonthDiscountPercent === undefined ? current.pro6MonthDiscountPercent : body.pro6MonthDiscountPercent,
          twelveMonthDiscountPercent: body.pro12MonthDiscountPercent === undefined ? current.pro12MonthDiscountPercent : body.pro12MonthDiscountPercent,
        };
        const proPlusSettings = {
          monthlyPrice: body.proPlusPriceXof === undefined ? current.proPlusPriceXof : body.proPlusPriceXof,
          sixMonthDiscountPercent: body.proPlus6MonthDiscountPercent === undefined ? current.proPlus6MonthDiscountPercent : body.proPlus6MonthDiscountPercent,
          twelveMonthDiscountPercent: body.proPlus12MonthDiscountPercent === undefined ? current.proPlus12MonthDiscountPercent : body.proPlus12MonthDiscountPercent,
        };
        type PlanSettingsInput = {
          monthlyPrice: unknown;
          sixMonthDiscountPercent: unknown;
          twelveMonthDiscountPercent: unknown;
        };
        type ValidPlanSettings = {
          monthlyPrice: number;
          sixMonthDiscountPercent: number;
          twelveMonthDiscountPercent: number;
        };
        const validSettings = (settings: PlanSettingsInput): settings is ValidPlanSettings =>
          typeof settings.monthlyPrice === "number" && Number.isSafeInteger(settings.monthlyPrice) && settings.monthlyPrice >= 1 && settings.monthlyPrice <= 100_000_000 &&
          typeof settings.sixMonthDiscountPercent === "number" && Number.isSafeInteger(settings.sixMonthDiscountPercent) && settings.sixMonthDiscountPercent >= 0 && settings.sixMonthDiscountPercent <= 90 &&
          typeof settings.twelveMonthDiscountPercent === "number" && Number.isSafeInteger(settings.twelveMonthDiscountPercent) && settings.twelveMonthDiscountPercent >= 0 && settings.twelveMonthDiscountPercent <= 90;

        const validProSettings = updatePro && validSettings(proSettings) ? proSettings : null;
        const validProPlusSettings = updateProPlus && validSettings(proPlusSettings) ? proPlusSettings : null;
        if ((updatePro && !validProSettings) || (updateProPlus && !validProPlusSettings)) {
          return nativeAdminJson({ error: "Tarif ou réduction invalide." }, 400);
        }
        if (validProSettings) {
          await setSubscriptionPlanSettings("pro", validProSettings.monthlyPrice, validProSettings.sixMonthDiscountPercent, validProSettings.twelveMonthDiscountPercent);
        }
        if (validProPlusSettings) {
          await setSubscriptionPlanSettings("pro_plus", validProPlusSettings.monthlyPrice, validProPlusSettings.sixMonthDiscountPercent, validProPlusSettings.twelveMonthDiscountPercent);
        }
        pathsToRevalidate.add("/");
        pathsToRevalidate.add("/espace/abonnement");
        changed = true;
      }
      revalidateAfterAdminMutation([...pathsToRevalidate]);
      return changed
        ? nativeAdminJson({ success: true })
        : nativeAdminJson({ error: "Aucun réglage valide à enregistrer." }, 400);
    }
  } catch (error) {
    console.error(`[native-admin] Failed to persist ${section} update:`, error);
    return nativeAdminJson({ error: "La modification n’a pas pu être enregistrée." }, 503);
  }

  return nativeAdminJson({ error: "Modification non disponible." }, 404);
}

export async function POST(request: Request, { params }: RouteContext) {
  const auth = await requireNativeAdmin(request);
  if (!auth.ok) return auth.response;
  const { section } = await params;
  if (section !== "notifications") return nativeAdminJson({ error: "Action non disponible." }, 404);

  let body: { title?: unknown; body?: unknown; url?: unknown };
  try {
    body = await request.json();
  } catch {
    return nativeAdminJson({ error: "Requête invalide." }, 400);
  }

  const title = typeof body.title === "string" ? body.title.trim() : "";
  const message = typeof body.body === "string" ? body.body.trim() : "";
  const targetUrl = typeof body.url === "string" ? body.url.trim() : "/espace/commandes";
  if (title.length < 3 || title.length > 60 || message.length < 3 || message.length > 180) {
    return nativeAdminJson({ error: "Le titre et le message ne respectent pas les limites autorisées." }, 400);
  }
  if (!targetUrl.startsWith("/") || targetUrl.startsWith("//") || /\s/.test(targetUrl) || targetUrl.length > 160) {
    return nativeAdminJson({ error: "Lien interne invalide." }, 400);
  }

  try {
    const result = await sendAdminPushAnnouncement({ title, body: message, url: targetUrl, sentByPhone: auth.identity.phone });
    revalidatePath("/admin/notifications");
    return nativeAdminJson({ success: true, ...result });
  } catch {
    return nativeAdminJson({ error: "La notification n’a pas pu être envoyée." }, 503);
  }
}

function boundedInteger(value: string | null, fallback: number, min: number, max: number) {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed >= min && parsed <= max ? parsed : fallback;
}

function boundedEnum<T extends string>(value: string | null, allowed: readonly T[]): T | undefined {
  return value && allowed.includes(value as T) ? value as T : undefined;
}
