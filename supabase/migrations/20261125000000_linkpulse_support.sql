-- Support & tickets: questions, bug reports and feature ideas as ticket threads between a
-- user (or a guest) and the admin. Replaces the unapplied lp_feedback migration.
-- Additive only: three new tables and one function. Nothing existing is changed.
--
-- Access model (same as the other lp_ tables):
--   * RLS is on for every table. There are NO insert / update / delete policies, so a browser can
--     never write directly. All writes go through the Next.js API routes with the server key,
--     which check who is asking first.
--   * A signed-in user may SELECT only their own tickets, the non-internal messages on them, and
--     their own reward grants.
--   * Guest tickets have user_id = null, so no RLS policy matches them: no browser can read them.
--     Only the admin routes (server key + admin check) can. There is no public URL for a ticket;
--     the guest only gets a reference number, and replies go to their email by hand.
--   * Admin notes are messages with internal = true. The user policy excludes them, and the user
--     API routes filter them out too.

create table if not exists public.lp_tickets (
  id uuid primary key default gen_random_uuid(),
  ref text not null unique check (ref ~ '^BG-[A-Z2-9]{6}$'),          -- shown to the user, e.g. BG-7K3P9Q
  user_id uuid references auth.users(id) on delete set null,          -- null for guests
  guest_name text check (guest_name is null or char_length(guest_name) between 1 and 80),
  guest_email text check (guest_email is null or char_length(guest_email) between 5 and 200),
  kind text not null check (kind in ('question', 'bug', 'idea')),
  subject text not null check (char_length(subject) between 3 and 140),
  status text not null default 'open' check (status in ('open', 'answered', 'closed')),
  priority text not null default 'normal' check (priority in ('low', 'normal', 'high', 'urgent')),
  source text not null default 'dashboard' check (source in ('dashboard', 'widget', 'assistant')),
  page_url text check (page_url is null or char_length(page_url) <= 500),
  user_agent text check (user_agent is null or char_length(user_agent) <= 300),
  unread_user boolean not null default false,   -- an admin reply the user hasn't opened yet
  unread_admin boolean not null default true,   -- a user/guest message the admin hasn't opened yet
  last_message_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  -- Every ticket belongs to an account or has a guest email to reply to.
  constraint lp_tickets_owner check (user_id is not null or (guest_email is not null and guest_name is not null))
);
create index if not exists lp_tickets_user_idx on public.lp_tickets (user_id, last_message_at desc);
create index if not exists lp_tickets_inbox_idx on public.lp_tickets (status, last_message_at desc);

create table if not exists public.lp_ticket_messages (
  id bigint generated always as identity primary key,
  ticket_id uuid not null references public.lp_tickets(id) on delete cascade,
  author text not null check (author in ('user', 'guest', 'admin')),
  body text not null check (char_length(body) between 1 and 5000),
  internal boolean not null default false,      -- admin-only note, never shown to the user
  created_at timestamptz not null default now(),
  constraint lp_ticket_messages_internal_admin check (not internal or author = 'admin')
);
create index if not exists lp_ticket_messages_ticket_idx on public.lp_ticket_messages (ticket_id, created_at);

-- One-month Pro reward for a built feature idea. ticket_id is unique, so one ticket can never be
-- rewarded twice, even if the button is pressed twice at the same moment.
create table if not exists public.lp_reward_grants (
  id uuid primary key default gen_random_uuid(),
  ticket_id uuid not null unique references public.lp_tickets(id) on delete restrict,
  user_id uuid not null references auth.users(id) on delete cascade,
  days integer not null default 30 check (days = 30),
  granted_at timestamptz not null default now(),
  pro_until timestamptz not null
);

alter table public.lp_tickets enable row level security;
alter table public.lp_ticket_messages enable row level security;
alter table public.lp_reward_grants enable row level security;

drop policy if exists "lp_tickets_select_own" on public.lp_tickets;
create policy "lp_tickets_select_own" on public.lp_tickets for select using (auth.uid() = user_id);

drop policy if exists "lp_ticket_messages_select_own" on public.lp_ticket_messages;
create policy "lp_ticket_messages_select_own" on public.lp_ticket_messages for select using (
  not internal and exists (select 1 from public.lp_tickets t where t.id = ticket_id and t.user_id = auth.uid())
);

drop policy if exists "lp_reward_grants_select_own" on public.lp_reward_grants;
create policy "lp_reward_grants_select_own" on public.lp_reward_grants for select using (auth.uid() = user_id);

-- Grants the reward for one built idea, all or nothing: records the grant (the unique ticket_id
-- stops duplicates), adds 30 days of paid time on top of any current plan, and closes the ticket.
-- Only the admin route calls it, with the server key; browsers cannot.
create or replace function public.lp_grant_idea_reward(p_ticket uuid)
returns timestamptz language plpgsql security definer set search_path = public
as $$
declare
  v_ticket public.lp_tickets%rowtype;
  v_profile public.lp_profiles%rowtype;
  v_until timestamptz;
begin
  select * into v_ticket from public.lp_tickets where id = p_ticket for update;
  if not found then raise exception 'ticket not found'; end if;
  if v_ticket.kind <> 'idea' then raise exception 'only feature ideas can be rewarded'; end if;
  if v_ticket.user_id is null then raise exception 'guest tickets cannot be rewarded'; end if;
  if exists (select 1 from public.lp_reward_grants where ticket_id = p_ticket) then raise exception 'already rewarded'; end if;

  select * into v_profile from public.lp_profiles where id = v_ticket.user_id for update;
  if not found then raise exception 'profile not found'; end if;
  v_until := greatest(now(), case when v_profile.plan = 'pro' and v_profile.pro_until is not null then v_profile.pro_until else now() end) + interval '30 days';

  insert into public.lp_reward_grants (ticket_id, user_id, days, pro_until) values (p_ticket, v_ticket.user_id, 30, v_until);
  -- A free user gets the "Pro" plan (tier lite); a paid user keeps their own tier.
  update public.lp_profiles
     set plan = 'pro', pro_until = v_until, tier = case when v_profile.plan = 'pro' then v_profile.tier else 'lite' end
   where id = v_ticket.user_id;
  update public.lp_tickets set status = 'closed', unread_user = true, last_message_at = now() where id = p_ticket;
  insert into public.lp_ticket_messages (ticket_id, author, body)
  values (p_ticket, 'admin', 'We built your idea, thank you! One month of Pro has been added to your account (until ' || to_char(v_until, 'DD Mon YYYY') || ').');
  return v_until;
end;
$$;
revoke all on function public.lp_grant_idea_reward(uuid) from public, anon, authenticated;
