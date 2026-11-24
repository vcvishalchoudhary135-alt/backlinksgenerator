import { db, fail, HttpError, requireUser } from "../../../lib/server/supabase-admin";
import { recordRun } from "../../../lib/server/sites";

// A run still marked running with no progress saved for this long was cut off
// (tab closed, connection lost) and is shown as paused.
const STALE_MS = 3 * 60_000;

// The user's runs, newest first, with what each added and has left.
// ?unfinished=1 returns only runs that can be resumed.
export async function GET(request: Request) {
  try {
    const user = await requireUser(request);
    const unfinished = new URL(request.url).searchParams.get("unfinished") === "1";
    let query = db()
      .from("lp_runs")
      .select("id, target_url, type, links_total, links_success, status, site_id, created_at, updated_at")
      .eq("user_id", user.id)
      .order(unfinished ? "updated_at" : "created_at", { ascending: false })
      .limit(unfinished ? 5 : 200);
    if (unfinished) query = query.neq("status", "done");
    const { data, error } = await query;
    // Before the plans/sites migration there is no status: every saved run is finished.
    if (error) {
      if (unfinished) return Response.json({ runs: [] });
      const old = await db().from("lp_runs").select("id, target_url, links_total, links_success, created_at").eq("user_id", user.id).order("created_at", { ascending: false }).limit(200);
      if (old.error) throw old.error;
      return Response.json({ runs: (old.data ?? []).map(run => ({ ...run, type: "website", status: "done", updated_at: run.created_at, left: 0 })) });
    }
    const now = Date.now();
    const runs = (data ?? []).map(run => {
      const status = run.status === "running" && now - new Date(run.updated_at).getTime() > STALE_MS ? "paused" : run.status;
      return { ...run, status, left: Math.max(0, run.links_total - run.links_success) };
    }).filter(run => !unfinished || run.left > 0);
    return Response.json({ runs });
  } catch (cause) {
    return fail(cause);
  }
}

// Saves a finished run in one go. Used when a run could not be created at the
// start (before the plans/sites migration); runs created at the start save
// their progress through PATCH /api/runs/[id] instead.
export async function POST(request: Request) {
  try {
    const user = await requireUser(request);
    const body = await request.json().catch(() => ({}));
    const targetUrl = String(body.targetUrl ?? "").slice(0, 2048);
    const linksTotal = Math.max(0, Math.floor(Number(body.linksTotal) || 0));
    const linksSuccess = Math.min(linksTotal, Math.max(0, Math.floor(Number(body.linksSuccess) || 0)));
    if (!targetUrl) throw new HttpError(400, "targetUrl is required.");
    const type = body.type === "youtube" ? "youtube" : "website";
    const { run } = await recordRun({ userId: user.id, url: targetUrl, type, linksTotal, linksSuccess });
    return Response.json({ run });
  } catch (cause) {
    return fail(cause);
  }
}
