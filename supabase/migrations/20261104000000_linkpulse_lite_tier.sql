-- Three paid plans: lite (Pro, 10,000 links), mid (Pro Plus, 30,000) and pro (Coach, every link).
-- All are 30-day passes; older rows keep their yearly or trial period.
alter table public.lp_profiles drop constraint if exists lp_profiles_tier_check;
alter table public.lp_profiles add constraint lp_profiles_tier_check check (tier in ('lite', 'mid', 'pro'));
alter table public.lp_payments drop constraint if exists lp_payments_tier_check;
alter table public.lp_payments add constraint lp_payments_tier_check check (tier in ('lite', 'mid', 'pro'));
