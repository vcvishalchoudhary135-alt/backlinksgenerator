import { fail, getProfile, HttpError, requireUser } from "../../../../lib/server/supabase-admin";
import { logToolUse } from "../../../../lib/server/tool-log";
import { htmlToPdf } from "../../../../lib/server/pdf";
import { parseUserUrl } from "../../../../lib/server/web";
import { SITE_NAME, SITE_URL } from "../../../../lib/site";

// Pro-only downloadable Website Audit report. The browser posts the audit it already has
// (plus Core Web Vitals), and we return a print-ready, branded A4 HTML report with desktop
// and phone screenshots from ScreenshotMachine. The page opens in a new tab and the
// visitor saves it as a PDF. It opens on our origin, so every value is HTML-escaped.
export const maxDuration = 60;

type Status = "pass" | "warn" | "fail" | "info";
type Check = { id: string; category: string; title: string; status: Status; value: string; advice: string; impact: string };
type Category = { key: string; name: string; score: number; passed: number; issues: number };
type Report = {
  finalUrl: string; checkedAt: string; score: number; counts: Record<Status, number>; categories: Category[]; checks: Check[];
  page: {
    title: string; description: string; responseMs: number; bytes: number; words: number;
    og: { title: string; description: string; image: string };
    headings: { level: number; text: string }[];
    keywords: { word: string; count: number; inTitle: boolean; inDescription: boolean; inH1: boolean }[];
    links: { total: number; internal: number; external: number }; images: { total: number; missingAlt: number }; schemaTypes: string[];
  };
};
type Vital = { value: number | null; display: string };
type FieldVital = { value: number | null; category: string | null } | null;
type Speed = { score: number | null; lab: Record<string, Vital>; field: { lcp: FieldVital; inp: FieldVital; cls: FieldVital } | null; opportunities: { title: string; savingsMs: number }[] } | null;

const esc = (value: unknown) => String(value ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const num = (value: unknown, fallback = 0) => (typeof value === "number" && Number.isFinite(value) ? value : fallback);
const clamp = (value: unknown) => Math.max(0, Math.min(100, Math.round(num(value))));
const arr = <T,>(value: unknown, max: number) => (Array.isArray(value) ? value.slice(0, max) : []) as T[];
const band = (score: number) => (score >= 80 ? ["strong", "Strong"] : score >= 50 ? ["fair", "Needs work"] : ["weak", "Critical issues"]);
// Inline SVG icons: serverless Chromium only has Open Sans, which lacks ✓ ✕ ⚡ glyphs.
const ICON = {
  check: '<svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  cross: '<svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  alert: '<svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"><path d="M12 5v9M12 19h.01"/></svg>',
  info: '<svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"><path d="M12 11v7M12 6h.01"/></svg>',
  bolt: '<svg viewBox="0 0 24 24" width="12" height="12" fill="currentColor"><path d="M13 2L4 14h7l-1 8 9-12h-7z"/></svg>',
};
const STATUS: Record<Status, [string, string]> = { pass: ["Passed", ICON.check], warn: ["Warning", ICON.alert], fail: ["Failed", ICON.cross], info: ["Info", ICON.info] };
const kb = (bytes: number) => (bytes >= 1_000_000 ? `${(bytes / 1_000_000).toFixed(1)} MB` : `${Math.round(bytes / 1000)} KB`);

// Screenshots as data URIs, so the saved PDF never depends on an outside request.
async function screenshot(url: string, device: "desktop" | "phone") {
  const key = process.env.SCREENSHOTMACHINE_KEY;
  if (!key) return null;
  const api = new URL("https://api.screenshotmachine.com/");
  api.searchParams.set("key", key);
  api.searchParams.set("url", url);
  api.searchParams.set("device", device);
  api.searchParams.set("dimension", device === "phone" ? "480x800" : "1366x854");
  api.searchParams.set("format", "jpg");
  api.searchParams.set("cacheLimit", "1");
  api.searchParams.set("delay", "1500");
  try {
    const res = await fetch(api, { signal: AbortSignal.timeout(30_000) });
    const type = res.headers.get("content-type") || "";
    if (!res.ok || !type.startsWith("image/")) return null;
    const bytes = Buffer.from(await res.arrayBuffer());
    // ScreenshotMachine answers errors (bad key, no credit) with a tiny placeholder image.
    if (bytes.length < 4_000) return null;
    return `data:${type};base64,${bytes.toString("base64")}`;
  } catch {
    return null;
  }
}

function ring(score: number, size: number, light = false) {
  const r = 52, c = 2 * Math.PI * r, [tone] = band(score);
  return `<svg class="ring ${tone}${light ? " light" : ""}" width="${size}" height="${size}" viewBox="0 0 120 120" role="img" aria-label="Score ${score} of 100">
    <circle cx="60" cy="60" r="${r}" class="track"/><circle cx="60" cy="60" r="${r}" class="fill" stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${(c * (1 - score / 100)).toFixed(1)}"/>
    <text x="60" y="62" text-anchor="middle" class="n">${score}</text><text x="60" y="80" text-anchor="middle" class="of">/ 100</text></svg>`;
}

const vitalZones: Record<string, [number, number, number, (v: number) => string]> = {
  lcp: [2500, 4000, 6000, v => `${(v / 1000).toFixed(1)} s`],
  inp: [200, 500, 800, v => `${Math.round(v)} ms`],
  cls: [10, 25, 50, v => (v / 100).toFixed(2)],
};

function vitalBar(name: string, key: string, metric: FieldVital | undefined) {
  const [good, poor, max, format] = vitalZones[key];
  const value = metric?.value;
  if (value === null || value === undefined) return `<div class="vital"><div class="vital-head"><b>${name}</b><span>No data</span></div></div>`;
  const pos = Math.min(value / max, 1) * 100;
  const label = value <= good ? ["good", "Good"] : value <= poor ? ["fair", "Needs improvement"] : ["weak", "Poor"];
  return `<div class="vital"><div class="vital-head"><b>${name}</b><span class="pill ${label[0]}">${label[1]}</span><strong>${esc(format(value))}</strong></div>
    <div class="zones"><i class="z good" style="width:${(good / max) * 100}%"></i><i class="z fair" style="width:${((poor - good) / max) * 100}%"></i><i class="z weak" style="width:${((max - poor) / max) * 100}%"></i><em style="left:${pos.toFixed(1)}%"></em></div></div>`;
}

function render(report: Report, speed: Speed, shots: { desktop: string | null; phone: string | null }, forPdf: boolean) {
  const host = esc(new URL(report.finalUrl).hostname);
  const score = clamp(report.score);
  const [tone, bandLabel] = band(score);
  const counts = { pass: num(report.counts?.pass), warn: num(report.counts?.warn), fail: num(report.counts?.fail), info: num(report.counts?.info) };
  const scored = counts.pass + counts.warn + counts.fail || 1;
  const categories = arr<Category>(report.categories, 10);
  const checks = arr<Check>(report.checks, 120).filter(c => c && STATUS[c.status]);
  const p = report.page;
  const date = new Date(report.checkedAt || Date.now()).toLocaleString("en-IN", { dateStyle: "long", timeStyle: "short", timeZone: "Asia/Kolkata" });
  const rank = { high: 0, medium: 1, low: 2 } as Record<string, number>;
  const priorities = checks.filter(c => c.status === "fail" || (c.status === "warn" && c.impact !== "low"))
    .sort((a, b) => (rank[a.impact] ?? 3) - (rank[b.impact] ?? 3) || (a.status === "fail" ? -1 : 1)).slice(0, 8);
  const keywords = arr<Report["page"]["keywords"][number]>(p?.keywords, 10);
  const maxKeyword = Math.max(1, ...keywords.map(k => num(k.count)));
  const headings = arr<{ level: number; text: string }>(p?.headings, 60);
  const headingCounts = [1, 2, 3, 4, 5, 6].map(level => headings.filter(h => h.level === level).length);
  const maxHeading = Math.max(1, ...headingCounts);

  const device = (src: string | null, kind: "desktop" | "phone") => src
    ? `<figure class="device ${kind}"><img src="${src}" alt="${kind === "phone" ? "Mobile" : "Desktop"} screenshot of ${host}"/></figure>`
    : `<figure class="device ${kind} empty"><span>${kind === "phone" ? "Mobile" : "Desktop"} preview unavailable</span></figure>`;

  const statusPill = (status: Status) => `<span class="pill ${status}"><i>${STATUS[status][1]}</i>${STATUS[status][0]}</span>`;

  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap" rel="stylesheet">
<title>SEO Audit – ${host} – ${esc(SITE_NAME)}</title>
<style>
:root{--ink:#17142e;--muted:#6b6880;--line:#e8e5f0;--soft:#f6f5fb;--purple:#6047f5;--lime:#c8ff62;--good:#1f9d55;--fair:#c27c0e;--weak:#dc3545;--info:#6b6880}
*{box-sizing:border-box}html{-webkit-print-color-adjust:exact;print-color-adjust:exact}
body{margin:0;background:#e9e7f1;color:var(--ink);font:13px/1.55 Inter,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
.toolbar{position:sticky;top:0;z-index:5;display:flex;align-items:center;justify-content:center;gap:12px;padding:12px;background:#17142e;color:#d9d5ec;font-size:13px}
.toolbar button{border:0;border-radius:10px;padding:10px 18px;background:var(--lime);color:#17142e;font:700 14px Inter,system-ui,sans-serif;cursor:pointer}
.sheet{width:210mm;min-height:297mm;margin:18px auto;padding:16mm 15mm;background:#fff;box-shadow:0 10px 40px rgba(23,20,46,.15);position:relative}
.cover{padding:0;overflow:hidden;color:#fff;background:radial-gradient(circle at 12% 10%,rgba(114,87,255,.55),transparent 38%),radial-gradient(circle at 95% 92%,rgba(200,255,98,.22),transparent 34%),linear-gradient(150deg,#17142e,#221a4b 55%,#111025);display:flex;flex-direction:column}
.cover-inner{padding:16mm 15mm 0;flex:1;display:flex;flex-direction:column}
.brand{display:flex;align-items:center;gap:10px;font-weight:800;font-size:15px;letter-spacing:-.2px}
.brand i{width:30px;height:30px;border-radius:9px;background:conic-gradient(from 25deg,#6047f5,#c8ff62,#6047f5);display:inline-block}
.brand small{margin-left:auto;font-weight:600;color:#bdb8d4;font-size:11px}
.eyebrow{align-self:flex-start;display:inline-block;margin-top:22mm;padding:6px 10px;border-radius:99px;border:1px solid rgba(200,255,98,.3);color:var(--lime);font-size:10px;font-weight:800;letter-spacing:1.4px}
.cover h1{margin:12px 0 6px;font-size:40px;line-height:1.05;letter-spacing:-1.5px}
.cover .url{color:#bdb8d4;font-size:14px;word-break:break-all}
.cover-score{display:flex;align-items:center;gap:22px;margin-top:12mm}
.cover-score h2{margin:0 0 6px;font-size:22px}
.cover-score p{margin:0;color:#bdb8d4}
.chips{display:flex;gap:8px;margin-top:12px;flex-wrap:wrap}
.chip{padding:5px 10px;border-radius:99px;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.14);font-size:11px;font-weight:700}
.chip b{margin-right:4px}.chip.pass b{color:#7ee2a0}.chip.warn b{color:#ffd166}.chip.fail b{color:#ff8a8a}
.devices{position:relative;margin-top:auto;height:112mm}
.device{position:absolute;margin:0;overflow:hidden;background:#0d0b1c;box-shadow:0 20px 60px rgba(0,0,0,.45)}
.device img{display:block;width:100%;height:100%;object-fit:cover;object-position:top}
.device.desktop{left:0;right:28mm;bottom:-6mm;height:104mm;border-radius:12px 12px 0 0;border:7px solid #2a2450;border-bottom:0}
.device.phone{right:8mm;bottom:6mm;width:46mm;height:92mm;border-radius:16px;border:5px solid #2a2450}
.device.empty{display:grid;place-items:center;color:#8e88ab;font-size:11px}
.cover-foot{display:flex;justify-content:space-between;padding:5mm 15mm;background:rgba(0,0,0,.25);color:#bdb8d4;font-size:10.5px;position:relative;z-index:2}
h2.section{display:flex;align-items:center;gap:10px;margin:0 0 4mm;font-size:20px;letter-spacing:-.4px}
h2.section span{margin-left:auto;font-size:12px;color:var(--muted);font-weight:600}
.lead{margin:-2mm 0 6mm;color:var(--muted)}
.grid2{display:grid;grid-template-columns:1fr 1fr;gap:6mm}
.card{border:1px solid var(--line);border-radius:12px;padding:5mm;background:#fff;break-inside:avoid}
.card h3{margin:0 0 3mm;font-size:13px}
.bars{display:grid;gap:3mm}
.bar-row{display:grid;grid-template-columns:34mm 1fr 18mm;align-items:center;gap:3mm;font-size:12px}
.bar-row .track{height:9px;border-radius:99px;background:var(--soft);overflow:hidden}
.bar-row .track i{display:block;height:100%;border-radius:99px}
.bar-row b{text-align:right;font-variant-numeric:tabular-nums}
.strong i,.track .strong{background:var(--good)}.fair i,.track .fair{background:var(--fair)}.weak i,.track .weak{background:var(--weak)}
.track i.strong{background:var(--good)}.track i.fair{background:var(--fair)}.track i.weak{background:var(--weak)}
.track i.kw{background:var(--purple)}
.bar-row small svg{vertical-align:-1px}.bar-row small.strong{color:var(--good)}.bar-row small.fair{color:var(--fair)}.bar-row small.weak{color:var(--weak)}
.pill svg{display:block}.num svg{display:block}
.stack{display:flex;gap:2px;height:14px;border-radius:99px;overflow:hidden;margin:2mm 0 3mm}
.stack i{display:block;height:100%}.stack .pass{background:var(--good)}.stack .warn{background:var(--fair)}.stack .fail{background:var(--weak)}
.legend{display:flex;gap:4mm;flex-wrap:wrap;font-size:11.5px;color:var(--muted)}
.legend span::before{content:"";display:inline-block;width:9px;height:9px;border-radius:3px;margin-right:5px;vertical-align:-1px;background:currentColor}
.legend .pass{color:var(--good)}.legend .warn{color:var(--fair)}.legend .fail{color:var(--weak)}
.legend b{color:var(--ink);margin-left:3px}
.tiles{display:grid;grid-template-columns:repeat(3,1fr);gap:3mm;margin-top:6mm}
.tile{padding:4mm;border-radius:10px;background:var(--soft)}
.tile span{display:block;color:var(--muted);font-size:10.5px;font-weight:600}
.tile strong{display:block;font-size:16px;white-space:nowrap}
.tile small{display:block;color:var(--muted);font-size:10px}
.fix{display:grid;grid-template-columns:auto 1fr;gap:3mm;padding:3mm 0;border-top:1px solid var(--line);break-inside:avoid}
.fix:first-of-type{border-top:0}
.fix p{margin:1mm 0 0;color:var(--muted);font-size:12px}
.num{width:22px;height:22px;border-radius:7px;display:grid;place-items:center;background:#17142e;color:var(--lime);font-weight:800;font-size:11px}
.pill{display:inline-flex;align-items:center;gap:4px;padding:2px 8px;border-radius:99px;font-size:10px;font-weight:800;white-space:nowrap;border:1px solid}
.pill i{font-style:normal}
.pill.pass,.pill.good{color:var(--good);background:#e9f8ef;border-color:#bfe8cf}
.pill.warn,.pill.fair{color:#9a5f00;background:#fff5df;border-color:#f6dca0}
.pill.fail,.pill.weak{color:var(--weak);background:#fdecee;border-color:#f6c4ca}
.pill.info{color:var(--info);background:var(--soft);border-color:var(--line)}
.pill.impact{color:var(--muted);background:#fff;border-color:var(--line);text-transform:capitalize}
table{width:100%;border-collapse:collapse;font-size:11.5px}
th{padding:2.5mm 2mm;text-align:left;color:var(--muted);font-size:9.5px;text-transform:uppercase;letter-spacing:.5px;border-bottom:1.5px solid var(--line)}
td{padding:2.5mm 2mm;border-bottom:1px solid var(--line);vertical-align:top}
tr{break-inside:avoid}
td.check b{display:block}td.check code{display:block;margin-top:1mm;color:var(--muted);font:10.5px ui-monospace,Menlo,monospace;word-break:break-word}
td.fixcol{color:#3c3851}
.cat-head{display:flex;align-items:center;gap:3mm;margin:7mm 0 2mm;break-after:avoid}
.cat-head h3{margin:0;font-size:15px}.cat-head span{margin-left:auto}
.serp{padding:4mm;border-radius:10px;border:1px solid var(--line);font-family:Arial,sans-serif}
.serp small{color:#4d5156;font-size:11px}.serp .t{margin:1mm 0;color:#1a0dab;font-size:16px}.serp p{margin:0;color:#4d5156;font-size:12px}
.social{border:1px solid var(--line);border-radius:10px;overflow:hidden}
.social img{display:block;width:100%;aspect-ratio:1.91/1;object-fit:cover;background:var(--soft)}
.social div{padding:3mm 4mm}.social small{color:var(--muted);font-size:10px;text-transform:uppercase}.social b{display:block}.social p{margin:1mm 0 0;color:var(--muted);font-size:11.5px}
.speed{display:grid;grid-template-columns:auto 1fr;gap:6mm;align-items:center}
.vital{margin-bottom:4mm}.vital-head{display:flex;align-items:center;gap:3mm;margin-bottom:1.5mm}.vital-head strong{margin-left:auto}
.zones{position:relative;display:flex;gap:2px;height:8px}.zones .z{display:block;height:100%;opacity:.35}.zones .z:first-child{border-radius:99px 0 0 99px}.zones .z:last-of-type{border-radius:0 99px 99px 0}
.zones .good{background:var(--good)}.zones .fair{background:var(--fair)}.zones .weak{background:var(--weak)}
.zones em{position:absolute;top:-4px;width:4px;height:16px;margin-left:-2px;border-radius:2px;background:#17142e;box-shadow:0 0 0 2px #fff}
.lab{display:grid;grid-template-columns:repeat(5,1fr);gap:2mm;margin-top:3mm}
.outline{margin:0;padding:0;list-style:none;font-size:11.5px;columns:2;column-gap:6mm}
.outline li{break-inside:avoid;padding:.6mm 0}.outline span{display:inline-block;min-width:22px;color:var(--purple);font-weight:800;font-size:10px}
.ring circle{fill:none;stroke-width:10;transform:rotate(-90deg);transform-origin:60px 60px}.ring .track{stroke:#ece9f5}.ring.light .track{stroke:rgba(255,255,255,.14)}
.ring .fill{stroke-linecap:round}.ring.strong .fill{stroke:#34c26e}.ring.fair .fill{stroke:#f5b82e}.ring.weak .fill{stroke:#ff5a5a}
.ring .n{font:800 34px Inter,system-ui,sans-serif;fill:var(--ink)}.ring .of{font:600 11px Inter,system-ui,sans-serif;fill:var(--muted)}
.ring.light .n{fill:#fff}.ring.light .of{fill:#bdb8d4}
.page-foot{position:absolute;left:15mm;right:15mm;bottom:8mm;display:flex;justify-content:space-between;color:#9a97ab;font-size:9.5px}
.cta{margin-top:8mm;padding:6mm;border-radius:12px;color:#fff;background:linear-gradient(135deg,#17142e,#2b2160)}
.cta b{color:var(--lime)}
@page{size:A4;margin:13mm 0 14mm;@bottom-center{content:"Backlink Generator  ·  Website SEO Audit  ·  Page " counter(page);font:500 8pt Inter,sans-serif;color:#9a97ab}}
@page cover{margin:0;@bottom-center{content:none}}
@media print{body{background:#fff}.toolbar,.page-foot{display:none}
.sheet{width:auto;min-height:0;margin:0;padding:0 15mm;box-shadow:none}
.sheet.cover{page:cover;height:297mm;padding:0;break-after:page}
.sheet.checks{break-before:page}
h2.section,.cat-head,.card h3{break-after:avoid}
.grid2{gap:4mm}.card{padding:4mm}.lead{margin-bottom:4mm}.tiles{margin-top:4mm}
.sheet + .sheet:not(.checks){margin-top:7mm}}
@media screen and (max-width:820px){.sheet{width:auto;min-height:0;margin:10px;padding:18px}.grid2,.speed{grid-template-columns:1fr}.tiles{grid-template-columns:repeat(2,1fr)}.devices{height:60vw}.lab{grid-template-columns:repeat(2,1fr)}}
</style></head><body>
${forPdf ? "" : `<div class="toolbar">Your report is ready. In the print window choose <b>&nbsp;Save as PDF&nbsp;</b>. <button onclick="window.print()">Download PDF</button></div>`}

<section class="sheet cover">
  <div class="cover-inner">
    <div class="brand"><i></i>${esc(SITE_NAME)}<small>${esc(SITE_URL.replace(/^https?:\/\//, ""))}</small></div>
    <span class="eyebrow">WEBSITE SEO AUDIT REPORT</span>
    <h1>${host}</h1>
    <div class="url">${esc(report.finalUrl)}</div>
    <div class="cover-score">
      ${ring(score, 132, true)}
      <div><h2>${bandLabel}</h2><p>${checks.length} checks across ${categories.length} areas</p>
        <div class="chips"><span class="chip pass"><b>${counts.pass}</b>passed</span><span class="chip warn"><b>${counts.warn}</b>warnings</span><span class="chip fail"><b>${counts.fail}</b>failed</span></div></div>
    </div>
    <div class="devices">${device(shots.desktop, "desktop")}${device(shots.phone, "phone")}</div>
  </div>
  <div class="cover-foot"><span>Prepared ${esc(date)} IST</span><span>${esc(SITE_URL.replace(/^https?:\/\//, ""))}/website-audit</span></div>
</section>

<section class="sheet">
  <h2 class="section">Executive summary<span>Overall score ${score}/100</span></h2>
  <p class="lead">How ${host} scores in each area. Scores weight high-impact checks three times as much as low-impact ones; a warning earns half marks.</p>
  <div class="grid2">
    <div class="card"><h3>Score by area</h3><div class="bars">
      ${categories.map(c => { const s = clamp(c.score); const [t, l] = band(s); return `<div class="bar-row"><span>${esc(c.name)}</span><span class="track"><i class="${t}" style="width:${s}%"></i></span><b>${s} <small class="${t}" style="background:none">${l === "Strong" ? ICON.check : l === "Needs work" ? ICON.alert : ICON.cross}</small></b></div>`; }).join("")}
    </div></div>
    <div class="card"><h3>Check results</h3>
      <div class="stack">${(["pass", "warn", "fail"] as const).filter(k => counts[k]).map(k => `<i class="${k}" style="width:${(counts[k] / scored) * 100}%"></i>`).join("")}</div>
      <div class="legend"><span class="pass">Passed<b>${counts.pass}</b></span><span class="warn">Warnings<b>${counts.warn}</b></span><span class="fail">Failed<b>${counts.fail}</b></span><span style="color:var(--info)">Info<b>${counts.info}</b></span></div>
      <div class="tiles">
        <div class="tile"><span>Response</span><strong>${num(p?.responseMs).toLocaleString("en-IN")} ms</strong></div>
        <div class="tile"><span>HTML size</span><strong>${kb(num(p?.bytes))}</strong></div>
        <div class="tile"><span>Words</span><strong>${num(p?.words).toLocaleString("en-IN")}</strong></div>
        <div class="tile"><span>Links</span><strong>${num(p?.links?.total)}</strong><small>${num(p?.links?.internal)} internal</small></div>
        <div class="tile"><span>Images</span><strong>${num(p?.images?.total)}</strong><small>${num(p?.images?.missingAlt)} no alt</small></div>
        <div class="tile"><span>Schema types</span><strong>${arr<string>(p?.schemaTypes, 50).length}</strong></div>
      </div>
    </div>
  </div>
  <div class="card" style="margin-top:6mm"><h3>Fix these first</h3>
    ${priorities.length ? priorities.map((c, i) => `<div class="fix"><span class="num">${i + 1}</span><div><b>${esc(c.title)}</b> ${statusPill(c.status)} <span class="pill impact">${esc(c.impact)} impact</span><p>${esc(c.advice)}</p></div></div>`).join("") : `<p style="margin:0;color:var(--muted)">No high-impact issues. Great work!</p>`}
  </div>
  <div class="page-foot"><span>${esc(SITE_NAME)} · Website SEO Audit</span><span>${host}</span></div>
</section>

<section class="sheet">
  <h2 class="section">Search &amp; speed</h2>
  <div class="grid2">
    <div class="card"><h3>Google search preview</h3><div class="serp"><small>${host} › ${esc(new URL(report.finalUrl).pathname)}</small><div class="t">${esc(p?.title || "No title tag")}</div><p>${esc(p?.description || "No meta description. Google will pick text from the page.")}</p></div></div>
    <div class="card"><h3>Social share preview</h3><div class="social">${p?.og?.image && /^https?:\/\//.test(p.og.image) ? `<img src="${esc(p.og.image)}" alt=""/>` : ""}<div><small>${host}</small><b>${esc(p?.og?.title || p?.title || "No title")}</b><p>${esc(p?.og?.description || p?.description || "No description")}</p></div></div></div>
  </div>
  <div class="card" style="margin-top:6mm"><h3>Core Web Vitals (mobile)</h3>
    ${speed ? `<div class="speed">${speed.score !== null ? `<div style="text-align:center">${ring(clamp(speed.score), 110)}<div style="color:var(--muted);font-size:11px;font-weight:700">Performance</div></div>` : "<div></div>"}
      <div>${speed.field ? `<div style="color:var(--muted);font-size:11px;font-weight:700;margin-bottom:2mm">Real visitors, last 28 days</div>${vitalBar("Largest Contentful Paint", "lcp", speed.field.lcp)}${vitalBar("Interaction to Next Paint", "inp", speed.field.inp)}${vitalBar("Cumulative Layout Shift", "cls", speed.field.cls)}` : `<p style="margin:0 0 2mm;color:var(--muted)">Chrome doesn't have enough real-visitor data for this page yet. Lab results:</p>`}
        <div class="lab">${(["fcp", "lcp", "tbt", "cls", "si"] as const).map(k => `<div class="tile"><span>${({ fcp: "First paint", lcp: "Largest paint", tbt: "Blocking time", cls: "Layout shift", si: "Speed index" })[k]}</span><strong style="font-size:14px">${esc(speed.lab?.[k]?.display ?? "–")}</strong></div>`).join("")}</div>
        ${arr<{ title: string; savingsMs: number }>(speed.opportunities, 6).map(o => `<div class="fix"><span class="num">${ICON.bolt}</span><div><b>${esc(o.title)}</b><p>Could save about ${(num(o.savingsMs) / 1000).toFixed(1)} s</p></div></div>`).join("")}
      </div></div>` : `<p style="margin:0;color:var(--muted)">Core Web Vitals were not included in this audit.</p>`}
  </div>
  <div class="grid2" style="margin-top:6mm">
    <div class="card"><h3>Top keywords on the page</h3><div class="bars">
      ${keywords.length ? keywords.map(k => `<div class="bar-row"><span>${esc(k.word)}</span><span class="track"><i class="kw" style="width:${(num(k.count) / maxKeyword) * 100}%"></i></span><b>${num(k.count)}</b></div>`).join("") : `<p style="margin:0;color:var(--muted)">No text found.</p>`}
    </div><p style="margin:3mm 0 0;color:var(--muted);font-size:11px">In title: ${keywords.filter(k => k.inTitle).map(k => esc(k.word)).join(", ") || "none"} · In H1: ${keywords.filter(k => k.inH1).map(k => esc(k.word)).join(", ") || "none"}</p></div>
    <div class="card"><h3>Headings used</h3><div class="bars">
      ${headingCounts.map((n, i) => `<div class="bar-row" style="grid-template-columns:10mm 1fr 10mm"><span>H${i + 1}</span><span class="track"><i class="kw" style="width:${(n / maxHeading) * 100}%"></i></span><b>${n}</b></div>`).join("")}
    </div></div>
  </div>
  <div class="page-foot"><span>${esc(SITE_NAME)} · Website SEO Audit</span><span>${host}</span></div>
</section>

<section class="sheet checks">
  <h2 class="section">Every check, with fixes<span>${checks.length} checks</span></h2>
  ${categories.map(cat => {
    const items = checks.filter(c => c.category === cat.key).sort((a, b) => ["fail", "warn", "info", "pass"].indexOf(a.status) - ["fail", "warn", "info", "pass"].indexOf(b.status));
    if (!items.length) return "";
    const s = clamp(cat.score);
    return `<div class="cat-head"><h3>${esc(cat.name)}</h3><span class="pill ${band(s)[0]}">${s}/100 · ${band(s)[1]}</span></div>
      <table><thead><tr><th style="width:21%">Status</th><th style="width:37%">Check &amp; result</th><th>How to fix</th></tr></thead><tbody>
      ${items.map(c => `<tr><td>${statusPill(c.status)}${c.status === "warn" || c.status === "fail" ? `<br><span class="pill impact" style="margin-top:4px">${esc(c.impact)}</span>` : ""}</td><td class="check"><b>${esc(c.title)}</b><code>${esc(c.value)}</code></td><td class="fixcol">${esc(c.advice)}</td></tr>`).join("")}
      </tbody></table>`;
  }).join("")}
  ${headings.length ? `<div class="cat-head"><h3>Heading outline</h3></div><ul class="outline">${headings.map(h => `<li style="padding-left:${(num(h.level, 1) - 1) * 10}px"><span>H${num(h.level, 1)}</span>${esc(h.text) || "<em>empty</em>"}</li>`).join("")}</ul>` : ""}
  <div class="cta">Next step: fix the items in <b>Fix these first</b>, then audit again to track your score. Build authority with discovery backlinks at <b>${esc(SITE_URL.replace(/^https?:\/\//, ""))}</b>.</div>
</section>
${forPdf ? "" : `<script>window.addEventListener("load",function(){setTimeout(function(){window.print()},700)})</script>`}
</body></html>`;
}

export async function POST(request: Request) {
  try {
    const user = await requireUser(request);
    const profile = await getProfile(user);
    if (profile.plan !== "pro") throw new HttpError(402, "Downloadable PDF reports are part of every paid plan.");

    const body = await request.json().catch(() => ({}));
    const report = body.report as Report | undefined;
    if (!report || typeof report !== "object" || !Array.isArray(report.checks) || !report.page) throw new HttpError(400, "Run an audit first, then download the report.");
    const url = parseUserUrl(String(report.finalUrl ?? "").slice(0, 2000)).href;
    report.finalUrl = url;

    const [desktop, phone] = await Promise.all([screenshot(url, "desktop"), screenshot(url, "phone"), logToolUse(request, "audit-report", url, user)]);
    // "html" keeps the old print-in-browser page as a fallback; the default is a real PDF file.
    if (body.format === "html") {
      const html = render(report, (body.speed ?? null) as Speed, { desktop, phone }, false);
      return new Response(html, { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } });
    }
    const pdf = await htmlToPdf(render(report, (body.speed ?? null) as Speed, { desktop, phone }, true));
    const name = `seo-audit-${new URL(url).hostname.replace(/^www\./, "")}-${new Date().toISOString().slice(0, 10)}.pdf`;
    return new Response(new Uint8Array(pdf), {
      headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="${name}"`, "Cache-Control": "no-store" },
    });
  } catch (cause) {
    return fail(cause);
  }
}
