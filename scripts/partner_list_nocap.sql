-- /partner: every swap in the partner's list, not just the newest 500 (owner, 29 Nov 2026: the Swapped count stayed at
-- 485). The portal already counts every live swap through approved_swaps(); this gives an Undo button on the older ones
-- too. Only this one function, the same as in partner_swaps.sql (19 Nov 2026). Safe to run more than once.
-- Run it in the Supabase SQL editor.
create or replace function public.partner_list(p_code text)
returns table (id bigint, created_at timestamptz, pid text, platform text, item_id text, note text, by_name text, status text, decided_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
declare me public.partner_codes;
begin
  select * into me from public.partner_codes c where c.code = p_code;
  if not found then raise exception 'wrong code'; end if;
  return query select s.id, s.created_at, s.pid, s.platform, s.item_id, s.note, s.by_name, s.status, s.decided_at
    from public.link_swaps s where me.role = 'owner' or s.by_code = p_code order by s.created_at desc, s.id desc;   -- no cap: /partner reads every page
end $$;

revoke all on function public.partner_list(text) from public;
grant execute on function public.partner_list(text) to anon, authenticated;
