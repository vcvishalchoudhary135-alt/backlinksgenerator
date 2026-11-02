-- One row per use of any tool (generator, website audit, PDF report, link
-- checker, authority checker, PageSpeed), for the admin's Tools tab.
-- Guests are identified only by the hashed anonymous device cookie; no raw IP.
create table if not exists public.lp_tool_events (
  id bigint generated always as identity primary key,
  tool text not null check (tool in ('generator', 'site-audit', 'audit-report', 'link-check', 'authority', 'pagespeed')),
  user_id uuid references auth.users(id) on delete set null,
  plan text not null default 'guest' check (plan in ('guest', 'free', 'mid', 'pro')),
  device_hash text,
  device text,
  target_host text,
  created_at timestamptz not null default now()
);

-- Server-only table: RLS on with no policies blocks browser access.
alter table public.lp_tool_events enable row level security;

create index if not exists lp_tool_events_created_idx on public.lp_tool_events(created_at desc);
create index if not exists lp_tool_events_tool_idx on public.lp_tool_events(tool, created_at desc);

-- Logs one use. About one call in 200 also deletes rows older than 180 days,
-- so the table stays small without a scheduled job.
create or replace function public.lp_log_tool(p_tool text, p_user uuid, p_plan text, p_device_hash text, p_device text, p_target text)
returns void language plpgsql security definer set search_path = public
as $$
begin
  insert into public.lp_tool_events (tool, user_id, plan, device_hash, device, target_host)
  values (p_tool, p_user, p_plan, p_device_hash, left(p_device, 80), left(p_target, 255));
  if random() < 0.005 then
    delete from public.lp_tool_events where created_at < now() - interval '180 days';
  end if;
end;
$$;
revoke execute on function public.lp_log_tool(text, uuid, text, text, text, text) from public, anon, authenticated;
