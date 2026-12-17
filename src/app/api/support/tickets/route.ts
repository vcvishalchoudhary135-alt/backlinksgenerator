import { track } from "../../../../lib/server/activity";
import { isDisposableEmail } from "../../../../lib/disposable-emails";
import { cleanText, consumeDaily, createTicket, TICKET_KINDS, visitorKeys } from "../../../../lib/server/support";
import type { TicketKind } from "../../../../lib/server/support";
import { db, fail, HttpError, optionalUser, requireUser } from "../../../../lib/server/supabase-admin";

// The signed-in user's tickets, newest activity first, with the unread count for the sidebar.
export async function GET(request: Request) {
  try {
    const user = await requireUser(request);
    const { data, error } = await db().from("lp_tickets")
      .select("id, ref, kind, subject, status, priority, unread_user, last_message_at, created_at")
      .eq("user_id", user.id).order("last_message_at", { ascending: false }).limit(200);
    if (error) return Response.json({ tickets: [], unread: 0, ready: false });
    return Response.json({ tickets: data, unread: (data ?? []).filter(t => t.unread_user).length, ready: true });
  } catch (cause) {
    return fail(cause);
  }
}

// A new ticket. Signed in: { kind, subject?, message }. Guest: also { name, email }.
// `website` is a hidden field real people leave empty; bots that fill it get a quiet "ok".
export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const user = await optionalUser(request).catch(() => null);
    const kind = (TICKET_KINDS as readonly string[]).includes(body.kind) ? body.kind as TicketKind : "question";
    const message = cleanText(body.message, 5000);
    if (message.length < 10) throw new HttpError(400, "Please describe it in a few more words (at least 10 characters).");
    const subject = cleanText(body.subject, 140) || cleanText(message.split("\n")[0], 80);
    if (subject.length < 3) throw new HttpError(400, "Add a short subject.");
    if (cleanText(body.website, 200)) return Response.json({ ok: true, ref: "BG-RECEIVED" });

    let guestName = "", guestEmail = "";
    if (!user) {
      guestName = cleanText(body.name, 80);
      guestEmail = cleanText(body.email, 200).toLowerCase();
      if (!guestName) throw new HttpError(400, "Please add your name.");
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(guestEmail)) throw new HttpError(400, "Please add a valid email so we can reply.");
      if (isDisposableEmail(guestEmail)) throw new HttpError(400, "Please use a permanent email address so we can reply.");
    }
    await consumeDaily(visitorKeys("support", request, user?.id ?? null, 10, 3), "You've sent a lot of requests today. Please wait for our reply, or try again tomorrow.");
    const source = body.source === "widget" || body.source === "assistant" ? body.source : "dashboard";
    const ticket = await createTicket({
      userId: user?.id ?? null, guestName, guestEmail, kind, subject, message, source,
      pageUrl: cleanText(body.page, 500), userAgent: cleanText(request.headers.get("user-agent"), 300),
    });
    await track("support", user?.id ?? null, `New ${kind} ${ticket.ref}: ${subject}`, { request });
    // Guests only get the reference number: there is no link to a guest ticket.
    return Response.json(user ? { ok: true, ref: ticket.ref, id: ticket.id } : { ok: true, ref: ticket.ref });
  } catch (cause) {
    return fail(cause);
  }
}
