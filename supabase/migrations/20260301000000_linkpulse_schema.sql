-- LinkPulse core schema, policies, and profile trigger.
-- Tables are prefixed with lp_ because this database is shared with another app.
create extension if not exists "pgcrypto";

create table if not exists public.lp_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  plan text not null default 'free' check (plan in ('free', 'pro')),
  pro_until timestamptz,
  runs_today integer not null default 0 check (runs_today >= 0),
  last_run_date date,
  created_at timestamptz not null default now()
);

create table if not exists public.lp_templates (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  template text not null unique,
  category text not null check (category in ('stats', 'whois', 'seo', 'archive')),
  type text not null default 'website' check (type in ('website', 'youtube')),
  tier text not null default 'free' check (tier in ('free', 'pro')),
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.lp_runs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  target_url text not null,
  links_total integer not null default 0,
  links_success integer not null default 0,
  created_at timestamptz not null default now()
);

-- One row per Razorpay payment link; status moves created -> paid exactly once.
create table if not exists public.lp_payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  razorpay_link_id text not null unique,
  razorpay_payment_id text,
  period text not null check (period in ('monthly', 'yearly')),
  amount integer not null,
  currency text not null,
  status text not null default 'created' check (status in ('created', 'paid')),
  created_at timestamptz not null default now(),
  paid_at timestamptz
);

alter table public.lp_profiles enable row level security;
alter table public.lp_templates enable row level security;
alter table public.lp_runs enable row level security;
alter table public.lp_payments enable row level security;

-- Browser clients may only read their own rows. All writes go through the
-- Next.js API using the service role, so plan and run limits can't be forged.
create policy "lp_profiles_select_own" on public.lp_profiles for select using (auth.uid() = id);
create policy "lp_runs_select_own" on public.lp_runs for select using (auth.uid() = user_id);
create policy "lp_payments_select_own" on public.lp_payments for select using (auth.uid() = user_id);
-- No browser-facing templates policy. Templates are read only by the server.

create or replace function public.lp_handle_new_user()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  insert into public.lp_profiles (id, email)
  values (new.id, coalesce(new.email, ''))
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists lp_on_auth_user_created on auth.users;
create trigger lp_on_auth_user_created after insert on auth.users
for each row execute procedure public.lp_handle_new_user();

-- Users who signed up before this migration also need a profile.
insert into public.lp_profiles (id, email)
select id, coalesce(email, '') from auth.users
on conflict (id) do nothing;

-- Atomically counts a run against today's limit. Returns the new count, or
-- null when the limit is already reached.
create or replace function public.lp_consume_run(p_user uuid, p_limit integer)
returns integer language plpgsql security definer set search_path = public
as $$
declare
  next_count integer;
begin
  update public.lp_profiles
  set runs_today = case when last_run_date = current_date then runs_today + 1 else 1 end,
      last_run_date = current_date
  where id = p_user
    and (last_run_date is distinct from current_date or runs_today < p_limit)
  returning runs_today into next_count;
  return next_count;
end;
$$;

revoke execute on function public.lp_consume_run(uuid, integer) from public, anon, authenticated;
revoke execute on function public.lp_handle_new_user() from public, anon, authenticated;

create index if not exists lp_runs_user_created_idx on public.lp_runs(user_id, created_at desc);
create index if not exists lp_runs_created_idx on public.lp_runs(created_at);
create index if not exists lp_templates_access_idx on public.lp_templates(active, type, tier);
create index if not exists lp_payments_user_idx on public.lp_payments(user_id);
