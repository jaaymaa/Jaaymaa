import { NextResponse } from "next/server";
import QRCode from "qrcode";
import { getCurrentSellerContext } from "@/lib/auth";
import { isUserAdmin } from "@/services/admin.service";
import { getWhatsAppGatewayQr } from "@/services/whatsapp-gateway.service";

export const dynamic = "force-dynamic";

const privateHeaders = {
  "Cache-Control": "private, no-store, max-age=0",
  "Cloudflare-CDN-Cache-Control": "no-store",
};

export async function GET() {
  const ctx = await getCurrentSellerContext();
  if (!ctx) {
    return NextResponse.json({ error: "Session requise." }, { status: 401, headers: privateHeaders });
  }
  if (!isUserAdmin(ctx.phone)) {
    return NextResponse.json({ error: "Accès administrateur requis." }, { status: 403, headers: privateHeaders });
  }

  const result = await getWhatsAppGatewayQr();
  let qrDataUrl: string | null = null;
  if (result.qr) {
    try {
      qrDataUrl = await QRCode.toDataURL(result.qr, {
        width: 260,
        margin: 2,
        color: { dark: "#0F1E3D", light: "#FFFFFF" },
      });
    } catch {
      qrDataUrl = null;
    }
  }

  return NextResponse.json(
    {
      configured: result.configured,
      connected: result.connected,
      hasQr: result.hasQr,
      qrDataUrl,
      error: result.error || null,
    },
    { headers: privateHeaders }
  );
}
