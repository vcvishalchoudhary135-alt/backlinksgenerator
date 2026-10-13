import { randomUUID } from "node:crypto";
import { createPaymentLink, planPrice } from "../../../lib/server/razorpay";
import type { Period } from "../../../lib/server/razorpay";
import { db, fail, HttpError, requireUser } from "../../../lib/server/supabase-admin";

export async function POST(request: Request) {
  try {
    const user = await requireUser(request);
    const body = await request.json().catch(() => ({}));
    if (body.period !== "monthly" && body.period !== "yearly") throw new HttpError(400, "Choose a monthly or yearly plan.");
    const period = body.period as Period;
    const { amount, currency } = planPrice(period);
    const origin = process.env.APP_URL || new URL(request.url).origin;
    const referenceId = randomUUID().replace(/-/g, "");

    let link;
    try {
      link = await createPaymentLink({
        amount,
        currency,
        referenceId,
        description: `Backlink Generator Pro ${period === "monthly" ? "Monthly (30 days)" : "Yearly (365 days)"}`,
        email: user.email ?? "",
        callbackUrl: `${origin}/api/razorpay/callback`,
        notes: { user_id: user.id, period },
      });
    } catch (cause) {
      throw new HttpError(502, cause instanceof Error ? cause.message : "Checkout unavailable.");
    }

    const { error } = await db().from("lp_payments").insert({
      user_id: user.id,
      razorpay_link_id: link.id,
      period,
      amount,
      currency,
    });
    if (error) throw error;
    return Response.json({ url: link.short_url });
  } catch (cause) {
    return fail(cause);
  }
}
