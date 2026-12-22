// Free-use limits for the generator and the SEO tools, hard to dodge with extra accounts.
//
//   Guests:        nothing runs until they sign in (401) and finish onboarding (403).
//   Free accounts: generator: one free run of FREE_LINKS links a day; Website Audit, Domain
//                  Authority Checker and Link Checker: CHECKS_DAILY each a day. Counted per
//                  account AND per device, reset at midnight UTC. Then a paid plan.
//   Per IP:        a cap on free uses a day, which stops incognito / extra-account loops while
//                  leaving room for a few people on one shared mobile IP (CGNAT).
//   Paid:          unlimited, on any device or network.
//
// A use is allowed only when every key that applies is under its limit, and all of them are
// counted together in one database call (lp_consume_free), so the check can't be raced.
// The device ID is an anonymous random cookie set in src/proxy.ts; IPs are stored hashed.
// Until the lp_tool_usage migration has run, an in-memory counter stands in.
import { createHash } from "node:crypto";
import type { User } from "@supabase/supabase-js";
import { db, getProfile, HttpError, optionalUser } from "./supabase-admin";
import { clientIp, hit } from "./rate-limit";
import { isDisposableEmail } from "../disposable-emails";
import { onboardingDone } from "../onboarding";

export const FREE_RUNS = 1;
export const CHECKS_DAILY = 3;
export const IP_DAILY = 3;
const DEVICE_RE = /^[a-f0-9]{32}$/;

export type Tool = "generator" | "site-audit" | "authority" | "link-check";

// Free uses a day for one account (and device); the IP allows three accounts' worth.
export const freeLimit = (tool: Tool) => tool === "generator" ? FREE_RUNS : CHECKS_DAILY;
const ipLimit = (tool: Tool) => IP_DAILY * freeLimit(tool);
export type ToolUsage = {
  pro: boolean;
  signedIn: boolean;
  /** "free": the daily free allowance; "pro": unlimited. */
  scope: "free" | "pro";
  limit: number;
  used: number;
  remaining: number | null;
};


const hashed = (value: string) => createHash("sha256").update(`${process.env.TOOL_QUOTA_SALT || "lp-tools"}:${value}`).digest("hex").slice(0, 32);
const today = () => new Date().toISOString().slice(0, 10);

// The proxy forwards a freshly issued ID in x-lp-device on the first visit, before the cookie exists.
export function deviceId(request: Request) {
  const cookie = request.headers.get("cookie")?.match(/(?:^|;\s*)lp_did=([a-f0-9]{32})/)?.[1];
  const forwarded = request.headers.get("x-lp-device");
  const id = cookie || forwarded;
  return id && DEVICE_RE.test(id) ? id : null;
}

export const ipHash = (request: Request) => hashed(clientIp(request.headers));

type Key = { key: string; day: string; limit: number; daily: boolean };

async function identity(request: Request, user?: User | null) {
  const signedInUser = user === undefined ? await optionalUser(request) : user;
  const profile = signedInUser ? await getProfile(signedInUser) : null;
  return { user: signedInUser, pro: profile?.plan === "pro", device: deviceId(request), ip: ipHash(request) };
}

// The keys that apply to this visitor, prefixed by tool so each tool's allowance is separate.
function keysFor(tool: Tool, id: Awaited<ReturnType<typeof identity>>): Key[] {
  const day = today();
  const limit = freeLimit(tool);
  const keys: Key[] = [
    // Without a cookie (blocked), the IP stands in for the device.
    id.device
      ? { key: `device:${id.device}`, day, limit, daily: true }
      : { key: `ip-once:${id.ip}`, day, limit, daily: true },
    ...(id.user ? [{ key: `user:${id.user.id}`, day, limit, daily: true }] : []),
    { key: `ip:${id.ip}`, day, limit: ipLimit(tool), daily: true },
  ];
  return keys.map(k => ({ ...k, key: `${tool}:${k.key}` }));
}

const TOOL_NAMES: Record<Tool, string> = { generator: "links", "site-audit": "audits", authority: "authority checks", "link-check": "link checks" };

function blocked(tool: Tool) {
  return new HttpError(402, tool === "generator"
    ? "You've used today's free links. They come back tomorrow, or upgrade for unlimited runs with far more links."
    : `You've used today's ${CHECKS_DAILY} free ${TOOL_NAMES[tool]}. They come back tomorrow, or upgrade to a paid plan for unlimited use.`);
}

const usageOf = (tool: Tool, signedIn: boolean, used: number): ToolUsage =>
  ({ pro: false, signedIn, scope: "free", limit: freeLimit(tool), used, remaining: Math.max(freeLimit(tool) - used, 0) });

// The visitor's free allowance, without counting a use.
export async function toolUsage(request: Request, tool: Tool): Promise<ToolUsage> {
  const id = await identity(request);
  if (id.pro) return { pro: true, signedIn: true, scope: "pro", limit: freeLimit(tool), used: 0, remaining: null };
  const keys = keysFor(tool, id);
  const limit = freeLimit(tool);
  try {
    const { data, error } = await db().from("lp_tool_usage").select("key, day, count").in("key", keys.map(k => k.key)).in("day", [...new Set(keys.map(k => k.day))]);
    if (error) throw error;
    const count = (k: Key) => data?.find(row => row.key === k.key && row.day === k.day)?.count ?? 0;
    // Remaining is the tightest of all the keys.
    const remaining = Math.min(limit, ...keys.map(k => Math.max(0, k.limit - count(k))));
    return usageOf(tool, !!id.user, limit - remaining);
  } catch {
    return usageOf(tool, !!id.user, 0);
  }
}

// Counts one use. Throws 401 for guests (sign in first), 403 until onboarding is finished
// (SEO tools) and 402 (upgrade) when the free uses are gone.
// Pass `user` when the caller already resolved it, to skip a second auth lookup.
export async function consumeTool(request: Request, tool: Tool, user?: User | null): Promise<ToolUsage> {
  const id = await identity(request, user);
  if (!id.user) throw new HttpError(401, tool === "generator" ? "Sign in free to get your 3 free backlinks for today." : "Sign in free to use this tool.");
  // The generator holds a waiting run until onboarding ends in the browser; the SEO tools check here.
  if (tool !== "generator" && !onboardingDone(id.user.user_metadata?.onboarding)) {
    throw new HttpError(403, "Finish setting up your account first, then run this again.");
  }
  if (id.pro) return { pro: true, signedIn: true, scope: "pro", limit: freeLimit(tool), used: 0, remaining: null };
  if (isDisposableEmail(id.user.email ?? "")) {
    throw new HttpError(403, "The free run needs a permanent email address. Sign in with your real email, or choose a paid plan.");
  }
  const keys = keysFor(tool, id);
  let used: number | null;
  try {
    const { data, error } = await db().rpc("lp_consume_free", { p_keys: keys.map(k => k.key), p_days: keys.map(k => k.day), p_limits: keys.map(k => k.limit) });
    if (error) throw error;
    used = data as number | null;
  } catch (cause) {
    if (cause instanceof HttpError) throw cause;
    console.warn("[tool-quota] lp_consume_free unavailable, using the in-memory counter.");
    const DAY = 24 * 60 * 60 * 1000;
    const results = keys.map(k => hit(`free:${k.key}:${k.day}`, k.limit, DAY));
    used = results.every(r => r.allowed) ? keys[0].limit - results[0].remaining : null;
  }
  if (used === null) throw blocked(tool);
  return usageOf(tool, !!id.user, used);
}

// Anonymous identifiers for the usage log (admin: unique devices, guest → signup → Pro).
export const usageIds = (request: Request) => ({ device_hash: deviceId(request) ? hashed(`device:${deviceId(request)}`) : null, ip_hash: ipHash(request) });
