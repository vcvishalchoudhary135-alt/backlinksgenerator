import { activatePayment, verifyWebhookSignature } from "../../../../lib/server/razorpay";

// Backup for buyers who close the tab before the callback redirect.
// Razorpay Dashboard → Webhooks → URL: <APP_URL>/api/razorpay/webhook, event: payment_link.paid
export async function POST(request: Request) {
  const raw = await request.text();
  if (!verifyWebhookSignature(raw, request.headers.get("x-razorpay-signature") ?? "")) {
    return Response.json({ error: "Invalid signature" }, { status: 400 });
  }
  try {
    const event = JSON.parse(raw);
    if (event.event === "payment_link.paid") {
      await activatePayment(event.payload.payment_link.entity.id, event.payload.payment.entity.id);
    }
    return Response.json({ ok: true });
  } catch (cause) {
    console.error("Razorpay webhook failed", cause);
    return Response.json({ error: "Webhook processing failed" }, { status: 500 });
  }
}
