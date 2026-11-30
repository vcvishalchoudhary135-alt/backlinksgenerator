import { randomInt } from "node:crypto";
import { db, fail, getProfile, HttpError, requireUser } from "../../../lib/server/supabase-admin";
import { SITE_URL } from "../../../lib/site";

const CHARS = "abcdefghjkmnpqrstuvwxyz23456789";
const FRIENDS_PER_REWARD = 3;
const MAX_REWARDS = 12;

// The user's invite link and progress. Creates their code on first visit.
export async function GET(request: Request) {
  try {
    const user = await requireUser(request);
    const profile = await getProfile(user) as Awaited<ReturnType<typeof getProfile>> & { ref_code?: string | null };
    let code = profile.ref_code ?? null;
    if (!code) {
      for (let i = 0; i < 5 && !code; i++) {
        const candidate = Array.from({ length: 7 }, () => CHARS[randomInt(CHARS.length)]).join("");
        const { error } = await db().from("lp_profiles").update({ ref_code: candidate }).eq("id", user.id).is("ref_code", null);
        if (!error) code = candidate;
        else if (/ref_code/.test(error.message) && /does not exist|schema cache/i.test(error.message)) return Response.json({ ready: false });
      }
      if (!code) throw new HttpError(500, "Could not create your invite link. Please try again.");
    }
    const [refs, rewards] = await Promise.all([
      db().from("lp_referrals").select("status, created_at").eq("referrer_id", user.id),
      db().from("lp_referral_rewards").select("batch, pro_until, granted_at").eq("referrer_id", user.id).order("batch"),
    ]);
    const list = refs.data ?? [];
    const qualified = list.filter(r => r.status === "qualified").length;
    return Response.json({
      ready: true,
      code,
      link: `${SITE_URL}/?ref=${code}`,
      joined: list.filter(r => r.status !== "held").length,
      qualified,
      held: list.filter(r => r.status === "held").length,
      towardsNext: qualified % FRIENDS_PER_REWARD,
      perReward: FRIENDS_PER_REWARD,
      maxRewards: MAX_REWARDS,
      rewards: rewards.data ?? [],
    });
  } catch (cause) {
    return fail(cause);
  }
}
