import { UUID } from "../../../../../lib/server/support";
import { db, fail, HttpError, requireUser } from "../../../../../lib/server/supabase-admin";

// One of the user's own tickets with its conversation (admin notes left out). Opening it
// marks the admin's replies as read.
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser(request);
    const { id } = await params;
    if (!UUID.test(id)) throw new HttpError(404, "Ticket not found.");
    const { data: ticket, error } = await db().from("lp_tickets")
      .select("id, ref, kind, subject, status, priority, unread_user, last_message_at, created_at")
      .eq("id", id).eq("user_id", user.id).maybeSingle();
    if (error) throw error;
    if (!ticket) throw new HttpError(404, "Ticket not found.");
    const { data: messages, error: messagesError } = await db().from("lp_ticket_messages")
      .select("id, author, body, created_at").eq("ticket_id", id).eq("internal", false).order("created_at").limit(500);
    if (messagesError) throw messagesError;
    if (ticket.unread_user) await db().from("lp_tickets").update({ unread_user: false }).eq("id", id);
    return Response.json({ ticket: { ...ticket, unread_user: false }, messages });
  } catch (cause) {
    return fail(cause);
  }
}
