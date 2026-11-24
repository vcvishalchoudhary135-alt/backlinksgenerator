import { db, fail, requireAdmin, selectAll } from "../../../../lib/server/supabase-admin";

type Row = { id: string; ref: string; user_id: string | null; guest_name: string | null; guest_email: string | null; kind: string; subject: string; status: string; priority: string; source: string; unread_admin: boolean; last_message_at: string; created_at: string };

// The admin Support inbox: every ticket (guests included) with who sent it, plus counts.
export async function GET(request: Request) {
  try {
    await requireAdmin(request);
    let rows: Row[];
    try {
      rows = await selectAll<Row>((from, to) => db().from("lp_tickets")
        .select("id, ref, user_id, guest_name, guest_email, kind, subject, status, priority, source, unread_admin, last_message_at, created_at")
        .order("last_message_at", { ascending: false }).range(from, to) as unknown as PromiseLike<{ data: Row[] | null; error: unknown }>, 5000);
    } catch {
      return Response.json({ ready: false, tickets: [], counts: null });
    }
    const ids = [...new Set(rows.map(row => row.user_id).filter(Boolean))] as string[];
    const emails = new Map<string, string>();
    for (let i = 0; i < ids.length; i += 200) {
      const { data } = await db().from("lp_profiles").select("id, email").in("id", ids.slice(i, i + 200));
      for (const profile of data ?? []) emails.set(profile.id, profile.email);
    }
    const open = rows.filter(row => row.status !== "closed");
    return Response.json({
      ready: true,
      tickets: rows.map(row => ({ ...row, email: row.user_id ? emails.get(row.user_id) ?? null : row.guest_email, guest: !row.user_id })),
      counts: {
        open: open.length,
        unread: rows.filter(row => row.unread_admin).length,
        question: open.filter(row => row.kind === "question").length,
        bug: open.filter(row => row.kind === "bug").length,
        idea: open.filter(row => row.kind === "idea").length,
        urgent: open.filter(row => row.priority === "urgent" || row.priority === "high").length,
      },
    });
  } catch (cause) {
    return fail(cause);
  }
}
