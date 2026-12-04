/**
 * Cloudflare Pages Function: which finds' cards one visit saw (the fair turns of the "Most popular" order, 4 Dec 2026).
 * Route: POST /api/seen  { i: [find ids] }  ->  204
 * Counted per find and day by seen_add() (scripts/find_seen.sql): no visitor id, address, cookie or user agent is stored.
 * Only from our pages and real browsers, ids only, 200 a call, 30 calls a minute per line (an IPv6 line by its /64) and a
 * ceiling per day. Without SUPABASE_SERVICE_KEY, or before the owner has run the SQL, it answers 204 and stores nothing.
 */
import { BOT } from "../_lib/views.js";
import { netKey, fromOurPages, budget } from "../_lib/guard.js";

const SUPA = "https://uptpghuduqjqmrxwatbm.supabase.co";
const MAX_BODY = 6144, MAX_IDS = 200, ID = /^[0-9A-Za-z_-]{1,24}$/;
const LIMIT = 30, WINDOW = 60000, lines = new Map();

function limited(ip) {
  const k = netKey(ip); if (!k) return false;
  const now = Date.now();
  if (lines.size > 5000) for (const [x, v] of lines) if (now - v.t > WINDOW) lines.delete(x);
  const v = lines.get(k);
  if (!v || now - v.t > WINDOW) { lines.set(k, { t: now, n: 1 }); return false; }
  return ++v.n > LIMIT;
}

// The beacon body -> the ids to count (unique, valid, at most MAX_IDS), or null.
export function seenIds(b) {
  if (!b || typeof b !== "object" || !Array.isArray(b.i)) return null;
  const out = [];
  for (const x of b.i) { const s = String(x); if (ID.test(s) && !out.includes(s)) out.push(s); if (out.length >= MAX_IDS) break; }
  return out.length ? out : null;
}

export async function onRequestPost(context) {
  const { request, env } = context;
  const done = new Response(null, { status: 204, headers: { "cache-control": "no-store" } });
  try {
    if (!env || !env.SUPABASE_SERVICE_KEY) return done;
    const ua = request.headers.get("user-agent") || "";
    if (ua.length < 20 || !/mozilla\/|opera\//i.test(ua) || BOT.test(ua)) return done;
    if (!fromOurPages(request)) return done;
    if (limited(request.headers.get("cf-connecting-ip") || "")) return done;
    const len = +request.headers.get("content-length") || 0;
    if (len > MAX_BODY) return done;
    const text = await request.text();
    if (text.length > MAX_BODY) return done;
    const ids = seenIds(JSON.parse(text || "{}"));
    if (!ids) return done;
    if (!(await budget("seen", 60000))) return done;
    context.waitUntil(fetch(`${SUPA}/rest/v1/rpc/seen_add`, {
      method: "POST",
      headers: { apikey: env.SUPABASE_SERVICE_KEY, Authorization: "Bearer " + env.SUPABASE_SERVICE_KEY, "Content-Type": "application/json", Prefer: "return=minimal" },
      body: JSON.stringify({ p_ids: ids }),
    }).then(() => {}, () => {}));
  } catch (e) {}
  return done;
}
