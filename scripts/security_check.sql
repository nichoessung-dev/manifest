-- A read-only look at the database's own guards (4 Dec 2026). Supabase: SQL editor, paste, Run. It changes nothing.
-- A session cannot see the database, and some tables and functions were made in the dashboard, not in this repository
-- (profiles, favorites, product_reports, search_log, chat_logs, product_page_views, the trigger on auth.users).
-- Send the three results to a session to have them read.

-- 1. Tables anyone with the site's public key could read or write: row level security is off. Should be empty.
select c.relname as table_without_rls
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity
order by 1;

-- 2. Every policy. Look for "true" in qual or with_check on a table that holds members' data, and for the role anon.
select tablename, policyname, roles, cmd, qual, with_check
from pg_policies where schemaname = 'public' order by 1, 2;

-- 3. Functions that run with their owner's rights and that a visitor who is not signed in may call. Each should be
--    one that is meant to be public (a counter, a sign-in helper), never one that reads or changes members' rows.
select p.proname as function, pg_get_function_identity_arguments(p.oid) as arguments
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public' and p.prosecdef and has_function_privilege('anon', p.oid, 'execute')
order by 1;
