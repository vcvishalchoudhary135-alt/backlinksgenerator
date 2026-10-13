import {
  db,
  fail,
  FREE_LINKS_PER_RUN,
  FREE_RUNS_PER_DAY,
  getProfile,
  HttpError,
  optionalUser,
  selectAll,
} from "../../../lib/server/supabase-admin";
import { clientIp, GUEST_RUNS_PER_IP_PER_DAY, hit } from "../../../lib/server/rate-limit";
import { fillTemplate, shuffleInPlace, youtubeId } from "../../../lib/server/templates";

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const type = body.type === "youtube" ? "youtube" : "website";
    const keyword = typeof body.keyword === "string" ? body.keyword.slice(0, 100) : "";
    let target: URL;
    try {
      target = new URL(String(body.targetUrl ?? ""));
      if (!["http:", "https:"].includes(target.protocol)) throw new Error();
    } catch {
      throw new HttpError(400, "Enter a complete URL beginning with http:// or https://.");
    }

    const user = await optionalUser(request);
    const profile = user ? await getProfile(user) : null;
    const pro = profile?.plan === "pro";

    const videoId = type === "youtube" ? youtubeId(target.href) : "";
    if (type === "youtube" && !pro) throw new HttpError(403, "YouTube mode is available on Pro.");
    if (type === "youtube" && !videoId) throw new HttpError(400, "Use a valid YouTube watch or youtu.be link.");

    // Guests: the browser shows 3 runs a day, and the server backs it with a per-IP cap.
    if (!user) {
      const guest = hit(`guest-runs:${clientIp(request.headers)}`, GUEST_RUNS_PER_IP_PER_DAY, 24 * 60 * 60 * 1000);
      if (!guest.allowed) throw new HttpError(429, "You have used all free runs for today. Sign up or come back tomorrow.");
    }

    // Signed-in free users are limited per account.
    if (user && !pro) {
      const { data, error } = await db().rpc("lp_consume_run", { p_user: user.id, p_limit: FREE_RUNS_PER_DAY });
      if (error) throw error;
      if (data === null) throw new HttpError(429, `You have used all ${FREE_RUNS_PER_DAY} free runs for today. Upgrade to Pro or come back tomorrow.`);
    }

    type Row = { template: string; domain_rank: number | null };
    const load = (withRank: boolean) => selectAll<Row>((from, to) => {
      let query = db().from("lp_templates").select(withRank ? "template, domain_rank" : "template").eq("active", true).eq("type", type);
      if (!pro) query = query.eq("tier", "free");
      if (withRank) query = query.order("domain_rank", { ascending: true, nullsFirst: false });
      return query.order("created_at").order("id").range(from, to) as unknown as PromiseLike<{ data: Row[] | null; error: unknown }>;
    });
    // Until the domain_rank migration has run, fall back to unranked templates.
    const rows = await load(true).catch(() => load(false).then(list => list.map(row => ({ ...row, domain_rank: null }))));

    // Best-ranked domains first (#1 at the top). Shuffle only reorders the
    // unranked tail, so the strongest links are always handed out first.
    const ranked = rows.filter(row => row.domain_rank);
    const unranked = rows.filter(row => !row.domain_rank);
    if (body.shuffle !== false) shuffleInPlace(unranked);

    const links: string[] = [];
    const ranks: (number | null)[] = [];
    const seen = new Set<string>();
    const limit = pro ? Infinity : FREE_LINKS_PER_RUN;
    for (const row of [...ranked, ...unranked]) {
      const link = fillTemplate(row.template, target, keyword, videoId);
      if (!link || seen.has(link)) continue;
      seen.add(link);
      links.push(link);
      ranks.push(row.domain_rank);
      if (links.length >= limit) break;
    }

    // Usage log for the admin dashboard; a missing table must not break generation.
    const { error: usageError } = await db().from("lp_usage").insert({
      user_id: user?.id ?? null,
      plan: user ? (pro ? "pro" : "free") : "guest",
      type,
      links: links.length,
      target_host: target.hostname.replace(/^www\./, ""),
    });
    if (usageError) console.warn("Usage not logged:", usageError.message);

    const { count } = await db().from("lp_templates").select("id", { count: "exact", head: true }).eq("active", true).eq("type", "website");
    return Response.json({ links, ranks, available: count ?? links.length });
  } catch (cause) {
    return fail(cause);
  }
}
