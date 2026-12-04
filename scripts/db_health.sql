-- Database health check (4 Dec 2026, after the database ran out of memory). READ ONLY: it changes nothing.
-- Run it in Supabase, SQL editor, as one query. It returns one row with one cell (a JSON text): copy that cell to
-- the session. It shows what uses the database most: the heaviest queries (pg_stat_statements), the biggest tables and
-- how they are read, the open connections, the memory settings, scheduled jobs and extensions.
select jsonb_pretty(jsonb_build_object(
  'at', now(),
  'size', pg_size_pretty(pg_database_size(current_database())),
  'settings', (select jsonb_object_agg(name, setting || coalesce(' ' || unit, '')) from pg_settings
               where name in ('shared_buffers','work_mem','maintenance_work_mem','effective_cache_size','max_connections',
                              'max_worker_processes','autovacuum','statement_timeout')),
  'stats_since', (select stats_reset from pg_stat_database where datname = current_database()),
  -- the 30 queries that took the most time in all (calls, average ms, rows, blocks read from disk)
  'top_time', case when to_regclass('extensions.pg_stat_statements') is not null then (
     select jsonb_agg(x) from (
       select left(regexp_replace(query, '\s+', ' ', 'g'), 300) as q, calls,
              round(total_exec_time::numeric) as total_ms, round(mean_exec_time::numeric, 1) as mean_ms,
              rows, shared_blks_read as disk_blocks, temp_blks_written as temp_blocks
       from extensions.pg_stat_statements order by total_exec_time desc limit 30) x) end,
  -- the 15 queries that read the most from disk (memory pressure)
  'top_disk', case when to_regclass('extensions.pg_stat_statements') is not null then (
     select jsonb_agg(x) from (
       select left(regexp_replace(query, '\s+', ' ', 'g'), 300) as q, calls, shared_blks_read as disk_blocks,
              temp_blks_written as temp_blocks, round(mean_exec_time::numeric, 1) as mean_ms
       from extensions.pg_stat_statements order by shared_blks_read + temp_blks_written desc limit 15) x) end,
  -- the 25 biggest tables: rows, size, whole-table reads (seq_scan) against index reads
  'tables', (select jsonb_agg(x) from (
       select s.schemaname || '.' || s.relname as t, s.n_live_tup as rows, s.n_dead_tup as dead,
              pg_size_pretty(pg_total_relation_size(s.relid)) as size, s.seq_scan, s.seq_tup_read, s.idx_scan,
              s.last_autovacuum
       from pg_stat_all_tables s where s.schemaname not in ('pg_catalog','information_schema','pg_toast')
       order by pg_total_relation_size(s.relid) desc limit 25) x),
  -- open connections by who and what state
  'connections', (select jsonb_agg(x) from (
       select usename, application_name, state, count(*) as n from pg_stat_activity
       where datname = current_database() group by 1, 2, 3 order by 4 desc) x),
  'extensions', (select jsonb_agg(extname || ' ' || extversion) from pg_extension),
  'cron', case when to_regclass('cron.job') is not null
               then query_to_xml('select jobname, schedule, active, left(command, 200) as command from cron.job', true, false, '')::text end,
  'cron_runs', case when to_regclass('cron.job_run_details') is not null
               then query_to_xml('select j.jobname, count(*) as runs, round(avg(extract(epoch from (d.end_time - d.start_time)))::numeric, 2) as avg_s, max(d.start_time) as last
                                  from cron.job_run_details d left join cron.job j on j.jobid = d.jobid
                                  where d.start_time > now() - interval ''2 days'' group by 1 order by 2 desc', true, false, '')::text end,
  -- pg_net keeps every HTTP answer in a table; a big one costs memory
  'net_rows', case when to_regclass('net._http_response') is not null
               then (xpath('/row/n/text()', query_to_xml('select count(*) as n from net._http_response', false, true, '')))[1]::text end
)) as report;
