import type { BlogPost } from "./types";

// Guides for the free tools at /link-checker, /domain-authority-checker and /website-audit.
export const posts: BlogPost[] = [
  {
    slug: "check-internal-external-links",
    title: "How to Check Internal and External Links on Any Page (Free)",
    description: "Learn how to list every internal and external link on a web page, spot nofollow and broken links, and fix the problems that waste link value. Free tool included.",
    category: "Technical SEO",
    published: "2026-10-25",
    updated: "2026-10-25",
    readingMinutes: 7,
    body: `
Every page on your website is a small map. Its links tell visitors where to go next and tell search engines which pages matter. When those links are broken, unlabelled or pointing to the wrong places, both visitors and crawlers get lost.

This guide shows how to check every link on a page in under a minute, what each result means, and which problems are worth fixing first.

## Internal vs external links in one minute

- **Internal links** point to another page on the same website, such as your home page linking to your pricing page. Subdomains of the same site, like blog.example.com, count as internal too.
- **External links** point to a different website. When another site links to you, that external link is your **backlink**.

Internal links spread visitors and crawl attention around your own site. External links send them elsewhere. Our guide to [internal links vs backlinks](/blog/internal-links-vs-backlinks) covers the difference in more depth.

## How to check the links on a page

1. Open the free [Link Checker](/link-checker).
2. Paste the full page URL, for example https://example.com/blog/my-post.
3. Tick **Also find broken links** if you want each link tested. This takes a little longer.
4. Click **Check links**.

You get totals for internal, external, dofollow and nofollow links, then a table of every link with its anchor text. Use the filters to show one type at a time, search for a domain, or download everything as a CSV.

## What the results mean

| Result | What it means | Is it a problem? |
|---|---|---|
| Internal | Link to another page on the same site | No, internal links are good |
| External | Link to another website | No, linking out is normal |
| Dofollow | A normal link that can pass ranking signals | No |
| Nofollow | rel="nofollow" asks search engines not to count it | Only if it should be a normal link |
| Sponsored | rel="sponsored" marks a paid or affiliate link | No, this is the correct label for paid links |
| UGC | rel="ugc" marks user-generated content, such as comments | No |
| Broken (404, 410, 5xx) | The linked page is gone or failing | Yes, fix or remove it |
| Couldn't verify | The site blocked the check or timed out | Usually not, open it in a browser to confirm |

## Five problems to fix first

### 1. Broken links

A link to a deleted page wastes the visitor's click and the crawler's time. Update it to the new address, link to a close alternative, or remove it. Broken links on other people's sites can also be an opportunity: see our guide to [broken link building](/blog/broken-link-building).

### 2. A page-level nofollow

A robots meta tag with "nofollow" turns every link on the page into a nofollow link, often by accident after a template change. The Link Checker warns you when it finds one.

### 3. Paid links without a label

Google asks for paid, sponsored and affiliate links to carry rel="sponsored" or rel="nofollow". Filter by **External** and **Dofollow** to review the outbound links you vouch for.

### 4. Weak internal anchor text

"Click here" and "read more" tell search engines nothing. Describe the page you are linking to instead. Our [anchor text guide](/blog/anchor-text-best-practices) explains how to do it without over-optimising.

### 5. Important pages with few internal links

Check your key pages and count how many internal links point to them from the rest of your site. Pages buried deep or linked from nowhere (orphan pages) are crawled and indexed late. If a page isn't showing in Google, our guide to [fixing pages that aren't indexed](/blog/page-not-indexed-fix) covers the other common causes.

## Use it to verify a backlink

The same tool confirms a backlink someone promised you:

1. Enter the URL of the page that should link to you.
2. Choose the **External** filter and search for your domain.
3. Check that the link exists, that its anchor text makes sense and whether it is dofollow.

If the link is there, check how strong the linking site is with our free [DA PA Checker](/domain-authority-checker). To find links you don't know about yet, follow our guide on [how to check your backlinks for free](/blog/how-to-check-backlinks-free).

## How often should you check?

- **After a redesign or migration**, check your main templates: home page, a category page and an article.
- **Monthly**, check your most visited pages for broken links.
- **Whenever a partner or directory adds your link**, confirm it once it goes live, and again a few weeks later.

## Key takeaways

- Internal links help visitors and crawlers move around your site; external links send them elsewhere.
- Fix broken links and accidental page-level nofollow rules first.
- Label paid links as sponsored, and use descriptive anchor text for internal links.
- The free [Link Checker](/link-checker) lists every link on a page, with follow type, anchor text and status.
- For a full health check of the page beyond its links, run the free [Website SEO Audit](/website-audit) or follow our [SEO audit checklist](/blog/website-seo-audit-checklist).
`,
  },
  {
    slug: "check-domain-authority-free",
    title: "How to Check Domain Authority (DA) and Page Authority (PA) for Free",
    description: "Check Moz DA, PA and Spam Score for up to 10 websites at once for free. Learn what Domain Authority really measures and how to judge a link opportunity.",
    category: "SEO Basics",
    published: "2026-10-25",
    updated: "2026-10-25",
    readingMinutes: 7,
    body: `
Before you chase a backlink, list your site in a directory or agree to a guest post, you want to know one thing: is this website any good? Authority scores give you a quick answer. This guide explains how to check them for free, why the numbers differ between tools, and how to use them without being misled.

## What "domain authority" actually means

"Domain Authority" (DA) is a score from 1 to 100 created by Moz. It predicts how well a domain might rank, mainly from the number and strength of websites linking to it. Other companies have their own versions: Ahrefs has Domain Rating (DR) and Semrush has Authority Score.

Two things are worth knowing:

- **None of them is a Google metric.** Google does not use DA, DR or any third-party score.
- **Each tool uses its own link database**, so the same website can score 40 in one tool and 25 in another. Compare sites within one tool, never across tools.

For the full background, read [Domain Authority vs Domain Rating vs Tranco rank explained](/blog/domain-authority-explained).

## How to check authority for free

1. Open the free [DA PA Checker](/domain-authority-checker).
2. Enter up to 10 domains or URLs, one per line. Paths are ignored, so you can paste full links.
3. Click **Check DA PA**. Each domain takes about a second.
4. Compare the results, and download them as a CSV if you want to keep a record.

For each domain you see:

| Metric | What it tells you |
|---|---|
| Domain Authority (DA) | Moz's 1–100 score for the whole domain |
| Page Authority (PA) | Moz's 1–100 score for the home page |
| Spam Score | Share of similar sites that Google penalised; 1–30% is low |
| Authority Score (0–100) | Our second opinion from open data (Open PageRank). Marked "estimated" when it is based on popularity instead |
| Open PageRank (0–10) | PageRank calculated on the open Common Crawl link graph |
| Referring domains | Roughly how many websites link to the domain |
| Tranco rank | How popular the site is compared with others. Lower is more popular |
| Domain age | Time since the domain was first registered |

## DA, PA and our Authority Score

DA, PA and Spam Score come from Moz, so they match what you would see in Moz's own tools. Next to them we show our **Authority Score**, a second opinion built from open data: **Open PageRank**, a 0–10 score from the Common Crawl web graph, multiplied by 10. When the two disagree a lot, look more closely at the site's links.

When open link data isn't available, we estimate the Authority Score from the domain's **Tranco rank**, a research ranking of popular websites, and label it "estimated". New and small sites often have little data at all, which is normal.

## How to judge a link opportunity

An authority score is a first filter, not a verdict. Use this checklist before you spend time on a link:

1. **Is the score reasonable for the site's size?** A brand-new domain with a very high score deserves a closer look.
2. **Is the site relevant to yours?** A link from a smaller site in your niche usually beats a big unrelated one.
3. **Does it have real traffic?** A Tranco rank, social following or active comments are good signs.
4. **Does the page link out sensibly?** Run the page through the [Link Checker](/link-checker). Hundreds of unrelated outbound links is a warning sign.
5. **Would you want the link without SEO?** If a real visitor might click it, it is probably worth having.

Our guide to [high-quality backlinks](/blog/high-quality-backlinks) covers these signals in more detail, and [toxic backlinks and the disavow tool](/blog/toxic-backlinks-disavow) explains which links to avoid.

## How to grow your own authority

Authority follows links from other websites, so there are no shortcuts:

- Publish pages worth citing: original data, useful tools, clear guides.
- Earn mentions through [digital PR](/blog/digital-pr-for-small-business) and genuine partnerships.
- List your business where customers look, such as [local business directories](/blog/local-citations-india).
- Help search engines discover new pages quickly with discovery links from our [free backlink generator](/generator).

Read our [free backlink strategies](/blog/free-backlink-strategies) for a full plan.

## Key takeaways

- DA, DR and similar scores are third-party estimates, not Google metrics.
- Compare websites within one tool only.
- The free [DA PA Checker](/domain-authority-checker) shows Moz DA, PA and Spam Score, plus our Authority Score, Tranco rank and domain age, for up to 10 sites at once.
- Use authority as a first filter, then judge relevance, traffic and the linking page itself.
`,
  },
  {
    slug: "website-seo-audit-checklist",
    title: "How to Do a Free Website SEO Audit: 65+ Point Checklist (2026)",
    description: "Audit your website for free in 10 minutes: indexing, content, links, speed, security, accessibility and AI search. A step-by-step SEO audit checklist with fixes.",
    category: "Technical SEO",
    published: "2026-10-29",
    updated: "2026-10-29",
    readingMinutes: 9,
    body: `
An SEO audit sounds like a job for an agency, but most of the problems that hold a website back are simple and visible: a missing title, a page blocked from Google, a slow server, an expired certificate. You can find them yourself in about ten minutes.

This checklist walks through a complete website SEO audit in the order that matters most, explains what each check means, and tells you how to fix what you find. You can run every check by hand, or let our free [Website SEO Audit](/website-audit) tool run all of them at once.

## What an SEO audit actually checks

A useful audit answers four questions:

1. **Can search engines find and index the page?** If not, nothing else matters.
2. **Do they understand what it's about?** Titles, headings, content and structured data.
3. **Is it fast, secure and usable?** Speed, HTTPS, mobile and accessibility.
4. **Will people and AI tools trust and cite it?** Trust pages, brand markup and clear answers.

Work through them in that order. A beautiful page that Google can't index earns nothing.

## The quick way: run a free audit

1. Open the [Website SEO Audit](/website-audit).
2. Enter your home page, or any important page. "example.com" works too.
3. Keep **Core Web Vitals** ticked to include Google's speed test.
4. Read **Fix these first**: the failed and high-impact checks, already sorted by importance.

Your first audit is free with no signup. A free account then gives you 3 audits a day, and Pro adds unlimited audits and a branded PDF report you can send to a client or developer. The rest of this guide explains each part of the report.

## 1. Indexing: can Google see the page?

- **HTTP status.** The page must return 200. A 404 or 500 means it won't be indexed.
- **noindex.** A robots meta tag or X-Robots-Tag header with "noindex" tells Google to drop the page. It is often left on by accident after a site launch.
- **robots.txt.** A Disallow rule can block the page, or block the CSS and JavaScript Google needs to render it. Check both.
- **Canonical URL.** Each page should have one canonical tag pointing to its preferred address. If it points somewhere else, Google indexes that page instead, and if the target is broken Google may ignore it.
- **XML sitemap.** List your important pages in sitemap.xml, link it in robots.txt and submit it in Google Search Console. Accurate lastmod dates help Google recrawl what changed.
- **Redirects.** Every extra redirect hop slows the page and leaks link value. Link straight to the final URL.

## 2. Meta tags and content

- **Title tag.** One per page, 30 to 60 characters, with the main topic near the start.
- **Meta description.** 70 to 160 characters written to earn the click. Google often rewrites it, but a good one still helps.
- **One H1, then H2s and H3s in order.** A clear outline helps readers, Google and AI answers.
- **Enough useful content.** Pages under about 300 words rarely rank unless the intent is very simple. Write to answer the visitor's question fully.
- **Readability.** Short sentences and plain words. A Flesch score above 50 suits most audiences.
- **Image alt text.** Describe meaningful images; use alt="" for decorative ones.
- **No placeholder text.** "Lorem ipsum" on a live page is more common than you'd think.

## 3. Links and URLs

- **Internal links.** Every important page should link to related pages with descriptive anchor text, not "click here". Our guide on [checking internal and external links](/blog/check-internal-external-links) covers this in detail.
- **Broken links.** Fix or remove links that return 404. The free [Link Checker](/link-checker) tests every link on a page.
- **Don't nofollow your own pages.** It stops link value flowing through your site.
- **One version of the site.** http:// and https://, and www and non-www, should all 301-redirect to one address.
- **A real 404 page.** Pages that don't exist must return a 404 status, not 200. A "soft 404" wastes crawl budget.
- **Clean URLs.** Short, lowercase, with hyphens between words.

## 4. Speed and Core Web Vitals

Google measures real page experience with three Core Web Vitals:

| Metric | Measures | Good |
|---|---|---|
| Largest Contentful Paint (LCP) | Loading | 2.5 s or less |
| Interaction to Next Paint (INP) | Responsiveness | 200 ms or less |
| Cumulative Layout Shift (CLS) | Visual stability | 0.1 or less |

The fixes that help most sites:

- **Server response.** Aim for under 600 ms. Use caching, a CDN or faster hosting.
- **Compression.** Turn on gzip or Brotli; it often cuts HTML size by about 70%.
- **Images.** Compress large files, use WebP or AVIF, set width and height, and lazy-load images below the fold. Never lazy-load the main hero image: it delays LCP.
- **Scripts.** Add defer or async, and remove third-party tags you no longer use.

## 5. Security

- **HTTPS everywhere,** with http:// redirecting to https://.
- **A valid SSL certificate** for both www and non-www, renewed automatically before it expires.
- **No mixed content.** Every image, script and stylesheet must load over https://.
- **Security headers.** HSTS, X-Content-Type-Options, Content-Security-Policy, Referrer-Policy and clickjacking protection.
- **No exposed files.** Check that /.git/ and /.env are not downloadable. If they are, block them and rotate every password and API key immediately. This one check can save a business.

## 6. Social previews and structured data

- **Open Graph tags** (og:title, og:description, og:image) control how your link looks on WhatsApp, LinkedIn and Facebook. Make sure the image actually loads; 1200×630 px works best.
- **Structured data.** JSON-LD for Organization, Article, Product or FAQ makes a page eligible for rich results. Each type has required fields, such as an Article's headline, image, datePublished and author. Missing fields mean no rich result.

## 7. Accessibility

Accessible pages are easier for everyone to use, and the same structure helps search engines:

- Allow pinch-zoom (no user-scalable=no in the viewport).
- Give every form field a label and every icon button an aria-label.
- Use unique element IDs and give iframes a title.
- Declare the page language with lang on the html tag.

## 8. AI search readiness

ChatGPT search, Perplexity, Claude and Google's AI Overviews increasingly answer questions directly. To be cited:

- **Don't block AI search crawlers** such as OAI-SearchBot, PerplexityBot and Claude-SearchBot in robots.txt. Blocking training bots like GPTBot is a separate choice and doesn't affect Google.
- **Put your content in the HTML.** Most AI crawlers don't run JavaScript, so content that only loads in the browser is invisible to them.
- **Use Organization markup** with your name, logo and social profiles, so AI systems recognise your brand.
- **Write answer-friendly sections:** question-style headings, short direct answers, lists and tables.
- **llms.txt** is an optional summary file for AI tools. It's a proposal, not a confirmed ranking signal.

## What to fix first

Don't try to fix everything at once. Work in this order:

1. Anything that stops indexing: errors, noindex, robots.txt blocks, broken canonicals.
2. Security emergencies: exposed /.git or .env files, expired certificates.
3. Missing titles, descriptions and H1s on your most important pages.
4. Speed problems on mobile, starting with the server and the largest images.
5. Everything else, from structured data to accessibility.

Audit again after each round of fixes to confirm the score improves. Then build authority: compare linking sites with the [DA PA Checker](/domain-authority-checker), and create discovery links with the [backlink generator](/generator).

## Key takeaways

- Check indexing first: status code, noindex, robots.txt, canonical and sitemap.
- Fix security emergencies immediately, especially exposed .git and .env files.
- Titles, one clear H1 and useful content still do most of the on-page work.
- Core Web Vitals, accessibility and AI search readiness now belong in every audit.
- The free [Website SEO Audit](/website-audit) runs 65+ of these checks at once and tells you how to fix each one.
`,
  },
];
