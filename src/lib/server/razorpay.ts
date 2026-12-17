import { track } from "./activity";
import { createHmac, timingSafeEqual } from "node:crypto";
import { db } from "./supabase-admin";
import { mailConfigured, sendMail } from "./mail";
import { receiptEmail } from "./email-templates";
import { isTier, PLAN_DAYS as MONTH_DAYS, PLANS, periodPrice, toTier } from "../site";
import type { BillingPeriod, Tier } from "../site";

// How a payment row stores its length: "monthly" is a 30-day pass, "yearly" 365 days and
// "trial" 7 days. Starter's short pass is 7 days, so it is stored as "trial"; "monthly" Starter rows are
// older 30-day purchases and keep their length.
export type Period = "monthly" | "yearly" | "trial";
export type { Tier };
export { isTier };

export const PLAN_DAYS: Record<Period, number> = { monthly: MONTH_DAYS, yearly: 365, trial: 7 };

export const storedPeriod = (tier: Tier, period: BillingPeriod): Period =>
  period === "monthly" && PLANS[tier].days === PLAN_DAYS.trial ? "trial" : period;

// Amounts are in the smallest currency unit (paise for INR).
export function planPrice(tier: Tier, period: BillingPeriod = "monthly") {
  const currency = (process.env.RZP_CURRENCY || "INR").toUpperCase();
  const override = process.env[`RZP_PRICE_${tier.toUpperCase()}_${period.toUpperCase()}`];
  const amount = Number(override || periodPrice(tier, period) * 100);
  return { amount, currency };
}

export function planLabel(tier: string, period: string) {
  const name = PLANS[toTier(tier)].name;
  return period === "trial" ? `${name} 7-day pass` : period === "yearly" ? `${name} Yearly` : `${name} ${MONTH_DAYS}-day pass`;
}

type PaymentMode = "live" | "test";
const keyMode = (id = ""): PaymentMode | null => (id.startsWith("rzp_live_") ? "live" : id.startsWith("rzp_test_") ? "test" : null);

// Which keys to use. PAYMENT_MODE_OVERRIDE ("test" or "live") decides. Without it, a plain
// RZP_KEY_ID decides by its own prefix, and otherwise production is live and the rest is test.
function selectedMode(): PaymentMode {
  const override = (process.env.PAYMENT_MODE_OVERRIDE || "").trim().toLowerCase();
  if (override === "live" || override === "test") return override;
  if (override) throw new Error("PAYMENT_MODE_OVERRIDE must be test or live.");
  return keyMode(process.env.RZP_KEY_ID) ?? (process.env.NODE_ENV === "production" ? "live" : "test");
}

// RZP_KEY_ID_LIVE / _TEST and the matching secret, or the plain names when they belong to the same
// mode. Id and secret always come as a pair, and a key of the other mode is never used.
function keyPair() {
  const mode = selectedMode();
  const suffix = mode.toUpperCase();
  const pairs = [
    { id: process.env[`RZP_KEY_ID_${suffix}`], secret: process.env[`RZP_KEY_SECRET_${suffix}`] },
    { id: process.env.RZP_KEY_ID, secret: process.env.RZP_KEY_SECRET },
  ];
  for (const { id, secret } of pairs) if (id && secret && keyMode(id) === mode) return { id, secret, mode };
  return null;
}

// Shown in the admin header: whether real money moves.
export function paymentMode(): PaymentMode | "unconfigured" {
  try { return keyPair()?.mode ?? "unconfigured"; } catch { return "unconfigured"; }
}

function credentials() {
  const pair = keyPair();
  if (!pair) throw new Error("Razorpay keys are not configured.");
  return { id: pair.id, secret: pair.secret };
}

export async function createPaymentLink(input: {
  amount: number;
  currency: string;
  referenceId: string;
  description: string;
  email: string;
  callbackUrl: string;
  notes: Record<string, string>;
}) {
  const { id, secret } = credentials();
  const response = await fetch("https://api.razorpay.com/v1/payment_links", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Basic ${Buffer.from(`${id}:${secret}`).toString("base64")}`,
    },
    body: JSON.stringify({
      amount: input.amount,
      currency: input.currency,
      reference_id: input.referenceId,
      description: input.description,
      customer: { email: input.email },
      notify: { email: false, sms: false },
      callback_url: input.callbackUrl,
      callback_method: "get",
      notes: input.notes,
      // Unpaid links expire after a day.
      expire_by: Math.floor(Date.now() / 1000) + 24 * 60 * 60,
    }),
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body?.error?.description || "Razorpay could not create the payment.");
  return body as { id: string; short_url: string };
}

// Creates a Razorpay order for the in-page checkout popup (Standard Checkout).
export async function createOrder(input: { amount: number; currency: string; receipt: string; notes: Record<string, string> }) {
  const { id, secret } = credentials();
  const response = await fetch("https://api.razorpay.com/v1/orders", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Basic ${Buffer.from(`${id}:${secret}`).toString("base64")}`,
    },
    body: JSON.stringify({ amount: input.amount, currency: input.currency, receipt: input.receipt, notes: input.notes }),
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body?.error?.description || "Razorpay could not create the order.");
  return { orderId: body.id as string, keyId: id };
}

// The checkout popup returns order_id|payment_id signed with the key secret.
export function verifyCheckoutSignature(params: { orderId: string; paymentId: string; signature: string }) {
  const expected = createHmac("sha256", credentials().secret).update(`${params.orderId}|${params.paymentId}`).digest("hex");
  return safeEqual(expected, params.signature);
}

function safeEqual(expected: string, received: string) {
  const a = Buffer.from(expected);
  const b = Buffer.from(received);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function verifyCallbackSignature(params: { linkId: string; referenceId: string; status: string; paymentId: string; signature: string }) {
  const payload = `${params.linkId}|${params.referenceId}|${params.status}|${params.paymentId}`;
  const expected = createHmac("sha256", credentials().secret).update(payload).digest("hex");
  return safeEqual(expected, params.signature);
}

export function verifyWebhookSignature(rawBody: string, signature: string) {
  const secret = process.env[`RZP_WEBHOOK_SECRET_${selectedMode().toUpperCase()}`] || process.env.RZP_WEBHOOK_SECRET;
  if (!secret) return false;
  const expected = createHmac("sha256", secret).update(rawBody).digest("hex");
  return safeEqual(expected, signature);
}

// Marks a payment (payment link id or checkout order id, both stored in razorpay_link_id)
// paid and extends the paid plan, switching to the tier just bought. Safe to call
// more than once (verify call and webhook can both fire): only the first call changes anything.
export async function activatePayment(linkId: string, paymentId: string) {
  const { data: payment, error } = await db()
    .from("lp_payments")
    .update({ status: "paid", razorpay_payment_id: paymentId, paid_at: new Date().toISOString() })
    .eq("razorpay_link_id", linkId)
    .eq("status", "created")
    .select("user_id, period, tier, amount, currency")
    .maybeSingle();
  if (error) throw error;
  if (!payment) return false;
  await track("payment_ok", payment.user_id, `${planLabel(payment.tier, payment.period)} · ${paymentId}${paymentMode() === "test" ? " · test payment" : ""}`, { amount: payment.amount, currency: payment.currency });

  const { data: profile, error: profileError } = await db()
    .from("lp_profiles").select("email, plan, pro_until").eq("id", payment.user_id).single();
  if (profileError) throw profileError;
  const now = Date.now();
  const currentEnd = profile.plan === "pro" && profile.pro_until ? new Date(profile.pro_until).getTime() : 0;
  const proUntil = new Date(Math.max(now, currentEnd) + PLAN_DAYS[payment.period as Period] * 86_400_000);
  const { error: updateError } = await db()
    .from("lp_profiles").update({ plan: "pro", tier: payment.tier ?? "pro", pro_until: proUntil.toISOString() }).eq("id", payment.user_id);
  if (updateError) throw updateError;

  if (mailConfigured() && profile.email) {
    const amount = (payment.amount / 100).toFixed(2);
    sendMail({
      to: profile.email,
      subject: `Your Backlink Generator ${planLabel(payment.tier, payment.period)} receipt`,
      ...receiptEmail({ plan: planLabel(payment.tier, payment.period), amount, currency: payment.currency, paymentId, proUntil: proUntil.toDateString() }),
    }).catch(cause => console.error("Receipt email failed", cause));
  }
  return true;
}
