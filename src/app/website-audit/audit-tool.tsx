"use client";

import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { guestCheckUsed, markGuestCheck, TOOL_PATHS } from "../../lib/tool-intent";
import {
  Accessibility, Bot, Check, CircleAlert, CircleCheck, CircleX, Crown, Download, ExternalLink, FileDown, FileText, Gauge, Globe, Info, Link2,
  ListTree, LoaderCircle, Lock, RotateCcw, ScanSearch, Share2, Shield, Sparkles, Zap,
} from "lucide-react";
import { supabase } from "../../lib/supabase";
import { LIBRARY_LABEL, PRICE_MONTHLY, PRICE_MONTHLY_REGULAR } from "../../lib/site";
import { ResultLock, SignInGate, UpgradeModal, useAuth } from "../routes";
import { Bot as BotIcon, Gauge as GaugeIcon, Wrench as WrenchIcon, Columns3, Files, ListPlus, FileSearch, Image as ImageIcon, X as XIcon } from "lucide-react";
import AuditModes, { type BatchMode, type PageReport } from "./audit-modes";
import { BuiltWith, ChecksDonut, IssuesByArea, IssuesByImpact, PageMakeup } from "./audit-charts";
import { ScoreWeb, StatTiles } from "./audit-tiles";
import { AiSection, ExtensionBanner, GenerateBanner, MoreDetails, ToolPromos } from "./audit-extras";

type Status = "pass" | "warn" | "fail" | "info";
type Check = { id: string; category: string; title: string; status: Status; value: string; advice: string; impact: "high" | "medium" | "low" };
type Usage = { pro: boolean; signedIn: boolean; scope: "free" | "pro"; limit: number; used: number; remaining: number | null };
type Report = {
  /** Guests get a teaser: scores and the top issues only. */
  teaser?: boolean;
  hiddenChecks?: number;
  url: string;
  finalUrl: string;
  httpStatus: number;
  checkedAt: string;
  usage?: Usage;
  score: number;
  counts: Record<Status, number>;
  categories: { key: string; name: string; score: number; passed: number; issues: number }[];
  checks: Check[];
  page: {
    title: string; description: string; lang: string; canonical: string | null; responseMs: number; bytes: number; words: number; favicon: string;
    og: { title: string; description: string; image: string };
    headings: { level: number; text: string }[];
    keywords: { word: string; count: number; inTitle: boolean; inDescription: boolean; inH1: boolean }[];
    links: { total: number; internal: number; external: number; nofollow: number };
    images: { total: number; missingAlt: number };
    schemaTypes: string[];
    tech?: { name: string; category: string; logo: string; site: string }[];
    ai?: { llms: boolean; robotsFound: boolean; bots: { agent: string; kind: string; allowed: boolean }[] };
    standardPages?: Record<string, string>;
    hreflang?: string[];
  };
};
type Vital = { value: number | null; display: string };
type FieldVital = { value: number | null; category: string | null } | null;
type Speed = {
  score: number | null;
  lab: Record<"fcp" | "lcp" | "tbt" | "cls" | "si", Vital>;
  field: { overall: string | null; lcp: FieldVital; inp: FieldVital; cls: FieldVital } | null;
  opportunities: { title: string; savingsMs: number }[];
  screenshots?: { final: string | null; filmstrip: { data: string; ms: number }[]; fullPage: string | null };
};
type Upsell = { title: string; copy: string };

const CATEGORY_ICONS: Record<string, typeof Globe> = { meta: FileText, crawl: ScanSearch, images: ImageIcon, content: ListTree, links: Link2, speed: Zap, security: Shield, social: Share2, a11y: Accessibility, ai: Bot };
// One line under each area in "Score by area".
const CATEGORY_DESC: Record<string, string> = {
  meta: "Title, description, canonical and language tags",
  crawl: "robots.txt, sitemap, status and whether Google can index it",
  content: "Headings, word count, readability and keywords",
  images: "Alt text, file sizes, formats and lazy loading",
  links: "Internal links, anchors, redirects and broken links",
  speed: "Server response, caching, compression and page weight",
  security: "HTTPS, SSL certificate and security headers",
  social: "Open Graph, X card, schema and favicon",
  a11y: "Labels, button names and zoom for all visitors",
  ai: "Whether ChatGPT, Perplexity and Google AI can read it",
};
const STATUS_ICONS = { pass: CircleCheck, warn: CircleAlert, fail: CircleX, info: Info };
const STATUS_LABEL: Record<Status, string> = { pass: "Passed", warn: "Warning", fail: "Failed", info: "Info" };
const IMPACT_RANK = { high: 0, medium: 1, low: 2 };
const FIX_LINKS: Record<string, [string, string]> = {
  broken: ["/link-checker", "Open Link Checker"],
  "internal-links": ["/link-checker", "Open Link Checker"],
  anchors: ["/link-checker", "Open Link Checker"],
};
const STEPS = ["Loading the page", "Reading robots.txt and the sitemap", "Checking SSL, HTTPS and redirects", "Testing a sample of links", "Scoring 65+ checks"];
// Google's Core Web Vitals thresholds: [good up to, poor from, chart max].
const VITALS = {
  lcp: { name: "Largest Contentful Paint", short: "LCP", zones: [2500, 4000, 6000], format: (v: number) => `${(v / 1000).toFixed(1)} s` },
  inp: { name: "Interaction to Next Paint", short: "INP", zones: [200, 500, 800], format: (v: number) => `${Math.round(v)} ms` },
  cls: { name: "Cumulative Layout Shift", short: "CLS", zones: [10, 25, 50], format: (v: number) => (v / 100).toFixed(2) },
} as const;
const LIMIT_UPSELL: Upsell = {
  title: "You've used your free audit",
  copy: `Pick a paid plan for unlimited audits, branded PDF reports with screenshots, up to ${LIBRARY_LABEL} backlink sources and full YouTube runs.`,
};
const PRO_UPSELL: Upsell = {
  title: "Unlock unlimited audits",
  copy: `Every paid plan gives you unlimited website audits, branded PDF reports with desktop and mobile screenshots, up to ${LIBRARY_LABEL} backlink sources and full YouTube runs.`,
};

const band = (score: number) => score >= 80 ? { tone: "strong", label: "Strong", Icon: CircleCheck } : score >= 50 ? { tone: "fair", label: "Needs work", Icon: CircleAlert } : { tone: "weak", label: "Critical issues", Icon: CircleX };
const kb = (bytes: number) => bytes >= 1_000_000 ? `${(bytes / 1_000_000).toFixed(1)} MB` : `${Math.round(bytes / 1000)} KB`;

// The last result stays for this browser tab (survives a refresh) until a new run or "New audit".
const SESSION_KEY = "lp-audit-last";
export const AUDIT_SESSION_KEYS = [SESSION_KEY, "lp-audit-batch-pages", "lp-audit-batch-list", "lp-audit-batch-compare"];
function saveSession(value: unknown) { try { sessionStorage.setItem(SESSION_KEY, JSON.stringify(value)); } catch { /* full or blocked */ } }
function loadSession<T>(): T | null { try { return JSON.parse(sessionStorage.getItem(SESSION_KEY) || "null"); } catch { return null; } }
const sameUrl = (a: string, b: string) => { const n = (u: string) => u.trim().replace(/^https?:\/\//i, "").replace(/^www\./i, "").replace(/\/+$/, "").toLowerCase(); return n(a) === n(b); };

// Score history per site (this browser): lets a new audit show "+3 points since 28 Nov".
type HistoryEntry = { at: string; score: number; areas: Record<string, number> };
const historyKey = (u: string) => { try { return `lp-audit-history:${new URL(u).hostname.replace(/^www\./, "")}`; } catch { return "lp-audit-history:?"; } };
function readHistory(u: string): HistoryEntry[] { try { return JSON.parse(localStorage.getItem(historyKey(u)) || "[]"); } catch { return []; } }
function recordHistory(r: { finalUrl: string; checkedAt: string; score: number; categories: { key: string; score: number }[] }) {
  try {
    const list = readHistory(r.finalUrl).filter(h => h.at !== r.checkedAt);
    list.push({ at: r.checkedAt, score: r.score, areas: Object.fromEntries(r.categories.map(c => [c.key, c.score])) });
    localStorage.setItem(historyKey(r.finalUrl), JSON.stringify(list.slice(-20)));
  } catch { /* storage full or blocked */ }
}
// The audit before this one, for the same site.
function previousOf(r: { finalUrl: string; checkedAt: string }) {
  return readHistory(r.finalUrl).filter(h => h.at < r.checkedAt).sort((a, b) => (a.at < b.at ? 1 : -1))[0] ?? null;
}

async function authHeaders(): Promise<Record<string, string>> {
  const token = (await supabase.auth.getSession()).data.session?.access_token;
  return token ? { "Content-Type": "application/json", Authorization: `Bearer ${token}` } : { "Content-Type": "application/json" };
}

class ApiError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

async function post<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(path, { method: "POST", headers: await authHeaders(), body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({ error: "The server sent an unexpected response." }));
  if (!res.ok) throw new ApiError(res.status, data.error || `Request failed (${res.status}).`);
  return data;
}

function ScoreRing({ score, size = 132, label, percent = false }: { score: number; size?: number; label?: string; percent?: boolean }) {
  const r = 52, c = 2 * Math.PI * r;
  return (
    <svg className={`audit-ring ${band(score).tone}`} width={size} height={size} viewBox="0 0 120 120" role="img" aria-label={`${label ?? "Score"} ${score} out of 100`}>
      <circle cx="60" cy="60" r={r} className="track" />
      <circle cx="60" cy="60" r={r} className="fill" strokeDasharray={c} strokeDashoffset={c * (1 - score / 100)} />
      <text x="60" y={percent ? 61 : 56} textAnchor="middle" dominantBaseline="middle" className="num">{score}{percent && <tspan className="pct" dx="1">%</tspan>}</text>
      {!percent && <text x="60" y="80" textAnchor="middle" className="of">/ 100</text>}
    </svg>
  );
}

// Part-to-whole of scored checks: one stacked bar, labelled in the legend.
function StatusStack({ counts }: { counts: Record<Status, number> }) {
  const total = counts.pass + counts.warn + counts.fail || 1;
  const parts = (["pass", "warn", "fail"] as const).filter(k => counts[k]);
  return (
    <div className="audit-stack-wrap">
      <div className="audit-stack" role="img" aria-label={`${counts.pass} passed, ${counts.warn} warnings, ${counts.fail} failed`}>
        {parts.map(k => <i key={k} className={k} style={{ width: `${(counts[k] / total) * 100}%` }} title={`${STATUS_LABEL[k]}: ${counts[k]}`} />)}
      </div>
      <div className="audit-legend">
        <span className="pass"><CircleCheck /> {counts.pass} passed</span>
        <span className="warn"><CircleAlert /> {counts.warn} warnings</span>
        <span className="fail"><CircleX /> {counts.fail} failed</span>
      </div>
    </div>
  );
}

function CategoryBars({ categories, active, onPick, prev }: { categories: Report["categories"]; active: string; onPick: (key: string) => void; prev?: Record<string, number> | null }) {
  return (
    <div className="audit-bars">
      {categories.map(cat => {
        const Icon = CATEGORY_ICONS[cat.key] ?? Globe;
        const b = band(cat.score);
        return (
          <button type="button" key={cat.key} className={`audit-bar-row ${b.tone} ${active === cat.key ? "active" : ""}`} onClick={() => onPick(active === cat.key ? "all" : cat.key)}
            title={`${cat.name}: ${cat.score}/100, ${cat.issues} issue${cat.issues === 1 ? "" : "s"}. Click to filter the checks.`}>
            <span className="audit-bar-name"><Icon /> <span className="audit-bar-text"><span>{cat.name}{prev && prev[cat.key] !== undefined && prev[cat.key] !== cat.score && <em className={`area-delta ${cat.score > prev[cat.key] ? "up" : "down"}`}>{cat.score > prev[cat.key] ? "▲" : "▼"} {Math.abs(cat.score - prev[cat.key])}</em>}</span>{CATEGORY_DESC[cat.key] && <small>{CATEGORY_DESC[cat.key]}</small>}</span></span>
            <span className="audit-bar-track"><i style={{ width: `${Math.max(cat.score, 2)}%` }} /></span>
            <span className="audit-bar-value"><b.Icon /> {cat.score}</span>
            <svg className={`audit-bar-ring ${b.tone}`} viewBox="0 0 48 48" aria-hidden="true">
              <circle cx="24" cy="24" r="20" className="track" />
              <circle cx="24" cy="24" r="20" className="fill" strokeDasharray={`${(cat.score / 100) * 125.66} 125.66`} transform="rotate(-90 24 24)" />
              <text x="24" y="25" textAnchor="middle" dominantBaseline="middle">{cat.score}</text>
            </svg>
          </button>
        );
      })}
    </div>
  );
}

function VitalBar({ metric, kind }: { metric: FieldVital; kind: keyof typeof VITALS }) {
  const spec = VITALS[kind];
  const [good, poor, max] = spec.zones;
  const value = metric?.value;
  if (value === null || value === undefined) return null;
  const tone = value <= good ? ["strong", "Good", CircleCheck] : value <= poor ? ["fair", "Needs improvement", CircleAlert] : ["weak", "Poor", CircleX];
  const Icon = tone[2] as typeof CircleCheck;
  return (
    <div className="audit-vital">
      <div className="audit-vital-head"><strong>{spec.short}</strong><small>{spec.name}</small><span className={`audit-pill ${tone[0]}`}><Icon /> {tone[1] as string}</span><b>{spec.format(value)}</b></div>
      <div className="audit-zones" role="img" aria-label={`${spec.name} ${spec.format(value)}, ${tone[1]}`}>
        <i className="strong" style={{ width: `${(good / max) * 100}%` }} />
        <i className="fair" style={{ width: `${((poor - good) / max) * 100}%` }} />
        <i className="weak" style={{ width: `${((max - poor) / max) * 100}%` }} />
        <em style={{ left: `${Math.min(value / max, 1) * 100}%` }} />
      </div>
      <div className="audit-zone-labels"><span>Good ≤ {spec.format(good)}</span><span>Poor &gt; {spec.format(poor)}</span></div>
    </div>
  );
}

function MiniBars({ rows }: { rows: { label: string; value: number; note?: string }[] }) {
  const max = Math.max(1, ...rows.map(r => r.value));
  return (
    <div className="audit-minibars">
      {rows.map(r => (
        <div className="audit-minibar" key={r.label} title={`${r.label}: ${r.value}${r.note ? ` · ${r.note}` : ""}`}>
          <span>{r.label}</span>
          <span className="audit-bar-track"><i style={{ width: `${(r.value / max) * 100}%` }} /></span>
          <b>{r.value}</b>
        </div>
      ))}
    </div>
  );
}

function HeroPreview() {
  const sample = [["Meta & indexing", 92], ["Content", 78], ["Speed & server", 64], ["Security", 88], ["AI search", 71]] as const;
  return (
    <div className="audit-hero-visual" aria-hidden="true">
      <div className="audit-hero-visual-top"><span><ScanSearch /> yourwebsite.com</span><em>Sample report</em></div>
      <div className="audit-hero-visual-score"><ScoreRing score={82} size={116} /><div><strong>Strong</strong><small>48 checks · 6 to fix</small><div className="audit-stack"><i className="pass" style={{ width: "76%" }} /><i className="warn" style={{ width: "16%" }} /><i className="fail" style={{ width: "8%" }} /></div></div></div>
      <div className="audit-bars static">
        {sample.map(([name, score]) => <div className={`audit-bar-row ${band(score).tone}`} key={name}><span className="audit-bar-name">{name}</span><span className="audit-bar-track"><i style={{ width: `${score}%` }} /></span><span className="audit-bar-value">{score}</span></div>)}
      </div>
      <div className="audit-hero-visual-pdf"><FileDown /> PDF report with screenshots <span><Crown /> Paid</span></div>
    </div>
  );
}

// Key facts in the Chrome extension's style: icon, title, value and a status badge.
function FactsCard({ report }: { report: Report }) {
  const p = report.page;
  const check = (id: string) => report.checks.find(c => c.id === id);
  const len = (n: number, lo: number, hi: number) => (!n ? "bad" : n < lo || n > hi ? "warn" : "good");
  const badge = (t: string, text: string) => <span className={`fx-badge ${t}`}>{t === "good" ? <CircleCheck /> : t === "bad" ? <CircleX /> : <CircleAlert />} {text}</span>;
  const indexable = check("indexable");
  const self = p.canonical && p.canonical.replace(/\/$/, "") === report.finalUrl.replace(/\/$/, "");
  const h1 = p.headings.filter(h => h.level === 1);
  const items: [typeof Globe, string, React.ReactNode, React.ReactNode][] = [
    [FileText, "Title", p.title || <em>Missing</em>, badge(len(p.title.length, 30, 60), p.title ? `${p.title.length} characters` : "Missing")],
    [ListTree, "Description", p.description || <em>Missing: Google will pick text from the page</em>, badge(len(p.description.length, 70, 160), p.description ? `${p.description.length} characters` : "Missing")],
    [Link2, "URL", report.finalUrl, indexable ? badge(indexable.status === "pass" ? "good" : "bad", indexable.status === "pass" ? "Indexable" : "Not indexable") : badge(report.httpStatus < 400 ? "good" : "bad", `HTTP ${report.httpStatus}`)],
    [Globe, "Canonical", p.canonical || <em>Missing</em>, badge(!p.canonical ? "warn" : self ? "good" : "warn", !p.canonical ? "Missing" : self ? "Self-referencing" : "Canonicalised")],
    [FileText, "H1", h1[0]?.text || <em>Missing</em>, badge(h1.length === 1 ? "good" : h1.length ? "warn" : "bad", `${h1.length} H1`)],
    [ListTree, "Word count", `${p.words.toLocaleString("en-IN")} words`, badge(p.words >= 300 ? "good" : "warn", p.words >= 300 ? "Good" : "Thin")],
    [Sparkles, "Images", `${p.images.total} images · ${p.images.missingAlt} without alt`, badge(p.images.missingAlt ? "warn" : "good", p.images.missingAlt ? `${p.images.missingAlt} no alt` : "All have alt")],
    [Share2, "Schema", p.schemaTypes.join(", ") || <em>None</em>, badge(p.schemaTypes.length ? "good" : "warn", p.schemaTypes.length ? `${p.schemaTypes.length} types` : "Missing")],
  ];
  return (
    <div className="audit-card fx-card">
      <div className="audit-card-head"><h3>Page at a glance</h3><small>The facts Google reads first</small></div>
      <div className="fx-grid">
        {items.map(([Icon, title, value, b]) => (
          <div className="fx-item" key={title}>
            <div className="fx-head"><span className="fx-ic"><Icon /></span><strong>{title}</strong>{b}</div>
            <div className="fx-val">{value}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

// mode "form": the public page; submitting opens the dashboard audit, which runs it.
const GATE_PERKS: [ReactNode, string, string][] = [
  [<GaugeIcon key="g" />, "SEO score out of 100", "65+ checks across meta, content, links and speed"],
  [<WrenchIcon key="w" />, "A fix for every issue", "Plain-English steps, most important first"],
  [<BotIcon key="b" />, "AI search readiness", "See if ChatGPT and Google AI can read your page"],
];

export default function AuditTool({ mode = "full" }: { mode?: "form" | "full" }) {
  const router = useRouter();
  const { session, profile, loading: authLoading } = useAuth();
  const [url, setUrl] = useState("");
  const [withSpeed, setWithSpeed] = useState(true);
  const [loading, setLoading] = useState(false);
  const [step, setStep] = useState(0);
  const [error, setError] = useState("");
  const [paywall, setPaywall] = useState("");
  const [report, setReport] = useState<Report | null>(null);
  const [speed, setSpeed] = useState<Speed | null>(null);
  const [speedState, setSpeedState] = useState<"idle" | "loading" | "error">("idle");
  const [speedError, setSpeedError] = useState("");
  const [status, setStatus] = useState<"all" | "issues" | "pass">("issues");
  const [category, setCategory] = useState("all");
  const [usage, setUsage] = useState<Usage | null>(null);
  const [upsell, setUpsell] = useState<Upsell | null>(null);
  const [downloading, setDownloading] = useState(false);
  const [signIn, setSignIn] = useState(false);
  const [signInNext, setSignInNext] = useState("/website-audit");
  const [auditMode, setAuditMode] = useState<"single" | BatchMode>("single");
  const [backTo, setBackTo] = useState<BatchMode | null>(null);
  const [batchRan, setBatchRan] = useState<Record<string, boolean>>({});
  const [resetKey, setResetKey] = useState(0);
  const [siteSaved, setSiteSaved] = useState<"" | "saving" | "saved" | "error">("");
  // "New audit": forget the saved results and show the intro and form again.
  const newAudit = () => {
    try { AUDIT_SESSION_KEYS.forEach(k => sessionStorage.removeItem(k)); } catch { /* blocked */ }
    setReport(null); setSpeed(null); setSpeedState("idle"); setBackTo(null); setBatchRan({}); setResetKey(k => k + 1); setSiteSaved(""); setError(""); setPaywall("");
    if (window.location.search.includes("url=")) window.history.replaceState(null, "", window.location.pathname);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const addSite = async () => {
    if (!report) return;
    setSiteSaved("saving");
    try {
      const res = await fetch("/api/sites", { method: "POST", headers: await authHeaders(), body: JSON.stringify({ url: new URL(report.finalUrl).origin, type: "website" }) });
      setSiteSaved(res.ok ? "saved" : "error");
    } catch { setSiteSaved("error"); }
  };
  const [fullShot, setFullShot] = useState(false);
  const resumed = useRef(false);
  const resultsRef = useRef<HTMLDivElement>(null);
  const pro = usage?.pro || profile?.plan === "pro";

  const loadUsage = useCallback(async () => {
    try {
      const res = await fetch("/api/tools/site-audit", { headers: await authHeaders() });
      if (res.ok) setUsage(await res.json());
    } catch { /* The meter is optional. */ }
  }, []);
  useEffect(() => { loadUsage(); }, [loadUsage, session?.access_token]);

  useEffect(() => {
    if (!loading) return;
    setStep(0);
    const timer = setInterval(() => setStep(s => Math.min(s + 1, STEPS.length - 1)), 1800);
    return () => clearInterval(timer);
  }, [loading]);

  // Guests sign in to unlock the full report; the audit re-runs on its own when they're back.
  const askToSignIn = () => {
    try { localStorage.setItem("linkpulse-audit-intent", report?.finalUrl || url); } catch { /* Storage can be blocked. */ }
    setSignIn(true);
  };
  useEffect(() => {
    if (mode === "form" || !session || resumed.current) return;
    let target = "";
    try { target = localStorage.getItem("linkpulse-audit-intent") || ""; localStorage.removeItem("linkpulse-audit-intent"); } catch { /* Storage can be blocked. */ }
    if (!target) return;
    resumed.current = true;
    setUrl(target);
    runAudit(target);
  }, [session]);

  // Links like /tools/audit?url=example.com (from the Chrome extension) fill in the site and run it in the
  // dashboard. On the public page the link only fills in the box: the audit itself runs in the dashboard.
  // Signed-out visitors get one audit, shown for a moment before the sign-in popup; after that they see the site filled in and the sign-in popup, and after
  // signing in they come back to this same link and the audit runs.
  const linkTarget = useRef<string | null>(null);
  const linkRan = useRef(false);
  useEffect(() => {
    if (authLoading) return;
    if (linkTarget.current === null) {
      const target = new URLSearchParams(window.location.search).get("url")?.trim() || "";
      linkTarget.current = target && target.length <= 2048 ? target : "";
      if (linkTarget.current) setUrl(linkTarget.current);
    }
    const target = linkTarget.current;
    if (mode === "full" && !linkRan.current) {
      const saved = loadSession<{ report: Report; speed: Speed | null; guest?: boolean }>();
      if (saved?.report && (!target || sameUrl(target, saved.report.url) || sameUrl(target, saved.report.finalUrl))) {
        linkRan.current = true;
        setReport(saved.report); setSpeed(saved.speed ?? null); setStatus("issues"); setCategory("all");
        // Run as a guest and now signed in: show that same report (it doesn't use up the free audit)
        // and add the speed test, which guests don't wait for.
        if (session && saved.guest) startSpeed(saved.report);
        return;
      }
    }
    if (!target || mode === "form" || linkRan.current) return;
    if (!session && guestCheckUsed("audit")) { setSignInNext(`${TOOL_PATHS.audit}?url=${encodeURIComponent(target)}`); setSignIn(true); return; }
    linkRan.current = true; resumed.current = true;
    setSignIn(false);
    runAudit(target);
  }, [authLoading, session]);

  function submit(event: FormEvent) {
    event.preventDefault();
    // Public page: the audit runs in the dashboard, which opens with the URL filled in
    // (guests get one audit there before the sign-in popup).
    const next = `${TOOL_PATHS.audit}?url=${encodeURIComponent(url.trim())}`;
    if (mode === "form") { router.push(next); return; }
    if (!session && guestCheckUsed("audit")) { setSignInNext(next); setSignIn(true); return; }
    runAudit(url);
  }

  function startSpeed(data: Report) {
    setSpeedState("loading");
    post<Speed>("/api/tools/pagespeed", { url: data.finalUrl, fullPage: true })
      .then(result => { setSpeed(result); setSpeedState("idle"); if (mode === "full") saveSession({ report: data, speed: result }); })
      .catch(cause => { setSpeedError((cause as Error).message); setSpeedState("error"); });
  }

  async function runAudit(target: string) {
    setError("");
    setPaywall("");
    if (usage && !usage.pro && usage.remaining === 0) {
      setPaywall("You've used your free audit.");
      setUpsell(LIMIT_UPSELL);
      return;
    }
    setLoading(true);
    setSpeed(null);
    setSpeedState("idle");
    try {
      const data = await post<Report>("/api/tools/site-audit", { url: target });
      setReport(data);
      if (!session) markGuestCheck("audit");
      if (mode === "full") { saveSession({ report: data, speed: null, guest: !session }); recordHistory(data); }
      if (data.usage) setUsage(data.usage);
      setStatus("issues");
      setCategory("all");
      // Google's test is slow, so it starts once the audit is in and fills in when ready.
      if (withSpeed && !data.teaser && session) startSpeed(data);
      requestAnimationFrame(() => resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
    } catch (cause) {
      if (cause instanceof ApiError && cause.status === 402) {
        setPaywall(cause.message);
        loadUsage();
      } else if (cause instanceof ApiError && (cause.status === 401 || (cause.status === 429 && !session))) {
        setError(cause.message);
        askToSignIn();
      } else setError((cause as Error).message);
    } finally {
      setLoading(false);
    }
  }

  async function downloadReport() {
    if (!report) return;
    if (!pro) return setUpsell({ title: "Download the PDF report", copy: "Every paid plan adds a branded PDF report with desktop and mobile screenshots, charts and every fix, ready to send to a client or developer. You also get unlimited audits." });
    setDownloading(true);
    setError("");
    try {
      const res = await fetch("/api/tools/audit-report", { method: "POST", headers: await authHeaders(), body: JSON.stringify({ report, speed }) });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new ApiError(res.status, data.error || "Couldn't create the report. Please try again.");
      }
      // The server sends a finished PDF, so it downloads like any file (no print dialog).
      const name = res.headers.get("content-disposition")?.match(/filename="([^"]+)"/)?.[1] ?? `seo-audit-${new URL(report.finalUrl).hostname}.pdf`;
      const anchor = document.createElement("a");
      anchor.href = URL.createObjectURL(await res.blob());
      anchor.download = name;
      anchor.click();
      setTimeout(() => URL.revokeObjectURL(anchor.href), 10_000);
    } catch (cause) {
      if (cause instanceof ApiError && cause.status === 402) setUpsell(PRO_UPSELL);
      else setError((cause as Error).message);
    } finally {
      setDownloading(false);
    }
  }

  function downloadCsv() {
    if (!report) return;
    if (!pro) return setUpsell({ title: "Export the audit", copy: "CSV export and branded PDF reports are part of every paid plan, along with unlimited audits." });
    const cell = (value: string) => `"${value.replace(/"/g, '""')}"`;
    const csv = ["category,check,status,impact,result,how_to_fix", ...report.checks.map(c =>
      [cell(report.categories.find(cat => cat.key === c.category)?.name ?? c.category), cell(c.title), c.status, c.impact, cell(c.value), cell(c.advice)].join(","),
    )].join("\n");
    const anchor = document.createElement("a");
    anchor.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    anchor.download = `website-audit-${new URL(report.finalUrl).hostname}.csv`;
    anchor.click();
    URL.revokeObjectURL(anchor.href);
  }

  const shown = report?.checks
    .filter(c => category === "all" || c.category === category)
    .filter(c => status === "all" || (status === "pass" ? c.status === "pass" : c.status === "warn" || c.status === "fail"))
    .sort((a, b) => status === "issues" ? (a.status === b.status ? 0 : a.status === "fail" ? -1 : 1) || IMPACT_RANK[a.impact] - IMPACT_RANK[b.impact] : 0) ?? [];
  const priorities = report?.checks
    .filter(c => c.status === "fail" || (c.status === "warn" && c.impact !== "low"))
    .sort((a, b) => IMPACT_RANK[a.impact] - IMPACT_RANK[b.impact] || (a.status === "fail" ? -1 : 1))
    .slice(0, 6) ?? [];
  const p = report?.page;
  const host = report ? new URL(report.finalUrl).hostname : "";
  const overall = report ? band(report.score) : null;
  const prevRun = report && mode === "full" && typeof window !== "undefined" ? previousOf(report) : null;

  return (
    <>
      <section className={`audit-hero${mode === "full" && ((auditMode === "single" && report) || (auditMode !== "single" && batchRan[auditMode])) ? " compact" : ""}`}>
        <div className="audit-hero-glow" />
        <div className="container audit-hero-grid">
          <div className="audit-hero-copy">
            <span className="eyebrow"><ScanSearch /> FREE SEO TOOL</span>
            <h1>Website SEO Audit: <span>65+ checks</span> in one report</h1>
            <p>Get an SEO score with clear fixes for meta tags, content, links, speed, security, Core Web Vitals and AI search. Sign in free and the audit opens in your dashboard; your first full audit is free.</p>
            {mode === "full" && (
              <div className="audit-modes" role="tablist" aria-label="Audit mode">
                {([["single", FileSearch, "Single page"], ["pages", Files, "All pages (sitemap)"], ["list", ListPlus, "URL list"], ["compare", Columns3, "Compare sites"]] as const).map(([key, Icon, label]) => (
                  <button type="button" role="tab" key={key} aria-selected={auditMode === key} className={auditMode === key ? "active" : ""} onClick={() => setAuditMode(key)}><Icon /> {label}{key !== "single" && !pro && <span className="mode-pro"><Crown /> PAID</span>}</button>
                ))}
              </div>
            )}
            {mode === "full" && (["pages", "list", "compare"] as const).map(m => (
              <div key={`${m}-${resetKey}`} hidden={auditMode !== m}>
                <AuditModes mode={m} active={auditMode === m} onNew={newAudit} onUpgrade={() => setUpsell({ title: "Audit many pages at once", copy: "Paid plans check every page in your sitemap, your own URL list (up to 25 pages) or up to 5 websites side by side, with charts and CSV export. Plus unlimited single-page audits and PDF reports." })} onRan={() => setBatchRan(r => ({ ...r, [m]: true }))} pro={!!pro} signedIn={!!session} initialUrl={url}
                  onOpen={(r: PageReport) => { setReport(r as unknown as Report); setSpeed(null); setSpeedState("idle"); setStatus("issues"); setCategory("all"); setBackTo(m); setAuditMode("single"); requestAnimationFrame(() => resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })); }}
                  onPaywall={message => { setPaywall(message); loadUsage(); }}
                  onNeedSignIn={() => { setSignInNext(TOOL_PATHS.audit); setSignIn(true); }} />
              </div>
            ))}
            {(mode !== "full" || auditMode === "single") && (
            <form className="audit-form" onSubmit={submit}>
              <div className="audit-form-row">
                <label className="audit-input">
                  <Globe />
                  <input value={url} onChange={e => setUrl(e.target.value)} required inputMode="url" placeholder="https://yourwebsite.com" aria-label="Website or page URL" />
                </label>
                <button className="button button-primary button-large" disabled={loading}>{loading ? <><LoaderCircle className="spin" /> Auditing…</> : <><ScanSearch /> Audit website</>}</button>
              </div>
              <div className="audit-form-meta">
                <label className="audit-check-toggle">
                  <input type="checkbox" checked={withSpeed} onChange={e => setWithSpeed(e.target.checked)} />
                  Include Core Web Vitals (Google, mobile)
                </label>
                <span className={`audit-quota ${pro ? "pro" : usage?.remaining === 0 ? "empty" : ""}`}>
                  {pro ? <><Crown /> Paid plan · unlimited audits</>
                    : usage?.remaining === 0 && session ? <><Lock /> Free audit used · paid plans are unlimited</>
                    : session ? <><Zap /> 1 free full audit</>
                    : usage && guestCheckUsed("audit") ? <><Zap /> Sign in free for your next audit</> : <><Zap /> Free audit · sign in to see the full report</>}
                </span>
              </div>
              {loading && (
                <ol className="audit-steps" aria-live="polite">
                  {STEPS.map((label, i) => <li key={label} className={i < step ? "done" : i === step ? "now" : ""}>{i < step ? <Check /> : i === step ? <LoaderCircle className="spin" /> : <span />} {label}</li>)}
                </ol>
              )}
              {error && <div className="form-message">{error}</div>}
            </form>
            )}
            {paywall && (
              <div className="audit-paywall">
                <span className="audit-paywall-icon"><Lock /></span>
                <div>
                  <strong>{paywall}</strong>
                  <p>Paid plans give you unlimited audits, PDF reports with screenshots, up to {LIBRARY_LABEL} backlink sources and full YouTube runs, from ₹{PRICE_MONTHLY} for 7 days. One-time payment, no auto-renewal.</p>
                  <div className="audit-paywall-actions">
                    <button type="button" className="button button-gold" onClick={() => setUpsell(LIMIT_UPSELL)}><Crown /> See plans</button>
                    {!session && <Link className="button button-secondary" href="/login">I already have a plan</Link>}
                  </div>
                </div>
              </div>
            )}
            <ul className="audit-hero-proof">
              <li><CircleCheck /> 65+ checks in 8 areas</li>
              <li><Gauge /> Core Web Vitals</li>
              <li><Bot /> AI search readiness</li>
              <li><FileDown /> PDF report on paid plans</li>
            </ul>
          </div>
          <HeroPreview />
        </div>
      </section>

      {mode === "full" && auditMode !== "single" && <section className="audit-results-section am-section"><div className="container" id="am-results" /></section>}

      {report && p && overall && auditMode === "single" && (
        <ResultLock next={`${TOOL_PATHS.audit}?url=${encodeURIComponent(report.url)}`} site={report.finalUrl} perks={GATE_PERKS}>
        <section className="audit-results-section" ref={resultsRef}>
          <div className="container audit-results">
            {backTo && <button type="button" className="button button-secondary am-back" onClick={() => { setAuditMode(backTo); setReport(null); }}>← Back to {backTo === "compare" ? "the comparison" : "all pages"}</button>}
            <div className="audit-card audit-site-bar">
              <div className="audit-site">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={p.favicon} alt="" width={28} height={28} onError={e => { e.currentTarget.style.visibility = "hidden"; }} />
                <div>
                  <strong>{host.replace(/^www\./, "")}</strong>
                  <a href={report.finalUrl} target="_blank" rel="noreferrer nofollow">{report.finalUrl} <ExternalLink /></a>
                  {p.title && <small className="audit-site-title">{p.title}</small>}
                </div>
              </div>
              {report.teaser ? (
              <div className="audit-actions">
                <button type="button" className="button button-primary" onClick={askToSignIn}><Lock /> Unlock the full report</button>
                <button type="button" className="button button-secondary" onClick={newAudit}><RotateCcw /> New audit</button>
              </div>
              ) : (
              <div className="audit-actions">
                <button type="button" className="button button-primary" onClick={downloadReport} disabled={downloading}>
                  {downloading ? <><LoaderCircle className="spin" /> Building PDF (~20 s)…</> : <><FileDown /> PDF report {!pro && <span className="audit-pro-tag"><Crown /> PAID</span>}</>}
                </button>
                <button type="button" className="button button-secondary" onClick={downloadCsv}><Download /> CSV {!pro && <Lock className="audit-lock" />}</button>
                {mode === "full" && session && <button type="button" className="button button-secondary" onClick={addSite} disabled={siteSaved === "saving" || siteSaved === "saved"}>{siteSaved === "saved" ? <><Check /> In my websites</> : siteSaved === "saving" ? <><LoaderCircle className="spin" /> Adding…</> : siteSaved === "error" ? <>Couldn&apos;t add, retry</> : <><Globe /> Add to my websites</>}</button>}
                <button type="button" className="button button-secondary" onClick={newAudit}><RotateCcw /> New audit</button>
              </div>
              )}
            </div>

            <div className="audit-overview ov2">
              <div className={`audit-card audit-score-card ${overall.tone}`}>
                <ScoreRing score={report.score} size={150} label="SEO score" percent />
                <div>
                  <span className={`audit-pill ${overall.tone}`}><overall.Icon /> {overall.label}</span>
                  <h2>SEO score for {host.replace(/^www\./, "")}</h2>
                  <p>{report.checks.length + (report.hiddenChecks ?? 0)} checks · {new Date(report.checkedAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}</p>
                  <StatusStack counts={report.counts} />
                  {prevRun && (() => {
                    const d = report.score - prevRun.score, pct = prevRun.score ? (d / prevRun.score) * 100 : 0;
                    const when = new Date(prevRun.at).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
                    return <span className={`sc-delta ${d > 0 ? "up" : d < 0 ? "down" : "same"}`} title={`Previous audit: ${prevRun.score}/100 on ${new Date(prevRun.at).toLocaleString("en-IN")}`}>
                      {d > 0 ? "▲" : d < 0 ? "▼" : "="} {d === 0 ? "No change" : `${d > 0 ? "+" : ""}${d} point${Math.abs(d) === 1 ? "" : "s"} (${pct > 0 ? "+" : ""}${pct.toFixed(1)}%)`} <small>since {when}</small>
                    </span>;
                  })()}
                </div>
                <div className="sc-stats"><StatTiles page={p} compact /></div>
              </div>
              <div className="audit-card sw-card">
                <div className="audit-card-head"><h3>Areas at a glance</h3><small>Each spoke is one area, scored out of 100</small></div>
                <div className="sw-wrap"><ScoreWeb categories={report.categories} /></div>
              </div>
            </div>
            <div className="audit-card area-card">
              <div className="audit-card-head"><h3>Score by area</h3><small>Click an area to see its checks</small></div>
              <CategoryBars prev={prevRun?.areas} categories={report.categories} active={category} onPick={key => { setCategory(key); setStatus(key === "all" ? "issues" : "all"); document.getElementById("audit-checks")?.scrollIntoView({ behavior: "smooth", block: "start" }); }} />
            </div>


            <FactsCard report={report} />

            <ToolPromos url={report.finalUrl} which={["generator", "authority"]} />

            <div className="ch-row three">
              <ChecksDonut counts={report.counts} />
              <IssuesByArea categories={report.categories} checks={report.checks} />
              <IssuesByImpact checks={report.checks} />
            </div>
            <GenerateBanner url={report.finalUrl} />
            <AiSection ai={p.ai} score={report.categories.find(c => c.key === "ai")?.score} checks={report.checks.filter(c => c.category === "ai")} />
            <PageMakeup links={p.links} images={p.images} />
            {p.tech && p.tech.length > 0 && <BuiltWith tech={p.tech} />}
            <ToolPromos url={report.finalUrl} which={["links", "pages"]} pro={!!pro} onUpgrade={() => setUpsell(PRO_UPSELL)} onAllPages={() => { setUrl(new URL(report.finalUrl).origin); setAuditMode("pages"); window.scrollTo({ top: 0, behavior: "smooth" }); }} />

            {priorities.length > 0 && (
              <div className="audit-card">
                <div className="audit-card-head"><h3>{report.teaser ? "Top issues found" : "Fix these first"}</h3><small>{report.teaser ? `${priorities.length} of ${report.counts.warn + report.counts.fail} issues shown` : "Failed and high-impact checks"}</small></div>
                <ol className="audit-priorities">
                  {priorities.map((c, i) => (
                    <li key={c.id}>
                      <span className="audit-num">{i + 1}</span>
                      <div>
                        <div className="audit-check-head"><strong>{c.title}</strong><span className={`audit-pill ${c.status === "fail" ? "weak" : "fair"}`}>{c.status === "fail" ? <CircleX /> : <CircleAlert />} {STATUS_LABEL[c.status]}</span><span className={`audit-pill impact-${c.impact}`}>{c.impact} impact</span></div>
                        <p>{c.advice}</p>
                      </div>
                    </li>
                  ))}
                </ol>
              </div>
            )}

            {report.teaser && (
              <div className="audit-lock-card">
                <span className="audit-lock-icon"><Lock /></span>
                <div>
                  <h3>{report.hiddenChecks} more checks are waiting</h3>
                  <p>Sign in free to unlock your full report: every check with its fix, Core Web Vitals, Google and social previews, and keyword and heading analysis. Your first full audit is free, no credit card.</p>
                  <ul><li><Check /> {report.counts.warn + report.counts.fail} issues with fixes</li><li><Check /> Core Web Vitals</li><li><Check /> Keyword and heading charts</li></ul>
                </div>
                <button type="button" className="button button-gold button-large" onClick={askToSignIn}>Sign in to see everything <Sparkles /></button>
              </div>
            )}

            {!report.teaser && <>
            {(speedState !== "idle" || speed) && (
              <div className="audit-card">
                <div className="audit-card-head"><h3><Gauge /> Core Web Vitals</h3><small>Google PageSpeed · mobile</small></div>
                {speedState === "loading" && <div className="audit-note"><LoaderCircle className="spin" /> Google is testing the page. This usually takes 15–30 seconds…</div>}
                {speedState === "error" && <div className="audit-note warn"><CircleAlert /> {speedError}</div>}
                {speed && (
                  <div className="audit-speed">
                    {speed.score !== null && <div className="audit-speed-score"><ScoreRing score={speed.score} size={120} label="Performance" /><span>Performance</span></div>}
                    <div className="audit-speed-body">
                      {speed.field && (speed.field.lcp || speed.field.inp || speed.field.cls)
                        ? <><p className="audit-speed-label">Real visitors, last 28 days</p><VitalBar metric={speed.field.lcp} kind="lcp" /><VitalBar metric={speed.field.inp} kind="inp" /><VitalBar metric={speed.field.cls} kind="cls" /></>
                        : <p className="audit-speed-label">Chrome doesn&apos;t have enough real-visitor data for this page yet. Lab results:</p>}
                      <div className="audit-lab">
                        {([["First paint", "fcp", "When the first text or image appears"], ["Largest paint", "lcp", "When the main content has loaded (aim under 2.5 s)"], ["Blocking time", "tbt", "How long the page can't respond to taps (aim under 200 ms)"], ["Layout shift", "cls", "How much things jump around while loading (aim under 0.1)"], ["Speed index", "si", "How quickly the page fills the screen"]] as const).map(([label, key, desc]) => (
                          <div key={key}><span>{label}</span><strong>{speed.lab[key].display}</strong><small className="audit-lab-desc">{desc}</small></div>
                        ))}
                      </div>
                      {speed.screenshots && (speed.screenshots.final || speed.screenshots.filmstrip.length > 0) && (
                        <div className="audit-shots">
                          {speed.screenshots.final && (
                            <figure className="audit-shot-final">
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img src={speed.screenshots.final} alt={`Mobile screenshot of ${host}`} />
                              <figcaption><ImageIcon /> Mobile view after loading{speed.screenshots.fullPage && <button type="button" onClick={() => setFullShot(true)}>See full page</button>}</figcaption>
                            </figure>
                          )}
                          {speed.screenshots.filmstrip.length > 0 && (
                            <div className="audit-filmstrip" aria-label="How the page loads">
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              {speed.screenshots.filmstrip.map(f => <figure key={f.ms}><img src={f.data} alt="" /><figcaption>{(f.ms / 1000).toFixed(1)} s</figcaption></figure>)}
                            </div>
                          )}
                        </div>
                      )}
                      {speed.opportunities.length > 0 && <ul className="audit-opps">{speed.opportunities.map(o => <li key={o.title}><Zap /> {o.title} <span>save ~{(o.savingsMs / 1000).toFixed(1)} s</span></li>)}</ul>}
                    </div>
                  </div>
                )}
              </div>
            )}

            <div className="audit-two">
              <div className="audit-card">
                <div className="audit-card-head"><h3>Google search preview</h3></div>
                <div className="serp-preview">
                  <div className="serp-site">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={p.favicon} alt="" width={18} height={18} onError={e => { e.currentTarget.style.visibility = "hidden"; }} />
                    <div><span>{host.replace(/^www\./, "")}</span><small>{report.finalUrl.replace(/^https?:\/\//, "").replace(/\/$/, "").replace(/\//g, " › ")}</small></div>
                  </div>
                  <div className="serp-title">{p.title ? (p.title.length > 60 ? `${p.title.slice(0, 59)}…` : p.title) : <em>No title tag</em>}</div>
                  <p>{p.description ? (p.description.length > 160 ? `${p.description.slice(0, 159)}…` : p.description) : <em>No meta description. Google will pick text from the page.</em>}</p>
                </div>
              </div>
              <div className="audit-card">
                <div className="audit-card-head"><h3>Social share preview</h3></div>
                <div className="social-preview">
                  {p.og.image
                    // eslint-disable-next-line @next/next/no-img-element
                    ? <img src={p.og.image} alt="" onError={e => { e.currentTarget.style.display = "none"; }} />
                    : <div className="social-empty">No og:image</div>}
                  <div><small>{host}</small><strong>{p.og.title || p.title || "No title"}</strong><p>{p.og.description || p.description || "No description"}</p></div>
                </div>
              </div>
            </div>

            <div className="audit-card" id="audit-checks">
              <div className="audit-toolbar">
                <div className="tool-filters" role="tablist">
                  {([["issues", "Issues", report.counts.warn + report.counts.fail], ["pass", "Passed", report.counts.pass], ["all", "All checks", report.checks.length]] as const).map(([key, label, n]) => (
                    <button type="button" role="tab" aria-selected={status === key} className={status === key ? "active" : ""} key={key} onClick={() => setStatus(key)}>{label} <span>{n}</span></button>
                  ))}
                </div>
                {category !== "all" && <button type="button" className="audit-clear" onClick={() => setCategory("all")}>{report.categories.find(c => c.key === category)?.name} ✕</button>}
              </div>
              <div className="audit-checks">
                {shown.map(c => {
                  const Icon = STATUS_ICONS[c.status];
                  const fix = FIX_LINKS[c.id];
                  return (
                    <div key={c.id} className={`audit-check ${c.status}`}>
                      <Icon className="audit-check-icon" />
                      <div>
                        <div className="audit-check-head">
                          <strong>{c.title}</strong>
                          <span className={`audit-pill ${c.status === "pass" ? "strong" : c.status === "fail" ? "weak" : c.status === "warn" ? "fair" : "muted"}`}>{STATUS_LABEL[c.status]}</span>
                          {c.status !== "pass" && c.status !== "info" && <span className={`audit-pill impact-${c.impact}`}>{c.impact} impact</span>}
                        </div>
                        <code>{c.value}</code>
                        <p>{c.advice}{fix && c.status !== "pass" && <> <Link href={fix[0]}>{fix[1]} →</Link></>}</p>
                      </div>
                    </div>
                  );
                })}
                {!shown.length && <div className="tool-empty">{status === "issues" ? "No issues in this section. Nice work!" : "Nothing to show."}</div>}
              </div>
            </div>

            <div className="audit-two">
              <div className="audit-card">
                <div className="audit-card-head"><h3>Top keywords</h3><small>Times used on the page</small></div>
                {p.keywords.length ? <MiniBars rows={p.keywords.map(k => ({ label: k.word, value: k.count, note: [k.inTitle && "in title", k.inH1 && "in H1", k.inDescription && "in description"].filter(Boolean).join(", ") || "not in title, H1 or description" }))} /> : <p className="audit-muted">No text found.</p>}
                <div className="tool-table-wrap audit-kw-table">
                  <table className="tool-table">
                    <thead><tr><th>Word</th><th>Title</th><th>Description</th><th>H1</th></tr></thead>
                    <tbody>{p.keywords.slice(0, 5).map(k => <tr key={k.word}><td><strong>{k.word}</strong></td>{[k.inTitle, k.inDescription, k.inH1].map((yes, i) => <td key={i}>{yes ? <CircleCheck className="audit-yes" aria-label="Yes" /> : <span className="audit-muted">–</span>}</td>)}</tr>)}</tbody>
                  </table>
                </div>
              </div>
              <div className="audit-card">
                <div className="audit-card-head"><h3>Heading structure</h3><small>{p.headings.length} headings</small></div>
                <MiniBars rows={[1, 2, 3, 4, 5, 6].map(level => ({ label: `H${level}`, value: p.headings.filter(h => h.level === level).length }))} />
                {p.headings.length > 0 && <ul className="audit-outline">{p.headings.map((h, i) => <li key={i} style={{ paddingLeft: (h.level - 1) * 14 }}><span>H{h.level}</span> {h.text || <em>empty</em>}</li>)}</ul>}
              </div>
            </div>

            </>}

            <ToolPromos url={report.finalUrl} which={["compare", "pdf"]} pro={!!pro} onUpgrade={() => setUpsell(PRO_UPSELL)}
              onCompare={() => { setUrl(new URL(report.finalUrl).origin); setAuditMode("compare"); window.scrollTo({ top: 0, behavior: "smooth" }); }}
              onPdf={downloadReport} />
            <MoreDetails url={report.finalUrl} standardPages={p.standardPages} hreflang={p.hreflang} />
            <ExtensionBanner />

            {!pro && !report.teaser && (
              <div className="audit-pro-banner">
                <div>
                  <span className="audit-pro-tag"><Crown /> PAID</span>
                  <h3>Send a professional PDF report</h3>
                  <p>Branded cover with desktop and mobile screenshots, score charts, Core Web Vitals and every fix explained. Plus unlimited audits, up to {LIBRARY_LABEL} backlink sources and full YouTube runs.</p>
                  <ul><li><Check /> Unlimited audits</li><li><Check /> PDF and CSV export</li><li><Check /> One-time payment, no auto-renewal</li></ul>
                </div>
                <div className="audit-pro-cta">
                  <strong>{PRICE_MONTHLY_REGULAR && <s className="was-price">₹{PRICE_MONTHLY_REGULAR}</s>}₹{PRICE_MONTHLY}<small> / 7 days</small></strong>
                  <button type="button" className="button button-gold button-large" onClick={() => setUpsell(PRO_UPSELL)}><Crown /> See plans</button>
                </div>
              </div>
            )}
          </div>
        </section>
        </ResultLock>
      )}

      {fullShot && speed?.screenshots?.fullPage && (
        <div className="modal-backdrop audit-shot-modal" role="presentation" onMouseDown={e => { if (e.target === e.currentTarget) setFullShot(false); }}>
          <div className="audit-shot-sheet" role="dialog" aria-modal="true" aria-label="Full page screenshot">
            <button type="button" className="audit-shot-close" onClick={() => setFullShot(false)} aria-label="Close"><XIcon /></button>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={speed.screenshots.fullPage} alt={`Full page screenshot of ${host}`} />
          </div>
        </div>
      )}
      {upsell && <UpgradeModal title={upsell.title} copy={upsell.copy} onClose={() => setUpsell(null)} />}
      {signIn && <SignInGate
        title={!session ? "Sign in to run your audit" : "Unlock your full SEO report"}
        copy={!session ? "Create your account and pick a plan. Your audit then starts right here." : "Sign in to see every check with its fix. Your audit re-runs automatically when you're back."}
        site={url}
        perks={GATE_PERKS}
        next={signInNext} onClose={() => setSignIn(false)} />}
    </>
  );
}
