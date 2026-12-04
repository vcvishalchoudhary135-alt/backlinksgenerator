# Google positions and plan for page 1

**Goal:** get backlinkgenerator.in onto page 1 of Google (position 10 or better), starting with the keywords we can realistically win.

Nobody can guarantee a position. Google decides, and a young site usually needs months.

## Positions

To update, run `python scripts/seo-positions.py` about once every two weeks.

How to read it: `9 (4)` means average position 9, shown 4 times. `–` means Google didn't report it. With fewer than about 10 views, a position is only a hint. The first column is before the 30 October drop.

<!-- positions:start -->
Last updated: 04 December 2026

| Whole site | 9 Oct – 29 Oct | 20 Nov – 3 Dec |
|---|---|---|
| Clicks from Google | 24 | 5 |
| Times shown in Google | 3612 | 348 |

### 1. YouTube (best chance)

| Keyword | Page that should rank | 9 Oct – 29 Oct | 20 Nov – 3 Dec |
|---|---|---|---|
| youtube backlink generator | `/youtube-backlink-generator` | 34 (40) | 9 (4) |
| youtube video backlink generator | `/youtube-backlink-generator` | 39 (1) | – |
| youtube back link generator | `/youtube-backlink-generator` | 9 (4) | – |
| youtube backlink | `/youtube-backlink-generator` | 30 (3) | – |
| how to promote youtube shorts for free | `/blog/promote-youtube-video-free` | – | 1 (1) |
| free promotion youtube | `/blog/promote-youtube-video-free` | – | 19 (1) |
| youtube video promotion free | `/blog/promote-youtube-video-free` | 7 (3) | 47 (1) |
| promote youtube channel free | `/blog/promote-youtube-video-free` | – | 48 (5) |

### 2. Backlink checkers

| Keyword | Page that should rank | 9 Oct – 29 Oct | 20 Nov – 3 Dec |
|---|---|---|---|
| free backlink checker tools | `/blog/best-free-backlink-checkers` | 90 (9) | 19 (1) |
| free online backlink checker | `/blog/best-free-backlink-checkers` | – | 20 (1) |
| check site backlinks free | `/blog/best-free-backlink-checkers` | – | 16 (1) |

### 3. Free tools

| Keyword | Page that should rank | 9 Oct – 29 Oct | 20 Nov – 3 Dec |
|---|---|---|---|
| da pa checker | `/domain-authority-checker` | 90 (2) | 71 (16) |
| da pa spam score checker | `/domain-authority-checker` | – | 64 (3) |
| domain authority checker | `/domain-authority-checker` | – | 77 (4) |
| free website indexing | `/website-indexing-tool` | 6 (4) | – |
| free seo tools | `/free-seo-tools` | – | 66 (3) |
| website seo audit | `/website-audit` | – | – |

### 4. Main keywords (hardest)

| Keyword | Page that should rank | 9 Oct – 29 Oct | 20 Nov – 3 Dec |
|---|---|---|---|
| backlink generator | `/` | 26 (94) | 66 (25) |
| free backlink generator | `/` | 39 (55) | 66 (24) |
| backlink generator online | `/` | 44 (18) | 70 (12) |
| backlinks generator | `/` | 28 (16) | 91 (8) |
| backlink maker | `/` | 74 (13) | 74 (3) |
<!-- positions:end -->

## Why other sites rank above us

Checked on 4 December 2026. These sites came up in a US web search, so the order in Google India can differ.

| Keyword | Who we're up against | What they have that we don't | Can we beat them? |
|---|---|---|---|
| youtube backlink generator | [Lenostube](https://www.lenostube.com/en/youtube-backlink-generator/), [WildandFree](https://wildandfreetools.com/youtube-tools/youtube-video-backlink-generator/), [MiniTool](https://youtubedownload.minitool.com/news/youtube-backlink-generator.html) | A free tool with a box to paste the video link. Ours now has one too (built 4 Dec 2026), but it asks for a free account. | **Yes, best chance** |
| how to promote youtube shorts for free | [RightBlogger](https://rightblogger.com/blog/how-to-promote-youtube-shorts), [Riverside](https://riverside.fm/blog/how-to-promote-youtube-shorts), [CapCut](https://www.capcut.com/resource/how-to-promote-youtube-shorts) | A full guide about Shorts. We only have a general video guide. | Possible for longer, specific searches |
| da pa checker | [Sitechecker](https://sitechecker.pro/page-authority), [Solvid](https://solvid.co.uk/?p=25546763), [LinkGraph](https://linkgraph.labs.searchatlas.com/bulk-da-checker) | Their tools are built to show scores. Ours shows our own estimated score, not Moz DA or PA. | Not until our tool works |
| free backlink generator | [Sitechecker](https://sitechecker.pro/backlinks-generator/), [W3Era](https://www.w3era.com/tool/en/backlink-maker) | Older, better-known sites. | Hard, leave for later |

## Plan

### Step 1: fix what holds us back

- [ ] **Make the DA/PA checker work.** Free way: add a Moz API token (50 domains a month for $0) as `MOZ_API_TOKEN` in Vercel and save Moz's logo as `public/moz-logo.png`, then redeploy. A free Open PageRank key doesn't work from Vercel.
- [x] **Put a free YouTube tool on `/youtube-backlink-generator`.** The page has a box for the video link, and free accounts get 3 links a day. *Built 4 Dec 2026. Counts once it is live.*
- [x] **Allow one DA/PA check and one audit without signing in.** People searching for a free checker leave when they must sign in first. *Built 4 Dec 2026. Counts once it is live.*
- [ ] **Request indexing** in Search Console for `/website-audit`, `/pricing`, `/website-indexing-tool` and `/chrome-extension`.

### Step 2: make our pages better than theirs

- [ ] **Write a guide to promoting YouTube Shorts for free**, with real examples and screenshots.
- [ ] **Improve `/blog/best-youtube-backlink-generators`.** Test each tool on the same video, then show how many links worked and how many were broken. That is proof other sites can't copy.
- [ ] **Improve `/blog/best-free-backlink-checkers`** the same way: check one site in every tool and show the results.
- [ ] **Add a real author name and photo** to the guides. Several competing articles name their author.

### Step 3: earn real links

- [ ] Get the Chrome extension approved in the Chrome Web Store.
- [ ] Ask sites that publish tool lists to include us: [MiniTool](https://youtubedownload.minitool.com/news/youtube-backlink-generator.html) (YouTube backlink generators) and [W3Era](https://www.w3era.com/blog/seo/best-5-da-pa-checker-tools/) (DA/PA checkers). Do this after Step 1, so the tools work when they try them.
- [ ] Ask [Ranktracker](https://www.ranktracker.com/blog/free-backlink-generator-test/), which tested a free backlink generator, to test ours.
- [ ] Launch on Product Hunt, and share the free tools on LinkedIn and YouTube.

### What to avoid

- **Automatic or bought backlinks to our own site.** They break Google's spam rules and could push us down further.
- **Lots of similar new articles.** A few pages with real tests are worth more.
- **Changing page titles every week.** Wait at least 4 weeks to see the effect of a change.

## Targets

| By | YouTube keywords | Main keywords such as "backlink generator" |
|---|---|---|
| End of January 2027 | "youtube backlink generator" stays in the top 10 with 20+ views | Back to 40 or better |
| End of March 2027 | 3 keywords in the top 10 | Back to about 25, where we were in October |
| End of June 2027 | 5 keywords in the top 10 | Top 20 |

These are goals, not forecasts. If nothing has moved by the end of January, change the plan.

## Change log

Write down each SEO change here, so we can see what moved the positions.

| Date | Change |
|---|---|
| 4 Dec 2026 | Started tracking. Found the DA/PA checker without data and the YouTube tool behind a paid plan. |
| 4 Dec 2026 | Built, not live yet: free YouTube links (3 a day) with a video box on `/youtube-backlink-generator`, a new title on that page, and one DA/PA check and one audit without signing in. Add the date it goes live here. |
| 5 Dec 2026 | Built, not live yet: the DA/PA checker is now an authority checker with our own estimated score, and has a new title. |
