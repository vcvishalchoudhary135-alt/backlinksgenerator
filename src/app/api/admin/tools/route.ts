import { db, fail, requireAdmin, selectAll } from "../../../../lib/server/supabase-admin";

type EventRow = { id: number; tool: string; user_id: string | null; plan: string; device_hash: string | null; device: string | null; target_host: string | null; created_at: string };

const TOOLS = ["generator", "site-audit", "audit-report", "link-check", "authority", "pagespeed"] as const;
const day = (iso: string) => iso.slice(0, 10);

// Who used which tool, for the admin's Tools tab: totals per tool, a daily
// series, top checked sites and the latest uses with the user's email.
// Reads at most 50,000 events from the chosen window.
export async function GET(request: Request) {
  try {
    await requireAdmin(request);
    const params = new URL(request.url).searchParams;
    const days = [7, 30, 90].includes(Number(params.get("days"))) ? Number(params.get("days")) : 30;
    const since = new Date();
    since.setUTCHours(0, 0, 0, 0);
    since.setUTCDate(since.getUTCDate() - (days - 1));

    let events: EventRow[];
    try {
      events = await selectAll<EventRow>((from, to) => db().from("lp_tool_events")
        .select("id, tool, user_id, plan, device_hash, device, target_host, created_at")
        .gte("created_at", since.toISOString())
        .order("created_at", { ascending: false })
        .range(from, to), 50_000);
    } catch {
      return Response.json({ ready: false, days, tools: [], daily: [], topTargets: [], recent: [] });
    }

    const userIds = [...new Set(events.slice(0, 200).map(e => e.user_id).filter((id): id is string => !!id))];
    const emails = new Map<string, string>();
    for (let i = 0; i < userIds.length; i += 200) {
      const { data } = await db().from("lp_profiles").select("id, email").in("id", userIds.slice(i, i + 200));
      for (const row of data ?? []) emails.set(row.id, row.email);
    }

    const tools = TOOLS.map(tool => {
      const list = events.filter(e => e.tool === tool);
      return {
        tool,
        uses: list.length,
        users: new Set(list.map(e => e.user_id).filter(Boolean)).size,
        guests: new Set(list.filter(e => !e.user_id).map(e => e.device_hash ?? "unknown")).size,
        guestUses: list.filter(e => !e.user_id).length,
      };
    });

    const daily = new Map<string, Record<string, number>>();
    for (let d = new Date(since); d <= new Date(); d.setUTCDate(d.getUTCDate() + 1)) daily.set(day(d.toISOString()), { all: 0 });
    for (const e of events) {
      const bucket = daily.get(day(e.created_at));
      if (!bucket) continue;
      bucket.all++;
      bucket[e.tool] = (bucket[e.tool] ?? 0) + 1;
    }

    const targetCounts = new Map<string, number>();
    for (const e of events) if (e.target_host) targetCounts.set(`${e.tool}|${e.target_host}`, (targetCounts.get(`${e.tool}|${e.target_host}`) ?? 0) + 1);

    return Response.json({
      ready: true,
      days,
      capped: events.length >= 50_000,
      tools,
      daily: [...daily].map(([date, counts]) => ({ date, ...counts })),
      topTargets: [...targetCounts].sort((a, b) => b[1] - a[1]).slice(0, 50).map(([key, uses]) => {
        const [tool, host] = key.split("|");
        return { tool, host, uses };
      }),
      recent: events.slice(0, 200).map(e => ({
        id: e.id,
        tool: e.tool,
        who: e.user_id ? emails.get(e.user_id) ?? "deleted user" : `Guest ${e.device_hash ? e.device_hash.slice(0, 6) : ""}`.trim(),
        signedIn: !!e.user_id,
        plan: e.plan,
        device: e.device,
        target: e.target_host,
        at: e.created_at,
      })),
    });
  } catch (cause) {
    return fail(cause);
  }
}
