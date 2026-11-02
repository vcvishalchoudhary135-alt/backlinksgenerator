// Imports search-page templates found by a site scan (one JSON object per line:
// {"name":"example.com","template":"https://example.com/?s={{DOMAIN}}"}) into lp_templates.
// They go in as active, paid-only ("pro" tier) website templates. Re-running is
// safe: templates already in the table are matched by URL and left unchanged.
//
//   node --env-file=.env.local scripts/import-discovered.mjs <found.jsonl> [tranco.csv] [--dry-run]
import fs from "node:fs";
import { createClient } from "@supabase/supabase-js";

const [file, rankFile] = process.argv.slice(2).filter(arg => !arg.startsWith("--"));
const dryRun = process.argv.includes("--dry-run");
if (!file) {
  console.error("Usage: node --env-file=.env.local scripts/import-discovered.mjs <found.jsonl> [tranco.csv] [--dry-run]");
  process.exit(1);
}
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY in .env.local first.");
  process.exit(1);
}
const db = createClient(url, key, { auth: { persistSession: false } });

// Optional Tranco ranks (rank,domain per line), so strong domains are handed out first.
const ranks = new Map();
if (rankFile) {
  for (const line of fs.readFileSync(rankFile, "utf8").split(/\r?\n/)) {
    const comma = line.indexOf(",");
    if (comma > 0) ranks.set(line.slice(comma + 1).trim().toLowerCase(), Number(line.slice(0, comma)));
  }
}

// Customers' URLs must never land on adult, dating, gambling or piracy pages.
// Hosts-format blocklists (e.g. StevenBlack porn-only and gambling-only) via
// --blocklist=<file>, plus keywords checked in the domain, title and description.
const blocked = new Set();
for (const arg of process.argv.filter(a => a.startsWith("--blocklist="))) {
  for (const line of fs.readFileSync(arg.slice(12), "utf8").split(/\r?\n/)) {
    const host = line.split(/\s+/)[1];
    if (line.startsWith("0.0.0.0") && host) blocked.add(host.replace(/^www\./, "").toLowerCase());
  }
}
const UNSAFE = /porn|xxx|\bsex|nsfw|\bnude|naked|erotic|hentai|fetish|bdsm|\bkink|escort|camgirl|webcam|stripchat|chaturbate|onlyfans|simps|\bmilf|\bgay\b|lesbian|hookup|\bdating|\badult|casino|gambl|poker|betting|\bbet\b|\bslots?\b|lottery|jackpot|torrent|warez|\bcrack(ed)?\b|keygen|pirat|anime|manga|manhwa|webtoon|toon\d|blacktoon|scans|otaku|novels? online|watch free|free movies|123movies|viagra|\bcialis|pharmacy|celebs/i;
const unsafe = (row) => blocked.has(row.name) || blocked.has(row.name.split(".").slice(-2).join(".")) || UNSAFE.test(`${row.name} ${row.title ?? ""} ${row.description ?? ""}`);

const rows = new Map();
let skipped = 0;
for (const line of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
  if (!line.trim()) continue;
  const found = JSON.parse(line.replace(/^﻿/, ""));
  const { name, template } = found;
  if (!/^https:\/\//.test(template) || !template.includes("{{DOMAIN}}") || rows.has(template)) continue;
  // No readable title means the page could not be checked, so leave it out.
  if (!found.title?.trim() || unsafe(found)) { skipped++; continue; }
  rows.set(template, { name, template, category: "seo", type: "website", tier: "pro", active: true, domain_rank: ranks.get(name) ?? null });
}
console.log(`${rows.size.toLocaleString()} templates read from ${file} (${skipped.toLocaleString()} unsafe or unchecked skipped).`);
if (dryRun) process.exit(0);

let sent = 0;
const list = [...rows.values()];
for (let i = 0; i < list.length; i += 500) {
  let { error } = await db.from("lp_templates").upsert(list.slice(i, i + 500), { onConflict: "template", ignoreDuplicates: true });
  // Before the domain_rank migration there is no rank column.
  if (error && /domain_rank/.test(error.message)) ({ error } = await db.from("lp_templates").upsert(list.slice(i, i + 500).map(({ domain_rank, ...row }) => row), { onConflict: "template", ignoreDuplicates: true }));
  if (error) throw error;
  sent += Math.min(500, list.length - i);
  process.stdout.write(`\r${sent.toLocaleString()} / ${list.length.toLocaleString()} sent`);
}
const { count } = await db.from("lp_templates").select("id", { count: "exact", head: true }).eq("active", true);
console.log(`\nDone. Active templates now: ${count?.toLocaleString()}`);
