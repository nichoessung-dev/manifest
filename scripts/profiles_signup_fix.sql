-- Sign-up fix (29 Nov 2026). Run once in Supabase: SQL editor, paste, Run. Safe to run again.
--
-- A trigger on auth.users (set up in Supabase, not in this repository) makes a public.profiles row for every new login,
-- with the part of the address before the @ as its username. Two things went wrong with that:
--   1. A username that is taken already (hello@..., john@...) failed the whole sign-up ("Database error saving new
--      user": profiles_username_key). This guard gives such a username a number instead (john2, john3 ...).
--   2. Logins made on Archive Finds (functions/api/archive-auth.js, user_metadata.joined_on = 'archive-finds.com') got a
--      Puro Classico profile too, and with it Puro Classico's welcome email. His members live in archive_members
--      (scripts/archive_accounts.sql). At sign-up (the insert comes from Supabase Auth itself) they now get no Puro
--      profile; if the same person later signs in on puroclassico.com, the app makes their profile as usual.
-- Nothing else changes: the existing trigger stays as it is, this runs before every insert into public.profiles.

create or replace function public.profiles_before_insert() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  meta jsonb;
  base text;
  n int := 1;
begin
  -- 2. Archive Finds sign-ups: no Puro Classico profile when Supabase Auth creates the login
  if session_user = 'supabase_auth_admin' then
    select raw_user_meta_data into meta from auth.users where id = new.id;
    if coalesce(meta ->> 'joined_on', '') = 'archive-finds.com' then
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
