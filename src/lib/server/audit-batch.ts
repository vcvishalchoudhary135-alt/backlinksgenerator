// Multi-page website audits (sitemap pages, a URL list, or several sites to compare).
// Starting a batch counts as ONE audit use (free accounts get one in total); the batch then
// hands the browser a signed pass that lets /api/tools/site-audit check each listed URL
// without counting again. The pass names the user and the exact URLs, and expires.
import { createHmac, timingSafeEqual } from "node:crypto";
import { parseUserUrl, readText, safeFetch } from "./web";

export type BatchMode = "pages" | "list" | "compare";
// Free accounts get a small taste; paid plans get more.
export const BATCH_LIMITS: Record<"free" | "pro", Record<BatchMode, number>> = {
  free: { pages: 5, list: 5, compare: 3 },
  pro: { pages: 25, list: 25, compare: 5 },
};
const TTL_MS = 2 * 60 * 60 * 1000;

const secret = () => process.env.AUDIT_BATCH_SECRET || process.env.SUPABASE_SECRET_KEY || process.env.TOOL_QUOTA_SALT || "lp-audit-batch";
const b64 = (s: string) => Buffer.from(s).toString("base64url");
const sign = (body: string) => createHmac("sha256", secret()).update(body).digest("base64url");
export const normalize = (u: string) => { try { const url = new URL(u); url.hash = ""; return url.href; } catch { return u; } };

export function createBatchToken(userId: string, urls: string[]) {
  const body = b64(JSON.stringify({ u: userId, urls: urls.map(normalize), exp: Date.now() + TTL_MS }));
  return `${body}.${sign(body)}`;
}

// True when the pass is genuine, unexpired, belongs to this user and lists this URL.
export function batchAllows(token: unknown, userId: string, url: string) {
  if (typeof token !== "string" || token.length > 20_000) return false;
  const [body, sig] = token.split(".");
  if (!body || !sig) return false;
  const expected = Buffer.from(sign(body)), given = Buffer.from(sig);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return false;
  try {
    const data = JSON.parse(Buffer.from(body, "base64url").toString()) as { u: string; urls: string[]; exp: number };
    return data.u === userId && data.exp > Date.now() && data.urls.includes(normalize(url));
  } catch { return false; }
}

async function getText(url: string) {
  try {
    const { res } = await safeFetch(new URL(url), { timeoutMs: 8_000 });
    if (!res.ok) { res.body?.cancel().catch(() => {}); return null; }
    return await readText(res, 3_000_000);
  } catch { return null; }
}

const locs = (xml: string) => [...xml.matchAll(/<loc>\s*(?:<!\[CDATA\[)?\s*([^<\]\s]+)\s*(?:\]\]>)?\s*<\/loc>/gi)].map(m => m[1].replace(/&amp;/g, "&"));

// Pages of a site from its sitemap(s): robots.txt Sitemap lines, then /sitemap.xml and /sitemap_index.xml.
// Sitemap index files are followed. Only pages on the same host are kept; the start page comes first.
export async function sitemapPages(input: string, max: number) {
  const start = parseUserUrl(input);
  const origin = start.origin, host = start.hostname.replace(/^www\./, "");
  const queue: string[] = [];
  if (/\.xml($|\?)/i.test(start.pathname)) queue.push(start.href);
  else {
    const robots = await getText(`${origin}/robots.txt`);
    if (robots && !/<html/i.test(robots.slice(0, 300))) queue.push(...[...robots.matchAll(/^\s*sitemap:\s*(\S+)/gim)].map(m => m[1]));
    queue.push(`${origin}/sitemap.xml`, `${origin}/sitemap_index.xml`);
  }
  const seen = new Set<string>(), pages = new Set<string>();
  let found = 0, sources = 0;
  if (!/\.xml($|\?)/i.test(start.pathname)) pages.add(normalize(start.href));
  while (queue.length && seen.size < 15 && pages.size < max) {
    const sm = queue.shift()!;
    if (seen.has(sm)) continue;
    seen.add(sm);
    const xml = await getText(sm);
    if (!xml || !/<(urlset|sitemapindex)/i.test(xml)) continue;
    if (/<sitemapindex/i.test(xml)) { queue.unshift(...locs(xml).slice(0, 20)); continue; }
    sources++;
    for (const loc of locs(xml)) {
      try { if (new URL(loc).hostname.replace(/^www\./, "") !== host) continue; } catch { continue; }
      found++;
      if (pages.size < max) pages.add(normalize(loc));
    }
    // A real sitemap was found: don't also read the default guesses.
    const guesses = new Set([`${origin}/sitemap.xml`, `${origin}/sitemap_index.xml`]);
    for (let i = queue.length - 1; i >= 0; i--) if (guesses.has(queue[i])) queue.splice(i, 1);
  }
  return { urls: [...pages], found: Math.max(found, pages.size), sitemapFound: sources > 0 };
}
