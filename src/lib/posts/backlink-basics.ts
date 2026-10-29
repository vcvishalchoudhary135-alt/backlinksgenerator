import type { BlogPost } from "./types";

export const posts: BlogPost[] = [
  {
    slug: "what-is-a-backlink",
    title: "What Is a Backlink? A Beginner's Guide to Backlinks in SEO",
    description: "What is a backlink and why does it matter for SEO? A plain-English beginner's guide to how backlinks work, how Google uses them and how to start getting them.",
    category: "SEO Basics",
    published: "2026-10-13",
    updated: "2026-10-13",
    readingMinutes: 5,
    body: `
A backlink is a link on another website that points to a page on your website. If a food blog in Pune links to your recipe page, that link is a backlink for you. People also call them inbound links, incoming links or external links pointing in.

Backlinks are one of the oldest ideas in search. Google was built around the observation that links between pages work a bit like citations in research papers: a page that many other pages link to is probably worth looking at. That idea became PageRank, and links still play a role in how Google discovers and ranks pages today.

## How a backlink works

A link has two parts that matter for SEO:

- **The URL it points to.** This tells search engines which page the link is about.
- **The anchor text.** This is the clickable text, such as "best filter coffee in Chennai". It gives a hint about what the linked page covers.

A link can also carry a rel attribute such as nofollow, sponsored or ugc. These attributes tell Google that the site does not want to vouch for the link, that it is paid, or that it was added by users. Google treats them as hints. We cover the difference in detail in [dofollow vs nofollow backlinks](/blog/dofollow-vs-nofollow-backlinks).

## Why backlinks matter for SEO

Backlinks do three separate jobs, and it helps to keep them apart.

### 1. Discovery

Search engine crawlers move around the web by following links. If no other page links to your site, crawlers have fewer ways to find it. A new domain with zero backlinks can still be found through a sitemap submitted in Google Search Console, but links give crawlers more paths in. This is why even simple mentions on public pages can help a brand-new site get noticed.

### 2. Ranking signals

Google has said for years that links from other sites are one of many signals it uses to understand how important and relevant a page is. A link from a respected, related website is a much stronger signal than a link from an unrelated page that nobody visits. Google does not publish exact weights, and links are only one factor alongside content quality, relevance and page experience.

### 3. Referral traffic

A good backlink sends real visitors. A link from a popular Indian news site, a niche forum thread or a well-read newsletter can bring customers directly, whatever it does for rankings.

## What makes one backlink better than another

Not all backlinks are equal. In general, a backlink is more valuable when:

- The linking site is relevant to your topic.
- The linking site is trusted and gets real traffic.
- The link sits inside the main content, not hidden in a footer.
- The link was given freely by an editor, not bought or swapped.
- The anchor text describes your page naturally.

We go deeper on this in [what makes a high-quality backlink](/blog/high-quality-backlinks).

## Backlinks vs. internal links

A backlink comes from a different website. An internal link connects two pages on your own site. Both matter, but they do different things: backlinks bring signals and visitors from outside, internal links spread that value around your site and help crawlers find every page. See [internal links vs backlinks](/blog/internal-links-vs-backlinks) for how to use both.

## How beginners can get their first backlinks

You do not need a big budget. Start with the links that are easy and legitimate:

1. **Business profiles and listings.** Create a Google Business Profile if you serve local customers, and list your business on reputable directories in your country and industry.
2. **Social and community profiles.** Your company pages on LinkedIn, YouTube or GitHub usually allow a website link.
3. **Partners and suppliers.** Ask businesses you already work with to list you as a client, stockist or partner.
4. **Useful content.** Guides, data, tools and templates are the things other sites link to without being asked.
5. **Discovery mentions.** Public lookup pages such as site statistics, WHOIS and SEO analysis pages can mention your domain and give crawlers a path to it.

For the last step, [Backlink Generator](/generator) submits your URL to public lookup pages and shows each one loading in front of you. The free plan creates up to 100 backlinks per run: the first run needs no signup, then a free account gets three runs a day. These are mostly nofollow discovery links: they can help a new site get found, but they do not guarantee rankings. Read [what discovery backlinks are](/blog/what-are-discovery-backlinks) before you use them.

## What to avoid

Google's spam policies treat links made mainly to manipulate rankings as link spam. That includes buying links that pass ranking credit, large-scale link exchanges, and low-quality directory or comment links stuffed with keywords. Shortcuts like these can be ignored by Google's systems at best, and at worst lead to a manual action against your site.

## FAQ

### Is a backlink the same as an external link?
From your site's point of view, a backlink is an inbound link: someone else links to you. An external link usually means a link on your site that points out to another domain. The same link is an external link for the site that publishes it and a backlink for the site it points to.

### Do I need backlinks to rank on Google?
Not always. Pages can rank for specific, low-competition searches with few or no backlinks if the content matches what searchers need. For competitive topics, backlinks from relevant sites usually make a real difference.

### How can I see who links to my website?
Use the Links report in Google Search Console, which is free for verified site owners. Our guide on [checking your backlinks for free](/blog/how-to-check-backlinks-free) walks through it and other free tools.

## Related reading

- [Types of backlinks explained](/blog/types-of-backlinks)
`,
  },
  {
    slug: "types-of-backlinks",
    title: "12 Types of Backlinks Explained (and Which Ones Matter)",
    description: "Editorial, guest post, directory, citation, forum, profile, discovery and more: 12 types of backlinks explained, with how much each one is worth for SEO.",
    category: "SEO Basics",
    published: "2026-10-13",
    updated: "2026-10-13",
    readingMinutes: 5,
    body: `
"Get more backlinks" is vague advice because backlinks come in very different kinds. Some are earned editorial votes, some are simple listings, and some exist mainly to help crawlers find you. Knowing the type of link in front of you tells you how much effort it deserves and what it can realistically do.

Here are 12 common types of backlinks, roughly from most to least valuable for rankings.

## 1. Editorial backlinks

An editor or writer links to your page because it helps their readers. Nobody paid or asked. A journalist citing your survey, or a blogger recommending your tool, is an editorial link. These are the links Google's systems are designed to reward, and they are the hardest to get.

## 2. Digital PR and news mentions

When a news site covers your launch, data or expert comment, you often get a link. These come from high-traffic, trusted publications and can also bring real visitors. They take a story worth telling and some outreach.

## 3. Resource page links

Many sites keep pages like "useful tools for small businesses" or "GST resources". Getting your genuinely helpful page added to a relevant resource list is a solid, natural link.

## 4. Guest post links

You write an article for another site and include a link back to your own. Done on relevant sites with real readers, this is legitimate. Done at scale with keyword-rich anchors purely for links, Google's spam policies call it link spam. Quality and relevance decide which side you are on.

## 5. Broken link replacements

You find a dead link on someone's page, point out the problem, and suggest your similar page as a replacement. It is helpful to the site owner and earns an editorial-style link.

## 6. Partner, supplier and client links

Manufacturers list their stockists, agencies list their clients, and event organisers list their sponsors. These links are relevant and easy to ask for. If a link is part of a paid sponsorship, it should carry a sponsored or nofollow attribute.

## 7. Business directory and citation links

Listings on business directories and local platforms include your name, address, phone number and often a website link. For local businesses in India and elsewhere, consistent citations support local SEO. Choose real, moderated directories over link farms that accept anything.

## 8. Social profile links

The website field on your LinkedIn, YouTube, X, Instagram or GitHub profile is a backlink. These links are usually nofollow and carry little ranking weight, but they help people and crawlers connect your brand across the web.

## 9. Forum and Q&A links

A link in a helpful answer on a forum or Q&A site can send targeted traffic. Most of these platforms mark user links as nofollow or ugc. Posting links just to get links is spam and usually gets removed.

## 10. Blog comment links

Links in blog comments are almost always nofollow or ugc. They have little SEO value, and mass commenting is one of the classic spam patterns. Comment when you have something to add, not for the link.

## 11. Web 2.0 and user-generated pages

Free blogs and pages hosted on platforms that let anyone publish. A well-maintained one can support your brand, but thin pages created only to link back offer little and can look manipulative.

## 12. Discovery backlinks from lookup pages

Many websites generate a public page for any domain: traffic stats, WHOIS records, SEO analysis, archives. When one of these pages mentions your URL, it gives crawlers one more path to your site. These links are mostly nofollow, low in ranking value, and quick to create. Their main use is helping new or changed pages get discovered. Read [what discovery backlinks are](/blog/what-are-discovery-backlinks) for the full explanation.

## Which types matter most?

| Type | Typical ranking value | Effort | Main benefit |
|---|---|---|---|
| Editorial and digital PR | High | High | Authority and traffic |
| Resource page and broken link | Medium to high | Medium | Relevant authority |
| Guest posts on relevant sites | Medium | Medium to high | Authority and audience |
| Partner and supplier links | Medium | Low | Relevance and trust |
| Directories and citations | Low to medium | Low to medium | Local SEO and trust |
| Social, forum and comment links | Low | Low | Brand presence and referrals |
| Discovery backlinks | Low | Very low | Crawling and discovery |

The value column is a general guide, not a rule. A forum link in exactly the right thread can outperform a guest post nobody reads.

## Dofollow, nofollow, sponsored and ugc

Any of the types above can be followed or carry a rel attribute. Google treats nofollow, sponsored and ugc as hints rather than strict instructions. The details are in [dofollow vs nofollow backlinks](/blog/dofollow-vs-nofollow-backlinks), so we will not repeat them here.

## A sensible mix for a new website

1. Set up the easy foundations: social profiles, a Google Business Profile if relevant, and a few trusted directories.
2. Create discovery mentions so crawlers find the domain quickly. [Backlink Generator](/generator) does this free, up to 100 links per run, and shows each page as it loads.
3. Ask partners, suppliers and clients for links.
4. Publish one or two genuinely link-worthy pages and promote them through outreach and PR.

Steps 1 to 3 take days. Step 4 is where long-term rankings come from.

## FAQ

### Which type of backlink is best?
Editorial links from relevant, trusted websites. They are freely given, sit inside real content and send both ranking signals and visitors.

### Are directory backlinks still useful?
Reputable, moderated directories and local citation sites are still useful, especially for local businesses. Mass submission to low-quality directories is not, and Google's spam policies list low-quality directory links as a link spam pattern.

### Do nofollow backlinks have any value?
Yes. They can send traffic, build brand visibility and help crawlers find your pages. Google may also choose to use them as hints. They just should not be your only kind of link.
`,
  },
  {
    slug: "how-to-check-backlinks-free",
    title: "How to Check Your Website's Backlinks for Free",
    description: "Step-by-step guide to checking your website's backlinks for free with Google Search Console, Bing Webmaster Tools, Ahrefs Webmaster Tools and other checkers.",
    category: "Guide",
    published: "2026-10-13",
    updated: "2026-10-13",
    readingMinutes: 5,
    body: `
You cannot improve a backlink profile you have not looked at. The good news is that you do not need a paid SEO subscription to see who links to your website. Several free tools show your backlinks, and the best one comes straight from Google.

This guide walks through the main free options, what each shows, and how to combine them.

## Why no single tool shows every backlink

Every tool builds its list from its own crawl of the web. Google Search Console shows links Google has found, but only a sample. Bing shows links Bing has found. Third-party tools like Ahrefs, Semrush and Moz run their own crawlers and indexes. That is why the numbers never match. Use more than one source and focus on trends, not exact totals.

## 1. Google Search Console Links report

This is the first place to look because the data comes from Google itself.

1. Verify your site in [Google Search Console](https://search.google.com/search-console) if you have not already.
2. Open the property and click **Links** in the left menu.
3. Under **External links**, review **Top linked pages**, **Top linking sites** and **Top linking text**.
4. Click **More** on any section for the full table, then use **Export external links** to download the latest links or a sample.

**Strengths:** free, direct from Google, includes linking sites and anchor text.
**Limits:** it shows a sample rather than every link, it does not show whether links are nofollow, and new links can take time to appear.

## 2. Bing Webmaster Tools Backlinks

Bing Webmaster Tools has a **Backlinks** section that lists referring domains, linking pages and anchor text for your verified site. You can sign in with a Microsoft or Google account and import your sites from Search Console in a few clicks.

A useful extra: Bing's backlink tool also lets you look at backlinks for other sites, so you can compare your profile with a few competitors.

**Strengths:** free, a second search engine's view, competitor comparison.
**Limits:** Bing's index differs from Google's, so treat it as a complementary view.

## 3. Ahrefs Webmaster Tools

Ahrefs Webmaster Tools gives verified site owners free access to Site Explorer data for their own sites, including backlinks, referring domains, anchors and Ahrefs' Domain Rating. You verify ownership through Google Search Console, a DNS record or an HTML file.

Ahrefs also has a separate free Backlink Checker that works for any domain without verification, but it shows only a limited preview of the top links.

**Strengths:** detailed third-party data with dofollow and nofollow labels, new and lost link history.
**Limits:** only your verified sites get the full view, and Domain Rating is an Ahrefs metric, not a Google one.

## 4. Other free backlink checkers

- **Moz Link Explorer** shows a limited number of backlink queries with a free Moz account, along with Moz's Domain Authority.
- **Our free [Link Checker](/link-checker)** confirms a single backlink: enter the page that should link to you and see whether the link exists, its anchor text and whether it is dofollow. Then score the linking site with the [DA PA Checker](/domain-authority-checker).
- **Semrush** includes a backlink overview with a small number of free daily requests on a free account.

Limits on free plans change often, so check each tool's current terms. Our [roundup of free backlink checkers](/blog/best-free-backlink-checkers) compares them in more detail.

## How to read your backlink report

Once you have an export, sort by referring domain and look for answers to these questions:

1. **Which pages attract links?** These are your strongest content assets. Link from them to important pages that have few backlinks.
2. **Who links to you?** Relevant, real websites are good news. A sudden wave of links from unrelated foreign-language or spammy domains is worth a closer look.
3. **What anchor text is used?** Mostly brand names and URLs is normal. A large share of exact-match commercial keywords can look unnatural. See [anchor text best practices](/blog/anchor-text-best-practices).
4. **Are links pointing to broken pages?** If a linked URL now returns a 404, redirect it to the most relevant live page to keep that value.

## Tracking links you created yourself

If you use a tool to create discovery links, keep your own record so you can check them later. [Backlink Generator](/generator) lets you export every result as a CSV or TXT file, including the linking domain's Tranco popularity rank. Pro users also get run history. Do not expect every one of those links to appear in Search Console: lookup pages are crawled on the search engine's own schedule, and Search Console shows only a sample.

## A simple monthly routine

1. Export external links from Search Console.
2. Check Bing Webmaster Tools or Ahrefs Webmaster Tools for new and lost referring domains.
3. Note any new quality links and thank or follow up with the people who gave them.
4. Fix links pointing to broken pages.
5. Only investigate further if you see a sudden, unexplained spike of spammy links.

That last point matters. Most sites collect some random low-quality links over time, and Google's systems generally ignore them. Our guide on [toxic backlinks and disavowing](/blog/toxic-backlinks-disavow) explains when action is actually needed.

## FAQ

### What is the most accurate free backlink checker?
None is complete. Google Search Console is the most relevant because it reflects what Google has found, while Ahrefs Webmaster Tools and Bing Webmaster Tools add detail and a second opinion. Use them together.

### Why does Search Console show fewer backlinks than Ahrefs?
Search Console shows a sample of links Google knows about, while Ahrefs reports from its own crawler. The two indexes overlap but are not the same.

### How long does it take for new backlinks to show up?
It varies. A link appears only after the linking page is crawled and processed, which can take days for busy sites and much longer for rarely crawled pages.
`,
  },
  {
    slug: "high-quality-backlinks",
    title: "What Makes a High-Quality Backlink? 8 Signals to Check",
    description: "How to judge a high-quality backlink before you chase it: 8 practical signals covering relevance, trust, traffic, placement, anchor text and link attributes.",
    category: "SEO Basics",
    published: "2026-10-13",
    updated: "2026-10-13",
    readingMinutes: 5,
    body: `
One strong link from the right website can do more than hundreds of weak ones. But "high quality" is easy to say and hard to define. Google does not publish a quality score for links, and third-party metrics only estimate it.

The practical approach is to check a handful of signals that together show whether a link is likely to help. Here are eight we use.

## 1. Topical relevance

Ask: would a reader of this page reasonably want to visit mine? A link from a cooking blog to a kitchenware store makes sense. A link from a crypto casino to a dental clinic in Jaipur does not. Relevance is the first filter because it is what makes a link natural, and search engines are good at spotting links that make no sense.

Relevance works at two levels: the whole site and the specific page. A general news site is fine if the article itself is about your topic.

## 2. A real website with real readers

Check that the site publishes useful content for actual people. Warning signs include:

- Hundreds of unrelated "write for us" articles on every topic.
- Thin posts that exist only to carry outbound links.
- No clear owner, contact page or editorial purpose.
- Pages full of ads and very little content.

If the site would exist without selling links, that is a good sign.

## 3. Organic traffic

A site that ranks for searches and gets visitors is one that search engines trust to some degree. Tools like Ahrefs and Semrush estimate organic traffic. The numbers are estimates, but a site with zero estimated traffic and a high authority score deserves suspicion: it may have inflated metrics with manipulative links.

## 4. Editorial placement

Where the link sits matters. A link inside the main body of an article, surrounded by related text, is a stronger signal than one in a footer, sidebar or a long list of sponsors. Editorial context also helps readers actually click it.

## 5. Natural anchor text

The best anchor text describes your page in a way that reads naturally: your brand name, the page title, or a descriptive phrase. A link with an exact commercial keyword like "best cheap gold loan Delhi" can look manipulative, especially if many of your links use the same phrase. See [anchor text best practices](/blog/anchor-text-best-practices) for a healthy mix.

## 6. Authority and popularity

Third-party metrics help you compare sites quickly:

- **Moz Domain Authority (DA)** and **Ahrefs Domain Rating (DR)** estimate the strength of a site's backlink profile.
- **Tranco rank** shows how popular a domain is, based on several traffic and popularity lists combined.

None of these are Google metrics, and Google does not use them. They are useful shortcuts, not verdicts. Our explainer on [Domain Authority vs Domain Rating vs Tranco rank](/blog/domain-authority-explained) covers how each is calculated. To compare up to 10 sites at once, use our free [DA PA Checker](/domain-authority-checker).

## 7. Link attributes

Check whether the link is followed or carries nofollow, sponsored or ugc. A followed editorial link generally carries the most ranking signal. Nofollow links are still worth having for traffic, brand visibility and discovery, and Google treats these attributes as hints. The full comparison is in [dofollow vs nofollow backlinks](/blog/dofollow-vs-nofollow-backlinks). Our free [Link Checker](/link-checker) shows the follow type of every link on a page.

## 8. How the link was earned

The final and most important test: was this link given because your content deserved it? Google's spam policies treat links bought to pass ranking credit, excessive link swaps, and large-scale keyword-stuffed guest posts as link spam. A link that only exists because of a transaction is a risk, whatever its metrics say.

## Quick checklist

| Signal | Good sign | Warning sign |
|---|---|---|
| Relevance | Same or related topic | Totally unrelated niche |
| Real site | Clear purpose and owner | Sells posts on every topic |
| Traffic | Ranks for real searches | Near zero estimated traffic |
| Placement | In the body text | Footer, sidebar, link list |
| Anchor text | Brand or descriptive phrase | Repeated exact-match keyword |
| Authority | Solid DA, DR or Tranco rank | High score but no traffic |
| Attribute | Followed editorial link | Paid link without sponsored tag |
| Origin | Earned through content or outreach | Bought or swapped |

## Where low-effort links fit in

Not every link has to pass all eight tests to be useful. Discovery backlinks from public lookup pages, for example, are mostly nofollow and not editorial. Their job is narrower: giving crawlers more paths to a new or updated page. [Backlink Generator](/generator) shows the Tranco popularity rank of each linking domain, so you can see which mentions come from well-known sites. Use those links for discovery, and spend your real effort on links that meet the signals above. They will not guarantee rankings on their own.

## FAQ

### Is a high DA or DR enough to call a backlink high quality?
No. These are third-party estimates of link strength, and they can be inflated. Always check relevance, real traffic and how the link was earned.

### Are .edu and .gov backlinks automatically high quality?
Not automatically. They can be valuable when the page is relevant and editorial, but a link on an abandoned student page or open forum is no better than any other low-quality link.

### How many high-quality backlinks do I need?
It depends on your competition. Our guide on [how many backlinks you need to rank](/blog/how-many-backlinks-to-rank) shows how to estimate it for your keywords.
`,
  },
  {
    slug: "toxic-backlinks-disavow",
    title: "Toxic Backlinks: How to Find Them and When to Disavow",
    description: "What toxic backlinks really are, how to find them, and when Google's disavow tool actually makes sense. Most sites never need it: here is how to tell.",
    category: "Guide",
    published: "2026-10-13",
    updated: "2026-10-13",
    readingMinutes: 5,
    body: `
Open almost any backlink tool and you will find links you did not ask for: scraper sites, strange foreign directories, pages that copy content wholesale. Some tools label these "toxic" and suggest you disavow them. Before you do, it helps to know what Google actually says.

## What Google says about disavowing

Google's own documentation for the disavow links tool is clear that most sites will not need it. Google's systems are designed to identify and ignore spammy links, so random low-quality links pointing at your site usually do nothing at all.

Google recommends using the disavow tool only when both of these are true:

1. You have a considerable number of spammy, artificial or low-quality links pointing to your site, and
2. Those links have caused a manual action, or likely will, because of links you or someone working for you built.

It also warns that the tool can harm your site's performance if used incorrectly, because disavowing good links removes signals that were helping you.

## What "toxic backlink" actually means

"Toxic" is not a Google term. It is a label used by third-party SEO tools, and each tool calculates it differently. A toxic score is a prompt to look, not a verdict.

In practice, the links worth worrying about are the ones that look like a deliberate attempt to manipulate rankings, especially ones you or a previous agency paid for. Google's spam policies describe link spam patterns such as:

- Buying or selling links that pass ranking credit.
- Excessive link exchanges ("link to me and I will link to you").
- Large-scale guest posting or article campaigns with keyword-rich anchor text.
- Keyword-rich links hidden in widgets, templates or footers distributed across many sites.
- Low-quality directory or bookmark links created only for SEO.

Random spam from scraper sites that nobody built on purpose is a different thing. Google generally ignores it.

## How to find potentially harmful backlinks

### Step 1: Check for a manual action

In Google Search Console, open **Security and Manual Actions**, then **Manual actions**. If it says "No issues detected", Google has not taken manual action against your site. If you see "Unnatural links to your site", you have a real problem to fix.

### Step 2: Export your links

Export external links from the Search Console Links report, and if you can, add data from Bing Webmaster Tools or Ahrefs Webmaster Tools. Our guide on [checking backlinks for free](/blog/how-to-check-backlinks-free) shows how.

### Step 3: Look for patterns, not single links

Sort by referring domain and look for:

- Large numbers of links from sites unrelated to your topic or language.
- Many links using the same exact-match commercial anchor text.
- Networks of similar-looking sites linking to you.
- Links you know were bought or traded, including from past SEO work.

A handful of odd links is normal for any site. A pattern of built, manipulative links is what matters.

## When to disavow, and when not to

| Situation | What to do |
|---|---|
| Manual action for unnatural links | Remove what you can, disavow the rest, then request reconsideration |
| You or an agency bought links at scale | Try removal first, then consider disavowing those domains |
| Random spam and scraper links | Usually nothing; Google generally ignores them |
| A third-party tool shows a high toxic score | Investigate, but do not disavow on the score alone |
| A sudden traffic drop with no manual action | Check content, technical issues and algorithm updates first |

## How to disavow, if you really need to

1. **Try to remove the links first.** Contact the site owners and ask for removal. Keep notes of who you contacted.
2. **Create a plain text file** encoded in UTF-8 or 7-bit ASCII, with one URL or domain per line.
3. **Use the domain prefix for whole sites**, for example a line reading domain:spammy-example.com. Lines starting with # are comments.
4. **Upload the file** through Google's disavow links tool for the correct Search Console property. A new upload replaces the previous file, so always include the full list.
5. **If you had a manual action**, submit a reconsideration request explaining what you cleaned up.

Disavowing is not instant. Google has to recrawl the linking pages before the changes take effect, which can take weeks.

## Are discovery backlinks toxic?

Discovery backlinks come from public lookup pages such as site statistics, WHOIS and SEO analysis pages. Those pages exist for huge numbers of domains, so they are not the kind of targeted, manipulative link network that link spam policies describe, and most of them are nofollow. [Backlink Generator](/generator) creates links of this kind and lets you export every one as CSV or TXT, so you always know exactly what was created. They help discovery and do not guarantee rankings. Read [what discovery backlinks are](/blog/what-are-discovery-backlinks) for more.

## Prevention beats disavowing

- Do not buy links that pass ranking credit.
- Ask any agency exactly how they build links, and get a list.
- Keep a record of every campaign so you can audit it later.
- Focus on content and relationships that earn links naturally.

## FAQ

### Can competitors hurt my site with toxic backlinks?
Google has said for years that its systems are built to ignore spammy links and that negative SEO rarely works. If you see a large attack and are worried, monitoring is reasonable, but disavowing is rarely needed.

### Should I disavow all links with a low DA or DR?
No. Low authority does not mean harmful. Many small, real websites have low scores and send perfectly natural links. If a domain looks suspicious, check its score, popularity and age together in our free [DA PA Checker](/domain-authority-checker).

### How long does a disavow take to work?
Google applies it as it recrawls the linking pages, which can take several weeks or longer. There is no instant effect.
`,
  },
  {
    slug: "anchor-text-best-practices",
    title: "Anchor Text Best Practices for Backlinks in 2026",
    description: "Anchor text best practices for 2026: the main types of anchor text, a healthy backlink anchor mix, what Google recommends and the patterns that look spammy.",
    category: "SEO Basics",
    published: "2026-10-13",
    updated: "2026-10-13",
    readingMinutes: 5,
    body: `
Anchor text is the visible, clickable text of a link. When another site links to you with the words "GST invoice template", those words tell readers and search engines what to expect on the other side. That makes anchor text useful, and also easy to abuse.

Here is how to think about anchor text for backlinks today, without chasing outdated percentages.

## What Google says about anchor text

Google's link best practices documentation says good anchor text is descriptive, reasonably concise, and relevant to the page it links to. It advises against generic text like "click here" where better wording is possible, and against stuffing keywords into links.

On the spam side, Google's spam policies list keyword-rich anchor text in large-scale guest posting and links stuffed into widgets or footers as examples of link spam. In short: describe the page naturally, and do not engineer anchors to match your target keyword everywhere.

## The main types of anchor text

| Type | Example | Notes |
|---|---|---|
| Branded | Backlink Generator | The most natural and common for any real business |
| Naked URL | backlinkgenerator.in | Common in citations, listings and lookup pages |
| Descriptive or partial match | this guide to free backlink tools | Natural and informative |
| Exact match | free backlink generator | Strongest relevance hint, highest risk if overused |
| Generic | click here, read more, this site | Harmless but tells search engines little |
| Image link | An image with alt text | The alt text acts as the anchor |

## What a natural anchor text profile looks like

There is no official ideal ratio, and you should be suspicious of anyone who quotes one. But natural backlink profiles share a recognisable shape:

- **Brand names and URLs make up most anchors.** People link to businesses by name.
- **Descriptive phrases are common.** Writers describe what they are linking to in their own words.
- **Exact-match keyword anchors are a minority.** They happen naturally, but rarely dominate.
- **Anchors vary.** Hundreds of different sites rarely choose identical wording by chance.

If your backlink report shows the same commercial keyword across a large share of your links, that pattern is what looks manipulative. Check yours in the Top linking text section of the Google Search Console Links report. Our guide on [checking backlinks for free](/blog/how-to-check-backlinks-free) shows where to find it. To audit the anchor text of the links on one of your own pages, run it through our free [Link Checker](/link-checker).

## Practical best practices

### 1. Let others choose the wording

You control the anchor text only on links you build yourself. For editorial links, journalists and bloggers will pick their own words. That is a good thing: it keeps your profile natural.

### 2. When you can suggest an anchor, describe the page

In guest posts, partner pages or author bios, use your brand name or a short descriptive phrase. "Rohan's guide to filing ITR as a freelancer" is better than "ITR filing online cheap".

### 3. Vary anchors across pages, not just across links

Different pages on your site should attract different, relevant anchors. If every link points to your homepage with one keyword, the pattern stands out.

### 4. Keep anchors concise

A few words that clearly describe the destination work best for readers. Whole sentences as anchors are awkward, and single generic words like "here" waste the opportunity.

### 5. Match anchor text to the destination

The anchor should describe what the page actually contains. Linking "pricing" to a blog post, or "free tool" to a paid sign-up page, confuses users and weakens the signal.

### 6. Do not forget internal anchors

You have full control over internal links, and Google uses their anchor text to understand your pages too. Descriptive internal anchors are one of the easiest SEO wins available. Our guide on [internal links vs backlinks](/blog/internal-links-vs-backlinks) explains how to use both.

## Anchor text on discovery backlinks

Discovery backlinks from public lookup pages, such as site statistics, WHOIS and SEO analysis pages, almost always show your domain name or URL as the anchor. That is a naked URL anchor, the most neutral type. Tools like [Backlink Generator](/generator) create this kind of mention, so they add brand and URL anchors rather than keyword-stuffed ones. They mainly help discovery and do not guarantee rankings.

## Patterns to avoid

- Buying links with exact-match commercial anchors.
- Using the same keyword anchor in every guest post or author bio.
- Hiding keyword links in themes, plugins or widgets distributed to other sites.
- Building many links to one page with identical wording in a short period.

## FAQ

### What percentage of anchor text should be exact match?
Google does not publish a target and no reliable universal ratio exists. Look at the pages ranking for your keyword in a backlink tool, and make sure your own profile is not dominated by one commercial phrase.

### Is "click here" bad for SEO?
It will not hurt you, but it wastes an opportunity. Google recommends descriptive anchor text so users and search engines know what the linked page is about.

### Can I change the anchor text of an existing backlink?
Only by asking the linking site to edit it. That is reasonable for partner or guest content you supplied, but do not pester editors to change natural links to keywords.
`,
  },
  {
    slug: "domain-authority-explained",
    title: "Domain Authority vs Domain Rating vs Tranco Rank Explained",
    description: "Moz Domain Authority, Ahrefs Domain Rating and Tranco rank explained: how each is calculated, why none is a Google metric, and how to use them sensibly.",
    category: "SEO Basics",
    published: "2026-10-13",
    updated: "2026-10-13",
    readingMinutes: 5,
    body: `
When people judge a website or a backlink, they often quote a single number: "this site is DA 50" or "that one is DR 70". Those numbers are useful shortcuts, but they are often misunderstood. The most important fact first: none of them is used by Google.

This guide explains three widely used metrics, Moz Domain Authority, Ahrefs Domain Rating and Tranco rank, and how to use them without being misled.

## Moz Domain Authority (DA)

Domain Authority is a score created by Moz, an SEO software company. It runs from 1 to 100 and is meant to predict how likely a domain is to rank in search results compared with other domains. Moz calculates it from its own link index, looking at factors such as the number and quality of linking root domains.

Key points:

- It is a third-party estimate. Google does not use Moz DA.
- The scale is logarithmic in practice: moving from 20 to 30 is much easier than moving from 70 to 80.
- Scores can change when Moz updates its index or model, even if nothing changed on your site.
- It is a comparative metric: it makes most sense when you compare your site with competitors.

You can check DA with Moz Link Explorer or the free MozBar extension. For a free alternative that scores up to 10 domains at once, try our [DA PA Checker](/domain-authority-checker); our guide on [how to check domain authority for free](/blog/check-domain-authority-free) explains how its score differs from DA.

## Ahrefs Domain Rating (DR)

Domain Rating is Ahrefs' measure of the strength of a website's backlink profile, on a scale from 0 to 100. Ahrefs bases it on how many unique domains link to a site with followed links, and how strong those linking domains are themselves.

Key points:

- It is also a third-party metric, not a Google one.
- It looks only at links, not traffic, content or rankings.
- It is logarithmic, so higher scores are much harder to gain.
- Verified site owners can see their own DR free in Ahrefs Webmaster Tools.

DA and DR measure similar things with different indexes and formulas, so the same site often gets different scores.

## Tranco rank

Tranco is a ranking of popular domains created by academic researchers for use in security and web measurement studies. Rather than counting backlinks, it combines several existing popularity lists into one, averaged over 30 days, so it is harder to manipulate than any single source. The list and its methodology are published openly at [tranco-list.eu](https://tranco-list.eu).

Key points:

- Lower is better: rank 1 is the most popular domain on the list.
- It measures popularity, not link strength or topical relevance.
- It covers the most popular domains, so many small sites have no Tranco rank at all.
- Like DA and DR, Google does not use it.

## Side-by-side comparison

| Metric | Made by | Scale | What it reflects | Free way to check |
|---|---|---|---|---|
| Domain Authority | Moz | 1 to 100, higher is stronger | Predicted ranking ability from links | Moz Link Explorer, MozBar |
| Domain Rating | Ahrefs | 0 to 100, higher is stronger | Strength of backlink profile | Ahrefs Webmaster Tools for your own site |
| Tranco rank | Academic researchers | 1 upwards, lower is more popular | Domain popularity across several lists | tranco-list.eu |

## What Google actually uses

Google uses its own systems to evaluate links and pages, including PageRank, which has evolved a great deal since the early days. Google does not publish a site-wide authority score, and its representatives have repeatedly said that third-party authority scores are not used in ranking. So raising your DA or DR is not a goal in itself. It is, at best, a side effect of earning good links.

## How to use these metrics sensibly

1. **Compare, do not obsess.** Use DA or DR to see whether you are in the same league as the sites ranking for your keyword.
2. **Pair link metrics with traffic.** A high DR with almost no organic traffic can be a sign of manipulated links. Check estimated traffic too.
3. **Use popularity as a sanity check.** A domain with a strong Tranco rank is a well-known, widely visited site, whatever its niche.
4. **Never buy links based on a score.** Sellers know buyers shop by DA and DR, and some inflate them. Relevance and real readers matter more. See [what makes a high-quality backlink](/blog/high-quality-backlinks).

## Why Backlink Generator shows Tranco rank

Every result in [Backlink Generator](/generator) shows the linking domain's Tranco popularity rank. We chose Tranco because it is open, published by researchers, and based on popularity rather than a commercial link index. It lets you see at a glance which discovery mentions come from widely used sites. It is a guide to the linking site's popularity, not a promise of ranking value, and the links themselves are mostly nofollow discovery mentions that do not guarantee rankings.

## FAQ

### What is a good Domain Authority score?
There is no universal good score. A useful benchmark is the DA or DR of the sites already ranking for your target keywords. If yours is in a similar range, links are probably not your main gap.

### Can I increase my DA or DR quickly?
Not sustainably. Both rise as you earn links from strong, unique domains. Schemes promising a fast DA boost usually rely on manipulative links that add risk without improving real rankings.

### Why does my site have no Tranco rank?
Tranco lists only the most popular domains on the web. Most small and new websites are not on it, which is completely normal.
`,
  },
  {
    slug: "how-many-backlinks-to-rank",
    title: "How Many Backlinks Do You Need to Rank on Google?",
    description: "There is no magic number of backlinks to rank on Google. Learn how to estimate what your keyword needs by analysing competitors, and what matters more.",
    category: "SEO Basics",
    published: "2026-10-13",
    updated: "2026-10-13",
    readingMinutes: 5,
    body: `
It is one of the most common SEO questions, and the honest answer is: it depends on the keyword. Some pages rank with no backlinks at all. Others need links from dozens of strong websites to reach the first page. There is no magic number, and anyone who quotes one without looking at your keyword is guessing.

What you can do is estimate the number for your own situation. Here is how.

## Why there is no universal number

Google ranks pages, not websites, and it does so for each search separately. The links you need depend on:

- **The competition.** A query like "home loan" is fought over by banks and large publishers. "Tiffin service near Koramangala for students" is not.
- **Search intent.** If your page matches what searchers want better than anything else, you need fewer links.
- **Content quality.** Links amplify good pages. They rarely rescue weak ones.
- **Link quality.** One relevant link from a respected site can outweigh many weak ones.
- **Your site as a whole.** Links to your other pages, plus internal linking, help new pages on the same site.

## How to estimate backlinks for a keyword

### Step 1: Look at the top results

Search your keyword in Google from the location you care about. Note the top five to ten organic results, ignoring ads.

### Step 2: Count referring domains, not backlinks

Referring domains are the number of unique websites linking to a page. One site can link to you a hundred times from its footer, but that is still one referring domain. Referring domains are a better measure of link breadth.

Use a free tool such as the Ahrefs free Backlink Checker or a free Moz or Semrush account to check the referring domains for each ranking page. Our guide to [checking backlinks for free](/blog/how-to-check-backlinks-free) lists the options.

### Step 3: Write the numbers down

| Ranking page | Referring domains to the page | Site strength (DA or DR) | Content match |
|---|---|---|---|
| Result 1 | ... | ... | Strong or weak |
| Result 2 | ... | ... | Strong or weak |
| Result 3 | ... | ... | Strong or weak |

Fill this in for your keyword. Look at the range, not the highest value. If several ranking pages have only a handful of referring domains, the keyword is within reach with good content and a modest number of quality links.

### Step 4: Check for weak spots

Look for ranking pages that are outdated, thin, or not quite on topic. Those are your opportunities. A clearly better page with fewer links can overtake them.

## Signs links are not your problem

Before chasing more backlinks, rule out more basic issues:

1. **Is the page indexed?** Use the URL Inspection tool in Google Search Console. A page Google has not indexed cannot rank. See [how to get your website indexed faster](/blog/get-website-indexed-faster).
2. **Does it match intent?** If the top results are comparison lists and yours is a product page, links will not fix the mismatch.
3. **Is it linked internally?** A page buried with no internal links gets less attention from crawlers and less value from your other pages.
4. **Is it the best answer?** Compare depth, accuracy, freshness and usefulness honestly.

## Quality beats quantity

Counting links can mislead. Google's systems aim to reward links that are freely given and relevant, and to ignore those built mainly to manipulate rankings. A few links from respected sites in your field, plus real mentions from your industry, usually do more than a large pile of low-quality ones. Read [what makes a high-quality backlink](/blog/high-quality-backlinks) for the signals to look for.

## Where discovery backlinks fit in

For a brand-new site, the first problem is often not ranking but being found at all. Discovery backlinks, mentions of your URL on public lookup pages, give crawlers more paths to a new domain. [Backlink Generator](/generator) creates up to 100 of these free per run, and the first run needs no signup. They are mostly nofollow, they will not count much toward the competitive gap you measured above, and they do not guarantee rankings. Think of them as a way to get on the map, then earn the links that move rankings.

## A realistic plan

1. Pick keywords where ranking pages have referring domains within your reach.
2. Create the best page for that search.
3. Link to it from relevant pages on your own site.
4. Earn links through partners, PR, resource pages and genuinely useful content.
5. Recheck rankings and competitor links every month or two.

## FAQ

### Can a page rank with zero backlinks?
Yes, for low-competition and very specific searches, especially on a site that already has some authority and good internal linking. For competitive terms it is rare.

### How long do backlinks take to affect rankings?
There is no fixed timeline. The linking page has to be crawled and processed first, and the effect depends on the link and the competition. Expect weeks to months, not days.

### Should I count backlinks or referring domains?
Referring domains. Many links from the same site add far less than links from many different relevant sites.
`,
  },
  {
    slug: "internal-links-vs-backlinks",
    title: "Internal Links vs Backlinks: How Each Helps SEO",
    description: "Internal links vs backlinks: what each one is, how Google uses them, and how to combine them so the value from outside links reaches your most important pages.",
    category: "SEO Basics",
    published: "2026-10-13",
    updated: "2026-10-13",
    readingMinutes: 5,
    body: `
Internal links and backlinks are both just links, but they come from different places and do different jobs. Many site owners chase backlinks while ignoring internal links, the one type they fully control. The best results come from using both together.

## The difference in one line each

- **A backlink** is a link from another website to yours.
- **An internal link** is a link from one page on your website to another page on the same website.

Your menu, breadcrumbs, footer, related posts and in-text links between articles are all internal links. A blog in Kochi linking to your homestay is a backlink.

## Side-by-side comparison

| Aspect | Backlinks | Internal links |
|---|---|---|
| Who controls them | Other site owners | You |
| Main SEO job | Bring signals of trust and relevance from outside | Help crawlers find pages and spread value within the site |
| Effort | Hard to earn | Quick to add |
| Anchor text | Chosen by the linking site | Chosen by you |
| Risk | Manipulative links break Google's spam policies | Very low, as long as links help users |
| Referral traffic | New visitors from other sites | Keeps existing visitors moving |

## How backlinks help

Backlinks are one of the ways Google understands that other people find your content useful. A link from a relevant, respected website is a signal you cannot create on your own site. They also help discovery, because crawlers follow links from other sites to yours, and they send visitors who would never have found you otherwise. For the basics, read [what is a backlink](/blog/what-is-a-backlink).

## How internal links help

Google's documentation says it uses links to find new pages and to understand their relevance. Internal links do three things well:

1. **Discovery.** Crawlers follow your internal links. A page with no internal links pointing to it, an orphan page, may be found only through your sitemap, if at all. Our free [Link Checker](/link-checker) lists every internal and external link on a page, and our guide to [checking internal and external links](/blog/check-internal-external-links) shows what to fix.
2. **Context.** The anchor text of internal links tells Google what each page is about. "Our guide to GST registration" is far more useful than "click here".
3. **Priority.** Pages you link to often, especially from the homepage and main navigation, signal to Google and users that they are important.

## How they work together

Backlinks usually point to your homepage or a few popular articles. Internal links are how that value travels onward to the pages that make you money: product pages, service pages and lead forms.

A simple example: a news site links to your free salary calculator. If the calculator page links to your payroll software page with clear anchor text, some of the value of that backlink flows on to the page you actually want to rank. If it links nowhere, the value stops there.

## Internal linking best practices

1. **Link from your strongest pages.** Find the pages with the most backlinks in the Google Search Console Links report, under Top linked pages, then add relevant links from them to important pages.
2. **Use descriptive anchor text.** Describe the destination in a few words. See [anchor text best practices](/blog/anchor-text-best-practices).
3. **Keep important pages close to the homepage.** A key page should be reachable in a few clicks.
4. **Fix orphan pages.** Every page you want indexed should have at least one internal link pointing to it.
5. **Use crawlable links.** Standard HTML links with an href work best. Links that only work through JavaScript click handlers may not be followed.
6. **Do not overdo it.** Add links where they help readers. A paragraph with ten links helps nobody.
7. **Update old posts.** When you publish something new, add links to it from older related articles.

## Backlink best practices, briefly

- Earn links from relevant sites with real readers.
- Point outreach at pages that deserve links, such as guides, tools and data.
- Avoid buying links or swapping them at scale.

Our guide to [what makes a high-quality backlink](/blog/high-quality-backlinks) covers this in depth.

## Which should you work on first?

For most sites, start with internal links. They are free, fast and fully in your control, and fixing them often helps pages get crawled and indexed sooner. Then build backlinks to the pages that most need outside support.

For a brand-new domain, a few discovery backlinks can also help crawlers find the site at all. [Backlink Generator](/generator) creates up to 100 discovery mentions free per run, and the first run needs no signup. They are mostly nofollow and do not guarantee rankings, so pair them with solid internal linking and a sitemap.

## FAQ

### Are internal links as important as backlinks?
They do different jobs. Backlinks bring outside signals that internal links cannot replace, while internal links decide how well crawlers and visitors move through your site. A site needs both.

### How many internal links should a page have?
There is no fixed number. Link wherever it genuinely helps a reader move to related content, and make sure every important page has internal links pointing to it.

### Do links in the menu and footer count as internal links?
Yes. Navigation links help crawlers find your main sections. Contextual links inside your content add more descriptive anchor text and context, so use both.
`,
  },
];
