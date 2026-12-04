/**
 * Cloudflare Pages Function: the /partner portal's database calls, on our own domain (4 Dec 2026, owner: "This page
 * always becomes stuck, fix the backend make sure it never breaks. The seller is in China").
 *   POST /api/partner-rpc[?offset=N&limit=N]  {"fn": "<partner function>", "args": {...}}  -> the function's own answer
 * Why: the portal called supabase.co straight from the browser, and from China that address is slow or blocked, so the
 * page stayed on its grey tiles. Now the browser only talks to www.puroclassico.com (Cloudflare), and Cloudflare talks
 * to Supabase. Only the five partner functions go through (the tables themselves stay closed, as before), with the
 * portal's own public key.
 * Never stuck: each try has a time limit and reads are tried twice. Every good read answer is kept at the edge as the
 * last good copy; when the database does not answer, that copy is sent (header x-pc-stale: 1), so the portal still opens
 * with the finds and swaps it had. Writes (partner_submit, partner_undo) are tried once and never cached: the portal
 * itself asks again and says when the database is down.
 */
const SUPA = "https://uptpghuduqjqmrxwatbm.supabase.co";
const ANON = "sb_publishable_qFcO570Cpl0_VWS6e_sAUg_noD-2XmY";   // the portal's own public key (also in partner.html)
const ORIGIN = /^https:\/\/([a-z0-9-]+\.)*(puroclassico\.com|manifest-bq9\.pages\.dev)$|^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;
const READ = new Set(["partner_whoami", "partner_list", "approved_swaps"]);
const WRITE = new Set(["partner_submit", "partner_undo"]);
const KEEP = 60 * 60 * 24 * 30;   // the last good copy of a read, 30 days
const json = (o, s = 200, h = {}) => new Response(typeof o === "string" ? o : JSON.stringify(o),
  { status: s, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...h } });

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
    const r = await call(fn, qs, body, 25000);
    if (!r || r.status >= 500) return json({ message: "down" }, 503);
    return json(r.body || "null", r.status);
  }

  // reads: two tries, then the last good copy
  const key = new Request(`https://partner-rpc.internal/v1/${fn}/${await hash(fn + "|" + qs + "|" + body)}`, { method: "GET" });
  let r = await call(fn, qs, body, 9000);
  if (!r || r.status >= 500) r = await call(fn, qs, body, 12000);
  if (r && r.status < 500) {
    if (r.status >= 200 && r.status < 300) {
      const keep = new Response(r.body, { headers: { "content-type": "application/json; charset=utf-8", "cache-control": "public, max-age=" + KEEP } });
      const put = caches.default.put(key, keep).catch(() => {});
      if (waitUntil) waitUntil(put);
    }
    return json(r.body || "null", r.status);
  }
  const old = await caches.default.match(key).catch(() => null);
  if (old) return json(await old.text(), 200, { "x-pc-stale": "1" });
  return json({ message: "down" }, 503);
}

export function onRequestGet() { return json({ message: "POST only" }, 405); }
