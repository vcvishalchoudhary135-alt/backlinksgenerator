import { db } from "./supabase-admin";

export type SiteRow = {
  id: string;
  user_id: string;
  url: string;
  host: string;
  type: "website" | "youtube";
  links_total: number;
  runs: number;
  last_run_at: string | null;
  weekly: boolean;
  audit_score: number | null;
  audit_checked_at: string | null;
  created_at: string;
};

export const WEEK_MS = 7 * 86_400_000;

export function siteHost(url: string) {
  try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return url.slice(0, 255); }
}

// Finds or creates the saved site for this URL. Returns null until the
// plans/sites migration has run, so runs still save without it.
export async function saveSite(userId: string, url: string, type: "website" | "youtube") {
  const { data, error } = await db()
    .from("lp_sites")
    .upsert({ user_id: userId, url, host: siteHost(url), type }, { onConflict: "user_id,url", ignoreDuplicates: true })
    .select("id")
    .maybeSingle();
  if (error) { console.warn("Site not saved:", error.message); return null; }
  if (data) return data.id as string;
  const existing = await db().from("lp_sites").select("id").eq("user_id", userId).eq("url", url).maybeSingle();
  return (existing.data?.id as string | undefined) ?? null;
}

// Records a finished run against its site and the user's run history.
export async function recordRun(input: { userId: string; url: string; type: "website" | "youtube"; linksTotal: number; linksSuccess: number; byAdmin?: boolean }) {
  const siteId = await saveSite(input.userId, input.url, input.type);
  const row = { user_id: input.userId, target_url: input.url, links_total: input.linksTotal, links_success: input.linksSuccess };
  const columns = "id, target_url, links_total, links_success, created_at";
  let result = siteId
    ? await db().from("lp_runs").insert({ ...row, site_id: siteId, by_admin: input.byAdmin === true }).select(columns).single()
    : await db().from("lp_runs").insert(row).select(columns).single();
  // Without the migration the extra columns don't exist yet.
  if (result.error && siteId) result = await db().from("lp_runs").insert(row).select(columns).single();
  if (result.error) throw result.error;
  if (siteId) {
    const { error } = await db().rpc("lp_record_site_run", { p_site: siteId, p_links: input.linksSuccess });
    if (error) console.warn("Site totals not updated:", error.message);
  }
  return { run: result.data, siteId };
}

// Consecutive weeks (ending this week or last) with at least one run.
export function weekStreak(runDates: string[]) {
  const weeks = new Set(runDates.map(date => Math.floor(new Date(date).getTime() / WEEK_MS)));
  let week = Math.floor(Date.now() / WEEK_MS);
  if (!weeks.has(week)) week -= 1;
  let streak = 0;
  while (weeks.has(week)) { streak++; week--; }
  return streak;
}

export const MILESTONES = [100, 1_000, 10_000, 50_000, 100_000, 500_000, 1_000_000];
