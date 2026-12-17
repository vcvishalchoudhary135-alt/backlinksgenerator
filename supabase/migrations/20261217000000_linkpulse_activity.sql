-- Activity log for the admin: sign-ups, sign-ins, onboarding, runs, tools, checkouts, payments,
-- support and every admin change. Rows are kept for 180 days; payments stay in lp_payments for good.
-- Sign-ups, sign-ins, onboarding and finished runs are written by triggers, so they are recorded
-- whichever way they happen. The app writes the rest (src/lib/server/activity.ts).
begin;

create table if not exists public.lp_events (
  id bigint generated always as identity primary key,
  user_id uuid references auth.users(id) on delete set null,
  kind text not null,
  detail text not null default '',
  amount integer, -- smallest currency unit (paise)
  currency text,
  device text,
  created_at timestamptz not null default now()
);
-- Server-only table: RLS on with no policies blocks browser access.
alter table public.lp_events enable row level security;
create index if not exists lp_events_created_idx on public.lp_events(created_at desc, id desc);
create index if not exists lp_events_kind_idx on public.lp_events(kind, created_at desc);
create index if not exists lp_events_user_idx on public.lp_events(user_id, created_at desc);

-- Writes one row. About one call in 200 also deletes rows older than 180 days.
create or replace function public.lp_log_event(p_user uuid, p_kind text, p_detail text default '', p_amount integer default null, p_currency text default null, p_device text default null)
returns void language plpgsql security definer set search_path = public
as $$
begin
  insert into public.lp_events (user_id, kind, detail, amount, currency, device)
  values (p_user, p_kind, left(coalesce(p_detail, ''), 300), p_amount, p_currency, left(p_device, 80));
  if random() < 0.005 then
    delete from public.lp_events where created_at < now() - interval '180 days';
  end if;
end;
$$;

-- Events of each kind since a date, for the filter labels.
create or replace function public.lp_event_counts(p_since timestamptz, p_user uuid default null)
returns table (kind text, n bigint) language sql stable security definer set search_path = public
as $$
  select e.kind, count(*) from public.lp_events e
  where e.created_at >= p_since and (p_user is null or e.user_id = p_user) group by e.kind;
$$;

-- Accounts: sign-up, sign-in, onboarding. Any error is swallowed: logging must never block a sign-in.
create or replace function public.lp_on_auth_user_activity()
returns trigger language plpgsql security definer set search_path = public
as $$
declare
  v_how text := coalesce(new.raw_app_meta_data->>'provider', 'email');
  v_new jsonb := new.raw_user_meta_data->'onboarding';
  v_old jsonb;
begin
  if coalesce(new.raw_app_meta_data->>'lp_admin', '') = 'true' then return new; end if;
  if tg_op = 'INSERT' then
    perform public.lp_log_event(new.id, 'signup', 'With ' || v_how);
    return new;
  end if;
  -- The first sign-in is part of signing up, so only later ones count.
  if old.last_sign_in_at is not null and new.last_sign_in_at is distinct from old.last_sign_in_at then
    perform public.lp_log_event(new.id, 'login', 'With ' || v_how);
  end if;
  v_old := old.raw_user_meta_data->'onboarding';
  if v_new is not null and v_new is distinct from v_old then
    if v_new->>'completed' = 'false' and v_old is null then
      perform public.lp_log_event(new.id, 'onboarding_plan', concat_ws(' · ', v_new->>'url', v_new->>'goal'));
    elsif coalesce(v_new->>'completed', 'true') = 'true' and (v_old is null or v_old->>'completed' = 'false') then
      perform public.lp_log_event(new.id, 'onboarding_done', concat_ws(' · ', v_new->>'url', v_new->>'goal', case when v_new->>'skipped' = 'true' then 'skipped the questions' end));
    end if;
  end if;
  return new;
exception when others then
  return new;
end;
$$;
drop trigger if exists lp_on_auth_user_activity on auth.users;
create trigger lp_on_auth_user_activity after insert or update on auth.users
for each row execute procedure public.lp_on_auth_user_activity();

-- A run that reached its last link (weekly runs by the admin are saved already finished).
create or replace function public.lp_on_run_activity()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  if new.status = 'done' and (tg_op = 'INSERT' or old.status is distinct from 'done') then
    perform public.lp_log_event(new.user_id, 'run_done', new.target_url || ' · ' || new.links_success || ' links' || case when new.by_admin then ' · weekly run' else '' end);
  end if;
  return new;
exception when others then
  return new;
end;
$$;
drop trigger if exists lp_on_run_activity on public.lp_runs;
create trigger lp_on_run_activity after insert or update of status on public.lp_runs
for each row execute procedure public.lp_on_run_activity();

revoke execute on function public.lp_log_event(uuid, text, text, integer, text, text) from public, anon, authenticated;
revoke execute on function public.lp_event_counts(timestamptz, uuid) from public, anon, authenticated;
revoke execute on function public.lp_on_auth_user_activity() from public, anon, authenticated;
revoke execute on function public.lp_on_run_activity() from public, anon, authenticated;
grant execute on function public.lp_log_event(uuid, text, text, integer, text, text) to service_role;
grant execute on function public.lp_event_counts(timestamptz, uuid) to service_role;

-- Tool uses by Starter customers were never saved: the plan list predates the 'lite' plan.
alter table public.lp_tool_events drop constraint if exists lp_tool_events_plan_check;
alter table public.lp_tool_events add constraint lp_tool_events_plan_check check (plan in ('guest', 'free', 'lite', 'mid', 'pro'));

-- Fill the log with the last 180 days, once (only while it is empty).
insert into public.lp_events (user_id, kind, detail, amount, currency, device, created_at)
select past.* from (
  select u.id, 'signup', 'With ' || coalesce(u.raw_app_meta_data->>'provider', 'email'), null::integer, null::text, null::text, u.created_at
    from auth.users u where coalesce(u.raw_app_meta_data->>'lp_admin', '') <> 'true'
  union all
  select u.id, 'onboarding_done', concat_ws(' · ', u.raw_user_meta_data->'onboarding'->>'url', u.raw_user_meta_data->'onboarding'->>'goal'), null, null, null, (u.raw_user_meta_data->'onboarding'->>'at')::timestamptz
    from auth.users u where u.raw_user_meta_data->'onboarding'->>'at' is not null and coalesce(u.raw_user_meta_data->'onboarding'->>'completed', 'true') = 'true'
  union all
  select p.user_id, 'checkout_open', case p.tier when 'lite' then 'Starter' when 'mid' then 'Pro' else 'Max' end || ' ' || p.period, p.amount, p.currency, null, p.created_at from public.lp_payments p
  union all
  select p.user_id, 'payment_ok', case p.tier when 'lite' then 'Starter' when 'mid' then 'Pro' else 'Max' end || ' ' || p.period, p.amount, p.currency, null, coalesce(p.paid_at, p.created_at) from public.lp_payments p where p.status = 'paid'
  union all
  select t.user_id, case when t.tool = 'generator' then 'run' else 'tool' end,
    concat_ws(' · ', case t.tool when 'site-audit' then 'Website audit' when 'audit-report' then 'PDF audit report' when 'link-check' then 'Link checker' when 'authority' then 'Authority checker' when 'pagespeed' then 'PageSpeed' end, t.target_host),
    null, null, t.device, t.created_at from public.lp_tool_events t
) past(user_id, kind, detail, amount, currency, device, created_at)
where past.created_at > now() - interval '180 days' and not exists (select 1 from public.lp_events)
order by past.created_at;

commit;

-- Check: how many events of each kind were filled in.
select kind, count(*) from public.lp_events group by kind order by 2 desc;
