-- Allow the one-time 7-day pass ("trial") as a payment period, next to monthly and yearly.
alter table public.lp_payments drop constraint if exists lp_payments_period_check;
alter table public.lp_payments add constraint lp_payments_period_check check (period in ('monthly', 'yearly', 'trial'));
