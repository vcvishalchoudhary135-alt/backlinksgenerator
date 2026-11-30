import { IntentPageView, intentMetadata } from "../../lib/intent-page";
import type { IntentPage } from "../../lib/intent-page";
import { FREE_LINKS } from "../../lib/site";

const page: IntentPage = {
  path: "/backlinks-for-new-website",
  title: "Free Backlinks for a New Website – Get Found in Your First Weeks",
  description: `How to get your first backlinks for a new website for free: discovery links, business listings, social profiles and Search Console. ${FREE_LINKS} free discovery links every day.`,
  eyebrow: "NEW WEBSITE BACKLINKS",
  h1: "Free backlinks for a new website.",
  lead: "A brand-new site has no links, so search engines barely know it exists. These first steps give it a path to Google, without risky shortcuts.",
  cta: { label: "Start free discovery links", href: "/generator" },
  secondary: { label: "Free SEO audit", href: "/website-audit" },
  crumb: "Backlinks for a New Website",
  howTo: {
    name: "How to get your first backlinks for a new website",
    steps: [
      ["Set up Search Console", "Add your site to Google Search Console and Bing Webmaster Tools and submit your sitemap, so search engines know your pages exist."],
      ["Create discovery links", "Run the backlink generator on your homepage and key pages. Public lookup and SEO pages will mention your URL and give crawlers paths to it."],
      ["Claim your business listings", "Create a Google Business Profile and list your business on trusted directories for your country and industry."],
      ["Fill in your social profiles", "Add your website link to your LinkedIn, Facebook, Instagram, YouTube and X profiles. These are real pages that link to you."],
      ["Earn links with useful content", "Publish one genuinely useful guide or tool, then tell people who would care: suppliers, partners, communities and local press."],
    ],
  },
  body: `
## Two kinds of backlinks, and why you need both

- **Discovery links** come from public pages that list or describe websites: WHOIS pages, site statistics, SEO checkers and archives. They are mostly nofollow and pass little ranking value, but they **help search engines find a new site quickly**. Our generator creates these for you.
- **Earned links** come from real websites that choose to link to you because your content, product or business is worth mentioning. These are what move rankings over time.

A new site should do both: discovery links to get crawled, earned links to grow.

## What to avoid

- **Buying bulk links** or joining link networks. Google's spam policies treat these as link schemes, and they can get a site demoted.
- **Spammy directories** with no editorial standards.
- **Promises of guaranteed rankings.** No tool or service can honestly make them.

## A simple first-month plan

1. Week 1: Search Console, Bing Webmaster Tools, sitemap, and a free [website audit](/website-audit).
2. Week 1: Discovery links for your homepage and main pages.
3. Week 2: Google Business Profile, social profiles and the best directories for your field (see our list of [free business listing sites in India](/blog/best-free-business-listing-sites-india)).
4. Weeks 3–4: Publish one standout guide and reach out to 10 people who would genuinely find it useful.

## Related guides

- [Website indexing tool](/website-indexing-tool)
- [Submit your website to search engines](/submit-website-to-search-engines)
- [What is a backlink?](/blog/what-is-a-backlink)
- [High-quality backlinks](/blog/high-quality-backlinks)
`,
  faqs: [
    ["How many backlinks does a new website need?", "There's no magic number. Early on, the goal is to get crawled and indexed, which a handful of discovery links, a sitemap and Search Console usually achieve. Rankings then depend on content and a growing number of real, relevant links."],
    ["Are free backlinks safe?", "Discovery links from public lookup pages, real business listings and your own social profiles are safe. Buying bulk links or joining link networks is risky and against Google's spam policies."],
    ["Do discovery links help rankings?", "Mostly indirectly. They help search engines find and crawl a new site sooner. They are mostly nofollow and won't replace links earned from real websites."],
    ["How long until a new website shows up in Google?", "Often within a few days to a few weeks once it's in Search Console with a sitemap and has a few links pointing to it. Competitive rankings take much longer."],
    ["What's free?", `A free account gets ${FREE_LINKS} discovery links every day and one full website audit. Paid plans start at ₹99 for 30 days.`],
  ],
  ctaBand: { title: "Give your new website its first paths to Google.", text: `${FREE_LINKS} free discovery links every day with a free account. No card needed.` },
};

export const metadata = intentMetadata(page);
export default function BacklinksForNewWebsite() {
  return <IntentPageView page={page} />;
}
