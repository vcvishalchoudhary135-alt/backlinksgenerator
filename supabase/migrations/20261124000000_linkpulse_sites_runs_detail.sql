-- Website detail pages and backlink history (dashboard steps 2 and 3).
-- Additive only: two new columns, two new tables. Nothing is dropped, renamed or rewritten.
--
-- Access model, same as the existing lp_ tables:
--   * Every table has Row Level Security on.
--   * Signed-in users may SELECT only their own rows (auth.uid() = user_id).
--   * There are no INSERT / UPDATE / DELETE policies, so browsers can never write.
--     All writes go through the Next.js API routes with the server key, which check ownership first.
--   * Rows are removed with their run or their account (on delete cascade).

-- 1. A name and a category for each saved website (step 2).
alter table public.lp_sites add column if not exists name text;
alter table public.lp_sites add column if not exists category text;
alter table public.lp_sites drop constraint if exists lp_sites_name_length;
alter table public.lp_sites add constraint lp_sites_name_length check (name is null or char_length(name) between 1 and 80);
alter table public.lp_sites drop constraint if exists lp_sites_category_check;
alter table public.lp_sites add constraint lp_sites_category_check
  check (category is null or category in ('business', 'blog', 'store', 'portfolio', 'youtube', 'client', 'other'));

-- 2. The exact link list of each run, saved when the run starts (step 3).
-- Older runs have no row here; their list can only be rebuilt approximately, and the app says so.
-- The list is gzip-compressed JSON ({ links, ranks, sources }), so a 1 lakh-link run stays around 1–2 MB.
create table if not exists public.lp_run_links (
  run_id uuid primary key references public.lp_runs(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  link_count integer not null check (link_count >= 0),
  links_gz bytea not null,
  created_at timestamptz not null default now()
);
create index if not exists lp_run_links_user_idx on public.lp_run_links (user_id);
alter table public.lp_run_links enable row level security;
drop policy if exists "lp_run_links_select_own" on public.lp_run_links;
create policy "lp_run_links_select_own" on public.lp_run_links for select using (auth.uid() = user_id);

-- 3. Live-check results for a run's links (step 3). Re-checking a link replaces its row.
create table if not exists public.lp_link_checks (
  run_id uuid not null references public.lp_runs(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  url text not null check (char_length(url) <= 2000),
  status text not null check (status in ('live', 'unconfirmed', 'unreachable')),
  checked_at timestamptz not null default now(),
  primary key (run_id, url)
);
create index if not exists lp_link_checks_user_idx on public.lp_link_checks (user_id);
alter table public.lp_link_checks enable row level security;
drop policy if exists "lp_link_checks_select_own" on public.lp_link_checks;
create policy "lp_link_checks_select_own" on public.lp_link_checks for select using (auth.uid() = user_id);
