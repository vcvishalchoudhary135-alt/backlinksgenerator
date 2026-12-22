import { IntentPageView, intentMetadata } from "../../lib/intent-page";
import type { IntentPage } from "../../lib/intent-page";
import { CHROME_EXTENSION_URL, FREE_LINKS } from "../../lib/site";

const published = !!CHROME_EXTENSION_URL;

const page: IntentPage = {
  path: "/chrome-extension",
  title: "Free SEO Chrome Extension – SEO Checker, Authority, AI & Sitemap Check",
  description: "Free SEO Chrome extension: one-click SEO check of any page, AI search readiness, technology detection, Google results and Google Maps checks, with page speed and authority one click away on our site.",
  h1: "SEO checks for any page, in one click",
  lead: "Click the Backlink Generator icon on any website, Google search page or Google Maps listing. See the SEO score, what to fix, how AI search sees the page, what the site is built with and how strong it is.",
  cta: published ? { label: "Add to Chrome – it's free", href: CHROME_EXTENSION_URL } : { label: "Coming soon · try the free audit", href: "/website-audit" },
  secondary: { label: "Create free backlinks", href: "/generator" },
  crumb: "Chrome extension",
  howTo: {
    name: "How to check a page's SEO with the extension",
    steps: [
      ["Add the extension", "Install Backlink Generator from the Chrome Web Store and pin it to your toolbar."],
      ["Open any page", "Open the website, Google search results page or Google Maps listing you want to check."],
      ["Click the icon", "The popup reads the open page and shows the SEO score, key facts with green, amber and red badges, and a list of fixes."],
      ["Fix and recheck", "Make your changes, then click Recheck. The extension reloads the page and checks it again."],
      ["Go deeper", "Use the AI, Tech, Speed and authority tabs, copy the results to share, or open the full website audit."],
    ],
  },
  body: `
## What the extension checks

- **Overview:** title and description length, indexable or not, canonical, robots tags, H1, word count, HTTP status, language, images, links, schema and Open Graph, each with a clear badge.
- **Fixes:** every issue in plain English with how to fix it, sorted by importance.
- **AI / AEO:** whether ChatGPT, Perplexity, Claude, Google and Bing crawlers are allowed, llms.txt, content visible without JavaScript, answer-ready schema, author and dates.
- **Tech:** 120+ technologies with their logos, from WordPress, Shopify and Next.js to Razorpay, Instamojo, Cloudflare and Google Analytics.
- **Speed:** one click opens Google PageSpeed and Core Web Vitals for the page in our free Website Audit.
- **Authority:** one click opens our free authority checker with the site filled in.
- **Details:** Google snippet preview, heading outline (click a heading to find it on the page), image list, link highlighting, structured data and standard pages like Privacy and Contact.

## On Google search and Google Maps

- **Google results:** every organic result gets a small strip with its position, a one-click link to the authority checker and a link to a full SEO check.
- **Google Maps:** a local SEO checklist for any business listing: category, website, phone, hours, photos, rating, reviews and whether the profile is claimed.

## Private by design

The extension only reads a page when you click its icon. Checks run in your browser, and the extension never sends anything to our server or collects your browsing history. Authority and page speed open on backlinkgenerator.in in a new tab.

## Related tools

- [Free website SEO audit](/website-audit)
- [Authority checker](/domain-authority-checker)
- [Backlink and link checker](/link-checker)
- [All free SEO tools](/free-seo-tools)
`,
  faqs: [
    ["Is the extension free?", "Yes. Every check inside the extension is free and works without an account. Authority and page speed open on our website, where a free account gets 3 checks a day."],
    ["Does it work on any website?", "It works on any normal web page. Chrome doesn't let extensions read its own pages, such as chrome:// pages and the Chrome Web Store."],
    ["Does it collect my data?", "No. Pages are only read when you click the icon, and checks run in your browser. The extension sends nothing to our server."],
    ["Why does it ask for permission to read websites?", "Only for checks that need to fetch other pages, like broken links. Chrome asks you first, and you can say no."],
    ["How is it different from the website audit?", "The extension checks the page you're on instantly, including content added by JavaScript. The website audit runs 65+ server-side checks and gives you a shareable PDF report."],
  ],
  ctaBand: { title: "Check any page's SEO in one click", text: `Free, no login. Then create ${FREE_LINKS} free discovery backlinks every day for your own site.` },
};

export const metadata = intentMetadata(page);
export default function ChromeExtensionPage() {
  return <IntentPageView page={page} />;
}
