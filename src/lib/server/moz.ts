import { clientIp, hit } from "./rate-limit";

// Moz DA, PA and Spam Score from Moz's own API, when MOZ_API_TOKEN is set. The free plan allows
// 50 domains a month, so each visitor gets a few a day. Moz's terms restrict storing its data
// (so it never goes into the database) and need its logo next to the scores.
const PER_VISITOR_DAILY = 10;
const DAY = 24 * 60 * 60 * 1000;

export type MozScores = { moz_da: number | null; moz_pa: number | null; spam_score: number | null };
type Site = { site_query?: { query?: string; original_site_query?: { query?: string } }; site_metrics?: Record<string, unknown> };

// Short-lived, so reloading a result doesn't use up another lookup.
const recent = new Map<string, { scores: MozScores; until: number }>();

export const mozApiEnabled = () => !!process.env.MOZ_API_TOKEN && !process.env.TEQTOP_DAPA_API_URL;

export async function mozApi(request: Request, domains: string[]): Promise<{ scores: Map<string, MozScores>; status: "ok" | "quota" | "unavailable" }> {
  const now = Date.now();
  for (const [domain, entry] of recent) if (entry.until < now) recent.delete(domain);
  const scores = new Map<string, MozScores>();
  for (const domain of domains) { const entry = recent.get(domain); if (entry) scores.set(domain, entry.scores); }

  const missing = domains.filter(domain => !scores.has(domain));
  const wanted = missing.filter(() => hit(`moz:${clientIp(request.headers)}`, PER_VISITOR_DAILY, DAY).allowed);
  if (!wanted.length) return { scores, status: missing.length ? "quota" : "ok" };
  try {
    const res = await fetch("https://api.moz.com/jsonrpc", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-moz-token": process.env.MOZ_API_TOKEN ?? "" },
      body: JSON.stringify({
        jsonrpc: "2.0", id: crypto.randomUUID(), method: "data.site.metrics.fetch.multiple",
        params: { data: { site_queries: wanted.map(query => ({ query, scope: "domain" })) } },
      }),
      signal: AbortSignal.timeout(20_000),
    });
    const body = await res.json();
    if (body.error || !body.result) {
      console.error(`Moz API ${body.error?.httpStatus ?? res.status}: ${String(body.error?.message ?? "no result").slice(0, 200)}`);
      const limited = [402, 403, 429].includes(body.error?.httpStatus ?? res.status) || /quota|limit/i.test(body.error?.message ?? "");
      return { scores, status: limited ? "quota" : "unavailable" };
    }
    const num = (v: unknown) => (typeof v === "number" && v >= 0 ? v : null);
    for (const site of (body.result.results_by_site ?? []) as Site[]) {
      const domain = site.site_query?.original_site_query?.query ?? site.site_query?.query ?? "";
      const m = site.site_metrics ?? {};
      const found = { moz_da: num(m.domain_authority), moz_pa: num(m.page_authority), spam_score: num(m.spam_score) };
      scores.set(domain, found);
      recent.set(domain, { scores: found, until: now + DAY });
    }
    return { scores, status: wanted.length < missing.length ? "quota" : "ok" };
  } catch (cause) {
    console.error("Moz API request failed", cause);
    return { scores, status: "unavailable" };
  }
}
