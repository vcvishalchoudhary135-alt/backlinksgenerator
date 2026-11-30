-- Refer & earn: every 3 friends who sign up with your link AND run the generator give you
-- 30 days of Pro, at most 12 times. Additive only: one column, two tables, one function.
--
-- Access: RLS on; users read only rows where they are the referrer; browsers cannot write.
-- The API routes (server key) do all writes after checking who is asking.
-- Abuse guard: a referral from the same device as the referrer is stored as 'held' and never
-- counts; each person can be referred only once (referred_id is unique); self-referral is refused.

alter table public.lp_profiles add column if not exists ref_code text;
create unique index if not exists lp_profiles_ref_code_idx on public.lp_profiles (ref_code) where ref_code is not null;

create table if not exists public.lp_referrals (
  id uuid primary key default gen_random_uuid(),
  referrer_id uuid not null references auth.users(id) on delete cascade,
  referred_id uuid not null unique references auth.users(id) on delete cascade,
  status text not null default 'joined' check (status in ('joined', 'qualified', 'held')),
  created_at timestamptz not null default now(),
  qualified_at timestamptz,
  constraint lp_referrals_not_self check (referrer_id <> referred_id)
);
create index if not exists lp_referrals_referrer_idx on public.lp_referrals (referrer_id, status);

-- One row per reward; (referrer_id, batch) is unique, so the same 3 friends can't pay out twice.
create table if not exists public.lp_referral_rewards (
  id uuid primary key default gen_random_uuid(),
  referrer_id uuid not null references auth.users(id) on delete cascade,
  batch integer not null check (batch between 1 and 12),
  days integer not null default 30 check (days = 30),
  pro_until timestamptz not null,
  granted_at timestamptz not null default now(),
  unique (referrer_id, batch)
);

alter table public.lp_referrals enable row level security;
alter table public.lp_referral_rewards enable row level security;
drop policy if exists "lp_referrals_select_own" on public.lp_referrals;
create policy "lp_referrals_select_own" on public.lp_referrals for select using (auth.uid() = referrer_id);
drop policy if exists "lp_referral_rewards_select_own" on public.lp_referral_rewards;
create policy "lp_referral_rewards_select_own" on public.lp_referral_rewards for select using (auth.uid() = referrer_id);

-- Called when a user starts a generator run. If they were referred and not yet counted, they
-- become 'qualified'; then the referrer gets 30 days of Pro for every full 3 qualified friends
-- (up to 12 rewards). All or nothing; returns the number of new rewards granted.
create or replace function public.lp_referral_qualify(p_user uuid)
returns integer language plpgsql security definer set search_path = public
as $$
declare
  v_ref public.lp_referrals%rowtype;
  v_profile public.lp_profiles%rowtype;
  v_qualified integer;
  v_due integer;
  v_have integer;
  v_until timestamptz;
  v_granted integer := 0;
begin
  select * into v_ref from public.lp_referrals where referred_id = p_user for update;
  if not found or v_ref.status <> 'joined' then return 0; end if;
  update public.lp_referrals set status = 'qualified', qualified_at = now() where id = v_ref.id;

  select count(*) into v_qualified from public.lp_referrals where referrer_id = v_ref.referrer_id and status = 'qualified';
  v_due := least(12, v_qualified / 3);
  select count(*) into v_have from public.lp_referral_rewards where referrer_id = v_ref.referrer_id;
  if v_due <= v_have then return 0; end if;

  select * into v_profile from public.lp_profiles where id = v_ref.referrer_id for update;
  if not found then return 0; end if;
  v_until := greatest(now(), case when v_profile.plan = 'pro' and v_profile.pro_until is not null then v_profile.pro_until else now() end);
  for b in (v_have + 1) .. v_due loop
    v_until := v_until + interval '30 days';
    insert into public.lp_referral_rewards (referrer_id, batch, pro_until) values (v_ref.referrer_id, b, v_until);
    v_granted := v_granted + 1;
  end loop;
  update public.lp_profiles
     set plan = 'pro', pro_until = v_until, tier = case when v_profile.plan = 'pro' then v_profile.tier else 'lite' end
   where id = v_ref.referrer_id;
  return v_granted;
end;
$$;
revoke all on function public.lp_referral_qualify(uuid) from public, anon, authenticated;
