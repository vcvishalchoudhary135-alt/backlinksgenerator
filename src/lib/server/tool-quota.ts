// Free-use limits for the generator and the Website Audit, hard to dodge with extra accounts.
//
//   Guest (no account):  GUEST_RUNS free uses per device, ever, then sign up.
//   Free account:        DAILY_RUNS uses a day, shared by every account on the same device.
//   Any free use:        at most IP_DAILY a day per IP, a looser cap that tolerates shared
//                        mobile IPs (CGNAT) but stops cookie-clearing loops.
//   Pro:                 unlimited, on any device or network.
//
// A use is allowed only when every key that applies is under its limit, and all of them are
// counted together in one database call (lp_consume_free), so the check can't be raced.
// The device ID is an anonymous random cookie set in src/proxy.ts; IPs are stored hashed.
// Until the lp_tool_usage migration has run, an in-memory counter stands in.
import { createHash } from "node:crypto";
import type { User } from "@supabase/supabase-js";
import { db, FREE_RUNS_PER_DAY, getProfile, HttpError, optionalUser } from "./supabase-admin";
import { clientIp, hit } from "./rate-limit";
import { isDisposableEmail } from "../disposable-emails";

export const GUEST_RUNS = 1;
export const DAILY_RUNS = FREE_RUNS_PER_DAY;
export const IP_DAILY = 10;
// Lifetime counters are stored under this fixed "day".
const LIFETIME = "2000-01-01";
const DEVICE_RE = /^[a-f0-9]{32}$/;

export type Tool = "generator" | "site-audit";
export type ToolUsage = {
  pro: boolean;
  signedIn: boolean;
  /** "guest": lifetime allowance before signup; "daily": per-day allowance for free accounts. */
  scope: "guest" | "daily" | "pro";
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
  const ip: Key = { key: `ip:${id.ip}`, day: today(), limit: IP_DAILY, daily: true };
  let keys: Key[];
  if (!id.user) {
    // Without a cookie (blocked or cleared) the IP is the only guard, so the guest allowance resets daily per IP.
    keys = id.device
      ? [{ key: `guest:${id.device}`, day: LIFETIME, limit: GUEST_RUNS, daily: false }, ip]
      : [{ key: `guest-ip:${id.ip}`, day: today(), limit: GUEST_RUNS, daily: true }, ip];
  } else {
    keys = [
      { key: `user:${id.user.id}`, day: today(), limit: DAILY_RUNS, daily: true },
      ...(id.device ? [{ key: `device:${id.device}`, day: today(), limit: DAILY_RUNS, daily: true }] : []),
      ip,
    ];
  }
  return keys.map(k => ({ ...k, key: `${tool}:${k.key}` }));
}

function blocked(tool: Tool, signedIn: boolean) {
  const what = tool === "generator" ? "run" : "audit";
  return new HttpError(402, signedIn
    ? `You've used your ${DAILY_RUNS} free ${what}s for today. Upgrade to Pro for unlimited ${what}s, or come back tomorrow.`
    : `You've used your free ${what}. Sign up free to get ${DAILY_RUNS} ${what}s a day, or upgrade to Pro for unlimited.`);
}

const usageOf = (signedIn: boolean, limit: number, used: number): ToolUsage =>
  ({ pro: false, signedIn, scope: signedIn ? "daily" : "guest", limit, used, remaining: Math.max(limit - used, 0) });

// Today's allowance (or the guest's lifetime one), without counting a use.
export async function toolUsage(request: Request, tool: Tool): Promise<ToolUsage> {
  const id = await identity(request);
  if (id.pro) return { pro: true, signedIn: true, scope: "pro", limit: DAILY_RUNS, used: 0, remaining: null };
  const keys = keysFor(tool, id);
  const main = keys[0];
  try {
    const { data, error } = await db().from("lp_tool_usage").select("key, day, count").in("key", keys.map(k => k.key)).in("day", [...new Set(keys.map(k => k.day))]);
    if (error) throw error;
    const count = (k: Key) => data?.find(row => row.key === k.key && row.day === k.day)?.count ?? 0;
    // Remaining is the tightest of all the keys, shown against the main allowance.
    const remaining = Math.min(main.limit, ...keys.map(k => Math.max(0, k.limit - count(k))));
    return usageOf(!!id.user, main.limit, main.limit - remaining);
  } catch {
    return usageOf(!!id.user, main.limit, 0);
  }
}

// Counts one use, or throws 402 (sign up / upgrade) when any limit is reached.
// Pass `user` when the caller already resolved it, to skip a second auth lookup.
export async function consumeTool(request: Request, tool: Tool, user?: User | null): Promise<ToolUsage> {
  const id = await identity(request, user);
  if (id.pro) return { pro: true, signedIn: true, scope: "pro", limit: DAILY_RUNS, used: 0, remaining: null };
  if (id.user && isDisposableEmail(id.user.email ?? "")) {
    throw new HttpError(403, "Free runs need a permanent email address. Sign up with your real email, or upgrade to Pro.");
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
  if (used === null) throw blocked(tool, !!id.user);
  return usageOf(!!id.user, keys[0].limit, used);
}

// Anonymous identifiers for the usage log (admin: unique devices, guest → signup).
export const usageIds = (request: Request) => ({ device_hash: deviceId(request) ? hashed(`device:${deviceId(request)}`) : null, ip_hash: ipHash(request) });
