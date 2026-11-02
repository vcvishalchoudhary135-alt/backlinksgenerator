-- The device a user was last active on, as a short summary for the admin
-- Users table (e.g. "Chrome · Windows · Desktop"). No raw user agent or IP.
alter table public.lp_profiles add column if not exists last_device text;
alter table public.lp_profiles add column if not exists last_seen_at timestamptz;
