"use client";

// Key numbers as stat tiles, and a spider ("web") chart of the area scores for the score card.
import { useState } from "react";
import { CircleAlert, CircleCheck, CircleX } from "lucide-react";

const STATUS = { pass: "#0aac23", warn: "#fbb315", fail: "#dc3c3d" } as const;
type Tone = "pass" | "warn" | "fail";
const ToneIcon = ({ t }: { t: Tone }) => (t === "pass" ? <CircleCheck /> : t === "fail" ? <CircleX /> : <CircleAlert />);

type TilePage = { responseMs: number; bytes: number; words: number; links: { total: number; internal: number; external: number }; images: { total: number; missingAlt: number }; schemaTypes: string[] };
type Tile = { key: string; title: string; value: string; unit?: string; tone: Tone; label: string; note: string; color: string;
  meter?: { pct: number; marks: number[]; color: string }; split?: { name: string; n: number; color: string }[]; chips?: string[] };

export function StatTiles({ page, compact = false }: { page: TilePage; compact?: boolean }) {
  const kb = (b: number) => (b >= 1_000_000 ? `${(b / 1_000_000).toFixed(1)} MB` : `${Math.round(b / 1000)} KB`);
  const ms = page.responseMs, size = page.bytes, words = page.words;
  const alt = page.images.total ? Math.round(((page.images.total - page.images.missingAlt) / page.images.total) * 100) : 100;
  const tiles: Tile[] = [
    { key: "rt", title: "Response time", value: ms.toLocaleString("en-IN"), unit: "ms", color: "#f59e0b",
      tone: ms < 800 ? "pass" : ms < 2000 ? "warn" : "fail", label: ms < 800 ? "Fast" : ms < 2000 ? "OK" : "Slow",
      meter: { pct: Math.min(ms / 3000, 1) * 100, marks: [800 / 30, 2000 / 30], color: ms < 800 ? STATUS.pass : ms < 2000 ? STATUS.warn : STATUS.fail }, note: "Server answer time · aim under 800 ms" },
    { key: "size", title: "HTML size", value: kb(size), color: "#6a59f0",
      tone: size <= 600_000 ? "pass" : size <= 1_500_000 ? "warn" : "fail", label: size <= 600_000 ? "Light" : size <= 1_500_000 ? "Heavy" : "Too big",
      meter: { pct: Math.min(size / 1_500_000, 1) * 100, marks: [40], color: size <= 600_000 ? STATUS.pass : STATUS.warn }, note: "Page code only · aim under 600 KB" },
    { key: "words", title: "Words", value: words.toLocaleString("en-IN"), color: "#0ea5e9",
      tone: words >= 300 ? "pass" : "warn", label: words >= 300 ? "Enough content" : "Thin",
      meter: { pct: Math.min(words / 1500, 1) * 100, marks: [20], color: words >= 300 ? STATUS.pass : STATUS.warn }, note: "Visible text · 300+ for most pages" },
    { key: "links", title: "Links", value: String(page.links.total), color: "#257de0",
      tone: page.links.internal >= 3 ? "pass" : "warn", label: page.links.internal >= 3 ? "Well linked" : "Few internal",
      split: [{ name: "Internal", n: page.links.internal, color: "#257de0" }, { name: "External", n: page.links.external, color: "#f47230" }], note: `${page.links.internal} internal · ${page.links.external} external` },
    { key: "img", title: "Images", value: String(page.images.total), color: "#ec4899",
      tone: page.images.missingAlt ? "warn" : "pass", label: page.images.total ? `${alt}% have alt` : "No images",
      split: page.images.total ? [{ name: "With alt", n: page.images.total - page.images.missingAlt, color: STATUS.pass }, { name: "Missing alt", n: page.images.missingAlt, color: STATUS.fail }] : undefined,
      note: `${page.images.missingAlt} missing alt text` },
    { key: "schema", title: "Schema types", value: String(page.schemaTypes.length), color: "#10b981",
      tone: page.schemaTypes.length ? "pass" : "warn", label: page.schemaTypes.length ? "Rich-result ready" : "None",
      chips: page.schemaTypes.slice(0, 4), note: page.schemaTypes.length > 4 ? `+${page.schemaTypes.length - 4} more` : page.schemaTypes.length ? "Structured data found" : "No structured data" },
  ];
  return (
    <div className={`st-grid${compact ? " compact" : ""}`}>
      {tiles.map(t => {
        const total = t.split?.reduce((a, b) => a + b.n, 0) || 0;
        if (compact) {
          // Ring fill = how good the number is (full ring = great); the value sits in the middle.
          const fill = t.key === "rt" ? Math.max(0, 1 - page.responseMs / 3000) : t.key === "size" ? Math.max(0, 1 - page.bytes / 1_500_000)
            : t.key === "words" ? Math.min(page.words / 1000, 1) : t.key === "links" ? Math.min(page.links.internal / 20, 1)
            : t.key === "img" ? (page.images.total ? (page.images.total - page.images.missingAlt) / page.images.total : 1) : Math.min(page.schemaTypes.length / 4, 1);
          const C = 2 * Math.PI * 22;
          const short = t.key === "words" && page.words >= 10000 ? `${Math.round(page.words / 1000)}k` : t.key === "words" && page.words >= 1000 ? `${(page.words / 1000).toFixed(1)}k` : t.value.replace(" ", "");
          return (
            <div className={`st-ring-tile ${t.tone}`} key={t.key} title={`${t.label} · ${t.note}`}>
              <svg viewBox="0 0 56 56" className="st-ring" role="img" aria-label={`${t.title}: ${t.value}${t.unit ?? ""}, ${t.label}`}>
                <circle cx="28" cy="28" r="22" className="trk" />
                <circle cx="28" cy="28" r="22" className="fil" style={{ stroke: STATUS[t.tone] }} strokeDasharray={`${Math.max(fill, 0.03) * C} ${C}`} transform="rotate(-90 28 28)" />
                <text x="28" y={t.unit ? 26 : 29} textAnchor="middle" dominantBaseline="middle" className={`v${short.length > 4 ? " long" : ""}`}>{short}</text>
                {t.unit && <text x="28" y="38" textAnchor="middle" className="u">{t.unit}</text>}
              </svg>
              <strong>{t.title}</strong>
              <span className={`st-badge ${t.tone}`} title={t.label}><ToneIcon t={t.tone} /> {t.label.length > 10 ? (t.tone === "pass" ? "Good" : t.tone === "warn" ? "Improve" : "Fix") : t.label}</span>
            </div>
          );
        }
        return (
          <div className={`st-tile ${t.tone}`} key={t.key} style={{ ["--accent" as string]: t.color }}>
            <div className="st-top"><span className="st-dot" /><span className="st-title">{t.title}</span><span className={`st-badge ${t.tone}`}><ToneIcon t={t.tone} /> {t.label}</span></div>
            <div className="st-value">{t.value}{t.unit && <small>{t.unit}</small>}</div>
            {t.meter && (
              <div className="st-meter" role="img" aria-label={`${t.title}: ${t.label}`}>
                <i style={{ width: `${Math.max(t.meter.pct, 2)}%`, background: t.meter.color }} />
                {t.meter.marks.map(m => <em key={m} style={{ left: `${m}%` }} />)}
              </div>
            )}
            {t.split && total > 0 && (
              <div className="st-meter split" role="img" aria-label={t.split.map(s => `${s.n} ${s.name}`).join(", ")}>
                {t.split.filter(s => s.n).map(s => <i key={s.name} style={{ width: `${(s.n / total) * 100}%`, background: s.color }} title={`${s.name}: ${s.n}`} />)}
              </div>
            )}
            {t.chips && t.chips.length > 0 && <div className="st-chips">{t.chips.map(n => <span key={n}>{n}</span>)}</div>}
            <small className="st-note">{t.note}</small>
          </div>
        );
      })}
    </div>
  );
}

// Spider chart of the area scores (0–100). One series, so no legend: each axis is labelled with its score.
export function ScoreWeb({ categories }: { categories: { key: string; name: string; score: number }[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const n = categories.length;
  if (n < 3) return null;
  const cx = 160, cy = 132, R = 92;
  const pt = (i: number, v: number) => { const a = -Math.PI / 2 + (i / n) * Math.PI * 2; return [cx + Math.cos(a) * R * (v / 100), cy + Math.sin(a) * R * (v / 100)]; };
  const ring = (v: number) => categories.map((_, i) => pt(i, v).join(",")).join(" ");
  const shape = categories.map((c, i) => pt(i, c.score).join(",")).join(" ");
  const tone = (s: number) => (s >= 80 ? STATUS.pass : s >= 50 ? STATUS.warn : STATUS.fail);
  return (
    <svg className="sw" viewBox="0 0 320 264" role="img" aria-label={categories.map(c => `${c.name} ${c.score}`).join(", ")}>
      {[25, 50, 75, 100].map(v => <polygon key={v} points={ring(v)} className="sw-ring" />)}
      {categories.map((_, i) => { const [x, y] = pt(i, 100); return <line key={i} x1={cx} y1={cy} x2={x} y2={y} className="sw-axis" />; })}
      <polygon points={shape} className="sw-shape" />
      {categories.map((c, i) => {
        const [x, y] = pt(i, c.score), [lx, ly] = pt(i, 122);
        const anchor = Math.abs(lx - cx) < 8 ? "middle" : lx > cx ? "start" : "end";
        return (
          <g key={c.key} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} onFocus={() => setHover(i)} onBlur={() => setHover(null)} tabIndex={0} className="sw-pt">
            <circle cx={x} cy={y} r={14} fill="transparent" />
            <circle cx={x} cy={y} r={hover === i ? 6 : 4.5} fill={tone(c.score)} stroke="#fff" strokeWidth="2" />
            <text x={lx} y={ly} textAnchor={anchor} dominantBaseline="middle" className="sw-label">{c.name.replace(" & ", " & ")}</text>
            <text x={lx} y={ly + 13} textAnchor={anchor} dominantBaseline="middle" className="sw-val">{c.score}</text>
          </g>
        );
      })}
      {hover !== null && (() => { const c = categories[hover], [x, y] = pt(hover, c.score); return (
        <g className="sw-tip" transform={`translate(${Math.min(Math.max(x, 70), 250)},${Math.max(y - 30, 16)})`}>
          <rect x="-62" y="-14" width="124" height="26" rx="8" />
          <text textAnchor="middle" dominantBaseline="middle" y="0">{c.name}: {c.score}/100</text>
        </g>
      ); })()}
    </svg>
  );
}
