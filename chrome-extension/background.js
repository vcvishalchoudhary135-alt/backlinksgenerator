// Service worker: does the network calls for the Google results strip (content scripts can't call
// our API across origins) and opens the full report tab.
const SITE = "https://www.backlinkgenerator.in";
chrome.runtime.onMessage.addListener((msg, _sender, reply) => {
  if (msg?.type === "bg-authority") {
    const domains = (msg.domains || []).filter(d => typeof d === "string").slice(0, 10);
    fetch(`${SITE}/api/tools/authority`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ domains: domains.join("\n") }) })
      .then(r => r.json()).then(reply).catch(() => reply({ error: "offline" }));
    return true; // async reply
  }
  if (msg?.type === "bg-open-report" && /^https?:\/\//.test(msg.url || "")) {
    chrome.tabs.create({ url: `${SITE}/website-audit?url=${encodeURIComponent(msg.url)}&ref=extension-serp` });
  }
});
