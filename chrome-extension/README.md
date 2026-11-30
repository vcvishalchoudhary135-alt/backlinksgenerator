# Backlink Generator Chrome extension (v2)

Click the icon on any tab:

- **Any website:** one-page SEO check with a score and plain-English fixes (title, description,
  indexability, canonical, robots.txt, sitemap, headings, images, links, schema, Open Graph, HTTPS),
  a Details tab (Google preview, headings, links, broken-link check, images, social), a Tech tab
  (CMS, framework, analytics, payments, CDN, server), a Speed tab (Google PageSpeed, only when the
  button is clicked or the "check automatically" toggle is on) and an Authority tab (DA/PA, or an
  estimated score when Moz data isn't available).
- **Google search results:** authority of the top 10 results, plus a full SEO check of any result.
- **Google Maps listing:** local SEO checklist (category, website, phone, address, hours, photos,
  rating, reviews, claimed).
- **Check all pages (sitemap):** full-tab report (`report.html`) for every page in a sitemap or a
  custom list of URLs: status, indexable yes/no with the reason, SEO score, title/description/H1,
  word count, duplicate titles, optional page speed (first 10 pages), a "Check" link that searches
  Google for the exact page, filters and CSV export.

Files: `collect.js` (shared engine: page facts, tech detection, scoring, robots.txt matching),
`popup.*`, `report.*`, `manifest.json`, `icons/`.

## Permissions
- `activeTab` + `scripting`: read the current page only when the user clicks the icon.
- `storage`: remembers the two page-speed toggles.
- `optional_host_permissions: <all_urls>`: asked for only when the user starts a sitemap/URL-list
  check or a broken-link check, because those fetch pages from the site being checked.
- `host_permissions` backlinkgenerator.in: authority and PageSpeed APIs.
- Content script `account.js` on backlinkgenerator.in only: copies the signed-in user's display
  name and email (never the login token) to local storage so the popup footer can greet them.

## Also in 2.1
- **AI / AEO tab:** AI crawler access per bot (robots.txt groups), llms.txt, content visible without
  JavaScript, nosnippet, answer schema, entity schema, question headings, lists/tables, author, dates.
- **Trust checks:** standard pages (about, contact, privacy, terms, refund, shipping…) and cookie banner.
- **Sitemap report:** AI score per page, "Low AI score" filter, site cards for AI bots, llms.txt, cookie banner.
- **Google results strip** (`serp.js` content script on Google search pages + `background.js`): position,
  DA/PA on click, SEO check under every organic result. Auto-loading DA is an opt-in toggle because it
  sends the result domains to backlinkgenerator.in. Store justification for the Google host access:
  "Shows SEO information under Google search results; result domains are only sent when the user asks."

## Try it locally
1. Open `chrome://extensions`, turn on **Developer mode**.
2. Click **Load unpacked** and choose this `chrome-extension` folder (or **Reload** it after changes).
3. Open any website and click the extension icon.

## Publish to the Chrome Web Store
1. Zip the **contents** of this folder (manifest.json at the top level of the zip; leave out README.md).
2. Developer console: https://chrome.google.com/webstore/devconsole (one-time US$5 fee).
3. **New item** (or **Package → Upload new package** for an update) → fill in the listing below → submit.
4. Privacy tab: "Does not collect user data". Single purpose: "SEO checking of the page or site the
   user is viewing." Justifications:
   - `activeTab`/`scripting`: "Reads the open page's HTML only when the user clicks the icon, to run the SEO check."
   - `storage`: "Saves the user's page-speed toggle settings locally."
   - Content script on backlinkgenerator.in: "Shows the user's own name from our website in the popup; stays on the device."
   - Optional `<all_urls>`: "Requested only when the user starts a sitemap or broken-link check, to fetch the pages of the site being checked."

## Store listing (copy/paste)
**Name:** Backlink Generator: SEO Checker, DA PA & Sitemap Indexing

**Short description (≤132 chars):**
One-click SEO check for any page, sitemap indexability, tech detection, page speed, DA/PA, Google results and Maps listings.

**Description:**
A complete free SEO toolkit in your browser. No login, nothing collected.

ON ANY PAGE
• SEO score with clear "fix this first" list
• Title, meta description, canonical, robots, noindex, hreflang
• Headings outline, images without alt, internal/external/nofollow links
• Broken link checker
• Schema (structured data), Open Graph and Twitter cards, Google snippet preview
• Technology detection: WordPress, Shopify, Wix, Next.js, React, analytics, payments, CDN and more
• Google PageSpeed score and Core Web Vitals (on demand)
• Domain Authority / Page Authority, spam score, Tranco rank, domain age

WHOLE SITE
• Check every page in the sitemap (or your own list of URLs)
• Indexable or not, with the exact reason (noindex, redirect, 404, canonical, robots.txt)
• Duplicate titles, missing descriptions and H1s, thin pages
• One-click Google check for each page, filters and CSV export

GOOGLE SEARCH AND MAPS
• Authority of every result on a Google search page
• Local SEO checklist for any Google Maps business listing

Plus one click to create free discovery backlinks for your site at backlinkgenerator.in (3 free every day).

**Category:** Tools · **Language:** English

**Screenshots (1280×800):** popup Overview on a known site; Tech tab; the sitemap report with a
not-indexable filter; a Google results page with authority; a Google Maps listing check.
