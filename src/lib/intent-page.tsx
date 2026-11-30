import type { Metadata } from "next";
import Link from "next/link";
import { MarketingShell } from "../app/routes";
import Markdown from "./markdown";
import { SITE_NAME, SITE_URL } from "./site";

// One focused page per search intent (like /youtube-backlink-generator): a hero with the main
// action, a written guide, an FAQ, and WebApplication + HowTo + FAQPage + BreadcrumbList schema.
export type IntentPage = {
  path: string;
  title: string;          // <title>, keyword first
  description: string;    // meta description
  eyebrow: string;
  h1: string;
  lead: string;
  cta: { label: string; href: string };
  secondary?: { label: string; href: string };
  crumb: string;
  howTo: { name: string; steps: [name: string, text: string][] };
  body: string;           // Markdown guide
  faqs: [question: string, answer: string][];
  ctaBand: { title: string; text: string };
};

export function intentMetadata(page: IntentPage): Metadata {
  return {
    title: { absolute: page.title },
    description: page.description,
    alternates: { canonical: page.path },
    openGraph: { type: "website", siteName: SITE_NAME, locale: "en_IN", title: page.title, description: page.description, url: page.path, images: ["/opengraph-image"] },
    twitter: { card: "summary_large_image", title: page.title, description: page.description, images: ["/opengraph-image"] },
  };
}

export function IntentPageView({ page }: { page: IntentPage }) {
  const url = `${SITE_URL}${page.path}`;
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "WebApplication", name: page.crumb, url, description: page.description, applicationCategory: "BusinessApplication", operatingSystem: "Web browser", isAccessibleForFree: true, publisher: { "@id": `${SITE_URL}/#organization` }, offers: { "@type": "Offer", price: "0", priceCurrency: "INR" } },
      { "@type": "HowTo", name: page.howTo.name, step: page.howTo.steps.map(([name, text], i) => ({ "@type": "HowToStep", position: i + 1, name, text })) },
      { "@type": "FAQPage", mainEntity: page.faqs.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) },
      { "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: "Home", item: SITE_URL }, { "@type": "ListItem", position: 2, name: page.crumb, item: url }] },
    ],
  };
  return (
    <MarketingShell>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <div className="inner-page">
        <section className="inner-hero">
          <div className="inner-orb one" /><div className="inner-orb two" />
          <div className="container">
            <span className="eyebrow">{page.eyebrow}</span>
            <h1>{page.h1}</h1>
            <p>{page.lead}</p>
            <div className="inner-hero-actions">
              <Link className="button button-primary button-large" href={page.cta.href}>{page.cta.label}</Link>
              {page.secondary && <Link className="button button-secondary button-large" href={page.secondary.href}>{page.secondary.label}</Link>}
            </div>
          </div>
        </section>
        <section className="inner-section">
          <div className="container blog-body narrow">
            <h2>{page.howTo.name}</h2>
            <ol>{page.howTo.steps.map(([name, text]) => <li key={name}><strong>{name}.</strong> {text}</li>)}</ol>
            <Markdown source={page.body} />
          </div>
        </section>
        <section className="inner-section soft">
          <div className="container faq-layout">
            <div><span className="eyebrow">FAQ</span><h2>Common questions</h2></div>
            <div className="faq-list">
              {page.faqs.map(([q, a], index) => <details className="faq-item" key={q} open={index === 0}><summary>{q}</summary><p>{a}</p></details>)}
            </div>
          </div>
        </section>
        <section className="marketing-cta"><div className="container"><div><span className="eyebrow">START FREE</span><h2>{page.ctaBand.title}</h2><p>{page.ctaBand.text}</p></div><Link className="button button-primary button-large" href={page.cta.href}>{page.cta.label}</Link></div></section>
      </div>
    </MarketingShell>
  );
}
