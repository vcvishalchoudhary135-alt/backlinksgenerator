import { db, fail, requireUser } from "../../../lib/server/supabase-admin";

// The signed-in user's completed purchases, newest first.
export async function GET(request: Request) {
  try {
    const user = await requireUser(request);
    const load = (columns: string) => db()
      .from("lp_payments")
      .select(columns)
      .eq("user_id", user.id)
      .eq("status", "paid")
      .order("paid_at", { ascending: false })
      .limit(100);
    // tier arrives with migration 20261031000000; fall back until then.
    let { data, error } = await load("id, period, tier, amount, currency, razorpay_payment_id, paid_at, created_at");
    if (error) ({ data, error } = await load("id, period, amount, currency, razorpay_payment_id, paid_at, created_at"));
    if (error) throw error;
    return Response.json({ payments: data });
  } catch (cause) {
    return fail(cause);
  }
}
