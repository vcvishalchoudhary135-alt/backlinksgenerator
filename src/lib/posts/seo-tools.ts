import type { BlogPost } from "./types";

// Guides for the free tools at /link-checker and /domain-authority-checker.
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
];
