import type { Metadata } from "next";
import Link from "next/link";
import { Check } from "lucide-react";
import { MarketingShell } from "../routes";
import { SITE_NAME, SITE_URL } from "../../lib/site";

const path = "/free-seo-tools";
const title = "Free SEO Tools – Website Audit, Backlink Generator, Link & Authority Checker";
const description = "Free SEO tools: audit any website with 65+ checks, create discovery backlinks with a free account, check the links on any page, and compare the authority of up to 10 domains.";

export const metadata: Metadata = {
  title: { absolute: title },
  description,
  alternates: { canonical: path },
  openGraph: { type: "website", siteName: SITE_NAME, locale: "en_IN", title, description, url: path, images: ["/opengraph-image"] },
  twitter: { card: "summary_large_image", title, description, images: ["/opengraph-image"] },
};

const tools = [
  {
    name: "Backlink Generator", href: "/generator",
    copy: "Create discovery backlinks on public lookup pages and follow each one in a live log.",
    features: ["3 free backlinks every day", "Tranco rank of every linking site", "CSV and TXT export"],
    guide: ["How to use a backlink generator", "/blog/how-to-use-a-backlink-generator"],
  },
  {
    name: "Website SEO Audit", href: "/website-audit",
    copy: "Get an SEO score and a prioritised fix list for any page in about 10 seconds.",
    features: ["65+ checks across 8 areas", "Core Web Vitals, security and accessibility", "AI search readiness"],
    guide: ["Website SEO audit checklist", "/blog/website-seo-audit-checklist"],
  },
  {
    name: "Authority Checker", href: "/domain-authority-checker",
    copy: "Compare the strength of up to 10 websites at once before you chase a link.",
    features: ["Estimated authority score", "Tranco popularity rank", "Domain age"],
    guide: ["How to check domain authority for free", "/blog/check-domain-authority-free"],
  },
  {
    name: "Backlink & Link Checker", href: "/link-checker",
    copy: "List every link on a page and confirm that a backlink really exists.",
    features: ["Internal vs external links", "Dofollow, nofollow, sponsored, UGC", "Broken link detection"],
    guide: ["How to check internal and external links", "/blog/check-internal-external-links"],
  },
  {
    name: "SEO Chrome Extension", href: "/chrome-extension",
    copy: "Check any page you're on in one click: SEO score, fixes, AI readiness, tech, speed and authority.",
    features: ["Works on Google results and Maps", "120+ technologies detected", "No login needed"],
    guide: ["Free website SEO audit", "/website-audit"],
  },
  {
    name: "YouTube Backlink Generator", href: "/youtube-backlink-generator",
    copy: "Create discovery links for your YouTube videos from public video lookup pages.",
    features: ["Watch and youtu.be links", "Live activity log", "Run history and exports"],
    guide: ["Do YouTube backlinks work?", "/blog/do-youtube-backlinks-work"],
  },
];

const perks = [
  { title: "One free account", copy: "Every tool runs in your free dashboard. No card needed." },
  { title: "Export everything", copy: "Download results as CSV to keep or share." },
  { title: "Honest numbers", copy: "We label estimates and never promise rankings." },
];

const guides = [
  ["How to check your backlinks for free", "/blog/how-to-check-backlinks-free"],
  ["Domain Authority vs Domain Rating vs Tranco rank", "/blog/domain-authority-explained"],
  ["Internal links vs backlinks", "/blog/internal-links-vs-backlinks"],
  ["What makes a high-quality backlink", "/blog/high-quality-backlinks"],
];

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "CollectionPage",
      name: "Free SEO Tools",
      url: `${SITE_URL}${path}`,
      description,
      publisher: { "@id": `${SITE_URL}/#organization` },
      mainEntity: {
        "@type": "ItemList",
        itemListElement: tools.map((tool, index) => ({ "@type": "ListItem", position: index + 1, name: tool.name, url: `${SITE_URL}${tool.href}` })),
      },
    },
    {
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: SITE_URL },
        { "@type": "ListItem", position: 2, name: "Free SEO Tools", item: `${SITE_URL}${path}` },
      ],
    },
  ],
};

export default function FreeSeoTools() {
  return (
    <MarketingShell>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <div className="inner-page">
        <section className="inner-hero">
          <div className="container">
            <h1>Free SEO tools to audit, build and check links</h1>
            <p>Audit any website, create discovery backlinks, check the links on any page and compare website authority. No credit card needed.</p>
            <div className="inner-hero-actions">
              <Link className="button button-primary button-large" href="/generator">Start free backlinks</Link>
              <Link className="button button-secondary button-large" href="#tools">Browse the tools</Link>
            </div>
          </div>
        </section>

        <section className="inner-section" id="tools">
          <div className="container">
            <div className="mk-head">
              <h2>Everything you need to build and check links</h2>
              <p>Each tool does one job well, and each has a step-by-step guide.</p>
            </div>
            <div className="mk-rows mk-tools">
              {tools.map(tool => (
                <article key={tool.href}>
                  <div><h3><Link href={tool.href}>{tool.name}</Link></h3><p>{tool.copy}</p></div>
                  <ul className="mk-ticks">{tool.features.map(feature => <li key={feature}><Check /> {feature}</li>)}</ul>
                  <div className="mk-tool-links">
                    <Link className="button button-primary" href={tool.href}>Open tool</Link>
                    <Link className="hm-link" href={tool.guide[1]}>{tool.guide[0]}</Link>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="inner-section soft">
          <div className="container">
            <ul className="mk-facts">
              {perks.map(({ title: perk, copy }) => <li key={perk}><h3>{perk}</h3><p>{copy}</p></li>)}
            </ul>
            <div className="mk-split mk-guides">
              <div className="mk-head"><h2>Learn to read the results</h2></div>
              <ul className="mk-list">{guides.map(([label, href]) => <li key={href}><Link href={href}>{label}</Link></li>)}</ul>
            </div>
          </div>
        </section>

        <section className="marketing-cta"><div className="container"><div><h2>More guides on the blog</h2><p>Practical SEO guides on backlinks, authority and technical SEO, written without hype.</p></div><Link className="button button-primary button-large" href="/blog">Read the blog</Link></div></section>
      </div>
    </MarketingShell>
  );
}
