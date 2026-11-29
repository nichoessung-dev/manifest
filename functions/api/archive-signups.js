// Archive Finds sign-ups board (owner, 29 Nov 2026: "a statistic board for how many email signups and members the
// spreadsheet has"). GET /api/archive-signups on www.archive-finds.com, read by his /stats page (archive-stats.html).
// Counts only, from his own member table (archive_members, scripts/archive_accounts.sql): never an address or a name,
// so the page can stay open to anyone with the link. Read live with the service key and kept 60 seconds at the edge, so
// an open /stats page (it asks once a minute) costs Supabase about one read a minute.
// Answer: { ready, updated, members, list, google, today, d7, d7prev, d30, list7, sources: [[label, n]],
//           methods: [[label, n]], daily: [[YYYY-MM-DD, joined, joined with email], 30 days, UTC] }
//   members  every account on his site
//   list     on his email list: said yes to the weekly edit and not unsubscribed
// Env (Cloudflare Pages): SUPABASE_SERVICE_KEY. Without it, or before his tables exist: { ready: false }.
const SUPA = "https://uptpghuduqjqmrxwatbm.supabase.co";
const HOSTS = /^(www\.)?archive-finds\.com$|^archive\.manifest-bq9\.pages\.dev$/i;
const TTL = 60;
const PAGE = 1000, MAX_PAGES = 100;
const SOURCE = { gate: "Sign-up card", signin: "Sign in button" };
const METHOD = { email: "Email code", google: "Google" };
const json = (status, body) => new Response(JSON.stringify(body), { status, headers: {
  "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-robots-tag": "noindex" } });

async function members(env) {
  const h = { apikey: env.SUPABASE_SERVICE_KEY, Authorization: "Bearer " + env.SUPABASE_SERVICE_KEY };
  const out = [];
  for (let k = 0; k < MAX_PAGES; k++) {
    const r = await fetch(`${SUPA}/rest/v1/archive_members?select=created_at,marketing_opt_in,unsubscribed_at,source,auth_provider` +
      `&order=created_at.asc&limit=${PAGE}&offset=${k * PAGE}`, { headers: h });
    if (!r.ok) throw new Error("members " + r.status);
    const a = await r.json();
    out.push(...a);
    if (a.length < PAGE) break;
  }
  return out;
}

const top = (rows, key, names) => {
  const c = new Map();
  for (const x of rows) { const v = x[key] || "other"; const n = names[v] || v.charAt(0).toUpperCase() + v.slice(1); c.set(n, (c.get(n) || 0) + 1); }
  return [...c.entries()].sort((a, b) => b[1] - a[1]);
};

export function board(rows, now = new Date()) {
  const day = 864e5, t = x => Date.parse(x.created_at) || 0, onList = x => x.marketing_opt_in === true && !x.unsubscribed_at;
  const n = (from, to = Infinity) => rows.filter(x => t(x) >= from && t(x) < to).length;
  const ms = now.getTime(), today0 = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const daily = [];
  for (let i = 29; i >= 0; i--) {
    const a = today0 - i * day, b = a + day, js = rows.filter(x => t(x) >= a && t(x) < b);
    daily.push([new Date(a).toISOString().slice(0, 10), js.length, js.filter(onList).length]);
  }
  return {
    ready: true, updated: now.toISOString(),
    members: rows.length, list: rows.filter(onList).length,
    google: rows.filter(x => x.auth_provider === "google").length,
    today: n(today0), d7: n(ms - 7 * day), d7prev: n(ms - 14 * day, ms - 7 * day), d30: n(ms - 30 * day),
    list7: rows.filter(x => t(x) >= ms - 7 * day && onList(x)).length,
    sources: top(rows, "source", SOURCE), methods: top(rows, "auth_provider", METHOD), daily,
  };
}

export async function onRequestGet({ request, env }) {
  if (!HOSTS.test(new URL(request.url).hostname)) return json(404, { error: "not found" });
  if (!env || !env.SUPABASE_SERVICE_KEY) return json(200, { ready: false });
  const cache = caches.default, key = new Request("https://archive-signups.internal/v1");
  try { const hit = await cache.match(key); if (hit) return json(200, await hit.json()); } catch (e) {}
  let body;
  try { body = board(await members(env)); }
  catch (e) { return json(200, { ready: false, why: String(e && e.message || e).slice(0, 60) }); }
  try { await cache.put(key, new Response(JSON.stringify(body), { headers: { "content-type": "application/json", "cache-control": `max-age=${TTL}` } })); } catch (e) {}
  return json(200, body);
}

export async function onRequest() { return json(405, { error: "GET only" }); }
