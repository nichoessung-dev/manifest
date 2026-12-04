-- Sign-ups made on the other sites get no Puro Classico profile (4 Dec 2026). Run once in Supabase: SQL editor, paste,
-- Run. Safe to run again. It replaces the function of scripts/profiles_signup_fix.sql (29 Nov 2026); one test changes.
--
-- Supabase makes a public.profiles row for every new login, and with a profile comes Puro Classico's welcome series.
-- The guard of 29 Nov left that row out for Archive Finds only (user_metadata.joined_on = 'archive-finds.com'). The
-- niche sites sign their members in the same way (functions/api/niche-auth.js: joined_on is the site's own domain, such
-- as 'oldmoneysheet.com' or 'thehaulhelper.com'), so a new member of one of them got a Puro Classico profile too, and
-- Puro Classico's emails next to the site's own.
-- Now every login made on another site is left out: any joined_on that is not puroclassico.com. A sign-up on
-- puroclassico.com itself carries no joined_on and gets its profile as before. If the same person later signs in on
-- puroclassico.com, the app makes their profile as usual. Nothing else changes.

create or replace function public.profiles_before_insert() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  meta jsonb;
  base text;
  n int := 1;
begin
  -- 2. sign-ups made on another site (Archive Finds, a niche site): no Puro Classico profile when Supabase Auth creates the login
  if session_user = 'supabase_auth_admin' then
    select raw_user_meta_data into meta from auth.users where id = new.id;
    if coalesce(meta ->> 'joined_on', '') not in ('', 'puroclassico.com', 'www.puroclassico.com') then
      return null;   -- this insert is skipped, the login itself is made as normal
    end if;
  end if;
  -- 1. a taken username gets the first free number (john2, john3 ...)
  if new.username is not null and exists (select 1 from public.profiles where username = new.username and id <> new.id) then
    base := new.username;
    loop
      n := n + 1;
      new.username := base || n::text;
      exit when not exists (select 1 from public.profiles where username = new.username and id <> new.id);
      if n > 200 then new.username := base || substr(md5(random()::text), 1, 6); exit; end if;
    end loop;
  end if;
  return new;
end $$;

drop trigger if exists profiles_before_insert on public.profiles;
create trigger profiles_before_insert before insert on public.profiles
  for each row execute function public.profiles_before_insert();

-- To look, not to change: logins made on another site that have a Puro Classico profile today (they would get Puro
-- Classico's emails). Counts only.
-- select coalesce(u.raw_user_meta_data ->> 'joined_on', '') as joined_on, count(*)
-- from auth.users u join public.profiles p on p.id = u.id
-- where coalesce(u.raw_user_meta_data ->> 'joined_on', '') not in ('', 'puroclassico.com', 'www.puroclassico.com')
-- group by 1 order by 2 desc;
