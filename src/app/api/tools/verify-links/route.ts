import { fail, HttpError, requireUser } from "../../../../lib/server/supabase-admin";
import { readText, safeFetch } from "../../../../lib/server/web";

// Checks that the lookup pages from a run really mention the user's site: each page is
// loaded and its HTML searched for the target domain. The browser sends a run's links in
// small batches, so one request stays well inside the time limit.
export const maxDuration = 60;

const MAX_URLS = 20;
const CONCURRENCY = 10;

// live: the page loaded and shows the domain. unconfirmed: it loaded, but the domain isn't
// in its HTML (often pages that fill in with JavaScript). unreachable: blocked, failed or timed out.
type Check = { url: string; status: "live" | "unconfirmed" | "unreachable"; code: number | null };

async function check(url: string, needle: string): Promise<Check> {
  try {
    const { res } = await safeFetch(new URL(url), { timeoutMs: 9_000 });
    if (!res.ok) { res.body?.cancel().catch(() => {}); return { url, status: "unreachable", code: res.status }; }
    const html = (await readText(res, 1_500_000)).toLowerCase();
    return { url, status: html.includes(needle) ? "live" : "unconfirmed", code: res.status };
  } catch {
    return { url, status: "unreachable", code: null };
  }
}

export async function POST(request: Request) {
  try {
    await requireUser(request);
    const body = await request.json().catch(() => ({}));
    let target: URL;
    try { target = new URL(String(body.target ?? "")); } catch { throw new HttpError(400, "Missing the site to look for."); }
    const needle = target.hostname.toLowerCase().replace(/^www\./, "");
    const urls = (Array.isArray(body.urls) ? body.urls : [])
      .map((u: unknown) => String(u).slice(0, 2000))
      .filter((u: string) => /^https?:\/\//i.test(u))
      .slice(0, MAX_URLS);
    if (!urls.length) throw new HttpError(400, "No links to check.");

    const results: Check[] = [];
    for (let i = 0; i < urls.length; i += CONCURRENCY) {
      results.push(...await Promise.all(urls.slice(i, i + CONCURRENCY).map((u: string) => check(u, needle))));
    }
    return Response.json({ results });
  } catch (cause) {
    return fail(cause);
  }
}
