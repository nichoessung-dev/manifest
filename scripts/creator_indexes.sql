-- Creator numbers (puroclassico.com/c/<code>, functions/api/creator.js): its three lookups had no index on the creator's
-- code, so the visits lookup read the whole site_visits table and timed out ("site_visits 522", 3 Dec 2026).
-- Run once in the Supabase SQL editor. Safe to run again.
create index if not exists site_visits_source_idx on public.site_visits (source text_pattern_ops, started_at);
create index if not exists buy_clicks_ref_idx on public.buy_clicks (ref, created_at) where ref is not null;
create index if not exists profiles_referred_by_idx on public.profiles (referred_by, referred_at) where referred_by is not null;
