-- Old Money Sheet accounts and email (1 Dec 2026, owner: "we need a custom signup process, custom mail system"; he chose
-- its own member list and sender): the site's own members, saved finds and email log, apart from Puro Classico's
-- (profiles, favorites, email_sends) and from Wishifinds' (archive_*). The same tables, policies and functions as
-- scripts/archive_accounts.sql, with the site's key in front (oldmoney_). What functions/_lib/niche.js (the app on the
-- site's host), functions/api/niche-auth.js (sign-in codes), functions/unsubscribe.js, functions/e/[[path]].js,
-- functions/api/email-hook.js and scripts/niche_mailer.py need. Sign-in itself is Supabase Auth (the same project): one
-- person can be a member of several of the sites, with separate lists, saves and email choices.
--
-- The owner runs this once in Supabase: SQL editor, paste, Run. Safe to run again (every step checks first).
-- Another niche site: `python scripts/niche_mailer.py <key> sql` prints this file with that site's key.

-- 1. The site's members: one row per account made or used on www.oldmoneysheet.com (the app writes it at sign-in).
--    The address the emails go to comes from Supabase Auth, never from this email column (the browser writes it).
create table if not exists public.oldmoney_members (
  id                 uuid primary key references auth.users (id) on delete cascade,
  email              text,
  auth_provider      text,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz,
  marketing_opt_in   boolean,                  -- yes to the weekly edit and saved-find alerts (the box at sign-up)
  referred_by        text,
  referred_at        timestamptz,
  style              text,
  size               jsonb,
  username           text,
  agent              text,
  source             text,                     -- where they joined: signin, save, gate
  welcomed           boolean default false,    -- W0 (the coupons email) went out
  welcomed_at        timestamptz,
  email_last_at      timestamptz,
  email_news_at      timestamptz,
  email_alert_at     timestamptz,
  email_click_at     timestamptz,
  email_freq         text default 'weekly',
  email_paused_until timestamptz,
  onboard_step       smallint default 0,
  onboard_at         timestamptz,
  email_sunset_at    timestamptz,
  unsubscribed_at    timestamptz,
  unsub_source       text,
  email_track        boolean default false,
  email_personal     boolean default false,
  email_consents     jsonb default '[]'::jsonb,
  ordering_sent      boolean,                  -- unused here (Puro's old engine); the shared mailer reads it
  agent_sent         boolean
);
create index if not exists oldmoney_members_created on public.oldmoney_members (created_at desc);

alter table public.oldmoney_members enable row level security;
drop policy if exists "oldmoney members: own row, read" on public.oldmoney_members;
drop policy if exists "oldmoney members: own row, add" on public.oldmoney_members;
drop policy if exists "oldmoney members: own row, change" on public.oldmoney_members;
create policy "oldmoney members: own row, read" on public.oldmoney_members for select to authenticated using (id = auth.uid());
create policy "oldmoney members: own row, add" on public.oldmoney_members for insert to authenticated with check (id = auth.uid());
create policy "oldmoney members: own row, change" on public.oldmoney_members for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- 2. The members' saved finds (the stars on the site). Visitors without an account keep theirs in the browser.
create table if not exists public.oldmoney_saves (
  user_id    uuid not null references auth.users (id) on delete cascade,
  product_id text not null,
  platform   text,
  created_at timestamptz not null default now(),
  primary key (user_id, product_id)
);
alter table public.oldmoney_saves enable row level security;
drop policy if exists "oldmoney saves: own, read" on public.oldmoney_saves;
drop policy if exists "oldmoney saves: own, add" on public.oldmoney_saves;
drop policy if exists "oldmoney saves: own, change" on public.oldmoney_saves;
drop policy if exists "oldmoney saves: own, remove" on public.oldmoney_saves;
create policy "oldmoney saves: own, read" on public.oldmoney_saves for select to authenticated using (user_id = auth.uid());
create policy "oldmoney saves: own, add" on public.oldmoney_saves for insert to authenticated with check (user_id = auth.uid());
create policy "oldmoney saves: own, change" on public.oldmoney_saves for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "oldmoney saves: own, remove" on public.oldmoney_saves for delete to authenticated using (user_id = auth.uid());

-- 3. "Delete my data" in the site's account menu: the member row and the saves go; the sign-in itself (Supabase Auth)
--    stays, because the same login can belong to a Puro Classico account too.
create or replace function public.oldmoney_delete_me() returns void language sql security definer set search_path = public as $$
  delete from public.oldmoney_saves where user_id = auth.uid();
  delete from public.oldmoney_members where id = auth.uid();
$$;
revoke all on function public.oldmoney_delete_me() from public, anon;
grant execute on function public.oldmoney_delete_me() to authenticated;

-- 4. The site's email log, the same shape as Puro's (scripts/email_v2.sql, scripts/email_v2_engine.sql): one row per
--    send, written before the provider call; the unique index makes a re-run safe.
create table if not exists public.oldmoney_email_sends (
  id           uuid primary key,
  batch_id     uuid,
  member_id    uuid,
  stream       text not null,
  template     text not null,
  campaign     text not null,
  variant      text,
  subject      text,
  provider     text,
  provider_id  text,
  status       text not null default 'sent',
  error        text,
  campaign_key text,
  meta         jsonb,
  created_at   timestamptz not null default now()
);
create index if not exists oldmoney_email_sends_member   on public.oldmoney_email_sends (member_id, created_at desc);
create index if not exists oldmoney_email_sends_template on public.oldmoney_email_sends (template, created_at desc);
create index if not exists oldmoney_email_sends_provider on public.oldmoney_email_sends (provider_id);
create index if not exists oldmoney_email_sends_batch    on public.oldmoney_email_sends (batch_id);
create index if not exists oldmoney_email_sends_key      on public.oldmoney_email_sends (campaign_key);
create unique index if not exists oldmoney_email_sends_once
  on public.oldmoney_email_sends (member_id, template, campaign_key) where status <> 'failed';

create table if not exists public.oldmoney_email_events (
  id         bigint generated always as identity primary key,
  send_id    uuid,
  member_id  uuid,
  type       text not null,
  link       text,
  ua         text,
  asn        integer,
  country    text,
  meta       jsonb,
  dedupe     text unique,
  created_at timestamptz not null default now()
);
create index if not exists oldmoney_email_events_send    on public.oldmoney_email_events (send_id);
create index if not exists oldmoney_email_events_created on public.oldmoney_email_events (created_at desc);
create index if not exists oldmoney_email_events_type    on public.oldmoney_email_events (type, created_at desc);

create table if not exists public.oldmoney_email_state (
  key        text primary key,
  value      jsonb not null,
  updated_at timestamptz not null default now()
);

-- Private: row level security on and no policies, so only the service role (the GitHub job and the Cloudflare
-- functions) can read or write them. The suppression list (bounces, spam reports) is shared with Puro Classico's
-- (public.email_suppression, scripts/email_v2.sql): an address that bounced must not get email from any of the sites.
alter table public.oldmoney_email_sends  enable row level security;
alter table public.oldmoney_email_events enable row level security;
alter table public.oldmoney_email_state  enable row level security;

-- 5. Keep click events for 13 months and sends for 25 (scripts/niche_mailer.py calls this once a day).
create or replace function public.purge_oldmoney_email() returns void language sql security definer set search_path = public as $$
  delete from public.oldmoney_email_events where created_at < now() - interval '13 months';
  delete from public.oldmoney_email_sends  where created_at < now() - interval '25 months';
$$;
revoke all on function public.purge_oldmoney_email() from public, anon, authenticated;
