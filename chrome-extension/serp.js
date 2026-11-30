// Google search results: adds a small SEO strip under each organic result (position, domain,
// DA/PA on demand, and a link to the full SEO check). Nothing is sent anywhere until the user
// clicks "DA / PA", unless they turned on "Show DA automatically" in the popup.
(() => {
  if (window.__bgSerp) return; window.__bgSerp = true;
  const STYLE = `
    .bgx{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin:6px 0 2px;font:600 12px/1 "Segoe UI",system-ui,sans-serif}
    .bgx *{box-sizing:border-box}
    .bgx-pos{display:inline-grid;place-items:center;min-width:24px;height:22px;padding:0 6px;border-radius:7px;color:#fff;background:linear-gradient(135deg,#6a59f0,#4a8ef0)}
    .bgx-chip{display:inline-flex;align-items:center;gap:5px;height:22px;padding:0 9px;border-radius:999px;color:#3a2fa8;background:#f1efff;border:1px solid #e2ddff}
    .bgx-chip b{font-weight:800;color:#17152b}
    .bgx-chip.good b{color:#137a45}.bgx-chip.mid b{color:#4a3cc7}.bgx-chip.low b{color:#b45309}
    .bgx-spam.high{color:#b42318;background:#fee4e2;border-color:#fbd5d5}
    .bgx-btn{all:unset;cursor:pointer;display:inline-flex;align-items:center;gap:4px;height:22px;padding:0 10px;border-radius:999px;color:#fff;background:#6a59f0;font:700 12px/1 "Segoe UI",system-ui,sans-serif}
    .bgx-btn:hover{background:#4a3cc7}
    .bgx-btn.ghost{color:#4a3cc7;background:#fff;border:1px solid #d9d4ff}
    .bgx-btn.ghost:hover{background:#f5f3ff}
    .bgx-load{color:#6b6785;font-weight:600}
    @media (prefers-color-scheme: dark){.bgx-chip{color:#d9d4ff;background:#2a2550;border-color:#3b3470}.bgx-chip b{color:#fff}.bgx-btn.ghost{color:#d9d4ff;background:transparent;border-color:#4b4390}}`;
  const st = document.createElement("style"); st.textContent = STYLE; document.documentElement.append(st);

  const results = () => {
    const seen = new Set(), out = [];
    for (const a of document.querySelectorAll("#rso a, #search a")) {
      const h3 = a.querySelector("h3"); if (!h3 || a.closest("#tads, #bottomads, [data-text-ad]")) continue;
      let u; try { u = new URL(a.href); } catch { continue; }
      if (!/^https?:$/.test(u.protocol) || /(^|\.)google\./.test(u.hostname) || seen.has(a.href)) continue;
      seen.add(a.href); out.push({ a, url: a.href, domain: u.hostname.replace(/^www\./, "") });
    }
    return out;
  };
  const metrics = {};
  let loading = false;

  function chipHtml(m) {
    if (!m) return "";
    const da = m.moz_da !== null ? Math.round(m.moz_da) : null, pa = m.moz_pa !== null ? Math.round(m.moz_pa) : null;
    const main = da ?? m.score;
    const cls = typeof main === "number" ? (main >= 50 ? "good" : main >= 20 ? "mid" : "low") : "";
    let h = da !== null ? `<span class="bgx-chip ${cls}">DA <b>${da}</b></span>${pa !== null ? `<span class="bgx-chip">PA <b>${pa}</b></span>` : ""}`
      : m.score !== null ? `<span class="bgx-chip ${cls}" title="Estimated authority (Moz DA unavailable)">Authority <b>~${m.score}</b></span>` : `<span class="bgx-chip">No data</span>`;
    if (m.spam_score !== null) { const s = Math.round(m.spam_score); h += `<span class="bgx-chip bgx-spam ${s > 30 ? "high" : ""}">Spam <b>${s}%</b></span>`; }
    if (m.tranco_rank) h += `<span class="bgx-chip">Rank <b>#${Number(m.tranco_rank).toLocaleString()}</b></span>`;
    return h;
  }

  function render() {
    results().forEach((r, i) => {
      let box = r.a.parentElement.querySelector(":scope > .bgx");
      if (!box) {
        box = document.createElement("div"); box.className = "bgx";
        r.a.parentElement.insertBefore(box, r.a.nextSibling);
      }
      const m = metrics[r.domain];
      const html = `<span class="bgx-pos" title="Organic position">#${i + 1}</span>${m ? chipHtml(m) : loading ? `<span class="bgx-load">Loading DA…</span>` : `<button class="bgx-btn" data-act="da">DA / PA</button>`}<button class="bgx-btn ghost" data-act="seo" data-url="${r.url.replace(/"/g, "&quot;")}">SEO check ↗</button>`;
      if (box.dataset.sig !== html) { box.innerHTML = html; box.dataset.sig = html; }
    });
  }

  async function loadAuthority() {
    const domains = [...new Set(results().map(r => r.domain))].filter(d => !metrics[d]).slice(0, 10);
    if (!domains.length || loading) return;
    loading = true; render();
    try {
      const res = await chrome.runtime.sendMessage({ type: "bg-authority", domains });
      if (res?.results) res.results.forEach((row, i) => { metrics[domains[i]] = row; });
    } catch { /* extension reloaded or offline */ }
    loading = false; render();
  }

  document.addEventListener("click", e => {
    const b = e.target.closest(".bgx [data-act]"); if (!b) return;
    e.preventDefault(); e.stopPropagation();
    if (b.dataset.act === "da") loadAuthority();
    else chrome.runtime.sendMessage({ type: "bg-open-report", url: b.dataset.url });
  }, true);
  chrome.runtime.onMessage.addListener(msg => { if (msg?.type === "bg-serp-load") loadAuthority(); });

  render();
  chrome.storage.local.get("serpAuto").then(({ serpAuto }) => { if (serpAuto) loadAuthority(); });
  // Google adds results as you scroll ("more results"): badge them too.
  let t = 0;
  new MutationObserver(() => { clearTimeout(t); t = setTimeout(() => { render(); chrome.storage.local.get("serpAuto").then(({ serpAuto }) => { if (serpAuto) loadAuthority(); }); }, 400); })
    .observe(document.getElementById("rso") || document.body, { childList: true, subtree: true });
})();
