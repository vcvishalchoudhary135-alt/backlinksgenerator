import { fail, HttpError } from "../../../../lib/server/supabase-admin";
import { parseUserUrl, readText, registrableDomain, safeFetch } from "../../../../lib/server/web";

// Lists every link on one page: internal or external, follow type and anchor text,
// and optionally whether each link target still works.
export const maxDuration = 60;

const MAX_LINKS = 1000;
const MAX_STATUS_CHECKS = 150;
const STATUS_CONCURRENCY = 10;

// Broken means the server answered "gone" or failed. Blocks (401/403/429), timeouts and
// non-standard ports only mean we couldn't verify, so they're reported separately.
const isBroken = (status?: number | null) => typeof status === "number" && (status === 404 || status === 410 || status >= 500);
const isUnverified = (status?: number | null) => status === null || (typeof status === "number" && status >= 400 && !isBroken(status));

type Link = {
  href: string;
  text: string;
  type: "internal" | "external";
  rel: string[];
  follow: boolean;
  status?: number | null;
};

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
const decode = (text: string) => text
  .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
  .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(Number(dec)))
  .replace(/&([a-z]+);/gi, (match, name) => ENTITIES[name.toLowerCase()] ?? match);
const plain = (html: string) => decode(html.replace(/<[^>]*>/g, " ")).replace(/\s+/g, " ").trim();
const attr = (tag: string, name: string) =>
  tag.match(new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, "i"))?.slice(1).find(v => v !== undefined);

function metaContent(html: string, name: string) {
  for (const tag of html.match(/<meta\b[^>]*>/gi) || []) {
    if (attr(tag, "name")?.toLowerCase() === name) return attr(tag, "content") ?? "";
  }
  return "";
}

// Image-only links have no text, so fall back to the image's alt text.
function anchorText(inner: string) {
  const text = plain(inner);
  if (text) return text.slice(0, 200);
  const alt = inner.match(/<img\b[^>]*>/i)?.[0];
  const altText = alt ? attr(alt, "alt") : "";
  return altText ? `[image] ${decode(altText).trim()}`.slice(0, 200) : "";
}

async function linkStatus(href: string) {
  const url = new URL(href);
  try {
    let { res } = await safeFetch(url, { method: "HEAD", timeoutMs: 8_000 });
    // Plenty of servers refuse HEAD; ask again with GET before calling the link broken.
    if (res.status === 405 || res.status === 403 || res.status === 501 || res.status === 400) {
      ({ res } = await safeFetch(url, { timeoutMs: 8_000 }));
      res.body?.cancel().catch(() => {});
    }
    return res.status;
  } catch {
    return null;
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const pageUrl = parseUserUrl(String(body.url ?? "").slice(0, 2000));
    const checkStatus = body.checkStatus === true;

    let page;
    try {
      page = await safeFetch(pageUrl);
    } catch (cause) {
      if (cause instanceof HttpError) throw cause;
      throw new HttpError(422, "Couldn't load that page. The site may be down, slow or blocking automated visits.");
    }
    const { res, url: finalUrl } = page;
    if (!(res.headers.get("content-type") || "text/html").includes("html")) {
      res.body?.cancel().catch(() => {});
      throw new HttpError(422, `That URL isn't a web page (HTTP ${res.status}, ${res.headers.get("content-type")}).`);
    }
    const html = await readText(res);

    const baseHref = attr(html.match(/<base\b[^>]*>/i)?.[0] ?? "", "href");
    let base = finalUrl;
    try { if (baseHref) base = new URL(decode(baseHref), finalUrl); } catch { /* keep page URL */ }

    const robots = [metaContent(html, "robots"), metaContent(html, "googlebot"), res.headers.get("x-robots-tag") || ""].join(",").toLowerCase();
    const pageNofollow = /nofollow|none/.test(robots);
    const site = registrableDomain(finalUrl.hostname);

    const links: Link[] = [];
    let skipped = 0;
    for (const match of html.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a\s*>/gi)) {
      const raw = attr(match[0], "href");
      if (!raw) continue;
      const href = decode(raw).trim();
      if (!href || /^(#|javascript:|mailto:|tel:|sms:|data:)/i.test(href)) { skipped++; continue; }
      let target: URL;
      try { target = new URL(href, base); } catch { skipped++; continue; }
      if (!/^https?:$/.test(target.protocol)) { skipped++; continue; }
      const rel = (attr(match[1], "rel") || "").toLowerCase().split(/\s+/).filter(Boolean);
      links.push({
        href: target.href,
        text: anchorText(match[2]),
        type: registrableDomain(target.hostname) === site ? "internal" : "external",
        rel: rel.filter(r => ["nofollow", "sponsored", "ugc", "noopener", "noreferrer"].includes(r)),
        follow: !pageNofollow && !rel.some(r => r === "nofollow" || r === "sponsored" || r === "ugc"),
      });
      if (links.length >= MAX_LINKS) break;
    }

    let statusChecked = 0;
    if (checkStatus) {
      const unique = [...new Set(links.map(link => link.href.split("#")[0]))].slice(0, MAX_STATUS_CHECKS);
      const statuses = new Map<string, number | null>();
      let next = 0;
      await Promise.all(Array.from({ length: STATUS_CONCURRENCY }, async () => {
        while (next < unique.length) {
          const href = unique[next++];
          statuses.set(href, await linkStatus(href));
        }
      }));
      statusChecked = unique.length;
      for (const link of links) {
        const key = link.href.split("#")[0];
        if (statuses.has(key)) link.status = statuses.get(key);
      }
    }

    const count = (test: (link: Link) => boolean) => links.filter(test).length;
    return Response.json({
      url: pageUrl.href,
      finalUrl: finalUrl.href,
      httpStatus: res.status,
      title: plain(html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? "").slice(0, 300),
      canonical: attr(html.match(/<link\b[^>]*rel\s*=\s*["']?canonical[^>]*>/i)?.[0] ?? "", "href") ?? null,
      robots: robots.replace(/^,+|,+$/g, "") || null,
      pageNofollow,
      truncated: links.length >= MAX_LINKS,
      statusChecked,
      summary: {
        total: links.length,
        internal: count(l => l.type === "internal"),
        external: count(l => l.type === "external"),
        dofollow: count(l => l.follow),
        nofollow: count(l => !l.follow),
        externalDofollow: count(l => l.type === "external" && l.follow),
        broken: count(l => isBroken(l.status)),
        unverified: count(l => isUnverified(l.status)),
        uniqueExternalDomains: new Set(links.filter(l => l.type === "external").map(l => registrableDomain(new URL(l.href).hostname))).size,
        skipped,
      },
      links,
    });
  } catch (cause) {
    return fail(cause);
  }
}
