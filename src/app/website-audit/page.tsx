import type { Metadata } from "next";
import Link from "next/link";
import { MarketingShell } from "../routes";
import Markdown from "../../lib/markdown";
import { PRICE_MONTHLY, SITE_NAME, SITE_URL } from "../../lib/site";
import AuditTool from "./audit-tool";

const path = "/website-audit";
const title = "Free Website SEO Audit Tool – 65+ Checks & Fixes";
const description = "Audit any website free: SEO score, meta tags, headings, broken links, SSL, redirects, sitemap, Core Web Vitals, security headers and AI search readiness. Free preview with no signup; full report with a free account.";

export const metadata: Metadata = {
  title: { absolute: title },
  description,
  alternates: { canonical: path },
  openGraph: { type: "website", siteName: SITE_NAME, locale: "en_IN", title, description, url: path, images: ["/opengraph-image"] },
  twitter: { card: "summary_large_image", title, description, images: ["/opengraph-image"] },
};

const faqs: [string, string][] = [
  ["What does the website audit check?", "More than 65 things across eight areas: meta tags and indexing, content, links and URLs, speed and server, security, social and structured data, accessibility, and AI search readiness. It reads the page you enter plus site-wide files such as robots.txt, the XML sitemap and llms.txt, and tests redirects, both SSL certificates, the 404 page, a sample of links and images, the share image, required schema fields, and whether secrets like /.git or .env are publicly exposed."],
  ["How is the SEO score calculated?", "Every check passes, warns or fails, and carries a high, medium or low impact. High-impact checks such as indexability, HTTPS and the title tag count three times as much as low-impact ones. A warning earns half marks. 80 or more is strong, 50 to 79 needs work, and under 50 means there are critical issues. Info-only checks don't affect the score."],
  ["What are Core Web Vitals?", "Google's measures of real page experience: Largest Contentful Paint (loading), Interaction to Next Paint (responsiveness) and Cumulative Layout Shift (visual stability). We fetch them from Google PageSpeed Insights. When Chrome has enough real visits to your page, you see real-visitor data; otherwise you see lab results from a simulated mobile phone."],
  ["What is AI search readiness?", "Whether AI answer engines like ChatGPT search, Perplexity and Claude can read and cite your page. We check that their crawlers aren't blocked in robots.txt, that your content is in the HTML rather than loaded by JavaScript, that you have brand entity markup and answer-friendly formatting, and whether you publish an optional llms.txt file."],
  ["Does it crawl my whole website?", "It audits one page in depth plus the site-wide settings around it. Run it on your home page first, then on your most important pages, such as top products, services or blog posts, because each page can have different issues."],
  ["Is it free?", `Yes. Guests get a free preview with no signup: the SEO score, area scores and top 3 issues. A free account unlocks one full report with every check and fix. A paid plan (from ₹${PRICE_MONTHLY} for 30 days, one-time payment) adds unlimited audits, a branded PDF report with desktop and mobile screenshots, CSV export, far more backlink sources and YouTube mode.`],
  ["What's in the PDF report?", "A branded cover page with your score and desktop and mobile screenshots of the site, an executive summary with charts, a prioritised fix list, Core Web Vitals, search and social previews, keyword and heading charts, and every check with its fix. It's ready to send to a client or developer."],
];

const body = `
## How to audit your website

1. **Enter your home page or any important page.** "example.com" works too. You get a free preview at once; sign in free for the full report.
2. **Keep Core Web Vitals ticked** to add Google's speed test. It takes about 20 seconds longer, so the main report appears first.
3. **Start with "Fix these first".** These are the failed and high-impact checks that matter most for rankings.
4. **Work through each section.** Every check explains what it found and exactly how to fix it.
5. **Download the PDF report (Pro)** to share with your developer or client, then audit again after the fixes.

## What makes this audit different

Most free audit tools show nothing until you sign up. Here you see your score and top 3 issues with no signup, a free account unlocks one full report, and every check comes with a plain-English fix. It also covers checks that many free tools skip:

- **AI search readiness.** Are ChatGPT, Perplexity and Claude allowed to read your page? Is your content visible without JavaScript?
- **Real Core Web Vitals** from Google, not just an estimate.
- **SSL expiry, HTTP→HTTPS and www redirects, and soft 404s**: the server settings that quietly cost rankings.
- **Security headers and mixed content.**
- **Google and social share previews**, so you see exactly what searchers and WhatsApp users see.

## The most common problems we find

- **Missing or duplicate meta descriptions.** Google rewrites them, but a good one still earns more clicks.
- **No H1, or several.** One clear H1 tells search engines what the page is about.
- **Images without alt text.** It helps accessibility and image search.
- **No structured data.** JSON-LD makes the page eligible for rich results and helps AI systems understand your brand.
- **The http:// or non-www version still loads.** That creates duplicate pages. Redirect them with a 301.

For a full walkthrough of every check and what to fix first, read our [website SEO audit checklist](/blog/website-seo-audit-checklist).

After fixing on-page issues, build authority: check every link on a page with the [Link Checker](/link-checker), compare sites with the [DA PA Checker](/domain-authority-checker), and create discovery links with the [backlink generator](/). See all our [free SEO tools](/free-seo-tools).
`;

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebApplication",
      name: "Website SEO Audit",
      url: `${SITE_URL}${path}`,
      description,
      applicationCategory: "BusinessApplication",
      operatingSystem: "Web browser",
      publisher: { "@id": `${SITE_URL}/#organization` },
      offers: { "@type": "Offer", price: "0", priceCurrency: "INR" },
    },
    {
      "@type": "FAQPage",
      mainEntity: faqs.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })),
    },
    {
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: SITE_URL },
        { "@type": "ListItem", position: 2, name: "Website Audit", item: `${SITE_URL}${path}` },
      ],
    },
  ],
};

export default function WebsiteAudit() {
  return (
    <MarketingShell>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <div className="inner-page audit-page">
        <AuditTool />
        <section className="inner-section">
          <div className="container blog-body narrow"><Markdown source={body} /></div>
        </section>
        <section className="inner-section soft">
          <div className="container faq-layout">
            <div><span className="eyebrow">FAQ</span><h2>Website audit questions</h2></div>
            <div className="faq-list">
              {faqs.map(([q, a], index) => <details className="faq-item" key={q} open={index === 0}><summary>{q}</summary><p>{a}</p></details>)}
            </div>
          </div>
        </section>
        <section className="marketing-cta"><div className="container"><div><span className="eyebrow">FREE</span><h2>Fixed the issues? Now build authority.</h2><p>Create 100 discovery backlinks free, and follow each one in a live log.</p></div><Link className="button button-primary button-large" href="/generator">Open the backlink generator</Link></div></section>
      </div>
    </MarketingShell>
  );
}
