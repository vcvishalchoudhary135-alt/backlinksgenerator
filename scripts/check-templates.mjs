// Fills every template with a test URL, requests it, and reports which are dead.
//
//   node --env-file=.env.local scripts/check-templates.mjs [testUrl] [--apply] [--new-only | --use-saved]
//
// Without --apply it only writes template-check.json. With --apply, dead templates
// are set inactive and working ones active (nothing is deleted).
// --new-only checks only templates missing from template-check.json; --use-saved checks nothing.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { fillTemplate, youtubeId } from "../src/lib/server/templates.ts";

const args = process.argv.slice(2);
const apply = args.includes("--apply");
const newOnly = args.includes("--new-only");
const useSaved = args.includes("--use-saved");
const testUrl = new URL(args.find(arg => !arg.startsWith("--")) || "https://www.autoapplycv.in/");
const testVideo = new URL("https://www.youtube.com/watch?v=dQw4w9WgXcQ");
// Keep this low: dozens of parallel connections overwhelm slow or mobile networks
// and every check then fails with a connect timeout.
const CONCURRENCY = Number(process.env.CHECK_CONCURRENCY || 8);
const NETWORK_ERRORS = new Set(["timeout", "UND_ERR_CONNECT_TIMEOUT", "UND_ERR_SOCKET", "ECONNRESET", "EAI_AGAIN"]);
const TIMEOUT_MS = 20_000;
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/154.0 Safari/537.36";
// Status codes that mean "the site is up but refused a script" — a real browser usually gets through.
const ALIVE_BUT_GUARDED = new Set([401, 403, 405, 406, 429]);
const PARKED_HOSTS = /sedo|dan\.com|afternic|hugedomains|parkingcrew|bodis|above\.com|godaddy|domainmarket|undeveloped|namecheap|porkbun|sav\.com/i;
const PARKED_TEXT = /domain (name )?(is )?for sale|buy this domain|this domain (may be|is) for sale|domain has expired|parked (free|domain)|related searches/i;

const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false },
});

async function loadTemplates() {
  const rows = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db.from("lp_templates").select("id, template, type, active").order("id").range(from, from + 999);
    if (error) throw new Error(error.message);
    rows.push(...data);
    if (data.length < 1000) return rows;
  }
}

async function check(row) {
  const target = row.type === "youtube" ? testVideo : testUrl;
  const url = fillTemplate(row.template, target, "", row.type === "youtube" ? youtubeId(testVideo.href) : "");
  if (!url) return { ...row, url, verdict: "dead", reason: "template does not produce a valid URL" };
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, { redirect: "follow", signal: controller.signal, headers: { "User-Agent": UA, Accept: "text/html,*/*" } });
    const finalHost = new URL(res.url).hostname;
    let text = "";
    if (res.ok && (res.headers.get("content-type") || "").includes("html")) {
      const reader = res.body.getReader();
      while (text.length < 30_000) {
        const { done, value } = await reader.read();
        if (done) break;
        text += Buffer.from(value).toString("latin1");
      }
      reader.cancel().catch(() => {});
    } else {
      res.body?.cancel().catch(() => {});
    }
    if (PARKED_HOSTS.test(finalHost) || (text && PARKED_TEXT.test(text))) {
      return { ...row, url, verdict: "dead", reason: `parked/for-sale page (${finalHost})`, status: res.status };
    }
    if (res.ok) return { ...row, url, verdict: "ok", status: res.status };
    if (ALIVE_BUT_GUARDED.has(res.status)) return { ...row, url, verdict: "guarded", status: res.status };
    return { ...row, url, verdict: "dead", reason: `HTTP ${res.status}`, status: res.status };
  } catch (cause) {
    const code = cause?.cause?.code || cause?.name || "error";
    return { ...row, url, verdict: "dead", reason: code === "AbortError" ? "timeout" : code };
  } finally {
    clearTimeout(timer);
  }
}

const templates = await loadTemplates();
console.log(`${templates.length} templates, test URL ${testUrl.href}`);
async function runPool(indexes, concurrency, label) {
  let next = 0, done = 0;
  await Promise.all(Array.from({ length: concurrency }, async () => {
    while (next < indexes.length) {
      const index = indexes[next++];
      results[index] = await check(templates[index]);
      if (++done % 250 === 0) console.log(`  ${label} ${done}/${indexes.length}`);
    }
  }));
}

// --use-saved reuses template-check.json; --new-only checks just templates it doesn't cover.
const saved = new Map();
if ((useSaved || newOnly) && existsSync("template-check.json")) {
  for (const r of JSON.parse(readFileSync("template-check.json", "utf8"))) saved.set(r.id, r);
}
const results = templates.map(t => saved.get(t.id));
const toCheck = useSaved ? [] : templates.flatMap((t, i) => (newOnly && saved.has(t.id) ? [] : [i]));
console.log(`${toCheck.length} to check, ${templates.length - toCheck.length} from saved results.`);
await runPool(toCheck, CONCURRENCY, "checked");
const missing = results.flatMap((r, i) => (r ? [] : [i]));
if (missing.length) await runPool(missing, CONCURRENCY, "checked");
// Network hiccups aren't proof a site is dead: retry those slowly once.
const retry = results.flatMap((r, i) => (r.verdict === "dead" && NETWORK_ERRORS.has(r.reason) ? [i] : []));
if (retry.length) {
  console.log(`Retrying ${retry.length} network failures...`);
  await runPool(retry, Math.max(2, Math.floor(CONCURRENCY / 2)), "retried");
}

writeFileSync("template-check.json", JSON.stringify(results, null, 1));
const tally = (type) => {
  const list = results.filter(r => r.type === type);
  const counts = { ok: 0, guarded: 0, dead: 0 };
  for (const r of list) counts[r.verdict]++;
  return counts;
};
console.log("website:", tally("website"), " youtube:", tally("youtube"));
const reasons = {};
for (const r of results.filter(r => r.verdict === "dead")) {
  const key = r.reason.startsWith("HTTP") || r.reason.startsWith("parked") ? r.reason.replace(/\(.*\)/, "").trim() : r.reason;
  reasons[key] = (reasons[key] || 0) + 1;
}
console.log("dead reasons:", Object.entries(reasons).sort((a, b) => b[1] - a[1]).slice(0, 15));

if (apply) {
  const dead = results.filter(r => r.verdict === "dead").map(r => r.id);
  const alive = results.filter(r => r.verdict !== "dead").map(r => r.id);
  for (const [ids, active] of [[dead, false], [alive, true]]) {
    for (let i = 0; i < ids.length; i += 200) {
      const { error } = await db.from("lp_templates").update({ active }).in("id", ids.slice(i, i + 200));
      if (error) throw new Error(error.message);
    }
  }
  console.log(`Applied: ${alive.length} active, ${dead.length} deactivated.`);
} else {
  console.log("Dry run. Re-run with --apply to deactivate dead templates.");
}
