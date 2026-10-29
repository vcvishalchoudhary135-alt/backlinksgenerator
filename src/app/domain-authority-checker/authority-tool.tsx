"use client";

import { FormEvent, useState } from "react";
import { Download, Gauge, Info, LoaderCircle } from "lucide-react";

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
type Checked = { openPageRank: Status; mozMetrics: Status; invalid: string[]; results: Row[] };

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

export default function AuthorityTool() {
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [data, setData] = useState<Checked | null>(null);
  const count = input.split(/[\n,]+/).filter(line => line.trim()).length;

  async function submit(event: FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/tools/authority", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ domains: input }) });
      const body = await res.json().catch(() => ({ error: "The server sent an unexpected response." }));
      if (body.error && !body.results?.length) throw new Error(body.error);
      setData(body);
    } catch (cause) {
      setError((cause as Error).message);
    } finally {
      setLoading(false);
    }
  }

  const estimated = data?.results.some(r => r.basis === "popularity");

  return (
    <div className="tool-app">
      <form className="tool-form stacked" onSubmit={submit}>
        <label className="tool-textarea">
          <span>Enter Domain Names <small>(one per line, max {MAX_DOMAINS})</small></span>
          <textarea value={input} onChange={e => setInput(e.target.value)} required rows={6} placeholder={"example.com\nyourdomain.com\nanotherwebsite.com"} />
        </label>
        <div className="tool-form-foot">
          <small className={count > MAX_DOMAINS ? "over" : ""}>{count} / {MAX_DOMAINS} domains</small>
          <button className="button button-primary button-large" disabled={loading || count > MAX_DOMAINS || count === 0}>{loading ? <><LoaderCircle className="spin" /> Checking...</> : <><Gauge /> Check DA PA</>}</button>
        </div>
      </form>
      {error && <div className="form-message">{error}</div>}

      {data && (
        <section className="tool-results da-pa-results">
          {data.invalid.length > 0 && <div className="tool-note warn"><Info /> Skipped invalid domain(s): {data.invalid.join(", ")}</div>}
          {data.mozMetrics !== "ok" && data.mozMetrics !== "not-configured" && <div className="tool-note warn"><Info /> DA/PA data could not be fetched for some domains{data.mozMetrics === "quota" ? " (rate limit reached)" : ""}. Please try again later.</div>}
          {estimated && <div className="tool-note"><Info /> Some results show estimated Authority Score based on Tranco popularity due to missing link data.</div>}
          <div className="tool-toolbar">
            <strong>Results for {data.results.length} domain{data.results.length > 1 ? "s" : ""}</strong>
            <div className="tool-actions"><button type="button" className="button button-secondary" onClick={() => download(data.results)}><Download /> Export CSV</button></div>
          </div>
          <div className="da-pa-legend">
            <span className="da-pa-legend-title">Spam Score:</span>
            <span className="da-pa-legend-item"><span className="da-pa-dot ok" /> 0-30% Low</span>
            <span className="da-pa-legend-item"><span className="da-pa-dot warn" /> 31-60% Medium</span>
            <span className="da-pa-legend-item"><span className="da-pa-dot bad" /> 61-100% High</span>
          </div>
          <div className="tool-table-wrap da-pa-table-wrap">
            <table className="tool-table da-pa-table">
              <thead>
                <tr>
                  <th className="col-domain">Domain</th>
                  <th className="col-da">DA</th>
                  <th className="col-pa">PA</th>
                  <th className="col-spam">Spam Score</th>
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
    </div>
  );
}
