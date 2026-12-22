import { fail, HttpError, requireUser } from "../../../../lib/server/supabase-admin";
import { logToolUse } from "../../../../lib/server/tool-log";
import { parseUserUrl } from "../../../../lib/server/web";

// Core Web Vitals for the Website Audit, from Google PageSpeed Insights (mobile):
// the Lighthouse lab test plus real-user (CrUX) field data when Google has enough visits.
// Set PAGESPEED_API_KEY (free, 25,000 tests a day). Without one, requests share Google's
// keyless quota, which is usually used up.
export const maxDuration = 60;

type Audit = { title?: string; numericValue?: number; displayValue?: string; details?: { type?: string; overallSavingsMs?: number; data?: string; items?: { data?: string; timing?: number }[]; screenshot?: { data?: string; width?: number; height?: number } } };
type Field = { percentile?: number; category?: string };

export async function POST(request: Request) {
  try {
    // Part of the Website Audit, so it needs an account too (the audit itself counts the use).
    await requireUser(request);
    const body = await request.json().catch(() => ({}));
    const url = parseUserUrl(String(body.url ?? "").slice(0, 2000));
    const api = new URL("https://www.googleapis.com/pagespeedonline/v5/runPagespeed");
    api.searchParams.set("url", url.href);
    api.searchParams.set("strategy", "mobile");
    api.searchParams.set("category", "performance");
    if (process.env.PAGESPEED_API_KEY) api.searchParams.set("key", process.env.PAGESPEED_API_KEY);

    const res = await fetch(api, { signal: AbortSignal.timeout(55_000) }).catch(() => null);
    if (!res) throw new HttpError(504, "Google PageSpeed took too long to answer. Try again in a minute.");
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      if (res.status === 429 && !process.env.PAGESPEED_API_KEY) console.warn("[pagespeed] Keyless quota exhausted. Set PAGESPEED_API_KEY to enable Core Web Vitals.");
      const message = String(data?.error?.message || "");
      throw new HttpError(res.status === 429 ? 429 : 502, res.status === 429 ? "Google's free PageSpeed quota is used up for now. Try again later." : `Google PageSpeed couldn't test this page${message ? `: ${message.split("\n")[0].slice(0, 160)}` : "."}`);
    }

    const audits: Record<string, Audit> = data.lighthouseResult?.audits ?? {};
    const lab = (id: string) => ({ value: audits[id]?.numericValue ?? null, display: audits[id]?.displayValue ?? "–" });
    const metrics: Record<string, Field> = data.loadingExperience?.metrics ?? {};
    const field = (id: string) => metrics[id] ? { value: metrics[id].percentile ?? null, category: metrics[id].category ?? null } : null;
    const score = data.lighthouseResult?.categories?.performance?.score;
    await logToolUse(request, "pagespeed", url.href);

    return Response.json({
      score: typeof score === "number" ? Math.round(score * 100) : null,
      lab: { fcp: lab("first-contentful-paint"), lcp: lab("largest-contentful-paint"), tbt: lab("total-blocking-time"), cls: lab("cumulative-layout-shift"), si: lab("speed-index") },
      // CLS percentile from CrUX is multiplied by 100.
      field: data.loadingExperience?.metrics ? {
        overall: data.loadingExperience.overall_category ?? null,
        lcp: field("LARGEST_CONTENTFUL_PAINT_MS"),
        inp: field("INTERACTION_TO_NEXT_PAINT"),
        cls: field("CUMULATIVE_LAYOUT_SHIFT_SCORE"),
      } : null,
      opportunities: Object.values(audits)
        .filter(a => a.details?.type === "opportunity" && (a.details.overallSavingsMs ?? 0) >= 150)
        .map(a => ({ title: a.title ?? "", savingsMs: Math.round(a.details?.overallSavingsMs ?? 0) }))
        .sort((a, b) => b.savingsMs - a.savingsMs)
        .slice(0, 6),
      // Google sends screenshots as base64 images inside the response (not links): the page once
      // loaded, a filmstrip while it loads, and (on request, it's large) the full page.
      screenshots: {
        final: audits["final-screenshot"]?.details?.data ?? null,
        filmstrip: (audits["screenshot-thumbnails"]?.details?.items ?? []).filter(i => i.data).map(i => ({ data: i.data as string, ms: Math.round(i.timing ?? 0) })).slice(0, 10),
        fullPage: body.fullPage ? (data.lighthouseResult?.fullPageScreenshot?.screenshot?.data ?? audits["full-page-screenshot"]?.details?.screenshot?.data ?? null) : null,
      },
    });
  } catch (cause) {
    return fail(cause);
  }
}
