-- Times shown per find (4 Dec 2026, owner: "show every item and make sure we actually show the most popular item first,
-- give every product a chance so we can give it a score"). One row per find and day: in how many visits its card was on
-- screen (half of it, 0.6 s or more). Written by functions/api/seen.js through seen_add(), read by scripts/bake_stats.py
-- through find_seen_30 into data/stats.json, where the app's "Most popular" order turns it into a score per time shown.
-- No visitor id, address, cookie or user agent is stored. Run once in the Supabase SQL editor; running it again is safe.

create table if not exists public.find_seen (
  day  date    not null default current_date,
  id   text    not null check (char_length(id) between 1 and 24),
  n    integer not null default 0,
  primary key (day, id)
);
alter table public.find_seen enable row level security;
revoke all on public.find_seen from anon, authenticated;

-- One visit's batch: each id counts once. Rows older than 40 days are cleared now and then (about one call in 500).
create or replace function public.seen_add(p_ids text[])
returns void language sql security invoker set search_path = public as $$
  insert into public.find_seen as s (day, id, n)
  select current_date, x, 1
  from (select distinct x from unnest(p_ids[1:200]) as x where x ~ '^[0-9A-Za-z_-]{1,24}$') t
  on conflict (day, id) do update set n = s.n + 1;
  delete from public.find_seen where day < current_date - 40 and (select random()) < 0.002;
$$;
revoke all on function public.seen_add(text[]) from public, anon, authenticated;
grant execute on function public.seen_add(text[]) to service_role;

-- The last 30 days per find, for the stats job.
create or replace view public.find_seen_30 with (security_invoker = true) as
  select id, sum(n)::integer as n from public.find_seen where day > current_date - 30 group by id;
revoke all on public.find_seen_30 from anon, authenticated;
grant select on public.find_seen_30 to service_role;
grant select on public.find_seen to service_role;
