import type { Metadata } from "next";
import Link from "next/link";
import { MarketingShell } from "../routes";
import Markdown from "../../lib/markdown";
import { SITE_NAME, SITE_URL } from "../../lib/site";
import AuthorityTool from "./authority-tool";

const path = "/domain-authority-checker";
const title = "Free DA PA Checker – Domain Authority, Page Authority & Spam Score";
const description = "Check Moz Domain Authority (DA), Page Authority (PA) and Spam Score for up to 10 websites at once, free. Plus Authority Score, Tranco rank and domain age.";

export const metadata: Metadata = {
  title: { absolute: title },
  description,
  alternates: { canonical: path },
  openGraph: { type: "website", siteName: SITE_NAME, locale: "en_IN", title, description, url: path, images: ["/opengraph-image"] },
  twitter: { card: "summary_large_image", title, description, images: ["/opengraph-image"] },
};

const faqs = [
  ["Where do the DA, PA and Spam Score come from?", "Domain Authority (DA), Page Authority (PA) and Spam Score are Moz metrics, loaded through the Moz API. DA rates the whole domain from 1 to 100, PA rates the home page, and Spam Score is the percentage of sites with similar features that were penalised by Google."],
  ["What is a good DA or PA?", "There is no universal good score, because DA is relative. Compare a site with others in the same niche: 1–20 is typical of new or small sites, 20–40 of established small businesses, 40–60 of strong niche sites, and 60+ of major brands and publishers."],
  ["What does Spam Score mean?", "Spam Score is the percentage of websites with similar features that Google has penalised or banned. 1–30% is low, 31–60% medium and 61–100% high. A high score is a reason to look closer, not proof that a site is spam."],
  ["What is the Authority Score?", "Our own 0–100 score built from open data, shown next to DA as a second opinion. It is the domain's Open PageRank (0–10, from the Common Crawl link graph) multiplied by 10. When that isn't available we estimate it from Tranco popularity and mark it “estimated”."],
  ["What is Tranco rank?", "Tranco is a research ranking of popular websites, combining several popularity lists over 30 days. A lower number means a more popular website. Most small and new websites are unranked, which is normal."],
  ["Why does domain age matter?", "Domain age is the time since the domain was first registered, read from public RDAP records. Older domains have had more time to earn links. Age alone doesn't make a site trustworthy, but a very new domain with a high score deserves a closer look."],
  ["Is it free?", "Yes. Enter your domains and sign in with a free account (Google or email, no credit card) to check up to 10 at a time. Results are saved in your dashboard. Each visitor can run 15 checks every 10 minutes."],
];

const body = `
## How to use the DA PA Checker

1. **Enter up to 10 domains or URLs**, one per line. Paths are ignored, and subdomains are checked as their main domain.
2. **Click Check DA PA.** Each domain takes about a second.
3. **Compare the results** and download them as a CSV.

## What the numbers mean

| Metric | Source | Range | What it tells you |
|---|---|---|---|
| Domain Authority (DA) | Moz | 1–100, higher is stronger | Predicted ranking strength of the whole domain |
| Page Authority (PA) | Moz | 1–100, higher is stronger | Predicted ranking strength of the home page |
| Spam Score | Moz | 1–100%, lower is better | Share of similar sites that Google penalised |
| Authority Score | Open PageRank, or Tranco when unavailable | 0–100, higher is stronger | Overall link strength of the domain |
| Open PageRank | Common Crawl link graph | 0–10 | PageRank calculated on the open web graph |
| Referring domains | Open PageRank | Count | Authority-weighted number of websites linking in |
| Tranco rank | tranco-list.eu | 1 upwards, lower is better | Popularity compared with other websites |
| Domain age | RDAP registry records | Years | Time since the domain was first registered |

## Using authority scores sensibly

- **Compare, don't worship.** No authority score is a Google metric. Use them to compare sites, not as a verdict.
- **Relevance beats raw authority.** A link from a smaller site in your niche can be worth more than one from an unrelated big site.
- **Check the linking page too.** Use our free [Link Checker](/link-checker) to confirm a page really links to you, and whether that link is dofollow.

Read more in our guides on [how to check domain authority for free](/blog/check-domain-authority-free) and [Domain Authority vs Domain Rating vs Tranco rank](/blog/domain-authority-explained), or browse all our [free SEO tools](/free-seo-tools).
`;

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebApplication",
      name: "DA PA Checker",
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
        { "@type": "ListItem", position: 2, name: "DA PA Checker", item: `${SITE_URL}${path}` },
      ],
    },
  ],
};

export default function DomainAuthorityChecker() {
  return (
    <MarketingShell>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <div className="inner-page">
        <section className="inner-hero tool-hero">
          <div className="inner-orb one" /><div className="inner-orb two" />
          <div className="container">
            <span className="eyebrow">FREE SEO TOOL</span>
            <h1>DA PA Checker for up to 10 sites.</h1>
            <p>Check Moz Domain Authority, Page Authority and Spam Score, plus Authority Score, Tranco rank and domain age. Free: check up to 10 domains at once with a free account.</p>
          </div>
        </section>
        <section className="tool-section">
          <div className="container"><AuthorityTool mode="form" /></div>
        </section>
        <section className="inner-section">
          <div className="container blog-body narrow"><Markdown source={body} /></div>
        </section>
        <section className="inner-section soft">
          <div className="container faq-layout">
            <div><span className="eyebrow">FAQ</span><h2>Authority checker questions</h2></div>
            <div className="faq-list">
              {faqs.map(([q, a], index) => <details className="faq-item" key={q} open={index === 0}><summary>{q}</summary><p>{a}</p></details>)}
            </div>
          </div>
        </section>
        <section className="marketing-cta"><div className="container"><div><span className="eyebrow">FREE</span><h2>Grow your own authority.</h2><p>Create 100 discovery backlinks free, and see the Tranco rank of every linking site.</p></div><Link className="button button-primary button-large" href="/generator">Open the backlink generator</Link></div></section>
      </div>
    </MarketingShell>
  );
}
