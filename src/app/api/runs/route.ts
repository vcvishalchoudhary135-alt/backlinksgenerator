import { db, fail, HttpError, requireUser } from "../../../lib/server/supabase-admin";

export async function GET(request: Request) {
  try {
    const user = await requireUser(request);
    const { data, error } = await db()
      .from("lp_runs")
      .select("id, target_url, links_total, links_success, created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(200);
    if (error) throw error;
    return Response.json({ runs: data });
  } catch (cause) {
    return fail(cause);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireUser(request);
    const body = await request.json().catch(() => ({}));
    const targetUrl = String(body.targetUrl ?? "").slice(0, 2048);
    const linksTotal = Math.max(0, Math.floor(Number(body.linksTotal) || 0));
    const linksSuccess = Math.min(linksTotal, Math.max(0, Math.floor(Number(body.linksSuccess) || 0)));
    if (!targetUrl) throw new HttpError(400, "targetUrl is required.");
    const { data, error } = await db()
      .from("lp_runs")
      .insert({ user_id: user.id, target_url: targetUrl, links_total: linksTotal, links_success: linksSuccess })
      .select("id, target_url, links_total, links_success, created_at")
      .single();
    if (error) throw error;
    return Response.json({ run: data });
  } catch (cause) {
    return fail(cause);
  }
}
