import { track } from "../../../../../lib/server/activity";
import { db, fail, HttpError, requireAdmin } from "../../../../../lib/server/supabase-admin";

export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireAdmin(request);
    const { id } = await params;
    const body = await request.json().catch(() => ({}));
    const patch: { tier?: string; active?: boolean } = {};
    if (body.tier === "free" || body.tier === "pro") patch.tier = body.tier;
    if (typeof body.active === "boolean") patch.active = body.active;
    if (!Object.keys(patch).length) throw new HttpError(400, "Nothing to update.");
    const { data, error } = await db().from("lp_templates").update(patch).eq("id", id).select().maybeSingle();
    if (error) throw error;
    if (!data) throw new HttpError(404, "Template not found.");
    await track("admin", null, `Template ${data.name}: ${Object.entries(patch).map(([key, value]) => `${key} ${value}`).join(", ")}`);
    return Response.json({ template: data });
  } catch (cause) {
    return fail(cause);
  }
}
