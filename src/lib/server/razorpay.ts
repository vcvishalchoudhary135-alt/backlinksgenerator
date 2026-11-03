import { createHmac, timingSafeEqual } from "node:crypto";
import { db } from "./supabase-admin";
import { mailConfigured, sendMail } from "./mail";
import { receiptEmail } from "./email-templates";
import { PLANS, TRIAL_DAYS } from "../site";
import type { Tier } from "../site";

// trial: the one-time TRIAL_DAYS pass, only for plans with a trial price.
export type Period = "monthly" | "yearly" | "trial";
export type { Tier };

export function isTier(value: unknown): value is Tier {
  return value === "mid" || value === "pro";
}

export function isPeriod(value: unknown): value is Period {
  return value === "monthly" || value === "yearly" || value === "trial";
}

export const PLAN_DAYS: Record<Period, number> = { monthly: 30, yearly: 365, trial: TRIAL_DAYS };

// Amounts are in the smallest currency unit (paise for INR).
export function planPrice(tier: Tier, period: Period) {
  const currency = (process.env.RZP_CURRENCY || "INR").toUpperCase();
  const override = process.env[`RZP_PRICE_${tier.toUpperCase()}_${period.toUpperCase()}`];
  const base = PLANS[tier][period];
  if (!override && !base) throw new Error(`${PLANS[tier].name} has no ${period} price.`);
  const amount = Number(override || base! * 100);
  return { amount, currency };
}

export function planLabel(tier: string, period: string) {
  const name = PLANS[isTier(tier) ? tier : "pro"].name;
  return period === "trial" ? `${name} ${TRIAL_DAYS}-day pass` : `${name} ${period === "yearly" ? "Yearly" : "Monthly"}`;
}

// Razorpay key IDs start with rzp_live_ or rzp_test_, which decides whether real money moves.
export function paymentMode(): "live" | "test" | "unconfigured" {
  const id = process.env.RZP_KEY_ID || "";
  if (!id || !process.env.RZP_KEY_SECRET) return "unconfigured";
  if (id.startsWith("rzp_live_")) return "live";
  if (id.startsWith("rzp_test_")) return "test";
  return "unconfigured";
}

function credentials() {
  const id = process.env.RZP_KEY_ID;
  const secret = process.env.RZP_KEY_SECRET;
  if (!id || !secret) throw new Error("Razorpay keys are not configured.");
  return { id, secret };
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
  const secret = process.env.RZP_WEBHOOK_SECRET;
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
