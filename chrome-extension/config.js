// Where the extension sends API calls and links. For local testing against the dev server, set
// this to "http://localhost:3000" and add "http://localhost:3000/*" to host_permissions in manifest.json.
const SITE = "https://www.backlinkgenerator.in";

// Point every backlinkgenerator.in link on the page at SITE (footer, quick buttons, report page).
if (SITE !== "https://www.backlinkgenerator.in") {
  for (const el of document.querySelectorAll('[href^="https://www.backlinkgenerator.in"], [data-go^="https://www.backlinkgenerator.in"]')) {
    for (const a of ["href", "data-go"]) if (el.hasAttribute(a)) el.setAttribute(a, el.getAttribute(a).replace("https://www.backlinkgenerator.in", SITE));
  }
}
