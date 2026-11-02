import { db, fail, requireUser } from "../../../lib/server/supabase-admin";
import { MILESTONES, weekStreak } from "../../../lib/server/sites";
import type { SiteRow } from "../../../lib/server/sites";

type RunRow = { site_id: string | null; links_success: number; by_admin: boolean | null; created_at: string };
type AuditRow = { site_id: string; score: number; created_at: string };

// The signed-in user's saved sites, each with its growth and audit history,
// plus the streak and milestones across all of them.
export async function GET(request: Request) {
  try {
    const user = await requireUser(request);
    const { data: sites, error } = await db()
      .from("lp_sites")
      .select("id, url, host, type, links_total, runs, last_run_at, weekly, audit_score, audit_checked_at, created_at")
      .eq("user_id", user.id)
      .order("last_run_at", { ascending: false, nullsFirst: false })
      .limit(200);
    // Before the plans/sites migration there is nothing saved yet.
    if (error) return Response.json({ sites: [], ready: false, streak: 0, linksTotal: 0, milestones: [] });

    const list = (sites ?? []) as Omit<SiteRow, "user_id">[];
    const ids = list.map(site => site.id);
    const [runs, audits] = await Promise.all([
      ids.length ? db().from("lp_runs").select("site_id, links_success, by_admin, created_at").in("site_id", ids).order("created_at").limit(5000) : { data: [] },
      ids.length ? db().from("lp_site_audits").select("site_id, score, created_at").in("site_id", ids).order("created_at").limit(2000) : { data: [] },
    ]);
    const runRows = (runs.data ?? []) as RunRow[];
    const auditRows = (audits.data ?? []) as AuditRow[];

    const result = list.map(site => {
      let total = 0;
      const growth = runRows.filter(run => run.site_id === site.id).map(run => {
        total += run.links_success;
        return { date: run.created_at, added: run.links_success, total, weekly: run.by_admin === true };
      });
      const scores = auditRows.filter(audit => audit.site_id === site.id).map(audit => ({ date: audit.created_at, score: audit.score }));
      return { ...site, growth, scores };
    });

    const { data: allRuns } = await db().from("lp_runs").select("created_at").eq("user_id", user.id).order("created_at", { ascending: false }).limit(1000);
    const linksTotal = list.reduce((sum, site) => sum + site.links_total, 0);
    return Response.json({
      sites: result,
      ready: true,
      streak: weekStreak((allRuns ?? []).map(run => run.created_at as string)),
      linksTotal,
      milestones: MILESTONES.map(value => ({ value, reached: linksTotal >= value })),
    });
  } catch (cause) {
    return fail(cause);
  }
}
