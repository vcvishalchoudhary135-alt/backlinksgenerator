import { fail, HttpError, isAdmin, requireUser } from "../../../../../lib/server/supabase-admin";
import { consumeTool, toolUsage } from "../../../../../lib/server/tool-quota";
import { BATCH_LIMITS, type BatchMode, createBatchToken, normalize, sitemapPages } from "../../../../../lib/server/audit-batch";
import { parseUserUrl } from "../../../../../lib/server/web";

// Starts a multi-page audit: works out the URLs (sitemap pages, a pasted list, or sites to
// compare), applies the plan's limit, counts ONE audit use, and returns a signed pass the
// browser sends with each page's /api/tools/site-audit request.
export const maxDuration = 60;

export async function POST(request: Request) {
  try {
    const user = await requireUser(request);
    const body = await request.json().catch(() => ({}));
    const mode = (["pages", "list", "compare"] as const).includes(body.mode) ? body.mode as BatchMode : null;
    if (!mode) throw new HttpError(400, "Choose a mode: pages, list or compare.");
    const usage = await toolUsage(request, "site-audit");
    const pro = usage.pro || isAdmin(user);
    const limit = BATCH_LIMITS[pro ? "pro" : "free"][mode];

    let urls: string[] = [], found = 0, sitemapFound = true;
    if (mode === "pages") {
      const site = String(body.url ?? "").trim().slice(0, 2000);
      if (!site) throw new HttpError(400, "Enter a website or sitemap URL.");
      ({ urls, found, sitemapFound } = await sitemapPages(site, limit));
    } else {
      const raw: string[] = (Array.isArray(body.urls) ? body.urls : String(body.urls ?? "").split(/\s+/)).map((u: unknown) => String(u).trim()).filter(Boolean).slice(0, 200);
      const valid: string[] = [];
      for (const u of raw) { try { const parsed = parseUserUrl(u.slice(0, 2000)); valid.push(normalize(mode === "compare" ? parsed.origin + parsed.pathname : parsed.href)); } catch { /* skip bad URLs */ } }
      const unique = [...new Set(valid)];
      found = unique.length;
      urls = unique.slice(0, limit);
      if (mode === "compare" && urls.length < 2) throw new HttpError(400, "Add at least 2 websites to compare.");
      if (!urls.length) throw new HttpError(400, "Add at least one valid URL.");
    }
    if (!urls.length) throw new HttpError(422, "No pages found. Check the URL, or paste your pages in URL list mode.");

    // One use for the whole batch (unlimited on paid plans; free accounts have one in total).
    const after = pro ? usage : await consumeTool(request, "site-audit", user);
    return Response.json({ mode, urls, found, limit, truncated: found > urls.length, sitemapFound, pro, token: createBatchToken(user.id, urls), usage: after });
  } catch (cause) {
    return fail(cause);
  }
}
