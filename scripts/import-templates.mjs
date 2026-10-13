// Imports the GenerateBacklinks website and YouTube template lists into lp_templates.
// Re-running is safe: existing templates are matched by URL and left unchanged.
//
//   node --env-file=.env.local scripts/import-templates.mjs
import { createClient } from "@supabase/supabase-js";
import { categorize } from "../src/lib/server/templates.ts";

const SOURCES = [
  { type: "website", url: "https://backlink-generator-tool.github.io/backlink-generator-tool/backlink-templates.json" },
  { type: "youtube", url: "https://backlink-generator-tool.github.io/backlink-generator-tool/youtube-backlink-templates.json" },
];

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY in .env.local first.");
  process.exit(1);
}
const db = createClient(url, key, { auth: { persistSession: false } });

function hostOf(template) {
  try {
    return new URL(template.replace(/\{\{[^}]*\}\}|\[[A-Z_]+\]/g, "x")).hostname.replace(/^www\./, "");
  } catch {
    return null;
  }
}

for (const source of SOURCES) {
  const response = await fetch(source.url);
  if (!response.ok) throw new Error(`Could not download ${source.url}: ${response.status}`);
  const list = await response.json();
  const seen = new Set();
  const rows = [];
  for (const template of list) {
    const value = String(template).trim();
    const name = hostOf(value);
    if (!name || !/^https?:\/\//i.test(value) || seen.has(value)) continue;
    seen.add(value);
    rows.push({
      name,
      template: value,
      category: source.type === "youtube" ? "stats" : categorize(value),
      type: source.type,
      tier: "free",
      active: true,
    });
  }
  for (let i = 0; i < rows.length; i += 500) {
    const { error } = await db.from("lp_templates").upsert(rows.slice(i, i + 500), { onConflict: "template", ignoreDuplicates: true });
    if (error) throw new Error(error.message);
  }
  console.log(`${source.type}: ${rows.length} templates imported`);
}
