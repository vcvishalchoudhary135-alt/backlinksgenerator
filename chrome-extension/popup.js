// Popup: reads the current tab's domain (activeTab, only when the user clicks the icon), checks its
// authority through backlinkgenerator.in's public DA/PA API, and opens the generator pre-filled.
const SITE = "https://www.backlinkgenerator.in";
const $ = id => document.getElementById(id);
let origin = "";
let host = "";

const fmt = value => (value === null || value === undefined ? "–" : value);
function status(text) { $("status").textContent = text || ""; }

// Fill a ring gauge (0–100) and colour it by strength.
function gauge(id, value) {
  const ring = $(`${id}-gauge`).querySelector(".gauge-ring");
  $(id).textContent = fmt(value);
  const v = typeof value === "number" ? Math.max(0, Math.min(100, value)) : 0;
  ring.style.setProperty("--c", v >= 50 ? "#16a34a" : v >= 20 ? "#6a59f0" : "#f59e0b");
  requestAnimationFrame(() => ring.style.setProperty("--v", v));
}

chrome.tabs.query({ active: true, currentWindow: true }, ([tab]) => {
  try {
    const url = new URL(tab?.url || "");
    if (!/^https?:$/.test(url.protocol)) throw new Error();
    origin = url.origin;
    host = url.hostname.replace(/^www\./, "");
    $("domain").textContent = host;
    $("favicon").src = `https://www.google.com/s2/favicons?domain=${encodeURIComponent(url.hostname)}&sz=64`;
    $("site-area").hidden = false;
  } catch {
    $("empty").hidden = false;
  }
});

$("check").addEventListener("click", async () => {
  if (!host) return;
  $("check").disabled = true;
  $("result").hidden = true;
  $("loading").hidden = false;
  status("");
  try {
    const res = await fetch(`${SITE}/api/tools/authority`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ domains: host }) });
    const data = await res.json().catch(() => ({}));
    const row = data.results?.[0];
    if (!res.ok || !row) throw new Error(data.error || "Couldn't check this site right now. Please try again.");
    $("loading").hidden = true;
    $("result").hidden = false;
    gauge("da", row.moz_da === null ? null : Math.round(row.moz_da));
    gauge("pa", row.moz_pa === null ? null : Math.round(row.moz_pa));
    const spam = row.spam_score === null ? null : Math.round(row.spam_score);
    $("spam").textContent = spam === null ? "–" : `${spam}%`;
    $("spam").className = `pill ${spam === null ? "" : spam <= 30 ? "low" : spam <= 60 ? "medium" : "high"}`;
    $("opr").textContent = row.open_page_rank === null ? "–" : `${row.open_page_rank}/10`;
    $("tranco").textContent = row.tranco_rank ? `#${Number(row.tranco_rank).toLocaleString()}` : "Not top 1M";
    $("age").textContent = row.registered_at ? `${Math.max(0, Math.floor((Date.now() - new Date(row.registered_at).getTime()) / 31557600000))} yrs` : "–";
    $("check").querySelector("span").textContent = "Check again";
  } catch (error) {
    $("loading").hidden = true;
    status(error.message || "Couldn't check this site right now. Please try again.");
  } finally {
    $("check").disabled = false;
  }
});

$("generate").addEventListener("click", () => {
  if (!origin) return;
  chrome.tabs.create({ url: `${SITE}/generator?url=${encodeURIComponent(origin + "/")}&ref=extension` });
});
