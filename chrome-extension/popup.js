// Popup: works on any website (full one-page SEO check), Google search results (authority of
// each result) and Google Maps listings (local SEO checklist). Page reading happens only when the
// user clicks the icon (activeTab + scripting). Authority and speed use backlinkgenerator.in's APIs.
const SITE = "https://www.backlinkgenerator.in";
const $ = id => document.getElementById(id);
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
let tab = null, page = null, origin = "", host = "";

function show(view) { for (const v of document.querySelectorAll(".view")) v.hidden = v.id !== `view-${view}`; }
function ring(el, value, max = 100) {
  const v = typeof value === "number" ? Math.max(0, Math.min(max, value)) / max * 100 : 0;
  el.style.setProperty("--c", v >= 80 ? "#16a34a" : v >= 50 ? "#f59e0b" : "#e11d48");
  requestAnimationFrame(() => el.style.setProperty("--v", v));
}
const openTab = url => chrome.tabs.create({ url });
// Full audit on backlinkgenerator.in, with the target site filled in (it runs automatically).
const openReport = target => openTab(`${SITE}/website-audit${target ? `?url=${encodeURIComponent(target)}&` : "?"}ref=extension`);

// ── Signed-in user (copied from backlinkgenerator.in by account.js; name and email only) ──
function showAccount(acct) {
  if (!acct) return; // not signed in: keep the bar hidden
  $("user-bar").hidden = false;
  const first = acct.name.split(/\s+/)[0];
  $("user-name").textContent = `Hi, ${first.charAt(0).toUpperCase()}${first.slice(1)}`;
  $("user-sub").textContent = acct.email;
  $("avatar").textContent = first.charAt(0).toUpperCase();
  if (acct.avatar) { $("avatar").textContent = ""; $("avatar").style.backgroundImage = `url("${acct.avatar.replace(/"/g, "")}")`; }
  $("user-action").textContent = "My links";
  $("user-action").href = `${SITE}/dashboard?ref=extension`;
}
chrome.storage.local.get("account").then(({ account }) => showAccount(account));

// ── Tabs ──
function selectTab(name) {
  for (const x of document.querySelectorAll(".tabs button")) x.classList.toggle("active", x.dataset.tab === name);
  for (const p of document.querySelectorAll(".tab")) p.hidden = p.dataset.panel !== name;
}
for (const b of document.querySelectorAll(".tabs button")) b.addEventListener("click", () => selectTab(b.dataset.tab));

// ── Start: decide which view fits this tab ──
chrome.tabs.query({ active: true, currentWindow: true }, async ([t]) => {
  tab = t;
  let url;
  try { url = new URL(t?.url || ""); if (!/^https?:$/.test(url.protocol)) throw 0; } catch { return show("none"); }
  origin = url.origin; host = url.hostname.replace(/^www\./, "");
  const google = /(^|\.)google\.[a-z.]+$/.test(url.hostname);
  if (google && url.pathname.startsWith("/maps")) { $("mode-label").textContent = "Google Maps check"; show("maps"); return mapsView(); }
  if (google && url.pathname === "/search") { $("mode-label").textContent = "Google results check"; show("serp"); return serpView(url); }
  $("mode-label").textContent = "One-page SEO check";
  show("page");
  pageView(url);
});

// ── Website: one-page SEO check ──
async function pageView(url) {
  $("page-error").hidden = true;
  try {
    // Page variables (Shopify, React, gtag…) can only be seen from the page's own context.
    const [{ result: globals }] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, world: "MAIN", func: () => ({
      Shopify: !!window.Shopify, next: !!(window.next || window.__NEXT_DATA__), nuxt: !!window.__NUXT__, react: !!(window.React || document.querySelector("[data-reactroot]")),
      vue: !!(window.Vue || window.__VUE__), Instamojo: !!window.Instamojo, Juspay: !!window.Juspay, Framer: !!window.Framer, prestashop: !!window.prestashop, BCData: !!window.BCData, Alpine: !!window.Alpine,
      crisp: !!window.$crisp, clevertap: !!window.clevertap, Moengage: !!window.Moengage, webengage: !!window.webengage, ttq: !!window.ttq, cookies: document.cookie.toLowerCase(), angular: !!(window.ng || window.getAllAngularRootElements), jquery: !!window.jQuery, gtag: typeof window.gtag === "function", fbq: typeof window.fbq === "function",
    }) }).catch(() => [{ result: {} }]);
    await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ["collect.js"] });
    const [{ result }] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, args: [globals || {}], func: async globalsIn => {
      const d = globalThis.bgCollect(document, location.href);
      const all = {};
      try {
        const r = await fetch(location.href, { cache: "no-store", credentials: "include" });
        r.headers.forEach((v, k) => { all[k.toLowerCase()] = v; });
        d.headers = { status: r.status, finalUrl: r.url, redirected: r.redirected, xRobots: all["x-robots-tag"] || "", hsts: !!all["strict-transport-security"], server: all.server || "", poweredBy: all["x-powered-by"] || "" };
        if (r.ok && /html/i.test(all["content-type"] || "")) {
          const raw = new DOMParser().parseFromString(await r.text(), "text/html");
          d.rawWords = globalThis.bgCollect(raw, location.href).wordCount;
        }
      } catch { /* blocked by the site: skip header checks */ }
      try {
        const r = await fetch(`${location.origin}/robots.txt`, { cache: "no-store" });
        const body = r.ok ? await r.text() : "";
        const isText = r.ok && !/<html/i.test(body.slice(0, 200));
        d.robotsTxt = { exists: isText, blocked: isText && globalThis.bgRobotsBlocks(body, location.pathname) };
        d.aiBots = globalThis.bgAiBots(isText ? body : "", location.pathname);
        try {
          const l = await fetch(`${location.origin}/llms.txt`, { cache: "no-store" });
          const lt = l.ok ? await l.text() : "";
          const ok = l.ok && lt.trim().length > 20 && !/<html|<!doctype/i.test(lt.slice(0, 300));
          d.llms = { exists: ok, lines: ok ? lt.split(/\n/).length : 0 };
        } catch { d.llms = { exists: false, lines: 0 }; }
        const fromRobots = isText ? (body.match(/^\s*sitemap:\s*(\S+)/im) || [])[1] : "";
        const sm = fromRobots || `${location.origin}/sitemap.xml`;
        const s = await fetch(sm, { cache: "no-store" });
        const xml = s.ok ? await s.text() : "";
        d.sitemap = { exists: /<(urlset|sitemapindex)/i.test(xml), url: sm, count: (xml.match(/<loc>/gi) || []).length };
      } catch { /* ignore */ }
      d.tech = globalThis.bgTech(document, all, globalsIn);
      return d;
    } });
    page = result;
    renderPage();
  } catch (error) {
    $("page-loading").hidden = true;
    $("page-error").hidden = false;
    $("page-error").textContent = /Cannot access|chrome:\/\/|webstore|gallery/i.test(String(error?.message)) ? "Chrome doesn't allow extensions to read this page." : "Couldn't read this page. Reload it and try again.";
  }
  const { autoSpeed } = await chrome.storage.local.get("autoSpeed");
  $("auto-speed").checked = !!autoSpeed;
  if (!(await loadSavedSpeed()) && autoSpeed) runSpeed();
}

function renderPage() {
  const { score, checks } = bgAnalyze(page);
  $("page-loading").hidden = true;
  $("overview").hidden = false;
  $("score").textContent = score;
  $("score-label").textContent = score >= 80 ? "Good SEO" : score >= 50 ? "Needs work" : "Poor SEO";
  ring($("score-ring"), score);
  const by = s => checks.filter(c => c.status === s);
  $("n-fail").textContent = by("fail").length; $("n-warn").textContent = by("warn").length; $("n-pass").textContent = by("pass").length;
  const item = c => `<li class="check ${c.status}"><i></i><div><strong>${esc(c.title)}</strong><small>${esc(c.detail)}</small>${c.fix ? `<p>${esc(c.fix)}</p>` : ""}</div></li>`;
  const fixes = [...by("fail"), ...by("warn")];
  $("fix-list").innerHTML = fixes.length ? fixes.map(item).join("") : `<li class="check pass"><i></i><div><strong>Nothing to fix</strong><small>Great on-page SEO.</small></div></li>`;
  $("pass-list").innerHTML = by("pass").map(item).join("");
  renderOverview(score, checks);
  $("tab-fixes").textContent = fixes.length || "";
  if (!$("details").dataset.ready) { renderDetails(); renderKeywords("one"); restoreKeyword(); }
  renderTech();
  renderAeo();
}

function renderDetails() {
  const p = page;
  const row = (k, v) => `<div class="kv"><span>${esc(k)}</span><b>${v ? esc(v) : "<em>missing</em>"}</b></div>`;
  const heads = p.headings.slice(0, 150).map((h, i) => `<li class="h${h.level} jump" data-i="${i}" title="Show on page"><b>H${h.level}</b> ${esc(h.text) || "<em>empty</em>"}<span class="go-ic">${icon("target")}</span></li>`).join("");
  $("details").dataset.ready = "1";
  $("details").innerHTML = `
    <details open><summary>Google preview</summary>
      <div class="snippet"><small>${esc(p.host)}</small><strong>${esc(p.title || p.host)}</strong><p>${esc(p.description || "No meta description: Google will pick text from the page.")}</p></div></details>
    <details open><summary>Meta & indexing</summary>
      ${row("Title", `${p.title} (${p.title.length})`)}${row("Description", p.description ? `${p.description} (${p.description.length})` : "")}
      ${row("Canonical", p.canonical)}${row("Meta robots", p.robots || "index, follow (default)")}${row("X-Robots-Tag", p.headers?.xRobots || "none")}
      ${row("Status", p.headers ? `${p.headers.status}${p.headers.redirected ? " (redirected)" : ""}` : "")}${row("Language", p.lang)}${row("Viewport", p.viewport)}
      ${row("robots.txt", p.robotsTxt ? (p.robotsTxt.blocked ? "blocks this page" : p.robotsTxt.exists ? "found, allowed" : "not found") : "")}
      ${row("Sitemap", p.sitemap?.exists ? `${p.sitemap.url} (${p.sitemap.count} URLs)` : "")}
      ${p.hreflang.length ? row("hreflang", p.hreflang.map(h => h.lang).join(", ")) : ""}</details>
    <details open><summary>Standard pages</summary><div class="std-pages">
      ${[["about", "About"], ["contact", "Contact"], ["privacy", "Privacy policy"], ["terms", "Terms"], ["refund", "Refund / returns"], ["shipping", "Shipping"], ["disclaimer", "Disclaimer"], ["cookies", "Cookie policy"], ["faq", "FAQ"], ["blog", "Blog"]]
        .map(([k, label]) => p.standardPages[k] ? `<a class="sp ok" href="${esc(p.standardPages[k])}" target="_blank" rel="noopener">${icon("check")}${label}</a>` : `<span class="sp miss">${icon("x")}${label}</span>`).join("")}
      </div>${row("Cookie banner", p.consent || "")}</details>
    <details><summary>Headings (${p.headings.length})</summary><ul class="heads">${heads || "<li><em>No headings</em></li>"}</ul></details>
    <details><summary>Links (${p.links.total})</summary>
      <div class="row-btns"><button class="btn secondary small" id="hl-btn">${icon("pen")} Highlight links on page</button><button class="btn secondary small" id="links-csv">${icon("download")} CSV</button></div>
      <div class="stats small"><div><small>Internal</small><b>${p.links.internal}</b></div><div><small>External</small><b>${p.links.external}</b></div><div><small>Nofollow</small><b>${p.links.nofollow}</b></div><div><small>Sponsored/UGC</small><b>${p.links.sponsored + p.links.ugc}</b></div></div>
      <button class="btn secondary small" id="broken-btn">Check for broken links</button><div id="broken-result"></div></details>
    <details><summary>Images (${p.images.total})</summary>
      <div class="stats small"><div><small>No alt</small><b>${p.images.noAlt}</b></div><div><small>No size</small><b>${p.images.noSize}</b></div><div><small>Lazy</small><b>${p.images.lazy}</b></div><div><small>Empty alt</small><b>${p.images.emptyAlt}</b></div></div>
      ${imageListHtml(p)}</details>
    <details><summary>Social & schema</summary>
      ${p.og.image ? `<img class="og" src="${esc(p.og.image)}" alt="" />` : ""}
      ${row("og:title", p.og.title)}${row("og:description", p.og.description)}${row("og:image", p.og.image)}${row("og:type", p.og.type)}${row("twitter:card", p.twitter.card)}
      ${row("Schema types", p.schema.join(", "))}</details>
    <details><summary>Structured data (${p.jsonLd.length} JSON-LD)</summary>
      ${p.jsonLd.length ? p.jsonLd.map(j => { let t = j; try { t = JSON.stringify(JSON.parse(j), null, 2); } catch { t = "Invalid JSON:\n" + j; } return `<pre class="json">${esc(t.slice(0, 6000))}</pre>`; }).join("") : `<p class="hint">No JSON-LD on this page.</p>`}
      <a class="btn secondary small link" target="_blank" rel="noopener" href="https://search.google.com/test/rich-results?url=${encodeURIComponent(p.url)}">Test in Google's Rich Results Test ↗</a></details>
    <details><summary>More tools for this page</summary><div class="tools">
      ${[["Google index (site:)", `https://www.google.com/search?q=${encodeURIComponent("site:" + p.url.replace(/^https?:\/\//, ""))}`],
         ["Rich Results Test", `https://search.google.com/test/rich-results?url=${encodeURIComponent(p.url)}`],
         ["PageSpeed Insights", `https://pagespeed.web.dev/analysis?url=${encodeURIComponent(p.url)}`],
         ["Wayback Machine", `https://web.archive.org/web/*/${p.url}`],
         ["HTML validator", `https://validator.w3.org/nu/?doc=${encodeURIComponent(p.url)}`],
         ["Facebook share preview", `https://developers.facebook.com/tools/debug/?q=${encodeURIComponent(p.url)}`],
         ["Safe Browsing status", `https://transparencyreport.google.com/safe-browsing/search?url=${encodeURIComponent(p.host)}`],
         ["Full website audit", `${SITE}/website-audit?url=${encodeURIComponent(p.url)}&ref=extension`]].map(([t, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(t)} ↗</a>`).join("")}</div></details>`;
  $("broken-btn").addEventListener("click", checkBroken);
  $("hl-btn").addEventListener("click", highlightLinks);
  $("details").addEventListener("click", e => {
    const im = e.target.closest("li.img-row");
    if (im) {
      for (const x of $("details").querySelectorAll("li.img-row.on")) x.classList.remove("on");
      im.classList.add("on");
      return jumpTo("img", +im.dataset.i, im.dataset.label);
    }
    const li = e.target.closest("li.jump"); if (!li) return;
    for (const x of $("details").querySelectorAll("li.jump.on")) x.classList.remove("on");
    li.classList.add("on");
    jumpToHeading(+li.dataset.i, li.querySelector("b").textContent);
  });
  $("links-csv").addEventListener("click", () => csv(`links-${p.host}.csv`, ["URL", "Anchor text", "rel", "Type"], p.links.list.map(l => [l.href, l.text, l.rel, l.internal ? "internal" : "external"])));
  for (const s of $("details").querySelectorAll("summary")) if (/^Headings/.test(s.textContent)) {
    const b = document.createElement("button"); b.className = "copy"; b.textContent = "Copy";
    b.addEventListener("click", e => { e.preventDefault(); navigator.clipboard.writeText(p.headings.map(h => `${"  ".repeat(h.level - 1)}H${h.level} ${h.text}`).join("\n")); b.textContent = "Copied"; });
    s.append(b);
  }
}

function csv(name, head, rows) {
  const cell = v => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const blob = new Blob(["﻿" + [head, ...rows].map(r => r.map(cell).join(",")).join("\r\n")], { type: "text/csv" });
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; a.click();
}

// Colour links on the page itself: internal green, external blue, nofollow red dashed, sponsored/ugc amber dashed.
let highlighted = false;
async function highlightLinks() {
  highlighted = !highlighted;
  await chrome.scripting.executeScript({ target: { tabId: tab.id }, args: [highlighted], func: on => {
    for (const id of ["bg-link-hl", "bg-link-legend", "bg-link-tip"]) document.getElementById(id)?.remove();
    if (window.__bgLinkOff) { window.__bgLinkOff(); window.__bgLinkOff = null; }
    for (const a of document.querySelectorAll("[data-bg-link]")) delete a.dataset.bgLink;
    if (!on) return;
    const host = location.hostname.replace(/^www\./, "");
    const count = { int: 0, ext: 0, nofollow: 0, paid: 0 };
    for (const a of document.querySelectorAll("a[href]")) {
      let ext = false; try { ext = new URL(a.href).hostname.replace(/^www\./, "") !== host; } catch { continue; }
      const rel = (a.getAttribute("rel") || "").toLowerCase();
      const type = /sponsored|ugc/.test(rel) ? "paid" : /nofollow/.test(rel) ? "nofollow" : ext ? "ext" : "int";
      a.dataset.bgLink = type; count[type]++;
    }
    const C = { int: "#16a34a", ext: "#2563eb", nofollow: "#e11d48", paid: "#f59e0b" };
    const st = document.createElement("style"); st.id = "bg-link-hl";
    st.textContent = Object.entries(C).map(([t, c]) => `a[data-bg-link="${t}"]{outline:3px ${t === "int" || t === "ext" ? "solid" : "dashed"} ${c}!important;outline-offset:2px!important;background-color:${c}22!important;border-radius:4px!important;box-shadow:0 0 0 6px ${c}14!important}`).join("") +
      `a[data-bg-link]:hover{outline-width:4px!important;background-color:transparent!important}
      #bg-link-tip{position:fixed;z-index:2147483647;max-width:340px;padding:10px 12px;border-radius:12px;background:#17142e;color:#fff;font:500 12.5px/1.45 system-ui,sans-serif;box-shadow:0 12px 30px rgba(0,0,0,.35);pointer-events:none}
      #bg-link-tip b{display:inline-block;margin-bottom:4px;padding:2px 9px;border-radius:999px;font-size:11.5px;color:#fff}
      #bg-link-tip .u{display:block;margin-top:4px;color:#b9b3e8;word-break:break-all}
      #bg-link-tip .r{margin-left:6px;color:#fde68a}
      #bg-link-legend{position:fixed;z-index:2147483646;right:14px;bottom:14px;display:flex;gap:6px;align-items:center;padding:8px 10px;border-radius:14px;background:#17142e;color:#fff;font:700 12.5px system-ui,sans-serif;box-shadow:0 10px 28px rgba(0,0,0,.35)}
      #bg-link-legend span{display:inline-flex;align-items:center;gap:6px;padding:5px 10px;border-radius:999px;background:rgba(255,255,255,.08)}
      #bg-link-legend i{width:10px;height:10px;border-radius:3px;display:inline-block}`;
    document.head.append(st);
    const label = { int: "Internal link", ext: "External link (dofollow)", nofollow: "Nofollow link", paid: "Sponsored / UGC link" };
    const lg = document.createElement("div"); lg.id = "bg-link-legend";
    lg.innerHTML = Object.entries(C).map(([t, c]) => `<span><i style="background:${c}"></i>${label[t].split(" (")[0].replace(" link", "")} ${count[t]}</span>`).join("");
    document.body.append(lg);
    const tip = document.createElement("div"); tip.id = "bg-link-tip"; tip.hidden = true; document.body.append(tip);
    const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
    const over = e => {
      const a = e.target.closest?.("a[data-bg-link]"); if (!a) { tip.hidden = true; return; }
      const t = a.dataset.bgLink, rel = a.getAttribute("rel") || "", text = (a.textContent || "").replace(/\s+/g, " ").trim() || (a.querySelector("img")?.alt ? `Image: ${a.querySelector("img").alt}` : "(no anchor text)");
      tip.innerHTML = `<b style="background:${C[t]}">${label[t]}</b>${rel ? `<span class="r">rel="${esc(rel)}"</span>` : ""}${a.target === "_blank" ? `<span class="r">new tab</span>` : ""}<div>“${esc(text.slice(0, 90))}”</div><span class="u">${esc(a.href)}</span>`;
      tip.hidden = false;
      const r = a.getBoundingClientRect(), w = Math.min(340, innerWidth - 16);
      tip.style.left = `${Math.max(8, Math.min(r.left, innerWidth - w - 8))}px`;
      tip.style.top = `${r.bottom + 10 + tip.offsetHeight < innerHeight ? r.bottom + 10 : Math.max(8, r.top - tip.offsetHeight - 10)}px`;
    };
    const hide = () => { tip.hidden = true; };
    document.addEventListener("mouseover", over, true);
    addEventListener("scroll", hide, true);
    window.__bgLinkOff = () => { document.removeEventListener("mouseover", over, true); removeEventListener("scroll", hide, true); };
  } });
  $("hl-btn").innerHTML = highlighted ? `${icon("x")} Remove highlights` : `${icon("pen")} Highlight links on page`;
}

// ── Keywords tab ──
function renderKeywords(n) {
  const k = page.keywords || { total: 0, one: [], two: [], three: [] };
  $("kw-total").textContent = `· ${k.total.toLocaleString()} words`;
  for (const b of $("kw-seg").children) b.classList.toggle("active", b.dataset.n === n);
  $("kw-rows").innerHTML = k[n].length ? k[n].map(r => `<tr data-k="${esc(r.phrase)}"><td>${esc(r.phrase)}</td><td>${r.count}</td><td>${r.density}%</td></tr>`).join("") : `<tr><td colspan="3" class="hint">Not enough text.</td></tr>`;
}
async function restoreKeyword() {
  const key = `kw:${host}`;
  const saved = (await chrome.storage.local.get(key))[key];
  if (saved) { $("kw").value = saved; grade(); }
}
$("kw-seg").addEventListener("click", e => { const b = e.target.closest("button"); if (b && page) renderKeywords(b.dataset.n); });
$("kw-rows").addEventListener("click", e => { const tr = e.target.closest("tr[data-k]"); if (tr) { $("kw").value = tr.dataset.k; grade(); } });
$("kw-form").addEventListener("submit", e => { e.preventDefault(); grade(); });
function grade() {
  if (!page) return;
  const g = bgGrade(page, $("kw").value);
  if (!g) return;
  chrome.storage.local.set({ [`kw:${host}`]: $("kw").value });
  $("kw-result").hidden = false;
  $("kw-score").textContent = g.score; ring($("kw-ring"), g.score);
  $("kw-summary").textContent = `Used ${g.hits} time${g.hits === 1 ? "" : "s"} · ${g.density}% density`;
  $("kw-checks").innerHTML = [...g.checks].sort((a, b) => a.ok - b.ok).map(c => `<li class="check ${c.ok ? "pass" : "fail"}"><i></i><div><strong>${esc(c.title)}</strong>${c.ok ? "" : `<p>${esc(c.fix)}</p>`}</div></li>`).join("");
}

const techLogo = t => `<img class="tech-logo" src="https://www.google.com/s2/favicons?domain=${encodeURIComponent((t.site || "").split("/")[0])}&sz=64" alt="" loading="lazy" />`;
function renderTech() {
  const list = page.tech || [];
  if (!list.length) { $("tech-list").innerHTML = `<p class="hint">Nothing recognised. The site may be custom-built.</p>`; return; }
  const groups = {};
  for (const t of list) (groups[t.category] ||= []).push(t);
  $("tech-list").innerHTML = Object.entries(groups).map(([cat, items]) => `<div class="tech-group"><small>${esc(cat)}</small><div>${items.map(t => `<span title="${esc(t.site)}">${t.site ? techLogo(t) : ""}${esc(t.name)}</span>`).join("")}</div></div>`).join("");
}

// Broken links: needs permission to request other sites (asked only when clicked).
async function checkBroken() {
  const out = $("broken-result");
  const granted = await chrome.permissions.request({ origins: ["<all_urls>"] }).catch(() => false);
  if (!granted) { out.innerHTML = `<p class="hint">Permission is needed to check links on other sites.</p>`; return; }
  const urls = [...new Set(page.links.list.map(l => l.href.split("#")[0]))].slice(0, 120);
  out.innerHTML = `<p class="hint">Checking ${urls.length} links…</p>`;
  const broken = [];
  let i = 0;
  const worker = async () => {
    while (i < urls.length) {
      const u = urls[i++];
      try {
        let r = await fetch(u, { method: "HEAD", redirect: "follow", cache: "no-store" });
        if (r.status === 405 || r.status === 403) r = await fetch(u, { method: "GET", redirect: "follow", cache: "no-store" });
        if (r.status >= 400) broken.push({ url: u, status: r.status });
      } catch { broken.push({ url: u, status: "no response" }); }
    }
  };
  await Promise.all(Array.from({ length: 6 }, worker));
  page.broken = broken;
  out.innerHTML = broken.length ? `<ul class="urls bad">${broken.map(b => `<li><b>${esc(b.status)}</b> ${esc(b.url)}</li>`).join("")}</ul>` : `<p class="ok">No broken links in the first ${urls.length}.</p>`;
  renderPage();
}

// Page speed: only when asked (button), or automatically if the toggle is on.
$("auto-speed").addEventListener("change", e => chrome.storage.local.set({ autoSpeed: e.target.checked }));
$("speed-btn").addEventListener("click", runSpeed);
// Results are kept for this browser session (per page URL), so reopening the popup shows them
// without running Google's test again. "Run again" refreshes.
const speedKey = () => `speed:${(tab?.url || "").split("#")[0]}`;
function ago(t) {
  const m = Math.round((Date.now() - t) / 60000);
  return m < 1 ? "just now" : m < 60 ? `${m} min ago` : `${Math.round(m / 60)} h ago`;
}
function renderSpeed(d, at) {
  const num = v => (v && typeof v === "object" ? v.value : v);
  const ms = v => (typeof num(v) === "number" ? (num(v) >= 1000 ? `${(num(v) / 1000).toFixed(1)} s` : `${Math.round(num(v))} ms`) : "–");
  const lab = d.lab || {}, cls = num(lab.cls);
  $("speed-score").textContent = d.score ?? "–"; ring($("speed-ring"), d.score);
  $("speed-field").textContent = d.field?.overall ? `Real users: ${String(d.field.overall).toLowerCase()}` : "Not enough real-user data yet";
  $("speed-when").textContent = `Checked ${ago(at)} · saved for this session`;
  $("speed-stats").innerHTML = [["LCP", ms(lab.lcp), "Largest content shows"], ["CLS", typeof cls === "number" ? cls.toFixed(3) : "–", "Layout shift"], ["TBT", ms(lab.tbt), "Blocking time"], ["FCP", ms(lab.fcp), "First content shows"]]
    .map(([k, v, t]) => `<div data-tip="${t}"><small>${k}</small><b>${esc(v)}</b></div>`).join("");
  $("speed-stats").hidden = false;
  const opps = d.opportunities || [];
  $("speed-opps-title").hidden = !opps.length;
  $("speed-opps").innerHTML = opps.map(o => `<li class="check warn"><i></i><div><strong>${esc(o.title)}</strong><small>Could save ${ms(o.savingsMs)}</small></div></li>`).join("");
  $("speed-btn").innerHTML = `${icon("gauge")} Run again`;
  $("speed-intro").hidden = true;
}
async function loadSavedSpeed() {
  const key = speedKey();
  const saved = chrome.storage.session ? (await chrome.storage.session.get(key).catch(() => ({})))[key] : null;
  if (saved?.d) { renderSpeed(saved.d, saved.at); return true; }
  return false;
}
async function runSpeed() {
  if (!tab?.url) return;
  $("speed-btn").disabled = true; $("speed-loading").hidden = false; $("speed-error").hidden = true;
  try {
    const res = await fetch(`${SITE}/api/tools/pagespeed`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ url: tab.url }) });
    const d = await res.json();
    if (!res.ok) throw new Error(d.error || "PageSpeed test failed.");
    const at = Date.now();
    chrome.storage.session?.set({ [speedKey()]: { d, at } }).catch(() => {});
    renderSpeed(d, at);
  } catch (error) {
    $("speed-error").hidden = false; $("speed-error").textContent = error.message;
  } finally { $("speed-btn").disabled = false; $("speed-loading").hidden = true; }
}

// Authority (DA/PA, or an estimate when Moz data isn't available).
function gauge(id, value) {
  const el = $(`${id}-gauge`).querySelector(".gauge-ring");
  $(id).textContent = value ?? "–";
  const v = typeof value === "number" ? Math.max(0, Math.min(100, value)) : 0;
  el.style.setProperty("--c", v >= 50 ? "#16a34a" : v >= 20 ? "#6a59f0" : "#f59e0b");
  requestAnimationFrame(() => el.style.setProperty("--v", v));
}
async function authority(domains) {
  const res = await fetch(`${SITE}/api/tools/authority`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ domains: domains.join("\n") }) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.results) throw new Error(data.error || "Couldn't check authority right now.");
  return data.results;
}
$("check").addEventListener("click", async () => {
  $("check").disabled = true; $("result").hidden = true; $("loading").hidden = false; $("status").textContent = ""; $("status").className = "status";
  try {
    const [row] = await authority([host]);
    $("loading").hidden = true; $("result").hidden = false;
    $("auth-intro").hidden = true;
    const hasMoz = row.moz_da !== null;
    $("da-gauge").querySelector("small").textContent = hasMoz ? "Domain Authority" : "Authority score (est.)";
    gauge("da", hasMoz ? Math.round(row.moz_da) : row.score);
    $("pa-gauge").hidden = row.moz_pa === null;
    $("result").querySelector(".gauges").classList.toggle("single", row.moz_pa === null);
    if (row.moz_pa !== null) gauge("pa", Math.round(row.moz_pa));
    const spam = row.spam_score === null ? null : Math.round(row.spam_score);
    $("spam").textContent = spam === null ? "–" : `${spam}%`; $("spam").className = `pill ${spam === null ? "" : spam <= 30 ? "low" : spam <= 60 ? "medium" : "high"}`;
    $("spam").parentElement.hidden = spam === null;
    $("opr").textContent = row.open_page_rank === null ? "–" : `${row.open_page_rank}/10`; $("opr").parentElement.hidden = row.open_page_rank === null;
    $("tranco").textContent = row.tranco_rank ? `#${Number(row.tranco_rank).toLocaleString()}` : "Not top 1M";
    $("age").textContent = row.registered_at ? `${Math.max(0, Math.floor((Date.now() - new Date(row.registered_at).getTime()) / 31557600000))} yrs` : "–";
    if (!hasMoz) { $("status").textContent = "Moz DA/PA isn't available right now, so this shows an estimated authority score."; $("status").className = "status info"; }
    $("check").querySelector("span").textContent = "Check again";
  } catch (error) { $("loading").hidden = true; $("status").textContent = error.message; }
  finally { $("check").disabled = false; }
});

$("generate").addEventListener("click", () => origin && openTab(`${SITE}/generator?url=${encodeURIComponent(origin + "/")}&ref=extension`));
$("open-report").addEventListener("click", () => openReport(origin));
$("open-report-empty").addEventListener("click", () => openReport(""));
for (const b of document.querySelectorAll("[data-go]")) b.addEventListener("click", () => openTab(b.dataset.go));

// ── Google search results ──
let serp = [];
async function serpView(url) {
  $("serp-query").textContent = url.searchParams.get("q") || "Google search";
  try {
    const [{ result }] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: () => {
      const seen = new Set(), out = [];
      for (const a of document.querySelectorAll("#search a, #rso a")) {
        const h3 = a.querySelector("h3"); if (!h3) continue;
        const href = a.href; if (!/^https?:/.test(href) || /google\./.test(new URL(href).hostname) || seen.has(href)) continue;
        seen.add(href); out.push({ title: h3.textContent.trim(), url: href });
        if (out.length >= 10) break;
      }
      return out;
    } });
    serp = result || [];
  } catch { serp = []; }
  renderSerp();
}
function renderSerp(metrics = {}) {
  if (!serp.length) { $("serp-list").innerHTML = `<li class="hint">No organic results found on this page.</li>`; $("serp-check").hidden = true; return; }
  $("serp-list").innerHTML = serp.map((r, i) => {
    const d = new URL(r.url).hostname.replace(/^www\./, ""); const m = metrics[d];
    const val = m ? (m.moz_da !== null ? `DA ${Math.round(m.moz_da)}` : m.score !== null ? `~${m.score}` : "–") : "";
    return `<li><span class="pos">${i + 1}</span><div><strong>${esc(r.title)}</strong><small>${esc(d)}</small></div>${val ? `<b class="metric" title="${m?.moz_da !== null ? "Moz Domain Authority" : "Estimated authority score"}">${esc(val)}</b>` : ""}<button data-url="${esc(r.url)}" title="Full SEO check of this page">SEO</button></li>`;
  }).join("");
  for (const b of $("serp-list").querySelectorAll("button[data-url]")) b.addEventListener("click", () => openReport(b.dataset.url));
}
$("serp-check").addEventListener("click", async () => {
  $("serp-check").disabled = true; $("serp-status").hidden = false; $("serp-status").className = "status info"; $("serp-status").textContent = "Checking authority…";
  try {
    const domains = [...new Set(serp.map(r => new URL(r.url).hostname.replace(/^www\./, "")))].slice(0, 10);
    const rows = await authority(domains);
    const map = {}; rows.forEach((r, i) => { map[domains[i]] = r; });
    renderSerp(map);
    // Show the numbers under each result on Google too: the results strip (serp.js) does it;
    // on Google domains it doesn't run on, inject simple badges instead.
    try { await chrome.tabs.sendMessage(tab.id, { type: "bg-serp-load" }); }
    catch {
      await chrome.scripting.executeScript({ target: { tabId: tab.id }, args: [map], func: m => {
        document.querySelectorAll(".bg-serp-badge").forEach(e => e.remove());
        let pos = 0; const seen = new Set();
        for (const a of document.querySelectorAll("#search a, #rso a")) {
          const h3 = a.querySelector("h3"); if (!h3) continue;
          let d; try { d = new URL(a.href).hostname.replace(/^www\./, ""); } catch { continue; }
          if (/google\./.test(d) || seen.has(a.href)) continue; seen.add(a.href); pos++;
          const r = m[d]; if (!r || pos > 10) continue;
          const b = document.createElement("div"); b.className = "bg-serp-badge";
          b.style.cssText = "display:inline-flex;gap:6px;margin:4px 0;padding:3px 9px;border-radius:999px;font:700 12px system-ui;color:#fff;background:linear-gradient(135deg,#6a59f0,#4a8ef0)";
          const val = r.moz_da !== null ? `DA ${Math.round(r.moz_da)}${r.moz_pa !== null ? ` · PA ${Math.round(r.moz_pa)}` : ""}` : r.score !== null ? `Authority ~${r.score}` : "No data";
          b.textContent = `#${pos} · ${val}${r.spam_score !== null ? ` · Spam ${Math.round(r.spam_score)}%` : ""}`;
          a.parentElement.insertBefore(b, a.nextSibling);
        }
      } }).catch(() => {});
    }
    $("serp-status").textContent = rows.some(r => r.moz_da === null) ? "~ means an estimated authority score (Moz DA unavailable)." : "Moz Domain Authority for each result.";
  } catch (error) { $("serp-status").className = "status"; $("serp-status").textContent = error.message; }
  finally { $("serp-check").disabled = false; }
});

// ── Google Maps business listing ──
async function mapsView() {
  let biz = null;
  try {
    const [{ result }] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: () => {
      const q = s => document.querySelector(s);
      const name = q("h1")?.textContent.trim();
      if (!name) return null;
      const ratingText = [...document.querySelectorAll('[role="img"][aria-label*="star" i]')].map(e => e.getAttribute("aria-label")).find(Boolean) || "";
      const reviewsText = [...document.querySelectorAll('button[aria-label*="review" i], span[aria-label*="review" i]')].map(e => e.getAttribute("aria-label")).find(t => /\d/.test(t)) || "";
      const item = id => q(`[data-item-id^="${id}"]`);
      return {
        name,
        category: q('button[jsaction*="category"]')?.textContent.trim() || "",
        rating: parseFloat((ratingText.match(/[\d.]+/) || [])[0]) || null,
        reviews: parseInt((reviewsText.replace(/,/g, "").match(/\d+/) || [])[0], 10) || 0,
        website: item("authority")?.getAttribute("href") || "",
        phone: (item("phone")?.getAttribute("aria-label") || "").replace(/^[^:]*:\s*/, ""),
        address: (item("address")?.getAttribute("aria-label") || "").replace(/^[^:]*:\s*/, ""),
        hours: !!(q('[aria-label*="hours" i]') || q('[data-item-id="oh"]')),
        photos: !!q('button[aria-label*="photo" i]'),
        claimed: !document.body.innerText.includes("Claim this business"),
      };
    } });
    biz = result;
  } catch { /* ignore */ }
  if (!biz) { $("maps-empty").hidden = false; return; }
  const checks = [
    ["Business category", !!biz.category, biz.category || "Missing", "Set a precise primary category.", 3],
    ["Website link", !!biz.website, biz.website ? biz.website.replace(/^https?:\/\//, "").split("/")[0] : "Missing", "Add your website to the profile.", 4],
    ["Phone number", !!biz.phone, biz.phone || "Missing", "Add a phone number customers can call.", 3],
    ["Address", !!biz.address, biz.address || "Missing", "Add a full address (or a service area).", 3],
    ["Opening hours", biz.hours, biz.hours ? "Listed" : "Missing", "Add opening hours, including holidays.", 3],
    ["Photos", biz.photos, biz.photos ? "Has photos" : "No photos found", "Upload real photos of your place, team and work.", 2],
    ["Rating", (biz.rating || 0) >= 4, biz.rating ? `${biz.rating}/5` : "No rating yet", "Ask happy customers for reviews and reply to every review.", 3],
    ["Reviews", biz.reviews >= 25, `${biz.reviews} reviews`, "Aim for 25+ reviews; ask after every happy job.", 3],
    ["Profile claimed", biz.claimed, biz.claimed ? "Claimed" : "Not claimed", "Claim the profile at business.google.com.", 4],
  ];
  const total = checks.reduce((s, c) => s + c[4], 0), got = checks.reduce((s, c) => s + (c[1] ? c[4] : 0), 0);
  const score = Math.round((got / total) * 100);
  $("maps-result").hidden = false;
  $("maps-name").textContent = biz.name; $("maps-category").textContent = biz.category || "Business";
  $("maps-score").textContent = score; ring($("maps-ring"), score);
  $("maps-rating").textContent = biz.rating ? `Rated ${biz.rating}/5 · ${biz.reviews} reviews` : "No reviews yet";
  $("maps-checks").innerHTML = [...checks].sort((a, b) => a[1] - b[1]).map(([t, ok, d, fix]) => `<li class="check ${ok ? "pass" : "fail"}"><i></i><div><strong>${esc(t)}</strong><small>${esc(d)}</small>${ok ? "" : `<p>${esc(fix)}</p>`}</div></li>`).join("");
  if (biz.website) { $("maps-website").hidden = false; $("maps-website").addEventListener("click", () => openReport(biz.website)); }
}

// ── AI / AEO tab ──
function renderAeo() {
  const { score, checks } = bgAeo(page);
  $("aeo-score").textContent = score; ring($("aeo-ring"), score);
  $("aeo-label").textContent = score >= 80 ? "Ready for AI answers" : score >= 50 ? "Partly ready" : "Hard for AI to use";
  const order = { fail: 0, warn: 1, pass: 2 };
  $("aeo-checks").innerHTML = [...checks].sort((a, b) => order[a.status] - order[b.status]).map(c => `<li class="check ${c.status}"><i></i><div><strong>${esc(c.title)}</strong><small>${esc(c.detail)}</small>${c.fix ? `<p>${esc(c.fix)}</p>` : ""}</div></li>`).join("");
  $("aeo-bots").innerHTML = (page.aiBots || []).map(b => `<span class="bot ${b.blocked ? "blocked" : "allowed"}" title="${esc(b.agent)}">${b.site ? `<img class="bot-logo" src="https://www.google.com/s2/favicons?domain=${b.site}&sz=64" alt="" />` : ""}${esc(b.label)}${icon(b.blocked ? "x" : "check", "st")}</span>`).join("") || `<p class="hint">robots.txt couldn't be read.</p>`;
  $("aeo-llms").innerHTML = page.llms?.exists ? `<a href="${esc(new URL("/llms.txt", page.url).href)}" target="_blank" rel="noopener">View llms.txt ${icon("external")}</a>` : "";
}

// Floating action button: opens a small menu with the two big actions.
function toggleFab(open) {
  const isOpen = open ?? $("fab-menu").hidden;
  $("fab-menu").hidden = !isOpen;
  $("fab").classList.toggle("open", isOpen);
  $("fab").setAttribute("aria-expanded", String(isOpen));
}
$("fab").addEventListener("click", e => { e.stopPropagation(); toggleFab(); });
document.addEventListener("click", e => { if (!e.target.closest(".fab-wrap")) toggleFab(false); });
document.addEventListener("keydown", e => { if (e.key === "Escape") toggleFab(false); });

// Google results strip: load DA automatically (off by default: it sends result domains to our API).
chrome.storage.local.get("serpAuto").then(({ serpAuto }) => { $("serp-auto").checked = !!serpAuto; });
$("serp-auto").addEventListener("change", e => {
  chrome.storage.local.set({ serpAuto: e.target.checked });
  if (e.target.checked && tab) chrome.tabs.sendMessage(tab.id, { type: "bg-serp-load" }).catch(() => {});
});

// ── Overview: one card per key fact, with a status badge (easy to scan) ──
function renderOverview(score, checks) {
  const p = page;
  const badge = (cls, text, tip = "") => `<span class="badge ${cls}"${tip ? ` title="${esc(tip)}"` : ""}>${icon(cls === "good" ? "check" : cls === "bad" ? "x" : "alert")}${esc(text)}</span>`;
  const help = t => `<span class="help" tabindex="0" role="button" aria-label="${esc(t)}" data-tip="${esc(t)}">?</span>`;
  const item = (ic, title, tip, value, b = "", cls = "") => `<div class="ov-item ${cls}"><div class="ov-head"><span class="ov-ic">${icon(ic)}</span><h4>${esc(title)}</h4>${help(tip)}${b}</div><div class="ov-val">${value}</div></div>`;
  const muted = t => `<span class="ov-muted">${esc(t)}</span>`;
  const len = (n, lo, hi) => (!n ? "bad" : n < lo || n > hi ? "warn" : "good");
  const tl = p.title.length, dl = p.description.length;
  const noindex = /noindex/i.test(`${p.robots} ${p.headers?.xRobots || ""}`);
  const blocked = p.robotsTxt?.blocked, status = p.headers?.status;
  const indexable = !noindex && !blocked && (!status || status < 400);
  const why = noindex ? "noindex" : blocked ? "Blocked by robots.txt" : status >= 400 ? `HTTP ${status}` : "";
  const finalUrl = (p.headers?.finalUrl || p.url).split("#")[0];
  const self = p.canonical && p.canonicalAbs.replace(/\/$/, "") === finalUrl.replace(/\/$/, "");
  const fails = checks.filter(c => c.status === "fail").length, warns = checks.filter(c => c.status === "warn").length;
  const scoreCls = score >= 80 ? "good" : score >= 50 ? "warn" : "bad";
  const h1 = p.h1.length;
  const kwTop = (p.keywords?.two?.[0]) || (p.keywords?.one?.[0]);
  const favItem = () => {
    const src = `https://www.google.com/s2/favicons?domain=${encodeURIComponent(new URL(p.url).hostname)}&sz=64`;
    return `<div class="ov-item compact"><div class="ov-head"><span class="ov-ic fav"><img src="${src}" alt="" /></span><h4>Site icon</h4>${help("The favicon. Google shows it next to your site in mobile results and browser tabs.")}${badge(p.favicon ? "good" : "warn", p.favicon ? "Found" : "Missing")}</div><div class="ov-val">${p.favicon ? "Favicon linked in the page" : muted("No icon link in the page")}</div></div>`;
  };
  const stdItem = () => {
    const keys = ["about", "contact", "privacy", "terms", "refund", "shipping", "disclaimer", "cookies", "faq", "blog"];
    const found = keys.filter(k => p.standardPages?.[k]).length;
    const miss = ["about", "contact", "privacy", "terms"].filter(k => !p.standardPages?.[k]);
    return item("book", "Standard pages", "About, Contact, Privacy, Terms and similar pages that build trust.", miss.length ? `Missing: ${miss.join(", ")}` : `${found} of 10 linked`, badge(miss.length ? "warn" : "good", `${found}/10`), "compact");
  };
  const aiItem = () => {
    const a = bgAeo(p);
    const blocked = (p.aiBots || []).filter(b => b.kind === "search" && b.blocked).length;
    return item("sparkle", "AI readiness", "Can ChatGPT, Perplexity and Google AI read and quote this page? Full details in the AI tab.", `${blocked ? `${blocked} AI search bots blocked` : "AI search bots allowed"} · llms.txt ${p.llms?.exists ? "found" : "missing"}`, badge(a.score >= 80 ? "good" : a.score >= 50 ? "warn" : "bad", `${a.score}/100`), "compact");
  };
  $("ov").innerHTML = `
    <div class="card score-card">
      <div class="mini-ring ${scoreCls}" style="--v:${score}"><b>${score}</b></div>
      <div class="sc-text"><h4>SEO score ${score}/100</h4><p>${fails ? `<b class="t-bad">${fails} to fix</b> · ` : ""}${warns ? `<b class="t-warn">${warns} to improve</b> · ` : ""}${checks.length - fails - warns} passed</p></div>
      <div class="sc-btns"><button class="btn secondary small" id="recheck" data-tip="Reload the page and run every check again">${icon("refresh")} Recheck</button><button class="btn primary small" id="see-fixes">${icon("wrench")} See fixes</button></div>
    </div>
    <div class="card">
      ${item("pen", "Title", "The clickable headline in Google. Best at 30–60 characters, main keyword first.", p.title ? esc(p.title) : muted("Missing"), badge(len(tl, 30, 60), tl ? `${tl} characters` : "Missing"))}
      ${item("chat", "Description", "The text under the title in Google. Best at 120–160 characters and written to earn the click.", p.description ? esc(p.description) : muted("Missing: Google will pick text from the page"), badge(len(dl, 70, 160), dl ? `${dl} characters` : "Missing"))}
      ${item("link", "URL", "Whether Google is allowed to index this page (status, noindex and robots.txt).", esc(finalUrl), badge(indexable ? "good" : "bad", indexable ? "Indexable" : `Not indexable${why ? `: ${why}` : ""}`))}
      ${item("target", "Canonical", "Tells Google which URL is the main version of this page.", p.canonical ? esc(p.canonicalAbs) : muted("Missing"), badge(!p.canonical ? "warn" : self ? "good" : "warn", !p.canonical ? "Missing" : self ? "Self-referencing" : "Canonicalised"))}
    </div>
    <div class="card grid2">
      ${item("tag", "Robots tag", "Meta robots tag: index/noindex and follow/nofollow.", p.robots ? esc(p.robots) : muted("Not set (index, follow)"), noindex && /noindex/i.test(p.robots) ? badge("bad", "noindex") : "", "compact")}
      ${item("server", "X-Robots-Tag", "Robots rules sent in the HTTP header.", p.headers?.xRobots ? esc(p.headers.xRobots) : muted("Missing"), "", "compact")}
      ${item("type", "H1", "The main heading. Use exactly one.", h1 ? esc(p.h1[0]) : muted("Missing"), badge(h1 === 1 ? "good" : h1 ? "warn" : "bad", h1 === 1 ? "1 H1" : `${h1} H1`), "compact")}
      ${item("words", "Word count", "Pages with 300+ words of useful text usually rank better.", `${p.wordCount.toLocaleString()} words`, badge(p.wordCount >= 300 ? "good" : "warn", p.wordCount >= 300 ? "Good" : "Thin"), "compact")}
      ${item("server", "HTTP status", "The server's response code for this page.", status ? `${status}${p.headers.redirected ? " (redirected)" : ""}` : muted("Unknown"), status ? badge(status < 300 ? "good" : status < 400 ? "warn" : "bad", String(status)) : "", "compact")}
      ${item("globe", "Language", "The lang attribute on the <html> tag.", p.lang ? esc(p.lang) : muted("Missing"), "", "compact")}
      ${item("image", "Images", "Images without alt text can't be understood by Google or screen readers.", `${p.images.total} images · ${p.images.noAlt} without alt`, badge(p.images.noAlt ? "warn" : "good", p.images.noAlt ? `${p.images.noAlt} no alt` : "All have alt"), "compact")}
      ${item("link", "Links", "Internal links help Google find your pages; nofollow links pass no credit.", `${p.links.internal} internal · ${p.links.external} external · ${p.links.nofollow} nofollow`, "", "compact")}
      ${item("code", "Schema", "Structured data (JSON-LD) for rich results and AI answers.", p.schema.length ? esc(p.schema.slice(0, 5).join(", ")) : muted("None"), badge(p.schema.length ? "good" : "warn", p.schema.length ? `${p.schema.length} types` : "Missing"), "compact")}
      ${item("share", "Open Graph", "How the page looks when shared on WhatsApp, Facebook and LinkedIn.", p.og.title ? esc(p.og.title) : muted("Missing"), badge(p.og.title && p.og.image ? "good" : "warn", p.og.title && p.og.image ? "Set" : "Incomplete"), "compact")}
    </div>
    <h3 class="ov-sub">More about this page</h3>
    <div class="card grid2">
      ${favItem()}
      ${item("lock", "HTTPS", "A secure connection. Browsers warn visitors on http:// pages.", /^https:/.test(finalUrl) ? `Secure${p.headers?.hsts ? " · HSTS on" : ""}${p.mixedCount ? ` · ${p.mixedCount} http files` : ""}` : "Not secure", badge(/^https:/.test(finalUrl) && !p.mixedCount ? "good" : "bad", /^https:/.test(finalUrl) ? (p.mixedCount ? "Mixed content" : "Secure") : "Not secure"), "compact")}
      ${item("globe", "Mobile viewport", "Makes the page fit phone screens. Google indexes the mobile version.", p.viewport ? esc(p.viewport) : muted("Missing"), badge(p.viewport ? "good" : "bad", p.viewport ? "Mobile ready" : "Missing"), "compact")}
      ${item("file", "robots.txt", "The file that tells crawlers which pages they may visit.", p.robotsTxt ? (p.robotsTxt.blocked ? "Blocks this page" : p.robotsTxt.exists ? "Found · page allowed" : "Not found") : muted("Not checked"), p.robotsTxt ? badge(p.robotsTxt.blocked ? "bad" : p.robotsTxt.exists ? "good" : "warn", p.robotsTxt.blocked ? "Blocked" : p.robotsTxt.exists ? "Allowed" : "Missing") : "", "compact")}
      ${item("map", "XML sitemap", "A list of your pages for search engines. Submit it in Search Console.", p.sitemap?.exists ? `${p.sitemap.count.toLocaleString()} URLs` : muted("Not found"), p.sitemap ? badge(p.sitemap.exists ? "good" : "warn", p.sitemap.exists ? "Found" : "Missing") : "", "compact")}
      ${item("share", "Twitter / X card", "How the link looks when shared on X (Twitter).", p.twitter.card ? esc(p.twitter.card) : muted("Missing"), badge(p.twitter.card ? "good" : "warn", p.twitter.card ? "Set" : "Missing"), "compact")}
      ${item("globe", "Hreflang", "Tells Google which language or country each version of the page is for.", p.hreflang.length ? esc(p.hreflang.slice(0, 6).map(x => x.lang).join(", ")) : muted("Not used"), p.hreflang.length ? badge("good", `${p.hreflang.length} versions`) : "", "compact")}
      ${item("code", "Page size", "Size of the HTML and how much of it is readable text.", `${Math.round(p.htmlSize / 1024)} KB · ${p.textRatio}% text`, badge(p.htmlSize <= 600000 ? "good" : "warn", p.htmlSize <= 600000 ? "OK" : "Heavy"), "compact")}
      ${item("pen", "Author", "Who wrote or reviewed the page. Builds trust with Google and AI.", p.author ? esc(p.author) : muted("Not shown"), badge(p.author ? "good" : "warn", p.author ? "Shown" : "Missing"), "compact")}
      ${item("refresh", "Last updated", "A visible, recent date tells users and AI the content is fresh.", p.dates.modified || p.dates.published ? esc((p.dates.modified || p.dates.published).slice(0, 10)) : muted("No date"), badge(p.dates.modified || p.dates.published ? "good" : "warn", p.dates.modified ? "Updated" : p.dates.published ? "Published" : "Missing"), "compact")}
      ${item("lock", "Cookie banner", "A consent banner is needed if you use analytics or ads (EU/UK, and India's DPDP Act).", p.consent ? esc(p.consent) : muted("None found"), badge(p.consent ? "good" : "warn", p.consent ? "Found" : "Missing"), "compact")}
      ${stdItem()}
      ${aiItem()}
      ${item("words", "Top keyword", "The phrase used most on this page.", kwTop ? `“${esc(kwTop.phrase)}” · ${kwTop.count}×` : muted("Not enough text"), kwTop ? badge(kwTop.density <= 3.5 ? "good" : "warn", `${kwTop.density}%`) : "", "compact")}
      ${item("cpu", "Built with", "Main technology found on this site.", (p.tech || []).length ? esc(p.tech.slice(0, 3).map(t => t.name).join(", ")) : muted("Not recognised"), (p.tech || []).length ? badge("good", `${p.tech.length} found`) : "", "compact")}
      ${item("link", "Links on page", "Total links, and how many open in a new tab or are sponsored.", `${p.links.total} total · ${p.links.sponsored + p.links.ugc} sponsored/UGC`, "", "compact")}
    </div>`;
  $("ov").hidden = false;
  $("see-fixes").addEventListener("click", () => selectTab("fixes"));
  $("recheck").addEventListener("click", recheck);
}

// Label bubbles for the "?" marks: shown on hover, focus or click; positioned so they never get cut off.
const tipEl = Object.assign(document.createElement("div"), { className: "tip", role: "tooltip" });
tipEl.hidden = true; document.body.append(tipEl);
let tipFor = null;
function showTip(el) {
  tipFor = el; tipEl.textContent = el.dataset.tip; tipEl.hidden = false;
  const r = el.getBoundingClientRect(), w = Math.min(280, window.innerWidth - 16);
  tipEl.style.width = `${w}px`;
  const left = Math.max(8, Math.min(r.left + r.width / 2 - w / 2, window.innerWidth - w - 8));
  const below = r.bottom + 8 + tipEl.offsetHeight < window.innerHeight;
  tipEl.style.left = `${left}px`;
  tipEl.style.top = `${below ? r.bottom + 8 : r.top - tipEl.offsetHeight - 8}px`;
  tipEl.style.setProperty("--arrow", `${r.left + r.width / 2 - left}px`);
  tipEl.classList.toggle("above", !below);
}
const hideTip = () => { tipEl.hidden = true; tipFor = null; };
document.addEventListener("mouseover", e => { const h = e.target.closest?.("[data-tip]"); if (h) showTip(h); else if (tipFor && !e.target.closest?.(".tip")) hideTip(); });
document.addEventListener("focusin", e => { const h = e.target.closest?.("[data-tip]"); if (h) showTip(h); });
document.addEventListener("focusout", hideTip);
document.addEventListener("click", e => { const h = e.target.closest?.("[data-tip]"); if (h) { e.preventDefault(); tipFor === h && !tipEl.hidden ? hideTip() : showTip(h); } });
document.addEventListener("scroll", hideTip, true);

// Recheck: reload the tab, wait until it has loaded, then run every check again (popup stays open).
async function recheck() {
  if (!tab) return;
  selectTab("overview");
  $("ov").hidden = true; $("page-loading").hidden = false; $("page-error").hidden = true;
  scanSteps("Reloading and rechecking…"); $("scan-step").textContent = "Reloading the page";
  $("details").dataset.ready = ""; highlighted = false;
  const loaded = new Promise(resolve => {
    const done = () => { chrome.tabs.onUpdated.removeListener(onUpd); clearTimeout(timer); resolve(); };
    const onUpd = (id, info) => { if (id === tab.id && info.status === "complete") done(); };
    const timer = setTimeout(done, 30000);
    chrome.tabs.onUpdated.addListener(onUpd);
  });
  await chrome.tabs.reload(tab.id, { bypassCache: true });
  await loaded;
  await new Promise(r => setTimeout(r, 600)); // let the page's scripts settle
  const [fresh] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (fresh) tab = fresh;
  await pageView(new URL(tab.url));
  if (!$("page-error").hidden) $("page-error").textContent = "The page reloaded. Click the extension icon again to see the fresh results.";
}

// Assistant bubble: a new tip every 5 seconds; click opens the full audit tool on the website.
const AI_TIPS = [
  "Want me to check all pages of this site?",
  "Get the full audit: 69 checks with step-by-step fixes.",
  "See how ChatGPT and Google AI read this site.",
  "Find broken links, slow pages and missing tags in one report.",
  "Download a PDF report you can share with your team.",
];
async function startAiBubble() {
  if (chrome.storage.session && (await chrome.storage.session.get("aiHidden").catch(() => ({}))).aiHidden) return;
  const box = $("ai-bubble"), msg = $("ai-msg");
  let i = 0;
  const show = () => { msg.classList.remove("in"); void msg.offsetWidth; msg.textContent = AI_TIPS[i++ % AI_TIPS.length]; msg.classList.add("in"); };
  setTimeout(() => { box.hidden = false; show(); setInterval(show, 5000); }, 1500);
  const go = () => openTab(`${SITE}/website-audit?url=${encodeURIComponent(tab?.url || "")}&ref=extension-assistant`);
  box.addEventListener("click", e => { if (!e.target.closest("#ai-close")) go(); });
  box.addEventListener("keydown", e => { if (e.key === "Enter") go(); });
  $("ai-close").addEventListener("click", e => { e.stopPropagation(); box.hidden = true; chrome.storage.session?.set({ aiHidden: true }); });
}
if ($("ai-bubble")) startAiBubble();

// Loading animation: step messages while the check runs (first open and Recheck).
const SCAN_STEPS = ["Reading title and meta tags", "Checking canonical and robots", "Looking at headings and images", "Counting internal and external links", "Checking AI crawlers and llms.txt", "Detecting the technology", "Scoring everything"];
let scanTimer = 0;
function scanSteps(title) {
  $("scan-title").textContent = title;
  let i = 0; $("scan-step").textContent = SCAN_STEPS[0];
  clearInterval(scanTimer);
  scanTimer = setInterval(() => {
    if ($("page-loading").hidden) return clearInterval(scanTimer);
    const el = $("scan-step"); el.classList.remove("in"); void el.offsetWidth;
    el.textContent = SCAN_STEPS[++i % SCAN_STEPS.length]; el.classList.add("in");
  }, 900);
}
scanSteps("Checking this page…");

// Scroll the page to an element (nth match of a selector) and flash a highlight with a label.
async function jumpTo(selector, index, label) {
  await chrome.scripting.executeScript({ target: { tabId: tab.id }, args: [selector, index, label], func: (sel, i, label) => {
    document.querySelector("[data-bg-jump]")?.removeAttribute("data-bg-jump");
    document.getElementById("bg-jump-tag")?.remove();
    if (!document.getElementById("bg-jump-css")) {
      const st = document.createElement("style"); st.id = "bg-jump-css";
      st.textContent = `[data-bg-jump]{outline:4px solid #6a59f0!important;outline-offset:5px!important;border-radius:6px!important;animation:bgJump 1.2s ease-in-out 3!important;scroll-margin:120px!important}
        h1[data-bg-jump],h2[data-bg-jump],h3[data-bg-jump],h4[data-bg-jump],h5[data-bg-jump],h6[data-bg-jump]{background:rgba(106,89,240,.12)!important}
        @keyframes bgJump{0%,100%{box-shadow:0 0 0 0 rgba(106,89,240,.6)}50%{box-shadow:0 0 0 16px rgba(106,89,240,0)}}
        #bg-jump-tag{position:absolute;z-index:2147483647;max-width:320px;padding:5px 10px;border-radius:8px;background:#6a59f0;color:#fff;font:800 12px/1.3 system-ui,sans-serif;box-shadow:0 6px 16px rgba(106,89,240,.45);pointer-events:none;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}`;
      document.head.append(st);
    }
    const el = document.querySelectorAll(sel)[i]; if (!el) return;
    el.setAttribute("data-bg-jump", "");
    el.scrollIntoView({ behavior: "smooth", block: "center" });
    const tag = document.createElement("div"); tag.id = "bg-jump-tag"; tag.textContent = label;
    document.body.append(tag);
    const place = () => { const r = el.getBoundingClientRect(); tag.style.left = `${Math.max(4, r.left + scrollX - 6)}px`; tag.style.top = `${Math.max(4, r.top + scrollY - 36)}px`; };
    place(); setTimeout(place, 450); setTimeout(place, 900);
    clearTimeout(window.__bgJumpT);
    window.__bgJumpT = setTimeout(() => { el.removeAttribute("data-bg-jump"); tag.remove(); }, 6000);
  } }).catch(() => {});
}
const jumpToHeading = (i, label) => jumpTo("h1,h2,h3,h4,h5,h6", i, label);

function imageListHtml(p) {
  const list = p.imageList || [];
  if (!list.length) return `<p class="hint">No images on this page.</p>`;
  const name = src => { try { return decodeURIComponent(new URL(src).pathname.split("/").pop()) || src; } catch { return src || "(no src)"; } };
  const rows = [...list].sort((a, b) => (a.alt === null ? 0 : a.alt === "" ? 1 : 2) - (b.alt === null ? 0 : b.alt === "" ? 1 : 2)).map(im => {
    const tags = [
      im.alt === null ? `<span class="t bad">No alt</span>` : im.alt === "" ? `<span class="t warn" title="Empty alt is fine for decorative images">Empty alt</span>` : "",
      !im.w || !im.h ? `<span class="t warn">No size</span>` : "",
      im.lazy ? `<span class="t ok">Lazy</span>` : "",
      im.nw ? `<span class="t">${im.nw}×${im.nh}</span>` : "",
    ].join("");
    const label = im.alt ? `IMG · ${im.alt.slice(0, 50)}` : `IMG · ${im.alt === null ? "no alt" : "empty alt"}`;
    return `<li class="img-row" data-i="${im.i}" data-label="${esc(label)}" title="Show on page">
      <span class="thumb">${im.src ? `<img src="${esc(im.src)}" alt="" loading="lazy" />` : ""}</span>
      <span class="img-info"><b>${im.alt ? esc(im.alt) : im.alt === null ? `<em class="miss">Missing alt text</em>` : `<em class="soft">Empty alt (decorative)</em>`}</b><small>${esc(name(im.src))}</small><span class="tags">${tags}</span></span>
      <span class="go-ic">${icon("target")}</span></li>`;
  }).join("");
  return `<ul class="img-list">${rows}</ul>${(p.images.total > list.length) ? `<p class="hint">Showing the first ${list.length} of ${p.images.total} images.</p>` : ""}<p class="hint">Click an image to find it on the page.</p>`;
}

// Copy results: a plain-text report of everything checked, ready to paste in a doc, chat or ticket.
function toast(text) {
  const t = $("toast"); t.textContent = text; t.hidden = false;
  clearTimeout(toast.t); toast.t = setTimeout(() => { t.hidden = true; }, 2200);
}
function buildReport() {
  const p = page; if (!p) return "";
  const { score, checks } = bgAnalyze(p), ai = bgAeo(p);
  const L = [], line = (k, v) => L.push(`${k}: ${v}`);
  const mark = s => (s === "fail" ? "✕" : s === "warn" ? "!" : "✓");
  L.push(`SEO REPORT · ${p.headers?.finalUrl || p.url}`, `Checked ${new Date().toLocaleString()} with Backlink Generator (backlinkgenerator.in)`, "");
  line("SEO score", `${score}/100`); line("AI readiness", `${ai.score}/100`);
  L.push("", "── PAGE ──");
  line("Title", `${p.title || "(missing)"} [${p.title.length} chars]`);
  line("Description", `${p.description || "(missing)"} [${p.description.length} chars]`);
  line("Canonical", p.canonicalAbs || "(missing)");
  line("Robots", p.robots || "index, follow (default)"); line("X-Robots-Tag", p.headers?.xRobots || "none");
  line("HTTP status", p.headers?.status ?? "unknown"); line("H1", p.h1.join(" | ") || "(missing)");
  line("Words", p.wordCount); line("Language", p.lang || "(missing)");
  line("Images", `${p.images.total} total, ${p.images.noAlt} without alt`);
  line("Links", `${p.links.internal} internal, ${p.links.external} external, ${p.links.nofollow} nofollow`);
  line("Schema", p.schema.join(", ") || "none"); line("Open Graph", p.og.title && p.og.image ? "set" : "incomplete");
  if (p.sitemap) line("Sitemap", p.sitemap.exists ? `${p.sitemap.url} (${p.sitemap.count} URLs)` : "not found");
  const fixes = checks.filter(c => c.status !== "pass");
  L.push("", `── ISSUES TO FIX (${fixes.length}) ──`);
  if (!fixes.length) L.push("None. Great on-page SEO.");
  for (const c of fixes.sort((a, b) => (a.status === "fail" ? 0 : 1) - (b.status === "fail" ? 0 : 1))) L.push(`${mark(c.status)} ${c.title}: ${c.detail}${c.fix ? `\n   → ${c.fix}` : ""}`);
  const aiFix = ai.checks.filter(c => c.status !== "pass");
  L.push("", `── AI / AEO (${aiFix.length} to improve) ──`);
  for (const c of aiFix) L.push(`${mark(c.status)} ${c.title}: ${c.detail}${c.fix ? `\n   → ${c.fix}` : ""}`);
  const blocked = (p.aiBots || []).filter(b => b.blocked).map(b => b.label);
  line("AI crawlers blocked", blocked.join(", ") || "none"); line("llms.txt", p.llms?.exists ? "found" : "missing");
  const sp = p.standardPages || {};
  line("Standard pages missing", ["about", "contact", "privacy", "terms", "refund", "shipping"].filter(k => !sp[k]).join(", ") || "none");
  line("Cookie banner", p.consent || "not found");
  if (p.broken) { L.push("", `── BROKEN LINKS (${p.broken.length}) ──`); for (const b of p.broken) L.push(`${b.status}  ${b.url}`); }
  if ((p.tech || []).length) { L.push("", "── BUILT WITH ──", p.tech.map(t => `${t.name} (${t.category})`).join(", ")); }
  const sp2 = $("speed-score")?.textContent;
  if (!$("speed-stats").hidden && /^\d+$/.test(sp2)) {
    L.push("", "── PAGE SPEED (mobile) ──", `Score ${sp2}/100 · ${[...$("speed-stats").children].map(d => `${d.querySelector("small").textContent} ${d.querySelector("b").textContent}`).join(" · ")}`);
    for (const li of $("speed-opps").querySelectorAll("li")) L.push(`! ${li.querySelector("strong").textContent} (${li.querySelector("small").textContent})`);
  }
  if (!$("result").hidden) {
    L.push("", "── AUTHORITY ──", `${$("da-gauge").querySelector("small").textContent}: ${$("da").textContent}${$("pa-gauge").hidden ? "" : ` · Page Authority: ${$("pa").textContent}`} · Spam: ${$("spam").textContent} · Tranco: ${$("tranco").textContent} · Age: ${$("age").textContent}`);
  }
  return L.join("\n");
}
$("copy-all").addEventListener("click", async () => {
  toggleFab(false);
  const text = buildReport();
  if (!text) return toast("Nothing to copy yet");
  try { await navigator.clipboard.writeText(text); toast("✓ Results copied to clipboard"); }
  catch {
    const ta = Object.assign(document.createElement("textarea"), { value: text }); document.body.append(ta); ta.select();
    document.execCommand("copy"); ta.remove(); toast("✓ Results copied to clipboard");
  }
});
