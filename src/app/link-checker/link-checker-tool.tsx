"use client";

import { FormEvent, useState } from "react";
import { AlertTriangle, Check, Copy, Download, ExternalLink, Link2, LoaderCircle, Search, X } from "lucide-react";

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

export default function LinkCheckerTool() {
  const [url, setUrl] = useState("");
  const [checkStatus, setCheckStatus] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [report, setReport] = useState<Report | null>(null);
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");

  async function submit(event: FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/tools/link-check", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ url, checkStatus }) });
      const data = await res.json().catch(() => ({ error: "The server sent an unexpected response." }));
      if (!res.ok) throw new Error(data.error || `Request failed (${res.status}).`);
      setReport(data);
      setFilter("all");
      setQuery("");
    } catch (cause) {
      setError((cause as Error).message);
    } finally {
      setLoading(false);
    }
  }

  const q = query.trim().toLowerCase();
  const shown = report?.links.filter(link => matches[filter](link) && (!q || link.href.toLowerCase().includes(q) || link.text.toLowerCase().includes(q))) ?? [];
  const s = report?.summary;

  return (
    <div className="tool-app">
      <form className="tool-form" onSubmit={submit}>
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
      {error && <div className="form-message">{error}</div>}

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
    </div>
  );
}
