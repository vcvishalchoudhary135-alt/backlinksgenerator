import type { Metadata } from "next";
import Link from "next/link";
import { MarketingShell } from "../routes";
import Markdown from "../../lib/markdown";
import { SITE_NAME, SITE_URL } from "../../lib/site";
import LinkCheckerTool from "./link-checker-tool";

const path = "/link-checker";
const title = "Free Link Checker – Internal, External & Nofollow Links";
const description = "Check every link on a page for free. See internal and external links, dofollow and nofollow, anchor text and broken links, then export a CSV. Free, no signup needed to list links.";

export const metadata: Metadata = {
  title: { absolute: title },
  description,
  alternates: { canonical: path },
  openGraph: { type: "website", siteName: SITE_NAME, locale: "en_IN", title, description, url: path, images: ["/opengraph-image"] },
  twitter: { card: "summary_large_image", title, description, images: ["/opengraph-image"] },
};

const faqs = [
  ["What does the link checker show?", "Every link on the page you enter: its URL and anchor text, whether it is internal (same website) or external (another website), and whether it is dofollow or marked nofollow, sponsored or UGC. Tick the broken-link option to also see the HTTP status of each link."],
  ["What is the difference between internal and external links?", "Internal links point to other pages on the same website, including its subdomains. External links point to a different website. Internal links help visitors and search engines move around your site; external links send them elsewhere."],
  ["What do dofollow and nofollow mean?", "A dofollow link is a normal link. A link with rel=\"nofollow\", \"sponsored\" or \"ugc\" tells search engines not to treat it as an endorsement. If the page itself has a robots nofollow rule, every link on it counts as nofollow, and the checker tells you so."],
  ["Can I use it to verify a backlink?", "Yes. Enter the page that should link to you, choose the External filter and search for your domain. You will see whether the link exists, its anchor text and whether it is dofollow."],
  ["Is it free?", "Yes. Listing a page's links is free with no signup; finding broken links needs a free account. Each check reads one page and up to 1,000 links. To keep the tool fast for everyone, each visitor can run 15 checks every 10 minutes."],
];

const body = `
## How to check the links on a page

1. **Enter the page URL.** Any public web page works: a blog post, your home page, or a page that should link to you.
2. **Choose whether to test for broken links.** This also requests each linked page (up to 150) and reports its HTTP status. It takes a little longer.
3. **Review the report.** Filter by internal, external, dofollow, nofollow or broken links, search by URL or anchor text, and download everything as a CSV.

## What to look for

- **Broken links (404 errors).** They waste visitors' time and crawl budget. Fix or remove them.
- **Too many external dofollow links.** Linking out is normal, but paid or untrusted links should carry rel="sponsored" or rel="nofollow".
- **Weak internal linking.** Important pages should get internal links with descriptive anchor text, not "click here".
- **Missing anchor text.** Image links need alt text, which acts as the anchor text.
- **A page-level nofollow.** A robots meta tag with "nofollow" silently turns every link on the page into a nofollow link.

Want to judge the sites linking to you? Use our free [Authority Checker](/domain-authority-checker). Building new discovery links? Try the [backlink generator](/). For a step-by-step walkthrough, read [how to check internal and external links](/blog/check-internal-external-links), or browse all our [free SEO tools](/free-seo-tools).
`;

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebApplication",
      name: "Link Checker",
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
        { "@type": "ListItem", position: 2, name: "Link Checker", item: `${SITE_URL}${path}` },
      ],
    },
  ],
};

export default function LinkChecker() {
  return (
    <MarketingShell>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <div className="inner-page">
        <section className="inner-hero tool-hero">
          <div className="inner-orb one" /><div className="inner-orb two" />
          <div className="container">
            <span className="eyebrow">FREE SEO TOOL</span>
            <h1>Link Checker: internal, external and nofollow links.</h1>
            <p>Enter any page to list every link on it, see which are dofollow, and find broken links. Free to start, no signup.</p>
          </div>
        </section>
        <section className="tool-section">
          <div className="container"><LinkCheckerTool mode="form" /></div>
        </section>
        <section className="inner-section">
          <div className="container blog-body narrow"><Markdown source={body} /></div>
        </section>
        <section className="inner-section soft">
          <div className="container faq-layout">
            <div><span className="eyebrow">FAQ</span><h2>Link checker questions</h2></div>
            <div className="faq-list">
              {faqs.map(([q, a], index) => <details className="faq-item" key={q} open={index === 0}><summary>{q}</summary><p>{a}</p></details>)}
            </div>
          </div>
        </section>
        <section className="marketing-cta"><div className="container"><div><span className="eyebrow">FREE</span><h2>Need more links pointing at your site?</h2><p>Create 100 discovery backlinks free, and follow each one in a live log.</p></div><Link className="button button-primary button-large" href="/generator">Open the backlink generator</Link></div></section>
      </div>
    </MarketingShell>
  );
}
