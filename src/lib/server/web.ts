// Fetching user-supplied URLs from the server, safely.
//
// Every hop (the first request and each redirect) must be http(s) on a standard port
// and resolve only to public IP addresses, so the tools can't be used to probe
// localhost, the cloud metadata service or the private network.
import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import { HttpError } from "./supabase-admin";

// A browser user agent: many sites refuse obvious bots, which would make healthy links look broken.
export const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/154.0 Safari/537.36";
const MAX_REDIRECTS = 5;

function privateV4(ip: string) {
  const [a, b] = ip.split(".").map(Number);
  return a === 0 || a === 10 || a === 127 || a >= 224
    || (a === 100 && b >= 64 && b <= 127)
    || (a === 169 && b === 254)
    || (a === 172 && b >= 16 && b <= 31)
    || (a === 192 && (b === 168 || b === 0))
    || (a === 198 && (b === 18 || b === 19));
}

function privateIp(ip: string) {
  if (isIP(ip) === 4) return privateV4(ip);
  const v6 = ip.toLowerCase();
  const mapped = v6.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/)?.[1];
  if (mapped) return privateV4(mapped);
  return v6 === "::" || v6 === "::1" || /^f[cd]/.test(v6) || /^fe[89ab]/.test(v6) || v6.startsWith("ff");
}

// Parses what a visitor typed ("example.com/page" works too) into a public http(s) URL.
export function parseUserUrl(input: string) {
  const raw = input.trim();
  let url: URL;
  try { url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`); } catch { throw new HttpError(400, "Please enter a valid URL, like https://example.com/page."); }
  if (!/^https?:$/.test(url.protocol) || !url.hostname.includes(".")) throw new HttpError(400, "Please enter a valid URL, like https://example.com/page.");
  url.hash = "";
  return url;
}

export async function assertPublic(url: URL) {
  if (!/^https?:$/.test(url.protocol)) throw new HttpError(400, "Only http and https links can be checked.");
  if (url.port && url.port !== "80" && url.port !== "443") throw new HttpError(400, "Only standard web ports (80 and 443) can be checked.");
  if (url.username || url.password) throw new HttpError(400, "Links with a username or password can't be checked.");
  const host = url.hostname.replace(/^\[|\]$/g, "");
  if (/(^|\.)(localhost|local|internal)$/i.test(host)) throw new HttpError(400, "That address isn't a public website.");
  const addresses = isIP(host) ? [{ address: host }] : await lookup(host, { all: true }).catch(() => {
    throw new HttpError(400, `Couldn't find the website ${host}. Check the spelling.`);
  });
  if (!addresses.length || addresses.some(({ address }) => privateIp(address))) throw new HttpError(400, "That address isn't a public website.");
}

// fetch() with redirects followed by hand, so each hop is checked by assertPublic.
export async function safeFetch(start: URL, { method = "GET", timeoutMs = 15_000 } = {}) {
  const signal = AbortSignal.timeout(timeoutMs);
  let url = start;
  for (let hop = 0; ; hop++) {
    await assertPublic(url);
    const res = await fetch(url, { method, redirect: "manual", signal, headers: { "User-Agent": UA, Accept: "text/html,application/xhtml+xml,*/*;q=0.8" } });
    const location = res.headers.get("location");
    if (res.status >= 300 && res.status < 400 && location) {
      res.body?.cancel().catch(() => {});
      if (hop >= MAX_REDIRECTS) throw new HttpError(422, "The page redirects too many times.");
      url = new URL(location, url);
      continue;
    }
    return { res, url, hops: hop };
  }
}

// HTTP status of a link, or null if it couldn't be reached (blocked, timed out, bad port).
export async function linkStatus(href: string, timeoutMs = 8_000) {
  const url = new URL(href);
  try {
    let { res } = await safeFetch(url, { method: "HEAD", timeoutMs });
    // Plenty of servers refuse HEAD; ask again with GET before calling the link broken.
    if (res.status === 405 || res.status === 403 || res.status === 501 || res.status === 400) {
      ({ res } = await safeFetch(url, { timeoutMs }));
      res.body?.cancel().catch(() => {});
    }
    return res.status;
  } catch {
    return null;
  }
}

// Reads at most maxBytes of the body, so a huge page can't exhaust memory.
export async function readText(res: Response, maxBytes = 2_000_000) {
  if (!res.body) return "";
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let text = "", bytes = 0;
  while (bytes < maxBytes) {
    const { done, value } = await reader.read();
    if (done) break;
    bytes += value.byteLength;
    text += decoder.decode(value, { stream: true });
  }
  reader.cancel().catch(() => {});
  return text;
}

// Two-label public suffixes common enough to matter (example.co.uk, example.co.in).
// Not the full Public Suffix List, but covers the domains people actually check.
const MULTI_SUFFIX = new Set([
  "co.uk", "org.uk", "ac.uk", "gov.uk", "me.uk", "co.in", "net.in", "org.in", "gov.in", "ac.in", "edu.in", "firm.in", "gen.in", "ind.in",
  "com.au", "net.au", "org.au", "edu.au", "gov.au", "co.nz", "org.nz", "co.za", "com.br", "com.mx", "com.ar", "com.sg", "com.my",
  "com.pk", "com.bd", "com.np", "com.ng", "com.tr", "com.cn", "com.hk", "com.tw", "co.jp", "ne.jp", "or.jp", "co.kr", "co.id", "co.th",
  "com.ph", "com.vn", "com.eg", "com.sa", "co.il", "com.ua", "co.ke",
]);

// "https://blog.example.co.uk/x" -> "example.co.uk"
export function registrableDomain(host: string) {
  const labels = host.toLowerCase().replace(/\.$/, "").split(".");
  const keep = labels.length > 2 && MULTI_SUFFIX.has(labels.slice(-2).join(".")) ? 3 : 2;
  return labels.slice(-keep).join(".");
}
