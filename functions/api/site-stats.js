// The /stats page of the owner's other sites (owner, 5 Dec 2026: "make a /stats for all of the pages", he chose "Own /stats
// per site" and "Public"): www.thehaulhelper.com/stats and www.oldmoneysheet.com/stats (site-stats.html, served by the
// middleware on a niche host). GET /api/site-stats on that host answers:
//   { ready, site, data, live, signups }
//   data     the site's file of the last 60 days, data/sites/<key>_stats.json (scripts/site_stats.py, the Stats job)
//   live     visits in use on the site in the last few minutes (site_visits rows of "@<key>/": track.js sends a visit's
//            running totals when the tab is hidden and every 2 minutes of use, so this lags a little)
//   signups  the site's member board from <key>_members (null before its tables exist)
// ?live=1 leaves `data` out (the page asks again every 30 seconds). Counts only, never an address, a visit id or a name.
// Kept 20 seconds at the edge per site. Env: SUPABASE_SERVICE_KEY (without it only `data`).
import { nicheKey } from "../_lib/niche_hosts.js";
import { liveBoard } from "./archive-live.js";
import { board } from "./archive-signups.js";

const SUPA = "https://uptpghuduqjqmrxwatbm.supabase.co";
const WINDOW = 4 * 60 * 1000, TTL = 20, PAGE = 1000, MAX_PAGES = 50;
const json = (status, body) => new Response(JSON.stringify(body), { status, headers: {
  "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-robots-tag": "noindex" } });

async function live(env, key) {
  const since = new Date(Date.now() - WINDOW).toISOString();
  const r = await fetch(`${SUPA}/rest/v1/site_visits?select=entry,source,device&last_at=gte.${encodeURIComponent(since)}` +
    `&entry=like.${encodeURIComponent("@" + key + "/")}*&limit=5000`,
    { headers: { apikey: env.SUPABASE_SERVICE_KEY, Authorization: "Bearer " + env.SUPABASE_SERVICE_KEY } });
  if (!r.ok) throw new Error("visits " + r.status);
  const rows = (await r.json()).map(x => ({ ...x, entry: String(x.entry || "").slice(key.length + 1) || "/" }));
  return liveBoard(rows);
}

async function members(env, key) {
  const h = { apikey: env.SUPABASE_SERVICE_KEY, Authorization: "Bearer " + env.SUPABASE_SERVICE_KEY }, out = [];
  for (let k = 0; k < MAX_PAGES; k++) {
    const r = await fetch(`${SUPA}/rest/v1/${key}_members?select=created_at,marketing_opt_in,unsubscribed_at,source,auth_provider` +
      `&order=created_at.asc&limit=${PAGE}&offset=${k * PAGE}`, { headers: h });
    if (!r.ok) return null;   // no table yet (its accounts are not set up)
    const a = await r.json();
    out.push(...a);
    if (a.length < PAGE) break;
  }
  return board(out);
}

export async function onRequestGet({ request, env }) {
  const url = new URL(request.url), key = nicheKey(url.hostname);
  if (!key || !/^[a-z]+$/.test(key)) return json(404, { error: "not found" });
  const onlyLive = url.searchParams.get("live") === "1";
  let data = null;
  if (!onlyLive) {
    try { const r = await env.ASSETS.fetch(new Request(url.origin + `/data/sites/${key}_stats.json`)); if (r.ok) data = await r.json(); } catch (e) {}
  }
  if (!env || !env.SUPABASE_SERVICE_KEY) return json(200, { ready: !!data, site: key, data, live: null, signups: null });
  const cache = caches.default, ck = new Request(`https://site-stats.internal/v1/${key}`);
  let fresh = null;
  try { const hit = await cache.match(ck); if (hit) fresh = await hit.json(); } catch (e) {}
  if (!fresh) {
    const [lv, su] = await Promise.all([live(env, key).catch(() => null), members(env, key).catch(() => null)]);
    fresh = { live: lv, signups: su };
    try { await cache.put(ck, new Response(JSON.stringify(fresh), { headers: { "content-type": "application/json", "cache-control": `max-age=${TTL}` } })); } catch (e) {}
  }
  return json(200, { ready: true, site: key, data, ...fresh });
}

export async function onRequest() { return json(405, { error: "GET only" }); }
