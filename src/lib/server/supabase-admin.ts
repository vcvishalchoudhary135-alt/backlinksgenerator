import { createClient } from "@supabase/supabase-js";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import { FREE_LINKS, PLANS, toTier } from "../site";
import type { Tier } from "../site";

export const FREE_LINKS_PER_RUN = FREE_LINKS;
export const FREE_RUNS_PER_DAY = 3;

export type ProfileRow = {
  id: string;
  email: string;
  plan: "free" | "pro";
  // Which paid plan; only meaningful while plan is "pro".
  tier: Tier;
  pro_until: string | null;
  runs_today: number;
  last_run_date: string | null;
};

let admin: SupabaseClient | null = null;

// Service-role client. Bypasses RLS, so it must only ever run on the server.
export function db() {
  if (admin) return admin;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  // Either the new secret key (sb_secret_...) or the legacy service_role key.
  const key = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new HttpError(500, "Server is missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SECRET_KEY.");
  admin = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  return admin;
}

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export function fail(cause: unknown) {
  if (cause instanceof HttpError) return Response.json({ error: cause.message }, { status: cause.status });
  console.error(cause);
  return Response.json({ error: "Something went wrong" }, { status: 500 });
}

// Returns the signed-in user, or null for guests (no token or the anon key).
export async function optionalUser(request: Request): Promise<User | null> {
  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  const publicKeys = [
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    process.env.SUPABASE_PUBLISHABLE_KEY,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  ];
  if (!token || token.startsWith("sb_publishable_") || publicKeys.includes(token)) return null;
  const { data, error } = await db().auth.getUser(token);
  // A wrong SUPABASE_SECRET_KEY also answers 401. Say so, or every signed-in visitor is asked to sign in again.
  if (error && /invalid api key/i.test(error.message)) {
    console.error("SUPABASE_SECRET_KEY is not a valid key for this Supabase project. Check .env.local or the Vercel settings.");
    throw new HttpError(503, "You're signed in, but our server is not set up correctly. Please try again later.");
  }
  if (error || !data.user) throw new HttpError(401, "Your session has expired. Please sign in again.");
  return data.user;
}

export async function requireUser(request: Request) {
  const user = await optionalUser(request);
  if (!user) throw new HttpError(401, "Please sign in first.");
  return user;
}

// The admin must match ADMIN_EMAIL *and* carry the lp_admin flag, which only the
// server sets (in /api/admin/login, after checking ADMIN_PASSWORD). The flag stops
// someone who signs up through the customer login with the admin email.
export function isAdmin(user: User) {
  const adminEmail = process.env.ADMIN_EMAIL || process.env.NEXT_PUBLIC_ADMIN_EMAIL;
  return !!adminEmail && user.email?.toLowerCase() === adminEmail.toLowerCase() && user.app_metadata?.lp_admin === true;
}

export async function requireAdmin(request: Request) {
  const user = await requireUser(request);
  if (!isAdmin(user)) throw new HttpError(403, "Admin access only.");
  return user;
}

// Loads the profile, creating it if the signup trigger missed it, and
// downgrades a Pro pass that has run out.
export async function getProfile(user: User): Promise<ProfileRow> {
  const { data, error } = await db()
    .from("lp_profiles")
    .upsert({ id: user.id, email: user.email ?? "" }, { onConflict: "id", ignoreDuplicates: true })
    .select()
    .maybeSingle();
  if (error) throw error;
  let profile = data as ProfileRow | null;
  if (!profile) {
    const existing = await db().from("lp_profiles").select().eq("id", user.id).single();
    if (existing.error) throw existing.error;
    profile = existing.data as ProfileRow;
  }
  if (profile.plan === "pro" && profile.pro_until && new Date(profile.pro_until) < new Date()) {
    const { data: downgraded, error: downgradeError } = await db()
      .from("lp_profiles").update({ plan: "free" }).eq("id", user.id).select().single();
    if (downgradeError) throw downgradeError;
    profile = downgraded as ProfileRow;
  }
  const today = new Date().toISOString().slice(0, 10);
  if (profile.last_run_date !== today) profile = { ...profile, runs_today: 0 };
  // Until the plans migration runs there is no tier column; paid then means the top plan.
  return { ...profile, tier: toTier(profile.tier) };
}

// Links per run for a profile: FREE_LINKS a day free, then the paid plan's limit (null = every link).
export function linksPerRun(profile: Pick<ProfileRow, "plan" | "tier"> | null) {
  if (profile?.plan !== "pro") return FREE_LINKS_PER_RUN;
  return PLANS[profile.tier].links ?? Infinity;
}

// Supabase returns at most 1000 rows per request, so read in pages, a few at a
// time. max caps the rows read, so a growing table can never stall a request.
const PAGE = 1000;
export async function selectAll<T>(build: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>, max = 20_000, parallel = 4) {
  const rows: T[] = [];
  for (let from = 0; from < max; from += PAGE * parallel) {
    const starts = Array.from({ length: parallel }, (_, i) => from + i * PAGE).filter(start => start < max);
    const pages = await Promise.all(starts.map(start => build(start, Math.min(start + PAGE, max) - 1)));
    for (const { data, error } of pages) {
      if (error) throw error;
      rows.push(...(data ?? []));
    }
    if (pages.some(page => !page.data || page.data.length < PAGE)) break;
  }
  return rows.slice(0, max);
}
