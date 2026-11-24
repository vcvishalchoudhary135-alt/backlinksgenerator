import { gunzipSync, gzipSync } from "node:zlib";
import { db } from "./supabase-admin";

// The exact link list of a run, saved when the run starts (table lp_run_links), so the
// run detail page can show what was really generated rather than a rebuilt guess.
export type RunLinkList = { links: string[]; ranks: (number | null)[]; sources: (string | null)[] };

// Saves the list. Never throws: before migration 20261124000000 the table doesn't exist,
// and a run must still start.
export async function saveRunLinks(runId: string, userId: string, list: RunLinkList) {
  try {
    const gz = gzipSync(Buffer.from(JSON.stringify(list)));
    const { error } = await db().from("lp_run_links").insert({ run_id: runId, user_id: userId, link_count: list.links.length, links_gz: `\\x${gz.toString("hex")}` });
    if (error) console.warn("Run links not saved:", error.message);
  } catch (cause) {
    console.warn("Run links not saved:", (cause as Error).message);
  }
}

// The saved list, or null when the run has none (older runs, or before the migration).
export async function loadRunLinks(runId: string): Promise<RunLinkList | null> {
  const { data, error } = await db().from("lp_run_links").select("links_gz").eq("run_id", runId).maybeSingle();
  if (error || !data?.links_gz) return null;
  try {
    const hex = String(data.links_gz).replace(/^\\x/, "");
    const list = JSON.parse(gunzipSync(Buffer.from(hex, "hex")).toString("utf8")) as RunLinkList;
    return Array.isArray(list.links) ? { links: list.links, ranks: list.ranks ?? [], sources: list.sources ?? [] } : null;
  } catch {
    return null;
  }
}
