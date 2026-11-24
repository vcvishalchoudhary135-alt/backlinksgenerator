import { randomUUID } from "node:crypto";
import { createOrder, isTier, PLAN_DAYS, planLabel, planPrice } from "../../../lib/server/razorpay";
import { PLANS, TIERS } from "../../../lib/site";
import { db, fail, getProfile, HttpError, requireUser } from "../../../lib/server/supabase-admin";

// Creates a Razorpay order for the checkout popup. The amount always comes from the
// server-side price list, never from the browser.
export async function POST(request: Request) {
  try {
    const user = await requireUser(request);
    const body = await request.json().catch(() => ({}));
    // A 30-day pass ("monthly", also for older clients that send nothing) or a 365-day pass ("yearly").
    const period = body.period === "yearly" ? "yearly" : "monthly";
    // Older clients send no tier; they were buying the all-links plan.
    const tier = body.tier === undefined ? "pro" : body.tier;
    if (!isTier(tier)) throw new HttpError(400, `Choose ${TIERS.map(t => PLANS[t].name).join(", ")}.`);
    // A purchase switches the plan to the tier bought, so an active plan can't step down to a smaller one.
    const profile = await getProfile(user);
    if (profile.plan === "pro" && TIERS.indexOf(tier) < TIERS.indexOf(profile.tier)) {
      throw new HttpError(400, `You're on ${PLANS[profile.tier].name}. Extend ${PLANS[profile.tier].name} instead.`);
    }
    const { amount, currency } = planPrice(tier, period);
    const description = `Backlink Generator ${planLabel(tier, period)} (${PLAN_DAYS[period]} days)`;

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
