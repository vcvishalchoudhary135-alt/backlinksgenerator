import { activatePayment, verifyWebhookSignature } from "../../../../lib/server/razorpay";

// Backup for buyers who close the tab before the checkout popup reports back.
// Razorpay Dashboard → Webhooks → URL: <APP_URL>/api/razorpay/webhook, events: order.paid (popup checkout)
// and payment_link.paid (older payment links).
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
    if (event.event === "order.paid") {
      await activatePayment(event.payload.order.entity.id, event.payload.payment.entity.id);
    }
    return Response.json({ ok: true });
  } catch (cause) {
    console.error("Razorpay webhook failed", cause);
    return Response.json({ error: "Webhook processing failed" }, { status: 500 });
  }
}
