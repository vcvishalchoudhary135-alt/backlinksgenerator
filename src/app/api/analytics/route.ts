import { db, fail, requireUser } from "../../../lib/server/supabase-admin";
import { weekStreak } from "../../../lib/server/sites";

type RunRow = { created_at: string; links_total: number; links_success: number; status: string | null; type: string | null; by_admin: boolean | null };

const day = (iso: string) => iso.slice(0, 10);

// The signed-in user's analytics for the last N days (7, 30 or 90): daily links
// and runs, running total, and breakdowns by site, type, status and source.
// Every query is capped, so a heavy account can't slow the dashboard down.
export async function GET(request: Request) {
  try {
    const user = await requireUser(request);
    const requested = Number(new URL(request.url).searchParams.get("days"));
    const days = [7, 30, 90].includes(requested) ? requested : 30;
    const since = new Date();
    since.setUTCHours(0, 0, 0, 0);
    since.setUTCDate(since.getUTCDate() - (days - 1));
    const sinceIso = since.toISOString();

    const [windowRuns, sites, beforeWindow, streakRuns] = await Promise.all([
      // Runs in the window, newest 5,000 at most.
      db().from("lp_runs").select("created_at, links_total, links_success, status, type, by_admin").eq("user_id", user.id).gte("created_at", sinceIso).order("created_at", { ascending: false }).limit(5000),
      db().from("lp_sites").select("id, host, links_total, runs, audit_score").eq("user_id", user.id).order("links_total", { ascending: false }).limit(200),
      // Links sent before the window, for the running total's starting point.
      db().from("lp_runs").select("links_success").eq("user_id", user.id).lt("created_at", sinceIso).order("created_at", { ascending: false }).limit(5000),
      db().from("lp_runs").select("created_at").eq("user_id", user.id).order("created_at", { ascending: false }).limit(500),
    ]);
    if (windowRuns.error) throw windowRuns.error;
    const runs = (windowRuns.data ?? []) as RunRow[];
    const siteList = sites.data ?? [];
    // SEO scores from the last 180 days, for the user's own sites only.
    const audits = siteList.length
      ? await db().from("lp_site_audits").select("site_id, score, created_at").in("site_id", siteList.map(site => site.id)).gte("created_at", new Date(Date.now() - 180 * 86_400_000).toISOString()).order("created_at").limit(2000)
      : { data: [] as { site_id: string; score: number; created_at: string }[] };

    // Daily links and runs across the window, oldest first.
    const daily = new Map<string, { date: string; links: number; runs: number }>();
    for (let d = new Date(since); d <= new Date(); d.setUTCDate(d.getUTCDate() + 1)) daily.set(day(d.toISOString()), { date: day(d.toISOString()), links: 0, runs: 0 });
    for (const run of runs) {
      const bucket = daily.get(day(run.created_at));
      if (bucket) { bucket.runs++; bucket.links += run.links_success; }
    }
    const series = [...daily.values()];
    let total = (beforeWindow.data ?? []).reduce((sum, run) => sum + (run.links_success ?? 0), 0);
    const cumulative = series.map(point => ({ date: point.date, value: (total += point.links) }));

    const count = <K extends string>(keyOf: (run: RunRow) => K, value: (run: RunRow) => number) => {
      const map = new Map<K, number>();
      for (const run of runs) map.set(keyOf(run), (map.get(keyOf(run)) ?? 0) + value(run));
      return map;
    };
    const statusLabel: Record<string, string> = { done: "Complete", running: "Running", paused: "Paused", stopped: "Stopped" };
    const byStatus = count(run => statusLabel[run.status ?? "done"] ?? "Complete", () => 1);
    const byType = count(run => (run.type === "youtube" ? "YouTube" : "Website"), run => run.links_success);
    const bySource = count(run => (run.by_admin ? "Weekly runs" : "Your runs"), run => run.links_success);

    const hostById = new Map(siteList.map(site => [site.id, site.host]));
    const scoreMap = new Map<string, { date: string; score: number }[]>();
    for (const audit of audits.data ?? []) {
      const host = hostById.get(audit.site_id)!;
      scoreMap.set(host, [...(scoreMap.get(host) ?? []), { date: audit.created_at, score: audit.score }]);
    }

    const linksWindow = runs.reduce((sum, run) => sum + run.links_success, 0);
    const finished = runs.filter(run => (run.status ?? "done") === "done").length;
    const linksLeft = runs.filter(run => run.status && run.status !== "done").reduce((sum, run) => sum + Math.max(0, run.links_total - run.links_success), 0);
    const toRows = (map: Map<string, number>) => [...map].map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value);

    return Response.json({
      days,
      kpis: {
        linksTotal: total,
        linksWindow,
        runsWindow: runs.length,
        avgPerRun: runs.length ? Math.round(linksWindow / runs.length) : 0,
        completion: runs.length ? Math.round((finished / runs.length) * 100) : 0,
        linksLeft,
        sites: siteList.length,
        streak: weekStreak((streakRuns.data ?? []).map(run => run.created_at as string)),
      },
      daily: series,
      cumulative,
      bySite: siteList.slice(0, 10).map(site => ({ label: site.host, value: site.links_total })),
      byType: toRows(byType),
      byStatus: toRows(byStatus),
      bySource: toRows(bySource),
      scores: [...scoreMap].slice(0, 6).map(([host, points]) => ({ host, points: points.slice(-12) })),
    });
  } catch (cause) {
    return fail(cause);
  }
}
