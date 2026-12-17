-- Fix "Database error deleting user" in the admin.
-- lp_tickets.user_id was "on delete set null", but lp_tickets_owner requires a user or a guest
-- email. A signed-in user's ticket has no guest email, so deleting that user always failed.
-- Now their tickets (and the messages and reward rows on them) are deleted with the account,
-- like runs, sites and payments. Guest tickets have no user and are not affected.
begin;

alter table public.lp_tickets drop constraint if exists lp_tickets_user_id_fkey;
alter table public.lp_tickets add constraint lp_tickets_user_id_fkey
  foreign key (user_id) references auth.users(id) on delete cascade;

-- "restrict" here would block the cascade above for a user whose idea was rewarded.
alter table public.lp_reward_grants drop constraint if exists lp_reward_grants_ticket_id_fkey;
alter table public.lp_reward_grants add constraint lp_reward_grants_ticket_id_fkey
  foreign key (ticket_id) references public.lp_tickets(id) on delete cascade;

commit;

-- Check: tickets_fixed and rewards_fixed should be true, and other_blockers empty.
select
  (select confdeltype = 'c' from pg_constraint where conname = 'lp_tickets_user_id_fkey') as tickets_fixed,
  (select confdeltype = 'c' from pg_constraint where conname = 'lp_reward_grants_ticket_id_fkey') as rewards_fixed,
  (select string_agg(conrelid::regclass || '.' || conname, ', ') from pg_constraint
    where contype = 'f' and confrelid = 'auth.users'::regclass and confdeltype in ('a', 'r')) as other_blockers;
