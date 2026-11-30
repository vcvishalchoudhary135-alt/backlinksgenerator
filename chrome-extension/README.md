# Backlink Generator Chrome extension

A small popup: shows Moz DA, PA, spam score and OpenPageRank for the site in the current tab
(via `https://www.backlinkgenerator.in/api/tools/authority`), and opens the generator pre-filled
with that site (`/generator?url=…`). It only reads the tab's address when the user clicks the icon
(`activeTab`), and talks only to backlinkgenerator.in.

## Try it locally
1. Open `chrome://extensions`, turn on **Developer mode**.
2. Click **Load unpacked** and choose this `chrome-extension` folder.
3. Open any website and click the extension icon.

## Publish to the Chrome Web Store
1. Zip the **contents** of this folder (manifest.json at the top level of the zip).
2. Sign up at https://chrome.google.com/webstore/devconsole (one-time US$5 fee).
3. **New item** → upload the zip → fill in the listing below → submit for review (usually a few days).
4. Privacy tab: "Does not collect user data"; single purpose: "Check a website's authority and create discovery backlinks for it"; `activeTab` justification: "Reads the current tab's address only when the user clicks the icon, to check that site."

## Store listing (copy/paste)
**Name:** Backlink Generator: Free DA PA Checker & Backlink Maker

**Short description (≤132 chars):**
See Moz DA, PA, spam score and OpenPageRank for any site in one click, then create free discovery backlinks for your own site.

**Description:**
Check any website's authority in one click, right from your browser.

• Moz Domain Authority (DA) and Page Authority (PA)
• Spam score
• OpenPageRank, Tranco rank and domain age
• One click to open Backlink Generator for the site you're on

Backlink Generator submits your URL to public lookup, WHOIS and SEO-checker pages so search engines find your site sooner. Free accounts get 3 discovery backlinks every day; paid plans from ₹99 for 30 days. Discovery links help search engines find your pages; they don't guarantee rankings.

**Category:** Tools · **Language:** English

**Screenshots (1280×800):** the popup on a well-known site after "Check DA / PA", and the generator page opened from it.
