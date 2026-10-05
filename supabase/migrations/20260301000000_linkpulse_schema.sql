-- LinkPulse core schema, policies, profile trigger, and starter templates.
create extension if not exists "pgcrypto";

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  plan text not null default 'free' check (plan in ('free', 'pro')),
  pro_until timestamptz,
  runs_today integer not null default 0 check (runs_today >= 0),
  last_run_date date,
  stripe_customer_id text,
  created_at timestamptz not null default now()
);

create table if not exists public.templates (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  template text not null,
  category text not null check (category in ('stats', 'whois', 'seo', 'archive')),
  type text not null default 'website' check (type in ('website', 'youtube')),
  tier text not null default 'free' check (tier in ('free', 'pro')),
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.runs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  target_url text not null,
  links_total integer not null default 0,
  links_success integer not null default 0,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
alter table public.templates enable row level security;
alter table public.runs enable row level security;

create policy "profiles_select_own" on public.profiles for select using (auth.uid() = id);
create policy "profiles_update_own" on public.profiles for update using (auth.uid() = id) with check (auth.uid() = id);
create policy "runs_select_own" on public.runs for select using (auth.uid() = user_id);
create policy "runs_insert_own" on public.runs for insert with check (auth.uid() = user_id);
-- No browser-facing templates policy. Templates are read only by the service-role edge function.

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  insert into public.profiles (id, email)
  values (new.id, coalesce(new.email, ''))
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
for each row execute procedure public.handle_new_user();

insert into public.templates (name, template, category, type, tier, active)
select * from (values
  ('Example Site Stats', 'https://stats.example.com/lookup?url={{url}}&anchor={{keyword}}', 'stats', 'website', 'free', true),
  ('Example Whois Lookup', 'https://whois.example.com/domain/{{host}}', 'whois', 'website', 'free', true),
  ('Example SEO Report', 'https://seo.example.com/analyze?site={{url}}&keyword={{keyword}}', 'seo', 'website', 'free', true),
  ('Example Archive', 'https://archive.example.com/save/{{url}}', 'archive', 'website', 'free', true),
  ('Example Rank Check', 'https://rank.example.com/check/{{host}}', 'seo', 'website', 'free', true),
  ('Example Web Snapshot', 'https://snapshot.example.com/?target={{url}}', 'archive', 'website', 'pro', true),
  ('Example Link Metrics', 'https://links.example.com/metrics?domain={{host}}', 'stats', 'website', 'pro', true),
  ('Example Domain Record', 'https://domain.example.com/record/{{host}}', 'whois', 'website', 'pro', true),
  ('Example Video Stats', 'https://video-stats.example.com/watch/{{videoId}}', 'stats', 'youtube', 'pro', true),
  ('Example Video SEO', 'https://video-seo.example.com/analyze?v={{videoId}}', 'seo', 'youtube', 'pro', true)
) as seed(name, template, category, type, tier, active)
where not exists (select 1 from public.templates);

create index if not exists runs_user_created_idx on public.runs(user_id, created_at desc);
create index if not exists templates_access_idx on public.templates(active, type, tier);
