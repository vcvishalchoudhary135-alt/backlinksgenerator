"use client";

import NextLink from "next/link";
import { useRouter } from "next/navigation";
import {
  Activity,
  ArrowLeft,
  BarChart3,
  CircleHelp,
  CreditCard,
  Crown,
  Download,
  FileText,
  LayoutDashboard,
  LifeBuoy,
  LoaderCircle,
  LogOut,
  Menu,
  MessageSquare,
  Moon,
  Pencil,
  RefreshCw,
  Search,
  Send,
  Sun,
  Upload,
  UserPlus,
  Users,
  Wallet,
  Wrench,
  X,
  Zap,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import type { ChangeEvent, ReactNode } from "react";
import { adminApi, adminSupabase } from "../../lib/supabase";
import { BarList, ColumnChart, compact, shortDate } from "./charts";
import { answerLabel, QUESTIONS } from "../../lib/onboarding";
import type { OnboardingAnswers } from "../../lib/onboarding";
import { PLANS, TIERS, toTier } from "../../lib/site";
import type { Tier } from "../../lib/site";

type Stats = {
  days: number;
  currency: string;
  paymentMode: "live" | "test" | "unconfigured";
  usageTracked: boolean;
  kpis: {
    totalUsers: number; newUsers: number; proUsers: number; midUsers?: number; liteUsers?: number; freeUsers: number; activeUsers: number;
    runs: number; guestRuns: number | null; uniqueGuests: number | null; guestsConverted: number | null; links: number; revenue: number; revenueAllTime: number; payingUsers: number;
  };
  daily: { date: string; signups: number; runs: number; links: number; guestRuns: number; revenue: number }[];
  users: AdminUser[];
  payments: { id: string; email: string; period: string; tier?: Tier | null; amount: number; currency: string; status: string; razorpay_payment_id: string | null; created_at: string; paid_at: string | null }[];
  topTargets: { host: string; runs: number }[];
};

type AdminUser = {
  id: string; email: string; plan: "free" | "pro"; tier?: Tier | null; pro_until: string | null; created_at: string;
  last_sign_in_at: string | null; provider: string; device?: string | null; last_seen_at?: string | null; runs_today: number; runs_total: number;
  runs_window: number; links_total: number; last_run_at: string | null; paid_total: number;
  onboarding?: OnboardingAnswers | null;
};

type Template = { id: string; name: string; template: string; category: string; type: string; tier: string; active: boolean; domain_rank?: number | null };

const TABS = ["Overview", "Onboarding", "Support", "Follow-ups", "Pending runs", "Tools", "Users", "Payments", "Templates"] as const;
type Tab = (typeof TABS)[number];

const TAB_ICONS: Record<Tab, LucideIcon> = { Overview: LayoutDashboard, Onboarding: MessageSquare, Support: LifeBuoy, "Follow-ups": Send, "Pending runs": Zap, Tools: Wrench, Users, Payments: CreditCard, Templates: FileText };
const TAB_NOTES: Record<Tab, string> = {
  Overview: "Live platform metrics",
  Onboarding: "What users told us when they signed up",
  Support: "Questions, bug reports and feature ideas",
  "Follow-ups": "People worth a personal message",
  "Pending runs": "Weekly runs due for paid customers",
  Tools: "Who used which tool",
  Users: "Accounts, plans and usage",
  Payments: "Checkouts and receipts",
  Templates: "The link library",
};

export default function AdminDashboard() {
  const router = useRouter();
  const [state, setState] = useState<"loading" | "ready">("loading");
  const [tab, setTab] = useState<Tab>("Overview");
  const [days, setDays] = useState(30);
  const [stats, setStats] = useState<Stats | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [pendingCount, setPendingCount] = useState<number | null>(null);
  // Tickets with a message the admin hasn't opened: shown as a badge on the Support tab.
  const [supportUnread, setSupportUnread] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);
  const [adminEmail, setAdminEmail] = useState("");

  const load = async (range = days) => {
    setBusy(true);
    setError("");
    try {
      setStats(await adminApi<Stats>(`/admin/stats?days=${range}`));
      setState("ready");
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "Could not load the dashboard.";
      // Not signed in to the admin session, or not the admin: back to the admin login.
      if (/admin access|sign in/i.test(message)) return signOut();
      setError(message);
      setState("ready");
    } finally {
      setBusy(false);
    }
  };

  const signOut = async () => {
    await adminSupabase.auth.signOut();
    router.replace("/admin/login");
  };

  useEffect(() => {
    try { document.documentElement.dataset.theme = localStorage.getItem("linkpulse-theme") === "dark" ? "dark" : "light"; } catch { /* storage blocked */ }
    adminSupabase.auth.getSession().then(({ data }) => {
      if (!data.session) return router.replace("/admin/login");
      setAdminEmail(data.session.user.email ?? "");
      load();
      // Reminder of this week's pending runs, shown on sign-in.
      adminApi<{ pending: unknown[] }>("/admin/pending").then(result => setPendingCount(result.pending.length)).catch(() => undefined);
      adminApi<{ counts: { unread: number } | null }>("/admin/support").then(result => setSupportUnread(result.counts?.unread ?? 0)).catch(() => undefined);
    });
  }, []);

  if (state === "loading") return <div className="ad-center"><LoaderCircle className="spin" /> Loading admin dashboard…</div>;

  return (
    <div className="ad-page">
      <div className="ad-ambient" aria-hidden="true" />
      {menuOpen && <button className="ad-scrim" onClick={() => setMenuOpen(false)} aria-label="Close menu" />}
      <aside className={menuOpen ? "ad-sidebar open" : "ad-sidebar"}>
        <div className="ad-brand"><span><Activity size={18} /></span><div><strong>Admin Panel</strong><small>Backlink Generator</small></div><button className="ad-sidebar-close" onClick={() => setMenuOpen(false)} aria-label="Close menu"><X /></button></div>
        <nav className="ad-tabs" role="tablist" aria-orientation="vertical">
          {TABS.map(name => {
            const Icon = TAB_ICONS[name];
            return <button key={name} role="tab" aria-selected={tab === name} className={tab === name ? "active" : ""} onClick={() => { setTab(name); setMenuOpen(false); }}><Icon /> {name}{name === "Pending runs" && !!pendingCount && <span className="ad-count">{pendingCount}</span>}{name === "Support" && !!supportUnread && <span className="ad-count">{supportUnread}</span>}</button>;
          })}
        </nav>
        <div className="ad-sidebar-foot">
          <NextLink className="ad-side-link" href="/"><ArrowLeft /> View site</NextLink>
          <div className="ad-admin"><span>{adminEmail[0]?.toUpperCase() ?? "A"}</span><div><strong>{adminEmail || "Admin"}</strong><small>Administrator</small></div></div>
          <button className="ad-side-link danger" onClick={signOut}><LogOut /> Sign out</button>
        </div>
      </aside>

      <div className="ad-body">
      <header className="ad-header">
        <button className="ad-menu" onClick={() => setMenuOpen(true)} aria-label="Open menu"><Menu /></button>
        <div className="ad-title"><strong>{tab}</strong><small>{TAB_NOTES[tab]}</small></div>
        <div className="ad-header-actions">
          {stats && <PaymentModeBadge mode={stats.paymentMode} />}
          <ThemeToggle />
        </div>
      </header>

      <main className="ad-main">
        {!!pendingCount && tab !== "Pending runs" && (
          <div className="ad-notice ad-reminder"><Zap /> <span><strong>{pendingCount} weekly {pendingCount === 1 ? "run is" : "runs are"} pending.</strong> Paid customers' saved sites are due for this week's run.</span><button className="button button-primary" onClick={() => setTab("Pending runs")}>Open pending runs</button></div>
        )}
        {tab !== "Templates" && tab !== "Pending runs" && tab !== "Onboarding" && (
          <div className="ad-filters">
            <div className="ad-segmented" role="group" aria-label="Date range">
              {[7, 30, 90].map(range => <button key={range} className={days === range ? "active" : ""} onClick={() => { setDays(range); load(range); }}>Last {range} days</button>)}
            </div>
            <button className="button button-secondary" onClick={() => load()} disabled={busy}><RefreshCw className={busy ? "spin" : ""} /> Refresh</button>
          </div>
        )}
        {error && <div className="ad-error"><CircleHelp /> {error}</div>}
        {stats && tab === "Overview" && <Overview stats={stats} />}
        {stats && tab === "Users" && <UsersTab stats={stats} reload={() => load()} />}
        {stats && tab === "Onboarding" && <OnboardingTab stats={stats} />}
        {stats && tab === "Payments" && <PaymentsTab stats={stats} />}
        {tab === "Templates" && <TemplatesTab />}
        {tab === "Pending runs" && <PendingTab onCount={setPendingCount} />}
        {tab === "Tools" && <ToolsTab days={days} />}
        {tab === "Support" && <SupportTab onUnread={setSupportUnread} />}
        {tab === "Follow-ups" && <FollowUpsTab />}
      </main>
      </div>
    </div>
  );
}

function ThemeToggle() {
  const [dark, setDark] = useState(false);
  useEffect(() => setDark(document.documentElement.dataset.theme === "dark"), []);
  const toggle = () => {
    const next = !dark;
    setDark(next);
    document.documentElement.dataset.theme = next ? "dark" : "light";
    try { localStorage.setItem("linkpulse-theme", next ? "dark" : "light"); } catch { /* storage blocked */ }
  };
  return <button className="button button-ghost icon-button" onClick={toggle} aria-label={`Use ${dark ? "light" : "dark"} theme`}>{dark ? <Sun /> : <Moon />}</button>;
}

function money(value: number, currency: string) {
  return new Intl.NumberFormat("en", { style: "currency", currency, maximumFractionDigits: value % 1 ? 2 : 0 }).format(value);
}

function Tile({ icon, label, value, note }: { icon: ReactNode; label: string; value: string; note?: string }) {
  return (
    <article className="ad-tile">
      <span className="ad-tile-icon">{icon}</span>
      <div><small>{label}</small><strong>{value}</strong>{note && <em>{note}</em>}</div>
    </article>
  );
}

function Overview({ stats }: { stats: Stats }) {
  const { kpis, currency, days } = stats;
  const series = (key: keyof Stats["daily"][number]) => stats.daily.map(d => ({ date: d.date, value: Number(d[key]) }));
  const conversion = kpis.totalUsers ? Math.round((kpis.proUsers / kpis.totalUsers) * 1000) / 10 : 0;
  return (
    <>
      <section className="ad-tiles">
        <Tile icon={<Users />} label="Total users" value={kpis.totalUsers.toLocaleString()} note={`+${kpis.newUsers} in ${days} days`} />
        <Tile icon={<Crown />} label="Paid users" value={kpis.proUsers.toLocaleString()} note={`${conversion}% of users · ${kpis.freeUsers} free`} />
        <Tile icon={<UserPlus />} label="Active users" value={kpis.activeUsers.toLocaleString()} note={`signed in, last ${days} days`} />
        <Tile icon={<Wallet />} label="Revenue" value={money(kpis.revenue, currency)} note={`${money(kpis.revenueAllTime, currency)} all time · ${kpis.payingUsers} paying`} />
        <Tile icon={<Zap />} label="Runs" value={kpis.runs.toLocaleString()} note={kpis.guestRuns === null ? "guest runs not tracked yet" : `${kpis.guestRuns.toLocaleString()} by guests`} />
        <Tile icon={<BarChart3 />} label="Links generated" value={compact(kpis.links)} note={`last ${days} days`} />
        <Tile icon={<Users />} label="Unique guests" value={kpis.uniqueGuests === null ? "–" : kpis.uniqueGuests.toLocaleString()} note={kpis.uniqueGuests === null ? "tracked after the quota migration" : `devices, last ${days} days`} />
        <Tile icon={<UserPlus />} label="Guest → signup" value={kpis.guestsConverted === null ? "–" : kpis.guestsConverted.toLocaleString()} note={kpis.uniqueGuests ? `${Math.round(((kpis.guestsConverted ?? 0) / kpis.uniqueGuests) * 100)}% of guest devices signed up` : "guests who later ran signed in"} />
      </section>

      {!stats.usageTracked && (
        <div className="ad-notice"><CircleHelp /> Guest usage isn’t tracked yet. Run <code>supabase/migrations/20261005000000_linkpulse_usage.sql</code> in the Supabase SQL editor; runs are counted from saved signed-in runs until then.</div>
      )}

      <section className="ad-grid-2">
        <ChartCard title="New users" subtitle="Sign-ups per day"><ColumnChart data={series("signups")} label="New users" /></ChartCard>
        <ChartCard title="Runs" subtitle={stats.usageTracked ? "Generator runs started per day, guests included" : "Completed signed-in runs per day"}><ColumnChart data={series("runs")} label="Runs" /></ChartCard>
        <ChartCard title="Links generated" subtitle="Backlinks handed out per day"><ColumnChart data={series("links")} label="Links" format={compact} /></ChartCard>
        <ChartCard title="Revenue" subtitle={`Paid Pro passes per day (${currency})`}><ColumnChart data={series("revenue")} label="Revenue" format={v => money(v, currency)} /></ChartCard>
      </section>

      <section className="ad-grid-2">
        <ChartCard title="Plan mix" subtitle="Current plan of every account">
          <BarList rows={[{ label: "Free", value: kpis.freeUsers }, { label: PLANS.lite.name, value: kpis.liteUsers ?? 0 }, { label: PLANS.mid.name, value: kpis.midUsers ?? 0 }, { label: PLANS.pro.name, value: kpis.proUsers - (kpis.midUsers ?? 0) - (kpis.liteUsers ?? 0) }]} empty="No users yet." />
        </ChartCard>
        <ChartCard title="Most promoted sites" subtitle={`Target websites with the most runs, last ${days} days`}>
          <BarList rows={stats.topTargets.map(t => ({ label: t.host, value: t.runs }))} empty="No runs in this period." />
        </ChartCard>
      </section>

      <section className="ad-split">
        <ChartCard title="Most active users" subtitle={`By runs in the last ${days} days`}>
          <BarList rows={[...stats.users].filter(u => u.runs_window > 0).sort((a, b) => b.runs_window - a.runs_window).slice(0, 8).map(u => ({ label: u.email, value: u.runs_window }))} empty="No signed-in runs in this period." />
        </ChartCard>
        <div className="ad-hero">
          <h2>Platform stats</h2>
          <div><span>Runs, last {days} days</span><strong>{kpis.runs.toLocaleString()}</strong></div>
          <div><span>Links generated</span><strong>{compact(kpis.links)}</strong></div>
          <div><span>Paying users</span><strong>{kpis.payingUsers.toLocaleString()}</strong></div>
          <div><span>Free → paid</span><strong>{conversion}%</strong></div>
          <div><span>Revenue, all time</span><strong>{money(kpis.revenueAllTime, currency)}</strong></div>
        </div>
      </section>

      <section className="ad-card">
        <div className="ad-card-head"><h2>Recent sign-ups</h2><p>The newest accounts</p></div>
        <div className="ad-people">
          {[...stats.users].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 6).map(u => (
            <div className="ad-person" key={u.id}>
              <span className="ad-avatar">{u.email[0]?.toUpperCase()}</span>
              <div><strong>{u.email}</strong><small>{u.provider} · {u.runs_total} {u.runs_total === 1 ? "run" : "runs"}</small></div>
              <div className="ad-person-end"><span className={`ad-plan ${u.plan}`}>{u.plan === "pro" ? <Crown size={11} /> : null}{u.plan === "pro" ? PLANS[toTier(u.tier)].short : "FREE"}</span><small>{relative(u.created_at)}</small></div>
            </div>
          ))}
          {!stats.users.length && <p className="ad-empty">No users yet.</p>}
        </div>
      </section>
    </>
  );
}

const MODE_LABELS = {
  live: ["Payments: LIVE", "Razorpay is in live mode. Real money is being charged."],
  test: ["Payments: TEST", "Razorpay is in test mode. No real money is charged."],
  unconfigured: ["Payments: not set up", "Razorpay keys are missing or not recognised, so checkout will fail."],
} as const;

function PaymentModeBadge({ mode }: { mode: Stats["paymentMode"] }) {
  const [label, hint] = MODE_LABELS[mode];
  return <span className={`ad-mode ad-mode-${mode}`} title={hint}><i />{label}</span>;
}

function ChartCard({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  return <section className="ad-card"><div className="ad-card-head"><h2>{title}</h2><p>{subtitle}</p></div>{children}</section>;
}

function date(value: string | null) {
  return value ? new Date(value).toLocaleDateString("en", { day: "numeric", month: "short", year: "numeric" }) : "—";
}

function relative(value: string | null) {
  if (!value) return "Never";
  const minutes = Math.round((Date.now() - new Date(value).getTime()) / 60000);
  if (minutes < 60) return `${Math.max(1, minutes)}m ago`;
  if (minutes < 1440) return `${Math.round(minutes / 60)}h ago`;
  return `${Math.round(minutes / 1440)}d ago`;
}

function downloadCsv(name: string, rows: Record<string, unknown>[]) {
  if (!rows.length) return;
  const headers = Object.keys(rows[0]);
  const cell = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const csv = [headers.join(","), ...rows.map(r => headers.map(h => cell(r[h])).join(","))].join("\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
  a.download = name;
  a.click();
  URL.revokeObjectURL(a.href);
}

function UsersTab({ stats, reload }: { stats: Stats; reload: () => void }) {
  const [query, setQuery] = useState("");
  const [plan, setPlan] = useState("all");
  const [sort, setSort] = useState("newest");
  const [page, setPage] = useState(0);
  const [working, setWorking] = useState("");
  const [message, setMessage] = useState("");
  const [editing, setEditing] = useState<AdminUser | null>(null);
  const PAGE = 50;

  const rows = useMemo(() => {
    const list = stats.users.filter(u => (plan === "all" || u.plan === plan) && u.email.toLowerCase().includes(query.toLowerCase()));
    const by: Record<string, (a: AdminUser, b: AdminUser) => number> = {
      newest: (a, b) => b.created_at.localeCompare(a.created_at),
      active: (a, b) => (b.last_sign_in_at ?? "").localeCompare(a.last_sign_in_at ?? ""),
      runs: (a, b) => b.runs_total - a.runs_total,
      paid: (a, b) => b.paid_total - a.paid_total,
    };
    return list.sort(by[sort]);
  }, [stats.users, query, plan, sort]);

  const change = async (user: AdminUser, action: "grant" | "revoke", days?: number, tier: Tier = "pro") => {
    const name = PLANS[tier].name;
    const confirmText = action === "grant" ? `Give ${user.email} ${days} days of ${name}?` : `Remove the paid plan from ${user.email}?`;
    if (!window.confirm(confirmText)) return;
    setWorking(user.id); setMessage("");
    try {
      await adminApi(`/admin/users/${user.id}`, { method: "PUT", body: JSON.stringify({ action, days, tier }) });
      setMessage(action === "grant" ? `${user.email} now has ${name}.` : `${user.email} is back on Free.`);
      reload();
    } catch (cause) { setMessage(cause instanceof Error ? cause.message : "Update failed."); }
    finally { setWorking(""); }
  };

  const act = (run: () => Promise<void>) => { setEditing(null); void run(); };

  const remove = async (user: AdminUser) => {
    const paid = user.paid_total ? ` Their ${money(user.paid_total, stats.currency)} of payments will also be removed from revenue.` : "";
    if (!window.confirm(`Permanently delete ${user.email}? Their runs, saved sites and payment records are deleted too.${paid} This can't be undone.`)) return;
    setWorking(user.id); setMessage("");
    try {
      await adminApi(`/admin/users/${user.id}`, { method: "DELETE" });
      setMessage(`${user.email} was deleted.`);
      reload();
    } catch (cause) { setMessage(cause instanceof Error ? cause.message : "Delete failed."); }
    finally { setWorking(""); }
  };

  const visible = rows.slice(page * PAGE, page * PAGE + PAGE);
  return (
    <section className="ad-card">
      <div className="ad-card-head ad-row">
        <div><h2>Users</h2><p>{rows.length.toLocaleString()} of {stats.users.length.toLocaleString()} accounts</p></div>
        <button className="button button-secondary" onClick={() => downloadCsv("linkpulse-users.csv", rows)}><Download /> Export CSV</button>
      </div>
      <div className="ad-toolbar">
        <label className="ad-search"><Search /><input value={query} onChange={e => { setQuery(e.target.value); setPage(0); }} placeholder="Search email…" /></label>
        <select value={plan} onChange={e => { setPlan(e.target.value); setPage(0); }} aria-label="Plan"><option value="all">All plans</option><option value="free">Free</option><option value="pro">Paid</option></select>
        <select value={sort} onChange={e => setSort(e.target.value)} aria-label="Sort"><option value="newest">Newest first</option><option value="active">Last signed in</option><option value="runs">Most runs</option><option value="paid">Most paid</option></select>
      </div>
      {message && <div className="ad-notice">{message}</div>}
      <div className="ad-table-wrap">
        <table className="ad-table">
          <thead><tr><th>User</th><th>Plan</th><th className="num">Runs today</th><th className="num">Runs ({stats.days}d)</th><th className="num">Total runs</th><th className="num">Links</th><th className="num">Paid</th><th>Joined</th><th>Last sign-in</th><th>Device</th><th /></tr></thead>
          <tbody>
            {visible.map(u => (
              <tr key={u.id}>
                <td><strong>{u.email}</strong><small>{u.provider}</small></td>
                <td><span className={`ad-plan ${u.plan}`}>{u.plan === "pro" ? <Crown size={11} /> : null}{u.plan === "pro" ? PLANS[toTier(u.tier)].short : "FREE"}</span>{u.plan === "pro" && <small>until {date(u.pro_until)}</small>}</td>
                <td className="num">{u.plan === "pro" ? "∞" : `${u.runs_today}/3`}</td>
                <td className="num">{u.runs_window}</td>
                <td className="num">{u.runs_total}</td>
                <td className="num">{u.links_total.toLocaleString()}</td>
                <td className="num">{u.paid_total ? money(u.paid_total, stats.currency) : "—"}</td>
                <td>{date(u.created_at)}</td>
                <td>{relative(u.last_sign_in_at)}</td>
                <td>{u.device ? <><span className="ad-device">{u.device}</span><small>active {relative(u.last_seen_at ?? null)}</small></> : <small>Not seen yet</small>}</td>
                <td className="ad-actions">
                  {working === u.id ? <LoaderCircle className="spin" /> : <button className="ad-edit" onClick={() => setEditing(u)}><Pencil /> Edit</button>}
                </td>
              </tr>
            ))}
            {!visible.length && <tr><td colSpan={11} className="ad-empty">No users match.</td></tr>}
          </tbody>
        </table>
      </div>
      <Pager page={page} total={rows.length} size={PAGE} onPage={setPage} />
      {editing && (
        <div className="ad-dialog-backdrop" onClick={() => setEditing(null)}>
          <div className="ad-dialog" role="dialog" aria-modal="true" aria-label={`Edit ${editing.email}`} onClick={e => e.stopPropagation()}>
            <div className="ad-dialog-head">
              <div><h3>{editing.email}</h3><p>{editing.plan === "pro" ? `${PLANS[toTier(editing.tier)].name} until ${date(editing.pro_until)}` : "Free plan"}</p></div>
              <button className="ad-dialog-close" onClick={() => setEditing(null)} aria-label="Close"><X /></button>
            </div>
            <h4>Give a plan</h4>
            <div className="ad-dialog-grid">
              {TIERS.map(t => <button key={t} className="button button-secondary" onClick={() => act(() => change(editing, "grant", 30, t))}>+30 days {PLANS[t].name}</button>)}
              <button className="button button-secondary" onClick={() => act(() => change(editing, "grant", 365, toTier(editing.tier)))}>+1 year {PLANS[toTier(editing.tier)].name}</button>
            </div>
            <h4>Danger zone</h4>
            <div className="ad-dialog-grid">
              {editing.plan === "pro" && <button className="button ad-danger" onClick={() => act(() => change(editing, "revoke"))}>Revoke paid plan</button>}
              <button className="button ad-danger" onClick={() => act(() => remove(editing))}>Delete user</button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

// Onboarding answers, totalled per question, plus what each user said would stop them buying.
function OnboardingTab({ stats }: { stats: Stats }) {
  const answered = stats.users.filter(u => u.onboarding && !u.onboarding.skipped);
  const skipped = stats.users.filter(u => u.onboarding?.skipped).length;
  const tally = (key: (typeof QUESTIONS)[number]["key"]) => {
    const counts = new Map<string, number>();
    for (const u of answered) {
      const value = u.onboarding?.[key];
      for (const v of Array.isArray(value) ? value : value ? [value] : []) counts.set(v, (counts.get(v) ?? 0) + 1);
    }
    return [...counts].sort((a, b) => b[1] - a[1]).map(([v, n]) => ({ label: answerLabel(key, v), value: n }));
  };
  const notes = answered.filter(u => u.onboarding?.blocker?.trim());

  return (
    <>
      <section className="ad-tiles">
        <Tile icon={<MessageSquare />} label="Answered" value={answered.length.toLocaleString()} note={`of ${stats.users.length} accounts`} />
        <Tile icon={<UserPlus />} label="Skipped" value={skipped.toLocaleString()} note="chose Skip" />
        <Tile icon={<Users />} label="Not asked yet" value={(stats.users.length - answered.length - skipped).toLocaleString()} note="see it on their next visit" />
        <Tile icon={<CircleHelp />} label="Wrote a reason" value={notes.length.toLocaleString()} note="what would stop them buying" />
      </section>
      {!answered.length && <div className="ad-notice"><CircleHelp /> No answers yet. Every signed-in user gets the questions once on their next visit to the dashboard.</div>}
      <section className="ad-grid-2">
        {QUESTIONS.map(q => (
          <ChartCard key={q.key} title={q.title} subtitle={q.multi ? "Users could pick more than one" : `${answered.length} answers`}>
            <BarList rows={tally(q.key)} empty="No answers yet." />
          </ChartCard>
        ))}
      </section>
      <section className="ad-card">
        <div className="ad-card-head ad-row">
          <div><h2>In their own words</h2><p>"Anything else that would stop you from buying?"</p></div>
          <button className="button button-secondary" onClick={() => downloadCsv("linkpulse-onboarding.csv", answered.map(u => ({ email: u.email, plan: u.plan, url: u.onboarding?.url ?? "", site: u.onboarding?.site ?? "", goal: u.onboarding?.goal ?? "", experience: u.onboarding?.experience ?? "", trust: (u.onboarding?.trust ?? []).join(" | "), blocker: u.onboarding?.blocker ?? "", source: u.onboarding?.source ?? "", answered: u.onboarding?.at ?? "" })))} disabled={!answered.length}><Download /> Export CSV</button>
        </div>
        <div className="ad-people">
          {notes.map(u => (
            <div className="ad-person" key={u.id}>
              <span className="ad-avatar">{u.email[0]?.toUpperCase()}</span>
              <div><strong>{u.onboarding!.blocker}</strong><small>{u.email} · {answerLabel("goal", u.onboarding?.goal ?? "")}</small></div>
            </div>
          ))}
          {!notes.length && <p className="ad-empty">Nobody has written a reason yet.</p>}
        </div>
      </section>
    </>
  );
}

function Pager({ page, total, size, onPage }: { page: number; total: number; size: number; onPage: (page: number) => void }) {
  const pages = Math.ceil(total / size);
  if (pages <= 1) return null;
  return (
    <div className="ad-pager">
      <button className="button button-secondary" disabled={page === 0} onClick={() => onPage(page - 1)}>Previous</button>
      <span>Page {page + 1} of {pages}</span>
      <button className="button button-secondary" disabled={page >= pages - 1} onClick={() => onPage(page + 1)}>Next</button>
    </div>
  );
}

function PaymentsTab({ stats }: { stats: Stats }) {
  const paid = stats.payments.filter(p => p.status === "paid");
  return (
    <section className="ad-card">
      <div className="ad-card-head ad-row">
        <div><h2>Payments</h2><p>{paid.length} paid · {stats.payments.length - paid.length} checkouts not completed (latest 200)</p></div>
        <button className="button button-secondary" onClick={() => downloadCsv("linkpulse-payments.csv", stats.payments)}><Download /> Export CSV</button>
      </div>
      <div className="ad-table-wrap">
        <table className="ad-table">
          <thead><tr><th>User</th><th>Plan</th><th className="num">Amount</th><th>Status</th><th>Started</th><th>Paid</th><th>Razorpay payment</th></tr></thead>
          <tbody>
            {stats.payments.map(p => (
              <tr key={p.id}>
                <td><strong>{p.email}</strong></td>
                <td>{PLANS[toTier(p.tier)].name} {p.period}</td>
                <td className="num">{money(p.amount / 100, p.currency)}</td>
                <td><span className={`ad-status ${p.status}`}>{p.status === "paid" ? "Paid" : "Not paid"}</span></td>
                <td>{date(p.created_at)}</td>
                <td>{date(p.paid_at)}</td>
                <td><code>{p.razorpay_payment_id ?? "—"}</code></td>
              </tr>
            ))}
            {!stats.payments.length && <tr><td colSpan={7} className="ad-empty">No checkouts yet.</td></tr>}
          </tbody>
        </table>
      </div>
    </section>
  );
}

type TemplatePage = { templates: Template[]; total: number; all: number; active: number };

// Pages, search and filters run on the server, so only 100 rows load at a time.
function TemplatesTab() {
  const [data, setData] = useState<TemplatePage | null>(null);
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState("");
  const [type, setType] = useState("all");
  const [status, setStatus] = useState("active");
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const PAGE = 100;

  const url = (pageNumber: number, size: number) =>
    `/admin/templates?page=${pageNumber}&size=${size}&type=${type}&status=${status}&q=${encodeURIComponent(search)}`;

  const load = () => {
    setLoading(true);
    return adminApi<TemplatePage>(url(page, PAGE))
      .then(setData)
      .catch(e => setMessage(e.message))
      .finally(() => setLoading(false));
  };

  // Wait for typing to pause before searching.
  useEffect(() => {
    const timer = setTimeout(() => { setSearch(query.trim()); setPage(0); }, 300);
    return () => clearTimeout(timer);
  }, [query]);
  useEffect(() => { load(); }, [page, type, status, search]);

  const update = async (template: Template, patch: Partial<Template>) => {
    setData(current => current && { ...current, templates: current.templates.map(t => (t.id === template.id ? { ...t, ...patch } : t)) });
    try { await adminApi(`/admin/templates/${template.id}`, { method: "PUT", body: JSON.stringify(patch) }); }
    catch (cause) { setMessage(cause instanceof Error ? cause.message : "Update failed."); load(); }
  };

  const importFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const rows = file.name.endsWith(".json") ? JSON.parse(text) : text.trim().split("\n").slice(1).map(line => {
        const [name, template, category, kind, tier, active] = line.split(",");
        return { name, template, category, type: kind, tier, active: active !== "false" };
      });
      const result = await adminApi<{ imported: number }>("/admin/templates/import", { method: "POST", body: JSON.stringify({ templates: rows }) });
      setMessage(`Imported ${result.imported} templates.`);
      load();
    } catch (cause) { setMessage(cause instanceof Error && cause.message !== "Something went wrong" ? cause.message : "Could not import that file. Check its JSON or CSV format."); }
    event.target.value = "";
  };

  // Export everything matching the current filters, 1,000 rows per request.
  const exportCsv = async () => {
    setMessage("Preparing export…");
    try {
      const rows: Template[] = [];
      for (let p = 0; ; p++) {
        const chunk = await adminApi<TemplatePage>(url(p, 1000));
        rows.push(...chunk.templates);
        if (rows.length >= chunk.total || !chunk.templates.length) break;
      }
      downloadCsv("linkpulse-templates.csv", rows);
      setMessage(`Exported ${rows.length.toLocaleString()} templates.`);
    } catch (cause) { setMessage(cause instanceof Error ? cause.message : "Export failed."); }
  };

  if (!data) return <div className="ad-center"><LoaderCircle className="spin" /> Loading templates…</div>;
  return (
    <section className="ad-card">
      <div className="ad-card-head ad-row">
        <div><h2>Templates</h2><p>{data.active.toLocaleString()} active of {data.all.toLocaleString()} · {data.total.toLocaleString()} match</p></div>
        <div className="ad-row-actions">
          <label className="button button-secondary"><Upload /> Import JSON / CSV<input type="file" accept=".json,.csv" onChange={importFile} hidden /></label>
          <button className="button button-secondary" onClick={exportCsv}><Download /> Export CSV</button>
        </div>
      </div>
      <div className="ad-toolbar">
        <label className="ad-search"><Search /><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search site or URL…" />{loading && <LoaderCircle className="spin" />}</label>
        <select value={type} onChange={e => { setType(e.target.value); setPage(0); }} aria-label="Type"><option value="all">All types</option><option value="website">Website</option><option value="youtube">YouTube</option></select>
        <select value={status} onChange={e => { setStatus(e.target.value); setPage(0); }} aria-label="Status"><option value="active">Active</option><option value="inactive">Inactive</option><option value="all">All</option></select>
      </div>
      {message && <div className="ad-notice">{message}</div>}
      <div className="ad-table-wrap">
        <table className="ad-table">
          <thead><tr><th className="num">Rank</th><th>Site</th><th>Category</th><th>Type</th><th>Tier</th><th>Active</th></tr></thead>
          <tbody>
            {data.templates.map(t => (
              <tr key={t.id}>
                <td className="num">{t.domain_rank ? `#${t.domain_rank.toLocaleString()}` : "—"}</td>
                <td><strong>{t.name}</strong><small className="ad-url">{t.template}</small></td>
                <td>{t.category}</td>
                <td>{t.type}</td>
                <td><select value={t.tier} onChange={e => update(t, { tier: e.target.value })} aria-label={`Tier for ${t.name}`}><option value="free">Free</option><option value="pro">Pro</option></select></td>
                <td><label className="mini-toggle"><input type="checkbox" checked={t.active} onChange={e => update(t, { active: e.target.checked })} aria-label={`${t.name} active`} /><i /></label></td>
              </tr>
            ))}
            {!data.templates.length && <tr><td colSpan={6} className="ad-empty">No templates match.</td></tr>}
          </tbody>
        </table>
      </div>
      <Pager page={page} total={data.total} size={PAGE} onPage={setPage} />
    </section>
  );
}

type PendingSite = {
  id: string; url: string; host: string; type: "website" | "youtube"; links_total: number; runs: number;
  last_run_at: string | null; audit_score: number | null; email: string; tier: Tier;
};

// Links loaded side by side, and the pause between each group, while running a site.
const PARALLEL = 4;
const STEP_MS = 800;

// Saved sites due for their weekly run. The admin runs them here: the owner's
// links load in background frames, the site is re-audited, and the owner gets
// a weekly progress email.
function PendingTab({ onCount }: { onCount: (count: number) => void }) {
  const [sites, setSites] = useState<PendingSite[] | null>(null);
  const [ready, setReady] = useState(true);
  const [batch, setBatch] = useState(1000);
  const [queue, setQueue] = useState<string[]>([]);
  const [current, setCurrent] = useState<{ site: PendingSite; links: string[]; done: number; score: number | null; auditDone: boolean } | null>(null);
  const [message, setMessage] = useState("");
  const [log, setLog] = useState<string[]>([]);

  const load = () => adminApi<{ pending: PendingSite[]; ready: boolean }>("/admin/pending")
    .then(data => { setSites(data.pending); setReady(data.ready); onCount(data.pending.length); })
    .catch(cause => setMessage(cause instanceof Error ? cause.message : "Could not load pending runs."));
  useEffect(() => { load(); }, []);

  const start = async (site: PendingSite) => {
    setMessage("");
    try {
      const { links } = await adminApi<{ links: string[] }>(`/admin/pending/${site.id}`, { method: "POST", body: JSON.stringify({ action: "links", batch }) });
      setCurrent({ site, links, done: 0, score: null, auditDone: site.type !== "website" });
      // Re-audit websites alongside the run; the score is saved with it.
      if (site.type === "website") {
        adminApi<{ score?: number }>("/tools/site-audit", { method: "POST", body: JSON.stringify({ url: site.url }) })
          .then(report => setCurrent(c => c && c.site.id === site.id ? { ...c, score: typeof report.score === "number" ? report.score : null, auditDone: true } : c))
          .catch(() => setCurrent(c => c && c.site.id === site.id ? { ...c, auditDone: true } : c));
      }
    } catch (cause) {
      setMessage(`${site.host}: ${cause instanceof Error ? cause.message : "could not start"}`);
      setQueue(q => q.filter(id => id !== site.id));
    }
  };

  // Step through the links a few at a time.
  useEffect(() => {
    if (!current || current.done >= current.links.length) return;
    const timer = window.setTimeout(() => setCurrent(c => c && { ...c, done: Math.min(c.links.length, c.done + PARALLEL) }), STEP_MS);
    return () => window.clearTimeout(timer);
  }, [current?.done, current?.links.length]);

  // When the links and the audit are both done, save the run and move on.
  useEffect(() => {
    if (!current || current.done < current.links.length || !current.auditDone) return;
    const { site, links, score } = current;
    setCurrent(null);
    adminApi<{ emailed: boolean }>(`/admin/pending/${site.id}`, { method: "POST", body: JSON.stringify({ action: "complete", linksTotal: links.length, linksSuccess: links.length, score }) })
      .then(result => setLog(l => [`${site.host}: ${links.length.toLocaleString()} links${score !== null ? `, score ${score}` : ""}${result.emailed ? ", emailed owner" : ""}`, ...l]))
      .catch(cause => setLog(l => [`${site.host}: run finished but not saved (${cause instanceof Error ? cause.message : "error"})`, ...l]))
      .finally(() => {
        setQueue(q => q.filter(id => id !== site.id));
        setSites(list => {
          const rest = list?.filter(s => s.id !== site.id) ?? null;
          onCount(rest?.length ?? 0);
          return rest;
        });
      });
  }, [current?.done, current?.auditDone]);

  // Run all: start the next queued site when nothing is running.
  useEffect(() => {
    if (current || !queue.length || !sites) return;
    const next = sites.find(s => s.id === queue[0]);
    if (next) start(next);
    else setQueue(q => q.slice(1));
  }, [current, queue, sites]);

  const stop = () => { setQueue([]); setCurrent(null); setMessage("Stopped. The site stays pending."); };
  const busy = !!current || queue.length > 0;
  const frames = current ? current.links.slice(Math.max(0, current.done - PARALLEL), current.done) : [];

  if (!sites) return <div className="ad-center">{message || <><LoaderCircle className="spin" /> Loading pending runs…</>}</div>;
  return (
    <section className="ad-card">
      <div className="ad-card-head ad-row">
        <div><h2>Pending runs</h2><p>{sites.length} saved {sites.length === 1 ? "site is" : "sites are"} due for the weekly run (paid customers, last run over 7 days ago)</p></div>
        <div className="ad-row-actions">
          <label className="ad-batch">Links per site<select value={batch} onChange={e => setBatch(Number(e.target.value))} disabled={busy}>{[500, 1000, 5000, 20000, 100000].map(n => <option key={n} value={n}>{n === 100000 ? "Plan maximum" : n.toLocaleString()}</option>)}</select></label>
          {busy ? <button className="button button-secondary" onClick={stop}>Stop</button> : <button className="button button-primary" onClick={() => setQueue(sites.map(s => s.id))} disabled={!sites.length}><Zap /> Run all</button>}
          <button className="button button-secondary" onClick={load} disabled={busy}><RefreshCw /> Refresh</button>
        </div>
      </div>
      {!ready && <div className="ad-notice"><CircleHelp /> Saved sites need the plans migration. Run <code>supabase/migrations/20261031000000_linkpulse_plans_sites.sql</code> in the Supabase SQL editor.</div>}
      {message && <div className="ad-notice">{message}</div>}
      {current && (
        <div className="ad-run">
          <div className="ad-row"><strong>Running {current.site.host}</strong><span>{current.done.toLocaleString()} / {current.links.length.toLocaleString()} links · audit {current.auditDone ? (current.score !== null ? `score ${current.score}` : "skipped") : "running…"}</span></div>
          <div className="ad-progress"><span style={{ width: `${current.links.length ? (current.done / current.links.length) * 100 : 100}%` }} /></div>
          <small>Keep this tab open. About {Math.ceil(((current.links.length - current.done) / PARALLEL) * STEP_MS / 60000)} min left for this site.</small>
          {frames.map(link => <iframe key={link} className="ad-frame" src={link} title="Weekly run link loading" aria-hidden="true" tabIndex={-1} sandbox="allow-scripts allow-same-origin" />)}
        </div>
      )}
      <div className="ad-table-wrap">
        <table className="ad-table">
          <thead><tr><th>Site</th><th>Owner</th><th>Plan</th><th className="num">Links so far</th><th className="num">Runs</th><th className="num">Score</th><th>Last run</th><th /></tr></thead>
          <tbody>
            {sites.map(site => (
              <tr key={site.id}>
                <td><strong>{site.host}</strong><small className="ad-url">{site.url}</small></td>
                <td>{site.email}</td>
                <td><span className="ad-plan pro"><Crown size={11} />{PLANS[toTier(site.tier)].short}</span></td>
                <td className="num">{site.links_total.toLocaleString()}</td>
                <td className="num">{site.runs}</td>
                <td className="num">{site.audit_score ?? "—"}</td>
                <td>{relative(site.last_run_at)}</td>
                <td className="ad-actions">{current?.site.id === site.id ? <LoaderCircle className="spin" /> : queue.includes(site.id) ? <small>Queued</small> : <button className="ad-link" onClick={() => setQueue(q => [...q, site.id])}>Run</button>}</td>
              </tr>
            ))}
            {!sites.length && <tr><td colSpan={8} className="ad-empty">No pending runs. Every saved site is up to date this week.</td></tr>}
          </tbody>
        </table>
      </div>
      {log.length > 0 && <div className="ad-log"><strong>Done this session</strong>{log.map((line, i) => <small key={i}>{line}</small>)}</div>}
    </section>
  );
}

type ToolStats = {
  ready: boolean; days: number; capped?: boolean;
  tools: { tool: string; uses: number; users: number; guests: number; guestUses: number }[];
  daily: ({ date: string; all: number } & Record<string, number | string>)[];
  topTargets: { tool: string; host: string; uses: number }[];
  recent: { id: number; tool: string; who: string; signedIn: boolean; plan: string; device: string | null; target: string | null; at: string }[];
};

const TOOL_NAMES: Record<string, string> = {
  generator: "Backlink generator",
  "site-audit": "Website audit",
  "audit-report": "PDF audit report",
  "link-check": "Link checker",
  authority: "Authority checker",
  pagespeed: "PageSpeed",
};

// Who used which tool: totals per tool, daily uses, top checked sites and the latest uses.
function ToolsTab({ days }: { days: number }) {
  const [data, setData] = useState<ToolStats | null>(null);
  const [error, setError] = useState("");
  const [tool, setTool] = useState("all");
  const [query, setQuery] = useState("");

  useEffect(() => {
    setError("");
    adminApi<ToolStats>(`/admin/tools?days=${days}`).then(setData).catch(cause => setError(cause instanceof Error ? cause.message : "Could not load tool usage."));
  }, [days]);

  if (error) return <div className="ad-error"><CircleHelp /> {error}</div>;
  if (!data) return <div className="ad-center"><LoaderCircle className="spin" /> Loading tool usage…</div>;
  if (!data.ready) return <div className="ad-notice"><CircleHelp /> Tool tracking needs its migration. Run <code>supabase/migrations/20261102020000_linkpulse_tool_events.sql</code> in the Supabase SQL editor.</div>;

  const label = tool === "all" ? "All tools" : TOOL_NAMES[tool];
  const series = data.daily.map(d => ({ date: d.date, value: Number(tool === "all" ? d.all : d[tool] ?? 0) }));
  const targets = data.topTargets.filter(t => tool === "all" || t.tool === tool).slice(0, 10);
  const recent = data.recent.filter(r => (tool === "all" || r.tool === tool) && `${r.who} ${r.target ?? ""}`.toLowerCase().includes(query.toLowerCase()));
  const total = data.tools.reduce((sum, t) => sum + t.uses, 0);

  return (
    <>
      {data.capped && <div className="ad-notice"><CircleHelp /> Showing the newest 50,000 uses in this period.</div>}
      <section className="ad-tiles">
        <Tile icon={<Zap />} label="Tool uses" value={total.toLocaleString()} note={`all tools, last ${data.days} days`} />
        {data.tools.map(t => (
          <Tile key={t.tool} icon={<BarChart3 />} label={TOOL_NAMES[t.tool]} value={t.uses.toLocaleString()} note={`${t.users} signed-in users · ${t.guests} guest devices`} />
        ))}
      </section>

      <div className="ad-toolbar">
        <select value={tool} onChange={e => setTool(e.target.value)} aria-label="Tool">
          <option value="all">All tools</option>
          {Object.entries(TOOL_NAMES).map(([key, name]) => <option key={key} value={key}>{name}</option>)}
        </select>
      </div>

      <section className="ad-grid-2">
        <ChartCard title={`${label}: uses per day`} subtitle={`Last ${data.days} days`}><ColumnChart data={series} label="Uses" /></ChartCard>
        <ChartCard title="Most checked sites" subtitle={`${label}, last ${data.days} days`}><BarList rows={targets.map(t => ({ label: tool === "all" ? `${t.host} · ${TOOL_NAMES[t.tool]}` : t.host, value: t.uses }))} empty="No uses in this period." /></ChartCard>
      </section>

      <section className="ad-card">
        <div className="ad-card-head ad-row">
          <div><h2>Who used it</h2><p>Latest {Math.min(200, data.recent.length)} uses{tool === "all" ? "" : ` of the ${label.toLowerCase()}`}</p></div>
          <button className="button button-secondary" onClick={() => downloadCsv("linkpulse-tool-uses.csv", recent.map(r => ({ time: r.at, tool: TOOL_NAMES[r.tool], user: r.who, plan: r.plan, device: r.device ?? "", site: r.target ?? "" })))}><Download /> Export CSV</button>
        </div>
        <div className="ad-toolbar"><label className="ad-search"><Search /><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search user or site…" /></label></div>
        <div className="ad-table-wrap">
          <table className="ad-table">
            <thead><tr><th>When</th><th>Tool</th><th>User</th><th>Plan</th><th>Device</th><th>Site</th></tr></thead>
            <tbody>
              {recent.map(r => (
                <tr key={r.id}>
                  <td>{relative(r.at)}<small>{new Date(r.at).toLocaleString()}</small></td>
                  <td>{TOOL_NAMES[r.tool] ?? r.tool}</td>
                  <td><strong>{r.who}</strong>{!r.signedIn && <small>not signed in</small>}</td>
                  <td><span className={`ad-plan ${r.plan === "lite" || r.plan === "mid" || r.plan === "pro" ? "pro" : "free"}`}>{r.plan.toUpperCase()}</span></td>
                  <td>{r.device ?? "—"}</td>
                  <td><span className="ad-url">{r.target ?? "—"}</span></td>
                </tr>
              ))}
              {!recent.length && <tr><td colSpan={6} className="ad-empty">No uses match.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}

type AdminTicket = { id: string; ref: string; user_id: string | null; guest_name: string | null; guest_email: string | null; email: string | null; guest: boolean; kind: "question" | "bug" | "idea"; subject: string; status: "open" | "answered" | "closed"; priority: "low" | "normal" | "high" | "urgent"; source: string; unread_admin: boolean; last_message_at: string; created_at: string };
type AdminTicketMessage = { id: number; author: "user" | "guest" | "admin"; body: string; internal: boolean; created_at: string };
type AdminTicketDetail = { ticket: AdminTicket & { page_url: string | null; user_agent: string | null }; messages: AdminTicketMessage[]; reward: { granted_at: string; pro_until: string } | null; user: { email: string; plan: string; pro_until: string | null; joined: string; runs: number; sites: number } | null };
const KIND_LABEL = { question: "Question", bug: "Bug", idea: "Idea" } as const;
const PRIORITY_LABEL = { low: "Low", normal: "Normal", high: "High", urgent: "Urgent" } as const;

// Support inbox: every ticket (guests too). Replies, private notes, status, priority and the
// one-time "we built it" reward. No emails are sent; guests are answered by hand from your inbox.
function SupportTab({ onUnread }: { onUnread: (count: number) => void }) {
  const [inbox, setInbox] = useState<{ ready: boolean; tickets: AdminTicket[]; counts: Record<string, number> | null } | null>(null);
  const [error, setError] = useState("");
  const [status, setStatus] = useState<"open" | "answered" | "closed" | "all">("open");
  const [kind, setKind] = useState<"" | AdminTicket["kind"]>("");
  const [selected, setSelected] = useState<string | null>(null);
  const [detail, setDetail] = useState<AdminTicketDetail | null>(null);
  const [reply, setReply] = useState("");
  const [internal, setInternal] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");

  const loadInbox = () => adminApi<{ ready: boolean; tickets: AdminTicket[]; counts: Record<string, number> | null }>("/admin/support")
    .then(result => { setInbox(result); onUnread(result.counts?.unread ?? 0); })
    .catch(cause => setError(cause instanceof Error ? cause.message : "Could not load tickets."));
  const loadTicket = (id: string) => adminApi<AdminTicketDetail>(`/admin/support/${id}`).then(setDetail).catch(cause => setNote(cause instanceof Error ? cause.message : "Could not load the ticket."));
  useEffect(() => { loadInbox(); }, []);
  // Every 15 seconds while the tab is open: new tickets and new messages on the open one.
  useEffect(() => {
    const timer = window.setInterval(() => {
      if (document.visibilityState !== "visible") return;
      loadInbox();
      if (selected) adminApi<AdminTicketDetail>(`/admin/support/${selected}`).then(setDetail).catch(() => undefined);
    }, 15_000);
    return () => window.clearInterval(timer);
  }, [selected]);
  const open = (id: string) => { setSelected(id); setDetail(null); setNote(""); setReply(""); setInternal(false); loadTicket(id).then(loadInbox); };

  const update = async (change: { status?: string; priority?: string }) => {
    if (!selected) return;
    try { await adminApi(`/admin/support/${selected}`, { method: "PATCH", body: JSON.stringify(change) }); await Promise.all([loadTicket(selected), loadInbox()]); }
    catch (cause) { setNote(cause instanceof Error ? cause.message : "Could not update."); }
  };
  const send = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!selected || !reply.trim()) return;
    setBusy(true); setNote("");
    try {
      await adminApi(`/admin/support/${selected}/messages`, { method: "POST", body: JSON.stringify({ body: reply, internal }) });
      setReply("");
      await Promise.all([loadTicket(selected), loadInbox()]);
    } catch (cause) { setNote(cause instanceof Error ? cause.message : "Could not send."); }
    setBusy(false);
  };
  const reward = async () => {
    if (!selected || !detail) return;
    if (!window.confirm(`Mark this idea as built and give ${detail.user?.email ?? "the user"} 1 month of Pro? This can only be done once.`)) return;
    setBusy(true); setNote("");
    try { await adminApi(`/admin/support/${selected}/reward`, { method: "POST" }); await Promise.all([loadTicket(selected), loadInbox()]); }
    catch (cause) { setNote(cause instanceof Error ? cause.message : "Could not grant the reward."); }
    setBusy(false);
  };

  if (error) return <div className="ad-card"><p>{error}</p></div>;
  if (!inbox) return <div className="ad-card"><LoaderCircle className="spin" /> Loading support…</div>;
  if (!inbox.ready) return <div className="ad-card"><div className="ad-card-head"><h2>Support</h2><p>Tickets need migration 20261125000000_linkpulse_support.sql. Until it runs, the support forms show a "not available yet" message.</p></div></div>;
  const c = inbox.counts ?? {};
  const shown = inbox.tickets.filter(t => (status === "all" || t.status === status) && (!kind || t.kind === kind));
  const t = detail?.ticket;

  return (
    <div className="ad-support">
      <div className="ad-sp-counts">
        {[["Open", c.open], ["Unread", c.unread], ["Questions", c.question], ["Bugs", c.bug], ["Ideas", c.idea], ["Urgent + high", c.urgent]].map(([label, value]) => <div className="ad-card" key={label as string}><small>{label}</small><strong>{value ?? 0}</strong></div>)}
      </div>
      <div className="ad-sp-grid">
        <section className="ad-card ad-sp-inbox">
          <div className="ad-segmented" role="group" aria-label="Status">
            {(["open", "answered", "closed", "all"] as const).map(s => <button key={s} className={status === s ? "active" : ""} onClick={() => setStatus(s)}>{s[0].toUpperCase() + s.slice(1)}</button>)}
          </div>
          <select className="ad-sp-kind" value={kind} onChange={event => setKind(event.target.value as typeof kind)} aria-label="Type"><option value="">All types</option><option value="question">Questions</option><option value="bug">Bugs</option><option value="idea">Ideas</option></select>
          {!shown.length && <p className="ad-empty">No tickets here.</p>}
          <ul>
            {shown.map(ticket => (
              <li key={ticket.id}>
                <button className={`${selected === ticket.id ? "active" : ""} ${ticket.unread_admin ? "unread" : ""}`} onClick={() => open(ticket.id)}>
                  <span className={`ad-sp-pri ${ticket.priority}`} title={PRIORITY_LABEL[ticket.priority]} />
                  <div><strong>{ticket.subject}</strong><small>{ticket.ref} · {KIND_LABEL[ticket.kind]} · {ticket.guest ? `Guest: ${ticket.guest_name}` : ticket.email ?? "user"}</small></div>
                  <em>{shortDate(ticket.last_message_at)}</em>
                </button>
              </li>
            ))}
          </ul>
        </section>

        <section className="ad-card ad-sp-view">
          {!selected && <p className="ad-empty">Pick a ticket to read and reply.</p>}
          {selected && !detail && <p><LoaderCircle className="spin" /> Loading…</p>}
          {detail && t && (
            <>
              <div className="ad-sp-head">
                <div><small>{t.ref} · {KIND_LABEL[t.kind]} · via {t.source} · {shortDate(t.created_at)}</small><h2>{t.subject}</h2></div>
                <div className="ad-sp-controls">
                  <label>Status<select value={t.status} onChange={event => update({ status: event.target.value })}><option value="open">Open</option><option value="answered">Answered</option><option value="closed">Closed</option></select></label>
                  <label>Priority<select value={t.priority} onChange={event => update({ priority: event.target.value })}>{(Object.keys(PRIORITY_LABEL) as (keyof typeof PRIORITY_LABEL)[]).map(p => <option key={p} value={p}>{PRIORITY_LABEL[p]}</option>)}</select></label>
                </div>
              </div>
              <div className="ad-sp-who">
                {t.guest
                  ? <span><strong>Guest:</strong> {t.guest_name} · <a href={`mailto:${t.guest_email}?subject=${encodeURIComponent(`Re: ${t.subject} [${t.ref}]`)}`}>{t.guest_email}</a> · Guests can't see replies here: answer by email.</span>
                  : detail.user && <span><strong>{detail.user.email}</strong> · {detail.user.plan}{detail.user.pro_until ? ` until ${shortDate(detail.user.pro_until)}` : ""} · {detail.user.runs} runs · {detail.user.sites} websites · joined {shortDate(detail.user.joined)}</span>}
                {t.page_url && <span>Sent from {t.page_url}</span>}
              </div>
              {t.kind === "idea" && !t.guest && (
                <div className="ad-sp-reward">
                  {detail.reward
                    ? <span>Reward given {shortDate(detail.reward.granted_at)}: Pro until {shortDate(detail.reward.pro_until)}.</span>
                    : <><span>If this idea is built, the user gets 1 month of Pro (once).</span><button className="button button-secondary" onClick={reward} disabled={busy}>Mark built + grant 1 month Pro</button></>}
                </div>
              )}
              <div className="ad-sp-thread">
                {detail.messages.map(m => (
                  <div key={m.id} className={`ad-sp-msg ${m.author === "admin" ? "admin" : "user"} ${m.internal ? "note" : ""}`}>
                    <small>{m.internal ? "Private note" : m.author === "admin" ? "You" : m.author === "guest" ? t.guest_name : "User"} · {new Date(m.created_at).toLocaleString()}</small>
                    <p>{m.body}</p>
                  </div>
                ))}
              </div>
              {note && <p className="ad-sp-note-error">{note}</p>}
              <form className="ad-sp-reply" onSubmit={send}>
                <textarea value={reply} onChange={event => setReply(event.target.value)} rows={3} maxLength={5000} placeholder={internal ? "Private note (the user never sees it)…" : t.guest ? "Notes for this guest ticket (reply to them by email)…" : "Reply to the user…"} />
                <div>
                  <label className="ad-sp-internal"><input type="checkbox" checked={internal} onChange={event => setInternal(event.target.checked)} /> Private note</label>
                  <button className="button button-primary" disabled={busy || !reply.trim()}>{busy ? <LoaderCircle className="spin" /> : null}{internal ? "Save note" : "Send reply"}</button>
                </div>
              </form>
            </>
          )}
        </section>
      </div>
    </div>
  );
}

type FollowUp = { id: string; email: string; plan: string; joined: string; last_seen: string | null; runs: number; detail: string; at: string | null };
type FollowUpGroups = { checkout: FollowUp[]; neverRan: FollowUp[]; engaged: FollowUp[]; ending: FollowUp[] };
// Each group: who it is, why to write, and a starting message (the admin edits and sends it).
const FOLLOW_UP_GROUPS: { key: keyof FollowUpGroups; title: string; why: string; subject: string; body: string }[] = [
  { key: "checkout", title: "Started checkout, didn't pay", why: "Opened the payment window but didn't finish. Often a payment hiccup or a question.", subject: "Need help finishing your Backlink Generator plan?",
    body: "Hi,\n\nI saw you started upgrading on Backlink Generator but the payment didn't go through. Was there a problem with the payment, or a question I can answer?\n\nYou can pay by UPI, card or net banking, and there's a 7-day refund if it isn't right for you.\n\nThanks,\nBacklink Generator" },
  { key: "neverRan", title: "Signed up, never ran", why: "Created an account but never sent a link. A short how-to usually helps.", subject: "Your free backlinks are waiting",
    body: "Hi,\n\nThanks for signing up to Backlink Generator. You get 3 free backlinks every day: paste your website at https://www.backlinkgenerator.in/generator and click start; it takes under a minute.\n\nAny questions, just reply.\n\nThanks,\nBacklink Generator" },
  { key: "engaged", title: "Keeps coming back (free)", why: "Free users who ran on 3+ different days: the most likely to upgrade.", subject: "More backlinks for your site",
    body: "Hi,\n\nI noticed you've been using Backlink Generator regularly, thank you! Pro gives you up to 10,000 links per run, unlimited runs and weekly runs for ₹99 for 30 days (or ₹990 for a year).\n\nHappy to answer any questions.\n\nThanks,\nBacklink Generator" },
  { key: "ending", title: "Plan ending or ended", why: "Paid plans ending within 5 days or ended in the last week.", subject: "Your Backlink Generator plan",
    body: "Hi,\n\nYour Backlink Generator plan is ending soon (or has just ended). Passes don't renew on their own, so if you'd like to keep going you can extend it from your account.\n\nHow did it go? Any feedback helps.\n\nThanks,\nBacklink Generator" },
];

// People worth a personal message. Nothing is sent automatically: "Write email" opens your
// email app with a starting message, and "Done" is remembered in this browser only.
function FollowUpsTab() {
  const [data, setData] = useState<FollowUpGroups | null>(null);
  const [error, setError] = useState("");
  const [done, setDone] = useState<Record<string, true>>({});
  useEffect(() => {
    adminApi<{ groups: FollowUpGroups }>("/admin/followups").then(result => setData(result.groups)).catch(cause => setError(cause instanceof Error ? cause.message : "Could not load follow-ups."));
    try { setDone(JSON.parse(localStorage.getItem("lp-followups-done") || "{}")); } catch { /* ignore */ }
  }, []);
  const mark = (key: string) => setDone(current => { const next = { ...current, [key]: true as const }; try { localStorage.setItem("lp-followups-done", JSON.stringify(next)); } catch { /* ignore */ } return next; });
  if (error) return <div className="ad-card"><p>{error}</p></div>;
  if (!data) return <div className="ad-card"><LoaderCircle className="spin" /> Loading follow-ups…</div>;
  return (
    <div className="ad-followups">
      <div className="ad-card"><div className="ad-card-head"><h2>Who to message</h2><p>Personal messages convert far better than automated ones. Nothing here is sent automatically.</p></div></div>
      {FOLLOW_UP_GROUPS.map(group => {
        const list = data[group.key].filter(p => !done[`${group.key}:${p.id}`]);
        return (
          <section className="ad-card" key={group.key}>
            <div className="ad-card-head"><h2>{group.title} ({list.length})</h2><p>{group.why}</p></div>
            {!list.length ? <p className="ad-empty">Nobody right now.</p> : (
              <div className="ad-table-wrap"><table className="ad-table">
                <thead><tr><th>Email</th><th>Why</th><th>Plan</th><th>Runs</th><th>Joined</th><th /></tr></thead>
                <tbody>{list.map(p => (
                  <tr key={p.id}>
                    <td>{p.email}</td><td>{p.detail}</td><td>{p.plan}</td><td>{p.runs}</td><td>{shortDate(p.joined)}</td>
                    <td style={{ whiteSpace: "nowrap" }}>
                      <a className="button button-secondary" href={`mailto:${p.email}?subject=${encodeURIComponent(group.subject)}&body=${encodeURIComponent(group.body)}`} onClick={() => mark(`${group.key}:${p.id}`)}>Write email</a>{" "}
                      <button className="button button-ghost" onClick={() => mark(`${group.key}:${p.id}`)}>Done</button>
                    </td>
                  </tr>
                ))}</tbody>
              </table></div>
            )}
          </section>
        );
      })}
    </div>
  );
}
