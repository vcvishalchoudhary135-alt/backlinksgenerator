-- One row per generator run started, including guests, for the admin dashboard.
create table if not exists public.lp_usage (
  id bigint generated always as identity primary key,
  user_id uuid references auth.users(id) on delete set null,
  plan text not null check (plan in ('guest', 'free', 'pro')),
  type text not null check (type in ('website', 'youtube')),
  links integer not null default 0,
  target_host text,
  created_at timestamptz not null default now()
);

-- Server-only table: RLS on with no policies blocks browser access.
alter table public.lp_usage enable row level security;

create index if not exists lp_usage_created_idx on public.lp_usage(created_at);
create index if not exists lp_usage_user_idx on public.lp_usage(user_id);
