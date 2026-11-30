// Popup: reads the current tab's domain (activeTab, only when the user clicks the icon), checks its
// authority through backlinkgenerator.in's public DA/PA API, and opens the generator pre-filled.
const SITE = "https://www.backlinkgenerator.in";
const $ = id => document.getElementById(id);
let origin = "";
let host = "";

function show(id, value) { $(id).textContent = value === null || value === undefined ? "–" : value; }
function status(text, error = false) { $("status").textContent = text; $("status").className = error ? "status error" : "status"; }

chrome.tabs.query({ active: true, currentWindow: true }, ([tab]) => {
  try {
    const url = new URL(tab?.url || "");
    if (!/^https?:$/.test(url.protocol)) throw new Error();
    origin = url.origin;
    host = url.hostname.replace(/^www\./, "");
    $("domain").textContent = host;
  } catch {
    $("domain").textContent = "Open a website to check it";
    $("check").disabled = true;
    $("generate").disabled = true;
  }
});

$("check").addEventListener("click", async () => {
  if (!host) return;
  $("check").disabled = true;
  status("Checking…");
  try {
    const res = await fetch(`${SITE}/api/tools/authority`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ domains: host }) });
    const data = await res.json().catch(() => ({}));
    const row = data.results?.[0];
    if (!res.ok || !row) throw new Error(data.error || "Couldn't check this site right now.");
    show("da", row.moz_da === null ? null : Math.round(row.moz_da));
    show("pa", row.moz_pa === null ? null : Math.round(row.moz_pa));
    show("spam", row.spam_score === null ? null : `${Math.round(row.spam_score)}%`);
    show("opr", row.open_page_rank === null ? null : `${row.open_page_rank}/10`);
    const age = row.registered_at ? `${Math.max(0, Math.floor((Date.now() - new Date(row.registered_at).getTime()) / 31557600000))} years old` : "";
    $("meta").textContent = [row.tranco_rank ? `Tranco #${Number(row.tranco_rank).toLocaleString()}` : "", age].filter(Boolean).join(" · ");
    $("result").hidden = false;
    status("");
  } catch (error) {
    status(error.message || "Couldn't check this site right now.", true);
  } finally {
    $("check").disabled = false;
  }
});

$("generate").addEventListener("click", () => {
  if (!origin) return;
  chrome.tabs.create({ url: `${SITE}/generator?url=${encodeURIComponent(origin + "/")}&ref=extension` });
});
