// Lightweight HTML reading for the free SEO tools. Regex-based on purpose: pages are
// fetched raw (no JavaScript runs), and we only need tags, attributes and visible text.

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };

export const decode = (text: string) => text
  .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
  .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(Number(dec)))
  .replace(/&([a-z]+);/gi, (match, name) => ENTITIES[name.toLowerCase()] ?? match);

export const plain = (html: string) => decode(html.replace(/<[^>]*>/g, " ")).replace(/\s+/g, " ").trim();

export const attr = (tag: string, name: string) =>
  tag.match(new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, "i"))?.slice(1).find(v => v !== undefined);

// <meta name="..."> or <meta property="..."> (Open Graph uses property).
export function metaContent(html: string, name: string) {
  for (const tag of html.match(/<meta\b[^>]*>/gi) || []) {
    const key = (attr(tag, "name") ?? attr(tag, "property"))?.toLowerCase();
    if (key === name) return decode(attr(tag, "content") ?? "").trim();
  }
  return "";
}

export const pageTitle = (html: string) => plain(html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? "");

// The text a visitor reads: no scripts, styles, templates or comments.
export const visibleText = (html: string) => plain(html
  .replace(/<!--[\s\S]*?-->/g, " ")
  .replace(/<(script|style|noscript|template|svg)\b[\s\S]*?<\/\1\s*>/gi, " "));
