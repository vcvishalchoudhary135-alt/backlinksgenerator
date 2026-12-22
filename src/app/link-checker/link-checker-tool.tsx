"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { takeToolIntent, TOOL_PATHS } from "../../lib/tool-intent";
import { api } from "../../lib/supabase";
import { ResultLock, SignInGate, UpgradeModal, useAuth, useOnboardingPending } from "../routes";
import { AlertTriangle, Check, CheckCircle2, Copy, Download, ExternalLink, Link2, LoaderCircle, Search, ShieldCheck, Unlink, X } from "lucide-react";

type Link = { href: string; text: string; type: "internal" | "external"; rel: string[]; follow: boolean; status?: number | null };
type Report = {
  url: string;
  finalUrl: string;
  httpStatus: number;
  title: string;
  canonical: string | null;
  robots: string | null;
  pageNofollow: boolean;
  truncated: boolean;
  statusChecked: number;
  summary: { total: number; internal: number; external: number; dofollow: number; nofollow: number; externalDofollow: number; broken: number; unverified: number; uniqueExternalDomains: number; skipped: number };
  links: Link[];
};

const FILTERS = [
  ["all", "All"],
  ["internal", "Internal"],
  ["external", "External"],
  ["dofollow", "Dofollow"],
  ["nofollow", "Nofollow"],
  ["broken", "Broken"],
] as const;
type Filter = (typeof FILTERS)[number][0];

// Must match the API: 404, 410 and 5xx are broken; blocks and timeouts are only unverified.
const isBroken = (link: Link) => typeof link.status === "number" && (link.status === 404 || link.status === 410 || link.status >= 500);
const isUnverified = (link: Link) => link.status === null || (typeof link.status === "number" && link.status >= 400 && !isBroken(link));
const matches: Record<Filter, (link: Link) => boolean> = {
  all: () => true,
  internal: link => link.type === "internal",
  external: link => link.type === "external",
  dofollow: link => link.follow,
  nofollow: link => !link.follow,
  broken: isBroken,
};

function followLabel(link: Link) {
  if (link.follow) return "Dofollow";
  const kind = link.rel.find(r => r === "sponsored" || r === "ugc" || r === "nofollow");
  return kind ? kind[0].toUpperCase() + kind.slice(1) : "Nofollow (page)";
}

function download(report: Report) {
  const cell = (value: string) => `"${value.replace(/"/g, '""')}"`;
  const csv = ["url,anchor_text,type,follow,rel,status", ...report.links.map(l =>
    [cell(l.href), cell(l.text), l.type, l.follow ? "dofollow" : "nofollow", l.rel.join(" "), l.status === undefined ? "" : l.status ?? "error"].join(","),
  )].join("\n");
  const anchor = document.createElement("a");
  anchor.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
  anchor.download = `links-${new URL(report.finalUrl).hostname}.csv`;
  anchor.click();
  URL.revokeObjectURL(anchor.href);
}

// mode "form": the public page; submitting opens the dashboard tool, which runs the check.
// Sample result for the banner (clearly labelled), in the Website audit's card style.
function LinksPreview() {
  const rows = [["Internal links", 82, "strong"], ["External links", 42, "strong"], ["Nofollow", 18, "fair"], ["Broken", 3, "weak"]] as const;
  const r = 52, c = 2 * Math.PI * r;
  return (
    <div className="audit-hero-visual" aria-hidden="true">
      <div className="audit-hero-visual-top"><span><Link2 /> example.com/blog</span><em>Sample report</em></div>
      <div className="audit-hero-visual-score">
        <svg className="audit-ring strong" width={116} height={116} viewBox="0 0 120 120">
          <circle cx="60" cy="60" r={r} className="track" />
          <circle cx="60" cy="60" r={r} className="fill" strokeDasharray={c} strokeDashoffset={c * (1 - 121 / 124)} />
          <text x="60" y="62" textAnchor="middle" className="num">124</text>
          <text x="60" y="80" textAnchor="middle" className="of">links</text>
        </svg>
        <div><strong>3 broken links</strong><small>121 working · 18 nofollow</small><div className="audit-stack"><i className="pass" style={{ width: "83%" }} /><i className="warn" style={{ width: "15%" }} /><i className="fail" style={{ width: "2%" }} /></div></div>
      </div>
      <div className="audit-bars static">
        {rows.map(([name, value, tone]) => (
          <div className={`audit-bar-row ${tone}`} key={name}>
            <span className="audit-bar-name">{name}</span>
            <span className="audit-bar-track"><i style={{ width: `${Math.max(4, (value / 124) * 100)}%` }} /></span>
            <span className="audit-bar-value">{value}</span>
          </div>
        ))}
      </div>
      <div className="audit-hero-visual-pdf"><Download /> Every link with anchor text, exported to CSV <span>CSV</span></div>
    </div>
  );
}

const toolLink = (url: string, broken: boolean) => `${TOOL_PATHS.links}?url=${encodeURIComponent(url)}${broken ? "&broken=1" : ""}`;
const GATE_PERKS: [ReactNode, string, string][] = [
  [<Link2 key="l" />, "Every link on the page", "Internal, external, dofollow and nofollow"],
  [<Unlink key="u" />, "Broken links found", "Up to 150 links checked one by one"],
  [<Download key="d" />, "Export to CSV", "Download the full list as a spreadsheet"],
];

// hero: inside the dashboard, the form sits in a purple banner like the Website audit's,
// with a sample result card beside it.
export default function LinkCheckerTool({ mode = "full", hero = false }: { mode?: "form" | "full"; hero?: boolean }) {
  const router = useRouter();
  const [url, setUrl] = useState("");
  const [checkStatus, setCheckStatus] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [report, setReport] = useState<Report | null>(null);
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");

  // Dashboard: run what was entered on the public page (/tools/links?url=...&broken=1), or sent from
  // another tool. Signed-out visitors see the sign-in popup first; new accounts finish onboarding,
  // then the check runs. Free accounts get 3 checks a day, then the upgrade popup.
  const { session, loading: authLoading } = useAuth();
  const onboarding = useOnboardingPending();
  const [signInNext, setSignInNext] = useState("");
  const [upgrade, setUpgrade] = useState("");
  const linkTarget = useRef<{ url: string; broken: boolean } | null>(null);
  const started = useRef(false);
  useEffect(() => {
    if (mode !== "full" || authLoading) return;
    if (!linkTarget.current) {
      const params = new URLSearchParams(window.location.search);
      const intent = takeToolIntent<{ url: string; checkStatus: boolean }>("links");
      const fromLink = (params.get("url")?.trim() || "").slice(0, 2048);
      linkTarget.current = fromLink ? { url: fromLink, broken: params.get("broken") === "1" } : { url: intent?.url ?? "", broken: !!intent?.checkStatus };
      if (linkTarget.current.url) { setUrl(linkTarget.current.url); setCheckStatus(linkTarget.current.broken); }
    }
    const target = linkTarget.current;
    if (!target.url || started.current) return;
    if (!session) { setSignInNext(toolLink(target.url, target.broken)); return; }
    if (onboarding) return;
    started.current = true;
    setSignInNext("");
    run(target.url, target.broken);
  }, [mode, authLoading, session, onboarding]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    // Public page: the check runs in the dashboard.
    const next = toolLink(url.trim(), checkStatus);
    if (mode === "form") { setLoading(true); router.push(next); return; }
    if (!session) { setSignInNext(next); return; }
    run(url, checkStatus);
  }

  async function run(target: string, withStatus: boolean) {
    setLoading(true);
    setError("");
    try {
      setReport(await api<Report>("/tools/link-check", { method: "POST", body: JSON.stringify({ url: target, checkStatus: withStatus }) }));
      setFilter("all");
      setQuery("");
    } catch (cause) {
      const { status, message } = cause as Error & { status?: number };
      if (status === 401) setSignInNext(toolLink(target.trim(), withStatus));
      else if (status === 402) setUpgrade(message);
      else setError(message);
    } finally {
      setLoading(false);
    }
  }

  const q = query.trim().toLowerCase();
  const shown = report?.links.filter(link => matches[filter](link) && (!q || link.href.toLowerCase().includes(q) || link.text.toLowerCase().includes(q))) ?? [];
  const s = report?.summary;

  const form = (
      <form className={hero ? "audit-form tool-hero-form links-hero-form" : "tool-form"} onSubmit={submit}>
        <label className="tool-input">
          <Link2 />
          <input value={url} onChange={e => setUrl(e.target.value)} required inputMode="url" placeholder="https://example.com/page" aria-label="Page URL" />
        </label>
        <button className="button button-primary button-large" disabled={loading}>{loading ? <><LoaderCircle className="spin" /> Checking…</> : <><Search /> Check links</>}</button>
        <label className="tool-check">
          <input type="checkbox" checked={checkStatus} onChange={e => setCheckStatus(e.target.checked)} />
          Also find broken links (slower, checks up to 150 links)
        </label>
      </form>
  );
  const results = (
    <>
      {report && s && (
        <section className="tool-results">
          <div className="tool-page-info">
            <div>
              <strong>{report.title || "Untitled page"}</strong>
              <a href={report.finalUrl} target="_blank" rel="noreferrer nofollow">{report.finalUrl} <ExternalLink /></a>
            </div>
            <span className={`tool-tag ${report.httpStatus < 400 ? "ok" : "bad"}`}>HTTP {report.httpStatus}</span>
          </div>
          {report.pageNofollow && <div className="tool-note warn"><AlertTriangle /> This page has a robots “nofollow” rule ({report.robots}), so search engines treat every link on it as nofollow.</div>}
          {report.truncated && <div className="tool-note"><AlertTriangle /> Only the first 1,000 links are shown.</div>}

          <div className="tool-stats">
            <div><span>Total links</span><strong>{s.total}</strong></div>
            <div><span>Internal</span><strong>{s.internal}</strong></div>
            <div><span>External</span><strong>{s.external}</strong><small>{s.uniqueExternalDomains} domains</small></div>
            <div><span>Dofollow</span><strong>{s.dofollow}</strong><small>{s.externalDofollow} external</small></div>
            <div><span>Nofollow</span><strong>{s.nofollow}</strong></div>
            {report.statusChecked > 0 && <div className={s.broken ? "bad" : "ok"}><span>Broken</span><strong>{s.broken}</strong><small>of {report.statusChecked} checked</small></div>}
            {report.statusChecked > 0 && s.unverified > 0 && <div><span>Couldn’t verify</span><strong>{s.unverified}</strong><small>blocked or timed out</small></div>}
          </div>

          <div className="tool-toolbar">
            <div className="tool-filters" role="tablist">
              {FILTERS.filter(([key]) => key !== "broken" || report.statusChecked > 0).map(([key, label]) => (
                <button type="button" role="tab" aria-selected={filter === key} className={filter === key ? "active" : ""} key={key} onClick={() => setFilter(key)}>
                  {label} <span>{report.links.filter(matches[key]).length}</span>
                </button>
              ))}
            </div>
            <div className="tool-actions">
              <label className="tool-search"><Search /><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search links…" aria-label="Search links" /></label>
              <button type="button" className="button button-secondary" onClick={() => navigator.clipboard.writeText(shown.map(l => l.href).join("\n"))}><Copy /> Copy</button>
              <button type="button" className="button button-secondary" onClick={() => download(report)}><Download /> CSV</button>
            </div>
          </div>

          <div className="tool-table-wrap">
            <table className="tool-table">
              <thead><tr><th>#</th><th>Link & anchor text</th><th>Type</th><th>Follow</th>{report.statusChecked > 0 && <th>Status</th>}</tr></thead>
              <tbody>
                {shown.map((link, i) => (
                  <tr key={`${link.href}-${i}`}>
                    <td className="num">{i + 1}</td>
                    <td className="link-cell">
                      <a href={link.href} target="_blank" rel="noreferrer nofollow">{link.href}</a>
                      <small>{link.text || <em>No anchor text</em>}</small>
                    </td>
                    <td><span className={`tool-tag ${link.type}`}>{link.type === "internal" ? "Internal" : "External"}</span></td>
                    <td><span className={`tool-tag ${link.follow ? "ok" : "muted"}`}>{followLabel(link)}</span></td>
                    {report.statusChecked > 0 && <td>{link.status === undefined ? "–"
                      : isBroken(link) ? <span className="tool-tag bad"><X /> {link.status}</span>
                      : isUnverified(link) ? <span className="tool-tag muted" title="The site blocked the check, timed out or uses a non-standard port">{link.status ?? "No answer"}</span>
                      : <span className="tool-tag ok"><Check /> {link.status}</span>}</td>}
                  </tr>
                ))}
                {!shown.length && <tr><td colSpan={5} className="tool-empty">No links match this filter.</td></tr>}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </>
  );

  if (hero) {
    return (
      <>
        <section className="audit-hero tool-hero">
          <div className="audit-hero-glow" />
          <div className="container audit-hero-grid">
            <div className="audit-hero-copy">
              <span className="eyebrow"><Unlink /> FREE SEO TOOL</span>
              <h1>Broken Link Checker: <span>every link</span> on a page.</h1>
              <p>See every internal and external link on a page, which are dofollow or nofollow, their anchor text, and which ones are broken or redirected. Paste any page URL and get the full list in seconds, ready to fix or export as CSV.</p>
              {form}
              {error && <div className="form-message">{error}</div>}
              <ul className="audit-hero-proof">
                <li><CheckCircle2 /> Up to 1,000 links per page</li>
                <li><Unlink /> Broken and redirected links</li>
                <li><ShieldCheck /> Dofollow vs nofollow</li>
                <li><Download /> CSV export</li>
              </ul>
            </div>
            <LinksPreview />
          </div>
        </section>
        {report && s && <ResultLock next={toolLink(url.trim(), checkStatus)} site={report.finalUrl} perks={GATE_PERKS}><div className="panel ws-tool-panel"><div className="tool-app">{results}</div></div></ResultLock>}
        {upgrade && <UpgradeModal title="Unlimited link checks" copy={`${upgrade} Every paid plan checks links without a daily limit.`} onClose={() => setUpgrade("")} />}
        {signInNext && !session && <SignInGate title="Sign in to check links" copy="Create your free account. Your check then starts right here, with 3 free checks a day." site={url} perks={GATE_PERKS} ready="Ready to check" next={signInNext} onClose={() => setSignInNext("")} />}
      </>
    );
  }

  return (
    <div className="tool-app">
      {form}
      {error && <div className="form-message">{error}</div>}

      {results}
    </div>
  );
}
