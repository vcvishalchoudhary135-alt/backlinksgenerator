import { db, fail, requireAdmin, selectAll } from "../../../../lib/server/supabase-admin";
import { PLANS, toTier } from "../../../../lib/site";

const DAY = 86_400_000;

type Profile = { id: string; email: string; plan: string; tier: string | null; pro_until: string | null; created_at: string; last_seen_at?: string | null };
type Payment = { user_id: string; status: string; tier: string | null; amount: number; created_at: string };
type Run = { user_id: string; created_at: string; by_admin: boolean | null };

// People worth a personal message, grouped by reason. Nothing is sent from here: the admin
// writes to them by hand (the tab only opens a pre-filled email).
export async function GET(request: Request) {
  try {
    await requireAdmin(request);
    const admin = (process.env.ADMIN_EMAIL || "").toLowerCase();
    const now = Date.now();
    const [profiles, payments, runs] = await Promise.all([
      selectAll<Profile>((from, to) => db().from("lp_profiles").select("id, email, plan, tier, pro_until, created_at, last_seen_at").range(from, to), 50_000)
        .catch(() => selectAll<Profile>((from, to) => db().from("lp_profiles").select("id, email, plan, tier, pro_until, created_at").range(from, to), 50_000)),
      selectAll<Payment>((from, to) => db().from("lp_payments").select("user_id, status, tier, amount, created_at").range(from, to), 10_000),
      selectAll<Run>((from, to) => db().from("lp_runs").select("user_id, created_at, by_admin").range(from, to), 100_000),
    ]);
    const people = profiles.filter(p => (p.email || "").toLowerCase() !== admin);
    const byId = new Map(people.map(p => [p.id, p]));
    const userRuns = new Map<string, string[]>();
    for (const run of runs) if (!run.by_admin) userRuns.set(run.user_id, [...(userRuns.get(run.user_id) ?? []), run.created_at]);
    const paidUsers = new Set(payments.filter(p => p.status === "paid").map(p => p.user_id));
    const person = (p: Profile, extra: { detail: string; at: string | null | undefined }) => ({
      id: p.id, email: p.email, plan: p.plan === "pro" ? PLANS[toTier(p.tier)].name : "Free",
      joined: p.created_at, last_seen: p.last_seen_at ?? null, runs: userRuns.get(p.id)?.length ?? 0, ...extra,
    });

    // 1. Started checkout, never paid (last 60 days): newest attempt per person.
    const abandoned = new Map<string, Payment>();
    for (const pay of payments) {
      if (pay.status === "paid" || paidUsers.has(pay.user_id) || now - new Date(pay.created_at).getTime() > 60 * DAY) continue;
      const prev = abandoned.get(pay.user_id);
      if (!prev || prev.created_at < pay.created_at) abandoned.set(pay.user_id, pay);
    }
    const checkout = [...abandoned.values()].filter(pay => byId.has(pay.user_id))
      .map(pay => person(byId.get(pay.user_id)!, { detail: `${PLANS[toTier(pay.tier)].name} · ₹${Math.round(pay.amount / 100)}`, at: pay.created_at }))
      .sort((a, b) => String(b.at).localeCompare(String(a.at)));

    // 2. Signed up more than a day ago but never ran the generator.
    const neverRan = people.filter(p => !userRuns.has(p.id) && now - new Date(p.created_at).getTime() > DAY)
      .map(p => person(p, { detail: "Signed up, never ran the generator", at: p.created_at }))
      .sort((a, b) => String(b.at).localeCompare(String(a.at)));

    // 3. Free users who came back on 3+ different days: likely to pay.
    const engaged = people.filter(p => p.plan !== "pro" && new Set((userRuns.get(p.id) ?? []).map(t => t.slice(0, 10))).size >= 3)
      .map(p => person(p, { detail: `Ran on ${new Set((userRuns.get(p.id) ?? []).map(t => t.slice(0, 10))).size} different days`, at: (userRuns.get(p.id) ?? []).sort().at(-1) }));

    // 4. Paid plan ending within 5 days, or ended in the last 7.
    const ending = people.filter(p => p.pro_until && Math.abs(new Date(p.pro_until).getTime() - now) <= (new Date(p.pro_until).getTime() > now ? 5 : 7) * DAY)
      .map(p => person(p, { detail: new Date(p.pro_until!).getTime() > now ? `Plan ends ${p.pro_until!.slice(0, 10)}` : `Plan ended ${p.pro_until!.slice(0, 10)}`, at: p.pro_until }));

    return Response.json({ groups: { checkout, neverRan, engaged, ending } });
  } catch (cause) {
    return fail(cause);
  }
}
