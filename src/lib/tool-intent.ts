// Hand-off from a public tool page to the same tool inside the dashboard: the public page
// shows only the form, saves what was entered here, and opens the dashboard tool, which
// reads it once and runs. (The Website audit uses its older key, linkpulse-audit-intent.)
export type ToolKey = "authority" | "links";
export const TOOL_PATHS = { audit: "/tools/audit", authority: "/tools/authority", links: "/tools/links" } as const;

// Signed-out visitors get one check per tool in this browser; after that the tool asks them to sign in.
// (The server has its own limits; this only decides when to ask.)
export type GuestTool = "audit" | "authority";
export function guestCheckUsed(tool: GuestTool) {
  try { return localStorage.getItem(`lp-guest-check:${tool}`) === "1"; } catch { return false; }
}
export function markGuestCheck(tool: GuestTool) {
  try { localStorage.setItem(`lp-guest-check:${tool}`, "1"); } catch { /* Storage can be blocked. */ }
}

export function saveToolIntent(tool: ToolKey, value: Record<string, unknown>) {
  try { localStorage.setItem(`lp-tool-intent:${tool}`, JSON.stringify(value)); } catch { /* Storage can be blocked. */ }
}

export function takeToolIntent<T>(tool: ToolKey): T | null {
  try {
    const raw = localStorage.getItem(`lp-tool-intent:${tool}`);
    localStorage.removeItem(`lp-tool-intent:${tool}`);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch { return null; }
}
