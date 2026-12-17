import { track } from "../../../../../../lib/server/activity";
import { cleanText, UUID } from "../../../../../../lib/server/support";
import { db, fail, HttpError, requireAdmin } from "../../../../../../lib/server/supabase-admin";

// The admin replies ({ body }) or adds a private note ({ body, internal: true }).
// A reply marks the ticket "answered" and unread for the user; a note changes nothing they can see.
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireAdmin(request);
    const { id } = await params;
    if (!UUID.test(id)) throw new HttpError(404, "Ticket not found.");
    const body = await request.json().catch(() => ({}));
    const text = cleanText(body.body, 5000);
    if (!text) throw new HttpError(400, "Write a message first.");
    const internal = body.internal === true;
    const { data: ticket } = await db().from("lp_tickets").select("id, ref, user_id").eq("id", id).maybeSingle();
    if (!ticket) throw new HttpError(404, "Ticket not found.");
    const { data: message, error } = await db().from("lp_ticket_messages").insert({ ticket_id: id, author: "admin", body: text, internal }).select("id, author, body, internal, created_at").single();
    if (error) throw error;
    if (!internal) {
      // Guests can't see replies in the app; their reply goes out by hand from your email.
      await db().from("lp_tickets").update({ status: "answered", unread_user: !!ticket.user_id, last_message_at: new Date().toISOString() }).eq("id", id);
    }
    await track("admin", ticket.user_id, `${internal ? "Added a note to" : "Replied to"} ticket ${ticket.ref}`);
    return Response.json({ message });
  } catch (cause) {
    return fail(cause);
  }
}
