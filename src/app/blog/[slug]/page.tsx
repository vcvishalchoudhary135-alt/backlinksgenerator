import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { MarketingShell } from "../../routes";
import Markdown, { headings } from "../../../lib/markdown";
import { BLOG_AUTHOR, formatDate, getPost, posts } from "../../../lib/blog";
import { SITE_NAME, SITE_URL } from "../../../lib/site";

type Props = { params: Promise<{ slug: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return posts.map(post => ({ slug: post.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const post = getPost((await params).slug);
  if (!post) notFound();
  const url = `/blog/${post.slug}`;
  return {
    title: { absolute: post.title },
    description: post.description,
    alternates: { canonical: url },
    authors: [{ name: BLOG_AUTHOR }],
    openGraph: { type: "article", siteName: SITE_NAME, locale: "en_IN", title: post.title, description: post.description, url, publishedTime: post.published, modifiedTime: post.updated, images: ["/opengraph-image"] },
    twitter: { card: "summary_large_image", title: post.title, description: post.description, images: ["/opengraph-image"] },
  };
}

export default async function BlogPost({ params }: Props) {
  const post = getPost((await params).slug);
  if (!post) notFound();
  const url = `${SITE_URL}/blog/${post.slug}`;
  const toc = headings(post.body);
  const others = posts.filter(item => item.slug !== post.slug);
  const related = [...others.filter(item => item.category === post.category), ...others.filter(item => item.category !== post.category)].slice(0, 3);
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BlogPosting",
        headline: post.title,
        description: post.description,
        url,
        mainEntityOfPage: url,
        datePublished: post.published,
        dateModified: post.updated,
        image: `${SITE_URL}/opengraph-image`,
        inLanguage: "en-IN",
        author: { "@type": "Organization", name: BLOG_AUTHOR, url: SITE_URL },
        publisher: { "@id": `${SITE_URL}/#organization`, "@type": "Organization", name: SITE_NAME, logo: { "@type": "ImageObject", url: `${SITE_URL}/apple-icon` } },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: SITE_URL },
          { "@type": "ListItem", position: 2, name: "Blog", item: `${SITE_URL}/blog` },
          { "@type": "ListItem", position: 3, name: post.title, item: url },
        ],
      },
    ],
  };

  return (
    <MarketingShell>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <article className="blog-article">
        <header className="container blog-header">
          <nav className="blog-breadcrumb" aria-label="Breadcrumb"><Link href="/">Home</Link> / <Link href="/blog">Blog</Link> / <span>{post.category}</span></nav>
          <h1>{post.title}</h1>
          <p>{post.description}</p>
          <div className="blog-meta">By {BLOG_AUTHOR} · Updated <time dateTime={post.updated}>{formatDate(post.updated)}</time> · {post.readingMinutes} min read</div>
        </header>
        <div className="container blog-layout">
          <aside className="blog-toc">
            <strong>On this page</strong>
            {toc.map(item => <a href={`#${item.id}`} key={item.id}>{item.text}</a>)}
            <Link className="button button-primary full" href="/generator">Try 100 free links</Link>
          </aside>
          <div className="blog-body"><Markdown source={post.body} /></div>
        </div>
      </article>
      <section className="inner-section soft">
        <div className="container">
          <div className="inner-section-heading"><span className="eyebrow">KEEP READING</span><h2>Related guides</h2></div>
          <div className="blog-grid">
            {related.map(item => (
              <Link className="blog-card" href={`/blog/${item.slug}`} key={item.slug}>
                <small>{item.category.toUpperCase()}</small>
                <h3>{item.title}</h3>
                <p>{item.description}</p>
                <span>{item.readingMinutes} min read</span>
              </Link>
            ))}
          </div>
        </div>
      </section>
      <section className="marketing-cta"><div className="container"><div><span className="eyebrow">START FREE</span><h2>Create 100 free backlinks now.</h2><p>No signup. Watch every link load, then export your report.</p></div><Link className="button button-primary button-large" href="/generator">Open the generator</Link></div></section>
    </MarketingShell>
  );
}
