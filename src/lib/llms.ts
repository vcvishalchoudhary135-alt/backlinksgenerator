import { posts } from "./blog";
import { LIBRARY_LABEL, PLANS, SITE_NAME, SITE_URL, SUPPORT_EMAIL, SUPPORT_PHONE } from "./site";

// llms.txt follows the llmstxt.org proposal: H1 name, blockquote summary, details, then H2 link lists.

const pages: [string, string, string][] = [
  ["Free Backlink Generator", "/", "Create 3 free discovery backlinks every day with a free account"],
  ["Website indexing tool", "/website-indexing-tool", "Find what blocks indexing, submit your sitemap and create discovery links"],
  ["Submit website to search engines", "/submit-website-to-search-engines", "Free step-by-step submission to Google, Bing, Yahoo, DuckDuckGo and Yandex"],
  ["Backlinks for a new website", "/backlinks-for-new-website", "First backlinks and discovery for a new site, without risky shortcuts"],
  ["Generator tool", "/generator", "The backlink generator app: paste a URL, choose speed and order, follow each link in a live log, export CSV/TXT"],
  ["YouTube Backlink Generator", "/youtube-backlink-generator", "Creates discovery backlinks for YouTube videos: 3 free links a day, more on paid plans"],
  ["Free SEO tools", "/free-seo-tools", "Hub of the free tools: backlink generator, website audit, link checker, domain authority checker"],
  ["Website Audit", "/website-audit", "Free tool: SEO score and fixes from 65+ checks on meta tags, content, links, speed, SSL, security, exposed files, structured data, accessibility, Core Web Vitals and AI search readiness"],
  ["Link Checker", "/link-checker", "Free tool: lists every link on a page as internal or external, dofollow or nofollow, with anchor text and broken-link status"],
  ["Authority Checker", "/domain-authority-checker", "Free tool: an estimated authority score (not Moz DA), Tranco rank and domain age, for up to 10 domains"],
  ["Pricing", "/pricing", `Free plan, ${PLANS.lite.name} (₹${PLANS.lite.monthly}/${PLANS.lite.days} days), ${PLANS.mid.name} (₹${PLANS.mid.monthly}/${PLANS.mid.days} days) and ${PLANS.pro.name} (₹${PLANS.pro.monthly}/${PLANS.pro.days} days)`],
  ["How it works", "/platform", "URL validation, live activity log, run controls and reports"],
  ["Use cases", "/solutions", "New website launches, content updates, YouTube videos and agency reporting"],
  ["FAQ", "/faq", "Answers about plans, safety, SEO expectations, privacy and refunds"],
];

const policies: [string, string][] = [
  ["About", "/company"],
  ["Contact", "/contact"],
  ["Privacy Policy", "/privacy"],
  ["Terms of Service", "/terms"],
  ["Refund Policy", "/refund-policy"],
  ["Shipping Policy", "/shipping-policy"],
  ["Disclaimer", "/disclaimer"],
  ["Cookie Policy", "/cookie-policy"],
];

const link = (name: string, path: string, note?: string) => `- [${name}](${SITE_URL}${path === "/" ? "" : path})${note ? `: ${note}` : ""}`;

const intro = `# ${SITE_NAME}

> ${SITE_NAME} (backlinkgenerator.in) is a one-click online backlink generator. Instead of placing links by hand like a backlink service, it submits a website or YouTube URL to up to ${LIBRARY_LABEL} public lookup and search pages (site statistics, WHOIS, SEO analysis, archives and on-site search) so those pages mention the URL, helping search engines discover it. Every link is requested one at a time and listed in a live activity log, and results export as CSV or TXT.

Key facts:

- Free account (Google or email, no credit card): 3 backlinks every day, plus CSV and TXT export. A paid plan unlocks unlimited runs with far more links.
- Website audit: one full report free with a free account; tools open in the user dashboard. Paid plans add unlimited audits and PDF reports.
- ${PLANS.lite.name}: up to ${PLANS.lite.linksLabel} links per run. ₹${PLANS.lite.monthly} for ${PLANS.lite.days} days.
- ${PLANS.mid.name}: up to ${PLANS.mid.linksLabel} links per run. ₹${PLANS.mid.monthly} for ${PLANS.mid.days} days.
- ${PLANS.pro.name}: every link in the ${LIBRARY_LABEL} library on every run. ₹${PLANS.pro.monthly} for ${PLANS.pro.days} days.
- Both paid plans: every YouTube video page, unlimited runs, saved sites with weekly runs, growth charts, run history and faster speed. One-time payment, no auto-renewal, 7-day refund on the first payment.
- Each result shows the Tranco popularity rank of the linking domain.
- Most generated links are nofollow discovery mentions. ${SITE_NAME} does not guarantee search rankings and says so openly.
- Contact: ${SUPPORT_EMAIL}, ${SUPPORT_PHONE} (India).`;

export function llmsTxt() {
  return `${intro}

## Product

${pages.map(([name, path, note]) => link(name, path, note)).join("\n")}

## Blog

${posts.map(post => link(post.title, `/blog/${post.slug}`, post.description)).join("\n")}

## Optional

${link("Full blog text for LLMs", "/llms-full.txt", "every blog post in Markdown")}
${policies.map(([name, path]) => link(name, path)).join("\n")}
`;
}

export function llmsFullTxt() {
  return `${intro}

${posts.map(post => `---

# ${post.title}

Source: ${SITE_URL}/blog/${post.slug}
Updated: ${post.updated}

> ${post.description}

${post.body.trim()}`).join("\n\n")}
`;
}
