import type { EventKind } from "../activity";
import { describeDevice } from "./device";
import { db } from "./supabase-admin";

// Adds one line to the admin's activity log (lp_events). Never throws: logging must not break what
// the person was doing. Sign-ups, sign-ins, onboarding and finished runs are logged by database
// triggers instead (migration 20261217000000). Pass the request only when it comes from that person.
export async function track(kind: EventKind, userId: string | null, detail = "", extra: { amount?: number; currency?: string; request?: Request } = {}) {
  try {
    const { error } = await db().rpc("lp_log_event", {
      p_user: userId,
      p_kind: kind,
      p_detail: detail,
      p_amount: extra.amount ?? null,
      p_currency: extra.currency ?? null,
      p_device: extra.request ? describeDevice(extra.request.headers.get("user-agent")) : null,
    });
    if (error) console.warn("Activity not logged:", error.message);
  } catch (cause) {
    console.warn("Activity not logged:", (cause as Error).message);
  }
}
