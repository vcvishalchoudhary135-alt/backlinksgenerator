import { track } from "../../../../../lib/server/activity";
import { db, fail, HttpError, requireAdmin } from "../../../../../lib/server/supabase-admin";
import { isTier, PLANS, toTier } from "../../../../../lib/site";

// Grant a paid plan (any tier) for N days, extending any
// remaining time, or revoke it.
export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireAdmin(request);
    const { id } = await params;
    const body = await request.json().catch(() => ({}));
    const { data: profile, error } = await db().from("lp_profiles").select("plan, pro_until").eq("id", id).maybeSingle();
    if (error) throw error;
    if (!profile) throw new HttpError(404, "User not found.");

    let patch: { plan: string; pro_until: string | null; tier?: string };
    if (body.action === "grant") {
      const days = Math.min(3650, Math.max(1, Math.floor(Number(body.days) || 30)));
      const currentEnd = profile.plan === "pro" && profile.pro_until ? new Date(profile.pro_until).getTime() : 0;
      patch = { plan: "pro", pro_until: new Date(Math.max(Date.now(), currentEnd) + days * 86_400_000).toISOString() };
      if (isTier(body.tier)) patch.tier = body.tier;
    } else if (body.action === "revoke") {
      patch = { plan: "free", pro_until: null };
    } else {
      throw new HttpError(400, "Use action 'grant' or 'revoke'.");
    }
    const { data, error: updateError } = await db().from("lp_profiles").update(patch).eq("id", id).select().single();
    if (updateError) throw updateError;
    await track("admin", id, patch.plan === "pro" ? `Gave ${PLANS[toTier(data.tier)].name} until ${new Date(patch.pro_until!).toDateString()}` : "Removed the paid plan");
    return Response.json({ profile: data });
  } catch (cause) {
    return fail(cause);
  }
}

// Delete the account. Profile, runs, sites, support tickets and payments go with it (on delete cascade);
// usage and tool events keep their rows with user_id set to null.
export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const admin = await requireAdmin(request);
    const { id } = await params;
    if (id === admin.id) throw new HttpError(400, "You can't delete your own admin account.");
    const { error } = await db().auth.admin.deleteUser(id);
    if (error) throw new HttpError(error.status === 404 ? 404 : 500, error.message);
    await track("admin", null, `Deleted account ${id.slice(0, 8)}`);
    return Response.json({ deleted: id });
  } catch (cause) {
    return fail(cause);
  }
}
