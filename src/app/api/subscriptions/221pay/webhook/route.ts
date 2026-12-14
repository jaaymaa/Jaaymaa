import {
  handlePay221Webhook,
  Pay221WebhookError,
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
    const result = await handlePay221Webhook(
      event,
      request.headers.get("x-221-timestamp") ?? undefined,
      request.headers.get("x-221-signature") ?? undefined,
      rawBody
    );
    return Response.json(result, { status: 200 });
  } catch (error) {
    if (error instanceof Pay221WebhookError) {
      console.warn("221 Pay webhook rejected", { statusCode: error.statusCode, message: error.message });
      return Response.json({ error: error.message }, { status: error.statusCode });
    }
    console.error("221 Pay webhook processing failed", error instanceof Error ? error.message : "Unknown error");
    return Response.json({ error: "Confirmation de paiement momentanément indisponible." }, { status: 503 });
  }
}
