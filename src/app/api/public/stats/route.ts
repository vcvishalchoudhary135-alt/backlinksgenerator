import { db, fail } from "../../../../lib/server/supabase-admin";

// Public, honest numbers for the homepage: how many accounts exist, rounded DOWN to the nearest
// 10 (shown as "50+"). Cached at the CDN for an hour so it costs one count query per hour.
export async function GET() {
  try {
    const { count } = await db().from("lp_profiles").select("id", { count: "exact", head: true });
    const users = Math.max(0, (count ?? 0) - 1); // minus the admin account
    const rounded = users >= 20 ? Math.floor(users / 10) * 10 : users;
    return Response.json({ users: rounded }, { headers: { "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400" } });
  } catch (cause) {
    return fail(cause);
  }
}
