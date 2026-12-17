// Plain names for the event kinds in the admin's Activity tab, in the order of its filter.
export const EVENT_NAMES = {
  signup: "Signed up",
  login: "Signed in",
  onboarding_plan: "Reached the plan step",
  onboarding_done: "Finished onboarding",
  run: "Started a backlink run",
  run_done: "Finished a backlink run",
  tool: "Used a tool",
  site: "Changed a website",
  export: "Exported links",
  checkout_open: "Opened checkout",
  payment_ok: "Paid",
  payment_failed: "Payment failed",
  support: "Contacted support",
  referral: "Joined by invite",
  admin: "Admin change",
} as const;
// Tool uses are saved as "<tool name> · <website>". These names are also in migration 20261217000000.
export const TOOL_EVENTS = ["Website audit", "PDF audit report", "Link checker", "Authority checker", "PageSpeed"] as const;
// PageSpeed is the speed part of the Website audit, not a tool of its own.
export const toolEventLabel = (name: string) => (name === "PageSpeed" ? "Website audit: speed test" : name);
export type EventKind = keyof typeof EVENT_NAMES;
export const isEventKind = (value: unknown): value is EventKind => typeof value === "string" && Object.prototype.hasOwnProperty.call(EVENT_NAMES, value);
