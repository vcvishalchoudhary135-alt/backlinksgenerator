import { posts } from "./blog";
import { PRICE_MONTHLY, PRICE_YEARLY, SITE_NAME, SITE_URL, SUPPORT_EMAIL, SUPPORT_PHONE } from "./site";

// llms.txt follows the llmstxt.org proposal: H1 name, blockquote summary, details, then H2 link lists.

const pages: [string, string, string][] = [
  ["Free Backlink Generator", "/", "Create 100 free discovery backlinks with a free account"],
  ["Generator tool", "/generator", "The backlink generator app: paste a URL, choose speed and order, follow each link in a live log, export CSV/TXT"],
  ["YouTube Backlink Generator", "/youtube-backlink-generator", "Pro mode that creates discovery backlinks for YouTube videos"],
  ["Free SEO tools", "/free-seo-tools", "Hub of the free tools: backlink generator, website audit, link checker, domain authority checker"],
  ["Website Audit", "/website-audit", "Free tool: SEO score and fixes from 65+ checks on meta tags, content, links, speed, SSL, security, exposed files, structured data, accessibility, Core Web Vitals and AI search readiness"],
  ["Link Checker", "/link-checker", "Free tool: lists every link on a page as internal or external, dofollow or nofollow, with anchor text and broken-link status"],
  ["DA PA Checker", "/domain-authority-checker", "Free tool: Moz Domain Authority, Page Authority and Spam Score, plus an open-data Authority Score, Tranco rank and domain age, for up to 10 domains"],
  ["Pricing", "/pricing", `Free plan and Pro passes: ₹${PRICE_MONTHLY} for 30 days, ₹${PRICE_YEARLY} for 365 days`],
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
];

const link = (name: string, path: string, note?: string) => `- [${name}](${SITE_URL}${path === "/" ? "" : path})${note ? `: ${note}` : ""}`;

const intro = `# ${SITE_NAME}

> ${SITE_NAME} (backlinkgenerator.in) is a free online backlink generator. It submits a website or YouTube URL to public lookup pages (site statistics, WHOIS, SEO analysis, archives) so those pages mention the URL, helping search engines discover it. Every link is requested one at a time and listed in a live activity log, and results export as CSV or TXT.

Key facts:

- Free account (Google or email, no credit card): one run of 100 backlinks, ever, plus CSV and TXT export. After that, Pro is required.
- Website audit: free preview (score, area scores, top 3 issues) with no signup; one full report with a free account. Pro adds unlimited audits and PDF reports.
- Pro: 2,500+ backlink sources, YouTube mode, unlimited runs, run history and faster speed. ₹${PRICE_MONTHLY} for 30 days or ₹${PRICE_YEARLY} for 365 days, one-time payment, no auto-renewal, 7-day refund on the first payment.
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
