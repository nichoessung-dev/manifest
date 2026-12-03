// Archive Finds live viewers (owner, 29 Nov 2026: "add a live viewers" on his /stats). GET /api/archive-live on
// www.archive-finds.com: how many visits were in use on his site in the last 2 minutes, from his own visit table
// (archive_visits, scripts/archive_stats.sql: track.js sends a visit's running totals; last_at is the time of the latest).
// Strict (owner, 3 Dec 2026, chose "Live now": "only people who tapped or scrolled lately"): his track.js (trackPatch in
// archive.js) reports every 30 seconds only within a minute of a tap, a wheel turn or a key, so a tab left open drops out
// about 3 minutes after the last one (it was up to 10). Counts only: no visit id, address or page path of a single
// visitor goes out. Kept 15 seconds at the edge.
// Answer: { ready, at, live, phone, desktop, sources: [[source, n]], pages: [[first page, n]] }
const SUPA = "https://uptpghuduqjqmrxwatbm.supabase.co";
const HOSTS = /^(www\.)?archive-finds\.com$|^archive\.manifest-bq9\.pages\.dev$/i;
const WINDOW = 2 * 60 * 1000, TTL = 15;
const json = (status, body) => new Response(JSON.stringify(body), { status, headers: {
  "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-robots-tag": "noindex" } });
const SRC = { direct: "Direct", tiktok: "TikTok", google: "Google", instagram: "Instagram", discord: "Discord", email: "Email" };

export function liveBoard(rows, now = new Date()) {
  const top = (key, name) => {
    const c = new Map();
    for (const r of rows) { const k = name(r[key]); if (k) c.set(k, (c.get(k) || 0) + 1); }
    return [...c.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
  };
  const src = v => { const s = String(v || "direct").toLowerCase().split(".")[0]; return SRC[s] || s.charAt(0).toUpperCase() + s.slice(1); };
  return {
    ready: true, at: now.toISOString(), live: rows.length,
    phone: rows.filter(r => r.device === "phone" || r.device === "tablet").length,
    desktop: rows.filter(r => r.device === "desktop").length,
    sources: top("source", src), pages: top("entry", v => (v ? String(v).slice(0, 60) : "")),
  };
}

export async function onRequestGet({ request, env }) {
  if (!HOSTS.test(new URL(request.url).hostname)) return json(404, { error: "not found" });
  if (!env || !env.SUPABASE_SERVICE_KEY) return json(200, { ready: false });
  const cache = caches.default, key = new Request("https://archive-live.internal/v1");
  try { const hit = await cache.match(key); if (hit) return json(200, await hit.json()); } catch (e) {}
  const now = new Date(), since = new Date(now.getTime() - WINDOW).toISOString();
  let body;
  try {
    const r = await fetch(`${SUPA}/rest/v1/archive_visits?select=entry,source,device&last_at=gte.${encodeURIComponent(since)}&active_s=gte.3&limit=5000`,
      { headers: { apikey: env.SUPABASE_SERVICE_KEY, Authorization: "Bearer " + env.SUPABASE_SERVICE_KEY } });
    if (!r.ok) throw new Error("visits " + r.status);
    body = liveBoard(await r.json(), now);
  } catch (e) { return json(200, { ready: false, why: String(e && e.message || e).slice(0, 60) }); }
  try { await cache.put(key, new Response(JSON.stringify(body), { headers: { "content-type": "application/json", "cache-control": `max-age=${TTL}` } })); } catch (e) {}
  return json(200, body);
}

export async function onRequest() { return json(405, { error: "GET only" }); }
