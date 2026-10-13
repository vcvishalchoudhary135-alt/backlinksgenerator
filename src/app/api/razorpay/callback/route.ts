import { activatePayment, verifyCallbackSignature } from "../../../../lib/server/razorpay";

// Razorpay redirects the buyer here after paying the payment link.
export async function GET(request: Request) {
  const url = new URL(request.url);
  const origin = process.env.APP_URL || url.origin;
  const params = {
    paymentId: url.searchParams.get("razorpay_payment_id") ?? "",
    linkId: url.searchParams.get("razorpay_payment_link_id") ?? "",
    referenceId: url.searchParams.get("razorpay_payment_link_reference_id") ?? "",
    status: url.searchParams.get("razorpay_payment_link_status") ?? "",
    signature: url.searchParams.get("razorpay_signature") ?? "",
  };
  let outcome = "failed";
  try {
    if (params.status === "paid" && verifyCallbackSignature(params)) {
      await activatePayment(params.linkId, params.paymentId);
      outcome = "success";
    }
  } catch (cause) {
    console.error("Razorpay callback failed", cause);
  }
  return Response.redirect(`${origin}/account?payment=${outcome}`, 303);
}
