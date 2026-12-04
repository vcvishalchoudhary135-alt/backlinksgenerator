"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { guestCheckUsed, markGuestCheck, takeToolIntent, TOOL_PATHS } from "../../lib/tool-intent";
import { SignInGate, useAuth } from "../routes";
import { ToolPromos } from "../website-audit/audit-extras";
import { CheckCircle2, Clock3, Download, Gauge, Globe, Info, LoaderCircle, ShieldCheck } from "lucide-react";

type Row = {
  domain: string;
  moz_da: number | null;
  moz_pa: number | null;
  spam_score: number | null;
  score: number | null;
  basis: "links" | "popularity" | null;
  open_page_rank: number | null;
  opr_rank: number | null;
  referring_domains: number | null;
  tranco_rank: number | null;
  registered_at: string | null;
  expires_at: string | null;
  cached: boolean;
};
type Status = "ok" | "not-configured" | "unavailable" | "quota";
type Checked = { openPageRank: Status; mozMetrics: Status; mozSource?: "moz-api" | null; invalid: string[]; results: Row[] };

const MAX_DOMAINS = 10;

function age(registered: string | null) {
  if (!registered) return "–";
  const months = Math.floor((Date.now() - new Date(registered).getTime()) / (30.44 * 86_400_000));
  if (months < 1) return "New";
  const years = Math.floor(months / 12);
  return years ? `${years} yr${years > 1 ? "s" : ""}${months % 12 ? ` ${months % 12} mo` : ""}` : `${months} mo`;
}

function daPaTier(score: number) {
  if (score >= 70) return "strong";
  if (score >= 50) return "good";
  if (score >= 30) return "fair";
  if (score >= 10) return "low";
  return "very-low";
}

function spamLevel(spam: number) {
  return spam <= 1 ? ["ok", "Very Low"] : spam <= 30 ? ["ok", "Low"] : spam <= 60 ? ["warn", "Medium"] : ["bad", "High"];
}

function DAPaBadge({ value, label }: { value: number | null; label: "DA" | "PA" }) {
  if (value === null || value === undefined) return <span className="da-pa-badge muted">–</span>;
  const v = Math.round(value);
  return (
    <div className={`da-pa-badge ${daPaTier(v)}`} title={`${label} ${v}`}>
      <span className="da-pa-badge-label">{label}</span>
      <span className="da-pa-badge-value">{v}</span>
    </div>
  );
}

function download(rows: Row[]) {
  const csv = ["domain,domain_authority,page_authority,spam_score,authority_score,score_basis,open_page_rank,referring_domains,tranco_rank,registered", ...rows.map(r =>
    [r.domain, r.moz_da ?? "", r.moz_pa ?? "", r.spam_score ?? "", r.score ?? "", r.basis ?? "", r.open_page_rank ?? "", r.referring_domains ?? "", r.tranco_rank ?? "", r.registered_at?.slice(0, 10) ?? ""].join(","),
  )].join("\n");
  const anchor = document.createElement("a");
  anchor.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
  anchor.download = "da-pa-checker-results.csv";
  anchor.click();
  URL.revokeObjectURL(anchor.href);
}

// mode "form": the public page; submitting opens the dashboard tool, which runs the check.
// Sample result for the banner (clearly labelled), in the Website audit's card style.
function AuthorityPreview() {
  const rows = [["Domain Authority", 42], ["Page Authority", 38], ["Authority Score", 46], ["OpenPageRank", 51]] as const;
  const r = 52, c = 2 * Math.PI * r;
  return (
    <div className="audit-hero-visual" aria-hidden="true">
      <div className="audit-hero-visual-top"><span><Globe /> example.com</span><em>Sample report</em></div>
      <div className="audit-hero-visual-score">
        <svg className="audit-ring fair" width={116} height={116} viewBox="0 0 120 120">
          <circle cx="60" cy="60" r={r} className="track" />
          <circle cx="60" cy="60" r={r} className="fill" strokeDasharray={c} strokeDashoffset={c * (1 - 42 / 100)} />
          <text x="60" y="62" textAnchor="middle" className="num">42</text>
          <text x="60" y="80" textAnchor="middle" className="of">DA</text>
        </svg>
        <div><strong>Good authority</strong><small>Spam score 1% · low</small><div className="audit-stack"><i className="pass" style={{ width: "96%" }} /><i className="fail" style={{ width: "4%" }} /></div></div>
      </div>
      <div className="audit-bars static">
        {rows.map(([name, value]) => (
          <div className={`audit-bar-row ${value >= 50 ? "strong" : "fair"}`} key={name}>
            <span className="audit-bar-name">{name}</span>
            <span className="audit-bar-track"><i style={{ width: `${value}%` }} /></span>
            <span className="audit-bar-value">{name === "OpenPageRank" ? `${value / 10}` : value}</span>
          </div>
        ))}
      </div>
      <div className="audit-hero-visual-pdf"><ShieldCheck /> Tranco rank #48,210 · 9 years old <span>CSV</span></div>
    </div>
  );
}

// hero: inside the dashboard, the form sits in a purple banner like the Website audit's,
// with a sample result card beside it.
export default function AuthorityTool({ mode = "full", hero = false }: { mode?: "form" | "full"; hero?: boolean }) {
  const router = useRouter();
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [data, setData] = useState<Checked | null>(null);
  const count = input.split(/[\n,]+/).filter(line => line.trim()).length;

  // Dashboard: run what was entered on the public page (/tools/authority?domains=...), or a site's
  // "Check authority" button. Signed-out visitors get one check; after that they see the
  // domains filled in and the sign-in popup, and the check runs when they come back signed in.
  const { session, loading: authLoading } = useAuth();
  const [signIn, setSignIn] = useState(false);
  const [signInNext, setSignInNext] = useState<string>(TOOL_PATHS.authority);
  const linkTarget = useRef<string | null>(null);
  const linkRan = useRef(false);
  useEffect(() => {
    if (mode !== "full" || authLoading) return;
    if (linkTarget.current === null) {
      const fromLink = new URLSearchParams(window.location.search).get("domains")?.trim() || "";
      const intent = takeToolIntent<{ domains: string }>("authority");
      linkTarget.current = (fromLink || intent?.domains || "").slice(0, 2000);
      if (linkTarget.current) setInput(linkTarget.current);
    }
    const target = linkTarget.current;
    if (!target || linkRan.current) return;
    if (!session && guestCheckUsed("authority")) { askSignIn(target); return; }
    linkRan.current = true;
    setSignIn(false);
    run(target);
  }, [mode, authLoading, session]);

  function askSignIn(domains: string) {
    setSignInNext(`${TOOL_PATHS.authority}?domains=${encodeURIComponent(domains)}`);
    setSignIn(true);
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    // Public page: the check runs in the dashboard (signed-out visitors get one before signing in).
    if (mode === "form") {
      setLoading(true);
      router.push(`${TOOL_PATHS.authority}?domains=${encodeURIComponent(input.trim())}`);
      return;
    }
    if (!session && guestCheckUsed("authority")) { askSignIn(input.trim()); return; }
    run(input);
  }

  async function run(domains: string) {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/tools/authority", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ domains }) });
      const body = await res.json().catch(() => ({ error: "The server sent an unexpected response." }));
      if (body.error && !body.results?.length) throw new Error(body.error);
      setData(body);
      if (!session) markGuestCheck("authority");
    } catch (cause) {
      setError((cause as Error).message);
    } finally {
      setLoading(false);
    }
  }

  // Without any Moz data the three Moz columns would only show dashes.
  const hasMoz = data?.results.some(r => r.moz_da !== null || r.moz_pa !== null || r.spam_score !== null);
  const estimated = data?.results.some(r => r.basis === "popularity");

  const form = (
      <form className={hero ? "audit-form tool-hero-form" : "tool-form stacked"} onSubmit={submit}>
        <label className="tool-textarea">
          <span>Enter Domain Names <small>(one per line, max {MAX_DOMAINS})</small></span>
          <textarea value={input} onChange={e => setInput(e.target.value)} required rows={hero ? 3 : 6} placeholder={"example.com\nyourdomain.com\nanotherwebsite.com"} />
        </label>
        <div className="tool-form-foot">
          <small className={count > MAX_DOMAINS ? "over" : ""}>{count} / {MAX_DOMAINS} domains</small>
          <button className="button button-primary button-large" disabled={loading || count > MAX_DOMAINS || count === 0}>{loading ? <><LoaderCircle className="spin" /> Checking...</> : <><Gauge /> Check DA PA</>}</button>
        </div>
      </form>
  );
  const results = (
    <>
      {data && (
        <section className="tool-results da-pa-results">
          {data.invalid.length > 0 && <div className="tool-note warn"><Info /> Skipped invalid domain(s): {data.invalid.join(", ")}</div>}
          {!hasMoz ? <div className="tool-note warn"><Info /> DA, PA and Spam Score aren't available right now{data.mozMetrics === "quota" ? " because the free limit is used up" : ""}. Here is the other data we found.</div>
            : data.mozMetrics !== "ok" && data.mozMetrics !== "not-configured" && <div className="tool-note warn"><Info /> DA/PA data could not be fetched for some domains{data.mozMetrics === "quota" ? " (limit reached)" : ""}. Please try again later.</div>}
          {estimated && <div className="tool-note"><Info /> Some results show estimated Authority Score based on Tranco popularity due to missing link data.</div>}
          <div className="tool-toolbar">
            <strong>Results for {data.results.length} domain{data.results.length > 1 ? "s" : ""}</strong>
            <div className="tool-actions"><button type="button" className="button button-secondary" onClick={() => download(data.results)}><Download /> Export CSV</button></div>
          </div>
          {data.mozSource && (
            <a className="da-pa-credit" href="https://moz.com" target="_blank" rel="nofollow noreferrer">
              Domain Authority, Page Authority and Spam Score from the Moz API
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/moz-logo.png" alt="Moz" height={24} />
            </a>
          )}
          {hasMoz && <div className="da-pa-legend">
            <span className="da-pa-legend-title">Spam Score:</span>
            <span className="da-pa-legend-item"><span className="da-pa-dot ok" /> 0-30% Low</span>
            <span className="da-pa-legend-item"><span className="da-pa-dot warn" /> 31-60% Medium</span>
            <span className="da-pa-legend-item"><span className="da-pa-dot bad" /> 61-100% High</span>
          </div>}
          <div className="tool-table-wrap da-pa-table-wrap">
            <table className="tool-table da-pa-table">
              <thead>
                <tr>
                  <th className="col-domain">Domain</th>
                  {hasMoz && <><th className="col-da">DA</th><th className="col-pa">PA</th><th className="col-spam">Spam Score</th></>}
                  <th className="col-auth">Authority Score</th>
                  <th className="col-tranco">Tranco Rank</th>
                  <th className="col-age">Domain Age</th>
                </tr>
              </thead>
              <tbody>
                {data.results.map((row, idx) => (
                  <tr key={row.domain}>
                    <td className="col-domain">
                      <div className="da-pa-domain">
                        <span className="da-pa-num">{idx + 1}</span>
                        <img src={`https://www.google.com/s2/favicons?domain=${row.domain}&sz=32`} alt="" className="da-pa-favicon" loading="lazy" />
                        <span className="da-pa-domain-name">{row.domain}</span>
                      </div>
                    </td>
                    {hasMoz && <>
                    <td className="col-da"><DAPaBadge value={row.moz_da} label="DA" /></td>
                    <td className="col-pa"><DAPaBadge value={row.moz_pa} label="PA" /></td>
                    <td className="col-spam">
                      {row.spam_score === null ? <span className="da-pa-muted">–</span> : (
                        <div className={`da-pa-spam ${spamLevel(row.spam_score)[0]}`}>
                          <span className="da-pa-spam-value">{Math.round(row.spam_score)}%</span>
                          <span className="da-pa-spam-label">{spamLevel(row.spam_score)[1]}</span>
                        </div>
                      )}
                    </td>
                    </>}
                    <td className="col-auth" title={row.open_page_rank === null ? undefined : `Open PageRank ${row.open_page_rank.toFixed(2)} / 10${row.referring_domains ? ` · ${row.referring_domains.toLocaleString()} referring domains` : ""}`}>
                      {row.score === null ? <span className="da-pa-muted">–</span> : (
                        <div className="da-pa-auth">
                          <span className="da-pa-auth-value">{row.score}</span>
                          {row.basis === "popularity" && <span className="da-pa-auth-est">Est.</span>}
                        </div>
                      )}
                    </td>
                    <td className="col-tranco">{row.tranco_rank ? <span className="da-pa-tranco">#{row.tranco_rank.toLocaleString()}</span> : <span className="da-pa-muted">–</span>}</td>
                    <td className="col-age" title={row.registered_at ? `Registered ${row.registered_at.slice(0, 10)}` : undefined}><span className="da-pa-age">{age(row.registered_at)}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
      {/* Other tools for the first domain checked (dashboard only). */}
      {data && mode === "full" && data.results.length > 0 && (
        <div className="da-promos">
          <ToolPromos url={`https://${data.results[0].domain}`} which={["generator", "audit"]} />
        </div>
      )}
    </>
  );

  const gate = signIn && (
    <SignInGate
      title="Sign in to check DA / PA"
      copy="Create your free account in seconds. Your check starts right here as soon as you're in."
      site={input.split(/[\n,]+/).map(d => d.trim()).filter(Boolean).slice(0, 3).join(", ") + (count > 3 ? ` +${count - 3} more` : "")}
      perks={[
        [<Gauge key="g" />, "Moz DA, PA and Spam Score", "For up to 10 domains at once, side by side"],
        [<ShieldCheck key="s" />, "Authority Score and Tranco rank", "A second opinion from open link data"],
        [<Download key="d" />, "Export to CSV", "Keep every result in your free dashboard"],
      ]}
      ready={count > 1 ? `${count} domains ready to check` : "Ready to check"}
      next={signInNext} onClose={() => setSignIn(false)} />
  );

  if (hero) {
    return (
      <>
        <section className="audit-hero tool-hero">
          <div className="audit-hero-glow" />
          <div className="container audit-hero-grid">
            <div className="audit-hero-copy">
              <span className="eyebrow"><Gauge /> FREE SEO TOOL</span>
              <h1>DA PA Checker: <span>10 domains</span> at once.</h1>
              <p>Check Moz Domain Authority, Page Authority and Spam Score, plus OpenPageRank, Tranco rank and domain age, side by side in one table.</p>
              {form}
              {error && <div className="form-message">{error}</div>}
              <ul className="audit-hero-proof">
                <li><CheckCircle2 /> Moz DA, PA and spam score</li>
                <li><Gauge /> OpenPageRank and Tranco rank</li>
                <li><Clock3 /> Domain age</li>
                <li><Download /> CSV export</li>
              </ul>
            </div>
            <AuthorityPreview />
          </div>
        </section>
        {data && <div className="panel ws-tool-panel"><div className="tool-app">{results}</div></div>}
        {gate}
      </>
    );
  }

  return (
    <div className="tool-app">
      {form}
      {error && <div className="form-message">{error}</div>}

      {results}
      {gate}
    </div>
  );
}
