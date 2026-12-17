import { isEventKind, TOOL_EVENTS } from "../../../../lib/activity";
import { db, fail, requireAdmin } from "../../../../lib/server/supabase-admin";

type EventRow = { id: number; user_id: string | null; kind: string; detail: string; amount: number | null; currency: string | null; device: string | null; created_at: string };
const PAGE_SIZE = 50;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// One page of the activity log, newest first: ?days=7|30|90&kind=&tool=&q=<email or detail>&user=<id>&page=0
export async function GET(request: Request) {
  try {
    await requireAdmin(request);
    const params = new URL(request.url).searchParams;
    const days = [7, 30, 90].includes(Number(params.get("days"))) ? Number(params.get("days")) : 30;
    const page = Math.max(0, Math.floor(Number(params.get("page")) || 0));
    const kind = params.get("kind");
    const tool = TOOL_EVENTS.find(name => name === params.get("tool"));
    const user = UUID.test(params.get("user") ?? "") ? params.get("user") : null;
    // Characters that would break PostgREST's or() filter syntax are dropped.
    const q = (params.get("q") ?? "").replace(/[,()%*\\"]/g, " ").trim().slice(0, 100);
    const since = new Date(Date.now() - days * 86_400_000).toISOString();

    let query = db().from("lp_events").select("id, user_id, kind, detail, amount, currency, device, created_at", { count: "exact" }).gte("created_at", since);
    if (isEventKind(kind)) query = query.eq("kind", kind);
    if (tool) query = query.eq("kind", "tool").like("detail", `${tool}%`);
    if (user) query = query.eq("user_id", user);
    if (q) {
      const { data: people } = await db().from("lp_profiles").select("id").ilike("email", `%${q}%`).limit(100);
      const ids = (people ?? []).map(p => p.id);
      query = query.or([`detail.ilike.*${q}*`, ...(ids.length ? [`user_id.in.(${ids.join(",")})`] : [])].join(","));
    }
    const [result, counts] = await Promise.all([
      query.order("created_at", { ascending: false }).order("id", { ascending: false }).range(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE - 1),
      db().rpc("lp_event_counts", { p_since: since, p_user: user }),
    ]);
    if (result.error) {
      // Before the migration runs there is no table.
      if (/lp_events/.test(result.error.message) && /does not exist|schema cache/i.test(result.error.message)) {
        return Response.json({ ready: false, events: [], total: 0, page: 0, size: PAGE_SIZE, counts: {} });
      }
      throw result.error;
    }
    const events = (result.data ?? []) as EventRow[];
    const ids = [...new Set(events.map(e => e.user_id).filter((id): id is string => !!id))];
    const emails = new Map<string, string>();
    if (ids.length) {
      const { data } = await db().from("lp_profiles").select("id, email").in("id", ids);
      for (const row of data ?? []) emails.set(row.id, row.email);
    }
    return Response.json({
      ready: true,
      events: events.map(e => ({ ...e, email: e.user_id ? emails.get(e.user_id) ?? null : null })),
      total: result.count ?? 0,
      page,
      size: PAGE_SIZE,
      counts: Object.fromEntries(((counts.data ?? []) as { kind: string; n: number }[]).map(row => [row.kind, Number(row.n)])),
    });
  } catch (cause) {
    return fail(cause);
  }
}
