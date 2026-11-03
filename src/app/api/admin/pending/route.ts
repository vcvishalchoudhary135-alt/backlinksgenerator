import { db, fail, requireAdmin, selectAll } from "../../../../lib/server/supabase-admin";
import { WEEK_MS } from "../../../../lib/server/sites";
import type { SiteRow } from "../../../../lib/server/sites";
import { toTier } from "../../../../lib/site";

type Owner = { id: string; email: string; plan: string; tier: string | null; pro_until: string | null };

// Saved sites due for their weekly run: weekly is on, the owner has an active
// paid plan, and the last run was over a week ago (or never). Oldest first.
export async function GET(request: Request) {
  try {
    await requireAdmin(request);
    const dueBefore = new Date(Date.now() - WEEK_MS).toISOString();
    let sites: SiteRow[];
    try {
      sites = await selectAll<SiteRow>((from, to) => db()
        .from("lp_sites")
        .select("id, user_id, url, host, type, links_total, runs, last_run_at, weekly, audit_score, audit_checked_at, created_at")
        .eq("weekly", true)
        .or(`last_run_at.is.null,last_run_at.lt.${dueBefore}`)
        .order("last_run_at", { ascending: true, nullsFirst: true })
        .range(from, to), 2_000);
    } catch {
      return Response.json({ pending: [], ready: false });
    }
    const ownerIds = [...new Set(sites.map(site => site.user_id))];
    const owners = new Map<string, Owner>();
    for (let i = 0; i < ownerIds.length; i += 200) {
      const { data, error } = await db().from("lp_profiles").select("id, email, plan, tier, pro_until").in("id", ownerIds.slice(i, i + 200));
      if (error) throw error;
      for (const owner of (data ?? []) as Owner[]) owners.set(owner.id, owner);
    }
    const now = Date.now();
    const pending = sites.flatMap(site => {
      const owner = owners.get(site.user_id);
      const paid = owner?.plan === "pro" && (!owner.pro_until || new Date(owner.pro_until).getTime() > now);
      if (!owner || !paid) return [];
      return [{ ...site, email: owner.email, tier: toTier(owner.tier) }];
    });
    return Response.json({ pending, ready: true });
  } catch (cause) {
    return fail(cause);
  }
}
