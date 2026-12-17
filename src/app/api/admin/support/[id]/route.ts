import { track } from "../../../../../lib/server/activity";
import { PRIORITIES, TICKET_STATUSES, UUID } from "../../../../../lib/server/support";
import { db, fail, HttpError, requireAdmin } from "../../../../../lib/server/supabase-admin";
import { PLANS, toTier } from "../../../../../lib/site";

// One ticket for the admin: every message (notes included), who sent it and their account
// context. Opening it marks the user's messages as read.
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireAdmin(request);
    const { id } = await params;
    if (!UUID.test(id)) throw new HttpError(404, "Ticket not found.");
    const { data: ticket, error } = await db().from("lp_tickets").select("*").eq("id", id).maybeSingle();
    if (error) throw error;
    if (!ticket) throw new HttpError(404, "Ticket not found.");
    const [messages, reward, profile, runs, sites] = await Promise.all([
      db().from("lp_ticket_messages").select("id, author, body, internal, created_at").eq("ticket_id", id).order("created_at").limit(1000),
      db().from("lp_reward_grants").select("granted_at, pro_until").eq("ticket_id", id).maybeSingle(),
      ticket.user_id ? db().from("lp_profiles").select("email, plan, tier, pro_until, created_at").eq("id", ticket.user_id).maybeSingle() : Promise.resolve({ data: null }),
      ticket.user_id ? db().from("lp_runs").select("id", { count: "exact", head: true }).eq("user_id", ticket.user_id) : Promise.resolve({ count: 0 }),
      ticket.user_id ? db().from("lp_sites").select("id", { count: "exact", head: true }).eq("user_id", ticket.user_id) : Promise.resolve({ count: 0 }),
    ]);
    if (ticket.unread_admin) await db().from("lp_tickets").update({ unread_admin: false }).eq("id", id);
    const p = profile.data as { email: string; plan: string; tier: string; pro_until: string | null; created_at: string } | null;
    return Response.json({
      ticket: { ...ticket, unread_admin: false },
      messages: messages.data ?? [],
      reward: reward.data ?? null,
      user: p ? { email: p.email, plan: p.plan === "pro" ? PLANS[toTier(p.tier)].name : "Free", pro_until: p.plan === "pro" ? p.pro_until : null, joined: p.created_at, runs: runs.count ?? 0, sites: sites.count ?? 0 } : null,
    });
  } catch (cause) {
    return fail(cause);
  }
}

// Change status and/or priority: { status?, priority? }.
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireAdmin(request);
    const { id } = await params;
    if (!UUID.test(id)) throw new HttpError(404, "Ticket not found.");
    const body = await request.json().catch(() => ({}));
    const update: Record<string, string> = {};
    if ((TICKET_STATUSES as readonly string[]).includes(body.status)) update.status = body.status;
    if ((PRIORITIES as readonly string[]).includes(body.priority)) update.priority = body.priority;
    if (!Object.keys(update).length) throw new HttpError(400, "Send a valid status or priority.");
    const { data: ticket, error } = await db().from("lp_tickets").update(update).eq("id", id).select("ref, user_id").maybeSingle();
    if (error) throw error;
    if (!ticket) throw new HttpError(404, "Ticket not found.");
    await track("admin", ticket.user_id, `Ticket ${ticket.ref}: ${Object.values(update).join(", ")}`);
    return Response.json({ ok: true, ...update });
  } catch (cause) {
    return fail(cause);
  }
}
