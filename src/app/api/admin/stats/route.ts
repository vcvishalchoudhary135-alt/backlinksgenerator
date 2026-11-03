import { db, fail, requireAdmin, selectAll } from "../../../../lib/server/supabase-admin";
import { paymentMode } from "../../../../lib/server/razorpay";
import { toTier } from "../../../../lib/site";

type RunRow = { user_id: string; links_total: number; links_success: number; target_url: string; created_at: string };
type UsageRow = { user_id: string | null; plan: string; links: number; target_host: string | null; created_at: string; device_hash?: string | null };
type PaymentRow = { id: string; user_id: string; period: string; tier?: string | null; amount: number; currency: string; status: string; razorpay_payment_id: string | null; created_at: string; paid_at: string | null };
type ProfileRow = { id: string; email: string; plan: string; tier?: string | null; last_device?: string | null; last_seen_at?: string | null; pro_until: string | null; runs_today: number; last_run_date: string | null; created_at: string };

const day = (iso: string) => iso.slice(0, 10);

export async function GET(request: Request) {
  try {
    await requireAdmin(request);
    const days = Math.min(365, Math.max(1, Number(new URL(request.url).searchParams.get("days")) || 30));
    const since = new Date();
    since.setUTCHours(0, 0, 0, 0);
    since.setUTCDate(since.getUTCDate() - (days - 1));
    const sinceIso = since.toISOString();

    const [profiles, runs, payments, authUsers] = await Promise.all([
      // tier arrives with migration 20261031000000 and the device with 20261102010000; fall back until then.
      selectAll<ProfileRow>((from, to) => db().from("lp_profiles").select("id, email, plan, tier, last_device, last_seen_at, pro_until, runs_today, last_run_date, created_at").order("created_at").range(from, to), 50_000)
        .catch(() => selectAll<ProfileRow>((from, to) => db().from("lp_profiles").select("id, email, plan, tier, pro_until, runs_today, last_run_date, created_at").order("created_at").range(from, to), 50_000))
        .catch(() => selectAll<ProfileRow>((from, to) => db().from("lp_profiles").select("id, email, plan, pro_until, runs_today, last_run_date, created_at").order("created_at").range(from, to), 50_000)),
      // Newest 50,000 runs at most, so the dashboard stays fast as runs pile up.
      selectAll<RunRow>((from, to) => db().from("lp_runs").select("user_id, links_total, links_success, target_url, created_at").order("created_at", { ascending: false }).range(from, to), 50_000),
      selectAll<PaymentRow>((from, to) => db().from("lp_payments").select("id, user_id, period, tier, amount, currency, status, razorpay_payment_id, created_at, paid_at").order("created_at", { ascending: false }).range(from, to), 10_000)
        .catch(() => selectAll<PaymentRow>((from, to) => db().from("lp_payments").select("id, user_id, period, amount, currency, status, razorpay_payment_id, created_at, paid_at").order("created_at", { ascending: false }).range(from, to), 10_000)),
      (async () => {
        const users = new Map<string, { last_sign_in_at: string | null; provider: string; onboarding: Record<string, unknown> | null }>();
        for (let page = 1; ; page++) {
          const { data, error } = await db().auth.admin.listUsers({ page, perPage: 1000 });
          if (error) throw error;
          // Onboarding answers are saved on the user's own metadata (see Onboarding in src/app/routes.tsx).
          for (const u of data.users) users.set(u.id, { last_sign_in_at: u.last_sign_in_at ?? null, provider: u.app_metadata?.provider ?? "email", onboarding: u.user_metadata?.onboarding ?? null });
          if (data.users.length < 1000) return users;
        }
      })(),
    ]);

    // Guest usage needs the lp_usage table (migration 20261005000000).
    let usage: UsageRow[] | null = null;
    // device_hash arrives with migration 20261028000000; fall back to the older columns until then.
    const loadUsage = (columns: string) => selectAll<UsageRow>((from, to) => db().from("lp_usage").select(columns).gte("created_at", sinceIso).order("created_at").range(from, to) as unknown as PromiseLike<{ data: UsageRow[] | null; error: unknown }>, 100_000);
    try {
      usage = await loadUsage("user_id, plan, links, target_host, created_at, device_hash").catch(() => loadUsage("user_id, plan, links, target_host, created_at"));
    } catch {
      usage = null;
    }

    // Unique guest devices, and how many of them later ran the generator signed in.
    const guestDevices = new Set(usage?.filter(u => u.plan === "guest" && u.device_hash).map(u => u.device_hash!) ?? []);
    const firstGuestRun = new Map<string, string>();
    for (const u of usage ?? []) if (u.plan === "guest" && u.device_hash && !firstGuestRun.has(u.device_hash)) firstGuestRun.set(u.device_hash, u.created_at);
    const convertedDevices = new Set((usage ?? []).filter(u => u.plan !== "guest" && u.device_hash && firstGuestRun.has(u.device_hash) && u.created_at > firstGuestRun.get(u.device_hash)!).map(u => u.device_hash!));
    const devicesTracked = (usage ?? []).some(u => u.device_hash !== undefined);

    const now = Date.now();
    const today = day(new Date().toISOString());
    const emailById = new Map(profiles.map(p => [p.id, p.email]));
    const isPro = (p: ProfileRow) => p.plan === "pro" && (!p.pro_until || new Date(p.pro_until).getTime() > now);

    // Daily series, one bucket per UTC day in the window.
    const daily = new Map<string, { date: string; signups: number; runs: number; links: number; guestRuns: number; revenue: number }>();
    for (let i = 0; i < days; i++) {
      const d = new Date(since);
      d.setUTCDate(since.getUTCDate() + i);
      daily.set(day(d.toISOString()), { date: day(d.toISOString()), signups: 0, runs: 0, links: 0, guestRuns: 0, revenue: 0 });
    }
    for (const p of profiles) { const b = daily.get(day(p.created_at)); if (b) b.signups++; }
    if (usage) {
      for (const u of usage) {
        const b = daily.get(day(u.created_at));
        if (!b) continue;
        b.runs++;
        b.links += u.links;
        if (u.plan === "guest") b.guestRuns++;
      }
    } else {
      for (const r of runs) { const b = daily.get(day(r.created_at)); if (b) { b.runs++; b.links += r.links_total; } }
    }
    const paid = payments.filter(p => p.status === "paid");
    const currency = (process.env.RZP_CURRENCY || paid[0]?.currency || "USD").toUpperCase();
    for (const p of paid) {
      if (p.currency !== currency || !p.paid_at) continue;
      const b = daily.get(day(p.paid_at));
      if (b) b.revenue += p.amount / 100;
    }

    // Per-user totals.
    const perUser = new Map<string, { runs: number; links: number; runsWindow: number; lastRun: string | null; paid: number }>();
    const bucket = (id: string) => {
      if (!perUser.has(id)) perUser.set(id, { runs: 0, links: 0, runsWindow: 0, lastRun: null, paid: 0 });
      return perUser.get(id)!;
    };
    for (const r of runs) {
      const s = bucket(r.user_id);
      s.runs++;
      s.links += r.links_total;
      if (r.created_at >= sinceIso) s.runsWindow++;
      if (!s.lastRun || r.created_at > s.lastRun) s.lastRun = r.created_at;
    }
    for (const p of paid) if (p.currency === currency) bucket(p.user_id).paid += p.amount / 100;

    const users = profiles.map(p => {
      const s = perUser.get(p.id);
      const auth = authUsers.get(p.id);
      return {
        id: p.id,
        email: p.email,
        plan: isPro(p) ? "pro" : "free",
        tier: isPro(p) ? toTier(p.tier) : null,
        pro_until: p.pro_until,
        created_at: p.created_at,
        last_sign_in_at: auth?.last_sign_in_at ?? null,
        device: p.last_device ?? null,
        last_seen_at: p.last_seen_at ?? null,
        provider: auth?.provider ?? "email",
        runs_today: p.last_run_date === today ? p.runs_today : 0,
        runs_total: s?.runs ?? 0,
        runs_window: s?.runsWindow ?? 0,
        links_total: s?.links ?? 0,
        last_run_at: s?.lastRun ?? null,
        paid_total: s?.paid ?? 0,
        onboarding: auth?.onboarding ?? null,
      };
    }).sort((a, b) => b.created_at.localeCompare(a.created_at));

    // Most-promoted target sites in the window.
    const hostCounts = new Map<string, number>();
    const hosts = usage
      ? usage.map(u => u.target_host)
      : runs.filter(r => r.created_at >= sinceIso).map(r => { try { return new URL(r.target_url).hostname.replace(/^www\./, ""); } catch { return null; } });
    for (const h of hosts) if (h) hostCounts.set(h, (hostCounts.get(h) ?? 0) + 1);
    const topTargets = [...hostCounts].sort((a, b) => b[1] - a[1]).slice(0, 10).map(([host, count]) => ({ host, runs: count }));

    const series = [...daily.values()];
    const sum = (key: "signups" | "runs" | "links" | "guestRuns" | "revenue") => series.reduce((total, d) => total + d[key], 0);
    const proActive = users.filter(u => u.plan === "pro").length;

    return Response.json({
      days,
      currency,
      paymentMode: paymentMode(),
      usageTracked: usage !== null,
      kpis: {
        totalUsers: users.length,
        newUsers: sum("signups"),
        proUsers: proActive,
        midUsers: users.filter(u => u.tier === "mid").length,
        liteUsers: users.filter(u => u.tier === "lite").length,
        freeUsers: users.length - proActive,
        activeUsers: users.filter(u => u.last_sign_in_at && u.last_sign_in_at >= sinceIso).length,
        runs: sum("runs"),
        guestRuns: usage ? sum("guestRuns") : null,
        uniqueGuests: devicesTracked ? guestDevices.size : null,
        guestsConverted: devicesTracked ? convertedDevices.size : null,
        links: sum("links"),
        revenue: sum("revenue"),
        revenueAllTime: paid.filter(p => p.currency === currency).reduce((t, p) => t + p.amount / 100, 0),
        payingUsers: new Set(paid.map(p => p.user_id)).size,
      },
      daily: series,
      users,
      payments: payments.slice(0, 200).map(p => ({ ...p, email: emailById.get(p.user_id) ?? "deleted user" })),
      topTargets,
    });
  } catch (cause) {
    return fail(cause);
  }
}
