import { track } from "../../../../lib/server/activity";
import { activatePayment, verifyWebhookSignature } from "../../../../lib/server/razorpay";
import { db } from "../../../../lib/server/supabase-admin";

// Backup for buyers who close the tab before the checkout popup reports back.
// Razorpay Dashboard → Webhooks → URL: <APP_URL>/api/razorpay/webhook, events: order.paid (popup checkout),
// payment_link.paid (older payment links) and payment.failed (shown in the admin's activity log).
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
    if (event.event === "payment.failed") {
      const failed = event.payload.payment.entity;
      const { data: order } = await db().from("lp_payments").select("user_id, amount, currency").eq("razorpay_link_id", failed.order_id ?? "").maybeSingle();
      if (order) await track("payment_failed", order.user_id, [failed.method, failed.error_description].filter(Boolean).join(" · "), { amount: order.amount, currency: order.currency });
    }
    return Response.json({ ok: true });
  } catch (cause) {
    console.error("Razorpay webhook failed", cause);
    return Response.json({ error: "Webhook processing failed" }, { status: 500 });
  }
}
