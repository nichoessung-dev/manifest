-- Archive Finds stats (owner, 28 Nov 2026: "make a /stats for that page too"). Run once in the Supabase SQL editor; safe to
-- run again.
--
-- His site (www.archive-finds.com, functions/_lib/archive.js) keeps its own visits and clicks, apart from Puro Classico's,
-- so neither /stats mixes the two. Same rules as site_visits (scripts/site_visits.sql) and buy_clicks (scripts/buy_clicks.sql):
-- written only by functions/api/visit.js and functions/api/click.js with the service key, read only by
-- scripts/archive_stats.py (aggregates into data/archive_stats.json). Visitors cannot read or write the tables: RLS is on
-- with no policies, and anon / authenticated have no grants. No IP address, user id, cookie or user agent is stored.
-- Rows older than 90 days are deleted by scripts/archive_stats.py.

-- 1. Visits: one row per visit (one browser tab), as site_visits.
create table if not exists public.archive_visits (
  sid          uuid primary key,
  started_at   timestamptz not null default now(),
  last_at      timestamptz not null default now(),
  active_s     integer  not null default 0 check (active_s between 0 and 14400),
  pages        smallint not null default 1 check (pages between 0 and 500),
  finds        smallint not null default 0 check (finds between 0 and 500),
  find_s       integer  not null default 0 check (find_s between 0 and 14400),
  find_n       smallint not null default 0 check (find_n between 0 and 500),
  buys         smallint not null default 0 check (buys between 0 and 200),
  entry        text check (char_length(entry) <= 120),
  return_visit boolean not null default false,
  source       text check (char_length(source) <= 23),
  device       text
);
create index if not exists archive_visits_started_idx on public.archive_visits (started_at);
alter table public.archive_visits enable row level security;
revoke all on public.archive_visits from anon, authenticated;

create or replace function public.log_archive_visit(p_sid uuid, p_active integer, p_pages integer, p_finds integer, p_find_s integer,
  p_find_n integer, p_buys integer, p_entry text, p_returning boolean, p_source text, p_device text default null)
returns void language sql security invoker set search_path = public as $$
  insert into public.archive_visits as v (sid, active_s, pages, finds, find_s, find_n, buys, entry, return_visit, source, device)
  values (p_sid, least(greatest(coalesce(p_active, 0), 0), 14400), least(greatest(coalesce(p_pages, 1), 1), 500),
          least(greatest(coalesce(p_finds, 0), 0), 500), least(greatest(coalesce(p_find_s, 0), 0), 14400),
          least(greatest(coalesce(p_find_n, 0), 0), 500), least(greatest(coalesce(p_buys, 0), 0), 200),
          nullif(left(coalesce(p_entry, ''), 120), ''), coalesce(p_returning, false), nullif(left(coalesce(p_source, ''), 23), ''),
          case when p_device in ('phone', 'tablet', 'desktop') then p_device end)
  on conflict (sid) do update set
    active_s = greatest(v.active_s, excluded.active_s), pages = greatest(v.pages, excluded.pages),
    finds = greatest(v.finds, excluded.finds), find_s = greatest(v.find_s, excluded.find_s),
    find_n = greatest(v.find_n, excluded.find_n), buys = greatest(v.buys, excluded.buys), last_at = now(),
    device = coalesce(v.device, excluded.device)
  where v.started_at > now() - interval '12 hours';
$$;
revoke all on function public.log_archive_visit(uuid, integer, integer, integer, integer, integer, integer, text, boolean, text, text) from public, anon, authenticated;
grant execute on function public.log_archive_visit(uuid, integer, integer, integer, integer, integer, integer, text, boolean, text, text) to service_role;

-- 2. Clicks: Buy clicks on KakoBuy links (item_id set), clicks on his KakoBuy sign-up button (no item), clicks on his
-- Discord button (agent "discord") and copied coupon codes (agent "code", the code in campaign).
create table if not exists public.archive_clicks (
  id          bigint generated always as identity primary key,
  created_at  timestamptz not null default now(),
  agent       text not null check (char_length(agent) <= 20),
  item_id     text check (char_length(item_id) <= 20),
  platform    text check (char_length(platform) <= 10),
  page        text check (char_length(page) <= 120),
  country     text check (char_length(country) <= 2),
  ref         text check (char_length(ref) <= 24),
  campaign    text check (char_length(campaign) <= 40)
);
create index if not exists archive_clicks_time_idx on public.archive_clicks (created_at desc);
alter table public.archive_clicks enable row level security;
revoke all on public.archive_clicks from anon, authenticated;
