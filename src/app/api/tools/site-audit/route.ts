import { connect } from "node:tls";
import { fail, HttpError, isAdmin, optionalUser } from "../../../../lib/server/supabase-admin";
import { logToolUse } from "../../../../lib/server/tool-log";
import { attr, decode, metaContent, pageTitle, plain, visibleText } from "../../../../lib/server/html";
import { consumeTeaser, consumeTool, toolUsage } from "../../../../lib/server/tool-quota";
import { batchAllows } from "../../../../lib/server/audit-batch";
import { detectTech } from "../../../../lib/tech-detect";
import { assertPublic, linkStatus, parseUserUrl, readText, registrableDomain, safeFetch } from "../../../../lib/server/web";

// Free Website Audit: one page plus the site-level files around it (robots.txt, sitemap,
// redirects, SSL, llms.txt). Every check returns pass / warn / fail / info with a fix.
// Core Web Vitals come from a separate request (/api/tools/pagespeed) because Google
// takes 10-30 seconds to answer.
export const maxDuration = 60;

type Status = "pass" | "warn" | "fail" | "info";
type Impact = "high" | "medium" | "low";
type Category = "meta" | "crawl" | "content" | "images" | "links" | "speed" | "security" | "social" | "a11y" | "ai";
type Check = { id: string; category: Category; title: string; status: Status; value: string; advice: string; impact: Impact };

const CATEGORIES: Record<Category, string> = {
  meta: "Meta tags",
  crawl: "Crawl & index",
  content: "Content",
  images: "Images",
  links: "Links & URL",
  speed: "Speed & server",
  security: "Security",
  social: "Social & schema",
  a11y: "Accessibility",
  ai: "AI search",
};
const WEIGHT: Record<Impact, number> = { high: 3, medium: 2, low: 1 };
const POINTS: Record<Status, number> = { pass: 1, warn: 0.5, fail: 0, info: 0 };

const LINK_SAMPLE = 15;
// Crawlers behind AI answers (ChatGPT search, Perplexity, Claude) vs. bots that collect training data.
const AI_SEARCH_BOTS = ["OAI-SearchBot", "ChatGPT-User", "PerplexityBot", "Claude-SearchBot", "Claude-User"];
const AI_TRAINING_BOTS = ["GPTBot", "ClaudeBot", "Google-Extended", "CCBot", "Applebot-Extended", "Meta-ExternalAgent"];
const GENERIC_ANCHORS = new Set(["click here", "here", "read more", "more", "learn more", "this", "link", "this link", "go", "details"]);
const STOPWORDS = new Set("the and for are but not you your with this that from have has was were will can our out all any its it's into more than then them they their there what when which who how why about also just like your get use one two new may each such very over only been some other most both these those here would could should after before while where his her him she he i we us my me is in on at to of a an as by or be if it so no do up am".split(" "));

// ─── robots.txt ────────────────────────────────────────────────────
type Robots = { groups: { agents: string[]; rules: { allow: boolean; path: string }[] }[]; sitemaps: string[] };

function parseRobots(text: string): Robots {
  const robots: Robots = { groups: [], sitemaps: [] };
  let current: Robots["groups"][number] | null = null;
  let lastWasAgent = false;
  for (const line of text.split(/\r?\n/)) {
    const m = line.replace(/#.*/, "").trim().match(/^([a-z-]+)\s*:\s*(.*)$/i);
    if (!m) continue;
    const key = m[1].toLowerCase(), value = m[2].trim();
    if (key === "user-agent") {
      if (!current || !lastWasAgent) robots.groups.push(current = { agents: [], rules: [] });
      current.agents.push(value.toLowerCase());
      lastWasAgent = true;
      continue;
    }
    lastWasAgent = false;
    if (key === "sitemap" && value) robots.sitemaps.push(value);
    else if ((key === "allow" || key === "disallow") && current && value) current.rules.push({ allow: key === "allow", path: value });
  }
  return robots;
}

function robotsPattern(path: string) {
  const anchored = path.endsWith("$");
  const body = (anchored ? path.slice(0, -1) : path).replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*");
  return new RegExp(`^${body}${anchored ? "$" : ""}`);
}

// Google's rules: the group naming the bot wins over "*", and the longest matching rule wins (allow on a tie).
function robotsAllows(robots: Robots, agent: string, path: string) {
  const name = agent.toLowerCase();
  let groups = robots.groups.filter(g => g.agents.includes(name));
  if (!groups.length) groups = robots.groups.filter(g => g.agents.includes("*"));
  let best: { allow: boolean; path: string } | null = null;
  for (const rule of groups.flatMap(g => g.rules)) {
    if (!robotsPattern(rule.path).test(path)) continue;
    if (!best || rule.path.length > best.path.length || (rule.path.length === best.path.length && rule.allow)) best = rule;
  }
  return !best || best.allow;
}

// ─── fetch helpers ─────────────────────────────────────────────────
async function grab(url: URL | string, { maxBytes = 512_000, timeoutMs = 8_000 } = {}) {
  try {
    const { res, url: final } = await safeFetch(new URL(url), { timeoutMs });
    const text = await readText(res, maxBytes);
    return { status: res.status, type: res.headers.get("content-type") || "", text, url: final };
  } catch {
    return null;
  }
}

type Cert = { daysLeft: number; validTo: string; issuer: string; authorized: boolean; error: string | null; protocol: string | null; names: string[] };

async function certificate(host: string): Promise<Cert | null> {
  try { await assertPublic(new URL(`https://${host}/`)); } catch { return null; }
  return new Promise(resolve => {
    const socket = connect({ host, port: 443, servername: host, rejectUnauthorized: false, timeout: 8_000 }, () => {
      const cert = socket.getPeerCertificate();
      if (!cert?.valid_to) { socket.end(); return resolve(null); }
      const validTo = new Date(cert.valid_to);
      resolve({
        daysLeft: Math.floor((validTo.getTime() - Date.now()) / 86_400_000),
        validTo: validTo.toISOString().slice(0, 10),
        issuer: String(cert.issuer?.O || cert.issuer?.CN || ""),
        authorized: socket.authorized,
        error: socket.authorizationError ? String(socket.authorizationError) : null,
        protocol: socket.getProtocol(),
        names: String(cert.subjectaltname || "").split(/,\s*/).filter(n => n.startsWith("DNS:")).map(n => n.slice(4).toLowerCase()),
      });
      socket.end();
    });
    socket.on("error", () => resolve(null));
    socket.on("timeout", () => { socket.destroy(); resolve(null); });
  });
}

// Status, type and size of a file without downloading it (HEAD, falling back to GET).
async function probe(url: string) {
  try {
    let { res } = await safeFetch(new URL(url), { method: "HEAD", timeoutMs: 6_000 });
    if (res.status === 405 || res.status === 403 || res.status === 501) {
      ({ res } = await safeFetch(new URL(url), { timeoutMs: 6_000 }));
      res.body?.cancel().catch(() => {});
    }
    return { status: res.status, type: res.headers.get("content-type") || "", bytes: Number(res.headers.get("content-length")) || null };
  } catch {
    return null;
  }
}

// Fields Google needs before a schema type can earn a rich result ("a|b" means either one).
const SCHEMA_REQUIRED: Record<string, string[]> = {
  Article: ["headline", "image", "datePublished", "author"],
  BlogPosting: ["headline", "image", "datePublished", "author"],
  NewsArticle: ["headline", "image", "datePublished", "author"],
  Product: ["name", "image", "offers|review|aggregateRating"],
  Organization: ["name", "url", "logo"],
  LocalBusiness: ["name", "address", "telephone"],
  FAQPage: ["mainEntity"],
  BreadcrumbList: ["itemListElement"],
  Event: ["name", "startDate", "location"],
  Recipe: ["name", "image", "recipeIngredient"],
  VideoObject: ["name", "thumbnailUrl", "uploadDate"],
  WebSite: ["name", "url"],
  Review: ["itemReviewed", "author", "reviewRating"],
  JobPosting: ["title", "datePosted", "hiringOrganization", "description"],
  SoftwareApplication: ["name", "offers|aggregateRating"],
  HowTo: ["name", "step"],
  Course: ["name", "description", "provider"],
};

// Rough English syllable count, good enough for a Flesch reading-ease estimate.
function syllables(word: string) {
  const w = word.toLowerCase().replace(/[^a-z]/g, "");
  if (w.length <= 3) return w ? 1 : 0;
  const groups = w.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, "").replace(/^y/, "").match(/[aeiouy]{1,2}/g);
  return Math.max(1, groups?.length ?? 1);
}

const kb = (bytes: number) => bytes >= 1_000_000 ? `${(bytes / 1_000_000).toFixed(1)} MB` : `${Math.round(bytes / 1000)} KB`;
const list = (items: string[], max = 4) => items.length > max ? `${items.slice(0, max).join(", ")} +${items.length - max} more` : items.join(", ");
const absolute = (raw: string, base: URL) => { try { return new URL(decode(raw), base).href; } catch { return ""; } };
const short = (text: string, max = 90) => text.length > max ? `${text.slice(0, max - 1)}…` : text;

// The visitor's free-audit allowance, so the page can show what's left before a run.
export async function GET(request: Request) {
  try {
    return Response.json(await toolUsage(request, "site-audit"));
  } catch (cause) {
    return fail(cause);
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const pageUrl = parseUserUrl(String(body.url ?? "").slice(0, 2000));

    const started = Date.now();
    let page;
    try {
      page = await safeFetch(pageUrl);
    } catch (cause) {
      if (cause instanceof HttpError) throw cause;
      throw new HttpError(422, "Couldn't load that page. The site may be down, slow or blocking automated visits.");
    }
    const responseMs = Date.now() - started;
    // A bot firewall (Vercel Security Checkpoint, Cloudflare challenge) answered instead of the real page.
    const mitigated = page.res.headers.get("x-vercel-mitigated") || page.res.headers.get("cf-mitigated");
    if (mitigated === "challenge" || page.res.headers.get("x-vercel-challenge-token")) {
      page.res.body?.cancel().catch(() => {});
      throw new HttpError(422, `${pageUrl.hostname} has a bot firewall turned on (${page.res.headers.get("x-vercel-challenge-token") || /vercel/i.test(page.res.headers.get("server") || "") ? "Vercel Security Checkpoint" : "a challenge page"}), so our checker only sees a "verify you are human" page. Allow SEO tools in the firewall (or turn off Attack Challenge Mode) and run the audit again. This didn't use up an audit.`);
    }
    // Charged only once the page loads, so typos and unreachable sites don't use up an audit.
    // Guests get the full report too, capped at TEASERS_DAILY audits a day per IP.
    const user = await optionalUser(request);
    let usage = null;
    try {
      // The admin's weekly re-audits of saved sites don't use up any quota.
      if (user && isAdmin(user)) usage = null;
      // Pages of a multi-page audit: the batch already counted the one use.
      else if (user && batchAllows(body.batch, user.id, pageUrl.href)) usage = null;
      else if (user) usage = await consumeTool(request, "site-audit", user);
      else if (!(await consumeTeaser(request, "site-audit"))) throw new HttpError(429, "You've seen today's free previews. Sign in free to run your full audit.");
    } catch (cause) {
      page.res.body?.cancel().catch(() => {});
      throw cause;
    }
    const teaser = false; // full results without signing in
    const { res, url: finalUrl } = page;
    const contentType = res.headers.get("content-type") || "text/html";
    if (!contentType.includes("html")) {
      res.body?.cancel().catch(() => {});
      throw new HttpError(422, `That URL isn't a web page (HTTP ${res.status}, ${contentType}).`);
    }
    const html = await readText(res, 3_000_000);
    const bytes = Buffer.byteLength(html);
    const header = (name: string) => res.headers.get(name) || "";
    const origin = finalUrl.origin;
    const site = registrableDomain(finalUrl.hostname);
    const https = finalUrl.protocol === "https:";

    // ── Parse the page ──
    const head = html.match(/<head\b[\s\S]*?<\/head\s*>/i)?.[0] ?? html.slice(0, 50_000);
    const title = pageTitle(html);
    const description = metaContent(html, "description");
    const robotsMeta = [metaContent(html, "robots"), metaContent(html, "googlebot"), header("x-robots-tag")].filter(Boolean).join(", ").toLowerCase();
    const canonicals = (html.match(/<link\b[^>]*>/gi) || []).filter(tag => /(^|\s)canonical(\s|$)/i.test(attr(tag, "rel") || ""));
    const canonicalRaw = canonicals[0] ? attr(canonicals[0], "href") : undefined;
    let canonical: URL | null = null;
    try { if (canonicalRaw) canonical = new URL(decode(canonicalRaw), finalUrl); } catch { /* reported as invalid */ }
    const lang = attr(html.match(/<html\b[^>]*>/i)?.[0] ?? "", "lang") || "";
    const viewport = metaContent(html, "viewport");
    const charset = /<meta\b[^>]*charset/i.test(head) || /charset=/i.test(contentType);
    const iconTag = (html.match(/<link\b[^>]*>/gi) || []).find(tag => /icon/i.test(attr(tag, "rel") || ""));

    const headings = [...html.matchAll(/<h([1-6])\b[^>]*>([\s\S]*?)<\/h\1\s*>/gi)].map(m => ({ level: Number(m[1]), text: short(plain(m[2]), 120) }));
    const h1s = headings.filter(h => h.level === 1);
    const skipped: string[] = [];
    headings.forEach((h, i) => {
      const prev = i ? headings[i - 1].level : 0;
      if (prev && h.level > prev + 1) skipped.push(`H${prev} → H${h.level}`);
    });

    const text = visibleText(html);
    const words = text.split(/\s+/).filter(w => /[\p{L}\p{N}]/u.test(w));
    const counts = new Map<string, number>();
    for (const word of words) {
      const w = word.toLowerCase().replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "");
      if (w.length < 3 || STOPWORDS.has(w) || /^\d+$/.test(w)) continue;
      counts.set(w, (counts.get(w) || 0) + 1);
    }
    const keywords = [...counts].sort((a, b) => b[1] - a[1]).slice(0, 10).map(([word, count]) => ({
      word, count,
      inTitle: title.toLowerCase().includes(word),
      inDescription: description.toLowerCase().includes(word),
      inH1: h1s.some(h => h.text.toLowerCase().includes(word)),
    }));

    const images = (html.match(/<img\b[^>]*>/gi) || []).map(tag => ({
      src: attr(tag, "src") || attr(tag, "data-src") || "",
      alt: attr(tag, "alt"),
      sized: !!attr(tag, "width") && !!attr(tag, "height"),
      lazy: (attr(tag, "loading") || "").toLowerCase() === "lazy",
    }));
    const noAlt = images.filter(img => img.alt === undefined);
    const unsized = images.filter(img => !img.sized);
    const legacyImages = images.filter(img => /\.(jpe?g|png|gif|bmp)(\?|$)/i.test(img.src));

    const links: { href: string; text: string; internal: boolean; follow: boolean }[] = [];
    for (const match of html.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a\s*>/gi)) {
      const raw = attr(match[0], "href");
      if (!raw || /^(#|javascript:|mailto:|tel:|sms:|data:)/i.test(raw.trim())) continue;
      let target: URL;
      try { target = new URL(decode(raw).trim(), finalUrl); } catch { continue; }
      if (!/^https?:$/.test(target.protocol)) continue;
      const rel = (attr(match[1], "rel") || "").toLowerCase();
      const inner = match[2];
      const anchor = plain(inner) || (attr(inner.match(/<img\b[^>]*>/i)?.[0] ?? "", "alt") || "").trim();
      links.push({ href: target.href, text: anchor, internal: registrableDomain(target.hostname) === site, follow: !/nofollow|sponsored|ugc/.test(rel) });
    }
    const internalLinks = links.filter(l => l.internal);
    const emptyAnchors = links.filter(l => !l.text);
    const genericAnchors = links.filter(l => GENERIC_ANCHORS.has(l.text.toLowerCase()));

    const scripts = (html.match(/<script\b[^>]*\bsrc\s*=[^>]*>/gi) || []);
    const stylesheets = (html.match(/<link\b[^>]*>/gi) || []).filter(tag => /stylesheet/i.test(attr(tag, "rel") || ""));
    const blockingScripts = (head.match(/<script\b[^>]*\bsrc\s*=[^>]*>/gi) || []).filter(tag => !/\b(async|defer)\b/i.test(tag) && !/type\s*=\s*["']?module/i.test(tag));
    const mixed = https ? [...html.matchAll(/<(?:img|script|iframe|source|video|audio|embed)\b[^>]*\ssrc\s*=\s*["']?(http:\/\/[^"'\s>]+)/gi), ...stylesheets.map(tag => [tag, attr(tag, "href") || ""])]
      .map(m => m[1]).filter((src): src is string => !!src && /^http:\/\//i.test(src)) : [];
    const deprecated = [...new Set((html.match(/<(font|center|marquee|frameset|frame|blink|big|strike|tt)\b/gi) || []).map(t => t.slice(1).toLowerCase()))];

    const jsonLd = [...html.matchAll(/<script\b[^>]*type\s*=\s*["']?application\/ld\+json[^>]*>([\s\S]*?)<\/script\s*>/gi)].map(m => m[1].trim());
    const schemaTypes = new Set<string>();
    const schemaNodes: Record<string, unknown>[] = [];
    let invalidJsonLd = 0;
    const collectTypes = (node: unknown) => {
      if (Array.isArray(node)) return node.forEach(collectTypes);
      if (!node || typeof node !== "object") return;
      const type = (node as Record<string, unknown>)["@type"];
      if (type) schemaNodes.push(node as Record<string, unknown>);
      (Array.isArray(type) ? type : [type]).forEach(t => typeof t === "string" && schemaTypes.add(t));
      Object.values(node).forEach(value => typeof value === "object" && collectTypes(value));
    };
    for (const block of jsonLd) {
      try { collectTypes(JSON.parse(block)); } catch { invalidJsonLd++; }
    }
    for (const m of html.matchAll(/itemtype\s*=\s*["']?https?:\/\/schema\.org\/(\w+)/gi)) schemaTypes.add(m[1]);

    const og = { title: metaContent(html, "og:title"), description: metaContent(html, "og:description"), image: metaContent(html, "og:image"), type: metaContent(html, "og:type"), url: metaContent(html, "og:url") };
    const twitterCard = metaContent(html, "twitter:card");
    const analytics = ([
      [/googletagmanager\.com\/gtag|gtag\(/, "Google Analytics"], [/googletagmanager\.com\/gtm\.js|GTM-[A-Z0-9]+/, "Google Tag Manager"],
      [/connect\.facebook\.net|fbq\(/, "Meta Pixel"], [/clarity\.ms/, "Microsoft Clarity"], [/plausible\.io/, "Plausible"], [/hotjar\.com/, "Hotjar"],
    ] as [RegExp, string][]).filter(([re]) => re.test(html)).map(([, name]) => name);
    const hreflang = (html.match(/<link\b[^>]*hreflang[^>]*>/gi) || []).map(tag => attr(tag, "hreflang") || "").filter(Boolean);

    // ── Deeper page signals ──
    const titleTags = (html.replace(/<svg\b[\s\S]*?<\/svg\s*>/gi, "").match(/<title\b/gi) || []).length;
    const descriptionTags = (html.match(/<meta\b[^>]*\bname\s*=\s*["']?description["'\s>]/gi) || []).length;
    const metaKeywords = metaContent(html, "keywords");
    const metaRefresh = html.match(/<meta\b[^>]*http-equiv\s*=\s*["']?refresh[^>]*>/i)?.[0];
    const pageNofollow = /nofollow|none/.test(robotsMeta);
    const noai = /\bnoai\b|noimageai/.test(robotsMeta);
    const zoomBlocked = /user-scalable\s*=\s*(no|0)|maximum-scale\s*=\s*1(\.0)?\s*(,|;|$)/i.test(viewport);
    const lorem = /lorem ipsum|dolor sit amet/i.test(text);
    const emptyHeadings = headings.filter(h => !h.text).length;
    const longH1 = h1s.find(h => h.text.length > 70);
    const domNodes = (html.match(/<[a-z][a-z0-9-]*\b/gi) || []).length;
    const inlineScriptBytes = [...html.matchAll(/<script\b(?![^>]*\bsrc\s*=)(?![^>]*application\/ld\+json)[^>]*>([\s\S]*?)<\/script\s*>/gi)].reduce((n, m) => n + m[1].length, 0);
    const inlineStyleBytes = [...html.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style\s*>/gi)].reduce((n, m) => n + m[1].length, 0);
    const scriptUrls = scripts.map(tag => absolute(attr(tag, "src") || "", finalUrl)).filter(Boolean);
    const thirdPartyHosts = [...new Set(scriptUrls.map(u => new URL(u).hostname).filter(h => registrableDomain(h) !== site))];
    const assetUrls = [...scriptUrls, ...stylesheets.map(tag => absolute(attr(tag, "href") || "", finalUrl))].filter(u => u && new URL(u).origin === origin);
    const lcpLazy = images[0]?.lazy ?? false;
    const srcsetImages = (html.match(/<img\b[^>]*\ssrcset\s*=/gi) || []).length + (html.match(/<picture\b/gi) || []).length;
    const preconnects = (html.match(/<link\b[^>]*rel\s*=\s*["']?(preconnect|dns-prefetch)/gi) || []).length;
    const iframes = html.match(/<iframe\b[^>]*>/gi) || [];
    const untitledIframes = iframes.filter(tag => !attr(tag, "title")).length;
    const blankNoOpener = (html.match(/<a\b[^>]*target\s*=\s*["']?_blank[^>]*>/gi) || []).filter(tag => !/noopener|noreferrer/i.test(attr(tag, "rel") || "")).length;
    const nofollowInternal = internalLinks.filter(l => !l.follow).length;
    const insecureLinks = https ? links.filter(l => l.href.startsWith("http://")).length : 0;
    const legacyPlugins = /<(object|embed|applet)\b[^>]*(\.swf|flash|java)/i.test(html);
    const insecureForms = https ? (html.match(/<form\b[^>]*action\s*=\s*["']?http:\/\//gi) || []).length : 0;
    const fields = [...html.matchAll(/<(input|select|textarea)\b[^>]*>/gi)].map(m => m[0]).filter(tag => !/type\s*=\s*["']?(hidden|submit|button|reset|image)\b/i.test(tag));
    const labelledIds = new Set([...html.matchAll(/<label\b[^>]*\sfor\s*=\s*["']?([^"'\s>]+)/gi)].map(m => m[1]));
    const wrappingLabels = (html.match(/<label\b(?![^>]*\sfor\s*=)[^>]*>/gi) || []).length;
    const unlabeled = Math.max(0, fields.filter(tag => {
      const id = attr(tag, "id");
      return !(id && labelledIds.has(id)) && !attr(tag, "aria-label") && !attr(tag, "aria-labelledby") && !attr(tag, "title");
    }).length - wrappingLabels);
    const unnamedButtons = [...html.matchAll(/<button\b([^>]*)>([\s\S]*?)<\/button\s*>/gi)]
      .filter(m => !plain(m[2]) && !attr(m[0], "aria-label") && !attr(m[0], "aria-labelledby") && !attr(m[0], "title") && !/\balt\s*=\s*["'][^"']+|aria-label\s*=|<title\b/i.test(m[2])).length;
    const idCounts = new Map<string, number>();
    for (const m of html.matchAll(/\sid\s*=\s*["']([^"']+)["']/gi)) idCounts.set(m[1], (idCounts.get(m[1]) || 0) + 1);
    const duplicateIds = [...idCounts].filter(([, n]) => n > 1).map(([id]) => id);
    const trustPages = (["privacy", "contact", "about", "terms"] as const).filter(kind => links.some(l => l.internal && (new RegExp(kind, "i").test(l.href) || new RegExp(kind, "i").test(l.text))));
    const socialProfiles = [...new Set(links.filter(l => !l.internal).map(l => new URL(l.href).hostname.replace(/^www\./, ""))
      .filter(h => /^(facebook|instagram|linkedin|x|twitter|youtube|pinterest|tiktok|github)\.com$/.test(h)))];
    const appleIcon = /<link\b[^>]*apple-touch-icon/i.test(html);
    const manifest = /<link\b[^>]*rel\s*=\s*["']?manifest/i.test(html);
    const themeColor = metaContent(html, "theme-color");
    const sentences = text.split(/[.!?]+(?:\s|$)/).filter(s => /[\p{L}]/u.test(s)).length || 1;
    const englishWords = words.filter(w => /^[a-z'’-]+[.,;:!?]*$/i.test(w));
    const flesch = (!lang || /^en/i.test(lang)) && englishWords.length >= 100
      ? Math.round(206.835 - 1.015 * (englishWords.length / sentences) - 84.6 * (englishWords.reduce((n, w) => n + syllables(w), 0) / englishWords.length))
      : null;
    const cookies = typeof res.headers.getSetCookie === "function" ? res.headers.getSetCookie() : [];
    const weakCookies = cookies.filter(c => (https && !/;\s*secure/i.test(c)) || !/;\s*samesite/i.test(c)).map(c => c.split("=")[0]);
    const serverHeader = header("server");
    const disclosed = [/\d/.test(serverHeader) ? `Server: ${serverHeader}` : "", header("x-powered-by") ? `X-Powered-By: ${header("x-powered-by")}` : ""].filter(Boolean);
    const cdn = [
      [header("cf-ray"), "Cloudflare"], [header("x-vercel-id"), "Vercel"], [header("x-amz-cf-id"), "CloudFront"],
      [/fastly/i.test(header("x-served-by") + header("via")), "Fastly"], [header("x-akamai-transformed") || /akamai/i.test(serverHeader), "Akamai"],
      [header("x-nf-request-id"), "Netlify"], [/bunnycdn/i.test(serverHeader), "BunnyCDN"],
    ].filter(([hit]) => hit).map(([, name]) => name as string);
    const http3 = /h3/.test(header("alt-svc"));
    const schemaProblems: string[] = [];
    for (const node of schemaNodes) {
      const types = ([] as unknown[]).concat(node["@type"]).filter((t): t is string => typeof t === "string");
      for (const type of types) {
        const missing = (SCHEMA_REQUIRED[type] ?? []).filter(field => !field.split("|").some(f => node[f] !== undefined && node[f] !== ""));
        if (missing.length) schemaProblems.push(`${type}: ${missing.map(f => f.replace("|", " or ")).join(", ")}`);
      }
    }
    const imageSample = [...new Set(images.map(img => absolute(img.src, finalUrl)).filter(u => /^https?:/.test(u)))].slice(0, 8);

    // ── Site-level requests, all at once ──
    const otherHost = finalUrl.hostname.startsWith("www.") ? finalUrl.hostname.slice(4) : `www.${finalUrl.hostname}`;
    const sample = [...new Set([...internalLinks, ...links.filter(l => !l.internal)].map(l => l.href.split("#")[0]))].slice(0, LINK_SAMPLE);
    const [robotsRes, llms, httpVariant, wwwVariant, missingPage, favicon, cert, statuses] = await Promise.all([
      grab(`${origin}/robots.txt`, { maxBytes: 256_000 }),
      grab(`${origin}/llms.txt`, { maxBytes: 64_000 }),
      https ? grab(`http://${finalUrl.host}${finalUrl.pathname}`, { maxBytes: 1 }) : null,
      grab(`${finalUrl.protocol}//${otherHost}/`, { maxBytes: 1 }),
      grab(`${origin}/this-page-should-not-exist-${Math.random().toString(36).slice(2, 10)}`, { maxBytes: 1 }),
      iconTag ? null : grab(`${origin}/favicon.ico`, { maxBytes: 1 }),
      https ? certificate(finalUrl.hostname) : null,
      Promise.all(sample.map(href => linkStatus(href, 6_000))),
    ]);
    const robotsOk = robotsRes && robotsRes.status === 200 && !robotsRes.type.includes("html");
    const robots = parseRobots(robotsOk ? robotsRes.text : "");
    const pagePath = finalUrl.pathname + finalUrl.search;

    const sitemapCandidates = [...new Set([...robots.sitemaps, `${origin}/sitemap.xml`, `${origin}/sitemap_index.xml`])].slice(0, 3);
    let sitemap: { url: string; urls: number; index: boolean; hasPage: boolean; lastmod: number } | null = null;
    for (const candidate of sitemapCandidates) {
      const found = await grab(candidate, { maxBytes: 2_000_000 });
      if (!found || found.status !== 200 || !/<(urlset|sitemapindex)\b/i.test(found.text)) continue;
      const locs = [...found.text.matchAll(/<loc>\s*([^<]+?)\s*<\/loc>/gi)].map(m => decode(m[1]));
      const norm = (u: string) => u.replace(/\/$/, "");
      sitemap = { url: found.url.href, urls: locs.length, index: /<sitemapindex\b/i.test(found.text), hasPage: locs.some(loc => norm(loc) === norm(finalUrl.href)), lastmod: (found.text.match(/<lastmod>/gi) || []).length };
      break;
    }

    const broken = sample.filter((_, i) => { const s = statuses[i]; return typeof s === "number" && (s === 404 || s === 410 || s >= 500); });

    // ── Second wave: files that leak secrets, the share image, heavy images, the canonical target ──
    const canonicalElsewhere = canonical && canonical.href.replace(/\/$/, "") !== finalUrl.href.replace(/\/$/, "") ? canonical.href : null;
    const [gitHead, envFile, securityTxt, ogImage, canonicalStatus, imageProbes, otherCert] = await Promise.all([
      grab(`${origin}/.git/HEAD`, { maxBytes: 512 }),
      grab(`${origin}/.env`, { maxBytes: 4_000 }),
      grab(`${origin}/.well-known/security.txt`, { maxBytes: 8_000 }),
      og.image ? probe(absolute(og.image, finalUrl)) : null,
      canonicalElsewhere ? linkStatus(canonicalElsewhere, 6_000) : null,
      Promise.all(imageSample.map(src => probe(src))),
      // Hosts like Vercel give each hostname its own certificate, so test the other one directly.
      https && wwwVariant ? certificate(otherHost) : null,
    ]);
    const gitExposed = gitHead?.status === 200 && /^(ref:\s|[0-9a-f]{40})/.test(gitHead.text.trim());
    const envExposed = envFile?.status === 200 && !envFile.type.includes("html") && /^[A-Z][A-Z0-9_]*\s*=/m.test(envFile.text);
    const heavyImages = imageSample.filter((_, i) => (imageProbes[i]?.bytes ?? 0) > 200_000);
    const brokenImages = imageSample.filter((_, i) => { const s = imageProbes[i]?.status; return s === 404 || s === 410 || (s ?? 0) >= 500; });
    const blockedAssets = assetUrls.filter(u => !robotsAllows(robots, "Googlebot", new URL(u).pathname));

    // ── Checks ──
    const checks: Check[] = [];
    const add = (category: Category, id: string, title: string, status: Status, value: string, advice: string, impact: Impact = "medium") =>
      checks.push({ id, category, title, status, value, advice, impact });

    // Meta & indexing
    add("meta", "status", "HTTP status", res.status < 300 ? "pass" : "fail", `HTTP ${res.status}`, res.status < 300 ? "The page loads normally." : "Search engines don't index pages that return an error. Fix the page or redirect it.", "high");
    const noindex = /noindex|none/.test(robotsMeta);
    add("meta", "indexable", "Indexable by Google", noindex ? "fail" : "pass", noindex ? `Blocked by "${robotsMeta}"` : "No noindex rule", noindex ? "Remove the noindex robots meta tag or X-Robots-Tag header if this page should appear in Google." : "Nothing on the page stops search engines from indexing it.", "high");
    const googleAllowed = robotsAllows(robots, "Googlebot", pagePath);
    add("meta", "robots-block", "Allowed by robots.txt", googleAllowed ? "pass" : "fail", googleAllowed ? "Googlebot may crawl this URL" : "Googlebot is disallowed", googleAllowed ? "robots.txt lets Google crawl this page." : "A Disallow rule in robots.txt blocks this page. Remove it, or Google can't read the content.", "high");
    add("meta", "title", "Title tag", !title ? "fail" : title.length < 30 || title.length > 60 ? "warn" : "pass", title ? `${title.length} characters: "${short(title)}"` : "Missing",
      !title ? "Add a unique <title> of 30–60 characters with the page's main keyword near the start." : title.length < 30 ? "The title is short. Use 30–60 characters and describe the page more fully." : title.length > 60 ? "Google may cut titles over about 60 characters. Shorten it and keep the keyword first." : "Good length.", "high");
    add("meta", "description", "Meta description", !description ? "fail" : description.length < 70 || description.length > 160 ? "warn" : "pass", description ? `${description.length} characters` : "Missing",
      !description ? "Add a meta description of 70–160 characters. Google often shows it under the title, so write it to earn the click." : description.length < 70 ? "Too short to persuade. Aim for 70–160 characters." : description.length > 160 ? "Google may cut it off. Keep it under 160 characters." : "Good length.");
    add("meta", "canonical", "Canonical URL", canonicals.length > 1 ? "warn" : !canonicalRaw ? "warn" : !canonical ? "fail" : canonical.href.replace(/\/$/, "") !== finalUrl.href.replace(/\/$/, "") ? "warn" : "pass",
      canonicals.length > 1 ? `${canonicals.length} canonical tags` : !canonicalRaw ? "Missing" : canonical ? canonical.href : `Invalid: ${canonicalRaw}`,
      canonicals.length > 1 ? "Keep exactly one canonical tag. With several, Google may ignore them all." : !canonicalRaw ? "Add <link rel=\"canonical\"> pointing to this page's preferred URL to avoid duplicate-content issues." : !canonical ? "The canonical URL is not valid. Use a full absolute URL." : canonical.href.replace(/\/$/, "") !== finalUrl.href.replace(/\/$/, "") ? "The canonical points to a different URL, so Google will index that one instead. Make sure this is intended." : "Points to this page.");
    add("meta", "viewport", "Mobile viewport", viewport.includes("width=device-width") ? "pass" : "fail", viewport || "Missing", viewport.includes("width=device-width") ? "The page is set up for mobile screens." : "Add <meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">. Google indexes the mobile version of your site.", "high");
    add("meta", "lang", "Language declared", lang ? "pass" : "warn", lang || "Missing", lang ? "The <html> tag declares the page language." : "Add a lang attribute, e.g. <html lang=\"en\">, so search engines and screen readers know the language.", "low");
    add("meta", "charset", "Character encoding", charset ? "pass" : "warn", charset ? "Declared" : "Missing", charset ? "Text will display correctly." : "Add <meta charset=\"utf-8\"> at the top of <head>.", "low");
    const doctype = /^\s*(<!--[\s\S]*?-->\s*)*<!doctype html\s*>/i.test(html);
    add("meta", "doctype", "HTML5 doctype", doctype ? "pass" : "warn", doctype ? "<!DOCTYPE html>" : "Missing", "Start the page with <!DOCTYPE html> so browsers use standards mode.", "low");
    add("meta", "sitemap", "XML sitemap", sitemap ? "pass" : "fail", sitemap ? `${sitemap.index ? "Sitemap index" : `${sitemap.urls} URLs`} at ${sitemap.url}` : "Not found", sitemap ? "Search engines can find your pages through the sitemap." : "Create sitemap.xml, list it in robots.txt and submit it in Google Search Console.");
    if (sitemap && !sitemap.index) add("meta", "in-sitemap", "Page listed in sitemap", sitemap.hasPage ? "pass" : "warn", sitemap.hasPage ? "Yes" : "Not listed", sitemap.hasPage ? "This URL is in the sitemap." : "Important pages should be in the sitemap. Add this URL if you want it indexed.", "low");
    add("meta", "robots-txt", "robots.txt file", robotsOk ? "pass" : "warn", robotsOk ? `${robots.groups.length} rule groups, ${robots.sitemaps.length} sitemap links` : "Not found", robotsOk ? (robots.sitemaps.length ? "Present and links to a sitemap." : "Present. Add a Sitemap: line so crawlers find your sitemap.") : "Add /robots.txt with at least a Sitemap: line.", "low");
    if (hreflang.length) add("meta", "hreflang", "Hreflang tags", hreflang.every(code => /^([a-z]{2,3}(-[a-z0-9]{2,4})?|x-default)$/i.test(code)) ? "pass" : "warn", list(hreflang, 6), "Hreflang tells Google which language version to show. Codes must be ISO language (and optional region) codes.", "low");

    // Content
    add("content", "h1", "H1 heading", !h1s.length ? "fail" : h1s.length > 1 ? "warn" : "pass", h1s.length ? `${h1s.length} × "${short(h1s[0].text, 70)}"` : "Missing",
      !h1s.length ? "Add one H1 that states the page's main topic." : h1s.length > 1 ? "Use a single H1 and turn the others into H2s." : "One clear H1.", "high");
    add("content", "heading-order", "Heading structure", !headings.length ? "warn" : skipped.length ? "warn" : "pass", `${headings.length} headings${skipped.length ? `, skips ${list([...new Set(skipped)], 3)}` : ""}`,
      !headings.length ? "Break content up with H2 and H3 headings." : skipped.length ? "Don't skip levels (e.g. H2 straight to H4). A logical outline helps readers, Google and AI answers." : "Headings follow a logical order.", "low");
    add("content", "words", "Content length", words.length < 100 ? "fail" : words.length < 300 ? "warn" : "pass", `${words.length.toLocaleString("en-IN")} words`,
      words.length < 300 ? "Thin pages rarely rank. Add useful, original detail that answers the visitor's question fully." : "Enough content for search engines to understand the topic.");
    const top = keywords[0];
    if (top) add("content", "keywords", "Keyword consistency", top.inTitle ? "pass" : "warn", `Top words: ${keywords.slice(0, 5).map(k => `${k.word} (${k.count})`).join(", ")}`,
      top.inTitle ? "Your most-used word also appears in the title." : `"${top.word}" is the most-used word but isn't in the title. Make sure the title, H1 and content target the same topic.`, "low");
    add("content", "alt", "Image alt text", !images.length ? "info" : noAlt.length ? (noAlt.length / images.length > 0.3 ? "fail" : "warn") : "pass", images.length ? `${noAlt.length} of ${images.length} images missing alt` : "No images",
      noAlt.length ? "Describe each meaningful image in its alt attribute. Use alt=\"\" for decorative ones." : "Every image has an alt attribute.");
    const ratio = html.length ? text.length / html.length : 0;
    add("content", "text-ratio", "Text-to-HTML ratio", ratio < 0.1 ? "warn" : "pass", `${(ratio * 100).toFixed(1)}%`, ratio < 0.1 ? "The page is mostly code. Trim unused markup and inline scripts, or add more real content." : "Healthy balance of content and code.", "low");
    if (deprecated.length) add("content", "deprecated", "Obsolete HTML tags", "warn", list(deprecated.map(t => `<${t}>`)), "Replace obsolete tags with CSS. They signal an outdated page.", "low");

    // Links & URL
    add("links", "internal-links", "Internal links", !internalLinks.length ? "fail" : internalLinks.length < 3 ? "warn" : "pass", `${internalLinks.length} internal, ${links.length - internalLinks.length} external`,
      !internalLinks.length ? "Link to related pages on your site so visitors and crawlers can move around." : internalLinks.length < 3 ? "Add a few more internal links to related pages." : "The page links to other pages on your site.");
    add("links", "broken", "Broken links (sample)", !sample.length ? "info" : broken.length ? "fail" : "pass", sample.length ? `${broken.length} broken of ${sample.length} checked` : "No links",
      broken.length ? `Fix or remove: ${list(broken.map(b => short(b, 60)), 3)}. Run the Link Checker for every link.` : "No broken links in the sample. Use the Link Checker to test every link.");
    add("links", "anchors", "Descriptive anchor text", emptyAnchors.length + genericAnchors.length === 0 ? "pass" : "warn", `${emptyAnchors.length} empty, ${genericAnchors.length} generic ("click here")`,
      emptyAnchors.length + genericAnchors.length ? "Use anchor text that says where the link goes. Give image links alt text." : "Links describe their destination.", "low");
    const urlIssues = [finalUrl.href.length > 100 && "over 100 characters", /_/.test(finalUrl.pathname) && "underscores", /[A-Z]/.test(finalUrl.pathname) && "uppercase letters", [...finalUrl.searchParams.keys()].length > 2 && "many query parameters"].filter(Boolean) as string[];
    add("links", "url", "SEO-friendly URL", urlIssues.length ? "warn" : "pass", urlIssues.length ? list(urlIssues) : finalUrl.pathname, urlIssues.length ? "Use short, lowercase URLs with hyphens between words." : "Short, clean URL.", "low");
    add("links", "redirect", "Redirects", finalUrl.href === pageUrl.href ? "pass" : "info", finalUrl.href === pageUrl.href ? "None" : `${pageUrl.href} → ${finalUrl.href}`, finalUrl.href === pageUrl.href ? "The URL loads directly." : "The URL you entered redirects. Link to the final URL directly to save a hop.", "low");
    const wwwOk = !wwwVariant || wwwVariant.url.hostname === finalUrl.hostname;
    add("links", "www", "www / non-www version", wwwOk ? "pass" : "warn", wwwVariant ? `${otherHost} → ${wwwVariant.url.hostname}` : `${otherHost} doesn't resolve`,
      wwwOk ? "Only one version of the site is served." : `Both ${finalUrl.hostname} and ${otherHost} serve pages. Redirect one to the other with a 301 to avoid duplicates.`);
    add("links", "soft-404", "Error page returns 404", !missingPage ? "info" : missingPage.status === 404 || missingPage.status === 410 ? "pass" : "warn", missingPage ? `Missing pages return HTTP ${missingPage.status}` : "Couldn't test",
      missingPage && missingPage.status !== 404 && missingPage.status !== 410 ? "Pages that don't exist should return a 404 status. Returning 200 (a \"soft 404\") wastes crawl budget." : "Missing pages correctly return 404.", "low");

    // Speed & server
    add("speed", "ttfb", "Server response time", responseMs < 600 ? "pass" : responseMs < 1500 ? "warn" : "fail", `${responseMs.toLocaleString("en-IN")} ms`, responseMs < 600 ? "The server answers quickly." : "Slow servers delay everything else. Use caching, a CDN or faster hosting. Measured from our server, so location adds some time.");
    add("speed", "size", "HTML size", bytes < 200_000 ? "pass" : bytes < 1_000_000 ? "warn" : "fail", kb(bytes), bytes < 200_000 ? "Lightweight HTML." : "Large HTML is slow to download and parse. Remove inline data, unused markup and big inline scripts.", "low");
    const encoding = header("content-encoding");
    add("speed", "compression", "Compression (gzip / Brotli)", encoding ? "pass" : "warn", encoding || "Not compressed", encoding ? "Text is compressed in transit." : "Turn on gzip or Brotli on your server or CDN. It typically cuts HTML size by 70%.");
    add("speed", "cache", "Browser caching header", header("cache-control") ? "pass" : "info", header("cache-control") || "None", "Cache-Control tells browsers and CDNs how long to keep the page.", "low");
    add("speed", "requests", "Scripts and stylesheets", scripts.length > 25 || stylesheets.length > 10 ? "warn" : "pass", `${scripts.length} scripts, ${stylesheets.length} stylesheets`, scripts.length > 25 || stylesheets.length > 10 ? "Many files slow the page. Combine files and remove unused plugins and trackers." : "A reasonable number of files.", "low");
    add("speed", "render-blocking", "Render-blocking scripts", blockingScripts.length > 2 ? "warn" : "pass", `${blockingScripts.length} in <head> without async/defer`, blockingScripts.length > 2 ? "Add defer or async to scripts in <head> so the page can draw before they run." : "Scripts don't block the first paint.", "low");
    if (images.length) {
      add("speed", "img-dimensions", "Image width and height", unsized.length > images.length / 2 ? "warn" : "pass", `${unsized.length} of ${images.length} without width/height`, unsized.length > images.length / 2 ? "Set width and height on images to stop the layout jumping (CLS)." : "Most images reserve their space.", "low");
      add("speed", "img-format", "Modern image formats", legacyImages.length > images.length / 2 ? "warn" : "pass", `${legacyImages.length} JPG/PNG/GIF of ${images.length}`, legacyImages.length > images.length / 2 ? "WebP or AVIF images are often 30–50% smaller than JPG and PNG." : "Images mostly use modern formats.", "low");
      if (images.length > 4) add("speed", "lazy", "Lazy-loaded images", images.some(i => i.lazy) ? "pass" : "warn", `${images.filter(i => i.lazy).length} of ${images.length} lazy`, "Add loading=\"lazy\" to images below the fold so they load only when needed.", "low");
    }

    // Security
    add("security", "https", "HTTPS", https ? "pass" : "fail", https ? "Secure" : "Not secure", https ? "The page uses HTTPS." : "Install an SSL certificate and serve every page over HTTPS. Browsers mark HTTP pages as \"Not secure\".", "high");
    if (https) {
      const forced = httpVariant?.url.protocol === "https:";
      add("security", "http-redirect", "HTTP redirects to HTTPS", !httpVariant ? "info" : forced ? "pass" : "fail", !httpVariant ? "Couldn't test" : forced ? "Yes" : "HTTP version still loads", forced || !httpVariant ? "Visitors who type http:// are sent to the secure site." : "Add a 301 redirect from http:// to https:// for every page.", "high");
      add("security", "ssl", "SSL certificate", !cert ? "warn" : !cert.authorized ? "fail" : cert.daysLeft < 7 ? "fail" : cert.daysLeft < 21 ? "warn" : "pass",
        cert ? `${cert.authorized ? "Valid" : `Invalid (${cert.error})`}, expires ${cert.validTo} (${cert.daysLeft} days)${cert.issuer ? `, ${cert.issuer}` : ""}` : "Couldn't read the certificate",
        cert && cert.authorized && cert.daysLeft >= 21 ? "The certificate is valid. Make sure it renews automatically." : "Renew or fix the certificate. An invalid or expired one shows a full-page browser warning.", "high");
      add("security", "mixed", "Mixed content", mixed.length ? "fail" : "pass", mixed.length ? `${mixed.length} insecure resources` : "None", mixed.length ? `Load these over https://: ${list(mixed.map(m => short(m, 60)), 2)}` : "All resources load over HTTPS.");
      add("security", "hsts", "HSTS header", header("strict-transport-security") ? "pass" : "warn", header("strict-transport-security") || "Missing", "Strict-Transport-Security makes browsers always use HTTPS for your site.", "low");
    }
    const secHeaders = [
      ["X-Content-Type-Options", !!header("x-content-type-options")],
      ["Clickjacking protection", !!header("x-frame-options") || /frame-ancestors/i.test(header("content-security-policy"))],
      ["Content-Security-Policy", !!header("content-security-policy")],
      ["Referrer-Policy", !!header("referrer-policy") || !!metaContent(html, "referrer")],
    ] as const;
    const missingSec = secHeaders.filter(([, ok]) => !ok).map(([name]) => name);
    add("security", "headers", "Security headers", missingSec.length === 0 ? "pass" : missingSec.length <= 2 ? "warn" : "fail", missingSec.length ? `Missing: ${missingSec.join(", ")}` : "All present", missingSec.length ? "Add these response headers in your server or CDN to protect visitors from common attacks." : "Good security headers.", "low");

    // Social & schema
    const ogMissing = (["title", "description", "image"] as const).filter(k => !og[k]);
    add("social", "og", "Open Graph tags", !ogMissing.length ? "pass" : ogMissing.length === 3 ? "fail" : "warn", ogMissing.length ? `Missing og:${ogMissing.join(", og:")}` : "og:title, og:description, og:image",
      ogMissing.length ? "Add Open Graph tags so links shared on WhatsApp, Facebook and LinkedIn show a title, text and image." : "Shared links will show a rich preview.");
    add("social", "twitter", "X (Twitter) card", twitterCard ? "pass" : "warn", twitterCard || "Missing", twitterCard ? "Links shared on X get a card." : "Add <meta name=\"twitter:card\" content=\"summary_large_image\">.", "low");
    add("social", "schema", "Structured data", invalidJsonLd ? "fail" : schemaTypes.size ? "pass" : "warn", invalidJsonLd ? `${invalidJsonLd} invalid JSON-LD block${invalidJsonLd > 1 ? "s" : ""}` : schemaTypes.size ? list([...schemaTypes], 6) : "None",
      invalidJsonLd ? "Fix the JSON syntax. Google ignores invalid structured data." : schemaTypes.size ? "Structured data found. Test it with Google's Rich Results Test." : "Add JSON-LD (Organization, Article, Product, FAQ…) to qualify for rich results.");
    add("social", "favicon", "Favicon", iconTag || (favicon && favicon.status === 200) ? "pass" : "warn", iconTag ? "Declared in <head>" : favicon?.status === 200 ? "/favicon.ico" : "Missing", "Google shows your favicon next to your result on mobile. Add a square icon of at least 48×48 px.", "low");
    add("social", "analytics", "Analytics installed", analytics.length ? "pass" : "info", analytics.length ? analytics.join(", ") : "None detected", analytics.length ? "You're measuring traffic." : "Install Google Analytics or a privacy-friendly alternative to measure visitors.", "low");

    // AI search
    const blockedSearch = AI_SEARCH_BOTS.filter(bot => !robotsAllows(robots, bot, pagePath));
    const blockedTraining = AI_TRAINING_BOTS.filter(bot => !robotsAllows(robots, bot, "/"));
    add("ai", "ai-search-bots", "AI search crawlers allowed", blockedSearch.length ? "fail" : "pass", blockedSearch.length ? `Blocked: ${blockedSearch.join(", ")}` : "ChatGPT, Perplexity and Claude search can read this page",
      blockedSearch.length ? "These bots fetch pages to cite in AI answers. Allow them in robots.txt if you want to appear in ChatGPT, Perplexity or Claude." : "AI answer engines can read and cite this page.", "high");
    add("ai", "ai-training-bots", "AI training crawlers", "info", blockedTraining.length ? `Blocked: ${blockedTraining.join(", ")}` : "All allowed", "Training bots (GPTBot, ClaudeBot, Google-Extended…) collect data to train models. Blocking them is your choice and doesn't affect Google rankings.", "low");
    const rawWords = words.length;
    add("ai", "no-js", "Content readable without JavaScript", rawWords >= 150 ? "pass" : "warn", `${rawWords} words in the raw HTML`, rawWords >= 150 ? "Most AI crawlers don't run JavaScript. Your content is in the HTML, so they can read it." : "Little text is in the raw HTML. If content loads with JavaScript, most AI crawlers can't see it. Use server-side rendering.", "high");
    const llmsOk = llms && llms.status === 200 && !llms.type.includes("html") && llms.text.trim().startsWith("#");
    add("ai", "llms", "llms.txt (optional)", llmsOk ? "pass" : "info", llmsOk ? `${origin}/llms.txt` : "Not found", llmsOk ? "You give AI tools a summary of your site." : "llms.txt is a proposed file that summarises your site for AI tools. It's optional and not a confirmed ranking signal.", "low");
    const entity = [...schemaTypes].some(t => /Organization|LocalBusiness|Person|WebSite|Corporation/.test(t));
    add("ai", "entity", "Brand entity markup", entity ? "pass" : "warn", entity ? "Organization or Person schema found" : "None", entity ? "AI systems can tie this site to a known brand or author." : "Add Organization (or Person) JSON-LD with your name, logo and social profiles so AI systems recognise your brand.");
    const answerFormat = headings.some(h => h.level >= 2 && /\?$/.test(h.text)) || /<(ol|ul|table)\b/i.test(html) || schemaTypes.has("FAQPage");
    add("ai", "answer-format", "Answer-friendly formatting", answerFormat ? "pass" : "warn", answerFormat ? "Question headings, lists or tables found" : "None", answerFormat ? "Clear questions, lists and tables are easy for AI answers to quote." : "Add question-style H2s with short direct answers, lists or tables. AI answers quote well-structured passages.", "low");


    // ── Deeper checks ──
    // Meta & indexing
    if (titleTags > 1) add("meta", "title-dup", "Single title tag", "fail", `${titleTags} <title> tags`, "Keep exactly one <title>. With several, Google picks one at random or rewrites it.", "medium");
    if (descriptionTags > 1) add("meta", "description-dup", "Single meta description", "warn", `${descriptionTags} description tags`, "Keep one meta description per page.", "low");
    add("meta", "page-nofollow", "Links followed by crawlers", pageNofollow ? "warn" : "pass", pageNofollow ? `Robots rule "${robotsMeta}"` : "No page-wide nofollow", pageNofollow ? "A page-level nofollow stops Google following every link here, including your internal links. Remove it unless intended." : "Search engines can follow the links on this page.", "medium");
    if (metaRefresh) add("meta", "meta-refresh", "No meta refresh redirect", "warn", short(attr(metaRefresh, "content") || "meta refresh", 60), "Replace the meta refresh with a server-side 301 redirect. Meta refreshes are slow and pass signals less reliably.", "medium");
    add("meta", "redirect-hops", "Redirect chain", page.hops <= 1 ? "pass" : page.hops <= 2 ? "warn" : "fail", page.hops ? `${page.hops} redirect${page.hops > 1 ? "s" : ""} before the page` : "No redirects", page.hops > 1 ? "Each extra hop slows the page and leaks link signals. Point links and redirects straight at the final URL." : "Short or no redirect chain.", "low");
    if (canonicalElsewhere) add("meta", "canonical-target", "Canonical target works", canonicalStatus === null ? "info" : canonicalStatus < 400 ? "pass" : "fail", canonicalStatus === null ? `Couldn't reach ${short(canonicalElsewhere, 60)}` : `HTTP ${canonicalStatus}`, canonicalStatus !== null && canonicalStatus >= 400 ? "The canonical URL returns an error, so Google may ignore it. Point it at a working page." : "The canonical URL loads.", "medium");
    if (og.url && canonical) add("meta", "og-canonical", "og:url matches canonical", og.url.replace(/\/$/, "") === canonical.href.replace(/\/$/, "") ? "pass" : "warn", short(og.url, 70), "Make og:url the same as the canonical URL so shares and search agree on one address.", "low");
    if (metaKeywords) add("meta", "meta-keywords", "Meta keywords tag", "info", short(metaKeywords, 70), "Google ignores the meta keywords tag, and it shows competitors your targets. You can remove it.", "low");
    if (blockedAssets.length) add("meta", "robots-assets", "CSS and JS crawlable", "fail", `${blockedAssets.length} file${blockedAssets.length === 1 ? "" : "s"} blocked: ${list(blockedAssets.map(u => new URL(u).pathname), 2)}`, "robots.txt blocks files Google needs to render the page. Allow your CSS and JavaScript.", "high");
    else if (assetUrls.length) add("meta", "robots-assets", "CSS and JS crawlable", "pass", `${assetUrls.length} file${assetUrls.length === 1 ? "" : "s"} allowed`, "Google can load your CSS and JavaScript to render the page.", "high");
    if (sitemap && !sitemap.index) add("meta", "sitemap-lastmod", "Sitemap lastmod dates", sitemap.lastmod >= sitemap.urls * 0.8 ? "pass" : "warn", `${sitemap.lastmod} of ${sitemap.urls} URLs dated`, "Accurate <lastmod> dates help Google recrawl the pages that changed.", "low");
    if (sitemap && sitemap.urls > 50_000) add("meta", "sitemap-size", "Sitemap size", "fail", `${sitemap.urls.toLocaleString("en-IN")} URLs`, "A sitemap can hold at most 50,000 URLs. Split it and use a sitemap index.", "medium");

    // Content
    if (lorem) add("content", "lorem", "No placeholder text", "fail", "Lorem ipsum found", "Replace placeholder text with real content before the page is indexed.", "high");
    if (emptyHeadings) add("content", "empty-headings", "No empty headings", "warn", `${emptyHeadings} empty heading${emptyHeadings > 1 ? "s" : ""}`, "Remove empty heading tags or give them text. Screen readers announce them.", "low");
    if (longH1) add("content", "h1-length", "H1 length", "warn", `${longH1.text.length} characters`, "Keep the H1 short and focused, ideally under 70 characters.", "low");
    if (flesch !== null) add("content", "readability", "Readability", flesch >= 50 ? "pass" : flesch >= 30 ? "warn" : "fail", `Flesch score ${flesch} (${flesch >= 60 ? "easy" : flesch >= 50 ? "fairly easy" : flesch >= 30 ? "difficult" : "very difficult"})`, flesch >= 50 ? "Easy to read for most visitors." : "Use shorter sentences and simpler words. Aim for a Flesch score above 50 for general audiences.", "low");
    add("content", "trust-pages", "Trust pages linked", trustPages.length >= 3 ? "pass" : trustPages.length ? "warn" : "fail", trustPages.length ? `Links to ${trustPages.join(", ")}` : "None found", trustPages.length >= 3 ? "Visitors and Google can find who runs the site and how to reach you." : `Link to your ${(["privacy", "contact", "about", "terms"] as const).filter(k => !trustPages.includes(k)).join(", ")} page${trustPages.length === 3 ? "" : "s"}. They're key trust (E-E-A-T) signals.`, "medium");
    if (legacyPlugins) add("content", "plugins", "No Flash or Java", "fail", "Plugin content found", "Browsers no longer run Flash or Java. Replace that content with HTML.", "medium");

    // Links & URL
    add("links", "link-count", "Number of links", links.length > 300 ? "warn" : "pass", `${links.length} links`, links.length > 300 ? "Over 300 links dilutes the value each one passes. Trim navigation and footers." : "A reasonable number of links.", "low");
    if (nofollowInternal) add("links", "nofollow-internal", "Internal links followed", "warn", `${nofollowInternal} internal nofollow links`, "Don't nofollow your own pages. It stops link value flowing through your site.", "medium");
    if (insecureLinks) add("links", "http-links", "Secure outgoing links", "warn", `${insecureLinks} links to http:// pages`, "Link to the https:// version of pages where it exists.", "low");
    if (blankNoOpener) add("links", "noopener", "Safe new-tab links", "info", `${blankNoOpener} target="_blank" links without rel="noopener"`, "Add rel=\"noopener\" to links that open a new tab. Modern browsers do this by default, older ones don't.", "low");

    // Speed & server
    add("speed", "dom-size", "DOM size", domNodes <= 1500 ? "pass" : domNodes <= 3000 ? "warn" : "fail", `${domNodes.toLocaleString("en-IN")} elements`, domNodes > 1500 ? "A large DOM slows rendering and interaction. Simplify the layout and remove hidden markup." : "A lean page structure.", "low");
    const inlineBytes = inlineScriptBytes + inlineStyleBytes;
    add("speed", "inline-code", "Inline code weight", inlineBytes < 50_000 ? "pass" : inlineBytes < 150_000 ? "warn" : "fail", `${kb(inlineScriptBytes)} inline JS, ${kb(inlineStyleBytes)} inline CSS`, inlineBytes >= 50_000 ? "Large inline scripts and styles can't be cached. Move them into external files." : "Little inline code.", "low");
    add("speed", "third-party", "Third-party scripts", thirdPartyHosts.length <= 5 ? "pass" : thirdPartyHosts.length <= 10 ? "warn" : "fail", thirdPartyHosts.length ? `${thirdPartyHosts.length} hosts: ${list(thirdPartyHosts, 3)}` : "None", thirdPartyHosts.length > 5 ? "Every third-party script adds DNS lookups and blocking time. Remove tags you don't use." : "Few outside scripts.", "low");
    if (imageSample.length) {
      add("speed", "img-weight", "Image file sizes", heavyImages.length ? "warn" : "pass", heavyImages.length ? `${heavyImages.length} of ${imageSample.length} sampled images over 200 KB` : `${imageSample.length} images sampled, all under 200 KB`, heavyImages.length ? `Compress or resize: ${list(heavyImages.map(u => short(new URL(u).pathname, 40)), 2)}.` : "Images are a sensible size.", "medium");
      if (brokenImages.length) add("speed", "img-broken", "Broken images", "fail", `${brokenImages.length} of ${imageSample.length} sampled images fail to load`, `Fix or remove: ${list(brokenImages.map(u => short(u, 50)), 2)}.`, "medium");
      add("speed", "lcp-lazy", "Main image loads first", lcpLazy ? "warn" : "pass", lcpLazy ? "First image is lazy-loaded" : "First image loads eagerly", lcpLazy ? "Don't lazy-load the first (hero) image. It delays Largest Contentful Paint. Add fetchpriority=\"high\" instead." : "The first image isn't delayed.", "medium");
      add("speed", "srcset", "Responsive images", srcsetImages ? "pass" : images.length > 2 ? "warn" : "info", `${srcsetImages} of ${images.length} images use srcset or <picture>`, "Serve smaller images to phones with srcset or <picture>.", "low");
    }
    if (thirdPartyHosts.length) add("speed", "preconnect", "Preconnect hints", preconnects ? "pass" : "info", `${preconnects} preconnect/dns-prefetch hints`, "Add <link rel=\"preconnect\"> for key third-party hosts, such as your font or analytics domain.", "low");
    add("speed", "cdn", "CDN", cdn.length ? "pass" : "info", cdn.length ? cdn.join(", ") : "None detected", cdn.length ? "Content is served from a CDN close to visitors." : "A CDN serves your site from servers near each visitor. Cloudflare has a free plan.", "low");
    add("speed", "http3", "HTTP/3 support", http3 ? "pass" : "info", http3 ? "Advertised (alt-svc)" : "Not advertised", "HTTP/3 speeds up loading on mobile networks. Most CDNs can switch it on.", "low");

    // Security
    add("security", "git-exposed", "Source code not exposed", gitExposed ? "fail" : "pass", gitExposed ? "/.git/ is public" : "/.git/ is not public", gitExposed ? "Anyone can download your source code and history. Block /.git/ on the server immediately." : "Your git folder is not reachable.", "high");
    add("security", "env-exposed", "Secrets file not exposed", envExposed ? "fail" : "pass", envExposed ? "/.env is public" : "/.env is not public", envExposed ? "Your .env file is downloadable and may contain passwords and API keys. Block it and rotate every secret in it now." : "No .env file is reachable.", "high");
    if (cert) {
      const tlsOk = cert.protocol === "TLSv1.3" || cert.protocol === "TLSv1.2";
      add("security", "tls", "Modern TLS version", tlsOk ? "pass" : "fail", cert.protocol ?? "Unknown", tlsOk ? "The connection uses a modern TLS version." : "Turn off TLS 1.0 and 1.1 on the server. Browsers reject them.", "medium");
      if (otherCert) add("security", "cert-hosts", "Certificate covers www and non-www", otherCert.authorized ? "pass" : "fail", otherCert.authorized ? `${finalUrl.hostname} and ${otherHost} both have valid certificates` : `${otherHost}: ${otherCert.error ?? "invalid certificate"}`, otherCert.authorized ? "Both versions of the domain are secure." : `Visitors typing ${otherHost} get a security warning. Add it to your SSL certificate.`, "medium");
    }
    if (disclosed.length) add("security", "server-version", "Server version hidden", "warn", disclosed.join(", "), "Hide software versions in response headers. They tell attackers which exploits to try.", "low");
    if (cookies.length) add("security", "cookies", "Secure cookies", weakCookies.length ? "warn" : "pass", weakCookies.length ? `${weakCookies.length} cookie${weakCookies.length === 1 ? "" : "s"} without Secure or SameSite: ${list(weakCookies, 3)}` : `${cookies.length} cookies set securely`, weakCookies.length ? "Set cookies with Secure, HttpOnly and SameSite flags." : "Cookies use Secure and SameSite.", "low");
    if (insecureForms) add("security", "forms", "Forms submit securely", "fail", `${insecureForms} forms post to http://`, "Forms must submit to https:// URLs, or browsers warn visitors and data travels unencrypted.", "high");
    add("security", "security-txt", "security.txt", securityTxt?.status === 200 && /contact:/i.test(securityTxt.text) ? "pass" : "info", securityTxt?.status === 200 ? "/.well-known/security.txt" : "Not found", "A security.txt file tells researchers how to report vulnerabilities to you.", "low");

    // Social & schema
    if (og.image) add("social", "og-image-loads", "Share image loads", !ogImage ? "warn" : ogImage.status < 400 && ogImage.type.startsWith("image/") ? "pass" : "fail", ogImage ? `HTTP ${ogImage.status}${ogImage.type ? `, ${ogImage.type.split(";")[0]}` : ""}${ogImage.bytes ? `, ${kb(ogImage.bytes)}` : ""}` : "Couldn't reach it", ogImage && ogImage.status < 400 && ogImage.type.startsWith("image/") ? "Your share image loads. Use 1200×630 px for the best previews." : "The og:image doesn't load as an image, so shared links show no picture. Fix the URL.", "medium");
    if (schemaTypes.size && !invalidJsonLd) add("social", "schema-fields", "Structured data complete", schemaProblems.length ? "warn" : "pass", schemaProblems.length ? `Missing ${list(schemaProblems, 2)}` : "Required fields present", schemaProblems.length ? "Add the missing fields. Without them, Google won't show rich results for this markup." : "Your markup has the fields Google needs for rich results.", "medium");
    add("social", "social-profiles", "Social profiles linked", socialProfiles.length ? "pass" : "info", socialProfiles.length ? list(socialProfiles, 4) : "None", "Link to your social profiles, and list them in Organization sameAs, so Google and AI connect them to your brand.", "low");
    add("social", "app-icons", "App icons and theme", appleIcon && manifest ? "pass" : "info", [appleIcon ? "apple-touch-icon" : "", manifest ? "web manifest" : "", themeColor ? "theme-color" : ""].filter(Boolean).join(", ") || "None", "Add an apple-touch-icon, a web manifest and a theme-color for a polished look when people save your site to their phone.", "low");

    // Accessibility
    add("a11y", "a11y-zoom", "Zooming allowed", zoomBlocked ? "fail" : "pass", zoomBlocked ? viewport : "Pinch-zoom works", zoomBlocked ? "Remove user-scalable=no and maximum-scale=1 from the viewport. People with low vision need to zoom." : "Visitors can zoom the page.", "medium");
    add("a11y", "a11y-labels", "Form fields labelled", !fields.length ? "info" : unlabeled ? "warn" : "pass", fields.length ? `${unlabeled} of ${fields.length} fields without a label` : "No form fields", unlabeled ? "Give every input a <label> or aria-label so screen readers can announce it." : "Form fields have labels.", "medium");
    add("a11y", "a11y-buttons", "Buttons have names", unnamedButtons ? "warn" : "pass", unnamedButtons ? `${unnamedButtons} button${unnamedButtons === 1 ? "" : "s"} without text or aria-label` : "All buttons named", unnamedButtons ? "Icon-only buttons need an aria-label describing what they do." : "Every button has an accessible name.", "medium");
    if (iframes.length) add("a11y", "a11y-iframes", "Frames have titles", untitledIframes ? "warn" : "pass", `${untitledIframes} of ${iframes.length} iframes without a title`, "Give each iframe a title describing its content.", "low");
    add("a11y", "a11y-ids", "Unique element IDs", duplicateIds.length ? "warn" : "pass", duplicateIds.length ? `${duplicateIds.length} duplicate IDs: ${list(duplicateIds, 3)}` : "All IDs unique", duplicateIds.length ? "Duplicate IDs break form labels and ARIA references. Make each ID unique." : "No duplicate IDs.", "low");

    // AI search
    if (noai) add("ai", "noai", "AI use allowed", "info", `Robots rule "${robotsMeta}"`, "noai / noimageai asks AI tools not to use this page. Some respect it; it doesn't affect Google rankings.", "low");

    // ── Scores ──
    const score = (items: Check[]) => {
      const scored = items.filter(c => c.status !== "info");
      const total = scored.reduce((sum, c) => sum + WEIGHT[c.impact], 0);
      return total ? Math.round(scored.reduce((sum, c) => sum + WEIGHT[c.impact] * POINTS[c.status], 0) / total * 100) : 100;
    };
    // Two focused areas made from existing checks: crawling/indexing (from Meta) and images (from Content and Speed).
    const CRAWL = new Set(["robots-txt", "robots-block", "robots-assets", "sitemap", "sitemap-lastmod", "sitemap-size", "in-sitemap", "status", "redirect-hops", "indexable", "page-nofollow", "meta-refresh", "canonical-target"]);
    const IMAGES = new Set(["alt", "img-broken", "img-dimensions", "img-format", "img-weight", "lazy", "lcp-lazy"]);
    for (const c of checks) { if (CRAWL.has(c.id)) c.category = "crawl"; else if (IMAGES.has(c.id)) c.category = "images"; }
    const categories = (Object.keys(CATEGORIES) as Category[]).map(key => {
      const items = checks.filter(c => c.category === key);
      return { key, name: CATEGORIES[key], score: score(items), passed: items.filter(c => c.status === "pass").length, issues: items.filter(c => c.status === "warn" || c.status === "fail").length };
    });

    // Teaser for guests: the scores and the top issues only, never the full list of checks.
    const rank = { high: 0, medium: 1, low: 2 };
    const topIssues = checks.filter(c => c.status === "fail" || c.status === "warn")
      .sort((a, b) => rank[a.impact] - rank[b.impact] || (a.status === "fail" ? -1 : 1)).slice(0, 3);

    // The admin's weekly re-audits are not customer use.
    if (!user || !isAdmin(user)) await logToolUse(request, "site-audit", pageUrl.href, user);
    return Response.json({
      teaser,
      hiddenChecks: teaser ? checks.length - topIssues.length : 0,
      url: pageUrl.href,
      finalUrl: finalUrl.href,
      httpStatus: res.status,
      checkedAt: new Date().toISOString(),
      usage,
      score: score(checks),
      counts: { pass: checks.filter(c => c.status === "pass").length, warn: checks.filter(c => c.status === "warn").length, fail: checks.filter(c => c.status === "fail").length, info: checks.filter(c => c.status === "info").length },
      categories,
      checks: teaser ? topIssues : checks,
      page: {
        title, description, lang, canonical: canonical?.href ?? null, responseMs, bytes, words: words.length,
        favicon: absolute(iconTag ? attr(iconTag, "href") || "/favicon.ico" : "/favicon.ico", finalUrl),
        og: { ...og, image: og.image ? absolute(og.image, finalUrl) : "" },
        headings: teaser ? [] : headings.slice(0, 80),
        keywords: teaser ? [] : keywords,
        links: { total: links.length, internal: internalLinks.length, external: links.length - internalLinks.length, nofollow: links.filter(l => !l.follow).length },
        images: { total: images.length, missingAlt: noAlt.length },
        schemaTypes: [...schemaTypes],
        // What the site is built with (same signatures as the Chrome extension).
        // Each AI crawler: may it read this page? (search bots fetch pages to quote; training bots collect data)
        ai: {
          llms: llmsOk,
          robotsFound: robotsOk,
          bots: [
            ...["OAI-SearchBot", "ChatGPT-User", "PerplexityBot", "Claude-SearchBot", "Claude-User", "Googlebot", "Bingbot"].map(agent => ({ agent, kind: "search", allowed: robotsAllows(robots, agent, pagePath) })),
            ...AI_TRAINING_BOTS.map(agent => ({ agent, kind: "training", allowed: robotsAllows(robots, agent, "/") })),
          ],
        },
        // Standard pages linked from this page (path first; short link text as a fallback), as in the Chrome extension.
        standardPages: (() => {
          const PAGES: Record<string, RegExp> = { about: /about|who-we-are|our-story|company/, contact: /contact|get-in-touch/, privacy: /privacy/, terms: /terms|conditions|\btos\b/,
            refund: /refund|return|cancell?ation/, shipping: /shipping|delivery-policy/, disclaimer: /disclaimer/, cookies: /cookie/, faq: /\bfaqs?\b|frequently/, blog: /\/blog|\/news|\/articles/ };
          const path = (h: string) => h.toLowerCase().replace(/^https?:\/\/[^/]+/, "").replace(/[?#].*/, "");
          return Object.fromEntries(Object.entries(PAGES).map(([k, re]) => [k, (internalLinks.find(l => re.test(path(l.href))) || internalLinks.find(l => l.text.length <= 30 && re.test(l.text.toLowerCase())))?.href ?? ""]));
        })(),
        hreflang,
        tech: detectTech(html, Object.fromEntries(res.headers.entries()), (res.headers.getSetCookie?.() ?? []).map(c => c.split("=")[0].trim())),
      },
    });
  } catch (cause) {
    return fail(cause);
  }
}
