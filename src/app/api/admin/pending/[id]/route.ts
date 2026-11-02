import { buildLinks, newSeed } from "../../../../../lib/server/links";
import { mailConfigured, sendMail } from "../../../../../lib/server/mail";
import { weeklyProgressEmail } from "../../../../../lib/server/email-templates";
import { recordRun } from "../../../../../lib/server/sites";
import type { SiteRow } from "../../../../../lib/server/sites";
import { db, fail, HttpError, linksPerRun, requireAdmin } from "../../../../../lib/server/supabase-admin";
import { youtubeId } from "../../../../../lib/server/templates";
import { SITE_URL } from "../../../../../lib/site";

async function loadSite(id: string) {
  const { data, error } = await db().from("lp_sites").select("id, user_id, url, host, type, links_total, runs, audit_score").eq("id", id).maybeSingle();
  if (error) throw error;
  if (!data) throw new HttpError(404, "Site not found.");
  const site = data as Pick<SiteRow, "id" | "user_id" | "url" | "host" | "type" | "links_total" | "runs" | "audit_score">;
  const { data: owner, error: ownerError } = await db().from("lp_profiles").select("email, plan, tier").eq("id", site.user_id).single();
  if (ownerError) throw ownerError;
  return { site, owner: owner as { email: string; plan: "free" | "pro"; tier: "mid" | "pro" | null } };
}

// The admin runs a pending site in two steps:
//   { action: "links", batch }  -> the owner's links for this week's run (up to batch)
//   { action: "complete", linksTotal, linksSuccess, score? } -> saves the run and emails the owner
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireAdmin(request);
    const { id } = await params;
    const body = await request.json().catch(() => ({}));
    const { site, owner } = await loadSite(id);

    if (body.action === "links") {
      const batch = Math.min(100_000, Math.max(1, Math.floor(Number(body.batch) || 1000)));
      const plan = { plan: owner.plan, tier: owner.tier === "mid" ? "mid" as const : "pro" as const };
      const target = new URL(site.url);
      const videoId = site.type === "youtube" ? youtubeId(site.url) : "";
      const { links, ranks } = await buildLinks({ type: site.type, target, keyword: "", videoId, paid: owner.plan === "pro", limit: Math.min(batch, linksPerRun(plan)), shuffle: true, seed: newSeed() });
      return Response.json({ links, ranks });
    }

    if (body.action === "complete") {
      const linksTotal = Math.max(0, Math.floor(Number(body.linksTotal) || 0));
      const linksSuccess = Math.min(linksTotal, Math.max(0, Math.floor(Number(body.linksSuccess) || 0)));
      await recordRun({ userId: site.user_id, url: site.url, type: site.type, linksTotal, linksSuccess, byAdmin: true });

      const score = Number.isFinite(Number(body.score)) && body.score !== null ? Math.min(100, Math.max(0, Math.round(Number(body.score)))) : null;
      if (score !== null) {
        await db().from("lp_site_audits").insert({ site_id: site.id, score });
        await db().from("lp_sites").update({ audit_score: score, audit_checked_at: new Date().toISOString() }).eq("id", site.id);
      }

      let emailed = false;
      if (mailConfigured() && owner.email) {
        try {
          await sendMail({
            to: owner.email,
            subject: `${linksSuccess.toLocaleString("en-IN")} new links for ${site.host} this week`,
            ...weeklyProgressEmail({
              host: site.host,
              linksAdded: linksSuccess,
              linksTotal: site.links_total + linksSuccess,
              runs: site.runs + 1,
              score,
              scoreChange: score !== null && site.audit_score !== null ? score - site.audit_score : null,
              siteUrl: `${SITE_URL}/sites`,
            }),
          });
          emailed = true;
        } catch (cause) {
          console.error("Weekly email failed", cause);
        }
      }
      return Response.json({ ok: true, emailed });
    }

    throw new HttpError(400, "Use action 'links' or 'complete'.");
  } catch (cause) {
    return fail(cause);
  }
}
