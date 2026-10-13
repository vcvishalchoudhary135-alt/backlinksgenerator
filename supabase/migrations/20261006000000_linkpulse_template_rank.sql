-- Tranco popularity rank of each template's domain (1 = most popular site).
-- Null means the domain isn't in the top 1 million. Filled by scripts/rank-templates.mjs.
alter table public.lp_templates add column if not exists domain_rank integer;

create index if not exists lp_templates_rank_idx on public.lp_templates(active, type, domain_rank);
