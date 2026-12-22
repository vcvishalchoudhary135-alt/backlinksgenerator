import type { Metadata } from "next";
import Link from "next/link";
import { MarketingShell } from "../routes";
import Markdown from "../../lib/markdown";
import { SITE_NAME, SITE_URL } from "../../lib/site";
import AuthorityTool from "./authority-tool";

const path = "/domain-authority-checker";
const title = "Free Domain Authority Checker (DA Checker) – Compare 10 Sites";
const description = "Free DA checker: compare the authority of up to 10 websites at once, with an estimated score, Tranco popularity rank and domain age. 3 free checks a day, no credit card.";

export const metadata: Metadata = {
  title: { absolute: title },
  description,
  alternates: { canonical: path },
  openGraph: { type: "website", siteName: SITE_NAME, locale: "en_IN", title, description, url: path, images: ["/opengraph-image"] },
  twitter: { card: "summary_large_image", title, description, images: ["/opengraph-image"] },
};

const faqs = [
  ["Is this the same as Moz DA or PA?", "No. Domain Authority (DA) and Page Authority (PA) are scores made by Moz. Ours is a separate estimate from public data, so the numbers will differ. Use it to compare websites with each other, not next to a Moz score."],
  ["What is a good score?", "It depends on the niche, so compare a website with its competitors. Scores up to 20 are normal for small and new websites. A score of 28 or more means the website is among the one million most popular, and large, well-known sites score 60 or higher."],
  ["How is the score calculated?", "If the website is in the Tranco list of popular sites, its rank sets the score. Smaller sites aren't in that list, so they get 1 to 20 based on the age of the domain. If link data from Open PageRank is available, we use that instead. Every estimate is marked “Est.”."],
  ["What is Tranco rank?", "Tranco is a research ranking of popular websites, combining several popularity lists over 30 days. A lower number means a more popular website. Most small and new websites are unranked, which is normal."],
  ["Why does domain age matter?", "Domain age is the time since the domain was first registered, read from public RDAP records. Older domains have had more time to earn links. Age alone doesn't make a site trustworthy, but a very new domain with a high score deserves a closer look."],
  ["Does it show Moz DA, PA and spam score?", "Not at the moment. Domain Authority, Page Authority and Spam Score are Moz's own metrics, and we only show them when live Moz data is available. Otherwise you get our estimated authority score, marked “Est.”, which works well for comparing sites with each other."],
  ["Is it free?", "Yes. A free account (Google or email, no credit card) gets 3 checks a day, each with up to 10 domains. Paid plans can check without a daily limit."],
];

const body = `
## How to use the Authority Checker

1. **Enter up to 10 domains or URLs**, one per line. Paths are ignored, and subdomains are checked as their main domain.
2. **Click Check authority.** Each domain takes about a second.
3. **Compare the results** and download them as a CSV.

## A free DA checker for comparing sites

People often search for a "DA checker" or "DA PA checker" when they want to know how strong a website is before asking it for a link, or to see how they compare with competitors. This tool answers that question with an estimated authority score you can use side by side for up to 10 domains. It isn't Moz's Domain Authority, and the numbers will differ, so compare sites within this tool rather than against a Moz score.

## What the numbers mean

| Metric | Source | Range | What it tells you |
|---|---|---|---|
| Authority Score | Tranco rank, or domain age for small sites | 0–100, higher is stronger | Our estimate of how established the website is |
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
      name: "Authority Checker",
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
        { "@type": "ListItem", position: 2, name: "Authority Checker", item: `${SITE_URL}${path}` },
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
          <div className="container">
            <h1>Free Domain Authority Checker</h1>
            <p>A free DA checker: compare up to 10 websites with an estimated authority score, popularity rank and domain age. 3 free checks a day, no credit card.</p>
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
            <div><h2>Authority checker questions</h2></div>
            <div className="faq-list">
              {faqs.map(([q, a], index) => <details className="faq-item" key={q} open={index === 0}><summary>{q}</summary><p>{a}</p></details>)}
            </div>
          </div>
        </section>
        <section className="marketing-cta"><div className="container"><div><h2>Grow your own authority</h2><p>Get 3 free discovery backlinks every day, and see the Tranco rank of every linking site.</p></div><Link className="button button-primary button-large" href="/generator">Open the backlink generator</Link></div></section>
      </div>
    </MarketingShell>
  );
}
