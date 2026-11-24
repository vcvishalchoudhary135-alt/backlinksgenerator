import { filterItems, runWithLinks } from "../../../../lib/server/run-detail";
import type { LinkFilter } from "../../../../lib/server/run-detail";
import { db, fail, HttpError, requireUser } from "../../../../lib/server/supabase-admin";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const FILTERS: LinkFilter[] = ["all", "sent", "not_sent", "live", "unconfirmed", "unreachable", "unchecked"];
const PAGE_SIZE = 100;

// One run for the run detail page: summary, counts and one page of its links.
// ?page=1&q=<text>&filter=<LinkFilter>&source=<stats|whois|seo|archive|other>
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser(request);
    const { id } = await params;
    if (!UUID.test(id)) throw new HttpError(404, "That run was not found.");
    const search = new URL(request.url).searchParams;
    const filter = FILTERS.includes(search.get("filter") as LinkFilter) ? search.get("filter") as LinkFilter : "all";
    const query = (search.get("q") ?? "").slice(0, 100);
    const source = (search.get("source") ?? "").slice(0, 20);

    const { run, exact, items } = await runWithLinks(user, id);
    const matched = filterItems(items, filter, query, source);
    const pages = Math.max(1, Math.ceil(matched.length / PAGE_SIZE));
    const page = Math.min(pages, Math.max(1, Math.floor(Number(search.get("page")) || 1)));

    const count = (test: (item: (typeof items)[number]) => boolean) => items.filter(test).length;
    const sources = new Map<string, number>();
    for (const item of items) sources.set(item.source ?? "other", (sources.get(item.source ?? "other") ?? 0) + 1);

    return Response.json({
      run,
      exact,
      counts: {
        listed: items.length,
        sent: count(item => item.sent),
        notSent: count(item => !item.sent),
        live: count(item => item.check === "live"),
        unconfirmed: count(item => item.check === "unconfirmed"),
        unreachable: count(item => item.check === "unreachable"),
        checked: count(item => item.check !== null),
      },
      sources: [...sources].map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value),
      page, pages, pageSize: PAGE_SIZE, matched: matched.length,
      items: matched.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
    });
  } catch (cause) {
    return fail(cause);
  }
}

// Saves how far a run has got: { done, status: "running" | "paused" | "stopped" }.
// Called every few dozen links and when the run pauses, stops or the tab closes.
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser(request);
    const { id } = await params;
    const body = await request.json().catch(() => ({}));
    const done = Math.max(0, Math.floor(Number(body.done) || 0));
    const status = ["running", "paused", "stopped"].includes(body.status) ? body.status : "running";
    const { data, error } = await db().rpc("lp_run_progress", { p_run: id, p_user: user.id, p_done: done, p_status: status });
    if (error) throw error;
    if (data === null) throw new HttpError(404, "Run not found.");
    return Response.json({ done: data });
  } catch (cause) {
    return fail(cause);
  }
}
