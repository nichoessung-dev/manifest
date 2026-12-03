/**
 * Cloudflare Pages Function: the partner's approved link swaps for the app, kept at the edge (owner, 3 Dec 2026: "the
 * backend was down at a time, how do we make sure it never goes down").
 *   GET /api/swaps  -> [{pid, platform, item_id}, ...]  (the rows of the database function approved_swaps())
 * Until then every visitor's app read all swaps from Supabase itself (5 calls of 1,000 rows on each page load), the
 * biggest share of the database's load. Now the database is asked at most about once a minute per Cloudflare location,
 * and when it does not answer the last good list (kept 7 days) is served, so the app keeps its swaps during an outage.
 * A swap still reaches the app within about a minute. The app falls back to data/link_swaps.json (baked every 15 min).
 */
const SUPA = "https://uptpghuduqjqmrxwatbm.supabase.co";
const ANON = "sb_publishable_qFcO570Cpl0_VWS6e_sAUg_noD-2XmY";   // the app's own public key
const FRESH = 60, STALE = 7 * 86400, PAGE = 1000, MAX = 20000, WAIT = 8000;
const KEY_FRESH = "https://swaps.internal/fresh", KEY_STALE = "https://swaps.internal/stale";
const out = (body, extra) => new Response(body, { status: 200, headers: { "content-type": "application/json; charset=utf-8",
  "cache-control": "public, max-age=30", "access-control-allow-origin": "*", ...(extra || {}) } });

async function readAll() {
  let rows = [];
  for (let off = 0; off <= MAX; off += PAGE) {
    const ac = new AbortController(), t = setTimeout(() => ac.abort(), WAIT);
    let r;
    try {
      r = await fetch(`${SUPA}/rest/v1/rpc/approved_swaps?offset=${off}&limit=${PAGE}`, { method: "POST", signal: ac.signal,
        headers: { apikey: ANON, authorization: "Bearer " + ANON, "content-type": "application/json" }, body: "{}" });
    } finally { clearTimeout(t); }
    if (!r.ok) throw new Error("supabase " + r.status);
    const pg = await r.json();
    if (!Array.isArray(pg)) throw new Error("not a list");
    rows = rows.concat(pg.map(x => ({ pid: x.pid, platform: x.platform, item_id: x.item_id })));
    if (pg.length < PAGE) return rows;
  }
  return rows;
}

export async function onRequestGet({ waitUntil }) {
  const c = caches.default;
  try { const hit = await c.match(KEY_FRESH); if (hit) return out(await hit.text(), { "x-swaps": "edge" }); } catch (e) { /* no cache */ }
  try {
    const body = JSON.stringify(await readAll());
    const keep = (k, s) => c.put(k, new Response(body, { headers: { "content-type": "application/json", "cache-control": "max-age=" + s } }));
    waitUntil(Promise.all([keep(KEY_FRESH, FRESH), keep(KEY_STALE, STALE)]).catch(() => {}));
    return out(body, { "x-swaps": "db" });
  } catch (e) {
    try { const old = await c.match(KEY_STALE); if (old) return out(await old.text(), { "x-swaps": "stale", "cache-control": "public, max-age=15" }); } catch (e2) { /* no cache */ }
    return new Response(JSON.stringify({ error: "the swaps are not available right now" }), { status: 503,
      headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
  }
}
