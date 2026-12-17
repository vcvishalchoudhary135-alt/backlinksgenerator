import { track } from "../../../../lib/server/activity";
import { db, fail, HttpError, requireUser } from "../../../../lib/server/supabase-admin";
import { usageIds } from "../../../../lib/server/tool-quota";

const NEW_ACCOUNT_MS = 7 * 86_400_000;

// A new account signed up through someone's invite link: { code }. Only accounts created in the
// last 7 days can be referred, each only once, never by themselves. If the referrer used this
// same device, the referral is kept as 'held' and never counts towards a reward.
export async function POST(request: Request) {
  try {
    const user = await requireUser(request);
    const body = await request.json().catch(() => ({}));
    const code = String(body.code ?? "").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 12);
    if (!code) throw new HttpError(400, "Missing invite code.");
    if (Date.now() - new Date(user.created_at).getTime() > NEW_ACCOUNT_MS) return Response.json({ ok: false, reason: "not-new" });

    const { data: referrer } = await db().from("lp_profiles").select("id").eq("ref_code", code).maybeSingle();
    if (!referrer) return Response.json({ ok: false, reason: "unknown-code" });
    if (referrer.id === user.id) return Response.json({ ok: false, reason: "self" });

    // Same device as the referrer (from the anonymous device ID both have used here)?
    const device = usageIds(request).device_hash;
    let held = false;
    if (device) {
      const [events, usage] = await Promise.all([
        db().from("lp_tool_events").select("id", { count: "exact", head: true }).eq("user_id", referrer.id).eq("device_hash", device),
        db().from("lp_usage").select("id", { count: "exact", head: true }).eq("user_id", referrer.id).eq("device_hash", device),
      ]);
      held = (events.count ?? 0) + (usage.count ?? 0) > 0;
    }
    const { error } = await db().from("lp_referrals").insert({ referrer_id: referrer.id, referred_id: user.id, status: held ? "held" : "joined" });
    if (error) {
      if (/duplicate key|unique/i.test(error.message)) return Response.json({ ok: false, reason: "already" });
      throw error;
    }
    await track("referral", user.id, held ? "Same device as the inviter, so it is held" : "", { request });
    return Response.json({ ok: true, held });
  } catch (cause) {
    return fail(cause);
  }
}
