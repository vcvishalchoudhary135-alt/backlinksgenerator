// Ranks every template by its domain's position in the Tranco top-1M list
// (https://tranco-list.eu, a research ranking combining several traffic sources).
// Re-run it monthly to keep ranks current.
//
//   node --env-file=.env.local scripts/rank-templates.mjs [--dry-run]
import { createClient } from "@supabase/supabase-js";

const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false },
});

const latest = await (await fetch("https://tranco-list.eu/api/lists/date/latest")).json();
console.log(`Downloading Tranco list ${latest.list_id} (${latest.created_on.slice(0, 10)})...`);
const csv = await (await fetch(latest.download)).text();
const ranks = new Map();
for (const line of csv.split("\n")) {
  const comma = line.indexOf(",");
  if (comma > 0) ranks.set(line.slice(comma + 1).trim().toLowerCase(), Number(line.slice(0, comma)));
}
console.log(`${ranks.size.toLocaleString()} ranked domains loaded.`);

// The list holds registrable domains (google.com.np), so try the full host and
// then each parent: maps.google.com.np -> google.com.np -> com.np.
// Shared hosts don't lend their rank to user sites (someone.github.io isn't github.io).
const SHARED_HOSTS = new Set(["github.io", "blogspot.com", "wordpress.com", "netlify.app", "vercel.app", "herokuapp.com", "web.app",
  "firebaseapp.com", "pages.dev", "wixsite.com", "weebly.com", "tumblr.com", "000webhostapp.com", "glitch.me", "neocities.org", "appspot.com"]);

function rankOf(template) {
  let host;
  try { host = new URL(template.replace(/\{\{[^}]*\}\}|\[[A-Z_]+\]/g, "x")).hostname.toLowerCase(); } catch { return null; }
  const parts = host.split(".");
  for (let i = 0; i < parts.length - 1; i++) {
    const domain = parts.slice(i).join(".");
    if (i > 0 && SHARED_HOSTS.has(domain)) return null;
    const rank = ranks.get(domain);
    if (rank) return rank;
  }
  return null;
}

const rows = [];
for (let from = 0; ; from += 1000) {
  const { data, error } = await db.from("lp_templates").select("*").order("id").range(from, from + 999);
  if (error) throw new Error(error.message);
  rows.push(...data);
  if (data.length < 1000) break;
}
const dryRun = process.argv.includes("--dry-run");
if (!dryRun && rows.length && !("domain_rank" in rows[0])) {
  console.error("Column domain_rank is missing. Run supabase/migrations/20261006000000_linkpulse_template_rank.sql first.");
  process.exit(1);
}

for (const row of rows) row.domain_rank = rankOf(row.template);
// Upsert whole rows in batches; far faster than one update per template.
for (let i = 0; !dryRun && i < rows.length; i += 500) {
  const { error } = await db.from("lp_templates").upsert(rows.slice(i, i + 500), { onConflict: "id" });
  if (error) throw new Error(error.message);
}
if (dryRun) console.log("Dry run: nothing was saved.");

const active = rows.filter(r => r.active);
const ranked = active.filter(r => r.domain_rank);
const bands = [[1, 1000], [1001, 10_000], [10_001, 100_000], [100_001, 1_000_000]];
console.log(`Ranked ${rows.filter(r => r.domain_rank).length} of ${rows.length} templates (${ranked.length} of ${active.length} active).`);
for (const [low, high] of bands) {
  console.log(`  active in top ${low.toLocaleString()}-${high.toLocaleString()}: ${ranked.filter(r => r.domain_rank >= low && r.domain_rank <= high).length}`);
}
console.log("Top 10 active:");
for (const r of [...ranked].sort((a, b) => a.domain_rank - b.domain_rank).slice(0, 10)) console.log(`  #${r.domain_rank}  ${r.name}`);
