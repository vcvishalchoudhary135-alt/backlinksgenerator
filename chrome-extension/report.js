// Full-tab report: checks every page in a sitemap (or a custom list of URLs) with the same engine as
// the popup, and says whether each page is indexable and why not. Requests go straight from the
// browser to the site being checked; only page speed uses backlinkgenerator.in's API.
const SITE = "https://www.backlinkgenerator.in";
const $ = id => document.getElementById(id);
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const ALL = { origins: ["<all_urls>"] };
let mode = "sitemap", rows = [], stopped = false, filter = "all";

// ── Setup ──
for (const b of document.querySelectorAll(".mode")) b.addEventListener("click", () => setMode(b.dataset.mode));
function setMode(m) {
  mode = m;
  for (const b of document.querySelectorAll(".mode")) b.classList.toggle("active", b.dataset.mode === m);
  for (const p of document.querySelectorAll("[data-for]")) p.hidden = p.dataset.for !== m;
}
chrome.storage.local.get("reportSpeed").then(({ reportSpeed }) => { $("speed").checked = !!reportSpeed; });
$("speed").addEventListener("change", e => chrome.storage.local.set({ reportSpeed: e.target.checked }));

const given = new URLSearchParams(location.search).get("url");
if (given) {
  try {
    const u = new URL(given);
    if (u.pathname === "/" && !u.search) { $("site").value = u.origin; setMode("sitemap"); }
    else { $("urls").value = u.href; setMode("list"); }
    chrome.permissions.contains(ALL).then(ok => { if (ok) start(); });
  } catch { /* ignore */ }
}

function msg(text, kind = "error") { $("msg").hidden = !text; $("msg").textContent = text || ""; $("msg").className = `msg ${kind}`; }
function progress(done, total, label) {
  $("progress").hidden = false;
  $("bar").style.width = total ? `${Math.round((done / total) * 100)}%` : "8%";
  $("progress-text").textContent = label || `${done} / ${total} pages`;
}
const normalize = s => { s = s.trim(); if (!s) return ""; if (!/^https?:\/\//i.test(s)) s = `https://${s}`; try { return new URL(s).href; } catch { return ""; } };

$("start").addEventListener("click", async () => {
  // Must ask in the click itself: Chrome only shows the permission prompt during a user gesture.
  const ok = await chrome.permissions.request(ALL).catch(() => false);
  if (!ok) return msg("Permission to read websites is needed to check their pages.");
  start();
});
$("stop").addEventListener("click", () => { stopped = true; $("stop").disabled = true; });

// ── Run ──
async function start() {
  msg(""); stopped = false; rows = []; renderAll();
  $("start").disabled = true; $("stop").hidden = false; $("stop").disabled = false;
  const max = +$("max").value;
  try {
    let urls;
    if (mode === "list") {
      urls = [...new Set($("urls").value.split(/\s+/).map(normalize).filter(Boolean))].slice(0, max);
      if (!urls.length) throw new Error("Paste at least one URL.");
    } else {
      const input = normalize($("site").value);
      if (!input) throw new Error("Enter a website or sitemap URL.");
      progress(0, 0, "Finding the sitemap…");
      const found = await findSitemapUrls(input, max);
      if (!found.urls.length) throw new Error(found.error || "No sitemap found. Switch to 'URL list' to check pages directly.");
      urls = found.urls;
      msg(`Sitemap: ${found.sources.join(", ")}${found.total > urls.length ? ` · ${found.total} URLs found, checking the first ${urls.length}` : ` · ${urls.length} URLs`}`, "info");
    }
    await crawl(urls);
    if ($("speed").checked && !stopped) await speedPass();
    progress(rows.length, rows.length, stopped ? `Stopped after ${rows.length} pages` : `Done: ${rows.length} pages checked`);
  } catch (error) {
    msg(error.message); $("progress").hidden = true;
  } finally {
    $("start").disabled = false; $("stop").hidden = true;
    $("start").textContent = "Check again";
  }
}

async function getText(url) {
  const r = await fetch(url, { cache: "no-store", redirect: "follow" });
  return { ok: r.ok, status: r.status, text: r.ok ? await r.text() : "" };
}

// Sitemap discovery: robots.txt Sitemap lines → /sitemap.xml → /sitemap_index.xml, following index files.
async function findSitemapUrls(input, max) {
  const u = new URL(input);
  let candidates = [];
  if (/\.xml($|\?)/i.test(u.pathname + u.search) || /sitemap/i.test(u.pathname)) candidates = [u.href];
  else {
    try {
      const robots = await getText(`${u.origin}/robots.txt`);
      candidates = [...robots.text.matchAll(/^\s*sitemap:\s*(\S+)/gim)].map(m => m[1]);
    } catch { /* ignore */ }
    candidates.push(`${u.origin}/sitemap.xml`, `${u.origin}/sitemap_index.xml`);
  }
  const fallbacks = new Set([`${u.origin}/sitemap.xml`, `${u.origin}/sitemap_index.xml`].filter(f => !candidates.slice(0, -2).includes(f) && f !== u.href));
  candidates = [...new Set(candidates)];
  const urls = new Set(), sources = [], seen = new Set();
  let total = 0, error = "";
  const queue = [...candidates];
  while (queue.length && seen.size < 40 && urls.size < max) {
    const sm = queue.shift();
    if (seen.has(sm) || (sources.length && fallbacks.has(sm))) continue; // found one already: skip the guesses
    seen.add(sm);
    let res;
    try { res = await getText(sm); } catch { error = `Couldn't load ${sm}`; continue; }
    if (!res.ok) { if (!error) error = `${sm} returned ${res.status}`; continue; }
    const xml = new DOMParser().parseFromString(res.text, "text/xml");
    if (xml.querySelector("parsererror") || !xml.documentElement || !/^(urlset|sitemapindex)$/i.test(xml.documentElement.localName)) continue;
    const locs = [...xml.getElementsByTagNameNS("*", "loc")].map(l => l.textContent.trim()).filter(Boolean);
    if (xml.documentElement.localName.toLowerCase() === "sitemapindex") { queue.push(...locs); continue; }
    sources.push(sm.replace(/^https?:\/\//, ""));
    total += locs.length;
    for (const l of locs) if (urls.size < max) urls.add(l);
  }
  return { urls: [...urls], sources, total, error };
}

const robotsCache = new Map(), llmsCache = new Map();
function llmsFor(origin) {
  if (!llmsCache.has(origin)) llmsCache.set(origin, getText(`${origin}/llms.txt`).then(r => {
    const ok = r.ok && r.text.trim().length > 20 && !/<html|<!doctype/i.test(r.text.slice(0, 300));
    return { exists: ok, lines: ok ? r.text.split(/\n/).length : 0 };
  }).catch(() => ({ exists: false, lines: 0 })));
  return llmsCache.get(origin);
}
async function robotsFor(origin) {
  if (!robotsCache.has(origin)) robotsCache.set(origin, getText(`${origin}/robots.txt`).then(r => (r.ok && !/<html/i.test(r.text.slice(0, 200)) ? r.text : null)).catch(() => null));
  return robotsCache.get(origin);
}

async function checkPage(url) {
  const row = { url, status: 0, finalUrl: url, indexable: false, reasons: [], score: null, aeo: null, aeoChecks: [], checks: [], title: "", description: "", h1: [], words: 0, speed: null };
  let r;
  try { r = await fetch(url, { cache: "no-store", redirect: "follow", credentials: "omit" }); }
  catch { row.status = "error"; row.reasons.push("No response (site down, blocked or timed out)"); return row; }
  row.status = r.status; row.finalUrl = r.url;
  const xRobots = r.headers.get("x-robots-tag") || "";
  const type = r.headers.get("content-type") || "";
  const u = new URL(r.url);
  const robots = await robotsFor(u.origin);
  const blocked = robots ? bgRobotsBlocks(robots, u.pathname + u.search) : false;
  if (r.redirected && r.url.replace(/\/$/, "") !== url.replace(/\/$/, "")) row.reasons.push(`Redirects to ${r.url}`);
  if (r.status !== 200) row.reasons.push(`HTTP ${r.status}`);
  if (/noindex/i.test(xRobots)) row.reasons.push("noindex in X-Robots-Tag header");
  if (blocked) row.reasons.push("Blocked by robots.txt");
  if (r.ok && /html/i.test(type)) {
    const html = await r.text();
    const doc = new DOMParser().parseFromString(html, "text/html");
    const d = bgCollect(doc, r.url);
    d.headers = { status: r.status, finalUrl: r.url, redirected: r.redirected, xRobots };
    d.robotsTxt = { exists: robots !== null, blocked };
    d.aiBots = bgAiBots(robots || "", u.pathname);
    d.llms = await llmsFor(u.origin);
    const a = bgAnalyze(d);
    const ai = bgAeo(d);
    row.aeo = ai.score; row.aeoChecks = ai.checks.filter(c => c.status !== "pass");
    if (!rows.site) rows.site = { standardPages: d.standardPages, consent: d.consent, aiBots: d.aiBots, llms: d.llms };
    Object.assign(row, { score: a.score, checks: a.checks, title: d.title, description: d.description, h1: d.h1, words: d.wordCount, canonical: d.canonicalAbs });
    if (/noindex/i.test(d.robots)) row.reasons.push("noindex in meta robots tag");
    if (d.canonical && d.canonicalAbs.split("#")[0].replace(/\/$/, "") !== r.url.split("#")[0].replace(/\/$/, "")) row.reasons.push(`Canonical points to ${d.canonicalAbs}`);
    if (!rows.tech) rows.tech = bgTech(doc, Object.fromEntries([...r.headers].map(([k, v]) => [k.toLowerCase(), v])), {});
  } else if (r.ok) row.reasons.push(`Not an HTML page (${type.split(";")[0] || "unknown type"})`);
  row.indexable = !row.reasons.length;
  return row;
}

async function crawl(urls) {
  let next = 0, done = 0;
  progress(0, urls.length);
  const worker = async () => {
    while (next < urls.length && !stopped) {
      const i = next++;
      const row = await checkPage(urls[i]);
      row.i = i;
      rows.push(row);
      done++;
      progress(done, urls.length);
      if (done % 5 === 0 || done === urls.length) renderAll();
    }
  };
  await Promise.all(Array.from({ length: 5 }, worker));
  rows.sort((a, b) => a.i - b.i);
  renderAll();
}

// PageSpeed is limited to 10 tests per 10 minutes, so only the first 10 HTML pages.
async function speedPass() {
  const targets = rows.filter(r => r.score !== null).slice(0, 10);
  for (const [n, row] of targets.entries()) {
    if (stopped) break;
    progress(n, targets.length, `Page speed ${n + 1} / ${targets.length}…`);
    row.speed = "…"; renderRows();
    try {
      const res = await fetch(`${SITE}/api/tools/pagespeed`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ url: row.finalUrl }) });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) { row.speed = null; msg(d.error || "Page speed limit reached. Try again in a few minutes.", "info"); break; }
      row.speed = d.score ?? null;
    } catch { row.speed = null; }
    renderRows();
  }
}

// ── Render ──
function dupeTitles() {
  const count = {};
  for (const r of rows) if (r.title) count[r.title] = (count[r.title] || 0) + 1;
  return count;
}
function renderAll() {
  const has = rows.length > 0;
  $("summary").hidden = !has; $("results").hidden = !has; $("tech").hidden = !(rows.tech?.length || rows.site);
  if (rows.site && !rows.tech?.length) $("tech").innerHTML = siteHtml();
  if (!has) { $("rows").innerHTML = ""; return; }
  const html = rows.filter(r => r.score !== null);
  const avg = html.length ? Math.round(html.reduce((s, r) => s + r.score, 0) / html.length) : 0;
  const dup = dupeTitles();
  const cards = [
    ["Pages checked", rows.length, ""],
    ["Indexable", rows.filter(r => r.indexable).length, "good"],
    ["Not indexable", rows.filter(r => !r.indexable).length, rows.some(r => !r.indexable) ? "bad" : "good"],
    ["Errors (4xx/5xx)", rows.filter(r => r.status === "error" || r.status >= 400).length, rows.some(r => r.status === "error" || r.status >= 400) ? "bad" : "good"],
    ["Average SEO score", avg, avg >= 80 ? "good" : avg >= 50 ? "warn" : "bad"],
    ["Missing description", html.filter(r => !r.description).length, html.some(r => !r.description) ? "warn" : "good"],
    ["Duplicate titles", rows.filter(r => r.title && dup[r.title] > 1).length, rows.some(r => r.title && dup[r.title] > 1) ? "warn" : "good"],
    ["Missing H1", html.filter(r => !r.h1.length).length, html.some(r => !r.h1.length) ? "warn" : "good"],
    ["Average AI score", html.length ? Math.round(html.reduce((t, r) => t + (r.aeo || 0), 0) / html.length) : 0, ""],
  ];
  if (rows.site) {
    const blocked = rows.site.aiBots.filter(b => b.kind === "search" && b.blocked).length;
    cards.push(["AI search bots blocked", blocked, blocked ? "bad" : "good"], ["llms.txt", rows.site.llms.exists ? "Yes" : "No", rows.site.llms.exists ? "good" : "warn"], ["Cookie banner", rows.site.consent ? "Yes" : "No", rows.site.consent ? "good" : "warn"]);
  }
  const aiAvg = cards.find(c => c[0] === "Average AI score"); aiAvg[2] = aiAvg[1] >= 80 ? "good" : aiAvg[1] >= 50 ? "warn" : "bad";
  $("summary").innerHTML = cards.map(([k, v, c]) => `<div class="stat ${c}"><small>${k}</small><b>${v}</b></div>`).join("");
  if (rows.tech?.length) {
    const groups = {};
    for (const t of rows.tech) (groups[t.category] ||= []).push(t);
    $("tech").innerHTML = siteHtml() + `<h2>Built with</h2><div class="tech-groups">${Object.entries(groups).map(([c, n]) => `<div><small>${esc(c)}</small>${n.map(t => `<span>${t.site ? `<img class="tech-logo" src="https://www.google.com/s2/favicons?domain=${encodeURIComponent(t.site.split("/")[0])}&sz=64" alt="" loading="lazy" />` : ""}${esc(t.name)}</span>`).join("")}</div>`).join("")}</div>`;
  }
  renderRows();
}

function visible() {
  const q = $("search").value.trim().toLowerCase();
  const dup = dupeTitles();
  return rows.filter(r => {
    if (q && !r.url.toLowerCase().includes(q) && !r.title.toLowerCase().includes(q)) return false;
    if (filter === "noindex") return !r.indexable;
    if (filter === "errors") return r.status === "error" || r.status >= 400;
    if (filter === "low") return r.score !== null && r.score < 50;
    if (filter === "dupes") return r.title && dup[r.title] > 1;
    if (filter === "ai") return r.aeo !== null && r.aeo < 60;
    return true;
  });
}

const open = new Set();
function renderRows() {
  const dup = dupeTitles();
  const len = (n, lo, hi) => (!n ? "bad" : n < lo || n > hi ? "warn" : "good");
  const list = visible();
  $("rows").innerHTML = list.map(r => {
    const path = r.url.replace(/^https?:\/\/[^/]+/, "") || "/";
    const sc = r.score === null ? "–" : r.score;
    const scCls = r.score === null ? "" : r.score >= 80 ? "good" : r.score >= 50 ? "warn" : "bad";
    const st = r.status === "error" ? "bad" : r.status >= 400 ? "bad" : r.status >= 300 ? "warn" : "good";
    const issues = r.checks.filter(c => c.status !== "pass");
    const sp = r.speed === "…" ? "…" : typeof r.speed === "number" ? r.speed : "–";
    const spCls = typeof r.speed === "number" ? (r.speed >= 90 ? "good" : r.speed >= 50 ? "warn" : "bad") : "";
    const google = `https://www.google.com/search?q=${encodeURIComponent(`site:${r.finalUrl.replace(/^https?:\/\//, "")}`)}`;
    const main = `<tr class="row${open.has(r.url) ? " open" : ""}" data-url="${esc(r.url)}">
      <td class="url"><span class="caret">▸</span><a href="${esc(r.url)}" target="_blank" rel="noopener" title="${esc(r.url)}">${esc(path)}</a></td>
      <td><span class="tag ${st}">${esc(r.status)}</span></td>
      <td>${r.indexable ? `<span class="tag good">Yes</span>` : `<span class="tag bad" title="${esc(r.reasons.join("; "))}">No</span><small class="why">${esc(r.reasons[0] || "")}</small>`}</td>
      <td><span class="tag ${scCls}">${sc}</span></td>
      <td><span class="tag ${r.aeo === null ? "" : r.aeo >= 80 ? "good" : r.aeo >= 50 ? "warn" : "bad"}">${r.aeo ?? "–"}</span></td>
      <td><span class="len ${len(r.title.length, 30, 60)}">${r.title.length}</span>${r.title && dup[r.title] > 1 ? ` <span class="tag warn" title="Same title on ${dup[r.title]} pages">dup</span>` : ""}</td>
      <td><span class="len ${len(r.description.length, 70, 160)}">${r.description.length}</span></td>
      <td><span class="len ${r.score === null ? "" : r.h1.length === 1 ? "good" : r.h1.length ? "warn" : "bad"}">${r.score === null ? "–" : r.h1.length}</span></td>
      <td>${r.score === null ? "–" : r.words.toLocaleString()}</td>
      <td><span class="tag ${spCls}">${sp}</span></td>
      <td><a class="gl" href="${google}" target="_blank" rel="noopener" title="Search Google for this exact page">Check</a></td></tr>`;
    const detail = open.has(r.url) ? `<tr class="detail"><td colspan="11">
      ${r.title ? `<p><b>Title:</b> ${esc(r.title)}</p>` : ""}${r.description ? `<p><b>Description:</b> ${esc(r.description)}</p>` : ""}
      ${r.reasons.length ? `<p><b>Why not indexable:</b> ${r.reasons.map(esc).join(" · ")}</p>` : ""}
      ${issues.length ? `<ul class="issues">${issues.map(c => `<li class="${c.status}"><b>${esc(c.title)}</b> ${esc(c.detail)}${c.fix ? ` — <em>${esc(c.fix)}</em>` : ""}</li>`).join("")}</ul>` : r.score !== null ? `<p class="good-text">No on-page issues found.</p>` : ""}
      ${r.aeoChecks.length ? `<p><b>AI / AEO:</b></p><ul class="issues">${r.aeoChecks.map(c => `<li class="${c.status}"><b>${esc(c.title)}</b> ${esc(c.detail)}${c.fix ? ` — <em>${esc(c.fix)}</em>` : ""}</li>`).join("")}</ul>` : ""}
    </td></tr>` : "";
    return main + detail;
  }).join("") || `<tr><td colspan="11" class="empty">No pages match this filter.</td></tr>`;
}

$("rows").addEventListener("click", e => {
  if (e.target.closest("a")) return;
  const tr = e.target.closest("tr.row"); if (!tr) return;
  const u = tr.dataset.url;
  open.has(u) ? open.delete(u) : open.add(u);
  renderRows();
});
$("filters").addEventListener("click", e => {
  const b = e.target.closest("button"); if (!b) return;
  filter = b.dataset.f;
  for (const x of $("filters").children) x.classList.toggle("active", x === b);
  renderRows();
});
$("search").addEventListener("input", renderRows);

$("csv").addEventListener("click", () => {
  const cell = v => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const head = ["URL", "Final URL", "Status", "Indexable", "Reason", "SEO score", "AI score", "Title", "Title length", "Description", "Description length", "H1", "Words", "Page speed", "Issues"];
  const lines = rows.map(r => [r.url, r.finalUrl, r.status, r.indexable ? "yes" : "no", r.reasons.join("; "), r.score ?? "", r.aeo ?? "", r.title, r.title.length, r.description, r.description.length, r.h1.join(" | "), r.words, typeof r.speed === "number" ? r.speed : "", r.checks.filter(c => c.status !== "pass").map(c => c.title).join("; ")].map(cell).join(","));
  const blob = new Blob(["﻿" + [head.map(cell).join(","), ...lines].join("\r\n")], { type: "text/csv" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  let host = "site"; try { host = new URL(rows[0].url).hostname; } catch { /* ignore */ }
  a.download = `seo-check-${host}-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
});

function siteHtml() {
  const st = rows.site; if (!st) return "";
  const PAGES = [["about", "About"], ["contact", "Contact"], ["privacy", "Privacy policy"], ["terms", "Terms"], ["refund", "Refund / returns"], ["shipping", "Shipping"], ["disclaimer", "Disclaimer"], ["cookies", "Cookie policy"], ["faq", "FAQ"], ["blog", "Blog"]];
  const pages = PAGES.map(([k, l]) => st.standardPages[k] ? `<a class="chip ok" href="${esc(st.standardPages[k])}" target="_blank" rel="noopener">${icon("check")}${l}</a>` : `<span class="chip bad">${icon("x")}${l}</span>`).join("");
  const bots = st.aiBots.map(b => `<span class="chip ${b.blocked ? "bad" : "ok"}" title="${esc(b.agent)} · ${b.kind === "search" ? "AI search" : "AI training"}">${b.site ? `<img class="bot-logo" src="https://www.google.com/s2/favicons?domain=${b.site}&sz=64" alt="" />` : ""}${esc(b.label)}${icon(b.blocked ? "x" : "check", "st")}</span>`).join("");
  return `<div class="site-grid"><div><h2>Standard pages</h2><div class="chips">${pages}</div><p class="hint">Cookie banner: ${esc(st.consent || "not found")}</p></div>
    <div><h2>AI crawlers (robots.txt)</h2><div class="chips">${bots}</div><p class="hint">llms.txt: ${st.llms.exists ? `found (${st.llms.lines} lines)` : "not found (optional)"}</p></div></div>`;
}
