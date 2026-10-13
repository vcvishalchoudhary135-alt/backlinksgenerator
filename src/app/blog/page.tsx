import type { Metadata } from "next";
import Link from "next/link";
import { MarketingShell } from "../routes";
import { formatDate, posts } from "../../lib/blog";
import { slugify } from "../../lib/markdown";
import { SITE_NAME, SITE_URL } from "../../lib/site";

const title = "Backlink Generator Blog – SEO Guides & Tool Comparisons";
const description = "Honest guides on free backlinks, discovery links, getting indexed faster, and comparisons of the best backlink generator tools.";

export const metadata: Metadata = {
  title: { absolute: title },
  description,
  alternates: { canonical: "/blog" },
  openGraph: { type: "website", siteName: SITE_NAME, locale: "en_IN", title, description, url: "/blog", images: ["/opengraph-image"] },
  twitter: { card: "summary_large_image", title, description, images: ["/opengraph-image"] },
};

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Blog",
      "@id": `${SITE_URL}/blog#blog`,
      name: `${SITE_NAME} Blog`,
      url: `${SITE_URL}/blog`,
      description,
      publisher: { "@id": `${SITE_URL}/#organization` },
      blogPost: posts.map(post => ({ "@type": "BlogPosting", headline: post.title, url: `${SITE_URL}/blog/${post.slug}`, datePublished: post.published })),
    },
    {
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: SITE_URL },
        { "@type": "ListItem", position: 2, name: "Blog", item: `${SITE_URL}/blog` },
      ],
    },
  ],
};

export default function BlogIndex() {
  const [featured, ...rest] = posts;
  const order = ["Comparison", "Guide", "SEO Basics", "Link Building", "YouTube", "Technical SEO", "Local SEO"];
  const groups = order
    .map(category => [category, rest.filter(post => post.category === category)] as const)
    .filter(([, items]) => items.length > 0);
  return (
    <MarketingShell>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <div className="inner-page">
        <section className="inner-hero">
          <div className="inner-orb one" /><div className="inner-orb two" />
          <div className="container">
            <span className="eyebrow">BLOG</span>
            <h1>Backlink and SEO guides, without the hype.</h1>
            <p>Tool comparisons, step-by-step guides and plain explanations of what free backlinks can and cannot do for your website.</p>
          </div>
        </section>
        <section className="inner-section">
          <div className="container">
            <Link className="blog-featured" href={`/blog/${featured.slug}`}>
              <small>{featured.category.toUpperCase()} · FEATURED</small>
              <h2>{featured.title}</h2>
              <p>{featured.description}</p>
              <span>Read article · {featured.readingMinutes} min</span>
            </Link>
            <nav className="blog-categories" aria-label="Blog categories">
              {groups.map(([category, items]) => <a href={`#${slugify(category)}`} key={category}>{category} <span>{items.length}</span></a>)}
            </nav>
            {groups.map(([category, items]) => (
              <section className="blog-group" id={slugify(category)} key={category}>
                <h2>{category}</h2>
                <div className="blog-grid">
                  {items.map(post => (
                    <Link className="blog-card" href={`/blog/${post.slug}`} key={post.slug}>
                      <small>{post.category.toUpperCase()}</small>
                      <h3>{post.title}</h3>
                      <p>{post.description}</p>
                      <span><time dateTime={post.published}>{formatDate(post.published)}</time> · {post.readingMinutes} min read</span>
                    </Link>
                  ))}
                </div>
              </section>
            ))}
          </div>
        </section>
      </div>
    </MarketingShell>
  );
}
