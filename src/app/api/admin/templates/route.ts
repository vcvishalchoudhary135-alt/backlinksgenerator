import { db, fail, requireAdmin } from "../../../../lib/server/supabase-admin";

const MAX_PAGE_SIZE = 1000;

// One page of templates with filtering done in the database, so the admin
// table loads quickly however large the library grows.
export async function GET(request: Request) {
  try {
    await requireAdmin(request);
    const params = new URL(request.url).searchParams;
    const size = Math.min(MAX_PAGE_SIZE, Math.max(1, Number(params.get("size")) || 100));
    const page = Math.max(0, Math.floor(Number(params.get("page")) || 0));
    const type = params.get("type");
    const status = params.get("status");
    // Characters that would break PostgREST's or() filter syntax are dropped.
    const q = (params.get("q") ?? "").replace(/[,()%*\\]/g, " ").trim().slice(0, 100);

    const pageQuery = (ranked: boolean) => {
      let query = db().from("lp_templates").select(`id, name, template, category, type, tier, active${ranked ? ", domain_rank" : ""}`, { count: "exact" });
      if (type === "website" || type === "youtube") query = query.eq("type", type);
      if (status === "active") query = query.eq("active", true);
      if (status === "inactive") query = query.eq("active", false);
      if (q) query = query.or(`name.ilike.*${q}*,template.ilike.*${q}*`);
      // Best-ranked domains first; unranked ones after, alphabetically.
      if (ranked) query = query.order("domain_rank", { ascending: true, nullsFirst: false });
      return query.order("name").order("id").range(page * size, page * size + size - 1);
    };

    const [first, all, active] = await Promise.all([
      pageQuery(true),
      db().from("lp_templates").select("id", { count: "exact", head: true }),
      db().from("lp_templates").select("id", { count: "exact", head: true }).eq("active", true),
    ]);
    // Before the domain_rank migration runs, the column doesn't exist yet.
    const result = first.error?.message.includes("domain_rank") ? await pageQuery(false) : first;
    if (result.error) throw result.error;

    return Response.json({ templates: result.data, total: result.count ?? 0, page, size, all: all.count ?? 0, active: active.count ?? 0 });
  } catch (cause) {
    return fail(cause);
  }
}
