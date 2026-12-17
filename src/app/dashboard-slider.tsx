"use client";

import { useEffect, useState } from "react";
import type { CSSProperties } from "react";
import { Activity, ArrowUpRight, BarChart3, Check, Clock3, FileDown, Flame, Globe, History, LayoutDashboard, Link2, Lock, Pause, Play, ShieldCheck, TrendingUp, TriangleAlert, Zap } from "lucide-react";

// A preview of the user dashboard, one screen at a time. The numbers are sample data and the
// window says so; keep the screens to things the real pages in routes.tsx can show.
const SCREENS = [
  { name: "Overview", Icon: LayoutDashboard, path: "dashboard" },
  { name: "Live run", Icon: Zap, path: "generator" },
  { name: "SEO analytics", Icon: BarChart3, path: "analytics" },
  { name: "Website audit", Icon: ShieldCheck, path: "tools/audit" },
];
const SLIDE_MS = 3000;
const NAV = [LayoutDashboard, Zap, BarChart3, ShieldCheck, Globe, History];
const step = (i: number) => ({ "--i": i }) as CSSProperties;

// Counts up each time its screen comes into view.
function Count({ to, active }: { to: number; active: boolean }) {
  const [value, setValue] = useState(to);
  useEffect(() => {
    if (!active || window.matchMedia("(prefers-reduced-motion: reduce)").matches) { setValue(to); return; }
    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, Math.max(0, (now - start) / 900));
      setValue(Math.round(to * (1 - (1 - t) ** 3)));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [to, active]);
  return <>{value.toLocaleString("en-IN")}</>;
}

type View = { active: boolean };

const TREND = "M0,84 C30,80 42,70 70,68 S112,60 140,52 S182,48 210,34 S262,24 300,10";

function Overview({ active }: View) {
  return (
    <>
      <div className="ds-hero">
        <div><small>Total links sent</small><strong><Count to={24860} active={active} /></strong></div>
        <span className="ds-up"><TrendingUp /> +3,240 this week</span>
      </div>
      <div className="ds-stats">
        {([["Runs", 12, Zap, "gold"], ["Websites", 3, Globe, "green"], ["Best SEO score", 86, ShieldCheck, "violet"]] as const).map(([label, value, Icon, tone], i) => (
          <div className="ds-box ds-stat ds-in" style={step(i)} key={label}><i className={tone}><Icon /></i><div><strong><Count to={value} active={active} /></strong><small>{label}</small></div></div>
        ))}
      </div>
      <div className="ds-box ds-grow ds-in" style={step(3)}>
        <div className="ds-row"><b>Links over time</b><small>Last 30 days</small></div>
        <div className="ds-chart">
          <svg viewBox="0 0 300 90" preserveAspectRatio="none" aria-hidden="true">
            <defs><linearGradient id="ds-fill" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#6047f5" stopOpacity=".38" /><stop offset="100%" stopColor="#6047f5" stopOpacity="0" /></linearGradient></defs>
            {[22, 45, 68].map(y => <line key={y} x1="0" x2="300" y1={y} y2={y} />)}
            <path className="area" d={`${TREND} L300,90 L0,90 Z`} fill="url(#ds-fill)" />
            <path className="line" d={TREND} />
          </svg>
          <span className="ds-dot" /><span className="ds-tip">24,860 links</span>
        </div>
      </div>
    </>
  );
}

const LOG = [["S", "stats.example.com", "Site statistics", "#1a73e8"], ["W", "whois.example.com", "Domain lookup", "#e09b00"], ["A", "archive.example.com", "Public archive", "#2c9349"], ["V", "video.example.com", "Video page", "#dc3b2d"]];

function LiveRun({ active }: View) {
  return (
    <>
      <div className="ds-run">
        <div className="ds-row"><span><i className="ds-site"><Globe /></i><b>yourwebsite.com</b></span><span className="ds-live"><i /> LIVE</span></div>
        <div className="ds-row ds-run-num"><strong><Count to={6800} active={active} /></strong><small>of 10,000 links sent</small><b>68%</b></div>
        <div className="ds-bar"><i /></div>
      </div>
      <div className="ds-box ds-grow ds-log">
        {LOG.map(([letter, host, kind, colour], i) => (
          <div className="ds-row ds-in" style={step(i * 2)} key={host}>
            <span><i className="ds-letter" style={{ background: colour }}>{letter}</i><span><b>{host}</b><small>{kind}</small></span></span>
            <em><Check /> Sent</em>
          </div>
        ))}
      </div>
    </>
  );
}

const DAYS = [34, 46, 41, 58, 52, 70, 47, 64, 78, 62, 84, 100];

function Analytics({ active }: View) {
  return (
    <>
      <div className="ds-stats">
        {([["This month", 18240, Link2, "blue"], ["Average per run", 2071, TrendingUp, "green"], ["Day streak", 9, Flame, "red"]] as const).map(([label, value, Icon, tone], i) => (
          <div className="ds-box ds-stat ds-in" style={step(i)} key={label}><i className={tone}><Icon /></i><div><strong><Count to={value} active={active} /></strong><small>{label}</small></div></div>
        ))}
      </div>
      <div className="ds-split ds-grow">
        <div className="ds-box ds-fill-box ds-in" style={step(3)}>
          <div className="ds-row"><b>Links per day</b><span className="ds-up soft"><ArrowUpRight /> 24%</span></div>
          <div className="ds-cols">{DAYS.map((height, i) => <i key={i} style={{ height: `${height}%`, ...step(i) }} />)}</div>
        </div>
        <div className="ds-box ds-fill-box ds-in" style={step(4)}>
          <b>Where links go</b>
          <div className="ds-donut"><svg viewBox="0 0 100 100" aria-hidden="true">
            {[["#6047f5", 46, 0], ["#1a73e8", 30, 46], ["#34a853", 24, 76]].map(([colour, size, from]) => <circle key={colour} cx="50" cy="50" r="38" pathLength={100} stroke={String(colour)} strokeDasharray={`${Number(size) - 2} 100`} strokeDashoffset={-Number(from)} />)}
          </svg></div>
          <ul><li><i style={{ background: "#6047f5" }} />Statistics</li><li><i style={{ background: "#1a73e8" }} />Lookup</li><li><i style={{ background: "#34a853" }} />Archives</li></ul>
        </div>
      </div>
    </>
  );
}

function Audit({ active }: View) {
  return (
    <div className="ds-split audit ds-grow">
      <div className="ds-score">
        <div className="ds-gauge">
          <svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="42" /><circle className="value" cx="50" cy="50" r="42" pathLength={100} /></svg>
          <strong><Count to={86} active={active} /></strong>
        </div>
        <b>Good SEO score</b>
        <span><FileDown /> PDF report</span>
      </div>
      <div className="ds-col">
        <div className="ds-box ds-in" style={step(1)}>
          {([["Content", 92, "#34a853"], ["Speed", 78, "#fbbc04"], ["Security", 95, "#1a73e8"]] as const).map(([label, value, colour]) => (
            <div className="ds-meter" key={label}><small>{label}</small><span><i style={{ width: `${value}%`, background: colour }} /></span><b>{value}</b></div>
          ))}
        </div>
        <div className="ds-box ds-log ds-grow ds-in" style={step(3)}>
          <div className="ds-row"><span><Lock className="good" />HTTPS is on</span><em>Passed</em></div>
          <div className="ds-row"><span><Check className="good" />Page title</span><em>Passed</em></div>
          <div className="ds-row"><span><TriangleAlert className="warn" />Meta description</span><em className="fix">See fix</em></div>
          <div className="ds-row"><span><TriangleAlert className="warn" />Image alt text</span><em className="fix">See fix</em></div>
        </div>
      </div>
    </div>
  );
}

const VIEWS = [Overview, LiveRun, Analytics, Audit];

export default function DashboardSlider() {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [hover, setHover] = useState(false);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) setPaused(true);
  }, []);
  // Restarts after every change, so a screen picked by hand also stays for the full time.
  useEffect(() => {
    if (paused || hover) return;
    const timer = setTimeout(() => setIndex((index + 1) % SCREENS.length), SLIDE_MS);
    return () => clearTimeout(timer);
  }, [index, paused, hover]);
  const running = !paused && !hover;

  return (
    <div className="ds" role="group" aria-roledescription="carousel" aria-label="Dashboard preview" onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}>
      <div className="ds-window">
        <div className="ds-top"><span className="ds-lights"><i /><i /><i /></span><span className="ds-url"><Lock /><span>backlinkgenerator.in/{SCREENS[index].path}</span></span><small>Sample data</small></div>
        <div className="ds-view">
          <div className="ds-track" style={{ transform: `translateX(-${index * 100}%)` }}>
            {SCREENS.map((screen, i) => {
              const Screen = VIEWS[i];
              return (
                <div className={i === index ? "ds-slide on" : "ds-slide"} key={screen.name} role="group" aria-roledescription="slide" aria-label={`${i + 1} of ${SCREENS.length}: ${screen.name}`} aria-hidden={i !== index}>
                  <aside aria-hidden="true"><span className="ds-logo"><Activity /></span>{NAV.map((Icon, n) => <span key={n} className={n === i ? "active" : ""}><Icon /></span>)}</aside>
                  <div className="ds-main">
                    <div className="ds-row ds-title"><strong>{screen.name}</strong>{i === 1 ? <small><Clock3 /> Fast speed</small> : <small><Globe /> All websites</small>}</div>
                    <Screen active={i === index} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
      <div className="ds-nav">
        {SCREENS.map((screen, i) => (
          <button key={screen.name} type="button" className={i === index ? "active" : ""} aria-label={`Show ${screen.name}`} aria-current={i === index || undefined} onClick={() => setIndex(i)}>
            <screen.Icon /><span>{screen.name}</span>{i === index && running && <i className="ds-time" style={{ animationDuration: `${SLIDE_MS}ms` }} />}
          </button>
        ))}
        <button type="button" className="ds-pause" aria-label={paused ? "Play slides" : "Pause slides"} onClick={() => setPaused(!paused)}>{paused ? <Play /> : <Pause />}</button>
      </div>
    </div>
  );
}
