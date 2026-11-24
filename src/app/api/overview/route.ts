import { db, fail, requireUser } from "../../../lib/server/supabase-admin";
import { PLANS, toTier } from "../../../lib/site";

type Run = { id: string; target_url: string; type: string | null; links_total: number; links_success: number; status: string | null; site_id: string | null; by_admin: boolean | null; created_at: string; updated_at: string | null };
type Site = { id: string; url: string; host: string; type: string; name?: string | null; links_total: number; runs: number; last_run_at: string | null; audit_score: number | null; created_at: string };
type Audit = { site_id: string; score: number; created_at: string };
type Payment = { tier: string | null; period: string; amount: number; currency: string; paid_at: string | null; created_at: string };

const DAY = 86_400_000;
const STALE_MS = 3 * 60_000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const dayKey = (time: number) => new Date(time).toISOString().slice(0, 10);
const hostOf = (url: string) => { try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return url; } };

// Everything the dashboard Overview shows, from the user's own runs, sites, audits and payments.
// ?days=7|30|90 sets the chart window; ?site=<id> narrows runs, chart, activity and reports to one site.
export async function GET(request: Request) {
  try {
    const user = await requireUser(request);
    const search = new URL(request.url).searchParams;
    const days = [7, 30, 90].includes(Number(search.get("days"))) ? Number(search.get("days")) : 30;
    const siteFilter = UUID.test(search.get("site") ?? "") ? search.get("site")! : null;

    const [runsResult, sitesResult, paymentsResult] = await Promise.all([
      db().from("lp_runs").select("id, target_url, type, links_total, links_success, status, site_id, by_admin, created_at, updated_at").eq("user_id", user.id).order("created_at", { ascending: false }).limit(2000),
      db().from("lp_sites").select("*").eq("user_id", user.id).order("last_run_at", { ascending: false, nullsFirst: false }).limit(200),
      db().from("lp_payments").select("tier, period, amount, currency, paid_at, created_at").eq("user_id", user.id).eq("status", "paid").order("paid_at", { ascending: false }).limit(20),
    ]);
    if (runsResult.error) throw runsResult.error;
    const now = Date.now();
    const allRuns = ((runsResult.data ?? []) as Run[]).map(run => ({
      ...run,
      // Same rule as the run history: "running" with no progress for a while was cut off.
      status: run.status === "running" && now - new Date(run.updated_at ?? run.created_at).getTime() > STALE_MS ? "paused" : run.status ?? "done",
    }));
    const sites = (sitesResult.error ? [] : sitesResult.data ?? []) as Site[];
    const payments = (paymentsResult.error ? [] : paymentsResult.data ?? []) as Payment[];
    const audits = sites.length
      ? ((await db().from("lp_site_audits").select("site_id, score, created_at").in("site_id", sites.map(site => site.id)).order("created_at", { ascending: false }).limit(500)).data ?? []) as Audit[]
      : [];

    const site = siteFilter ? sites.find(s => s.id === siteFilter) ?? null : null;
    const runs = site ? allRuns.filter(run => run.site_id === site.id) : allRuns;
    const sum = (list: typeof runs) => list.reduce((total, run) => total + run.links_success, 0);
    const within = (from: number, to: number) => runs.filter(run => { const t = new Date(run.created_at).getTime(); return t >= from && t < to; });

    // Links per day for the last 7 days (the stat card trend line).
    const spark = Array.from({ length: 7 }, (_, i) => {
      const start = new Date(now - (6 - i) * DAY); start.setUTCHours(0, 0, 0, 0);
      return sum(within(start.getTime(), start.getTime() + DAY));
    });

    // Running total of links across the chart window, one point per day.
    const since = new Date(now - (days - 1) * DAY); since.setUTCHours(0, 0, 0, 0);
    let running = sum(runs.filter(run => new Date(run.created_at).getTime() < since.getTime()));
    const perDay = new Map<string, number>();
    for (const run of runs) {
      const t = new Date(run.created_at).getTime();
      if (t >= since.getTime()) perDay.set(dayKey(t), (perDay.get(dayKey(t)) ?? 0) + run.links_success);
    }
    const series: { date: string; value: number }[] = [];
    for (let t = since.getTime(); t <= now; t += DAY) series.push({ date: dayKey(t), value: (running += perDay.get(dayKey(t)) ?? 0) });

    // Activity: runs, websites added by hand, audit scores and payments, newest first.
    const siteName = new Map(sites.map(s => [s.id, s.name || s.host]));
    type Event = { at: string; kind: "run" | "weekly" | "paused" | "site" | "audit" | "payment"; title: string; detail: string; href?: string };
    const events: Event[] = [];
    for (const run of runs.slice(0, 40)) {
      const where = (run.site_id && siteName.get(run.site_id)) || hostOf(run.target_url);
      if (run.status === "done") events.push({ at: run.updated_at ?? run.created_at, kind: run.by_admin ? "weekly" : "run", title: `${run.by_admin ? "Weekly run" : "Run"} finished · ${where}`, detail: `${run.links_success.toLocaleString("en-IN")} links sent`, href: `/history/${run.id}` });
      else events.push({ at: run.updated_at ?? run.created_at, kind: "paused", title: `Run ${run.status === "running" ? "in progress" : "paused"} · ${where}`, detail: `${run.links_success.toLocaleString("en-IN")} of ${run.links_total.toLocaleString("en-IN")} links sent`, href: `/history/${run.id}` });
    }
    if (!site) {
      // A site saved by a run appears with that run; only sites added by hand get their own entry.
      const runStarts = allRuns.map(run => ({ site: run.site_id, t: new Date(run.created_at).getTime() }));
      for (const s of sites) {
        const t = new Date(s.created_at).getTime();
        if (!runStarts.some(run => run.site === s.id && Math.abs(run.t - t) < 2 * 60_000)) events.push({ at: s.created_at, kind: "site", title: `Website added · ${s.name || s.host}`, detail: s.url, href: `/sites/${s.id}` });
      }
      for (const payment of payments) {
        const plan = PLANS[toTier(payment.tier)].name;
        events.push({ at: payment.paid_at ?? payment.created_at, kind: "payment", title: `Payment · ${plan} ${payment.period === "yearly" ? "Yearly" : payment.period === "trial" ? "7-day pass" : "30-day pass"}`, detail: `${payment.currency === "INR" ? "₹" : `${payment.currency} `}${(payment.amount / 100).toLocaleString("en-IN")}` });
      }
    }
    for (const audit of audits.filter(a => !site || a.site_id === site.id).slice(0, 10)) {
      events.push({ at: audit.created_at, kind: "audit", title: `SEO score ${audit.score}/100 · ${siteName.get(audit.site_id) ?? "website"}`, detail: "Website audit", href: `/sites/${audit.site_id}` });
    }
    events.sort((a, b) => b.at.localeCompare(a.at));

    // Website cards: links added by each of the site's last 8 runs, as a running total.
    const siteCards = sites.slice(0, 6).map(s => {
      const siteRuns = allRuns.filter(run => run.site_id === s.id).slice(0, 8).reverse();
      let total = s.links_total - siteRuns.reduce((t, run) => t + run.links_success, 0);
      return { id: s.id, host: s.host, name: s.name ?? null, url: s.url, type: s.type, links_total: s.links_total, runs: s.runs, last_run_at: s.last_run_at, audit_score: s.audit_score, spark: siteRuns.map(run => (total += run.links_success)) };
    });

    const weekAgo = now - 7 * DAY;
    return Response.json({
      days,
      site: site ? { id: site.id, host: site.host, name: site.name ?? null } : null,
      stats: {
        linksTotal: sum(runs),
        linksThisWeek: sum(within(weekAgo, now + 1)),
        linksLastWeek: sum(within(weekAgo - 7 * DAY, weekAgo)),
        runs: runs.length,
        unfinished: runs.filter(run => run.status !== "done").length,
        sites: sites.length,
        audited: sites.filter(s => s.audit_score !== null).length,
      },
      spark,
      series,
      activity: events.slice(0, 10),
      sites: siteCards,
      siteOptions: sites.map(s => ({ id: s.id, label: s.name || s.host })),
      reports: runs.filter(run => run.links_success > 0).slice(0, 5).map(run => ({ id: run.id, host: (run.site_id && siteName.get(run.site_id)) || hostOf(run.target_url), created_at: run.created_at, links: run.links_success, type: run.type ?? "website" })),
      hasAuditableSite: sites.some(s => s.type === "website"),
      unauditedSite: (() => { const s = sites.find(item => item.type === "website" && item.audit_score === null); return s ? { id: s.id, host: s.host, url: s.url, name: s.name ?? null } : null; })(),
    });
  } catch (cause) {
    return fail(cause);
  }
}
