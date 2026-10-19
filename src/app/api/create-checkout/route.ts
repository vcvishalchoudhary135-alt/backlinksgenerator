import { randomUUID } from "node:crypto";
import { createOrder, planPrice } from "../../../lib/server/razorpay";
import type { Period } from "../../../lib/server/razorpay";
import { db, fail, HttpError, requireUser } from "../../../lib/server/supabase-admin";

// Creates a Razorpay order for the checkout popup. The amount always comes from the
// server-side price list, never from the browser.
export async function POST(request: Request) {
  try {
    const user = await requireUser(request);
    const body = await request.json().catch(() => ({}));
    if (body.period !== "monthly" && body.period !== "yearly") throw new HttpError(400, "Choose a monthly or yearly plan.");
    const period = body.period as Period;
    const { amount, currency } = planPrice(period);
    const description = `Backlink Generator Pro ${period === "monthly" ? "Monthly (30 days)" : "Yearly (365 days)"}`;

    let order;
    try {
      order = await createOrder({
        amount,
        currency,
        receipt: randomUUID().replace(/-/g, "").slice(0, 40),
        notes: { user_id: user.id, period },
      });
    } catch (cause) {
      throw new HttpError(502, cause instanceof Error ? cause.message : "Checkout unavailable.");
    }

    // The order id goes in razorpay_link_id, which holds whichever Razorpay id identifies the payment.
    const { error } = await db().from("lp_payments").insert({
      user_id: user.id,
      razorpay_link_id: order.orderId,
      period,
      amount,
      currency,
    });
    if (error) throw error;
    return Response.json({ orderId: order.orderId, keyId: order.keyId, amount, currency, description, email: user.email ?? "" });
  } catch (cause) {
    return fail(cause);
  }
}
