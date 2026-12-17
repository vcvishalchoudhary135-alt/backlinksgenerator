import { track } from "../../../../../../lib/server/activity";
import { UUID } from "../../../../../../lib/server/support";
import { db, fail, HttpError, requireAdmin } from "../../../../../../lib/server/supabase-admin";

// "We built it": gives the idea's author exactly one month of Pro, once per ticket.
// lp_grant_idea_reward does it all-or-nothing and its unique ticket_id blocks a second grant.
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireAdmin(request);
    const { id } = await params;
    if (!UUID.test(id)) throw new HttpError(404, "Ticket not found.");
    const { data, error } = await db().rpc("lp_grant_idea_reward", { p_ticket: id });
    if (error) {
      const known = /already rewarded|only feature ideas|guest tickets|not found|duplicate key/i.exec(error.message);
      if (known) throw new HttpError(409, /duplicate key/i.test(error.message) ? "This idea was already rewarded." : error.message.replace(/^.*?:\s*/, ""));
      throw error;
    }
    const { data: ticket } = await db().from("lp_tickets").select("ref, user_id").eq("id", id).maybeSingle();
    await track("admin", ticket?.user_id ?? null, `Rewarded the idea in ticket ${ticket?.ref ?? id.slice(0, 8)}`);
    return Response.json({ ok: true, pro_until: data });
  } catch (cause) {
    return fail(cause);
  }
}
