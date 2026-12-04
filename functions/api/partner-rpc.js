/**
 * Cloudflare Pages Function: the /partner portal's database calls, on our own domain (4 Dec 2026, owner: "This page
 * always becomes stuck, fix the backend make sure it never breaks. The seller is in China").
 *   POST /api/partner-rpc[?offset=N&limit=N]  {"fn": "<partner function>", "args": {...}}  -> the function's own answer
 * Why: the portal called supabase.co straight from the browser, and from China that address is slow or blocked, so the
 * page stayed on its grey tiles. Now the browser only talks to www.puroclassico.com (Cloudflare), and Cloudflare talks
 * to Supabase. Only the five partner functions go through (the tables themselves stay closed, as before), with the
 * portal's own public key.
 * Never stuck: each try has a time limit, and a read is tried again only after a quick error. Every good read answer is
 * kept at the edge as the last good copy; when the database does not answer, that copy is sent (header x-pc-stale: 1).
 * Without a copy: approved_swaps comes from the Swaps workflow's own file (data/link_swaps.json, every swap in force) and
 * partner_list is an empty list, so the portal opens with every live swap; partner_whoami says "down" (the page then lets
 * in a code that worked on that device before). After a failure the database is skipped for 45 s (one slow try, not one
 * per page of rows). On 4 Dec 2026 the database itself stopped answering (PGRST002), from everywhere. Writes (partner_submit, partner_undo) are tried once and never cached: the portal
 * itself asks again and says when the database is down.
 */
const SUPA = "https://uptpghuduqjqmrxwatbm.supabase.co";
const ANON = "sb_publishable_qFcO570Cpl0_VWS6e_sAUg_noD-2XmY";   // the portal's own public key (also in partner.html)
const ORIGIN = /^https:\/\/([a-z0-9-]+\.)*(puroclassico\.com|manifest-bq9\.pages\.dev)$|^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;
const READ = new Set(["partner_whoami", "partner_list", "approved_swaps"]);
const WRITE = new Set(["partner_submit", "partner_undo"]);
const KEEP = 60 * 60 * 24 * 30;   // the last good copy of a read, 30 days
const json = (o, s = 200, h = {}) => new Response(typeof o === "string" ? o : JSON.stringify(o),
  { status: s, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-pc-proxy": "1", ...h } });   // x-pc-proxy: the page then knows this function answered

async function hash(s) {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(d)].map(b => b.toString(16).padStart(2, "0")).join("");
}

// one call to Supabase with a time limit; {status, body} or null when it did not answer in time / at all
async function call(fn, qs, body, ms) {
  const ac = new AbortController(), t = setTimeout(() => ac.abort(), ms);
  try {
    const r = await fetch(`${SUPA}/rest/v1/rpc/${fn}${qs}`, {
      method: "POST", signal: ac.signal,
      headers: { apikey: ANON, authorization: "Bearer " + ANON, "content-type": "application/json" }, body });
    return { status: r.status, body: await r.text() };
  } catch (e) {
    return null;
  } finally {
    clearTimeout(t);
  }
}

const DOWN_KEY = new Request("https://partner-rpc.internal/v1/down", { method: "GET" });
const isDown = async () => !!(await caches.default.match(DOWN_KEY).catch(() => null));
const markDown = () => caches.default.put(DOWN_KEY, new Response("1", { headers: { "cache-control": "public, max-age=45" } })).catch(() => {});

// approved_swaps without the database: the Swaps workflow's file (the same swaps, as rows)
async function bakedSwaps(env, origin, qs) {
  if (/offset=[1-9]/.test(qs)) return [];
  try {
    const r = await (env && env.ASSETS ? env.ASSETS.fetch(new Request(origin + "/data/link_swaps.json")) : fetch(origin + "/data/link_swaps.json"));
    if (!r.ok) return null;
    const d = await r.json(), sw = (d && d.swaps) || {};
    return Object.keys(sw).map(pid => ({ pid, platform: sw[pid][0], item_id: String(sw[pid][1]), status: "approved" }));
  } catch (e) { return null; }
}

export async function onRequestPost({ request, env, waitUntil }) {
  const origin = request.headers.get("origin") || "";
  if (origin && !ORIGIN.test(origin)) return json({ message: "origin" }, 403);
  let b = {};
  try { b = (await request.json()) || {}; } catch (e) { return json({ message: "bad request" }, 400); }
  const fn = String(b.fn || ""), args = b.args && typeof b.args === "object" ? b.args : {};
  if (!READ.has(fn) && !WRITE.has(fn)) return json({ message: "unknown function" }, 400);
  const u = new URL(request.url), off = u.searchParams.get("offset"), lim = u.searchParams.get("limit");
  const qs = (off && /^\d{1,7}$/.test(off)) || (lim && /^\d{1,5}$/.test(lim))
    ? "?" + [off && /^\d{1,7}$/.test(off) ? "offset=" + off : "", lim && /^\d{1,5}$/.test(lim) ? "limit=" + lim : ""].filter(Boolean).join("&") : "";
  const body = JSON.stringify(args);

  if (WRITE.has(fn)) {
    if (await isDown()) return json({ message: "down" }, 503);   // the portal keeps the swap on the device and sends it later
    const r = await call(fn, qs, body, 25000);
    if (!r || r.status >= 500) { const m = markDown(); if (waitUntil) waitUntil(m); else await m; return json({ message: "down" }, 503); }
    return json(r.body || "null", r.status);
  }

  // reads: two tries, then the last good copy
  const key = new Request(`https://partner-rpc.internal/v1/${fn}/${await hash(fn + "|" + qs + "|" + body)}`, { method: "GET" });
  const skip = await isDown(), later = p => (waitUntil ? waitUntil(p) : p);
  const oldP = caches.default.match(key).catch(() => null);
  const live = skip ? Promise.resolve(null) : (async () => {
    let r = await call(fn, qs, body, 8000);
    if (r && r.status >= 500) r = await call(fn, qs, body, 8000);   // a quick error: once more (a time-out is not tried again)
    if (r && r.status >= 200 && r.status < 300)
      await caches.default.put(key, new Response(r.body, { headers: { "content-type": "application/json; charset=utf-8", "cache-control": "public, max-age=" + KEEP } })).catch(() => {});
    if (!r || r.status >= 500) await markDown();
    return r;
  })();
  // the database gets 3.5 s with a saved copy (6 s without); after that the copy or the fallback is sent, and the answer
  // still refreshes the copy in the background
  const old = await oldP;
  let r = await Promise.race([live, new Promise(res => setTimeout(() => res("slow"), old ? 3500 : 6000))]);
  if (r === "slow") { later(live.catch(() => {})); r = null; }
  if (r && r.status < 500) return json(r.body || "null", r.status);
  if (old) return json(await old.text(), 200, { "x-pc-stale": "1" });
  if (fn === "approved_swaps") { const rows = await bakedSwaps(env, u.origin, qs); if (rows) return json(rows, 200, { "x-pc-stale": "1" }); }
  if (fn === "partner_list") return json([], 200, { "x-pc-stale": "1" });
  return json({ message: "down" }, 503);
}

export function onRequestGet() { return json({ message: "POST only" }, 405); }
