import { db, selectAll } from "./supabase-admin";
import { fillTemplate } from "./templates";

// Small seeded PRNG (mulberry32): the same seed always gives the same order,
// which is how a resumed run rebuilds its list without storing it.
function seededRandom(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Hard ceiling on templates read for one run.
const MAX_LIBRARY_ROWS = 250_000;

export function newSeed() {
  return Math.floor(Math.random() * 2 ** 31);
}

// A free YouTube run is only a few links, so it starts with pages about the video itself
// (checked 4 Dec 2026), not the redirect pages that rank highest.
const FREE_VIDEO_PAGES = [
  "https://www.noxinfluencer.com/youtube/video-analytics/",
  "https://ytlarge.com/monetization-checker/video/",
  "https://views4you.com/tools/youtube-video-analytics/",
];

// Builds the link list for one run: best-ranked domains first, then the
// (optionally shuffled) unranked tail, deduplicated and cut to `limit`.
// seed fixes the shuffle; cutoff leaves out templates added after it.
export async function buildLinks(input: { type: "website" | "youtube"; target: URL; keyword: string; videoId: string; paid: boolean; limit: number; shuffle: boolean; seed: number; cutoff?: string }) {
  type Row = { template: string; domain_rank: number | null; category?: string | null };
  // Read only what this run needs (plus room for duplicates), not the whole
  // library: a 100-link run reads ~200 rows. Only "all links" reads everything.
  const rowsNeeded = Number.isFinite(input.limit) ? Math.ceil(input.limit * 1.1) + 100 : MAX_LIBRARY_ROWS;
  const load = (withRank: boolean) => selectAll<Row>((from, to) => {
    let query = db().from("lp_templates").select(withRank ? "template, domain_rank, category" : "template, category").eq("active", true).eq("type", input.type);
    if (!input.paid) query = query.eq("tier", "free");
    if (input.cutoff) query = query.lte("created_at", input.cutoff);
    if (withRank) query = query.order("domain_rank", { ascending: true, nullsFirst: false });
    return query.order("created_at").order("id").range(from, to) as unknown as PromiseLike<{ data: Row[] | null; error: unknown }>;
  }, Math.min(rowsNeeded, MAX_LIBRARY_ROWS), 6);
  // Until the domain_rank migration has run, fall back to unranked templates.
  const rows = await load(true).catch(() => load(false).then(list => list.map(row => ({ ...row, domain_rank: null }))));

  // Best-ranked domains first (#1 at the top). Shuffle only reorders the
  // unranked tail, so the strongest links are always handed out first.
  const ranked = rows.filter(row => row.domain_rank);
  const unranked = rows.filter(row => !row.domain_rank);
  if (input.shuffle) {
    const random = seededRandom(input.seed);
    for (let i = unranked.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [unranked[i], unranked[j]] = [unranked[j], unranked[i]];
    }
  }

  const ordered = [...ranked, ...unranked];
  if (input.type === "youtube" && !input.paid) {
    const first = (row: Row) => FREE_VIDEO_PAGES.some(page => row.template.startsWith(page)) ? 0 : 1;
    ordered.sort((a, b) => first(a) - first(b));
  }

  const links: string[] = [];
  const ranks: (number | null)[] = [];
  // Source type of each link (stats, whois, seo, archive), for the run detail page.
  const sources: (string | null)[] = [];
  const seen = new Set<string>();
  for (const row of ordered) {
    const link = fillTemplate(row.template, input.target, input.keyword, input.videoId);
    if (!link || seen.has(link)) continue;
    seen.add(link);
    links.push(link);
    ranks.push(row.domain_rank);
    sources.push(row.category ?? null);
    if (links.length >= input.limit) break;
  }
  return { links, ranks, sources };
}
