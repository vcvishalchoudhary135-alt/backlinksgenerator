-- Cache for the free Authority Checker (/domain-authority-checker), so repeat lookups
-- don't spend the Open PageRank quota or wait on Tranco's 1-request-a-second limit.
create table if not exists public.lp_domain_metrics (
  domain text primary key,
  moz_da numeric(5, 2),
  moz_pa numeric(5, 2),
  spam_score numeric(5, 2),
  open_page_rank numeric(4, 2),
  opr_rank bigint,
  referring_domains bigint,
  tranco_rank integer,
  registered_at timestamptz,
  expires_at timestamptz,
  checked_at timestamptz not null default now()
);

-- Server-only table: RLS on with no policies blocks browser access.
alter table public.lp_domain_metrics enable row level security;
