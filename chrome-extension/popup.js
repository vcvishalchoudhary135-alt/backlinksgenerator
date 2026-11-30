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
const openReport = target => openTab(chrome.runtime.getURL(`report.html${target ? `?url=${encodeURIComponent(target)}` : ""}`));

// ── Tabs ──
for (const b of document.querySelectorAll(".tabs button")) b.addEventListener("click", () => {
  for (const x of document.querySelectorAll(".tabs button")) x.classList.toggle("active", x === b);
  for (const p of document.querySelectorAll(".tab")) p.hidden = p.dataset.panel !== b.dataset.tab;
});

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
  $("domain").textContent = host;
  $("page-path").textContent = url.pathname + url.search || "/";
  $("favicon").src = `https://www.google.com/s2/favicons?domain=${encodeURIComponent(url.hostname)}&sz=64`;
  try {
    // Page variables (Shopify, React, gtag…) can only be seen from the page's own context.
    const [{ result: globals }] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, world: "MAIN", func: () => ({
      Shopify: !!window.Shopify, next: !!(window.next || window.__NEXT_DATA__), nuxt: !!window.__NUXT__, react: !!(window.React || document.querySelector("[data-reactroot]")),
      vue: !!(window.Vue || window.__VUE__), angular: !!(window.ng || window.getAllAngularRootElements), jquery: !!window.jQuery, gtag: typeof window.gtag === "function", fbq: typeof window.fbq === "function",
    }) }).catch(() => [{ result: {} }]);
    await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ["collect.js"] });
    const [{ result }] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, args: [globals || {}], func: async globalsIn => {
      const d = globalThis.bgCollect(document, location.href);
      const all = {};
      try {
        const r = await fetch(location.href, { cache: "no-store", credentials: "include" });
        r.headers.forEach((v, k) => { all[k.toLowerCase()] = v; });
        d.headers = { status: r.status, finalUrl: r.url, redirected: r.redirected, xRobots: all["x-robots-tag"] || "", server: all.server || "", poweredBy: all["x-powered-by"] || "" };
      } catch { /* blocked by the site: skip header checks */ }
      try {
        const r = await fetch(`${location.origin}/robots.txt`, { cache: "no-store" });
        const body = r.ok ? await r.text() : "";
        const isText = r.ok && !/<html/i.test(body.slice(0, 200));
        d.robotsTxt = { exists: isText, blocked: isText && globalThis.bgRobotsBlocks(body, location.pathname) };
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
  if (autoSpeed) runSpeed();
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
  if (!$("details").dataset.ready) renderDetails();
  renderTech();
}

function renderDetails() {
  const p = page;
  const row = (k, v) => `<div class="kv"><span>${esc(k)}</span><b>${v ? esc(v) : "<em>missing</em>"}</b></div>`;
  const heads = p.headings.slice(0, 60).map(h => `<li class="h${h.level}"><b>H${h.level}</b> ${esc(h.text) || "<em>empty</em>"}</li>`).join("");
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
    <details><summary>Headings (${p.headings.length})</summary><ul class="heads">${heads || "<li><em>No headings</em></li>"}</ul></details>
    <details><summary>Links (${p.links.total})</summary>
      <div class="stats small"><div><small>Internal</small><b>${p.links.internal}</b></div><div><small>External</small><b>${p.links.external}</b></div><div><small>Nofollow</small><b>${p.links.nofollow}</b></div><div><small>Sponsored/UGC</small><b>${p.links.sponsored + p.links.ugc}</b></div></div>
      <button class="btn secondary small" id="broken-btn">Check for broken links</button><div id="broken-result"></div></details>
    <details><summary>Images (${p.images.total})</summary>
      <div class="stats small"><div><small>No alt</small><b>${p.images.noAlt}</b></div><div><small>No size</small><b>${p.images.noSize}</b></div><div><small>Lazy</small><b>${p.images.lazy}</b></div><div><small>Empty alt</small><b>${p.images.emptyAlt}</b></div></div>
      ${p.images.missingAlt.length ? `<ul class="urls">${p.images.missingAlt.map(s => `<li>${esc(s)}</li>`).join("")}</ul>` : ""}</details>
    <details><summary>Social & schema</summary>
      ${p.og.image ? `<img class="og" src="${esc(p.og.image)}" alt="" />` : ""}
      ${row("og:title", p.og.title)}${row("og:description", p.og.description)}${row("og:image", p.og.image)}${row("og:type", p.og.type)}${row("twitter:card", p.twitter.card)}
      ${row("Schema types", p.schema.join(", "))}</details>`;
  $("broken-btn").addEventListener("click", checkBroken);
}

function renderTech() {
  const list = page.tech || [];
  if (!list.length) { $("tech-list").innerHTML = `<p class="hint">Nothing recognised. The site may be custom-built.</p>`; return; }
  const groups = {};
  for (const t of list) (groups[t.category] ||= []).push(t.name);
  $("tech-list").innerHTML = Object.entries(groups).map(([cat, names]) => `<div class="tech-group"><small>${esc(cat)}</small><div>${names.map(n => `<span>${esc(n)}</span>`).join("")}</div></div>`).join("");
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
async function runSpeed() {
  if (!tab?.url) return;
  $("speed-btn").disabled = true; $("speed-loading").hidden = false; $("speed-result").hidden = true; $("speed-error").hidden = true;
  try {
    const res = await fetch(`${SITE}/api/tools/pagespeed`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ url: tab.url }) });
    const d = await res.json();
    if (!res.ok) throw new Error(d.error || "PageSpeed test failed.");
    $("speed-score").textContent = d.score ?? "–"; ring($("speed-ring"), d.score);
    const num = v => (v && typeof v === "object" ? v.value : v);
    const ms = v => (typeof num(v) === "number" ? (num(v) >= 1000 ? `${(num(v) / 1000).toFixed(1)} s` : `${Math.round(num(v))} ms`) : "–");
    const lab = d.lab || {};
    const cls = num(lab.cls);
    $("speed-stats").innerHTML = [["LCP", ms(lab.lcp)], ["CLS", typeof cls === "number" ? cls.toFixed(3) : "–"], ["TBT", ms(lab.tbt)], ["FCP", ms(lab.fcp)]].map(([k, v]) => `<div><small>${k}</small><b>${esc(v)}</b></div>`).join("");
    $("speed-field").textContent = d.field?.overall ? `Real users: ${String(d.field.overall).toLowerCase()}` : "Not enough real-user data yet";
    $("speed-opps").innerHTML = (d.opportunities || []).map(o => `<li class="check warn"><i></i><div><strong>${esc(o.title)}</strong><small>Could save ${ms(o.savingsMs)}</small></div></li>`).join("");
    $("speed-result").hidden = false;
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
    ["Rating", (biz.rating || 0) >= 4, biz.rating ? `${biz.rating} ★` : "No rating yet", "Ask happy customers for reviews and reply to every review.", 3],
    ["Reviews", biz.reviews >= 25, `${biz.reviews} reviews`, "Aim for 25+ reviews; ask after every happy job.", 3],
    ["Profile claimed", biz.claimed, biz.claimed ? "Claimed" : "Not claimed", "Claim the profile at business.google.com.", 4],
  ];
  const total = checks.reduce((s, c) => s + c[4], 0), got = checks.reduce((s, c) => s + (c[1] ? c[4] : 0), 0);
  const score = Math.round((got / total) * 100);
  $("maps-result").hidden = false;
  $("maps-name").textContent = biz.name; $("maps-category").textContent = biz.category || "Business";
  $("maps-score").textContent = score; ring($("maps-ring"), score);
  $("maps-rating").textContent = biz.rating ? `${biz.rating} ★ · ${biz.reviews} reviews` : "No reviews yet";
  $("maps-checks").innerHTML = [...checks].sort((a, b) => a[1] - b[1]).map(([t, ok, d, fix]) => `<li class="check ${ok ? "pass" : "fail"}"><i></i><div><strong>${esc(t)}</strong><small>${esc(d)}</small>${ok ? "" : `<p>${esc(fix)}</p>`}</div></li>`).join("");
  if (biz.website) { $("maps-website").hidden = false; $("maps-website").addEventListener("click", () => openReport(biz.website)); }
}
