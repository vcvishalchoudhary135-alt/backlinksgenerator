"use client";

// Multi-page modes of the dashboard audit: every page in a sitemap, a pasted URL list, or
// 2–5 websites side by side. The batch counts as one audit; each page then runs the normal audit.
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { CircleAlert, CircleCheck, CircleX, Crown, Download, ExternalLink, Globe, ListTree, LoaderCircle, Plus, RotateCw, ScanSearch, Trash2, Trophy } from "lucide-react";
import { supabase } from "../../lib/supabase";
import { CommonIssues, CompareAreas, ScoreSpread } from "./audit-charts";

export type BatchMode = "pages" | "list" | "compare";
type Status = "pass" | "warn" | "fail" | "info";
// The parts of a single-page report this view uses (same shape as /api/tools/site-audit).
export type PageReport = {
  url: string; finalUrl: string; httpStatus: number; score: number; counts: Record<Status, number>;
  categories: { key: string; name: string; score: number; passed: number; issues: number }[];
  checks: { id: string; category: string; title: string; status: Status; value: string; advice: string; impact: "high" | "medium" | "low" }[];
  page: { title: string; description: string; responseMs: number; bytes: number; words: number; favicon: string; canonical: string | null;
    links: { total: number; internal: number; external: number; nofollow: number }; images: { total: number; missingAlt: number }; schemaTypes: string[] };
};
type Row = { url: string; state: "queued" | "running" | "done" | "error"; report?: PageReport; error?: string };

const LIMITS = { free: { pages: 5, list: 5, compare: 3 }, pro: { pages: 25, list: 25, compare: 5 } };
const tone = (n: number) => (n >= 80 ? "good" : n >= 50 ? "warn" : "bad");
const host = (u: string) => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch { return u; } };
const FIREWALL = /bot firewall/i;
const FIREWALL_SKIP = "Blocked by the site's bot firewall. Try again in a few minutes.";
const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));
const path = (u: string) => { try { const x = new URL(u); return (x.pathname + x.search) || "/"; } catch { return u; } };

async function api<T>(url: string, body: { batch?: string } & Record<string, unknown>): Promise<T> {
  const token = (await supabase.auth.getSession()).data.session?.access_token;
  const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(body.batch ? { "x-audit-batch": body.batch } : {}) }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error || `Request failed (${res.status}).`), { status: res.status, retryAfter: Number(res.headers.get("Retry-After")) || 0 });
  return data as T;
}

export default function AuditModes({ mode, active = true, onRan, onNew, onUpgrade, pro, signedIn, initialUrl, onOpen, onPaywall, onNeedSignIn }: {
  mode: BatchMode; active?: boolean; onRan?: () => void; onNew?: () => void; onUpgrade?: () => void; pro: boolean; signedIn: boolean; initialUrl: string;
  onOpen: (report: PageReport) => void; onPaywall: (message: string) => void; onNeedSignIn: () => void;
}) {
  const [site, setSite] = useState(initialUrl);
  const [list, setList] = useState("");
  const [sites, setSites] = useState<string[]>([initialUrl, ""]);
  const [rows, setRows] = useState<Row[]>([]);
  // Finished results stay for this tab (refresh-safe) until a new run or "New audit".
  const key = `lp-audit-batch-${mode}`;
  // When this mode is opened with a site (e.g. "Audit all pages"), fill it in.
  useEffect(() => { if (active && initialUrl) { setSite(v => v || initialUrl); setSites(v => (v[0] ? v : [initialUrl, ...v.slice(1)])); } }, [active, initialUrl]);
  useEffect(() => {
    try { const saved = JSON.parse(sessionStorage.getItem(key) || "null") as Row[] | null; if (saved?.length) { setRows(saved); onRan?.(); } } catch { /* ignore */ }
  }, []);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const limit = LIMITS[pro ? "pro" : "free"][mode];
  // Results go full width below the hero (the page gives us #am-results); the form stays in the hero.
  const [target, setTarget] = useState<HTMLElement | null>(null);
  useEffect(() => { setTarget(active ? document.getElementById("am-results") : null); }, [active]);

  const [pass, setPass] = useState("");
  const [waitNote, setWaitNote] = useState("");
  useEffect(() => { try { setPass(sessionStorage.getItem(`${key}-pass`) || ""); } catch { /* ignore */ } }, []);

  // Checks the queued pages. Pages of one site go one at a time with a short gap, so the site's
  // firewall doesn't take us for an attack; compare mode (different sites) runs 3 at once.
  // If a firewall challenges us, wait and retry (a few times per run), then skip the rest.
  async function checkAll(queue: Row[], token: string, only?: number[]) {
    const sameSite = mode !== "compare";
    const todo = only ?? queue.map((_, i) => i);
    let next = 0, waits = 0, stopped = false;
    const worker = async () => {
      while (next < todo.length) {
        const i = todo[next++];
        if (stopped) { queue[i] = { url: queue[i].url, state: "error", error: FIREWALL_SKIP }; setRows([...queue]); continue; }
        queue[i] = { url: queue[i].url, state: "running" }; setRows([...queue]);
        for (;;) {
          try { queue[i] = { ...queue[i], state: "done", report: await api<PageReport>("/api/tools/site-audit", { url: queue[i].url, batch: token }) }; break; }
          catch (cause) {
            const message = (cause as Error).message;
            const { status, retryAfter = 0 } = cause as { status?: number; retryAfter?: number };
            // Our own rate limit: wait as long as it says (if that's reasonable), then carry on.
            if (status === 429 && retryAfter > 0 && retryAfter <= 300 && waits < 5) {
              waits++;
              setWaitNote(`Pausing ${retryAfter} seconds to stay within the checking limit, then carrying on…`);
              await wait(retryAfter * 1_000 + 500);
              setWaitNote("");
              continue;
            }
            const firewall = FIREWALL.test(message);
            if (firewall && waits < 3) {
              waits++;
              setWaitNote(`${host(queue[i].url)}'s firewall asked us to slow down. Waiting 35 seconds, then carrying on…`);
              await wait(35_000);
              setWaitNote("");
              continue;
            }
            if (firewall) stopped = true;
            queue[i] = { ...queue[i], state: "error", error: firewall ? FIREWALL_SKIP : message };
            break;
          }
        }
        setRows([...queue]);
        if (sameSite && next < todo.length && !stopped) await wait(1_200);
      }
    };
    await Promise.all(Array.from({ length: sameSite ? 1 : 3 }, worker));
    try { sessionStorage.setItem(key, JSON.stringify(queue)); } catch { /* too big or blocked */ }
  }

  async function retryFailed() {
    const queue = [...rows];
    const failed = queue.map((r, i) => (r.state === "error" ? i : -1)).filter(i => i >= 0);
    if (!failed.length || !pass) return;
    setBusy(true); setError("");
    for (const i of failed) queue[i] = { url: queue[i].url, state: "queued" };
    setRows([...queue]);
    try { await checkAll(queue, pass, failed); } finally { setBusy(false); }
  }

  async function run(event?: React.FormEvent) {
    event?.preventDefault();
    if (!signedIn) return onNeedSignIn();
    setError(""); setNote(""); setRows([]); setBusy(true);
    try {
      const start = await api<{ urls: string[]; found: number; truncated: boolean; sitemapFound: boolean; token: string }>("/api/tools/site-audit/batch",
        mode === "pages" ? { mode, url: site } : { mode, urls: mode === "list" ? list : sites.filter(s => s.trim()) });
      if (mode === "pages" && !start.sitemapFound) setNote("No sitemap found, so only the page you entered is checked. Paste more pages in URL list mode.");
      else if (start.truncated) setNote(`Found ${start.found} ${mode === "compare" ? "sites" : "pages"}; checking the first ${start.urls.length}${pro ? "" : " on the free plan (paid plans check up to 25)"}.`);
      const queue: Row[] = start.urls.map(url => ({ url, state: "queued" }));
      setRows(queue);
      setPass(start.token);
      try { sessionStorage.setItem(`${key}-pass`, start.token); } catch { /* ignore */ }
      onRan?.();
      await checkAll(queue, start.token);
    } catch (cause) {
      const status = (cause as { status?: number }).status;
      if (status === 402) onPaywall((cause as Error).message);
      else if (status === 401) onNeedSignIn();
      else setError((cause as Error).message);
    } finally { setBusy(false); }
  }

  const done = rows.filter(r => r.report);
  const avg = done.length ? Math.round(done.reduce((s, r) => s + r.report!.score, 0) / done.length) : 0;
  const progress = rows.length ? Math.round((rows.filter(r => r.state === "done" || r.state === "error").length / rows.length) * 100) : 0;

  function csv() {
    const cell = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const head = ["URL", "Status", "SEO score", "Failed", "Warnings", "Title", "Title length", "Description length", "Words", "Response ms", "Top issue"];
    const lines = rows.map(r => { const p = r.report; return [r.url, p?.httpStatus ?? r.error ?? "", p?.score ?? "", p?.counts.fail ?? "", p?.counts.warn ?? "", p?.page.title ?? "", p?.page.title.length ?? "", p?.page.description.length ?? "", p?.page.words ?? "", p?.page.responseMs ?? "", p?.checks.find(c => c.status === "fail")?.title ?? ""].map(cell).join(","); });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob(["﻿" + [head.map(cell).join(","), ...lines].join("\r\n")], { type: "text/csv" }));
    a.download = `seo-${mode}-${host(rows[0]?.url || "audit")}.csv`; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }

  if (!pro && !rows.length) {
    const what = mode === "pages" ? "every page in your sitemap" : mode === "list" ? "your own list of up to 25 URLs" : "up to 5 websites side by side";
    return (
      <div className="audit-form am-locked">
        <span className="am-lock-ic"><Crown /></span>
        <div>
          <strong>{mode === "pages" ? "All pages (sitemap)" : mode === "list" ? "URL list" : "Compare sites"} is a paid feature</strong>
          <p>Audit {what} in one run, with charts, a results table and CSV export. Single page audits stay free.</p>
        </div>
        <button type="button" className="button button-gold" onClick={onUpgrade}><Crown /> See paid plans</button>
      </div>
    );
  }
  return (
    <div className="am">
      <form className="audit-form am-form" onSubmit={run}>
        {mode === "pages" && (
          <label className="audit-input"><Globe /><input value={site} onChange={e => setSite(e.target.value)} required placeholder="yourwebsite.com or yourwebsite.com/sitemap.xml" aria-label="Website or sitemap URL" /></label>
        )}
        {mode === "list" && (
          <textarea className="am-textarea" value={list} onChange={e => setList(e.target.value)} required rows={5} placeholder={"https://yourwebsite.com/\nhttps://yourwebsite.com/pricing\nhttps://yourwebsite.com/blog/post"} aria-label="URLs, one per line" />
        )}
        {mode === "compare" && (
          <div className="am-sites">
            {sites.map((s, i) => (
              <div className="am-site-row" key={i}>
                <span className="am-site-num">{i + 1}</span>
                <label className="audit-input"><Globe /><input value={s} onChange={e => setSites(list => list.map((x, j) => (j === i ? e.target.value : x)))} placeholder={i === 0 ? "yourwebsite.com" : "competitor.com"} aria-label={`Website ${i + 1}`} /></label>
                {sites.length > 2 && <button type="button" className="am-icon-btn" onClick={() => setSites(list => list.filter((_, j) => j !== i))} aria-label="Remove"><Trash2 /></button>}
              </div>
            ))}
            {sites.length < limit && <button type="button" className="am-add" onClick={() => setSites(list => [...list, ""])}><Plus /> Add a website</button>}
          </div>
        )}
        <div className="am-actions">
          <button className="button button-primary button-large" disabled={busy}>{busy ? <><LoaderCircle className="spin" /> Checking…</> : <><ScanSearch /> {mode === "compare" ? "Compare websites" : mode === "pages" ? "Check all pages" : "Check these pages"}</>}</button>
          <span className={`am-limit ${pro ? "pro" : ""}`}>{pro ? <><Crown /> Up to {limit} {mode === "compare" ? "sites" : "pages"}</> : <>Paid feature</>}</span>
        </div>
        {error && <div className="form-message">{error}</div>}
        {note && <div className="am-note"><CircleAlert /> {note}</div>}
      </form>

      {(() => { const out = <div className="am am-out">
      {rows.length > 0 && (
        <div className="am-progress"><i style={{ width: `${progress}%` }} /><span>{waitNote || (progress < 100 ? `Checking ${rows.filter(r => r.state === "done" || r.state === "error").length + 1} of ${rows.length}…` : `Done: ${rows.length} ${mode === "compare" ? "sites" : "pages"} checked`)}</span></div>
      )}

      {mode !== "compare" && rows.length > 0 && (
        <>
          <div className="am-stats">
            <div className={`am-stat ${tone(avg)}`}><small>Average SEO score</small><b>{done.length ? avg : "–"}</b></div>
            <div className="am-stat"><small>Pages checked</small><b>{done.length}/{rows.length}</b></div>
            <div className={`am-stat ${done.some(r => r.report!.httpStatus >= 400) || rows.some(r => r.state === "error") ? "bad" : "good"}`}><small>Errors</small><b>{done.filter(r => r.report!.httpStatus >= 400).length + rows.filter(r => r.state === "error").length}</b></div>
            <div className={`am-stat ${done.some(r => !r.report!.page.description) ? "warn" : "good"}`}><small>Missing description</small><b>{done.filter(r => !r.report!.page.description).length}</b></div>
            <div className={`am-stat ${done.some(r => r.report!.counts.fail) ? "bad" : "good"}`}><small>Failed checks</small><b>{done.reduce((s, r) => s + r.report!.counts.fail, 0)}</b></div>
          </div>
          {done.length > 0 && (
            <div className="ch-row two">
              <ScoreSpread scores={done.map(r => r.report!.score)} />
              <CommonIssues reports={done.map(r => r.report!)} />
            </div>
          )}
          <div className="am-card">
            <div className="am-card-head"><h3><ListTree /> Pages</h3><span className="am-head-btns">{pass && !busy && rows.some(r => r.state === "error") && <button type="button" className="button button-secondary" onClick={retryFailed}><RotateCw /> Retry failed pages</button>}<button type="button" className="button button-secondary" onClick={csv} disabled={!done.length}><Download /> CSV</button>{onNew && <button type="button" className="button button-secondary" onClick={onNew}>New audit</button>}</span></div>
            <div className="tool-table-wrap">
              <table className="tool-table am-table">
                <thead><tr><th>Page</th><th>Status</th><th>SEO</th><th>Issues</th><th>Title</th><th>Description</th><th>Words</th><th>Speed</th><th /></tr></thead>
                <tbody>
                  {[...rows].sort((a, b) => (a.report?.score ?? 999) - (b.report?.score ?? 999)).map(r => {
                    const p = r.report;
                    return (
                      <tr key={r.url}>
                        <td className="am-url"><a href={r.url} target="_blank" rel="noreferrer nofollow">{path(r.url)} <ExternalLink /></a>{p?.page.title && <small>{p.page.title}</small>}{r.state === "error" && <small className="am-err">{r.error}</small>}</td>
                        <td>{p ? <span className={`am-badge ${p.httpStatus < 300 ? "good" : p.httpStatus < 400 ? "warn" : "bad"}`}>{p.httpStatus}</span> : r.state === "error" ? <span className="am-badge bad" title={r.error}>Error</span> : <LoaderCircle className={r.state === "running" ? "spin am-wait" : "am-wait"} />}</td>
                        <td>{p && <span className={`am-score ${tone(p.score)}`}>{p.score}</span>}</td>
                        <td>{p && <span className="am-issues">{p.counts.fail > 0 && <b className="bad"><CircleX /> {p.counts.fail}</b>}{p.counts.warn > 0 && <b className="warn"><CircleAlert /> {p.counts.warn}</b>}{!p.counts.fail && !p.counts.warn && <b className="good"><CircleCheck /> 0</b>}</span>}</td>
                        <td>{p && <span className={`am-len ${!p.page.title ? "bad" : p.page.title.length < 30 || p.page.title.length > 60 ? "warn" : "good"}`}>{p.page.title.length}</span>}</td>
                        <td>{p && <span className={`am-len ${!p.page.description ? "bad" : p.page.description.length < 70 || p.page.description.length > 160 ? "warn" : "good"}`}>{p.page.description.length}</span>}</td>
                        <td>{p?.page.words.toLocaleString("en-IN")}</td>
                        <td>{p && <span className={`am-len ${p.page.responseMs < 800 ? "good" : p.page.responseMs < 2000 ? "warn" : "bad"}`}>{p.page.responseMs} ms</span>}</td>
                        <td>{p && <button type="button" className="button button-secondary am-open" onClick={() => onOpen(p)}>Full report</button>}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {mode === "compare" && rows.length > 0 && <Compare rows={rows} onOpen={onOpen} onNew={onNew} />}
      </div>; return !active ? null : target ? createPortal(out, target) : out; })()}
    </div>
  );
}

function Compare({ rows, onOpen, onNew }: { rows: Row[]; onOpen: (r: PageReport) => void; onNew?: () => void }) {
  const reps = rows.map(r => r.report);
  const best = (vals: (number | null)[], high = true) => { const v = vals.filter((x): x is number => x !== null); return v.length ? (high ? Math.max(...v) : Math.min(...v)) : null; };
  const metric = (label: string, get: (p: PageReport) => number | null, opts: { high?: boolean; fmt?: (n: number) => string; tone?: (n: number) => string } = {}) => {
    const vals = reps.map(p => (p ? get(p) : null));
    const top = best(vals, opts.high ?? true);
    return (
      <tr key={label}><th>{label}</th>{vals.map((v, i) => <td key={i} className={v !== null && v === top && vals.filter(x => x !== null).length > 1 ? "am-best" : ""}>{v === null ? (rows[i].state === "error" ? "–" : <LoaderCircle className="spin am-wait" />) : <span className={opts.tone ? `am-len ${opts.tone(v)}` : ""}>{opts.fmt ? opts.fmt(v) : v}</span>}{v !== null && v === top && vals.filter(x => x !== null).length > 1 && <Trophy className="am-trophy" />}</td>)}</tr>
    );
  };
  const cats = reps.find(Boolean)?.categories ?? [];
  const ready = rows.map((r, i) => ({ name: host(r.url), report: reps[i] })).filter(x => x.report);
  return (
    <>
    {ready.length >= 2 && <CompareAreas sites={ready.map(x => ({ name: x.name, score: x.report!.score, categories: x.report!.categories }))} />}
    <div className="am-card am-compare">
      {onNew && <div className="am-card-head"><h3>Comparison</h3><button type="button" className="button button-secondary" onClick={onNew}>New audit</button></div>}
      <div className="tool-table-wrap">
        <table className="tool-table">
          <thead>
            <tr><th />{rows.map((r, i) => (
              <th key={r.url} className="am-col">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`https://www.google.com/s2/favicons?domain=${host(r.url)}&sz=64`} alt="" width={22} height={22} />
                <strong>{host(r.url)}</strong>
                {reps[i] ? <span className={`am-big ${tone(reps[i]!.score)}`}>{reps[i]!.score}<small>/100</small></span> : r.state === "error" ? <small className="am-err">{r.error}</small> : <LoaderCircle className="spin am-wait" />}
              </th>
            ))}</tr>
          </thead>
          <tbody>
            {metric("SEO score", p => p.score, { tone })}
            {cats.map(c => metric(c.name, p => p.categories.find(x => x.key === c.key)?.score ?? null, { tone }))}
            {metric("Failed checks", p => p.counts.fail, { high: false })}
            {metric("Response time", p => p.page.responseMs, { high: false, fmt: n => `${n} ms` })}
            {metric("Words on page", p => p.page.words, { fmt: n => n.toLocaleString("en-IN") })}
            {metric("Internal links", p => p.page.links.internal)}
            {metric("Images without alt", p => p.page.images.missingAlt, { high: false })}
            {metric("Schema types", p => p.page.schemaTypes.length)}
            {metric("Title length", p => p.page.title.length, { tone: n => (!n ? "bad" : n < 30 || n > 60 ? "warn" : "good") })}
            {metric("Description length", p => p.page.description.length, { tone: n => (!n ? "bad" : n < 70 || n > 160 ? "warn" : "good") })}
            <tr><th /> {reps.map((p, i) => <td key={i}>{p && <button type="button" className="button button-secondary am-open" onClick={() => onOpen(p)}>Full report</button>}</td>)}</tr>
          </tbody>
        </table>
      </div>
    </div>
    </>
  );
}
