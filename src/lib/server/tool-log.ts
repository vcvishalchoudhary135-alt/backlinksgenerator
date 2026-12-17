import { track } from "./activity";
import type { User } from "@supabase/supabase-js";
import { describeDevice } from "./device";
import { db, getProfile, optionalUser } from "./supabase-admin";
import { usageIds } from "./tool-quota";

export type LoggedTool = "generator" | "site-audit" | "audit-report" | "link-check" | "authority" | "pagespeed";

const TOOL_LABELS: Record<LoggedTool, string> = { generator: "", "site-audit": "Website audit", "audit-report": "PDF audit report", "link-check": "Link checker", authority: "Authority checker", pagespeed: "PageSpeed" };

// Records one use of a tool for the admin's Tools and Activity tabs. Never throws: a logging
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
    await track(tool === "generator" ? "run" : "tool", user?.id ?? null, [TOOL_LABELS[tool], host].filter(Boolean).join(" · "), { request });
  } catch (cause) {
    console.warn("Tool use not logged:", (cause as Error).message);
  }
}
