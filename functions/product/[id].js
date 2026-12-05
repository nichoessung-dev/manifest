// /product/<id> — a fully server-rendered product page (H1, price, QC photos, agent links, related finds),
// so every find is a real, fast, indexable page. Finds without QC photos are noindex,follow.
// Unknown/removed ids get a real 404.
import { renderProduct, PRODUCT_TPL } from "../_lib/pages.js";
import { notFound, ensureStats, statsLoaded, BUILT, SWAP_KEY, SWAP_HIDE, CNY_KEY, setHidden } from "../_lib/site.js";
import { countView } from "../_lib/views.js";
import { removedIds, reportedIds } from "../_lib/reported.js";

const PAGE_TTL = 60 * 60 * 24;     // 1 day
const QC_MISS_TTL = 60 * 15;       // 15 min when the QC lookup failed
const BROWSER_CC = "public, max-age=300, s-maxage=3600";

export async function onRequestGet(context) {
  const { request, params } = context;
  const url = new URL(request.url);
  let id;
  try { id = decodeURIComponent(params.id || ""); } catch (e) { return notFound(url.pathname); }  // malformed %-escape
  if (!/^[0-9A-Za-z_-]{1,40}$/.test(id)) return notFound(url.pathname);
  // Edge-cache the rendered page (per catalogue build and per page-template version) so crawls don't trigger a live
  // /api/qc lookup on every render. BUILT stays the same until the catalogue data changes; PRODUCT_TPL covers the rest.
  // Removed after member reports (data/reported.json): its own cached copy ("-r"), with the notice instead of the buy box.
  // A partner-swapped find: its own copy per partner item and price ("-s"); a look-alike of one (site.js SWAP_HIDE): its own
  // copy ("-h"), with a link to the swapped find instead of the buy box, noindex like a reported find (pages.js renderProduct).
  const rep = (await removedIds(context.env, url.origin)).has(id);   // member reports only (19 Nov 2026)
  const swapKey = SWAP_KEY[id] ? "-s" + SWAP_KEY[id] : "";
  const hideKey = SWAP_HIDE[id] ? "-h" + SWAP_HIDE[id] : "";
  // and its price (site.js CNY_KEY): a price the Prices workflow changed makes a new page at once, not the next day
  const priceKey = CNY_KEY.has(id) ? "-c" + CNY_KEY.get(id) : "";
  const cache = caches.default;
  const key = new Request(`https://ssr-cache.internal/product/${BUILT}-${PRODUCT_TPL}${rep ? "-r" : ""}${swapKey}${hideKey}${priceKey}/${encodeURIComponent(id)}`, { method: "GET" });
  const hit = await cache.match(key);
  // Page view counter (functions/_lib/views.js): people only, GET only, written after the response in waitUntil, never
  // blocks or breaks the page. Counted here, before the cached copy is returned, so cached pages count too.
  if (hit) { countView(context, id); const r = new Response(hit.body, hit); r.headers.set("cache-control", BROWSER_CC); r.headers.set("x-ssr-cache", "HIT"); return r; }
  await ensureStats(url.origin);
  // 25 Nov 2026: the hidden finds, so this page counts a brand's finds as its hub does ("All 9 Arc'teryx reps"), not by
  // whatever an earlier request on this server instance left behind (removedIds above has already read the file).
  setHidden(await reportedIds(context.env, url.origin));
  const res = await renderProduct(id, url.origin, { reported: rep });
  if (!res) return notFound(url.pathname);
  if (res.status === 200) countView(context, id);                  // a real find (unknown ids 404 above and are not counted)
  // a render without its QC photos is retried soon; one without the view stats too (25 Nov 2026): its robots tag can be
  // wrong, since the indexable listing of a name group goes by views (idx().groupPick), and it was kept for a day
  const ttl = res.headers.get("x-qc-miss") || !statsLoaded() ? QC_MISS_TTL : PAGE_TTL;
  res.headers.delete("x-qc-miss");
  const stored = new Response(res.clone().body, res);
  stored.headers.set("cache-control", `public, max-age=${ttl}`);
  context.waitUntil(cache.put(key, stored));
  return res;
}

// Pages doesn't route HEAD to onRequestGet (it would fall through to the SPA's 200 text/html).
export async function onRequestHead(context) {
  const r = await onRequestGet(context);
  return new Response(null, { status: r.status, headers: r.headers });
}
