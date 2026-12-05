import { desc, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb, orders, shops, subscriptionPayments, users } from "@/db";
import { getCurrentSellerContext } from "@/lib/auth";
import { isUserAdmin } from "@/services/admin.service";
import { logSystemEvent } from "@/services/logger.service";

export const dynamic = "force-dynamic";

function csvCell(value: unknown): string {
  let str = value === null || value === undefined ? "" : String(value);
  // Protect Excel / Google Sheets against formula injection
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  return `"${str.replaceAll('"', '""')}"`;
}

function buildCsv(headers: string[], rows: Array<Array<unknown>>): string {
  const lines = [headers.map(csvCell).join(",")];
  for (const row of rows) {
    lines.push(row.map(csvCell).join(","));
  }
  // UTF-8 BOM for clean French accents in Excel
  return `\uFEFF${lines.join("\r\n")}`;
}

export async function GET(request: Request) {
  const ctx = await getCurrentSellerContext();
  if (!ctx) {
    return NextResponse.json({ error: "Session requise." }, { status: 401 });
  }
  if (!isUserAdmin(ctx.phone)) {
    return NextResponse.json({ error: "Accès administrateur requis." }, { status: 403 });
  }

  const url = new URL(request.url);
  const type = url.searchParams.get("type") || "";
  const db = await getDb();
  const dateStamp = new Date().toISOString().slice(0, 10);

  let csv = "";
  let filename = `jaaymaa-export-${dateStamp}.csv`;

  if (type === "payments") {
    const rows = await db
      .select({
        payment: subscriptionPayments,
        shopName: shops.name,
        shopSlug: shops.slug,
      })
      .from(subscriptionPayments)
      .innerJoin(shops, eq(subscriptionPayments.shopId, shops.id))
      .orderBy(desc(subscriptionPayments.createdAt))
      .limit(2000)
      .all();

    csv = buildCsv(
      ["ID", "Référence", "Boutique", "Slug", "Formule", "Montant (XOF)", "Méthode", "Statut", "Créé le", "Payé le"],
      rows.map(({ payment, shopName, shopSlug }) => [
        payment.id,
        payment.reference || "",
        shopName,
        shopSlug,
        payment.plan,
        payment.amount,
        payment.method,
        payment.status,
        payment.createdAt.toISOString(),
        payment.paidAt ? payment.paidAt.toISOString() : "",
      ])
    );
    filename = `jaaymaa-paiements-abonnements-${dateStamp}.csv`;
  } else if (type === "orders") {
    const rows = await db
      .select({
        order: orders,
        shopName: shops.name,
        shopSlug: shops.slug,
      })
      .from(orders)
      .innerJoin(shops, eq(orders.shopId, shops.id))
      .orderBy(desc(orders.createdAt))
      .limit(2000)
      .all();

    csv = buildCsv(
      ["Référence", "Boutique", "Client", "Téléphone", "Adresse", "Zone", "Sous-total", "Livraison", "Total (XOF)", "Paiement", "Statut paiement", "Statut commande", "Date"],
      rows.map(({ order, shopName }) => [
        order.reference,
        shopName,
        order.customerName,
        order.customerPhone,
        order.deliveryAddress,
        order.deliveryZone || "",
        order.subtotal,
        order.deliveryFee,
        order.total,
        order.paymentMethod,
        order.paymentStatus,
        order.status,
        order.createdAt.toISOString(),
      ])
    );
    filename = `jaaymaa-commandes-${dateStamp}.csv`;
  } else if (type === "shops") {
    const rows = await db
      .select({
        shop: shops,
        ownerName: users.name,
        ownerPhone: users.phone,
      })
      .from(shops)
      .leftJoin(users, eq(shops.ownerId, users.id))
      .orderBy(desc(shops.createdAt))
      .limit(2000)
      .all();

    csv = buildCsv(
      ["ID", "Nom", "Slug", "Catégorie", "Zone", "Vendeur", "Téléphone", "Statut", "Formule", "Expiration", "Créée le"],
      rows.map(({ shop, ownerName, ownerPhone }) => [
        shop.id,
        shop.name,
        shop.slug,
        shop.category || "",
        shop.area || "",
        ownerName || "",
        ownerPhone || shop.whatsapp || "",
        shop.status,
        shop.plan,
        shop.planExpiresAt ? shop.planExpiresAt.toISOString() : "",
        shop.createdAt.toISOString(),
      ])
    );
    filename = `jaaymaa-boutiques-${dateStamp}.csv`;
  } else if (type === "accounts") {
    const rows = await db
      .select({
        id: users.id,
        name: users.name,
        phone: users.phone,
        role: users.role,
        createdAt: users.createdAt,
      })
      .from(users)
      .orderBy(desc(users.createdAt))
      .limit(2000)
      .all();

    csv = buildCsv(
      ["ID", "Nom", "Téléphone", "Rôle", "Date inscription"],
      rows.map((u) => [u.id, u.name, u.phone, u.role, u.createdAt.toISOString()])
    );
    filename = `jaaymaa-comptes-${dateStamp}.csv`;
  } else {
    return NextResponse.json({ error: "Type d’export invalide." }, { status: 400 });
  }

  await logSystemEvent({
    level: "info",
    category: "admin",
    message: `Export CSV (${type})`,
    phone: ctx.phone,
  });

  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store, max-age=0",
    },
  });
}
