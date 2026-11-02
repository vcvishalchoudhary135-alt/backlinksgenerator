import type { User } from "@supabase/supabase-js";
import { describeDevice } from "./device";
import { db, getProfile, optionalUser } from "./supabase-admin";
import { usageIds } from "./tool-quota";

export type LoggedTool = "generator" | "site-audit" | "audit-report" | "link-check" | "authority" | "pagespeed";

// Records one use of a tool for the admin's Tools tab. Never throws: a logging
// problem (or the table not existing yet) must not break the tool itself.
export async function logToolUse(request: Request, tool: LoggedTool, target: string | null, knownUser?: User | null) {
  try {
    const user = knownUser === undefined ? await optionalUser(request).catch(() => null) : knownUser;
    const profile = user ? await getProfile(user) : null;
    const plan = !profile ? "guest" : profile.plan === "pro" ? profile.tier : "free";
    let host = target;
    try { if (target) host = new URL(/^https?:\/\//.test(target) ? target : `https://${target}`).hostname.replace(/^www\./, ""); } catch { /* keep as given */ }
    const { error } = await db().rpc("lp_log_tool", {
      p_tool: tool,
      p_user: user?.id ?? null,
      p_plan: plan,
      p_device_hash: usageIds(request).device_hash,
      p_device: describeDevice(request.headers.get("user-agent")),
      p_target: host,
    });
    if (error) console.warn("Tool use not logged:", error.message);
  } catch (cause) {
    console.warn("Tool use not logged:", (cause as Error).message);
  }
}
