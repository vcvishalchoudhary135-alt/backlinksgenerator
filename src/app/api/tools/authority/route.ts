import { db, fail, HttpError, optionalUser } from "../../../../lib/server/supabase-admin";
import { consumeTool } from "../../../../lib/server/tool-quota";
import { mozApi, mozApiEnabled } from "../../../../lib/server/moz";
import { logToolUse } from "../../../../lib/server/tool-log";
import { registrableDomain, UA } from "../../../../lib/server/web";

// Free Authority Checker. For each domain it combines:
//   - Moz DA, PA and Spam Score from our TEQTOP backend, when TEQTOP_DAPA_API_URL is set,
//     or from Moz's own API when MOZ_API_TOKEN is set (added to the response, never stored),
//   - Open PageRank (0-10 link score + referring domains), when OPENPAGERANK_API_KEY is set,
//   - Tranco popularity rank (free, no key, 1 request a second),
//   - registration date from RDAP (free, no key).
// Results are cached in lp_domain_metrics for a week.
export const maxDuration = 60;

const MAX_DOMAINS = 10;
const CACHE_DAYS = 7;

type Metrics = {
  domain: string;
  moz_da: number | null;
  moz_pa: number | null;
  spam_score: number | null;
  open_page_rank: number | null;
  opr_rank: number | null;
  referring_domains: number | null;
  tranco_rank: number | null;
  registered_at: string | null;
  expires_at: string | null;
  checked_at: string;
};

function parseDomain(input: string) {
  const raw = input.trim().toLowerCase();
  if (!raw) return null;
  try {
    const host = new URL(/^https?:\/\//.test(raw) ? raw : `https://${raw}`).hostname;
    return /^[a-z0-9.-]+\.[a-z0-9-]{2,}$/.test(host) ? registrableDomain(host) : null;
  } catch {
    return null;
  }
}

// One bulk call for every domain. A free key is tied to one IPv4 address, so a
// 403 here usually means the server's address isn't the one set on the account.
async function openPageRank(domains: string[]) {
  const key = process.env.OPENPAGERANK_API_KEY;
  const out = new Map<string, { score: number | null; rank: number | null; referring: number | null }>();
  if (!key || !domains.length) return { out, error: key ? null : "not-configured" };
  try {
    const res = await fetch("https://openpagerank.keywordseverywhere.com/v1/domains/bulk", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ domains, include_history: false }),
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) {
      console.error(`Open PageRank HTTP ${res.status}: ${(await res.text()).slice(0, 300)}`);
      return { out, error: res.status === 429 ? "quota" : "unavailable" };
    }
    const data = await res.json();
    for (const row of data.results ?? []) {
      out.set(String(row.domain).toLowerCase(), {
        score: typeof row.open_page_rank === "number" ? row.open_page_rank : null,
        rank: typeof row.rank === "number" ? row.rank : null,
        referring: typeof row.referring_domains === "number" ? row.referring_domains : null,
      });
    }
    return { out, error: null };
  } catch (cause) {
    console.error("Open PageRank request failed", cause);
    return { out, error: "unavailable" };
  }
}

// Latest rank over the past 30 days of daily lists; null when the domain is unranked.
async function trancoRank(domain: string) {
  try {
    const res = await fetch(`https://tranco-list.eu/api/ranks/domain/${encodeURIComponent(domain)}`, {
      headers: { "User-Agent": UA }, signal: AbortSignal.timeout(8_000),
    });
    if (!res.ok) return null;
    const ranks: { date: string; rank: number }[] = (await res.json()).ranks ?? [];
    return ranks.sort((a, b) => b.date.localeCompare(a.date))[0]?.rank ?? null;
  } catch {
    return null;
  }
}

async function rdapDates(domain: string) {
  try {
    const res = await fetch(`https://rdap.org/domain/${encodeURIComponent(domain)}`, {
      headers: { Accept: "application/rdap+json", "User-Agent": UA }, signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) return { registered: null, expires: null };
    const events: { eventAction: string; eventDate: string }[] = (await res.json()).events ?? [];
    const date = (action: string) => events.find(e => e.eventAction === action)?.eventDate ?? null;
    return { registered: date("registration"), expires: date("expiration") };
  } catch {
    return { registered: null, expires: null };
  }
}

const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

// Moz DA, PA and Spam Score from the TEQTOP backend (the API behind teqtop.com/da-pa-checker).
// It takes one URL per request and sometimes needs a retry, like the TEQTOP page does.
// The backend rate-limits per IP, and every lookup here comes from this server's IP,
// so it should allow this server (or this token) a higher limit.
async function mozMetrics(domain: string) {
  const base = process.env.TEQTOP_DAPA_API_URL?.replace(/\/+$/, "");
  const empty = { da: null, pa: null, spam: null, error: base ? "unavailable" : "not-configured" };
  if (!base) return empty;
  const num = (v: unknown) => (v === null || v === undefined || v === "" || !Number.isFinite(Number(v)) || Number(v) < 0 ? null : Number(v));
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const res = await fetch(`${base}/api/checkdapa`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "frontend-api-token": process.env.TEQTOP_DAPA_TOKEN ?? "" },
        body: JSON.stringify({ urls: `https://${domain}` }),
        signal: AbortSignal.timeout(20_000),
      });
      if (res.status === 429) return { ...empty, error: "quota" };
      const item = (await res.json())?.redirect_urls?.[0];
      if (item?.status_code === 200) {
        const result = item.result ?? {};
        return { da: num(result.domain_authority), pa: num(result.page_authority), spam: num(result.spam_score), error: null };
      }
    } catch (cause) {
      console.error(`DA/PA lookup failed for ${domain} (attempt ${attempt})`, cause);
    }
    if (attempt < 3) await sleep(600 * attempt);
  }
  return empty;
}

// 0-100 Authority Score. Open PageRank is a link-graph score, so it's preferred.
// Without it, a rough estimate from Tranco popularity: #1 -> 100, #1,000 -> 64, #1,000,000 -> 28.
function authorityScore(m: Metrics) {
  if (m.open_page_rank !== null) return { score: Math.round(m.open_page_rank * 10), basis: "links" as const };
  if (m.tranco_rank) return { score: Math.max(1, Math.min(100, Math.round(100 - 12 * Math.log10(m.tranco_rank)))), basis: "popularity" as const };
  // Too small for both lists: below every ranked site (#1,000,000 = 28), and it grows slowly with age.
  if (m.registered_at) {
    const years = Math.max(0, Date.now() - new Date(m.registered_at).getTime()) / (365.25 * 86_400_000);
    return { score: Math.min(20, 1 + Math.round(years)), basis: "age" as const };
  }
  return { score: null, basis: null };
}

// The cache is optional: if the table is missing, every lookup is simply live.
async function readCache(domains: string[]) {
  const since = new Date(Date.now() - CACHE_DAYS * 86_400_000).toISOString();
  try {
    const { data, error } = await db().from("lp_domain_metrics").select().in("domain", domains).gte("checked_at", since);
    if (error) throw error;
    return new Map((data as Metrics[]).map(row => [row.domain, row]));
  } catch (cause) {
    console.warn("Authority cache unavailable:", (cause as Error).message);
    return new Map<string, Metrics>();
  }
}

async function writeCache(rows: Metrics[]) {
  if (!rows.length) return;
  try {
    const { error } = await db().from("lp_domain_metrics").upsert(rows, { onConflict: "domain" });
    if (error) throw error;
  } catch (cause) {
    console.warn("Authority cache not saved:", (cause as Error).message);
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const inputs: string[] = (Array.isArray(body.domains) ? body.domains : String(body.domains ?? "").split(/[\n,]+/))
      .map((d: unknown) => String(d).trim().slice(0, 300)).filter(Boolean);
    const domains = [...new Set(inputs.map(parseDomain).filter((d): d is string => !!d))];
    const invalid = inputs.filter(d => !parseDomain(d));
    if (!domains.length) throw new HttpError(400, "Please enter at least one valid domain, like example.com.");
    if (domains.length > MAX_DOMAINS) throw new HttpError(400, `You can check up to ${MAX_DOMAINS} domains at a time.`);
    // One check (up to MAX_DOMAINS domains) uses one of the free account's daily checks.
    const user = await optionalUser(request);
    if (!user) throw new HttpError(401, "Sign in free to check domain authority.");
    const usage = await consumeTool(request, "authority", user);

    const cached = await readCache(domains);
    const fresh = domains.filter(d => !cached.has(d));
    const opr = await openPageRank(fresh);
    const [rdap, moz] = await Promise.all([Promise.all(fresh.map(rdapDates)), Promise.all(fresh.map(mozMetrics))]);

    const rows: Metrics[] = [];
    for (const [i, domain] of fresh.entries()) {
      if (i > 0) await sleep(1_050); // Tranco allows one request a second.
      const o = opr.out.get(domain);
      rows.push({
        domain,
        moz_da: moz[i].da,
        moz_pa: moz[i].pa,
        spam_score: moz[i].spam,
        open_page_rank: o?.score ?? null,
        opr_rank: o?.rank ?? null,
        referring_domains: o?.referring ?? null,
        tranco_rank: await trancoRank(domain),
        registered_at: rdap[i].registered,
        expires_at: rdap[i].expires,
        checked_at: new Date().toISOString(),
      });
    }
    // Cache only rows with link data, so a failed lookup or a newly added key is retried next time.
    await writeCache(rows.filter((row, i) => !moz[i].error && (!opr.error || opr.error === "not-configured")));

    const all = new Map([...cached, ...rows.map(row => [row.domain, row] as const)]);
    // The extension doesn't show Moz's logo, which its terms need next to the scores.
    const live = mozApiEnabled() && !request.headers.get("origin")?.startsWith("chrome-extension:") ? await mozApi(request, domains) : null;
    await logToolUse(request, "authority", domains.length > 1 ? `${domains[0]} +${domains.length - 1} more` : domains[0], user);
    return Response.json({
      usage,
      openPageRank: opr.error ?? "ok",
      mozSource: live?.scores.size ? "moz-api" : null,
      mozMetrics: live ? live.status : !fresh.length ? "ok" : moz.find(m => m.error)?.error ?? "ok",
      invalid,
      results: domains.map(domain => {
        const m = all.get(domain)!;
        const open_page_rank = m.open_page_rank === null ? null : Number(m.open_page_rank);
        const n = (v: number | null) => (v === null ? null : Number(v));
        return { ...m, moz_da: n(m.moz_da), moz_pa: n(m.moz_pa), spam_score: n(m.spam_score), ...live?.scores.get(domain), open_page_rank, ...authorityScore({ ...m, open_page_rank }), cached: cached.has(domain) };
      }),
    });
  } catch (cause) {
    return fail(cause);
  }
}
