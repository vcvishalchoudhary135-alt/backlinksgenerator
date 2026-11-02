import { db, fail, HttpError, requireUser } from "../../../../lib/server/supabase-admin";

// Turns weekly runs on or off for one of the user's saved sites.
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser(request);
    const { id } = await params;
    const body = await request.json().catch(() => ({}));
    if (typeof body.weekly !== "boolean") throw new HttpError(400, "Send { weekly: true | false }.");
    const { data, error } = await db().from("lp_sites").update({ weekly: body.weekly }).eq("id", id).eq("user_id", user.id).select("id, weekly").maybeSingle();
    if (error) throw error;
    if (!data) throw new HttpError(404, "Site not found.");
    return Response.json({ site: data });
  } catch (cause) {
    return fail(cause);
  }
}

// Removes a saved site. Its runs stay in the run history.
export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser(request);
    const { id } = await params;
    const { error } = await db().from("lp_sites").delete().eq("id", id).eq("user_id", user.id);
    if (error) throw error;
    return Response.json({ ok: true });
  } catch (cause) {
    return fail(cause);
  }
}
