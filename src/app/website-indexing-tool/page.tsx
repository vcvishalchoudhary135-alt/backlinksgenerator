import { IntentPageView, intentMetadata } from "../../lib/intent-page";
import type { IntentPage } from "../../lib/intent-page";
import { FREE_LINKS } from "../../lib/site";

const page: IntentPage = {
  path: "/website-indexing-tool",
  title: "Website Indexing Tool – Help Google Find Your Pages Faster",
  description: `Free website indexing help: find what blocks indexing, submit your sitemap, and create discovery links so Google and Bing find new pages sooner. ${FREE_LINKS} free links every day.`,
  eyebrow: "WEBSITE INDEXING TOOL",
  h1: "Get your pages found and indexed faster.",
  lead: "New or updated pages can take days or weeks to appear in Google. Check what's blocking them, tell search engines they exist, and give crawlers more paths to reach them.",
  cta: { label: "Create discovery links free", href: "/generator" },
  secondary: { label: "Run a free SEO audit", href: "/website-audit" },
  crumb: "Website Indexing Tool",
  howTo: {
    name: "How to get a page indexed faster",
    steps: [
      ["Check nothing blocks it", "Run the free website audit. It flags noindex tags, robots.txt blocks, wrong canonical tags and broken redirects, the most common reasons a page is never indexed."],
      ["Submit your sitemap", "Add your site to Google Search Console and Bing Webmaster Tools and submit your sitemap.xml, so both know every page that exists."],
      ["Request indexing for key pages", "In Google Search Console, open URL Inspection for an important new page and click Request indexing."],
      ["Create discovery paths", "Run the backlink generator on the page. It submits the URL to public lookup and SEO pages that mention it, so crawlers have more ways to find it."],
      ["Link to it internally", "Link the new page from your homepage or a related page that is already indexed. Internal links are one of the strongest discovery signals you control."],
    ],
  },
  body: `
## Why a page isn't indexed yet

Google has to **discover** a page, **crawl** it, and then decide it's worth **indexing**. A page can get stuck at any step:

- **Not discovered:** nothing links to it and it isn't in a sitemap Google has read. Search Console shows it as *URL is unknown to Google*.
- **Discovered, not crawled:** Google knows the URL but hasn't visited yet. This is common for new sites with few links pointing to them.
- **Crawled, not indexed:** Google visited but chose not to index it, often because the content is thin, duplicated, or blocked by a noindex tag or canonical.

Indexing tools help with the first two. Only better or more distinct content fixes the third.

## What discovery links do, and what they don't

Our backlink generator submits your URL to public lookup, WHOIS, site-statistics and SEO-checker pages. Each one creates a public page that mentions or links to your URL, which gives search engines more roads to your page. Most of these links are nofollow, and they **don't guarantee indexing or rankings**: Google decides what to index. They are most useful for brand-new sites and pages with no links yet.

## Signs your indexing problem is something else

- The page has a **noindex** tag or an **X-Robots-Tag: noindex** header.
- **robots.txt** disallows the folder.
- The **canonical** tag points to a different URL.
- The page is very similar to another page on your site.

The free [website audit](/website-audit) checks all of these in one go.

## Related guides

- [How to submit your website to search engines](/submit-website-to-search-engines)
- [Free backlinks for a new website](/backlinks-for-new-website)
- [Best website indexing tools](/blog/best-website-indexing-tools)
- [New website SEO checklist](/blog/new-website-seo-checklist)
`,
  faqs: [
    ["Can any tool force Google to index my page?", "No. Google alone decides what to index. Tools can remove blockers, tell Google the page exists and create more paths to it, which usually speeds up discovery, but nobody can guarantee indexing."],
    ["How long does indexing take?", "Google says new pages can take from a few hours to several weeks. New sites with few links usually take longest; well-linked pages on established sites are often indexed within days."],
    ["Is the backlink generator safe for indexing?", "It only requests public lookup and SEO pages about your URL, the same pages anyone can open. It doesn't touch your site or your Search Console account."],
    ["Does IndexNow work for Google?", "No. IndexNow is used by Bing, Yandex, Naver, Seznam and others, but Google doesn't use it. For Google, use Search Console and your sitemap."],
    ["What's free?", `A free account gets ${FREE_LINKS} discovery links every day and one full website audit. Paid plans start at ₹99 for 30 days for far more links per run.`],
  ],
  ctaBand: { title: "Give your new pages a path to Google.", text: `${FREE_LINKS} free discovery links every day with a free account. No card needed.` },
};

export const metadata = intentMetadata(page);
export default function WebsiteIndexingTool() {
  return <IntentPageView page={page} />;
}
