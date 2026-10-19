import { db, fail, requireUser } from "../../../lib/server/supabase-admin";

// The signed-in user's completed Pro purchases, newest first.
export async function GET(request: Request) {
  try {
    const user = await requireUser(request);
    const { data, error } = await db()
      .from("lp_payments")
      .select("id, period, amount, currency, razorpay_payment_id, paid_at, created_at")
      .eq("user_id", user.id)
      .eq("status", "paid")
      .order("paid_at", { ascending: false })
      .limit(100);
    if (error) throw error;
    return Response.json({ payments: data });
  } catch (cause) {
    return fail(cause);
  }
}
