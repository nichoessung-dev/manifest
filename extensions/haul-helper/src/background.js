/* Haul Helper service worker. It makes the extension's only two kinds of network calls:
   1. QC lookups: the marketplace name and item id, sent to the connected sites (config/sites.js). The site answers from
      what it has stored; for an item it has never seen it may ask its QC photo service once (item only) and keep the photos.
   2. The exchange-rates file, fetched at most once a day.
   No cookies are sent, and nothing about the person or their browsing is stored or sent anywhere. */
importScripts("config/sites.js", "config/agents.js", "config/rates.js", "lib/core.js");

const DAY = 24 * 60 * 60 * 1000;
const RATES_URL = "https://open.er-api.com/v6/latest/CNY";
const QC_TTL = 6 * 60 * 60 * 1000, QC_ERR_TTL = 2 * 60 * 1000;
const qcCache = new Map();   // "weidian/123" -> { at, ttl, data }, kept while the worker is awake

// A new install opens the settings page as a welcome page: how it works, the agent and currency. Updates open nothing.
chrome.runtime.onInstalled.addListener(d => {
  if (d.reason !== "install") return;
  chrome.tabs.create({ url: chrome.runtime.getURL("options/options.html#welcome") }).catch(() => chrome.runtime.openOptionsPage().catch(() => {}));
});

chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (!msg || sender.id !== chrome.runtime.id) return;
  if (msg.type === "hh:qc") { qcLookup(msg.storefront, msg.id, !!msg.fresh).then(reply, () => reply({ ok: false, error: "failed" })); return true; }
  if (msg.type === "hh:rates") { getRates().then(reply, () => reply(builtIn())); return true; }
  if (msg.type === "hh:options") { chrome.runtime.openOptionsPage().catch(() => {}); reply(true); }
});

function fetchTimeout(url, ms, headers) {
  const ac = new AbortController(), t = setTimeout(() => ac.abort(), ms);
  return fetch(url, { credentials: "omit", referrerPolicy: "no-referrer", headers: Object.assign({ accept: "application/json" }, headers), signal: ac.signal })
    .finally(() => clearTimeout(t));
}
// QC lookups say they come from Haul Helper (its version, nothing about the person): the site only starts a new lookup
// at its photo service for the extension, never for a web page or a script.
const QC_HEADERS = { "x-haul-helper": chrome.runtime.getManifest().version };
const QC_WAIT = 25000;   // an item the site has never seen is looked up and its photos stored before it answers

// ------------------------------------------------------------------ QC photos
// fresh: a "Try again" click, which never gets a remembered failure back.
async function qcLookup(storefront, rawId, fresh) {
  const sf = String(storefront || "").toLowerCase(), id = HH.cleanId(rawId);
  if (!HH.STOREFRONTS.includes(sf) || !id) return { ok: false, error: "bad item" };
  const key = sf + "/" + id, hit = qcCache.get(key);
  if (hit && Date.now() - hit.at < hit.ttl && !(fresh && hit.data.error)) return hit.data;

  const sites = HH.sitesOn(await HH.getSettings());
  if (!sites.length) return { ok: true, off: true, count: 0, thumbs: [] };
  // The link to the item's page on the site: only when the site has one. find_id names the find (it differs from the item
  // id when the find sells on another listing than the one it was added with); photos from the site's own bank belong to
  // a find by the item id; photos the site looked up for an item it does not list have no page.
  const fidOf = j => j && typeof j.find_id === "string" && /^[A-Za-z0-9_-]{1,40}$/.test(j.find_id) ? j.find_id : "";
  let failed = 0, answered = 0, page = null;
  for (const site of sites) {
    try {
      const r = await fetchTimeout(site.origin + site.qc.replace("{storefront}", sf).replace("{id}", id), QC_WAIT, QC_HEADERS);
      if (r.status === 404) {                             // nothing on record at this site
        answered++;
        const f = fidOf(await r.json().catch(() => null));
        if (f && !page) page = { site, url: HH.findUrl(site, f) };
        continue;
      }
      if (!r.ok) { failed++; continue; }
      const j = await r.json();
      answered++;
      const thumbs = (Array.isArray(j && j.thumbnails) ? j.thumbnails : [])
        .filter(t => typeof t === "string" && /^https:\/\/[^\s"'<>\\]+$/.test(t)).slice(0, 8);
      const f = fidOf(j) || (j && j.banked === true ? id : "");
      if (!thumbs.length) { if (f && !page) page = { site, url: HH.findUrl(site, f) }; continue; }
      const data = { ok: true, site: { id: site.id, name: site.name }, count: Math.max(Math.round(+j.qc_count) || 0, thumbs.length), thumbs, find: f ? HH.findUrl(site, f) : null };
      qcCache.set(key, { at: Date.now(), ttl: QC_TTL, data });
      return data;
    } catch (e) { failed++; }
  }
  const first = page ? page.site : sites[0];
  const data = { ok: true, site: { id: first.id, name: first.name }, count: 0, thumbs: [], find: page ? page.url : null, error: failed && !answered ? "offline" : null };
  qcCache.set(key, { at: Date.now(), ttl: data.error ? QC_ERR_TTL : QC_TTL, data });
  if (qcCache.size > 300) qcCache.delete(qcCache.keys().next().value);
  return data;
}

// ------------------------------------------------------------------ exchange rates
// Stored as { tried: <time of the last fetch attempt>, live: { rates, updated } }. One attempt per day at most,
// whether it worked or not; until then the last good file or the built-in table answers.
let inflight = null;
function builtIn() {
  const fb = self.HH_RATES_FALLBACK;
  return { source: "built-in", rates: Object.assign({}, fb.rates), updated: Date.parse(fb.date + "T00:00:00Z") };
}
function answer(st) {
  const fb = builtIn();
  if (st && st.live && st.live.rates && st.live.updated >= fb.updated) return { source: "live", rates: Object.assign({}, fb.rates, st.live.rates), updated: st.live.updated };
  return fb;
}
function cleanRates(j) {
  if (!j || j.result !== "success" || j.base_code !== "CNY" || !j.rates || typeof j.rates !== "object") return null;
  const o = {};
  for (const c of HH.CURRENCIES) { const v = j.rates[c]; if (typeof v === "number" && isFinite(v) && v > 0 && v < 1000) o[c] = v; }
  return Object.keys(o).length === HH.CURRENCIES.length ? o : null;
}
async function getRates() {
  if (inflight) return inflight;   // a fetch is under way: wait for it rather than answer with the older table
  const st = (await chrome.storage.local.get("hhRates")).hhRates;
  if (st && st.tried && Date.now() - st.tried < DAY && st.tried <= Date.now()) return answer(st);
  if (!inflight) inflight = refresh(st).finally(() => { inflight = null; });
  return inflight;
}
async function refresh(st) {
  const next = { tried: Date.now(), live: (st && st.live) || null };
  await chrome.storage.local.set({ hhRates: next });   // counts as today's attempt even if the worker stops mid-fetch
  try {
    const r = await fetchTimeout(RATES_URL, 10000);
    if (r.ok) {
      const j = await r.json(), rates = cleanRates(j);
      if (rates) next.live = { rates, updated: (+j.time_last_update_unix > 0 ? +j.time_last_update_unix * 1000 : Date.now()) };
    }
  } catch (e) {}
  await chrome.storage.local.set({ hhRates: next });
  return answer(next);
}
