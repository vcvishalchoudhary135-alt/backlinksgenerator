"use client";

// Charts for the Website Audit. Colours: the fixed status palette for pass / warning / fail
// (always with an icon + label), one blue for single-series bars, and the validated categorical
// order for comparing sites. Every mark has a hover tooltip; values are written next to the marks.
import { useRef, useState, type ReactNode } from "react";
import { CircleAlert, CircleCheck, CircleX } from "lucide-react";

const STATUS = { pass: "#0aac23", warn: "#fbb315", fail: "#dc3c3d" } as const;
const SERIES = ["#257de0", "#f47230", "#00b894", "#f2a600", "#ee7fac"];
const BLUE = "#257de0";

// Shared hover tooltip: follows the pointer inside the chart card.
function useTip() {
  const box = useRef<HTMLDivElement>(null);
  const [tip, setTip] = useState<{ x: number; y: number; body: ReactNode } | null>(null);
  const on = (body: ReactNode) => ({
    onMouseMove: (e: React.MouseEvent) => { const r = box.current?.getBoundingClientRect(); if (r) setTip({ x: e.clientX - r.left, y: e.clientY - r.top, body }); },
    onMouseLeave: () => setTip(null),
    onFocus: (e: React.FocusEvent) => { const r = box.current?.getBoundingClientRect(), t = (e.target as Element).getBoundingClientRect(); if (r) setTip({ x: t.left - r.left + t.width / 2, y: t.top - r.top, body }); },
    onBlur: () => setTip(null),
    tabIndex: 0,
  });
  const layer = tip && <div className="ch-tip" style={{ left: tip.x, top: tip.y }}>{tip.body}</div>;
  return { box, on, layer };
}

function Card({ title, sub, children, legend }: { title: string; sub?: string; children: ReactNode; legend?: ReactNode }) {
  return (
    <div className="audit-card ch-card">
      <div className="ch-head"><div><h3>{title}</h3>{sub && <small>{sub}</small>}</div>{legend}</div>
      {children}
    </div>
  );
}

const StatusKey = ({ k, n }: { k: "pass" | "warn" | "fail"; n?: number }) => {
  const Icon = k === "pass" ? CircleCheck : k === "warn" ? CircleAlert : CircleX;
  return <span className="ch-key"><i style={{ background: STATUS[k] }} /><Icon className={`ch-ico ${k}`} /> {k === "pass" ? "Passed" : k === "warn" ? "Warnings" : "Failed"}{n !== undefined && <b>{n}</b>}</span>;
};

// ── Donut: checks by result ──
export function ChecksDonut({ counts }: { counts: { pass: number; warn: number; fail: number } }) {
  const { box, on, layer } = useTip();
  const parts = (["pass", "warn", "fail"] as const).map(k => ({ k, n: counts[k] })).filter(p => p.n > 0);
  const total = parts.reduce((s, p) => s + p.n, 0) || 1;
  const r = 52, c = 2 * Math.PI * r;
  let acc = 0;
  return (
    <Card title="Checks by result" sub={`${total} scored checks`}>
      <div className="ch-donut-wrap" ref={box}>
        <svg viewBox="0 0 140 140" className="ch-donut" role="img" aria-label={parts.map(p => `${p.n} ${p.k}`).join(", ")}>
          <circle cx="70" cy="70" r={r} fill="none" stroke="#efedf6" strokeWidth="18" />
          {parts.map(p => {
            const len = (p.n / total) * c, gap = parts.length > 1 ? 2 : 0;
            const el = <circle key={p.k} cx="70" cy="70" r={r} fill="none" stroke={STATUS[p.k]} strokeWidth="18" strokeDasharray={`${Math.max(len - gap, 0)} ${c}`} strokeDashoffset={-acc} transform="rotate(-90 70 70)" className="ch-arc"
              {...on(<><StatusKey k={p.k} /> <b>{p.n}</b> ({Math.round((p.n / total) * 100)}%)</>)} />;
            acc += len;
            return el;
          })}
          <text x="70" y="68" textAnchor="middle" className="ch-donut-num">{Math.round((counts.pass / total) * 100)}%</text>
          <text x="70" y="86" textAnchor="middle" className="ch-donut-sub">passed</text>
        </svg>
        <div className="ch-legend-col">{(["pass", "warn", "fail"] as const).map(k => <StatusKey key={k} k={k} n={counts[k]} />)}</div>
        {layer}
      </div>
    </Card>
  );
}

// ── Stacked bars: issues by area ──
export function IssuesByArea({ categories, checks }: { categories: { key: string; name: string }[]; checks: { category: string; status: string }[] }) {
  const { box, on, layer } = useTip();
  const rows = categories.map(c => ({ name: c.name, fail: checks.filter(x => x.category === c.key && x.status === "fail").length, warn: checks.filter(x => x.category === c.key && x.status === "warn").length }))
    .sort((a, b) => b.fail + b.warn - (a.fail + a.warn));
  const max = Math.max(1, ...rows.map(r => r.fail + r.warn));
  return (
    <Card title="Issues by area" sub="Failed and warning checks" legend={<div className="ch-legend"><StatusKey k="fail" /><StatusKey k="warn" /></div>}>
      <div className="ch-hbars" ref={box}>
        {rows.map(r => (
          <div className="ch-hrow" key={r.name}>
            <span className="ch-label">{r.name}</span>
            <span className="ch-track">
              {r.fail > 0 && <i className="ch-seg" style={{ width: `${(r.fail / max) * 100}%`, background: STATUS.fail }} {...on(<><b>{r.name}</b><br />{r.fail} failed</>)} />}
              {r.warn > 0 && <i className="ch-seg" style={{ width: `${(r.warn / max) * 100}%`, background: STATUS.warn }} {...on(<><b>{r.name}</b><br />{r.warn} warnings</>)} />}
            </span>
            <span className="ch-val">{r.fail + r.warn || <span className="ch-zero"><CircleCheck /> 0</span>}</span>
          </div>
        ))}
        {layer}
      </div>
    </Card>
  );
}

// ── Single-series bars: issues by impact ──
export function IssuesByImpact({ checks }: { checks: { status: string; impact: string }[] }) {
  const { box, on, layer } = useTip();
  const issues = checks.filter(c => c.status === "fail" || c.status === "warn");
  const rows = (["high", "medium", "low"] as const).map(k => ({ k, n: issues.filter(c => c.impact === k).length }));
  const max = Math.max(1, ...rows.map(r => r.n));
  return (
    <Card title="Issues by impact" sub="Fix high-impact issues first">
      <div className="ch-cols" ref={box}>
        {rows.map(r => (
          <div className="ch-col" key={r.k}>
            <span className="ch-col-val">{r.n}</span>
            <span className="ch-col-track"><i style={{ height: `${Math.max((r.n / max) * 100, r.n ? 6 : 0)}%`, background: r.k === "high" ? "#1b64be" : r.k === "medium" ? "#338ced" : "#84b9f3" }} {...on(<><b>{r.n}</b> {r.k}-impact issue{r.n === 1 ? "" : "s"}</>)} /></span>
            <span className="ch-col-label">{r.k[0].toUpperCase() + r.k.slice(1)}</span>
          </div>
        ))}
        {layer}
      </div>
    </Card>
  );
}

// ── 100% bars: page makeup (links and images) ──
export function PageMakeup({ links, images }: { links: { internal: number; external: number; nofollow: number }; images: { total: number; missingAlt: number } }) {
  const { box, on, layer } = useTip();
  const bar = (label: string, parts: { name: string; n: number; color: string }[]) => {
    const total = parts.reduce((s, p) => s + p.n, 0);
    return (
      <div className="ch-makeup" key={label}>
        <div className="ch-makeup-head"><strong>{label}</strong><small>{total} total</small></div>
        <div className="ch-100">
          {total ? parts.filter(p => p.n).map(p => <i key={p.name} style={{ width: `${(p.n / total) * 100}%`, background: p.color }} {...on(<><b>{p.name}</b>: {p.n} ({Math.round((p.n / total) * 100)}%)</>)} />) : <em>None on this page</em>}
        </div>
        <div className="ch-legend">{parts.map(p => <span className="ch-key" key={p.name}><i style={{ background: p.color }} />{p.name}<b>{p.n}</b></span>)}</div>
      </div>
    );
  };
  return (
    <Card title="Page makeup" sub="Links and images on this page">
      <div ref={box} className="ch-makeup-wrap">
        {bar("Links", [{ name: "Internal", n: links.internal, color: SERIES[0] }, { name: "External", n: links.external, color: SERIES[1] }])}
        {bar("Images", [{ name: "With alt text", n: images.total - images.missingAlt, color: STATUS.pass }, { name: "Missing alt", n: images.missingAlt, color: STATUS.fail }])}
        {layer}
      </div>
    </Card>
  );
}

// ── Multi-page: score spread and most common issues ──
export function ScoreSpread({ scores }: { scores: number[] }) {
  const { box, on, layer } = useTip();
  const bins = [
    { k: "fail" as const, name: "Critical (0–49)", n: scores.filter(s => s < 50).length },
    { k: "warn" as const, name: "Needs work (50–79)", n: scores.filter(s => s >= 50 && s < 80).length },
    { k: "pass" as const, name: "Strong (80–100)", n: scores.filter(s => s >= 80).length },
  ];
  const max = Math.max(1, ...bins.map(b => b.n));
  return (
    <Card title="Score spread" sub={`${scores.length} pages`}>
      <div className="ch-hbars" ref={box}>
        {bins.map(b => (
          <div className="ch-hrow" key={b.k}>
            <span className="ch-label"><StatusIcon k={b.k} /> {b.name}</span>
            <span className="ch-track"><i className="ch-seg" style={{ width: `${(b.n / max) * 100}%`, background: STATUS[b.k] }} {...on(<><b>{b.n}</b> page{b.n === 1 ? "" : "s"} · {b.name}</>)} /></span>
            <span className="ch-val">{b.n}</span>
          </div>
        ))}
        {layer}
      </div>
    </Card>
  );
}
const StatusIcon = ({ k }: { k: "pass" | "warn" | "fail" }) => { const I = k === "pass" ? CircleCheck : k === "warn" ? CircleAlert : CircleX; return <I className={`ch-ico ${k}`} />; };

export function CommonIssues({ reports }: { reports: { checks: { id: string; title: string; status: string }[] }[] }) {
  const { box, on, layer } = useTip();
  const count = new Map<string, { title: string; n: number }>();
  for (const r of reports) for (const c of r.checks) if (c.status === "fail" || c.status === "warn") { const e = count.get(c.id) || { title: c.title, n: 0 }; e.n++; count.set(c.id, e); }
  const rows = [...count.values()].sort((a, b) => b.n - a.n).slice(0, 8);
  return (
    <Card title="Most common issues" sub="Number of pages with each issue">
      <div className="ch-hbars" ref={box}>
        {rows.length ? rows.map(r => (
          <div className="ch-hrow" key={r.title}>
            <span className="ch-label" title={r.title}>{r.title}</span>
            <span className="ch-track"><i className="ch-seg" style={{ width: `${(r.n / reports.length) * 100}%`, background: BLUE }} {...on(<><b>{r.title}</b><br />on {r.n} of {reports.length} pages</>)} /></span>
            <span className="ch-val">{r.n}/{reports.length}</span>
          </div>
        )) : <p className="ch-empty"><CircleCheck /> No issues across these pages.</p>}
        {layer}
      </div>
    </Card>
  );
}

// ── Compare: score by area, one bar per site (validated categorical order) ──
export function CompareAreas({ sites }: { sites: { name: string; categories: { key: string; name: string; score: number }[]; score: number }[] }) {
  const { box, on, layer } = useTip();
  const areas = [{ key: "_overall", name: "Overall SEO score" }, ...(sites[0]?.categories ?? []).map(c => ({ key: c.key, name: c.name }))];
  const val = (s: (typeof sites)[number], key: string) => (key === "_overall" ? s.score : s.categories.find(c => c.key === key)?.score ?? 0);
  return (
    <Card title="Score by area" sub="Higher is better" legend={<div className="ch-legend">{sites.map((s, i) => <span className="ch-key" key={s.name}><i style={{ background: SERIES[i] }} />{s.name}</span>)}</div>}>
      <div className="ch-groups" ref={box}>
        {areas.map(a => (
          <div className="ch-group" key={a.key}>
            <span className="ch-label">{a.name}</span>
            <div className="ch-group-bars">
              {sites.map((s, i) => (
                <div className="ch-gbar" key={s.name}>
                  <span className="ch-track thin"><i className="ch-seg" style={{ width: `${Math.max(val(s, a.key), 1)}%`, background: SERIES[i] }} {...on(<><b>{s.name}</b><br />{a.name}: {val(s, a.key)}/100</>)} /></span>
                  <span className="ch-val">{val(s, a.key)}</span>
                </div>
              ))}
            </div>
          </div>
        ))}
        {layer}
      </div>
    </Card>
  );
}

// ── Built with: technologies and their original logos ──
export function BuiltWith({ tech }: { tech: { name: string; category: string; logo: string }[] }) {
  if (!tech.length) return null;
  const groups = new Map<string, typeof tech>();
  for (const t of tech) groups.set(t.category, [...(groups.get(t.category) || []), t]);
  return (
    <Card title="Built with" sub={`${tech.length} technologies found`}>
      <div className="bw-grid">
        {[...groups].map(([cat, list]) => (
          <div className="bw-group" key={cat}>
            <small>{cat}</small>
            <div>{list.map(t => (
              <span className="bw-chip" key={t.name}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {t.logo && <img src={t.logo} alt="" width={22} height={22} loading="lazy" onError={e => { e.currentTarget.style.display = "none"; }} />}
                {t.name}
              </span>
            ))}</div>
          </div>
        ))}
      </div>
    </Card>
  );
}
