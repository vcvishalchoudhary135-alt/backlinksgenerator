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

function tier(score: number) {
  return score >= 60 ? "strong" : score >= 35 ? "good" : score >= 15 ? "fair" : "weak";
}

// Moz Spam Score is the percentage of sites with similar features that Google penalised.
function spamLevel(spam: number) {
  return spam <= 30 ? ["ok", "Low"] : spam <= 60 ? ["warn", "Medium"] : ["bad", "High"];
}

function MozScore({ value }: { value: number | null }) {
  if (value === null) return <span className="tool-tag muted">–</span>;
  return <div className={`score compact ${tier(value)}`}><strong>{Math.round(value)}</strong><span className="score-bar"><i style={{ width: `${value}%` }} /></span></div>;
}

function download(rows: Row[]) {
  const csv = ["domain,domain_authority,page_authority,spam_score,authority_score,score_basis,open_page_rank,referring_domains,tranco_rank,registered", ...rows.map(r =>
    [r.domain, r.moz_da ?? "", r.moz_pa ?? "", r.spam_score ?? "", r.score ?? "", r.basis ?? "", r.open_page_rank ?? "", r.referring_domains ?? "", r.tranco_rank ?? "", r.registered_at?.slice(0, 10) ?? ""].join(","),
  )].join("\n");
  const anchor = document.createElement("a");
  anchor.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
  anchor.download = "authority-scores.csv";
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
      if (!res.ok) throw new Error(body.error || `Request failed (${res.status}).`);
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
          <span>Domains or URLs <small>one per line, up to {MAX_DOMAINS}</small></span>
          <textarea value={input} onChange={e => setInput(e.target.value)} required rows={5} placeholder={"example.com\nhttps://www.wikipedia.org\nyourwebsite.in"} />
        </label>
        <div className="tool-form-foot">
          <small className={count > MAX_DOMAINS ? "over" : ""}>{count} / {MAX_DOMAINS} domains</small>
          <button className="button button-primary button-large" disabled={loading || count > MAX_DOMAINS}>{loading ? <><LoaderCircle className="spin" /> Checking… (about 1 sec per domain)</> : <><Gauge /> Check DA PA</>}</button>
        </div>
      </form>
      {error && <div className="form-message">{error}</div>}

      {data && (
        <section className="tool-results">
          {data.invalid.length > 0 && <div className="tool-note warn"><Info /> Skipped, not a valid domain: {data.invalid.join(", ")}</div>}
          {data.mozMetrics !== "ok" && data.mozMetrics !== "not-configured" && <div className="tool-note warn"><Info /> DA and PA couldn’t be loaded for some domains right now{data.mozMetrics === "quota" ? " because the daily limit was reached" : ""}. Please try again later.</div>}
          {estimated && <div className="tool-note"><Info /> Scores marked “estimated” are based on Tranco popularity, because link data wasn’t available for that domain{data.openPageRank !== "ok" ? " right now" : ""}.</div>}
          <div className="tool-toolbar">
            <strong>{data.results.length} domain{data.results.length > 1 ? "s" : ""} checked</strong>
            <div className="tool-actions"><button type="button" className="button button-secondary" onClick={() => download(data.results)}><Download /> CSV</button></div>
          </div>
          <div className="tool-table-wrap">
            <table className="tool-table authority">
              <thead><tr><th>Domain</th><th title="Moz Domain Authority">DA</th><th title="Moz Page Authority of the home page">PA</th><th title="Moz Spam Score">Spam Score</th><th title="Our open-data score from Open PageRank">Authority Score</th><th>Tranco rank</th><th>Domain age</th></tr></thead>
              <tbody>
                {data.results.map(row => (
                  <tr key={row.domain}>
                    <td className="link-cell"><strong>{row.domain}</strong></td>
                    <td><MozScore value={row.moz_da} /></td>
                    <td><MozScore value={row.moz_pa} /></td>
                    <td>{row.spam_score === null ? <span className="tool-tag muted">–</span> : <span className={`tool-tag ${spamLevel(row.spam_score)[0]}`}>{Math.round(row.spam_score)}% · {spamLevel(row.spam_score)[1]}</span>}</td>
                    <td title={row.open_page_rank === null ? undefined : `Open PageRank ${row.open_page_rank.toFixed(2)} / 10${row.referring_domains ? ` · ${row.referring_domains.toLocaleString()} referring domains` : ""}`}>
                      {row.score === null ? <span className="tool-tag muted">Not enough data</span> : (
                        <div className={`score ${tier(row.score)}`}>
                          <strong>{row.score}</strong>
                          <span className="score-bar"><i style={{ width: `${row.score}%` }} /></span>
                          {row.basis === "popularity" && <small>estimated</small>}
                        </div>
                      )}
                    </td>
                    <td>{row.tranco_rank ? `#${row.tranco_rank.toLocaleString()}` : <span className="tool-tag muted">Unranked</span>}</td>
                    <td title={row.registered_at ? `Registered ${row.registered_at.slice(0, 10)}` : undefined}>{age(row.registered_at)}</td>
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
