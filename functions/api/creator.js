// A creator's numbers (owner, 29 Nov 2026): GET /api/creator?c=<code>, for the codes in functions/_lib/creators.js only.
// Visits that came through their link (site_visits.source = code), Buy clicks within 30 days of that visit (the referral
// cookie: buy_clicks.ref = code) and sign-ups (profiles.referred_by = code). Counts only: no visit id, address or name
// goes out. Read with the service key, kept 60 seconds at the edge.
// Answer: { ready, code, name, since, updated, visits, buyers, clicks, signups: {total, d7, today}, agents: [[agent, n]],
//           daily: [[YYYY-MM-DD, visits, clicks, signups], 14 days, UTC] }
import { creatorOf } from "../_lib/creators.js";
const SUPA = "https://uptpghuduqjqmrxwatbm.supabase.co";
const TTL = 60, PAGE = 1000, MAX_PAGES = 50;
const json = (status, body) => new Response(JSON.stringify(body), { status, headers: {
  "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-robots-tag": "noindex" } });

async function rows(env, path) {
  const h = { apikey: env.SUPABASE_SERVICE_KEY, Authorization: "Bearer " + env.SUPABASE_SERVICE_KEY };
  const out = [];
  for (let k = 0; k < MAX_PAGES; k++) {
    const r = await fetch(`${SUPA}/rest/v1/${path}&limit=${PAGE}&offset=${k * PAGE}`, { headers: h });
    if (!r.ok) throw new Error(path.split("?")[0] + " " + r.status);
    const a = await r.json(); out.push(...a);
    if (a.length < PAGE) break;
  }
  return out;
}

export function numbers(c, code, visits, clicks, signups, now = new Date()) {
  const day = 864e5, ms = now.getTime(), today0 = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const sum = (list, key) => {
    const t = x => Date.parse(x[key]) || 0;
    return { total: list.length, d7: list.filter(x => t(x) >= ms - 7 * day).length, today: list.filter(x => t(x) >= today0).length };
  };
  const agents = new Map(); for (const x of clicks) agents.set(x.agent, (agents.get(x.agent) || 0) + 1);
  const daily = [];
  for (let i = 13; i >= 0; i--) {
    const a = today0 - i * day, b = a + day, n = (list, key) => list.filter(x => { const t = Date.parse(x[key]) || 0; return t >= a && t < b; }).length;
    daily.push([new Date(a).toISOString().slice(0, 10), n(visits, "started_at"), n(clicks, "created_at"), n(signups, "referred_at")]);
  }
  return { ready: true, code, name: c.name, since: c.since, updated: now.toISOString(),
    visits: sum(visits, "started_at"), buyers: sum(visits.filter(v => (v.buys || 0) > 0), "started_at"),
    clicks: sum(clicks, "created_at"), signups: sum(signups, "referred_at"),
    agents: [...agents.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6), daily };
}

export async function onRequestGet({ request, env }) {
  const code = String(new URL(request.url).searchParams.get("c") || "").toLowerCase().replace(/[^a-z0-9_-]/g, "").slice(0, 24);
  const c = creatorOf(code);
  if (!c) return json(404, { error: "not found" });
  if (!env || !env.SUPABASE_SERVICE_KEY) return json(200, { ready: false });
  const cache = caches.default, key = new Request(`https://creator-stats.internal/v1/${code}`);
  try { const hit = await cache.match(key); if (hit) return json(200, await hit.json()); } catch (e) {}
  const since = encodeURIComponent(c.since + "T00:00:00Z");
  let body;
  try {
    const [visits, clicks, signups] = await Promise.all([
      rows(env, `site_visits?select=started_at,buys&or=(source.eq.${code},source.like.${code}.*)&started_at=gte.${since}&order=started_at.asc`),   // "code" or "code.<campaign>"
      rows(env, `buy_clicks?select=created_at,agent&ref=eq.${code}&created_at=gte.${since}&order=created_at.asc`),
      rows(env, `profiles?select=referred_at&referred_by=eq.${code}&order=referred_at.asc`),
    ]);
    body = numbers(c, code, visits, clicks, signups);
  } catch (e) { return json(200, { ready: false, why: String(e && e.message || e).slice(0, 60) }); }
  try { await cache.put(key, new Response(JSON.stringify(body), { headers: { "content-type": "application/json", "cache-control": `max-age=${TTL}` } })); } catch (e) {}
  return json(200, body);
}

export async function onRequest() { return json(405, { error: "GET only" }); }
