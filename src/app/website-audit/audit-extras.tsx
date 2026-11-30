"use client";

// AI search section and tool promo cards for the Website Audit results.
import { useRouter } from "next/navigation";
import { ArrowRight, Bot, CircleAlert, CircleCheck, CircleX, Gauge, Info, Link2, Sparkles, Zap } from "lucide-react";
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
export function ToolPromos({ url, which, onAllPages }: { url: string; which: ("generator" | "authority" | "links" | "pages")[]; onAllPages?: () => void }) {
  const router = useRouter();
  let host = url;
  try { host = new URL(url).hostname.replace(/^www\./, ""); } catch { /* keep */ }
  const cards = {
    generator: { icon: Zap, tone: "amber", title: "Generate backlinks for this site", copy: `Submit ${host} to public lookup and SEO pages so Google and Bing find it sooner.`, cta: "Generate backlinks", go: () => router.push(`/generator?url=${encodeURIComponent(url)}`) },
    authority: { icon: Gauge, tone: "purple", title: "Check DA / PA", copy: `See ${host}'s Domain Authority, Page Authority and spam score, and compare it with competitors.`, cta: "Check DA / PA", go: () => { saveToolIntent("authority", { domains: host }); router.push(TOOL_PATHS.authority); } },
    pages: { icon: Sparkles, tone: "green", title: "Audit every page", copy: `Check all pages in ${host}'s sitemap at once and see which ones need work.`, cta: "Audit all pages", go: () => onAllPages?.() },
    links: { icon: Link2, tone: "blue", title: "Find broken links", copy: `Check every link on this page: broken, nofollow, internal and external.`, cta: "Check links", go: () => { saveToolIntent("links", { url, checkStatus: true }); router.push(TOOL_PATHS.links); } },
  };
  return (
    <div className={`promo-row n${which.length}`}>
      {which.map(k => {
        const c = cards[k];
        return (
          <button type="button" key={k} className={`promo-card ${c.tone}`} onClick={c.go}>
            <span className="promo-ic"><c.icon /></span>
            <span className="promo-text"><strong>{c.title}</strong><small>{c.copy}</small></span>
            <span className="promo-cta">{c.cta} <ArrowRight /></span>
            <Sparkles className="promo-spark" aria-hidden="true" />
          </button>
        );
      })}
    </div>
  );
}
