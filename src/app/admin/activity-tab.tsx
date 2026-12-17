"use client";

import { CircleHelp, Download, LoaderCircle, Search, X } from "lucide-react";
import { useEffect, useState } from "react";
import { EVENT_NAMES, TOOL_EVENTS, toolEventLabel } from "../../lib/activity";
import type { EventKind } from "../../lib/activity";
import { adminApi } from "../../lib/supabase";

type ActivityEvent = { id: number; user_id: string | null; email: string | null; kind: EventKind; detail: string; amount: number | null; currency: string | null; device: string | null; created_at: string };
type ActivityPage = { ready: boolean; events: ActivityEvent[]; total: number; page: number; size: number; counts: Partial<Record<EventKind, number>> };
type Helpers = {
  money: (value: number, currency: string) => string;
  relative: (iso: string) => string;
  downloadCsv: (name: string, rows: Record<string, string | number>[]) => void;
};

// A tool use is shown by the tool's own name, with only the website left in the detail.
function describe(e: ActivityEvent) {
  const tool = e.kind === "tool" ? TOOL_EVENTS.find(name => e.detail.startsWith(name)) : undefined;
  return tool ? { name: toolEventLabel(tool), detail: e.detail.slice(tool.length).replace(/^ · /, "") } : { name: EVENT_NAMES[e.kind] ?? e.kind, detail: e.detail };
}

// The activity log: filter by kind, search by email or text, or open one person's timeline.
export default function ActivityTab({ days, money, relative, downloadCsv }: { days: number } & Helpers) {
  const [data, setData] = useState<ActivityPage | null>(null);
  const [error, setError] = useState("");
  const [kind, setKind] = useState("");
  const [query, setQuery] = useState("");
  const [person, setPerson] = useState<{ id: string; email: string } | null>(null);
  const [page, setPage] = useState(0);
  useEffect(() => setPage(0), [days, kind, query, person]);

  useEffect(() => {
    let current = true;
    const load = () => adminApi<ActivityPage>(`/admin/activity?${new URLSearchParams({ days: String(days), ...(kind.startsWith("tool:") ? { tool: kind.slice(5) } : { kind }), q: query, user: person?.id ?? "", page: String(page) })}`)
      .then(result => { if (current) { setData(result); setError(""); } })
      .catch(cause => { if (current) setError(cause instanceof Error ? cause.message : "Could not load the activity log."); });
    const wait = setTimeout(load, 250); // while typing in the search box
    // The first page keeps itself up to date while the tab is open.
    const timer = setInterval(() => { if (page === 0 && !document.hidden) load(); }, 30_000);
    return () => { current = false; clearTimeout(wait); clearInterval(timer); };
  }, [days, kind, query, person, page]);

  if (error && !data) return <div className="ad-error"><CircleHelp /> {error}</div>;
  if (!data) return <div className="ad-center"><LoaderCircle className="spin" /> Loading activity…</div>;
  if (!data.ready) return <div className="ad-notice"><CircleHelp /> The activity log needs its migration. Run <code>supabase/migrations/20261217000000_linkpulse_activity.sql</code> in the Supabase SQL editor.</div>;

  const pages = Math.max(1, Math.ceil(data.total / data.size));
  const rows = data.events.map(e => ({ time: e.created_at, event: describe(e).name, user: e.email ?? "", detail: describe(e).detail, amount: e.amount === null ? "" : e.amount / 100, device: e.device ?? "" }));
  return (
    <section className="ad-card">
      <div className="ad-card-head ad-row">
        <div><h2>{data.total.toLocaleString("en-IN")} {data.total === 1 ? "event" : "events"}{person && ` by ${person.email}`}</h2><p>Last {days} days. Updates every 30 seconds.</p></div>
        <button className="button button-secondary" disabled={!rows.length} onClick={() => downloadCsv("backlink-generator-activity.csv", rows)}><Download /> Export this page</button>
      </div>
      {error && <div className="ad-error"><CircleHelp /> {error}</div>}
      <div className="ad-toolbar">
        <select value={kind} onChange={e => setKind(e.target.value)} aria-label="Kind of activity">
          <option value="">Everything</option>
          <optgroup label="One tool">{TOOL_EVENTS.map(name => <option key={name} value={`tool:${name}`}>{toolEventLabel(name)}</option>)}</optgroup>
          {Object.entries(EVENT_NAMES).map(([key, name]) => <option key={key} value={key}>{key === "tool" ? "Any tool" : name} ({(data.counts[key as EventKind] ?? 0).toLocaleString("en-IN")})</option>)}
        </select>
        <label className="ad-search"><Search /><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search email, website or detail…" /></label>
        {person && <button className="button button-secondary" onClick={() => setPerson(null)}><X /> Show everyone</button>}
      </div>
      <div className="ad-table-wrap">
        <table className="ad-table">
          <thead><tr><th>When</th><th>What</th><th>Who</th><th>Detail</th><th>Amount</th><th>Device</th></tr></thead>
          <tbody>
            {data.events.map(e => (
              <tr key={e.id}>
                <td>{relative(e.created_at)}<small>{new Date(e.created_at).toLocaleString("en-IN")}</small></td>
                <td><span className={`ad-event ${e.kind}`}>{describe(e).name}</span></td>
                <td>{e.user_id
                  ? <button type="button" className="ad-event-who" title="Show only this person" onClick={() => setPerson({ id: e.user_id!, email: e.email ?? "this user" })}>{e.email ?? "Unknown"}</button>
                  : e.kind === "admin" ? "Admin" : "Guest or deleted user"}</td>
                <td><span className="ad-event-detail">{describe(e).detail || "-"}</span></td>
                <td>{e.amount ? money(e.amount / 100, e.currency ?? "INR") : ""}</td>
                <td>{e.device ?? "-"}</td>
              </tr>
            ))}
            {!data.events.length && <tr><td colSpan={6} className="ad-empty">Nothing in this range.</td></tr>}
          </tbody>
        </table>
      </div>
      {pages > 1 && (
        <div className="ad-pager">
          <button className="button button-secondary" disabled={page === 0} onClick={() => setPage(page - 1)}>Newer</button>
          <span>Page {page + 1} of {pages}</span>
          <button className="button button-secondary" disabled={page + 1 >= pages} onClick={() => setPage(page + 1)}>Older</button>
        </div>
      )}
    </section>
  );
}
