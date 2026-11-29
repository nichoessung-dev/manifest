-- Archive Finds accounts and email (29 Nov 2026): his own members, saved finds and email log, apart from Puro Classico's
-- (profiles, favorites, email_sends). What functions/_lib/archive.js (the app on his host), functions/api/archive-auth.js
-- (sign-in codes), functions/unsubscribe.js, functions/e/[[path]].js, functions/api/email-hook.js and
-- scripts/archive_mailer.py need. Sign-in itself is Supabase Auth (the same project): one person can be a member of both
-- sites, with separate lists, saves and email choices.
-- Run once in Supabase: SQL editor, paste, Run. Safe to run again (every step checks first).

-- 1. His members: one row per account made or used on www.archive-finds.com (the app writes it at sign-in).
--    The address the emails go to comes from Supabase Auth, never from this email column (the browser writes it).
create table if not exists public.archive_members (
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
  welcomed           boolean default false,    -- W0 (the codes email) went out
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
create index if not exists archive_members_created on public.archive_members (created_at desc);

alter table public.archive_members enable row level security;
drop policy if exists "archive members: own row, read" on public.archive_members;
drop policy if exists "archive members: own row, add" on public.archive_members;
drop policy if exists "archive members: own row, change" on public.archive_members;
create policy "archive members: own row, read" on public.archive_members for select to authenticated using (id = auth.uid());
create policy "archive members: own row, add" on public.archive_members for insert to authenticated with check (id = auth.uid());
create policy "archive members: own row, change" on public.archive_members for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- 2. His members' saved finds (the stars on his site). Visitors without an account keep theirs in the browser.
create table if not exists public.archive_saves (
  user_id    uuid not null references auth.users (id) on delete cascade,
  product_id text not null,
  platform   text,
  created_at timestamptz not null default now(),
  primary key (user_id, product_id)
);
alter table public.archive_saves enable row level security;
drop policy if exists "archive saves: own, read" on public.archive_saves;
drop policy if exists "archive saves: own, add" on public.archive_saves;
drop policy if exists "archive saves: own, change" on public.archive_saves;
drop policy if exists "archive saves: own, remove" on public.archive_saves;
create policy "archive saves: own, read" on public.archive_saves for select to authenticated using (user_id = auth.uid());
create policy "archive saves: own, add" on public.archive_saves for insert to authenticated with check (user_id = auth.uid());
create policy "archive saves: own, change" on public.archive_saves for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "archive saves: own, remove" on public.archive_saves for delete to authenticated using (user_id = auth.uid());

-- 3. "Delete my Archive Finds data" in his account menu: his member row and saves go; the sign-in itself (Supabase Auth)
--    stays, because the same login can belong to a Puro Classico account too.
create or replace function public.archive_delete_me() returns void language sql security definer set search_path = public as $$
  delete from public.archive_saves where user_id = auth.uid();
  delete from public.archive_members where id = auth.uid();
$$;
revoke all on function public.archive_delete_me() from public, anon;
grant execute on function public.archive_delete_me() to authenticated;

-- 4. His email log, the same shape as Puro's (scripts/email_v2.sql, scripts/email_v2_engine.sql): one row per send,
--    written before the provider call; the unique index makes a re-run safe.
create table if not exists public.archive_email_sends (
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
create index if not exists archive_email_sends_member   on public.archive_email_sends (member_id, created_at desc);
create index if not exists archive_email_sends_template on public.archive_email_sends (template, created_at desc);
create index if not exists archive_email_sends_provider on public.archive_email_sends (provider_id);
create index if not exists archive_email_sends_batch    on public.archive_email_sends (batch_id);
create index if not exists archive_email_sends_key      on public.archive_email_sends (campaign_key);
create unique index if not exists archive_email_sends_once
  on public.archive_email_sends (member_id, template, campaign_key) where status <> 'failed';

create table if not exists public.archive_email_events (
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
create index if not exists archive_email_events_send    on public.archive_email_events (send_id);
create index if not exists archive_email_events_created on public.archive_email_events (created_at desc);
create index if not exists archive_email_events_type    on public.archive_email_events (type, created_at desc);

create table if not exists public.archive_email_state (
  key        text primary key,
  value      jsonb not null,
  updated_at timestamptz not null default now()
);

-- Private: row level security on and no policies, so only the service role (the GitHub job and the Cloudflare
-- functions) can read or write them. The suppression list (bounces, spam reports) is shared with Puro Classico's
-- (public.email_suppression): an address that bounced must not get email from either site.
alter table public.archive_email_sends  enable row level security;
alter table public.archive_email_events enable row level security;
alter table public.archive_email_state  enable row level security;

-- 5. Keep click events for 13 months and sends for 25 (scripts/archive_mailer.py calls this once a day).
create or replace function public.purge_archive_email() returns void language sql security definer set search_path = public as $$
  delete from public.archive_email_events where created_at < now() - interval '13 months';
  delete from public.archive_email_sends  where created_at < now() - interval '25 months';
$$;
revoke all on function public.purge_archive_email() from public, anon, authenticated;
