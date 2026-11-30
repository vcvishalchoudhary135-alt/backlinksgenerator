import { IntentPageView, intentMetadata } from "../../lib/intent-page";
import type { IntentPage } from "../../lib/intent-page";
import { FREE_LINKS } from "../../lib/site";

const page: IntentPage = {
  path: "/submit-website-to-search-engines",
  title: "Submit Your Website to Search Engines Free (Google, Bing & More)",
  description: "How to submit your website to Google, Bing, Yahoo, DuckDuckGo and Yandex for free, step by step, plus how discovery links help new sites get found faster.",
  eyebrow: "SUBMIT YOUR WEBSITE",
  h1: "Submit your website to search engines, free.",
  lead: "There's no single \"submit to all search engines\" button anymore. Here is what actually works in 2026, for each search engine, and how to help crawlers find you faster.",
  cta: { label: "Create discovery links free", href: "/generator" },
  secondary: { label: "Check your site first", href: "/website-audit" },
  crumb: "Submit Website to Search Engines",
  howTo: {
    name: "How to submit your website to search engines",
    steps: [
      ["Google", "Add your site to Google Search Console, verify it (a DNS record covers every subdomain), and submit your sitemap.xml under Sitemaps."],
      ["Bing, Yahoo and DuckDuckGo", "Add your site to Bing Webmaster Tools and submit your sitemap. You can import your Google Search Console sites in one click. Bing's index also powers Yahoo search and is one of DuckDuckGo's sources."],
      ["IndexNow", "Turn on IndexNow (many hosts and SEO plugins have a switch) so Bing, Yandex, Naver and Seznam hear about new and changed pages instantly."],
      ["Yandex", "If you have visitors from Russia or nearby countries, add your site to Yandex Webmaster and submit your sitemap."],
      ["Help crawlers find you", "Link your new pages from pages that are already indexed, and run the backlink generator so public lookup pages mention your URL."],
    ],
  },
  body: `
## Before you submit: make sure you can be indexed

Submitting a site that blocks crawlers wastes time. Check that:

- Your pages don't carry a **noindex** tag.
- **robots.txt** doesn't disallow important folders.
- Every page has a sensible **canonical** URL.
- You have a working **sitemap.xml** listing your real pages.

The free [website audit](/website-audit) checks all four.

## Why "submit to 100 search engines" services aren't worth it

Old submission services promised to send your site to hundreds of search engines. Today almost all search traffic comes from Google and Bing (plus the engines that use Bing's index), so Search Console, Bing Webmaster Tools and IndexNow cover nearly everyone. Google stopped accepting sitemap "pings" in 2023; use Search Console instead.

## What helps after you submit

Submitting tells search engines your pages exist; it doesn't make them crawl sooner. Crawlers prioritise URLs they keep finding links to. That's where **discovery links** help: our generator submits your URL to public lookup, WHOIS and SEO-checker pages that mention it, giving crawlers more paths to your site. They're mostly nofollow and don't guarantee rankings, but they help new sites get discovered.

## Related guides

- [Website indexing tool](/website-indexing-tool)
- [Free backlinks for a new website](/backlinks-for-new-website)
- [New website SEO checklist](/blog/new-website-seo-checklist)
- [Robots.txt guide](/blog/robots-txt-guide)
`,
  faqs: [
    ["Is submitting my website to Google free?", "Yes. Google Search Console and Bing Webmaster Tools are free. Be careful with paid services that promise to submit your site to hundreds of search engines; they add little today."],
    ["Do I need to submit to Yahoo and DuckDuckGo separately?", "No. Yahoo search uses Bing's index, and Bing is one of DuckDuckGo's main sources, so Bing Webmaster Tools covers them."],
    ["How often should I resubmit my sitemap?", "You don't need to resubmit it after every change. Search engines re-read a submitted sitemap regularly. Resubmit only if its address changes."],
    ["Will submitting my site make it rank?", "No. Submitting helps search engines find your pages; rankings depend on content, relevance and links. Nobody can honestly guarantee a ranking."],
    ["What does the free plan include?", `${FREE_LINKS} discovery links every day and one full website audit with a free account. Paid plans start at ₹99 for 30 days.`],
  ],
  ctaBand: { title: "Submitted? Now give crawlers a path in.", text: `${FREE_LINKS} free discovery links every day with a free account. No card needed.` },
};

export const metadata = intentMetadata(page);
export default function SubmitWebsiteToSearchEngines() {
  return <IntentPageView page={page} />;
}
