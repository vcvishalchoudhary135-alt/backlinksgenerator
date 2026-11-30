// Where the extension sends API calls and links. Local testing uses the dev server;
// set this back to "https://www.backlinkgenerator.in" before publishing to the Chrome Web Store.
const SITE = "http://localhost:3000";

// Point every backlinkgenerator.in link on the page at SITE (footer, quick buttons, report page).
if (SITE !== "https://www.backlinkgenerator.in") {
  for (const el of document.querySelectorAll('[href^="https://www.backlinkgenerator.in"], [data-go^="https://www.backlinkgenerator.in"]')) {
    for (const a of ["href", "data-go"]) if (el.hasAttribute(a)) el.setAttribute(a, el.getAttribute(a).replace("https://www.backlinkgenerator.in", SITE));
  }
}
