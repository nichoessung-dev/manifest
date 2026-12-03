/**
 * Cloudflare Pages Function — QC photo proxy for qualit.ly
 * Route: GET /api/qc?storefront=<weidian|taobao|1688>&id=<listing_id>
 *        GET /api/qc?usage=1   -> qualit.ly quota usage (minute/month counters only, for the /admin dashboard;
 *                                 when ADMIN_TOKEN is set it needs a matching x-admin-token header)
 *
 * The qualit.ly API key lives ONLY here, in an environment variable, and is
 * never sent to the browser. Set it in the Cloudflare dashboard:
 *   Pages project → Settings → Environment variables → QUALITLY_KEY = qc_live_...
 *
 * Uses GET /products/{storefront}/{id}, which returns up to 5 qc_preview thumbnails
 * (the older /qc/{storefront}/{id} endpoint returns 3 and is kept as a fallback).
 * Dead thumbnails (qualit.ly CDN 404s) are dropped before caching.
 *
 * Returns: { qc_count, thumbnails: [url,...] }  (also passes through name/price/product_url when present)
 * Responses are edge-cached for 30 days (misses for 1 day) to protect the monthly API quota (1,000 lookups).
 * &cached=1 answers from the edge cache only and never calls qualit.ly (404 when nothing is cached): the server-rendered
 * product pages use it, so crawlers no longer spend the quota that people need.
 * &live=1 (Haul Helper only, with &cached=1): a capped lookup at repsapi.pl for an item nothing is stored for, saved for
 * good (see "Live lookups for Haul Helper" below).
 */

import { P } from "../_lib/site.js";
import { nicheKey, NICHE_HOSTS } from "../_lib/niche_hosts.js";   // a site with finds of its own has its own QC list (fromSiteBank)

const STOREFRONTS = new Set(["weidian", "taobao", "1688"]);
const UPSTREAM = "https://backend.qualit.ly/api/v1";
const CACHE_TTL = 60 * 60 * 24 * 30; // 30 days: QC photo sets rarely change, and every lookup counts against the quota
const MISS_TTL = 60 * 60 * 24;      // 1 day for "no QC" / upstream errors that aren't transient
const ERR_TTL = 120;                // transient upstream errors (429/5xx/timeouts): short negative cache
const USAGE_TTL = 300;
// Per-IP throttle (per isolate, best effort) for uncached lookups of IDs that aren't in the catalogue.
const RL_WINDOW = 10 * 60 * 1000, RL_MAX = 20;
const rl = new Map();
let catIds = null;
function inCatalog(storefront, id) {
  if (!catIds) catIds = new Set(P.map(p => p.platform + "/" + String(p.itemId || p.id).replace(/^0+/, "")));
  return catIds.has(storefront + "/" + id);
}
// The finds whose Buy link goes to a listing. After a partner swap that is the partner's item, while the find's QC photos
// are banked under the find's own listing (p.qcSrc, set in site.js): the same item, so the same photos. The site's own
// pages ask by the find's listing already; Haul Helper asks by the listing of the page it is on (owner, 1 Dec 2026:
// "use the sites old links for qc pictures ... its the same products").
let byListing = null;
function findsFor(storefront, id) {
  if (!byListing) {
    byListing = new Map();
    for (const p of P) { const k = p.platform + "/" + String(p.itemId || p.id).replace(/^0+/, ""); if (byListing.has(k)) byListing.get(k).push(p); else byListing.set(k, [p]); }
  }
  return byListing.get(storefront + "/" + id) || [];
}
function throttled(ip) {
  const now = Date.now(), e = rl.get(ip);
  if (!e || now - e.t > RL_WINDOW) { if (rl.size > 5000) rl.clear(); rl.set(ip, { t: now, n: 1 }); return false; }
  return ++e.n > RL_MAX;
}

function json(body, status, extraHeaders) {
  return new Response(JSON.stringify(body), {
    status: status || 200,
    headers: Object.assign({ "content-type": "application/json; charset=utf-8" }, extraHeaders || {}),
  });
}

function withTimeout(p, ms) {
  return Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error("timeout")), ms))]);
}

// qc_preview / thumbnails may be plain URL strings or objects with a url field.
function urlsFrom(list) {
  if (!Array.isArray(list)) return [];
  return list.map(x => typeof x === "string" ? x : (x && (x.url || x.src || x.image || x.thumbnail)) || "")
             .filter(u => /^https:\/\//.test(u));
}

async function upstreamJSON(path, env) {
  const r = await withTimeout(fetch(UPSTREAM + path, {
    headers: { Authorization: `Bearer ${env.QUALITLY_KEY}`, Accept: "application/json" },
  }), 8000);
  if (!r.ok) return { status: r.status, data: null };
  const payload = await r.json().catch(() => null);
  return { status: 200, data: payload && payload.data ? payload.data : payload };
}

// Keep only thumbnails that actually load (qualit.ly's CDN 404s some of them).
async function liveOnly(urls) {
  const checks = await Promise.all(urls.map(u =>
    withTimeout(fetch(u, { method: "HEAD" }), 2500).then(r => r.ok ? u : null).catch(() => u)   // on timeout keep it; the browser hides failures
  ));
  return checks.filter(Boolean);
}


// data/qc_bank.json, read once per isolate for 10 minutes: { items: { "weidian/123": [qc_count, stored_thumbs] },
// ver: { "weidian/123": 4 } }. ver (2 Dec 2026): a find whose stored photos were replaced in place (scripts/qc_bank.py)
// has a higher number, carried as ?b=, so a copy of an old photo kept by /api/img or a browser is not shown; 3 without one.
const BANK_PHOTO = "https://uptpghuduqjqmrxwatbm.supabase.co/storage/v1/object/public/products/qc/";
let bank = null, bankVer = {}, bankAt = 0;
// A site with finds of its own (functions/_lib/site_build.js; 3 Dec 2026) has a list of its own, data/sites/<key>_qc.json
// (scripts/site_qc.py, the same format and the same photo store): asked first on that site's host, never on another's.
const siteBank = {};
async function fromSiteBank(context, url, storefront, id) {
  const key = nicheKey(url.hostname), site = key && NICHE_HOSTS.find(x => x.key === key && x.build);
  if (!site) return null;
  try {
    let b = siteBank[key];
    if (!b || Date.now() - b.at > 600000) {
      const r = await context.env.ASSETS.fetch(new Request(url.origin + "/data/sites/" + key + "_qc.json"));
      b = siteBank[key] = { at: Date.now(), items: (r.ok ? await r.json() : {}).items || {} };
    }
    const e = b.items[storefront + "/" + id];
    if (!e) return null;
    if (!e[1]) return json({ error: "upstream error", status: 404 }, 404, { "cache-control": "public, max-age=3600" });
    const thumbs = [];
    for (let k = 0; k < e[1]; k++) thumbs.push(url.origin + "/api/img?u=" + encodeURIComponent(`${BANK_PHOTO}${storefront}-${id}-${k}.webp?b=3`));
    return json({ storefront, listing_id: id, qc_count: e[0] || e[1], thumbnails: thumbs, banked: true }, 200, { "cache-control": "public, max-age=3600" });
  } catch (err) { return null; }
}
// findId: the find this listing belongs to (find_id in the answer, so Haul Helper can link the find's page). Answers
// without photos carry it too: Haul Helper links a page only when the site has one for the item.
async function fromBank(context, url, storefront, id, findId) {
  try {
    if (!bank || Date.now() - bankAt > 600000) {
      const r = await context.env.ASSETS.fetch(new Request(url.origin + "/data/qc_bank.json"));
      const j = r.ok ? await r.json() : {};
      bank = j.items || {}; bankVer = j.ver || {}; bankAt = Date.now();
    }
    const e = bank[storefront + "/" + id], b = bankVer[storefront + "/" + id] || 3;
    if (!e) return null;
    if (!e[1]) return json(Object.assign({ error: "upstream error", status: 404 }, findId ? { find_id: String(findId) } : {}), 404, { "cache-control": "public, max-age=86400" });   // looked up: no photos
    const thumbs = [];
    for (let k = 0; k < e[1]; k++) thumbs.push(url.origin + "/api/img?u=" + encodeURIComponent(`${BANK_PHOTO}${storefront}-${id}-${k}.webp?b=${b}`));
    const out = { storefront, listing_id: id, qc_count: e[0] || e[1], thumbnails: thumbs, banked: true };
    if (findId) out.find_id = String(findId);
    return json(out, 200, { "cache-control": "public, max-age=86400" });
  } catch (err) { return null; }
}

// ---------------------------------------------------------------------------------------------------------------------
// Live lookups for Haul Helper, the browser extension (&live=1; owner, 1 Dec 2026: QC photos for items the site has none
// of, every result saved, "3k cap and measures for it not to be abused").
// An item nothing is stored for is looked up once at repsapi.pl (REPSAPI_KEY, the Pro plan's clean photos). Its photos go
// to our storage (products/qc-x/<storefront>-<id>-<k>.webp) with a small record (<storefront>-<id>.json: how many QC
// photos are on record, the files, when), and every later request is answered from there: no second lookup, and the
// photos stay ours. An item without QC photos gets a record too, and is asked again after MISS_DAYS at the earliest.
// The site's own pages never send live=1 and never read qc-x; the nightly QC bank (scripts/qc_bank.py) is untouched.
// Against abuse:
//   1. LIVE_CAP lookups a day for everyone together, counted in one place (Supabase qc_lookup_take, scripts/qc_live.sql).
//      QC_LIVE_CAP (Cloudflare Pages variable) overrides it; 0 switches live lookups off.
//   2. LIVE_WHO_CAP a day for one network address (kept only as a scrambled value that changes every day), and
//      LIVE_BURST a minute; an IPv6 address counts by its /64, so one line cannot rotate through its addresses.
//   3. Only the extension: its own header, which a web page cannot send here (it would need a CORS preflight this API
//      does not answer), no web page origin, no bots.
//   4. One lookup per item, ever (hits) or per MISS_DAYS (items without photos). Only real item ids of three marketplaces.
//   5. Small photos (under MIN_SIDE, as in the QC bank) are left out; at most LIVE_PHOTOS photos an item.
// The photos get our "puroclassico.com" pill in the corner a few minutes later (scripts/qc_x_badge.py, the "QC photo
// mark" workflow).
// Without REPSAPI_KEY, SUPABASE_SERVICE_KEY or the SQL it answers as before (stored photos only).
const REPSAPI = "https://repsapi.pl/v1/qc";
const SUPA = "https://uptpghuduqjqmrxwatbm.supabase.co";
const QCX = SUPA + "/storage/v1/object/products/qc-x/", QCX_PUBLIC = SUPA + "/storage/v1/object/public/products/qc-x/";
const LIVE_CAP = 3000, LIVE_WHO_CAP = 50, LIVE_BURST = 8, LIVE_PHOTOS = 5, MISS_DAYS = 14, MIN_SIDE = 480;
const BOT_UA = /bot|crawl|spider|slurp|curl|wget|python|httpclient|okhttp|axios|node-fetch|go-http|headless|phantom|scrapy|java\//i;
const burst = new Map();   // per isolate: address -> [minute, lookups]

function fromHelper(request) {
  const h = request.headers;
  if (!/^\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(h.get("x-haul-helper") || "")) return false;
  const o = h.get("origin") || "";
  if (o && !/^(?:chrome|moz|safari-web)-extension:\/\/[A-Za-z0-9-]{8,64}$/.test(o)) return false;
  const site = h.get("sec-fetch-site");            // the extension's own requests say "none"; a web page's say "cross-site"
  if (site && site !== "none") return false;
  const ua = h.get("user-agent") || "";
  return ua.length >= 20 && !BOT_UA.test(ua);
}
// The address a lookup counts for: an IPv4 address, or the /64 of an IPv6 one.
function lineOf(ip) {
  if (!ip.includes(":")) return ip;
  const parts = ip.split("::"), head = parts[0] ? parts[0].split(":") : [], tail = parts.length > 1 && parts[1] ? parts[1].split(":") : [];
  const full = parts.length > 1 ? head.concat(Array(Math.max(0, 8 - head.length - tail.length)).fill("0"), tail) : head;
  return full.slice(0, 4).join(":") + "::/64";
}
function tooFast(line) {
  const m = Math.floor(Date.now() / 60000), e = burst.get(line);
  if (!e || e[0] !== m) { if (burst.size > 5000) burst.clear(); burst.set(line, [m, 1]); return false; }
  return ++e[1] > LIVE_BURST;
}
async function whoKey(line, env) {
  const day = new Date().toISOString().slice(0, 10);
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${line}|${day}|${env.UNSUB_SECRET || env.SUPABASE_SERVICE_KEY}`));
  return [...new Uint8Array(buf)].slice(0, 12).map(b => b.toString(16).padStart(2, "0")).join("");
}
// 'ok' | 'cap' | 'who' | 'off' (the SQL is not there, or Supabase did not answer: no lookup)
async function take(env, who, cap) {
  try {
    const r = await withTimeout(fetch(SUPA + "/rest/v1/rpc/qc_lookup_take", { method: "POST",
      headers: { apikey: env.SUPABASE_SERVICE_KEY, authorization: "Bearer " + env.SUPABASE_SERVICE_KEY, "content-type": "application/json" },
      body: JSON.stringify({ p_who: who, p_cap: cap, p_who_cap: LIVE_WHO_CAP }) }), 4000);
    if (!r.ok) return "off";
    const v = await r.json();
    return v === "ok" || v === "cap" || v === "who" ? v : "off";
  } catch (e) { return "off"; }
}
// The longer side of a WebP photo, from its header (VP8, VP8L or VP8X); 0 when it cannot be read.
export function webpSide(buf) {
  const b = new Uint8Array(buf);
  if (b.length < 30 || String.fromCharCode(b[0], b[1], b[2], b[3]) !== "RIFF" || String.fromCharCode(b[8], b[9], b[10], b[11]) !== "WEBP") return 0;
  const kind = String.fromCharCode(b[12], b[13], b[14], b[15]);
  let w = 0, h = 0;
  if (kind === "VP8 ") { w = (b[26] | (b[27] << 8)) & 0x3fff; h = (b[28] | (b[29] << 8)) & 0x3fff; }
  else if (kind === "VP8L") { const n = b[21] | (b[22] << 8) | (b[23] << 16) | (b[24] << 24); w = (n & 0x3fff) + 1; h = ((n >>> 14) & 0x3fff) + 1; }
  else if (kind === "VP8X") { w = 1 + (b[24] | (b[25] << 8) | (b[26] << 16)); h = 1 + (b[27] | (b[28] << 8) | (b[29] << 16)); }
  return Math.max(w, h);
}
// { status, total, photos }: the newest QC run first, repsapi.pl photo links only, at 1080 px (the clean ?c=... link kept).
async function repsapi(env, storefront, id) {
  try {
    const r = await withTimeout(fetch(`${REPSAPI}?platform=${storefront}&id=${id}`, {
      headers: { authorization: "Bearer " + env.REPSAPI_KEY, accept: "application/json", "user-agent": "Mozilla/5.0 PuroClassicoQC/1.0" } }), 8000);
    if (!r.ok) return { status: r.status, total: 0, photos: [] };
    const d = await r.json();
    const runs = (Array.isArray(d && d.batches) ? d.batches : []).filter(x => x && Array.isArray(x.photos))
      .sort((x, y) => String(y.date || "").localeCompare(String(x.date || "")));
    const photos = [];
    for (const run of runs) for (const u of run.photos) {
      if (typeof u !== "string" || !u.startsWith("https://repsapi.pl/v1/photos/") || photos.length >= LIVE_PHOTOS + 3) continue;   // a few spare, for small ones
      try { const t = new URL(u); t.searchParams.set("w", "1080"); photos.push(t.toString()); } catch (e) {}
    }
    return { status: 200, total: Math.max(Math.round(+d.total_photos) || 0, photos.length), photos };
  } catch (e) { return { status: 0, total: 0, photos: [] }; }
}
// Copies the photos into our storage. files: the names that were stored, in order. failed: photos that did not arrive or
// could not be stored (a small photo is not a failure: it is left out for good).
async function keepPhotos(env, storefront, id, photos) {
  const H = { authorization: "Bearer " + env.SUPABASE_SERVICE_KEY, apikey: env.SUPABASE_SERVICE_KEY, "x-upsert": "true", "content-type": "image/webp", "cache-control": "max-age=31536000" };
  let failed = 0;
  const got = await Promise.all(photos.map(u => withTimeout((async () => {
    const r = await fetch(u, { cf: { cacheTtl: 0 } });
    if (!r.ok || !/^image\/webp/.test(r.headers.get("content-type") || "")) { failed++; return null; }
    const body = await r.arrayBuffer();
    return body.byteLength > 2000 && body.byteLength < 900000 && webpSide(body) >= MIN_SIDE ? body : null;
  })(), 6000).catch(() => { failed++; return null; })));
  const bodies = got.filter(Boolean).slice(0, LIVE_PHOTOS), files = [];
  const up = await Promise.all(bodies.map((body, k) => withTimeout(fetch(`${QCX}${storefront}-${id}-${k}.webp`, { method: "POST", headers: H, body }), 6000).then(r => r.ok).catch(() => false)));
  for (let k = 0; k < bodies.length; k++) { if (!up[k]) { failed++; break; } files.push(`${storefront}-${id}-${k}.webp`); }   // a gap ends the list: the names are counted from 0
  return { files, failed };
}
async function savedLookup(storefront, id) {
  try {
    const r = await withTimeout(fetch(`${QCX_PUBLIC}${storefront}-${id}.json`, { cf: { cacheTtl: 0 } }), 4000);
    if (!r.ok) return null;
    const m = await r.json();
    if (!m || m.storefront !== storefront || String(m.id) !== id || !Array.isArray(m.files)) return null;
    const name = new RegExp(`^${storefront}-${id}-\\d\\.webp$`);
    return { qc_count: Math.max(Math.round(+m.qc_count) || 0, 0), files: m.files.filter(f => typeof f === "string" && name.test(f)).slice(0, LIVE_PHOTOS), at: Date.parse(m.at) || 0, b: Number.isInteger(m.b) && m.b > 0 && m.b < 100 ? m.b : m.badged === true ? 1 : 0 };
  } catch (e) { return null; }
}
function savedAnswer(url, storefront, id, m, findId) {
  if (!m.files.length) return json(Object.assign({ error: "no photos", status: 404, saved: true }, findId ? { find_id: String(findId) } : {}), 404, { "cache-control": "public, max-age=86400" });
  // b: scripts/qc_x_badge.py has put our "puroclassico.com" pill on the photos (same file names, so the links carry ?b=<b>
  // and nobody keeps seeing an older copy). Until then the answer is kept 10 minutes only, so the marked photos take over
  // soon after the job ran.
  const out = { storefront, listing_id: id, qc_count: Math.max(m.qc_count, m.files.length), saved: true,
    thumbnails: m.files.map(f => url.origin + "/api/img?u=" + encodeURIComponent(QCX_PUBLIC + f + (m.b ? "?b=" + m.b : ""))) };
  if (findId) out.find_id = String(findId);
  return json(out, 200, { "cache-control": `public, max-age=${m.b ? 86400 : 600}` });
}
const noLookup = (why, findId) => json(Object.assign({ cached: false, limit: why }, findId ? { find_id: String(findId) } : {}), 404, { "cache-control": "no-store" });

// A Response, or null when live lookups are off for this request (the caller then answers "nothing stored").
async function live(context, url, storefront, id, findId) {
  const { request, env } = context;
  if (!env.REPSAPI_KEY || !env.SUPABASE_SERVICE_KEY) return null;
  const cap = env.QC_LIVE_CAP == null || env.QC_LIVE_CAP === "" ? LIVE_CAP : Math.max(0, parseInt(env.QC_LIVE_CAP, 10) || 0);
  const cache = caches.default, key = new Request(`https://qc-cache.internal/x4/${storefront}/${id}`, { method: "GET" });   // the number goes up when kept answers must be left behind (x4, 3 Dec 2026: the photos' mark changed)
  const hit = await cache.match(key);
  if (hit) return hit;
  const keep = res => { context.waitUntil(cache.put(key, res.clone())); return res; };
  // looked up before (by anyone): the stored photos, or "none" while that answer is fresh
  const old = await savedLookup(storefront, id);
  if (old && (old.files.length || Date.now() - old.at < MISS_DAYS * 86400000)) return keep(savedAnswer(url, storefront, id, old, findId));
  // a new lookup: only for the extension, and only while the day and this address have room
  if (!cap || !fromHelper(request)) return null;
  const line = lineOf(request.headers.get("cf-connecting-ip") || "");
  if (!line) return null;
  if (tooFast(line)) return noLookup("minute", findId);
  const t = await take(env, await whoKey(line, env), cap);
  if (t === "off") return null;
  if (t !== "ok") return noLookup(t === "cap" ? "day" : "you", findId);
  const q = await repsapi(env, storefront, id);
  if (q.status !== 200) return noLookup("busy", findId);                        // not remembered: asked again another time
  const kept = q.photos.length ? await keepPhotos(env, storefront, id, q.photos) : { files: [], failed: 0 }, files = kept.files;
  if (!files.length && kept.failed) return noLookup("busy", findId);            // photos exist but could not be stored now: not remembered
  const meta = { storefront, id, qc_count: q.total, files, at: new Date().toISOString(), src: "repsapi" };
  const put = await withTimeout(fetch(`${QCX}${storefront}-${id}.json`, { method: "POST",
    headers: { authorization: "Bearer " + env.SUPABASE_SERVICE_KEY, apikey: env.SUPABASE_SERVICE_KEY, "x-upsert": "true", "content-type": "application/json", "cache-control": "max-age=60" },
    body: JSON.stringify(meta) }), 5000).then(r => r.ok).catch(() => false);
  // a note for the mark job (scripts/qc_x_badge.py): this item's photos are new and clean
  if (put && files.length) context.waitUntil(fetch(`${QCX}todo/${storefront}-${id}`, { method: "POST",
    headers: { authorization: "Bearer " + env.SUPABASE_SERVICE_KEY, apikey: env.SUPABASE_SERVICE_KEY, "x-upsert": "true", "content-type": "text/plain" }, body: "1" }).catch(() => {}));
  const res = savedAnswer(url, storefront, id, { qc_count: q.total, files, at: Date.now() }, findId);
  return put ? keep(res) : res;
}

export async function onRequestGet(context) {
  const { request, env } = context;
  const url = new URL(request.url);
  // Stored photos need no key: a preview deployment (a niche site before its domain, Cloudflare gives previews no
  // secrets) answers them too. Only the usage numbers and a lookup at the source need the key (3 Dec 2026: Haul Helper
  // showed no QC photos, every answer on its preview was this 500).
  if (!env.QUALITLY_KEY && url.searchParams.get("usage")) return json({ error: "server not configured" }, 500);

  const cache = caches.default;
  if (url.searchParams.get("usage")) {
    if (env.ADMIN_TOKEN && request.headers.get("x-admin-token") !== env.ADMIN_TOKEN) return json({ error: "unauthorized" }, 401, { "cache-control": "no-store" });
    const usageKey = new Request("https://qc-cache.internal/usage", { method: "GET" });
    const hit = await cache.match(usageKey);
    if (hit) return new Response(hit.body, { status: 200, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "private, no-store" } });
    try {
      const u = await upstreamJSON("/usage", env);
      if (!u.data) return json({ error: "unavailable", status: u.status }, 502, { "cache-control": "no-store" });
      const pick = o => o && typeof o === "object" ? { limit: o.limit, used: o.used, remaining: o.remaining, reset_at: o.reset_at } : undefined;
      const out = { minute: pick(u.data.minute), month: pick(u.data.month) };
      context.waitUntil(cache.put(usageKey, json(out, 200, { "cache-control": `public, max-age=${USAGE_TTL}` })));
      return json(out, 200, { "cache-control": "private, no-store" });
    } catch (e) { return json({ error: "unavailable" }, 502, { "cache-control": "no-store" }); }
  }

  const storefront = (url.searchParams.get("storefront") || "").toLowerCase().trim();
  const id = (url.searchParams.get("id") || "").trim().replace(/^0+/, "");   // 00123456 and 123456 share one cache entry
  // --- validate input (defend against the proxy being used as an open relay) ---
  if (!STOREFRONTS.has(storefront)) return json({ error: "invalid storefront" }, 400);
  if (!/^[1-9][0-9]{5,19}$/.test(id)) return json({ error: "invalid id" }, 400);

  // --- QC photo bank (25 Oct 2026): finds looked up once by scripts/qc_bank.py, photos stored in our Supabase storage.
  // Answered for every visitor (and for &cached=1) without spending the qualit.ly quota. ---
  // A listing a swapped find sells on now: the photos banked for that find's own listing (what the find's page shows).
  const own = await fromSiteBank(context, url, storefront, id);
  if (own) return own;
  const finds = findsFor(storefront, id);
  for (const p of finds) {
    if (!p.qcSrc) continue;
    const own = await fromBank(context, url, p.qcSrc[0], String(p.qcSrc[1]).replace(/^0+/, ""), p.id);
    if (own && own.status === 200) { own.headers.set("cache-control", "public, max-age=3600"); return own; }   // swaps change: an hour, not a day
  }
  const banked = await fromBank(context, url, storefront, id, finds.length ? finds[0].id : null);
  if (banked) return banked;
  if (!env.QUALITLY_KEY) return json({ cached: false }, 404, { "cache-control": "public, max-age=300" });

  // --- edge cache: one qualit.ly call per (storefront,id) per week across all visitors ---
  const cacheKey = new Request(`https://qc-cache.internal/v2/${storefront}/${id}`, { method: "GET" });
  const cached = await cache.match(cacheKey);
  const wantLive = !!url.searchParams.get("live");
  // a live request takes a cached qualit.ly answer only when it has photos: "nothing there" is no reason to skip repsapi.pl
  const usable = !cached ? false : !wantLive ? true : cached.status === 200 && await cached.clone().json().then(j => Array.isArray(j.thumbnails) && j.thumbnails.length > 0).catch(() => false);
  if (usable) return cached;
  if (wantLive) {   // Haul Helper: a capped lookup at repsapi.pl for an item nothing is stored for
    const lv = await live(context, url, storefront, id, finds.length ? finds[0].id : null).catch(() => null);
    if (lv) return lv;
    if (cached) return cached;
  }
  if (url.searchParams.get("cached")) return json(Object.assign({ cached: false }, finds.length ? { find_id: String(finds[0].id) } : {}), 404, { "cache-control": "no-store" });
  if (!inCatalog(storefront, id) && throttled(request.headers.get("cf-connecting-ip") || "?"))
    return json({ error: "rate limited" }, 429, { "cache-control": "no-store", "retry-after": "600" });

  const fail = (st) => {   // negative cache: "not found" for a day, transient errors for 2 minutes
    const res = json({ error: st === 404 ? "upstream error" : "upstream unavailable", status: st }, st, { "cache-control": `public, max-age=${st === 404 ? MISS_TTL : ERR_TTL}` });
    context.waitUntil(cache.put(cacheKey, res.clone()));
    return res;
  };
  let d = null, thumbs = [];
  try {
    const p = await upstreamJSON(`/products/${storefront}/${id}`, env);   // up to 5 qc_preview thumbs
    let q = null;
    if (p.data) { d = p.data; thumbs = urlsFrom(d.qc_preview).concat(urlsFrom(d.thumbnails)); }
    if (!thumbs.length && p.status !== 429 && (!p.data || (d && d.qc_count > 0))) {   // fallback: older endpoint (3 thumbs), only when there is QC to find (never while rate-limited)
      q = await upstreamJSON(`/qc/${storefront}/${id}`, env);
      if (q.data) { d = Object.assign({}, q.data, d || {}); thumbs = urlsFrom(q.data.thumbnails).concat(urlsFrom(q.data.qc_preview)); }
    }
    if (!d) {
      const sts = [p.status, q ? q.status : 0];
      const transient = sts.some(s => s === 429 || s >= 500);              // a 429/5xx must never be cached as "not found"
      return fail(!transient && sts.includes(404) ? 404 : 502);
    }
  } catch (e) {
    return fail(502);
  }

  thumbs = await liveOnly([...new Set(thumbs)].slice(0, 8));
  const out = {
    storefront,
    listing_id: id,
    qc_count: (d && d.qc_count) || 0,
    thumbnails: thumbs,
  };
  if (d && d.name) out.name = d.name;
  if (d && d.price) out.price = d.price;
  if (d && d.product_url) out.product_url = d.product_url;

  const res = json(out, 200, { "cache-control": `public, max-age=${thumbs.length ? CACHE_TTL : MISS_TTL}` });
  context.waitUntil(cache.put(cacheKey, res.clone()));
  if (thumbs.length && env.SUPABASE_SERVICE_KEY) context.waitUntil(saveLive(env, storefront, id, out, thumbs).catch(() => {}));
  return res;
}

// Every live lookup is kept (owner, 19 Nov 2026: "make sure we save qc photos from now on"): the photos a visitor's lookup
// returned go to our Supabase storage (products/qc-live/<storefront>-<id>-<k>.<ext> and <storefront>-<id>.json) right
// away, and scripts/qc_bank.py moves them into the QC bank on its next run, without spending another qualit.ly lookup.
// The thumbnail links from qualit.ly expire, so they are copied now, not later.
const QC_LIVE = "https://uptpghuduqjqmrxwatbm.supabase.co/storage/v1/object/products/qc-live/";
async function saveLive(env, storefront, id, out, thumbs) {
  const H = { authorization: "Bearer " + env.SUPABASE_SERVICE_KEY, apikey: env.SUPABASE_SERVICE_KEY, "x-upsert": "true" };
  const files = [];
  for (let k = 0; k < Math.min(thumbs.length, 8); k++) {
    try {
      const r = await fetch(thumbs[k], { cf: { cacheTtl: 0 } });
      if (!r.ok) continue;
      const type = r.headers.get("content-type") || "image/jpeg";
      if (!/^image\//.test(type)) continue;
      const ext = type.includes("png") ? "png" : type.includes("webp") ? "webp" : "jpg", name = `${storefront}-${id}-${k}.${ext}`;
      const up = await fetch(QC_LIVE + name, { method: "POST", headers: { ...H, "content-type": type, "cache-control": "max-age=31536000" }, body: await r.arrayBuffer() });
      if (up.ok) files.push(name);
    } catch (e) {}
  }
  if (!files.length) return;
  const meta = { storefront, id, qc_count: out.qc_count || 0, files, at: new Date().toISOString() };
  await fetch(QC_LIVE + `${storefront}-${id}.json`, { method: "POST", headers: { ...H, "content-type": "application/json" }, body: JSON.stringify(meta) });
}
