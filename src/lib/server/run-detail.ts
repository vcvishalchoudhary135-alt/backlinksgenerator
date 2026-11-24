import type { User } from "@supabase/supabase-js";
import { FREE_LINKS } from "../site";
import { buildLinks } from "./links";
import { loadRunLinks } from "./run-links";
import { db, HttpError } from "./supabase-admin";
import { youtubeId } from "./templates";

export type LiveStatus = "live" | "unconfirmed" | "unreachable";
export type RunLinkItem = { n: number; url: string; domain: string; rank: number | null; source: string | null; sent: boolean; check: LiveStatus | null; checkedAt: string | null };
export type RunInfo = {
  id: string; target_url: string; type: "website" | "youtube"; keyword: string | null; links_total: number; links_success: number;
  status: "running" | "paused" | "stopped" | "done"; created_at: string; updated_at: string | null; site: { id: string; host: string; name: string | null } | null;
};

const domainOf = (url: string) => { try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return url.slice(0, 80); } };

// One run with its full link list. `exact` is true when the list was saved when the run
// started; false when it had to be rebuilt from today's source library (older runs). A rebuilt
// list can differ from the original: sources get re-ranked, switched off or removed over time.
export async function runWithLinks(user: User, runId: string) {
  const full = await db().from("lp_runs").select("id, user_id, target_url, type, keyword, seed, links_total, links_success, status, created_at, updated_at, site_id").eq("id", runId).maybeSingle();
  if (full.error) throw full.error;
  const row = full.data as (Omit<RunInfo, "site"> & { user_id: string; seed: number | null; site_id: string | null }) | null;
  if (!row || row.user_id !== user.id) throw new HttpError(404, "That run was not found.");

  const [saved, site, checks] = await Promise.all([
    loadRunLinks(row.id),
    row.site_id ? db().from("lp_sites").select("*").eq("id", row.site_id).maybeSingle() : Promise.resolve({ data: null }),
    db().from("lp_link_checks").select("url, status, checked_at").eq("run_id", row.id).limit(10_000),
  ]);

  let list = saved;
  if (!list) {
    // Rebuild as the run would have been built: paid sources if the run was bigger than a
    // free run (or YouTube), the same shuffle seed, and only sources that existed back then.
    const target = new URL(row.target_url);
    const type = row.type ?? "website";
    list = await buildLinks({
      type, target, keyword: row.keyword ?? "", videoId: type === "youtube" ? youtubeId(target.href) : "",
      paid: row.links_total > FREE_LINKS || type === "youtube", limit: row.links_total,
      shuffle: row.seed !== null, seed: row.seed ?? 0, cutoff: row.created_at,
    });
  }

  const checkMap = new Map<string, { status: LiveStatus; checked_at: string }>();
  for (const check of (checks.error ? [] : checks.data ?? []) as { url: string; status: LiveStatus; checked_at: string }[]) checkMap.set(check.url, check);

  const items: RunLinkItem[] = list.links.map((url, i) => {
    const check = checkMap.get(url);
    return { n: i + 1, url, domain: domainOf(url), rank: list.ranks[i] ?? null, source: list.sources[i] ?? null, sent: i < row.links_success, check: check?.status ?? null, checkedAt: check?.checked_at ?? null };
  });

  const siteRow = site.data as { id: string; host: string; name?: string | null } | null;
  const run: RunInfo = {
    id: row.id, target_url: row.target_url, type: row.type ?? "website", keyword: row.keyword, links_total: row.links_total,
    links_success: row.links_success, status: row.status ?? "done", created_at: row.created_at, updated_at: row.updated_at,
    site: siteRow ? { id: siteRow.id, host: siteRow.host, name: siteRow.name ?? null } : null,
  };
  return { run, exact: !!saved, items };
}

export type LinkFilter = "all" | "sent" | "not_sent" | "live" | "unconfirmed" | "unreachable" | "unchecked";

export function filterItems(items: RunLinkItem[], filter: LinkFilter, query: string, source: string) {
  const q = query.trim().toLowerCase();
  return items.filter(item =>
    (!q || item.url.toLowerCase().includes(q))
    && (!source || (item.source ?? "other") === source)
    && (filter === "all"
      || (filter === "sent" && item.sent) || (filter === "not_sent" && !item.sent)
      || (filter === "unchecked" && !item.check) || item.check === filter));
}
