"use client";

import { useEffect, useRef, useState } from "react";
import "./charts.css";

// Single-series column chart: thin columns with a 4px rounded cap, a 2px gap
// between neighbours, hairline gridlines, and a per-day hover tooltip.
export function ColumnChart({
  data,
  format = value => value.toLocaleString(),
  label,
}: {
  data: { date: string; value: number }[];
  format?: (value: number) => string;
  label: string;
}) {
  const wrap = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [hover, setHover] = useState<number | null>(null);
  const [showTable, setShowTable] = useState(false);

  useEffect(() => {
    if (!wrap.current) return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.max(240, entry.contentRect.width)));
    observer.observe(wrap.current);
    return () => observer.disconnect();
  }, []);

  const height = 180;
  const pad = { top: 12, right: 8, bottom: 24, left: 44 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;
  const max = niceMax(Math.max(0, ...data.map(d => d.value)));
  // Skip the midpoint when it would be a fraction of a count (e.g. 0.5 users).
  const ticks = Number.isInteger(max / 2) || max > 10 ? [0, max / 2, max] : [0, max];
  const band = plotW / Math.max(1, data.length);
  const barW = Math.max(1, Math.min(24, band - 2));
  const y = (value: number) => pad.top + plotH - (value / max) * plotH;
  const labelIndexes = data.length > 1 ? [0, Math.floor((data.length - 1) / 2), data.length - 1] : [0];

  if (showTable) {
    return (
      <div className="ad-chart">
        <button className="ad-link" onClick={() => setShowTable(false)}>Show chart</button>
        <div className="ad-mini-table"><table><thead><tr><th>Date</th><th>{label}</th></tr></thead><tbody>{[...data].reverse().map(d => <tr key={d.date}><td>{shortDate(d.date)}</td><td>{format(d.value)}</td></tr>)}</tbody></table></div>
      </div>
    );
  }

  return (
    <div className="ad-chart" ref={wrap}>
      <button className="ad-link" onClick={() => setShowTable(true)}>Show table</button>
      {width > 0 && <svg width={width} height={height} role="img" aria-label={`${label} per day`} onMouseLeave={() => setHover(null)}>
        {ticks.map(tick => (
          <g key={tick}>
            <line x1={pad.left} x2={width - pad.right} y1={y(tick)} y2={y(tick)} className="ad-grid" />
            <text x={pad.left - 8} y={y(tick)} className="ad-tick" textAnchor="end" dominantBaseline="middle">{compact(tick)}</text>
          </g>
        ))}
        {data.map((d, i) => {
          const x = pad.left + i * band + (band - barW) / 2;
          const top = y(d.value);
          const h = pad.top + plotH - top;
          const r = Math.min(4, barW / 2, h);
          return (
            <g key={d.date} onMouseEnter={() => setHover(i)}>
              <rect x={pad.left + i * band} y={pad.top} width={band} height={plotH} fill="transparent" />
              {d.value > 0 && (
                <path
                  className={hover === i ? "ad-bar active" : "ad-bar"}
                  d={`M${x},${top + h} V${top + r} Q${x},${top} ${x + r},${top} H${x + barW - r} Q${x + barW},${top} ${x + barW},${top + r} V${top + h} Z`}
                />
              )}
            </g>
          );
        })}
        {labelIndexes.map(i => (
          <text key={i} x={pad.left + i * band + band / 2} y={height - 6} className="ad-tick" textAnchor={i === 0 ? "start" : i === data.length - 1 ? "end" : "middle"}>{shortDate(data[i].date)}</text>
        ))}
      </svg>}
      {width === 0 && <div style={{ height }} />}
      {hover !== null && data[hover] && (
        <div className="ad-tooltip" style={{ left: Math.min(width - 130, Math.max(0, pad.left + hover * band + band / 2 - 65)) }}>
          <small>{shortDate(data[hover].date)}</small>
          <strong>{format(data[hover].value)}</strong>
          <span>{label}</span>
        </div>
      )}
    </div>
  );
}

// Single-series area chart for running totals: a 2px line over a soft fill,
// with a crosshair and tooltip that follow the nearest day.
export function AreaChart({
  data,
  format = value => value.toLocaleString(),
  label,
}: {
  data: { date: string; value: number }[];
  format?: (value: number) => string;
  label: string;
}) {
  const wrap = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [hover, setHover] = useState<number | null>(null);
  const [showTable, setShowTable] = useState(false);

  useEffect(() => {
    if (!wrap.current) return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.max(240, entry.contentRect.width)));
    observer.observe(wrap.current);
    return () => observer.disconnect();
  }, []);

  const height = 180;
  const pad = { top: 12, right: 8, bottom: 24, left: 44 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;
  const max = niceMax(Math.max(0, ...data.map(d => d.value)));
  const ticks = [0, max / 2, max];
  const x = (i: number) => pad.left + (data.length > 1 ? (i / (data.length - 1)) * plotW : plotW / 2);
  const y = (value: number) => pad.top + plotH - (value / max) * plotH;
  const line = data.map((d, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(d.value).toFixed(1)}`).join(" ");
  const labelIndexes = data.length > 1 ? [0, Math.floor((data.length - 1) / 2), data.length - 1] : [0];

  const onMove = (event: React.MouseEvent<SVGSVGElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const position = (event.clientX - box.left - pad.left) / Math.max(1, plotW);
    setHover(Math.min(data.length - 1, Math.max(0, Math.round(position * (data.length - 1)))));
  };

  if (showTable) {
    return (
      <div className="ad-chart">
        <button className="ad-link" onClick={() => setShowTable(false)}>Show chart</button>
        <div className="ad-mini-table"><table><thead><tr><th>Date</th><th>{label}</th></tr></thead><tbody>{[...data].reverse().map(d => <tr key={d.date}><td>{shortDate(d.date)}</td><td>{format(d.value)}</td></tr>)}</tbody></table></div>
      </div>
    );
  }

  return (
    <div className="ad-chart" ref={wrap}>
      <button className="ad-link" onClick={() => setShowTable(true)}>Show table</button>
      {width > 0 && data.length > 0 && <svg width={width} height={height} role="img" aria-label={`${label} over time`} onMouseMove={onMove} onMouseLeave={() => setHover(null)}>
        {ticks.map(tick => (
          <g key={tick}>
            <line x1={pad.left} x2={width - pad.right} y1={y(tick)} y2={y(tick)} className="ad-grid" />
            <text x={pad.left - 8} y={y(tick)} className="ad-tick" textAnchor="end" dominantBaseline="middle">{compact(tick)}</text>
          </g>
        ))}
        <path d={`${line} L${x(data.length - 1)},${pad.top + plotH} L${x(0)},${pad.top + plotH} Z`} className="ad-area" />
        <path d={line} className="ad-line" />
        {hover !== null && (
          <g>
            <line x1={x(hover)} x2={x(hover)} y1={pad.top} y2={pad.top + plotH} className="ad-crosshair" />
            <circle cx={x(hover)} cy={y(data[hover].value)} r={4} className="ad-dot" />
          </g>
        )}
        {labelIndexes.map(i => (
          <text key={i} x={x(i)} y={height - 6} className="ad-tick" textAnchor={i === 0 ? "start" : i === data.length - 1 ? "end" : "middle"}>{shortDate(data[i].date)}</text>
        ))}
      </svg>}
      {width === 0 && <div style={{ height }} />}
      {hover !== null && data[hover] && (
        <div className="ad-tooltip" style={{ left: Math.min(width - 130, Math.max(0, x(hover) - 65)) }}>
          <small>{shortDate(data[hover].date)}</small>
          <strong>{format(data[hover].value)}</strong>
          <span>{label}</span>
        </div>
      )}
    </div>
  );
}

// Horizontal bars with the value at the tip, for ranked lists.
export function BarList({ rows, empty }: { rows: { label: string; value: number }[]; empty: string }) {
  if (!rows.length) return <p className="ad-empty">{empty}</p>;
  const max = Math.max(...rows.map(r => r.value));
  return (
    <ul className="ad-barlist">
      {rows.map(row => (
        <li key={row.label} title={`${row.label}: ${row.value.toLocaleString()}`}>
          <span className="ad-barlist-label">{row.label}</span>
          <span className="ad-barlist-track"><i style={{ width: `${(row.value / max) * 100}%` }} /></span>
          <span className="ad-barlist-value">{row.value.toLocaleString()}</span>
        </li>
      ))}
    </ul>
  );
}

function niceMax(value: number) {
  if (value <= 0) return 1;
  const magnitude = 10 ** Math.floor(Math.log10(value));
  for (const step of [1, 2, 2.5, 5, 10]) if (step * magnitude >= value) return step * magnitude;
  return 10 * magnitude;
}

export function compact(value: number) {
  return Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 }).format(value);
}

export function shortDate(date: string) {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString("en", { month: "short", day: "numeric", timeZone: "UTC" });
}
