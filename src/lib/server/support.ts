import { randomInt } from "node:crypto";
import { hit } from "./rate-limit";
import { db, HttpError } from "./supabase-admin";
import { deviceId, ipHash } from "./tool-quota";

// Support tickets (tables lp_tickets / lp_ticket_messages, migration 20261125000000).
export const TICKET_KINDS = ["question", "bug", "idea"] as const;
export const TICKET_STATUSES = ["open", "answered", "closed"] as const;
export const PRIORITIES = ["low", "normal", "high", "urgent"] as const;
export type TicketKind = (typeof TICKET_KINDS)[number];

const REF_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const newRef = () => `BG-${Array.from({ length: 6 }, () => REF_CHARS[randomInt(REF_CHARS.length)]).join("")}`;
export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Trimmed text, cut to `max`; control characters (except new lines) removed.
export function cleanText(value: unknown, max: number) {
  return String(value ?? "").replace(/[\u0000-\u0009\u000B-\u001F\u007F]/g, "").trim().slice(0, max);
}

// Payment problems jump the queue.
const priorityFor = (kind: TicketKind, text: string) =>
  /\b(payment|paid|charged|refund|razorpay|upi|invoice|money)\b/i.test(text) ? "high" : kind === "bug" ? "normal" : "normal";

// A daily allowance per key, kept in lp_tool_usage through lp_consume_free (all keys must have
// room; one call counts against all of them). Falls back to an in-memory counter if the table
// is missing. Throws 429 with `message` when any key is used up.
export async function consumeDaily(keys: { key: string; limit: number }[], message: string) {
  const day = new Date().toISOString().slice(0, 10);
  try {
    const { data, error } = await db().rpc("lp_consume_free", { p_keys: keys.map(k => k.key), p_days: keys.map(() => day), p_limits: keys.map(k => k.limit) });
    if (error) throw error;
    if (data === null) throw new HttpError(429, message);
    return Math.max(0, keys[0].limit - Number(data));
  } catch (cause) {
    if (cause instanceof HttpError) throw cause;
    const results = keys.map(k => hit(`daily:${k.key}:${day}`, k.limit, 24 * 60 * 60 * 1000));
    if (!results.every(r => r.allowed)) throw new HttpError(429, message);
    return results[0].remaining;
  }
}

// Keys for a visitor: the account if signed in, otherwise the hashed device and IP.
export function visitorKeys(prefix: string, request: Request, userId: string | null, userLimit: number, guestLimit: number) {
  if (userId) return [{ key: `${prefix}:user:${userId}`, limit: userLimit }];
  const device = deviceId(request);
  return [{ key: `${prefix}:ip:${ipHash(request)}`, limit: guestLimit * 2 }, ...(device ? [{ key: `${prefix}:device:${device}`, limit: guestLimit }] : [])].reverse();
}

export async function createTicket(input: {
  userId: string | null; guestName?: string; guestEmail?: string; kind: TicketKind; subject: string; message: string;
  source: "dashboard" | "widget" | "assistant"; pageUrl?: string; userAgent?: string;
}) {
  const author = input.userId ? "user" : "guest";
  for (let attempt = 0; attempt < 4; attempt++) {
    const ref = newRef();
    const { data, error } = await db().from("lp_tickets").insert({
      ref, user_id: input.userId, guest_name: input.guestName || null, guest_email: input.guestEmail || null,
      kind: input.kind, subject: input.subject, priority: priorityFor(input.kind, `${input.subject} ${input.message}`),
      source: input.source, page_url: input.pageUrl || null, user_agent: input.userAgent || null,
    }).select("id, ref").single();
    if (error) {
      if (/duplicate key|unique/i.test(error.message) && /ref/.test(error.message)) continue;
      if (/lp_tickets/.test(error.message) && /does not exist|schema cache/i.test(error.message)) throw new HttpError(503, "Support isn't available yet. Please use the contact page for now.");
      throw error;
    }
    const { error: messageError } = await db().from("lp_ticket_messages").insert({ ticket_id: data.id, author, body: input.message });
    if (messageError) throw messageError;
    return data as { id: string; ref: string };
  }
  throw new HttpError(500, "Could not create the ticket. Please try again.");
}
