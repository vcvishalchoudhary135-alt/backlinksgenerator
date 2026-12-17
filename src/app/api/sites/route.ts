import { track } from "../../../lib/server/activity";
import { db, fail, HttpError, requireUser } from "../../../lib/server/supabase-admin";
import { MILESTONES, saveSite, siteDetails, weekStreak } from "../../../lib/server/sites";
import { youtubeId } from "../../../lib/server/templates";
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
      // "*" so name and category come through once migration 20261124000000 has run.
      .select("*")
      .eq("user_id", user.id)
      .order("last_run_at", { ascending: false, nullsFirst: false })
      .limit(200);
    // Before the plans/sites migration there is nothing saved yet.
    if (error) return Response.json({ sites: [], ready: false, streak: 0, linksTotal: 0, milestones: [] });

    const list = ((sites ?? []) as (SiteRow & { site_key?: string })[]).map(({ user_id: _owner, site_key: _key, ...site }) => ({ name: null, category: null, ...site }));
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

// Adds a website by hand: { url, type?: "website" | "youtube", name?, category? }.
// Adding the same domain (or video) again returns the existing site.
export async function POST(request: Request) {
  try {
    const user = await requireUser(request);
    const body = await request.json().catch(() => ({}));
    const type = body.type === "youtube" ? "youtube" : "website";
    let raw = String(body.url ?? "").trim();
    if (raw && !/^https?:\/\//i.test(raw)) raw = `https://${raw}`;
    let url: URL;
    try {
      url = new URL(raw);
      if (!["http:", "https:"].includes(url.protocol) || !url.hostname.includes(".")) throw new Error();
    } catch { throw new HttpError(400, "Enter a website address, like example.com."); }
    if (type === "youtube" && !youtubeId(url.href)) throw new HttpError(400, "Use a YouTube watch or youtu.be link.");
    const id = await saveSite(user.id, url.href, type);
    if (!id) throw new HttpError(503, "Saved websites aren't available yet. Please try again later.");
    const details = siteDetails(body);
    if (Object.keys(details).length) {
      const { error } = await db().from("lp_sites").update(details).eq("id", id).eq("user_id", user.id);
      if (error) console.warn("Site name/category not saved:", error.message);
    }
    await track("site", user.id, `Added ${url.hostname.replace(/^www\./, "")}`, { request });
    return Response.json({ id });
  } catch (cause) {
    return fail(cause);
  }
}
