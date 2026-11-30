"use client";

// AI search section and tool promo cards for the Website Audit results.
import { useRouter } from "next/navigation";
import { ArrowRight, Bot, CircleAlert, CircleCheck, CircleX, Columns3, Crown, FileDown, Gauge, Info, Link2, Puzzle, ScanSearch, Sparkles, Zap } from "lucide-react";
import { saveToolIntent, TOOL_PATHS } from "../../lib/tool-intent";

type Status = "pass" | "warn" | "fail" | "info";
type AiCheck = { id: string; title: string; status: Status; value: string; advice: string };
type AiData = { llms: boolean; robotsFound: boolean; bots: { agent: string; kind: "search" | "training" | string; allowed: boolean }[] };

const BOT_INFO: Record<string, { label: string; site: string }> = {
  "OAI-SearchBot": { label: "ChatGPT search", site: "chatgpt.com" },
  "ChatGPT-User": { label: "ChatGPT (user visits)", site: "chatgpt.com" },
  PerplexityBot: { label: "Perplexity", site: "perplexity.ai" },
  "Claude-SearchBot": { label: "Claude search", site: "claude.ai" },
  "Claude-User": { label: "Claude (user visits)", site: "claude.ai" },
  Googlebot: { label: "Google AI Overviews", site: "google.com" },
  Bingbot: { label: "Bing / Copilot", site: "bing.com" },
  GPTBot: { label: "OpenAI training", site: "openai.com" },
  ClaudeBot: { label: "Anthropic training", site: "anthropic.com" },
  "Google-Extended": { label: "Gemini training", site: "gemini.google.com" },
  CCBot: { label: "Common Crawl", site: "commoncrawl.org" },
  "Applebot-Extended": { label: "Apple AI training", site: "apple.com" },
  "Meta-ExternalAgent": { label: "Meta AI", site: "meta.com" },
};
const ICON = { pass: CircleCheck, warn: CircleAlert, fail: CircleX, info: Info };

export function AiSection({ ai, checks, score }: { ai?: AiData; checks: AiCheck[]; score?: number }) {
  const search = ai?.bots.filter(b => b.kind === "search") ?? [];
  const training = ai?.bots.filter(b => b.kind !== "search") ?? [];
  const blocked = search.filter(b => !b.allowed).length;
  const tone = score === undefined ? "" : score >= 80 ? "good" : score >= 50 ? "warn" : "bad";
  const Bots = ({ list }: { list: AiData["bots"] }) => (
    <div className="ai-bots">
      {list.map(b => {
        const info = BOT_INFO[b.agent] ?? { label: b.agent, site: "" };
        return (
          <span key={b.agent} className={`ai-bot ${b.allowed ? "ok" : "no"}`} title={`${b.agent}: ${b.allowed ? "allowed" : "blocked"} by robots.txt`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {info.site && <img src={`https://www.google.com/s2/favicons?domain=${info.site}&sz=64`} alt="" width={18} height={18} />}
            {info.label}
            {b.allowed ? <CircleCheck className="st" /> : <CircleX className="st" />}
          </span>
        );
      })}
    </div>
  );
  return (
    <div className="audit-card ai-card">
      <div className="ai-head">
        <span className="ai-icon"><Bot /></span>
        <div>
          <h3>AI search readiness</h3>
          <p>Can ChatGPT, Perplexity, Claude and Google AI Overviews read, understand and quote this page?</p>
        </div>
        {score !== undefined && (
          <svg className={`ai-ring ${tone}`} viewBox="0 0 80 80" role="img" aria-label={`AI search readiness ${score}%`}>
            <circle cx="40" cy="40" r="33" className="trk" />
            <circle cx="40" cy="40" r="33" className="fil" strokeDasharray={`${(score / 100) * 207.3} 207.3`} transform="rotate(-90 40 40)" />
            <text x="40" y="42" textAnchor="middle" dominantBaseline="middle"><tspan className="n">{score}</tspan><tspan className="p" dx="1">%</tspan></text>
          </svg>
        )}
      </div>
      {ai && (
        <div className="ai-grid">
          <div>
            <h4>AI search crawlers <small>{blocked ? `${blocked} blocked` : "all allowed"}</small></h4>
            <Bots list={search} />
          </div>
          <div>
            <h4>AI training crawlers <small>your choice: blocking these doesn&apos;t affect search</small></h4>
            <Bots list={training} />
            <p className={`ai-llms ${ai.llms ? "ok" : ""}`}>{ai.llms ? <CircleCheck /> : <Info />} llms.txt {ai.llms ? "found" : "not found (optional)"}</p>
          </div>
        </div>
      )}
      <ul className="ai-checks">
        {checks.map(c => {
          const I = ICON[c.status];
          return (
            <li key={c.id} className={c.status}>
              <I className="ai-ci" />
              <div><strong>{c.title}</strong><small>{c.value}</small>{c.status !== "pass" && <p>{c.advice}</p>}</div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

// Promo cards that open other tools with this website filled in.
type PromoKey = "generator" | "authority" | "links" | "pages" | "compare" | "pdf" | "audit" | "extension";
export function ToolPromos({ url, which, onAllPages, onCompare, onPdf, pro = true, onUpgrade }: { url: string; which: PromoKey[]; onAllPages?: () => void; onCompare?: () => void; onPdf?: () => void; pro?: boolean; onUpgrade?: () => void }) {
  const router = useRouter();
  let host = url;
  try { host = new URL(url).hostname.replace(/^www\./, ""); } catch { /* keep */ }
  const cards = {
    generator: { icon: Zap, tone: "amber", title: "Generate backlinks for this site", copy: `Submit ${host} to public lookup and SEO pages so Google and Bing find it sooner.`, cta: "Generate backlinks", go: () => router.push(`/generator?url=${encodeURIComponent(url)}`) },
    authority: { icon: Gauge, tone: "purple", title: "Check DA / PA", copy: `See ${host}'s Domain Authority, Page Authority and spam score, and compare it with competitors.`, cta: "Check DA / PA", go: () => { saveToolIntent("authority", { domains: host }); router.push(TOOL_PATHS.authority); } },
    pages: { icon: Sparkles, tone: "green", title: "Audit every page", copy: `Check all pages in ${host}'s sitemap at once and see which ones need work.`, cta: "Audit all pages", go: () => onAllPages?.(), proOnly: true },
    compare: { icon: Columns3, tone: "gold", title: "Compare with your competitors", copy: `Put ${host} next to up to 4 competitors: scores, speed, content and links side by side.`, cta: "Compare sites", go: () => onCompare?.(), proOnly: true },
    pdf: { icon: FileDown, tone: "dark", title: "Branded PDF report", copy: "A client-ready PDF with desktop and mobile screenshots, charts and every fix explained.", cta: "Download PDF", go: () => onPdf?.(), proOnly: true },
    audit: { icon: ScanSearch, tone: "green", title: "Run a full SEO audit", copy: `90+ checks on ${host}: score out of 100, Core Web Vitals, AI readiness and a fix for every issue.`, cta: "Audit this site", go: () => router.push(`${TOOL_PATHS.audit}?url=${encodeURIComponent(url)}`) },
    extension: { icon: Puzzle, tone: "dark", title: "Check any page from your browser", copy: "Our free Chrome extension shows SEO score, fixes, tech stack and DA / PA for whatever page you're on.", cta: "Get the extension", go: () => router.push("/chrome-extension") },
    links: { icon: Link2, tone: "blue", title: "Find broken links", copy: `Check every link on this page: broken, nofollow, internal and external.`, cta: "Check links", go: () => { saveToolIntent("links", { url, checkStatus: true }); router.push(TOOL_PATHS.links); } },
  };
  return (
    <div className={`promo-row n${which.length}`}>
      {which.map(k => {
        const c = cards[k] as (typeof cards)[keyof typeof cards] & { proOnly?: boolean };
        const locked = c.proOnly && !pro;
        return (
          <button type="button" key={k} className={`promo-card ${c.tone}${locked ? " locked" : ""}`} onClick={locked ? onUpgrade : c.go}>
            <span className="promo-ic"><c.icon /></span>
            <span className="promo-text"><strong>{c.title} {locked && <em className="promo-pro"><Crown /> PRO</em>}</strong><small>{c.copy}</small></span>
            <span className="promo-cta">{locked ? <><Crown /> Unlock with Pro</> : c.cta} <ArrowRight /></span>
            <Sparkles className="promo-spark" aria-hidden="true" />
          </button>
        );
      })}
    </div>
  );
}

// ── Last section: the extras from the Chrome extension ──
const PAGE_LABELS: [string, string][] = [["about", "About"], ["contact", "Contact"], ["privacy", "Privacy policy"], ["terms", "Terms"], ["refund", "Refund / returns"], ["shipping", "Shipping"], ["disclaimer", "Disclaimer"], ["cookies", "Cookie policy"], ["faq", "FAQ"], ["blog", "Blog"]];

export function MoreDetails({ url, standardPages, hreflang }: { url: string; standardPages?: Record<string, string>; hreflang?: string[] }) {
  let host = url;
  try { host = new URL(url).hostname; } catch { /* keep */ }
  const enc = encodeURIComponent(url);
  const tools: [string, string, string][] = [
    ["Google index check", `https://www.google.com/search?q=${encodeURIComponent(`site:${url.replace(/^https?:\/\//, "")}`)}`, "google.com"],
    ["Rich Results Test", `https://search.google.com/test/rich-results?url=${enc}`, "search.google.com"],
    ["PageSpeed Insights", `https://pagespeed.web.dev/analysis?url=${enc}`, "pagespeed.web.dev"],
    ["Wayback Machine", `https://web.archive.org/web/*/${url}`, "web.archive.org"],
    ["HTML validator", `https://validator.w3.org/nu/?doc=${enc}`, "w3.org"],
    ["Facebook share preview", `https://developers.facebook.com/tools/debug/?q=${enc}`, "facebook.com"],
    ["Safe Browsing status", `https://transparencyreport.google.com/safe-browsing/search?url=${encodeURIComponent(host)}`, "transparencyreport.google.com"],
    ["Bing Webmaster Tools", "https://www.bing.com/webmasters", "bing.com"],
  ];
  const found = standardPages ? PAGE_LABELS.filter(([k]) => standardPages[k]).length : 0;
  return (
    <div className="audit-card more-card">
      <div className="more-head"><h3>More details</h3><small>Extra checks from our Chrome extension</small></div>
      <div className="more-grid">
        {standardPages && (
          <div>
            <h4>Standard pages <span>{found} of {PAGE_LABELS.length} linked</span></h4>
            <div className="sp-chips">
              {PAGE_LABELS.map(([k, label]) => standardPages[k]
                ? <a key={k} className="sp-chip ok" href={standardPages[k]} target="_blank" rel="noreferrer nofollow"><CircleCheck /> {label}</a>
                : <span key={k} className="sp-chip no"><CircleX /> {label}</span>)}
            </div>
            <p className="more-note">About, Contact, Privacy and Terms pages are trust signals for visitors, Google and payment or ad networks.</p>
            <h4 className="more-sub">Languages (hreflang) <span>{hreflang?.length ? `${hreflang.length} versions` : "not used"}</span></h4>
            <div className="sp-chips">{hreflang?.length ? hreflang.slice(0, 12).map(h => <span key={h} className="sp-chip lang">{h}</span>) : <span className="more-note">Only needed if you have the site in more than one language or country.</span>}</div>
          </div>
        )}
        <div>
          <h4>More tools for this page</h4>
          <div className="more-tools">
            {tools.map(([label, href, site]) => (
              <a key={label} href={href} target="_blank" rel="noreferrer nofollow">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`https://www.google.com/s2/favicons?domain=${site}&sz=64`} alt="" width={18} height={18} />
                {label} <ArrowRight />
              </a>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Engaging "generate" sections ──
export function GenerateBanner({ url }: { url: string }) {
  const router = useRouter();
  let host = url;
  try { host = new URL(url).hostname.replace(/^www\./, ""); } catch { /* keep */ }
  return (
    <div className="gen-banner">
      <div className="gen-copy">
        <span className="gen-badge"><Sparkles /> Next step</span>
        <h3>Your audit is done. Now help Google find {host} faster.</h3>
        <p>Submit your site to public lookup, WHOIS and SEO pages in one click. Every link is shown live, and you can export the list.</p>
        <ol className="gen-steps">
          <li><b>1</b> Your URL is already filled in</li>
          <li><b>2</b> Press start and watch the live log</li>
          <li><b>3</b> Download the CSV of your new links</li>
        </ol>
      </div>
      <div className="gen-cta">
        <div className="gen-stat"><strong>3</strong><small>free backlinks every day</small></div>
        <button type="button" className="gen-btn" onClick={() => router.push(`/generator?url=${encodeURIComponent(url)}`)}><Zap /> Generate backlinks now</button>
        <small className="gen-fine">No credit card · links appear in seconds</small>
      </div>
    </div>
  );
}

export function ExtensionBanner() {
  return (
    <div className="ext-banner">
      <div className="ext-art" aria-hidden="true">
        <span className="ext-ring"><b>97</b><small>%</small></span>
        <span className="ext-chip c1"><CircleCheck /> Indexable</span>
        <span className="ext-chip c2"><Bot /> AI ready</span>
        <span className="ext-chip c3"><Gauge /> DA / PA</span>
      </div>
      <div className="ext-copy">
        <span className="gen-badge light"><Sparkles /> Free Chrome extension</span>
        <h3>Check any page&apos;s SEO in one click, right from your browser.</h3>
        <p>SEO score, fixes, AI readiness, tech stack, page speed and DA/PA for whatever page you&apos;re on. Works on pages behind logins and bot firewalls too.</p>
        <a className="ext-btn" href="/chrome-extension">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/chrome/chrome-original.svg" alt="" width={22} height={22} className="ext-chrome" /> Get the extension
        </a>
      </div>
    </div>
  );
}
