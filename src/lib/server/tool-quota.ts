// Free-use limits for the generator and the Website Audit, hard to dodge with extra accounts.
//
//   Guests:        generator: must sign in first (401). Audit: full report without signing in,
//                  capped at TEASERS_DAILY per IP.
//   Free accounts: generator: one free run of FREE_LINKS links per DAY, per account AND per
//                  device (resets at midnight UTC); audit: FREE_RUNS free use, ever. Then Pro.
//   Per IP:        at most IP_DAILY free uses a day, which stops incognito / cookie-clearing
//                  loops while leaving room for a few people on one shared mobile IP (CGNAT).
//   Pro:           unlimited, on any device or network.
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

export const FREE_RUNS = 1;
export const IP_DAILY = 3;
export const TEASERS_DAILY = 5;
// Lifetime counters are stored under this fixed "day".
const LIFETIME = "2000-01-01";
const DEVICE_RE = /^[a-f0-9]{32}$/;

export type Tool = "generator" | "site-audit";
export type ToolUsage = {
  pro: boolean;
  signedIn: boolean;
  /** "free": the free allowance (generator: daily; audit: once); "pro": unlimited. */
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

// The keys that apply to this visitor, prefixed by tool so generator and audit allowances are separate.
function keysFor(tool: Tool, id: Awaited<ReturnType<typeof identity>>): Key[] {
  // The generator's free run comes back every day; the audit's free report is once only.
  const daily = tool === "generator";
  const day = daily ? today() : LIFETIME;
  const keys: Key[] = [
    // Without a cookie (blocked), the IP stands in for the device.
    id.device
      ? { key: `device:${id.device}`, day, limit: FREE_RUNS, daily }
      : { key: `ip-once:${id.ip}`, day, limit: FREE_RUNS, daily },
    ...(id.user ? [{ key: `user:${id.user.id}`, day, limit: FREE_RUNS, daily }] : []),
    { key: `ip:${id.ip}`, day: today(), limit: IP_DAILY, daily: true },
  ];
  return keys.map(k => ({ ...k, key: `${tool}:${k.key}` }));
}

function blocked(tool: Tool) {
  return new HttpError(402, tool === "generator"
    ? "You've used today's free links. They come back tomorrow, or upgrade for unlimited runs with far more links."
    : "You've used your free audit. Upgrade to a paid plan for unlimited audits and PDF reports.");
}

const usageOf = (signedIn: boolean, used: number): ToolUsage =>
  ({ pro: false, signedIn, scope: "free", limit: FREE_RUNS, used, remaining: Math.max(FREE_RUNS - used, 0) });

// The visitor's free allowance, without counting a use.
export async function toolUsage(request: Request, tool: Tool): Promise<ToolUsage> {
  const id = await identity(request);
  if (id.pro) return { pro: true, signedIn: true, scope: "pro", limit: FREE_RUNS, used: 0, remaining: null };
  const keys = keysFor(tool, id);
  try {
    const { data, error } = await db().from("lp_tool_usage").select("key, day, count").in("key", keys.map(k => k.key)).in("day", [...new Set(keys.map(k => k.day))]);
    if (error) throw error;
    const count = (k: Key) => data?.find(row => row.key === k.key && row.day === k.day)?.count ?? 0;
    // Remaining is the tightest of all the keys.
    const remaining = Math.min(FREE_RUNS, ...keys.map(k => Math.max(0, k.limit - count(k))));
    return usageOf(!!id.user, FREE_RUNS - remaining);
  } catch {
    return usageOf(!!id.user, 0);
  }
}

// Counts one use. Throws 401 for guests (sign in first) and 402 (upgrade to Pro) when the free use is gone.
// Pass `user` when the caller already resolved it, to skip a second auth lookup.
export async function consumeTool(request: Request, tool: Tool, user?: User | null): Promise<ToolUsage> {
  const id = await identity(request, user);
  if (id.pro) return { pro: true, signedIn: true, scope: "pro", limit: FREE_RUNS, used: 0, remaining: null };
  if (!id.user) throw new HttpError(401, tool === "generator" ? "Sign in free to get your 3 free backlinks for today." : "Sign in free to see the full audit.");
  if (id.user && isDisposableEmail(id.user.email ?? "")) {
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
    const results = keys.map(k => hit(`free:${k.key}:${k.day}`, k.limit, k.daily ? DAY : 365 * DAY));
    used = results.every(r => r.allowed) ? keys[0].limit - results[0].remaining : null;
  }
  if (used === null) throw blocked(tool);
  return usageOf(!!id.user, used);
}

// Guest audit teasers (score + top issues), capped per IP so they can't be farmed. Returns false when used up.
export async function consumeTeaser(request: Request, tool: Tool) {
  const key = `${tool}:teaser-ip:${ipHash(request)}`;
  try {
    const { data, error } = await db().rpc("lp_consume_free", { p_keys: [key], p_days: [today()], p_limits: [TEASERS_DAILY] });
    if (error) throw error;
    return data !== null;
  } catch {
    return hit(`teaser:${key}`, TEASERS_DAILY, 24 * 60 * 60 * 1000).allowed;
  }
}

// Anonymous identifiers for the usage log (admin: unique devices, guest → signup → Pro).
export const usageIds = (request: Request) => ({ device_hash: deviceId(request) ? hashed(`device:${deviceId(request)}`) : null, ip_hash: ipHash(request) });
