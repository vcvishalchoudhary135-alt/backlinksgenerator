import { track } from "../../../../../../lib/server/activity";
import { cleanText, consumeDaily, UUID } from "../../../../../../lib/server/support";
import { db, fail, HttpError, requireUser } from "../../../../../../lib/server/supabase-admin";

// The user replies on their own ticket. A reply reopens an answered or closed ticket.
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser(request);
    const { id } = await params;
    if (!UUID.test(id)) throw new HttpError(404, "Ticket not found.");
    const body = await request.json().catch(() => ({}));
    const text = cleanText(body.body, 5000);
    if (!text) throw new HttpError(400, "Write a message first.");
    const { data: ticket } = await db().from("lp_tickets").select("id, ref").eq("id", id).eq("user_id", user.id).maybeSingle();
    if (!ticket) throw new HttpError(404, "Ticket not found.");
    await consumeDaily([{ key: `support-reply:user:${user.id}`, limit: 60 }], "That's a lot of messages today. Please wait for our reply.");
    const { data: message, error } = await db().from("lp_ticket_messages").insert({ ticket_id: id, author: "user", body: text }).select("id, author, body, created_at").single();
    if (error) throw error;
    await db().from("lp_tickets").update({ status: "open", unread_admin: true, last_message_at: new Date().toISOString() }).eq("id", id);
    await track("support", user.id, `Replied on ticket ${ticket.ref}`, { request });
    return Response.json({ message });
  } catch (cause) {
    return fail(cause);
  }
}
