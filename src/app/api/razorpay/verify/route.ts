import { activatePayment, verifyCheckoutSignature } from "../../../../lib/server/razorpay";
import { db, fail, HttpError, requireUser } from "../../../../lib/server/supabase-admin";

// Called by the browser after the checkout popup reports a successful payment.
export async function POST(request: Request) {
  try {
    const user = await requireUser(request);
    const body = await request.json().catch(() => ({}));
    const orderId = String(body.razorpay_order_id ?? "");
    const paymentId = String(body.razorpay_payment_id ?? "");
    const signature = String(body.razorpay_signature ?? "");
    if (!orderId || !paymentId || !signature) throw new HttpError(400, "Missing payment details.");
    if (!verifyCheckoutSignature({ orderId, paymentId, signature })) throw new HttpError(400, "Payment could not be verified.");

    // The order must belong to the signed-in user.
    const { data: payment, error } = await db().from("lp_payments").select("user_id").eq("razorpay_link_id", orderId).maybeSingle();
    if (error) throw error;
    if (!payment || payment.user_id !== user.id) throw new HttpError(403, "This payment does not belong to your account.");

    await activatePayment(orderId, paymentId);
    return Response.json({ ok: true });
  } catch (cause) {
    return fail(cause);
  }
}
