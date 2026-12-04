import {
  handleUnitechPayWebhook,
  UnitechPayWebhookError,
} from "@/services/subscription.service";

export async function POST(request: Request) {
  const rawBody = await request.text();

  let event: unknown;
  try {
    event = JSON.parse(rawBody);
  } catch {
    return Response.json({ error: "Webhook invalide." }, { status: 400 });
  }

  try {
    const result = await handleUnitechPayWebhook(
      event,
      request.headers.get("x-unitechpay-signature") ?? undefined,
      rawBody
    );
    return Response.json(result, { status: 200 });
  } catch (error) {
    if (error instanceof UnitechPayWebhookError) {
      return Response.json({ error: error.message }, { status: error.statusCode });
    }
    return Response.json({ error: "Confirmation de paiement momentanément indisponible." }, { status: 503 });
  }
}
