-- A saved site is a domain, not an exact URL: http://example.com/ and
-- https://www.example.com/page are the same site. YouTube videos stay one site per video.
-- site_key = domain without "www." for websites, "youtube:<video id>" for videos
-- (the same key src/lib/server/sites.ts builds).
alter table public.lp_sites add column if not exists site_key text;

update public.lp_sites
set site_key = case
  when type = 'youtube' then coalesce('youtube:' || coalesce(substring(url from '[?&]v=([A-Za-z0-9_-]{11})'), substring(url from 'youtu\.be/([A-Za-z0-9_-]{11})'), substring(url from '/(?:shorts|embed|live)/([A-Za-z0-9_-]{11})')), url)
  else lower(regexp_replace(host, '^www\.', ''))
end
where site_key is null;

-- The old one-row-per-exact-URL rule goes first, so merged rows can take a sibling's URL.
alter table public.lp_sites drop constraint if exists lp_sites_user_id_url_key;

-- Merge duplicates into the oldest row per user and site_key: move runs and
-- audit scores over, add up the totals, then delete the extra rows.
drop table if exists lp_site_merge;
create temporary table lp_site_merge as
select id, first_value(id) over (partition by user_id, site_key order by created_at, id) as keeper
from public.lp_sites;

update public.lp_runs r set site_id = m.keeper from lp_site_merge m where r.site_id = m.id and m.id <> m.keeper;
update public.lp_site_audits a set site_id = m.keeper from lp_site_merge m where a.site_id = m.id and m.id <> m.keeper;

update public.lp_sites s
set links_total = t.links_total,
    runs = t.runs,
    last_run_at = t.last_run_at,
    weekly = t.weekly,
    url = t.latest_url
from (
  select m.keeper,
         sum(x.links_total) as links_total,
         sum(x.runs) as runs,
         max(x.last_run_at) as last_run_at,
         bool_or(x.weekly) as weekly,
         (array_agg(x.url order by x.last_run_at desc nulls last, x.created_at desc))[1] as latest_url
  from public.lp_sites x join lp_site_merge m on m.id = x.id
  group by m.keeper
  having count(*) > 1
) t
where s.id = t.keeper;

delete from public.lp_sites s using lp_site_merge m where s.id = m.id and m.id <> m.keeper;
drop table lp_site_merge;

-- One row per user and site from now on.
alter table public.lp_sites alter column site_key set not null;
create unique index if not exists lp_sites_user_site_key_idx on public.lp_sites(user_id, site_key);
