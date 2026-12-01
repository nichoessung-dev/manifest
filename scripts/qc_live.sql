-- Live QC photo lookups for Haul Helper, the browser extension (owner, 1 Dec 2026: look up items the site has no photos
-- of, save what comes back, "3k cap and measures for it not to be abused"). Run once in the Supabase SQL editor; safe to
-- run again.
--
-- functions/api/qc.js (&live=1) asks repsapi.pl for an item the site has nothing stored for, saves the photos in storage
-- (products/qc-x/) and answers from there ever after. Before every such lookup it calls qc_lookup_take(), which counts
-- the day's lookups in one place for every visitor and every data centre:
--   'all'       the whole day's lookups (the daily cap, 3,000 unless QC_LIVE_CAP says otherwise)
--   <who>       one network address's lookups that day. Never the address itself: a scrambled value made with a secret
--               and the day, so it cannot be turned back into an address and is a different value every day.
-- Rows of single addresses are deleted after two days; the 'all' rows stay (one a day: how many lookups were used).
-- Visitors cannot read or write the table: RLS is on with no policies, and anon / authenticated have no grants.

create table if not exists public.qc_lookup_use (
  day  date    not null,
  who  text    not null check (char_length(who) between 1 and 40),
  n    integer not null default 0 check (n >= 0),
  primary key (day, who)
);
alter table public.qc_lookup_use enable row level security;
revoke all on public.qc_lookup_use from anon, authenticated;

-- One lookup for p_who, if the day (p_cap) and that address (p_who_cap) both still have room.
-- Returns 'ok' (counted), 'cap' (the day is full) or 'who' (this address is full). The day's row is locked while it is
-- read and raised, so two lookups at the same moment cannot both take the last place.
create or replace function public.qc_lookup_take(p_who text, p_cap integer, p_who_cap integer)
returns text language plpgsql security invoker set search_path = public as $$
declare
  d date := (now() at time zone 'utc')::date;
  k text := left(coalesce(p_who, ''), 40);
  a integer;
  w integer;
begin
  if k = '' or k = 'all' then return 'who'; end if;
  insert into public.qc_lookup_use (day, who) values (d, 'all') on conflict do nothing;
  select n into a from public.qc_lookup_use where day = d and who = 'all' for update;
  if a >= greatest(coalesce(p_cap, 0), 0) then return 'cap'; end if;
  insert into public.qc_lookup_use (day, who) values (d, k) on conflict do nothing;
  select n into w from public.qc_lookup_use where day = d and who = k for update;
  if w >= greatest(coalesce(p_who_cap, 0), 0) then return 'who'; end if;
  update public.qc_lookup_use set n = n + 1 where day = d and who in ('all', k);
  if a = 0 then delete from public.qc_lookup_use where day < d - 1 and who <> 'all'; end if;   -- the day's first lookup tidies up
  return 'ok';
end $$;
revoke all on function public.qc_lookup_take(text, integer, integer) from public, anon, authenticated;
grant execute on function public.qc_lookup_take(text, integer, integer) to service_role;
