import { revalidatePath } from "next/cache";
import { getImageUrl } from "@/lib/images";
import { nativeAdminJson, requireNativeAdmin } from "@/lib/native-admin-api";
import {
  adminUpdateProductStatus,
  adminUpdateShopPlan,
  adminUpdateShopStatus,
  getAdminAccounts,
  getAdminAnalytics,
  getAdminNotificationHistory,
  getAdminOverview,
  getAdminProducts,
  getAdminSettings,
  getAdminShops,
  getAdminSubscriptions,
  setExplorerEnabled,
  setMaintenanceEnabled,
  setProPlusPrice,
  setProPrice,
} from "@/services/admin.service";
import {
  listAdminSubscriptionPayments,
  confirmSubscriptionPayment,
  rejectSubscriptionPayment,
} from "@/services/subscription.service";
import { getSystemLogs } from "@/services/logger.service";
import { sendAdminPushAnnouncement } from "@/services/notification.service";
import { getWhatsAppGatewayHealth } from "@/services/whatsapp-gateway.service";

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
          status: boundedEnum(url.searchParams.get("status"), ["ACTIVE", "DRAFT", "ARCHIVED"]),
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
      const status = body.status;
      if (!productId || (status !== "ACTIVE" && status !== "ARCHIVED")) {
        return nativeAdminJson({ error: "Modification de produit invalide." }, 400);
      }
      const result = await adminUpdateProductStatus(productId, status);
      revalidateAfterAdminMutation(["/admin/produits", "/explorer", `/${result.shopSlug}`]);
      return nativeAdminJson({ success: true });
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
        const durationDays = typeof body.durationDays === "number" && Number.isSafeInteger(body.durationDays) && body.durationDays > 0
          ? body.durationDays
          : 30;

        if (action === "confirm" || action === "paid") {
          const result = await confirmSubscriptionPayment(paymentId, durationDays);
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
          "/explorer",
        ]);
        if (result?.slug) {
          revalidateAfterAdminMutation([`/${result.slug}`]);
        }
        return nativeAdminJson({ success: true });
      }
      return nativeAdminJson({ error: "Modification invalide." }, 400);
    }

    if (section === "settings") {
      let changed = false;
      const pathsToRevalidate = new Set<string>();
      if (typeof body.explorerEnabled === "boolean") {
        await setExplorerEnabled(body.explorerEnabled);
        pathsToRevalidate.add("/");
        pathsToRevalidate.add("/explorer");
        changed = true;
      }
      if (typeof body.maintenanceEnabled === "boolean") {
        await setMaintenanceEnabled(body.maintenanceEnabled);
        pathsToRevalidate.add("/");
        pathsToRevalidate.add("/maintenance");
        changed = true;
      }
      if (typeof body.proPriceXof === "number" && Number.isSafeInteger(body.proPriceXof) && body.proPriceXof >= 1 && body.proPriceXof <= 100_000_000) {
        await setProPrice(body.proPriceXof);
        pathsToRevalidate.add("/espace/abonnement");
        changed = true;
      }
      if (typeof body.proPlusPriceXof === "number" && Number.isSafeInteger(body.proPlusPriceXof) && body.proPlusPriceXof >= 1 && body.proPlusPriceXof <= 100_000_000) {
        await setProPlusPrice(body.proPlusPriceXof);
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
