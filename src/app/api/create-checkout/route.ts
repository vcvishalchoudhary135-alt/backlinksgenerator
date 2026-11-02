import { randomUUID } from "node:crypto";
import { createOrder, isTier, planLabel, planPrice } from "../../../lib/server/razorpay";
import type { Period } from "../../../lib/server/razorpay";
import { db, fail, getProfile, HttpError, requireUser } from "../../../lib/server/supabase-admin";

// Creates a Razorpay order for the checkout popup. The amount always comes from the
// server-side price list, never from the browser.
export async function POST(request: Request) {
  try {
    const user = await requireUser(request);
    const body = await request.json().catch(() => ({}));
    if (body.period !== "monthly" && body.period !== "yearly") throw new HttpError(400, "Choose a monthly or yearly plan.");
    const period = body.period as Period;
    // Older clients send no tier; they were buying the all-links plan.
    const tier = body.tier === undefined ? "pro" : body.tier;
    if (!isTier(tier)) throw new HttpError(400, "Choose Mid Ranker or Pro Ranker.");
    // A purchase switches the plan to the tier bought, so an active Pro Ranker can't step down to Mid.
    if (tier === "mid") {
      const profile = await getProfile(user);
      if (profile.plan === "pro" && profile.tier === "pro") throw new HttpError(400, "You're on Pro Ranker. Extend Pro Ranker instead.");
    }
    const { amount, currency } = planPrice(tier, period);
    const description = `Backlink Generator ${planLabel(tier, period)} (${period === "monthly" ? "30" : "365"} days)`;

    let order;
    try {
      order = await createOrder({
        amount,
        currency,
        receipt: randomUUID().replace(/-/g, "").slice(0, 40),
        notes: { user_id: user.id, period, tier },
      });
    } catch (cause) {
      throw new HttpError(502, cause instanceof Error ? cause.message : "Checkout unavailable.");
    }

    // The order id goes in razorpay_link_id, which holds whichever Razorpay id identifies the payment.
    const { error } = await db().from("lp_payments").insert({
      user_id: user.id,
      razorpay_link_id: order.orderId,
      period,
      tier,
      amount,
      currency,
    });
    if (error) throw error;
    return Response.json({ orderId: order.orderId, keyId: order.keyId, amount, currency, description, email: user.email ?? "" });
  } catch (cause) {
    return fail(cause);
  }
}
