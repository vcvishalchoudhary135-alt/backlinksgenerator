import type { Metadata } from "next";
import Link from "next/link";
import { MarketingShell } from "../routes";
import Markdown from "../../lib/markdown";
import { LIBRARY_LABEL, PLANS, PRICE_MONTHLY, SITE_NAME, SITE_URL, TIERS } from "../../lib/site";

const path = "/youtube-backlink-generator";
const title = "YouTube Backlink Generator – Create Video Backlinks Online";
const description = `Generate backlinks for your YouTube videos. Paste a watch or youtu.be link, follow every link in a live log and export a report. Paid plans from ₹${PRICE_MONTHLY} for 30 days.`;

export const metadata: Metadata = {
  title: { absolute: title },
  description,
  alternates: { canonical: path },
  openGraph: { type: "website", siteName: SITE_NAME, locale: "en_IN", title, description, url: path, images: ["/opengraph-image"] },
  twitter: { card: "summary_large_image", title, description, images: ["/opengraph-image"] },
};

const faqs = [
  ["What is a YouTube backlink generator?", "It submits your video URL to public lookup and video information pages, so those pages mention and link to your video. This gives search engines more paths to discover it."],
  ["Which YouTube links are supported?", "Standard youtube.com/watch?v= links and youtu.be short links. Backlink Generator validates the link and extracts the video ID before a run starts."],
  ["Is YouTube mode free?", `YouTube mode comes with every paid plan: ${PLANS.lite.name} (₹${PLANS.lite.monthly}), ${PLANS.mid.name} (₹${PLANS.mid.monthly}) and ${PLANS.pro.name} (₹${PLANS.pro.monthly.toLocaleString("en-IN")}), each for 30 days as a one-time payment with no auto-renewal. A free account gets one website run of 100 links.`],
  ["Will it make my video rank higher?", "No tool can guarantee that. YouTube ranks videos mainly on watch time, engagement and relevance. Video backlinks help discovery; strong titles, thumbnails and content drive rankings."],
  ["Is it safe for my channel?", "Yes. Runs only request public pages about your video URL. They never touch your YouTube account, and no views, likes or subscribers are bought."],
  ["Do YouTube backlinks work?", "They help in one specific way: more public pages mention your video, so search engines have more paths to find and index it. They do not replace watch time, click-through rate or audience retention, which are what YouTube ranks on."],
  ["Can I use it for YouTube Shorts?", "Use the standard watch link for the Short (youtube.com/watch?v= followed by its video ID). The run works the same way as for a long video."],
  ["How many backlinks does one video get?", "It depends on your plan and on which public video lookup pages accept the video. The live log shows every link and the exact count as the run goes, and the CSV export keeps the full list. You can run the same video again later, for example after an update."],
];

const body = `
## How it works

1. **Paste your video link.** Use a youtube.com watch link or a youtu.be short link.
2. **We validate it.** Only real video links are accepted, and the video ID is extracted safely.
3. **Follow every link live.** Each public video lookup page is requested one at a time and listed in a live activity log. Pause, resume or stop at any time.
4. **Export your report.** Download CSV or TXT, and find every run again in your history.

## Why creators choose Backlink Generator

| | Backlink Generator | Typical free YouTube backlink tools |
|---|---|---|
| See each link in a live log | Yes | Usually a final list only |
| Pause, resume, stop | Yes | Rarely |
| Popularity rank of each linking site | Yes, Tranco rank | No |
| Export and run history | CSV, TXT and history | Copy list at best |
| Website backlinks in the same plan | Yes, ${LIBRARY_LABEL} sources | Separate tool |
| Honest about rankings | Yes, no guarantees | Often promises "rank boosts" |

## What a YouTube backlink generator can and can't do

A YouTube video backlink generator creates **discovery links**: public pages such as video lookup, statistics and archive pages that mention your video's URL. That gives Google and other crawlers more paths to find and index the video, which matters most for new videos and small channels.

It can't buy views, likes or subscribers, and it doesn't change the signals YouTube ranks on: click-through rate, watch time and audience retention. Use it next to good titles, thumbnails and promotion, not instead of them. Our guide [do YouTube backlinks work?](/blog/do-youtube-backlinks-work) explains the research behind this.

## Who it's for

- **New channels** that want their first videos found outside YouTube search.
- **Businesses and course creators** who use video to bring people to their website.
- **Agencies** that promote client videos and need a report to share.
- **Bloggers** who embed videos in articles and want both the video and the post discovered.

## Get more from your video backlinks

- **Embed the video** in a relevant blog post on your own site, with a written summary.
- **Write a clear title and description** that match what viewers search for.
- **Add chapters** so Google can show key moments in search results.
- **Share it** in communities where your audience already spends time.

## Free YouTube growth guides

- [How to get backlinks for YouTube videos](/blog/youtube-video-backlinks): free methods that work in 2026
- [How to promote a YouTube video for free](/blog/promote-youtube-video-free): 12 ideas
- [How to get more views on YouTube for free](/blog/get-more-youtube-views-free): 15 methods
- [YouTube SEO guide](/blog/youtube-video-seo-guide): titles, descriptions, chapters and tags
- [How to rank YouTube videos in Google search](/blog/rank-youtube-videos-on-google)
- [Best YouTube SEO tools](/blog/best-youtube-seo-tools)

Compare the options in our guide to the [top 3 YouTube backlink generators](/blog/best-youtube-backlink-generators).
`;

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebApplication",
      name: "YouTube Backlink Generator",
      url: `${SITE_URL}${path}`,
      description,
      applicationCategory: "BusinessApplication",
      operatingSystem: "Web browser",
      publisher: { "@id": `${SITE_URL}/#organization` },
      offers: [
        ...TIERS.map(tier => ({ "@type": "Offer", name: `${PLANS[tier].name} (30 days)`, price: String(PLANS[tier].monthly), priceCurrency: "INR" })),
            ...TIERS.map(tier => ({ "@type": "Offer", name: `${PLANS[tier].name} (1 year)`, price: String(PLANS[tier].yearly), priceCurrency: "INR" })),
      ],
    },
    {
      "@type": "FAQPage",
      mainEntity: faqs.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })),
    },
    {
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: SITE_URL },
        { "@type": "ListItem", position: 2, name: "YouTube Backlink Generator", item: `${SITE_URL}${path}` },
      ],
    },
  ],
};

export default function YoutubeBacklinkGenerator() {
  return (
    <MarketingShell>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <div className="inner-page">
        <section className="inner-hero">
          <div className="inner-orb one" /><div className="inner-orb two" />
          <div className="container">
            <span className="eyebrow">YOUTUBE BACKLINK GENERATOR</span>
            <h1>YouTube Backlink Generator for your videos.</h1>
            <p>Paste a YouTube video link and create video backlinks across public video lookup pages. Follow every link in a live log, then export a report.</p>
            <div className="inner-hero-actions">
              <Link className="button button-primary button-large" href="/generator">Open the generator</Link>
              <Link className="button button-secondary button-large" href="/pricing">See pricing</Link>
            </div>
          </div>
        </section>
        <section className="inner-section">
          <div className="container blog-body narrow"><Markdown source={body} /></div>
        </section>
        <section className="inner-section soft">
          <div className="container faq-layout">
            <div><span className="eyebrow">FAQ</span><h2>YouTube backlink questions</h2></div>
            <div className="faq-list">
              {faqs.map(([q, a], index) => <details className="faq-item" key={q} open={index === 0}><summary>{q}</summary><p>{a}</p></details>)}
            </div>
          </div>
        </section>
        <section className="marketing-cta"><div className="container"><div><span className="eyebrow">PAID PLANS</span><h2>Promote your next video with a clear report.</h2><p>From ₹{PRICE_MONTHLY} for 30 days, one-time payment. 7-day refund on your first payment.</p></div><Link className="button button-primary button-large" href="/pricing">Unlock YouTube mode</Link></div></section>
      </div>
    </MarketingShell>
  );
}
