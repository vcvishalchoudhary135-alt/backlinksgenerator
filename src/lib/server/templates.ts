// Placeholder filling compatible with the GenerateBacklinks template lists:
// {{DOMAIN}}, {{NOPROTOCOL_URL}}, {{ENCODE_URL}}, [ENCODE_URL], {{ID}}, ...

export type TemplateCategory = "stats" | "whois" | "seo" | "archive";

export function youtubeId(url: string) {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.replace(/^www\.|^m\./, "");
    let id = "";
    if (host === "youtu.be") id = parsed.pathname.slice(1).split("/")[0];
    else if (host.endsWith("youtube.com")) {
      id = parsed.searchParams.get("v") ?? "";
      if (!id) id = parsed.pathname.match(/^\/(?:shorts|embed|live)\/([^/]+)/)?.[1] ?? "";
    }
    return /^[\w-]{11}$/.test(id) ? id : "";
  } catch {
    return "";
  }
}

function placeholderMap(target: URL, keyword: string, videoId: string) {
  const parts = target.hostname.split(".");
  const count = parts.length;
  const hostNoWww = target.hostname.replace(/^www\./i, "");
  const map: Record<string, string> = {
    PROTOCOL: target.protocol,
    SUBDOMAIN: count > 2 ? parts.slice(0, count - 2).join(".") + "." : "",
    DOMAINNAME: parts[count - 2] ?? "",
    SECOND_LEVEL_DOMAIN: parts[count - 2] ?? "",
    TLD: parts[count - 1] ?? "",
    HOST: target.hostname,
    PORT: target.port ? ":" + target.port : "",
    PATH: target.pathname,
    QUERY: target.search,
    PARAMS: target.search.slice(1),
    FRAGMENT: target.hash,
    URL: target.href,
    DOMAIN: target.hostname,
    NOPROTOCOL_URL: `${target.hostname}${target.pathname}${target.search}${target.hash}`,
    NOSUBDOMAIN_URL: `${hostNoWww}${target.pathname}${target.search}${target.hash}`,
    KEYWORD: keyword,
    TITLE: keyword || hostNoWww,
  };
  if (videoId) map.ID = videoId;
  return map;
}

export function fillTemplate(template: string, target: URL, keyword: string, videoId: string) {
  const map = placeholderMap(target, keyword, videoId);
  const filled = template.replace(/(\{\{|\[)\s*(ENCODE_)?([A-Z0-9_]+)\s*(\}\}|\])/gi, (match, _open, encode, rawKey, _close, offset: number, full: string) => {
    const key = String(rawKey).toUpperCase();
    if (!(key in map)) return match;
    const value = map[key];
    // A bare {{URL}} used as a query value still has to be encoded.
    if (encode || (key === "URL" && /\burl\s*=\s*$/i.test(full.slice(Math.max(0, offset - 30), offset)))) {
      return encodeURIComponent(value);
    }
    return value;
  });
  try {
    const result = new URL(filled);
    return ["http:", "https:"].includes(result.protocol) ? result.href : null;
  } catch {
    return null;
  }
}

export function categorize(template: string): TemplateCategory {
  const text = template.toLowerCase();
  if (/archive|wayback|cache|snapshot|screenshot/.test(text)) return "archive";
  if (/whois|dns|domain|ip-?address|iplookup|ipinfo|hosting/.test(text)) return "whois";
  if (/seo|rank|backlink|audit|analy[sz]|keyword|search|similar|alexa/.test(text)) return "seo";
  return "stats";
}

export function shuffleInPlace<T>(items: T[]) {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}
