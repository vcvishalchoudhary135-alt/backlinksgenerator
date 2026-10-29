-- Free-use limits for the generator and Website Audit (see src/lib/server/tool-quota.ts).
-- One row per key per day: keys are "<tool>:user:<id>", "<tool>:device:<id>", "<tool>:guest:<id>"
-- and "<tool>:ip:<hash>". Guest allowances are lifetime and stored under day 2000-01-01.
-- "day" is UTC (current_date on Supabase), so daily allowances reset at 05:30 IST.
create table if not exists public.lp_tool_usage (
  key text not null,
  day date not null default current_date,
  count integer not null default 0,
  primary key (key, day)
);

-- Server-only table: RLS on with no policies blocks browser access.
alter table public.lp_tool_usage enable row level security;

create index if not exists lp_tool_usage_day_idx on public.lp_tool_usage(day);

-- Counts one use against every key at once, but only if all of them are under their limit.
-- Returns the new count of the first key, or null when any limit is already reached.
-- Rows are locked in key order so two concurrent requests can't both slip under a limit.
create or replace function public.lp_consume_free(p_keys text[], p_days date[], p_limits integer[])
returns integer language plpgsql security definer set search_path = public
as $$
declare
  i integer;
  current_count integer;
  first_count integer;
begin
  if array_length(p_keys, 1) is null
     or array_length(p_keys, 1) <> array_length(p_days, 1)
     or array_length(p_keys, 1) <> array_length(p_limits, 1) then
    raise exception 'lp_consume_free: keys, days and limits must be the same length';
  end if;

  for i in 1 .. array_length(p_keys, 1) loop
    insert into public.lp_tool_usage (key, day, count) values (p_keys[i], p_days[i], 0)
    on conflict (key, day) do nothing;
  end loop;

  perform 1 from public.lp_tool_usage u
  where (u.key, u.day) in (select k, d from unnest(p_keys, p_days) as t(k, d))
  order by u.key, u.day
  for update;

  for i in 1 .. array_length(p_keys, 1) loop
    select count into current_count from public.lp_tool_usage where key = p_keys[i] and day = p_days[i];
    if current_count >= p_limits[i] then
      return null;
    end if;
  end loop;

  for i in 1 .. array_length(p_keys, 1) loop
    update public.lp_tool_usage set count = count + 1 where key = p_keys[i] and day = p_days[i]
    returning count into current_count;
    if i = 1 then first_count := current_count; end if;
  end loop;

  return first_count;
end;
$$;

revoke execute on function public.lp_consume_free(text[], date[], integer[]) from public, anon, authenticated;

-- Anonymous identifiers on the usage log, for "unique devices" and "guest → signup" in admin.
alter table public.lp_usage add column if not exists device_hash text;
alter table public.lp_usage add column if not exists ip_hash text;
create index if not exists lp_usage_device_idx on public.lp_usage(device_hash);
