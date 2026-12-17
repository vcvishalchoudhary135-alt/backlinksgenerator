import { track } from "../../../../lib/server/activity";
import { siteDetails } from "../../../../lib/server/sites";
import { db, fail, HttpError, requireUser } from "../../../../lib/server/supabase-admin";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const STALE_MS = 3 * 60_000;

// One saved site for its detail page: the site, its runs, its SEO score history and the
// last authority check stored for its domain (only if someone has run the Authority checker on it).
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser(request);
    const { id } = await params;
    if (!UUID.test(id)) throw new HttpError(404, "Site not found.");
    const { data: site, error } = await db().from("lp_sites").select("*").eq("id", id).eq("user_id", user.id).maybeSingle();
    if (error) throw error;
    if (!site) throw new HttpError(404, "Site not found.");

    const [runs, audits, authority] = await Promise.all([
      db().from("lp_runs").select("id, target_url, type, links_total, links_success, status, by_admin, created_at, updated_at").eq("site_id", id).eq("user_id", user.id).order("created_at", { ascending: false }).limit(500),
      db().from("lp_site_audits").select("score, created_at").eq("site_id", id).order("created_at").limit(500),
      site.type === "website"
        ? db().from("lp_domain_metrics").select("moz_da, moz_pa, spam_score, open_page_rank, tranco_rank, referring_domains, registered_at, checked_at").eq("domain", site.host).maybeSingle()
        : Promise.resolve({ data: null }),
    ]);
    if (runs.error) throw runs.error;

    type Run = { id: string; target_url: string; type: string; links_total: number; links_success: number; status: string | null; by_admin: boolean | null; created_at: string; updated_at: string | null };
    const runList = ((runs.data ?? []) as Run[]).map(run => {
      // Same rule as the run history: a "running" run with no progress for a while was cut off.
      const stale = run.status === "running" && Date.now() - new Date(run.updated_at ?? run.created_at).getTime() > STALE_MS;
      return { ...run, status: stale ? "paused" : run.status ?? "done", left: Math.max(0, run.links_total - run.links_success) };
    });
    let total = 0;
    const growth = [...runList].reverse().map(run => ({ date: run.created_at, added: run.links_success, total: (total += run.links_success), weekly: run.by_admin === true }));
    const { user_id: _owner, site_key: _key, ...rest } = site as Record<string, unknown>;
    return Response.json({
      site: { name: null, category: null, ...rest },
      runs: runList,
      growth,
      scores: (audits.data ?? []).map(audit => ({ date: audit.created_at as string, score: audit.score as number })),
      authority: authority.data ?? null,
    });
  } catch (cause) {
    return fail(cause);
  }
}

// Updates one of the user's saved sites: { weekly?: boolean, name?: string, category?: string }.
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser(request);
    const { id } = await params;
    const body = await request.json().catch(() => ({}));
    const update: Record<string, unknown> = siteDetails(body);
    if ("weekly" in body) {
      if (typeof body.weekly !== "boolean") throw new HttpError(400, "Send { weekly: true | false }.");
      update.weekly = body.weekly;
    }
    if (!Object.keys(update).length) throw new HttpError(400, "Nothing to update.");
    const { data, error } = await db().from("lp_sites").update(update).eq("id", id).eq("user_id", user.id).select("*").maybeSingle();
    if (error) {
      // Before migration 20261124000000 there are no name/category columns.
      if (("name" in update || "category" in update) && /name|category/.test(error.message)) throw new HttpError(503, "Website names and categories aren't available yet.");
      throw error;
    }
    if (!data) throw new HttpError(404, "Site not found.");
    if ("weekly" in update) await track("site", user.id, `Turned weekly runs ${data.weekly ? "on" : "off"} for ${data.host}`, { request });
    return Response.json({ site: { id: data.id, weekly: data.weekly, name: data.name ?? null, category: data.category ?? null } });
  } catch (cause) {
    return fail(cause);
  }
}

// Removes a saved site. Its runs stay in the run history.
export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser(request);
    const { id } = await params;
    const { data: removed, error } = await db().from("lp_sites").delete().eq("id", id).eq("user_id", user.id).select("host").maybeSingle();
    if (error) throw error;
    if (removed) await track("site", user.id, `Removed ${removed.host}`, { request });
    return Response.json({ ok: true });
  } catch (cause) {
    return fail(cause);
  }
}
