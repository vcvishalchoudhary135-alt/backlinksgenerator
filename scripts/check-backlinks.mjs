// Keeps only templates that can produce a real backlink, and switches the rest off.
//
//   node --env-file=.env.local scripts/check-backlinks.mjs [testUrl] [--apply] [--all]
//
// A template is a "candidate" only if, filled with the test URL, its page:
//   1. is not a search-results or redirect URL,
//   2. loads (HTTP 200) without forwarding the visitor to the target site,
//   3. is crawlable (robots.txt allows Googlebot),
//   4. is indexable (no noindex; canonical URL still about the target),
//   5. contains a real <a href> to the target (dofollow noted separately).
// Checks active templates (or all with --all). Writes backlink-check.json.
// With --apply, candidates are set active and everything else inactive.
import { existsSync, writeFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { fillTemplate, youtubeId } from "../src/lib/server/templates.ts";

const args = process.argv.slice(2);
const apply = args.includes("--apply");
const checkAll = args.includes("--all");
const testUrl = new URL(args.find(a => !a.startsWith("--")) || "https://www.autoapplycv.in/");
const testVideo = new URL("https://www.youtube.com/watch?v=dQw4w9WgXcQ");
const VIDEO_ID = youtubeId(testVideo.href);
const targetHost = testUrl.hostname.replace(/^www\./, "");
const CONCURRENCY = Number(process.env.CHECK_CONCURRENCY || 8);
const TIMEOUT_MS = 20_000;
const MAX_HTML = 1_500_000;
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/154.0 Safari/537.36";
const NETWORK = new Set(["timeout", "UND_ERR_CONNECT_TIMEOUT", "UND_ERR_SOCKET", "ECONNRESET", "EAI_AGAIN", "UND_ERR_HEADERS_TIMEOUT"]);

const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false },
});

// ---- 1. URL patterns that are searches or redirects, judged on the raw template ----
const SEARCH_PATH = /\/(search|find|results?|query|s)(\/|\.[a-z]+)?(\?|$)/i;
const SEARCH_KEYS = new Set(["q", "query", "search", "s", "k", "keyword", "keywords", "wd", "p", "text", "term", "searchtext", "kw", "word"]);
const REDIRECT_PATH = /\/(url|redirect\w*|redir\w*|out|go|goto|away|exit|link|linkout|jump|click|interceptor\.\w+|r|to|forward)(\/|\.[a-z]+)?(\?|$)/i;
const REDIRECT_KEYS = new Set(["url", "u", "dest", "destination", "target", "redirect", "redirect_uri", "redirect_url", "goto", "go", "to", "link", "out", "remoteurl", "continue", "next", "return", "returnurl", "r"]);
const PLACEHOLDER = /\{\{[^}]*\}\}|\[[A-Z_]+\]/;

function patternProblem(template) {
  let url;
  try { url = new URL(template.replace(/\{\{[^}]*\}\}|\[[A-Z_]+\]/g, "PLACEHOLDER")); } catch { return "invalid template"; }
  const params = [...new URL(template.replace(/\{\{([^}]*)\}\}|\[([A-Z_]+)\]/g, "__$1$2__")).searchParams];
  const filledKeys = params.filter(([, v]) => /__\w+__/.test(v)).map(([k]) => k.toLowerCase());
  if (filledKeys.some(k => SEARCH_KEYS.has(k)) || (SEARCH_PATH.test(url.pathname) && PLACEHOLDER.test(template))) return "search-results page";
  if (filledKeys.some(k => REDIRECT_KEYS.has(k)) && REDIRECT_PATH.test(url.pathname)) return "redirect URL";
  if (REDIRECT_PATH.test(url.pathname) && filledKeys.length) return "redirect URL";
  return null;
}

// ---- 3. robots.txt (cached per origin), evaluated for Googlebot ----
const robotsCache = new Map();
async function robotsAllows(url) {
  if (!robotsCache.has(url.origin)) {
    robotsCache.set(url.origin, (async () => {
      try {
        const res = await fetch(`${url.origin}/robots.txt`, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(10_000) });
        if (res.status >= 500) return { blockAll: true };
        return { text: res.ok ? await res.text() : "" };
      } catch { return { text: "" }; }
    })());
  }
  const robots = await robotsCache.get(url.origin);
  if (robots.blockAll) return false;
  const groups = [];
  let current = null;
  for (const raw of robots.text.split("\n")) {
    const line = raw.split("#")[0].trim();
    const colon = line.indexOf(":");
    if (colon < 0) continue;
    const key = line.slice(0, colon).trim().toLowerCase();
    const value = line.slice(colon + 1).trim();
    if (key === "user-agent") {
      if (!current || current.rules.length) groups.push(current = { agents: [], rules: [] });
      current.agents.push(value.toLowerCase());
    } else if (current && (key === "allow" || key === "disallow") && value) {
      current.rules.push({ allow: key === "allow", path: value });
    }
  }
  const group = groups.find(g => g.agents.includes("googlebot")) ?? groups.find(g => g.agents.includes("*"));
  if (!group) return true;
  const path = url.pathname + url.search;
  const hits = group.rules.filter(rule => {
    const pattern = "^" + rule.path.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\\\*/g, ".*").replace(/\\\$$/, "$");
    try { return new RegExp(pattern).test(path); } catch { return false; }
  }).sort((a, b) => b.path.length - a.path.length);
  return hits.length ? hits[0].allow : true;
}

// ---- 5. Real links to the target in the HTML ----
const isTarget = (href, base, type) => {
  let link;
  try { link = new URL(href.replace(/&amp;/g, "&"), base); } catch { return false; }
  const host = link.hostname.replace(/^www\.|^m\./, "");
  if (type === "youtube") return (host === "youtube.com" || host === "youtu.be") && link.href.includes(VIDEO_ID);
  return host === targetHost || host.endsWith(`.${targetHost}`);
};
const mentionsTarget = (text, type) => (type === "youtube" ? text.includes(VIDEO_ID) : text.toLowerCase().includes(targetHost));

async function readHtml(res) {
  const reader = res.body.getReader();
  let html = "";
  while (html.length < MAX_HTML) {
    const { done, value } = await reader.read();
    if (done) break;
    html += Buffer.from(value).toString("utf8");
  }
  reader.cancel().catch(() => {});
  return html;
}

async function check(row) {
  const type = row.type;
  const target = type === "youtube" ? testVideo : testUrl;
  const url = fillTemplate(row.template, target, "", type === "youtube" ? VIDEO_ID : "");
  const result = { id: row.id, name: row.name, type, domain_rank: row.domain_rank ?? null, url, candidate: false, dofollow: false };
  if (!url) return { ...result, reason: "template does not produce a valid URL" };
  const pattern = patternProblem(row.template);
  if (pattern) return { ...result, reason: pattern };

  let res;
  try {
    res = await fetch(url, { redirect: "follow", headers: { "User-Agent": UA, Accept: "text/html,*/*" }, signal: AbortSignal.timeout(TIMEOUT_MS) });
  } catch (cause) {
    const code = cause?.cause?.code || cause?.name || "error";
    return { ...result, reason: code === "TimeoutError" || code === "AbortError" ? "timeout" : code, network: true };
  }
  const finalUrl = new URL(res.url);
  if (isTarget(finalUrl.href, finalUrl, type) || (type !== "youtube" && finalUrl.hostname.replace(/^www\./, "") === targetHost)) {
    res.body?.cancel().catch(() => {});
    return { ...result, reason: "redirects to the target (not a page)" };
  }
  if (res.status !== 200) { res.body?.cancel().catch(() => {}); return { ...result, reason: `HTTP ${res.status}` }; }
  if (!(res.headers.get("content-type") || "").includes("html")) { res.body?.cancel().catch(() => {}); return { ...result, reason: "not an HTML page" }; }
  if (/noindex/i.test(res.headers.get("x-robots-tag") || "")) { res.body?.cancel().catch(() => {}); return { ...result, reason: "noindex header" }; }

  let html;
  try { html = await readHtml(res); } catch { return { ...result, reason: "timeout", network: true }; }
  if (/<meta[^>]+name=["']?(robots|googlebot)["']?[^>]*content=["'][^"']*noindex/i.test(html) || /<meta[^>]+content=["'][^"']*noindex[^"']*["'][^>]*name=["']?(robots|googlebot)/i.test(html)) {
    return { ...result, reason: "noindex meta tag" };
  }
  if (/<meta[^>]+http-equiv=["']?refresh/i.test(html) && /url=/i.test(html.match(/<meta[^>]+http-equiv=["']?refresh[^>]*>/i)?.[0] || "")) {
    return { ...result, reason: "meta-refresh redirect" };
  }
  const canonical = html.match(/<link[^>]+rel=["']?canonical["']?[^>]*>/i)?.[0]?.match(/href=["']([^"']+)["']/i)?.[1];
  if (canonical) {
    let canonicalUrl = canonical;
    try { canonicalUrl = decodeURIComponent(new URL(canonical, finalUrl).href); } catch { /* keep raw */ }
    if (!mentionsTarget(canonicalUrl, type)) return { ...result, reason: "canonical points to another page" };
  }
  if (!(await robotsAllows(finalUrl))) return { ...result, reason: "blocked by robots.txt" };

  let links = 0, dofollow = 0;
  for (const tag of html.match(/<a\b[^>]*>/gi) || []) {
    const href = tag.match(/href\s*=\s*["']([^"']+)["']/i)?.[1] ?? tag.match(/href\s*=\s*([^\s>]+)/i)?.[1];
    if (!href || !isTarget(href, finalUrl, type)) continue;
    links++;
    const rel = tag.match(/rel\s*=\s*["']([^"']*)["']/i)?.[1]?.toLowerCase() ?? "";
    if (!/nofollow|ugc|sponsored/.test(rel)) dofollow++;
  }
  if (!links) return { ...result, reason: mentionsTarget(html, type) ? "mentions the site but no link" : "no link to the site" };
  return { ...result, candidate: true, links, dofollow: dofollow > 0, reason: dofollow ? "dofollow link" : "nofollow link" };
}

// ---- Run ----
const templates = [];
for (let from = 0; ; from += 1000) {
  let query = db.from("lp_templates").select("*").order("id").range(from, from + 999);
  if (!checkAll) query = query.eq("active", true);
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  templates.push(...data);
  if (data.length < 1000) break;
}
// CHECK_LIMIT=n checks a random sample (for trying the rules out); never combine with --apply.
if (process.env.CHECK_LIMIT) {
  if (apply) throw new Error("CHECK_LIMIT is for dry runs only.");
  templates.sort(() => Math.random() - 0.5).splice(Number(process.env.CHECK_LIMIT));
}
console.log(`Checking ${templates.length} ${checkAll ? "" : "active "}templates against ${testUrl.href} ...`);

const results = new Array(templates.length);
async function pool(indexes, concurrency, label) {
  let next = 0, done = 0;
  await Promise.all(Array.from({ length: concurrency }, async () => {
    while (next < indexes.length) {
      const i = indexes[next++];
      results[i] = await check(templates[i]);
      if (++done % 250 === 0) console.log(`  ${label} ${done}/${indexes.length}`);
    }
  }));
}
await pool(templates.map((_, i) => i), CONCURRENCY, "checked");
const retry = results.flatMap((r, i) => (r.network ? [i] : []));
if (retry.length) {
  console.log(`Retrying ${retry.length} network failures more slowly...`);
  await pool(retry, Math.max(2, Math.floor(CONCURRENCY / 2)), "retried");
}

// ---- Browser pass: Google renders JavaScript and isn't stopped by most bot
// walls, so pages that looked linkless or blocked to a plain request get a
// second look in headless Chrome/Edge with the same rules. ----
const RENDER_REASONS = new Set(["no link to the site", "mentions the site but no link", "HTTP 403", "HTTP 429", "HTTP 503"]);
const BROWSER = process.env.BROWSER_PATH || [
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "/usr/bin/google-chrome",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
].find(path => existsSync(path));
const toRender = results.flatMap((r, i) => (RENDER_REASONS.has(r.reason) ? [i] : []));
if (toRender.length && !BROWSER) console.log(`Skipping browser pass (no Chrome/Edge found; set BROWSER_PATH). ${toRender.length} pages unverified.`);
if (toRender.length && BROWSER) {
  console.log(`Re-checking ${toRender.length} pages in a real browser...`);
  const { default: puppeteer } = await import("puppeteer-core");
  const browser = await puppeteer.launch({ executablePath: BROWSER, headless: true, args: ["--no-first-run", "--mute-audio"] });
  let next = 0, done = 0;
  await Promise.all(Array.from({ length: 4 }, async () => {
    const page = await browser.newPage();
    await page.setUserAgent(UA);
    while (next < toRender.length) {
      const i = toRender[next++];
      results[i] = await checkRendered(page, results[i], templates[i].type);
      if (++done % 100 === 0) console.log(`  rendered ${done}/${toRender.length}`);
    }
    await page.close().catch(() => {});
  }));
  await browser.close();
}

async function checkRendered(page, result, type) {
  try {
    const response = await page.goto(result.url, { waitUntil: "networkidle2", timeout: 30_000 });
    await new Promise(resolve => setTimeout(resolve, 1500));
    const status = response?.status() ?? 0;
    const finalUrl = new URL(page.url());
    if (status !== 200) return { ...result, reason: `HTTP ${status} (browser)` };
    if ((response.headers()["x-robots-tag"] || "").includes("noindex")) return { ...result, reason: "noindex header" };
    const page_ = await page.evaluate(() => ({
      robots: [...document.querySelectorAll('meta[name="robots" i], meta[name="googlebot" i]')].map(m => m.content).join(" "),
      canonical: document.querySelector('link[rel="canonical" i]')?.href ?? null,
      anchors: [...document.querySelectorAll("a[href]")].map(a => ({ href: a.href, rel: a.rel })),
      text: document.body?.innerText.slice(0, 200_000) ?? "",
    }));
    if (/noindex/i.test(page_.robots)) return { ...result, reason: "noindex meta tag" };
    if (page_.canonical) {
      let canonical = page_.canonical;
      try { canonical = decodeURIComponent(canonical); } catch { /* keep raw */ }
      if (!mentionsTarget(canonical, type)) return { ...result, reason: "canonical points to another page" };
    }
    if (!(await robotsAllows(finalUrl))) return { ...result, reason: "blocked by robots.txt" };
    const links = page_.anchors.filter(a => isTarget(a.href, finalUrl, type));
    if (!links.length) return { ...result, reason: mentionsTarget(page_.text, type) ? "mentions the site but no link" : "no link to the site" };
    const dofollow = links.some(a => !/nofollow|ugc|sponsored/i.test(a.rel));
    return { ...result, candidate: true, links: links.length, dofollow, reason: `${dofollow ? "dofollow" : "nofollow"} link (rendered)` };
  } catch (cause) {
    return { ...result, reason: `${result.reason} (browser: ${cause?.name === "TimeoutError" ? "timeout" : "failed"})` };
  }
}

writeFileSync("backlink-check.json", JSON.stringify(results, null, 1));
const candidates = results.filter(r => r.candidate);
const reasons = {};
for (const r of results.filter(r => !r.candidate)) {
  const key = r.network ? `network error: ${r.reason}` : r.reason;
  reasons[key] = (reasons[key] || 0) + 1;
}
console.log(`\nReal backlink candidates: ${candidates.length} of ${results.length}`);
for (const type of ["website", "youtube"]) {
  const list = candidates.filter(r => r.type === type);
  console.log(`  ${type}: ${list.length} (${list.filter(r => r.dofollow).length} dofollow, ${list.filter(r => r.domain_rank).length} on ranked domains)`);
}
console.log("Rejected because:");
for (const [reason, count] of Object.entries(reasons).sort((a, b) => b[1] - a[1]).slice(0, 18)) console.log(`  ${String(count).padStart(5)}  ${reason}`);
console.log("Best candidates:");
for (const r of [...candidates].sort((a, b) => (a.domain_rank ?? 9e9) - (b.domain_rank ?? 9e9)).slice(0, 12)) {
  console.log(`  ${r.domain_rank ? "#" + r.domain_rank : "unranked"}  ${r.name}  (${r.reason})`);
}

if (apply) {
  const on = results.filter(r => r.candidate).map(r => r.id);
  const off = results.filter(r => !r.candidate).map(r => r.id);
  for (const [ids, active] of [[on, true], [off, false]]) {
    for (let i = 0; i < ids.length; i += 200) {
      const { error } = await db.from("lp_templates").update({ active }).in("id", ids.slice(i, i + 200));
      if (error) throw new Error(error.message);
    }
  }
  console.log(`\nApplied: ${on.length} active, ${off.length} switched off.`);
} else {
  console.log("\nDry run. Re-run with --apply to switch off non-candidates.");
}
