-- Runs read templates best-ranked first (domain_rank, then created_at, id).
-- With 1 lakh+ templates, Postgres sorted the whole table for every page of
-- every run; this index returns them already in that order, active ones only.
create index if not exists lp_templates_run_order_idx
  on public.lp_templates (type, domain_rank asc nulls last, created_at, id)
  where active;

analyze public.lp_templates;
