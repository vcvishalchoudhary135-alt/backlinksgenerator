-- Plans were renamed to Starter, Pro and Max. Only the thank-you message changes: the reward
-- says "paid plan time", since the old text promised "Pro", which is now the middle plan.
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
  -- A free user gets the Starter plan (tier lite); a paid user keeps their own tier.
  update public.lp_profiles
     set plan = 'pro', pro_until = v_until, tier = case when v_profile.plan = 'pro' then v_profile.tier else 'lite' end
   where id = v_ticket.user_id;
  update public.lp_tickets set status = 'closed', unread_user = true, last_message_at = now() where id = p_ticket;
  insert into public.lp_ticket_messages (ticket_id, author, body)
  values (p_ticket, 'admin', 'We built your idea, thank you! One month of paid plan time has been added to your account (until ' || to_char(v_until, 'DD Mon YYYY') || ').');
  return v_until;
end;
$$;
revoke all on function public.lp_grant_idea_reward(uuid) from public, anon, authenticated;
