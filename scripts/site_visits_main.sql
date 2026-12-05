-- Puro Classico's /stats counts Puro Classico only (5 Dec 2026, owner: "make a /stats for all of the pages", he chose "Own
-- /stats per site"). The niche sites' visits are in site_visits too, with "@<key>/" in front of their first page
-- (functions/api/visit.js), and each has its own /stats now (scripts/site_stats.py). These two functions are
-- visit_summary and visit_daily (scripts/site_visits.sql) without those visits. scripts/bake_stats.py uses them once
-- they exist. Run once in the Supabase SQL editor; safe to run again. Read only, aggregates only.

create or replace function public.visit_summary_main(p_from timestamptz, p_to timestamptz)
returns jsonb language sql stable security invoker set search_path = public as $$
  with v as (select * from public.site_visits where started_at >= p_from and started_at < p_to and coalesce(entry, '') not like '@%')
  select jsonb_build_object(
    'visits', (select count(*) from v),
    'avg_s', (select round(avg(active_s)::numeric, 1) from v),
    'median_s', (select percentile_cont(0.5) within group (order by active_s) from v),
    'bounce', (select count(*) from v where active_s < 10),
    'pages', (select coalesce(sum(pages), 0) from v),
    'finds', (select coalesce(sum(finds), 0) from v),
    'find_s', (select coalesce(sum(find_s), 0) from v),
    'find_n', (select coalesce(sum(find_n), 0) from v),
    'buys', (select coalesce(sum(buys), 0) from v),
    'buy_visits', (select count(*) from v where buys > 0),
    'returning', (select count(*) from v where return_visit),
    'ret_median_s', (select percentile_cont(0.5) within group (order by active_s) from v where return_visit),
    'new_median_s', (select percentile_cont(0.5) within group (order by active_s) from v where not return_visit),
    'hist', (select jsonb_build_array(
        count(*) filter (where active_s < 10), count(*) filter (where active_s >= 10 and active_s < 30),
        count(*) filter (where active_s >= 30 and active_s < 60), count(*) filter (where active_s >= 60 and active_s < 180),
        count(*) filter (where active_s >= 180 and active_s < 600), count(*) filter (where active_s >= 600)) from v),
    'entries', (select coalesce(jsonb_agg(jsonb_build_array(entry, n, med, b) order by n desc, entry), '[]'::jsonb) from (
        select coalesce(entry, '') as entry, count(*) as n, percentile_cont(0.5) within group (order by active_s) as med,
               count(*) filter (where active_s < 10) as b
        from v group by 1 order by 2 desc, 1 limit 25) e),
    'first', (select min(started_at) from public.site_visits)
  );
$$;

create or replace function public.visit_daily_main(p_from timestamptz)
returns jsonb language sql stable security invoker set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_array(d, n, a, m, b, bv) order by d), '[]'::jsonb) from (
    select (started_at at time zone 'utc')::date as d, count(*) as n, round(avg(active_s)::numeric, 1) as a,
           percentile_cont(0.5) within group (order by active_s) as m,
           count(*) filter (where active_s < 10) as b, count(*) filter (where buys > 0) as bv
    from public.site_visits where started_at >= p_from and coalesce(entry, '') not like '@%' group by 1) x;
$$;

revoke execute on function public.visit_summary_main(timestamptz, timestamptz) from public, anon, authenticated;
revoke execute on function public.visit_daily_main(timestamptz) from public, anon, authenticated;
grant execute on function public.visit_summary_main(timestamptz, timestamptz) to service_role;
grant execute on function public.visit_daily_main(timestamptz) to service_role;

notify pgrst, 'reload schema';
