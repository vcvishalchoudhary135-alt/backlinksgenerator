import {
  db,
  fail,
  getProfile,
  HttpError,
  linksPerRun,
  optionalUser,
} from "../../../lib/server/supabase-admin";
import { buildLinks, newSeed } from "../../../lib/server/links";
import { saveRunLinks } from "../../../lib/server/run-links";
import { saveSite } from "../../../lib/server/sites";
import { logToolUse } from "../../../lib/server/tool-log";
import { consumeTool, toolUsage, usageIds } from "../../../lib/server/tool-quota";
import { youtubeId } from "../../../lib/server/templates";

// Runs left for this visitor: one free run of FREE_LINKS links per day, per account and device (guests sign in first).
export async function GET(request: Request) {
  try {
    return Response.json(await toolUsage(request, "generator"));
  } catch (cause) {
    return fail(cause);
  }
}

type RunRow = { id: string; user_id: string; target_url: string; type: "website" | "youtube"; keyword: string | null; seed: number | null; links_total: number; links_success: number; created_at: string };

// Continues an unfinished run: rebuilds its exact list from the stored seed and
// start time, and returns only the links it has not sent yet. Uses no free run.
async function resume(request: Request, runId: string) {
  const user = await optionalUser(request);
  if (!user) throw new HttpError(401, "Please sign in first.");
  const { data, error } = await db().from("lp_runs").select("id, user_id, target_url, type, keyword, seed, links_total, links_success, created_at").eq("id", runId).maybeSingle();
  if (error) throw error;
  const run = data as RunRow | null;
  if (!run || run.user_id !== user.id) throw new HttpError(404, "That run was not found.");
  if (run.links_success >= run.links_total) throw new HttpError(400, "That run is already complete.");
  const profile = await getProfile(user);
  const pro = profile.plan === "pro";
  if (run.links_total > linksPerRun(profile) || (run.type === "youtube" && !pro)) throw new HttpError(402, "This run needs a paid plan. Renew your plan to resume it.");

  const target = new URL(run.target_url);
  const videoId = run.type === "youtube" ? youtubeId(target.href) : "";
  const { links, ranks } = await buildLinks({ type: run.type, target, keyword: run.keyword ?? "", videoId, paid: pro, limit: run.links_total, shuffle: run.seed !== null, seed: run.seed ?? 0, cutoff: run.created_at });
  const offset = Math.min(run.links_success, links.length);
  await db().rpc("lp_run_progress", { p_run: run.id, p_user: user.id, p_done: run.links_success, p_status: "running" });
  return Response.json({ links: links.slice(offset), ranks: ranks.slice(offset), offset, total: links.length, runId: run.id, targetUrl: run.target_url, type: run.type, available: links.length });
}

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    if (typeof body.resumeRunId === "string" && body.resumeRunId) return await resume(request, body.resumeRunId);
    const type = body.type === "youtube" ? "youtube" : "website";
    const keyword = typeof body.keyword === "string" ? body.keyword.slice(0, 100) : "";
    let target: URL;
    try {
      target = new URL(String(body.targetUrl ?? ""));
      if (!["http:", "https:"].includes(target.protocol)) throw new Error();
    } catch {
      throw new HttpError(400, "Enter a complete URL beginning with http:// or https://.");
    }

    const user = await optionalUser(request);
    const profile = user ? await getProfile(user) : null;
    const pro = profile?.plan === "pro";

    const videoId = type === "youtube" ? youtubeId(target.href) : "";
    if (type === "youtube" && !pro) throw new HttpError(403, "YouTube mode is available on every paid plan.");
    if (type === "youtube" && !videoId) throw new HttpError(400, "Use a valid YouTube watch or youtu.be link.");

    // Free-use limits per account, device and IP (Pro is unlimited): 401 = sign in first, 402 = upgrade.
    const usage = await consumeTool(request, "generator", user);
    // Keep the profile's runs_today in step, for the dashboard and admin.
    if (user && !pro) await db().rpc("lp_consume_run", { p_user: user.id, p_limit: 1_000_000 });

    // Paid plans may ask for a smaller run; never more than the plan allows.
    const requested = Math.floor(Number(body.limit) || 0);
    const limit = requested > 0 ? Math.min(requested, linksPerRun(profile)) : linksPerRun(profile);
    const shuffle = body.shuffle !== false;
    const seed = newSeed();
    const { links, ranks, sources } = await buildLinks({ type, target, keyword, videoId, paid: pro, limit, shuffle, seed });

    // One small row per run, so it can be resumed. Before the plans/sites
    // migration this insert fails, and the browser saves the run when it ends instead.
    let runId: string | null = null;
    if (user && links.length) {
      const siteId = await saveSite(user.id, target.href, type);
      const { data: run, error: runError } = await db().from("lp_runs")
        .insert({ user_id: user.id, target_url: target.href, type, keyword: keyword || null, seed: shuffle ? seed : null, links_total: links.length, links_success: 0, status: "running", site_id: siteId })
        .select("id").single();
      if (runError) console.warn("Run not created:", runError.message);
      else {
        runId = run.id as string;
        if (siteId) await db().rpc("lp_record_site_run", { p_site: siteId, p_links: 0 });
        // Keep the exact list for the run detail page (never fails the run).
        await saveRunLinks(runId, user.id, { links, ranks, sources });
        // A referred friend's run counts towards their referrer's reward (never fails the run).
        const { error: referralError } = await db().rpc("lp_referral_qualify", { p_user: user.id });
        if (referralError && !/does not exist|schema cache/i.test(referralError.message)) console.warn("Referral not updated:", referralError.message);
      }
    }

    // Usage log for the admin dashboard; a missing table or column must not break generation.
    const row = {
      user_id: user?.id ?? null,
      plan: user ? (pro ? "pro" : "free") : "guest",
      type,
      links: links.length,
      target_host: target.hostname.replace(/^www\./, ""),
    };
    let { error: usageError } = await db().from("lp_usage").insert({ ...row, ...usageIds(request) });
    if (usageError) ({ error: usageError } = await db().from("lp_usage").insert(row));
    if (usageError) console.warn("Usage not logged:", usageError.message);

    await logToolUse(request, "generator", target.href, user);
    const { count } = await db().from("lp_templates").select("id", { count: "exact", head: true }).eq("active", true).eq("type", "website");
    return Response.json({ links, ranks, available: count ?? links.length, usage, runId, offset: 0, total: links.length });
  } catch (cause) {
    return fail(cause);
  }
}
