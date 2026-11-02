-- Paid plans come in two tiers, and every site a customer runs is saved.
-- plan stays 'free' | 'pro' (pro = any paid pass); tier says which paid plan.
--   mid = Mid Ranker (up to 50,000 links per run), pro = Pro Ranker (every link).
-- Existing Pro users default to 'pro', so they become Pro Ranker.
alter table public.lp_profiles add column if not exists tier text not null default 'pro' check (tier in ('mid', 'pro'));
alter table public.lp_payments add column if not exists tier text not null default 'pro' check (tier in ('mid', 'pro'));

-- One row per site a customer has run. Totals are kept here so lists stay cheap.
create table if not exists public.lp_sites (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  url text not null,
  host text not null,
  type text not null default 'website' check (type in ('website', 'youtube')),
  links_total integer not null default 0 check (links_total >= 0),
  runs integer not null default 0 check (runs >= 0),
  last_run_at timestamptz,
  -- Weekly runs: paid sites with this on show up in the admin's Pending runs.
  weekly boolean not null default true,
  audit_score integer,
  audit_checked_at timestamptz,
  created_at timestamptz not null default now(),
  unique (user_id, url)
);

-- Runs belong to a saved site; by_admin marks the weekly runs done from the admin dashboard.
alter table public.lp_runs add column if not exists site_id uuid references public.lp_sites(id) on delete set null;
alter table public.lp_runs add column if not exists by_admin boolean not null default false;

-- Resumable runs. A run never stores its links: seed + created_at rebuild the
-- exact same list (same order, only templates that existed when it started),
-- and links_success says how far it got. links_total is the planned size.
alter table public.lp_runs add column if not exists status text not null default 'done' check (status in ('running', 'paused', 'stopped', 'done'));
alter table public.lp_runs add column if not exists seed integer;
alter table public.lp_runs add column if not exists type text not null default 'website' check (type in ('website', 'youtube'));
alter table public.lp_runs add column if not exists keyword text;
alter table public.lp_runs add column if not exists updated_at timestamptz not null default now();

-- Audit score history for each saved site, for the weekly score trend.
create table if not exists public.lp_site_audits (
  id uuid primary key default gen_random_uuid(),
  site_id uuid not null references public.lp_sites(id) on delete cascade,
  score integer not null check (score between 0 and 100),
  created_at timestamptz not null default now()
);

alter table public.lp_sites enable row level security;
alter table public.lp_site_audits enable row level security;
drop policy if exists "lp_sites_select_own" on public.lp_sites;
create policy "lp_sites_select_own" on public.lp_sites for select using (auth.uid() = user_id);
drop policy if exists "lp_site_audits_select_own" on public.lp_site_audits;
create policy "lp_site_audits_select_own" on public.lp_site_audits for select
  using (exists (select 1 from public.lp_sites s where s.id = site_id and s.user_id = auth.uid()));

-- Adds one finished run to a site's totals in a single statement, so two runs
-- finishing together can't overwrite each other's counts.
create or replace function public.lp_record_site_run(p_site uuid, p_links integer)
returns void language sql security definer set search_path = public
as $$
  update public.lp_sites
  set links_total = links_total + greatest(p_links, 0), runs = runs + 1, last_run_at = now()
  where id = p_site;
$$;
revoke execute on function public.lp_record_site_run(uuid, integer) from public, anon, authenticated;

-- Saves a run's progress. Progress never goes backwards or past the total, the
-- run is marked done when complete, and only the newly sent links are added
-- to the site's total, so repeated or late saves can't double-count.
create or replace function public.lp_run_progress(p_run uuid, p_user uuid, p_done integer, p_status text)
returns integer language plpgsql security definer set search_path = public
as $$
declare
  v_prev integer;
  v_total integer;
  v_site uuid;
  v_done integer;
begin
  select links_success, links_total, site_id into v_prev, v_total, v_site
  from public.lp_runs where id = p_run and user_id = p_user for update;
  if not found then return null; end if;
  v_done := least(greatest(coalesce(p_done, 0), v_prev), v_total);
  update public.lp_runs
  set links_success = v_done,
      status = case when v_done >= v_total then 'done' when p_status in ('running', 'paused', 'stopped') then p_status else status end,
      updated_at = now()
  where id = p_run;
  if v_site is not null and v_done > v_prev then
    update public.lp_sites set links_total = links_total + (v_done - v_prev), last_run_at = now() where id = v_site;
  end if;
  return v_done;
end;
$$;
revoke execute on function public.lp_run_progress(uuid, uuid, integer, text) from public, anon, authenticated;

create index if not exists lp_runs_unfinished_idx on public.lp_runs(user_id, updated_at desc) where status <> 'done';
create index if not exists lp_sites_user_idx on public.lp_sites(user_id, created_at desc);
create index if not exists lp_sites_pending_idx on public.lp_sites(weekly, last_run_at);
create index if not exists lp_runs_site_idx on public.lp_runs(site_id, created_at);
create index if not exists lp_site_audits_site_idx on public.lp_site_audits(site_id, created_at);
