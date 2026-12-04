// Image proxy — serves product and marketplace images from our origin with long Cloudflare edge caching.
// Usage: /api/img?u=<encoded image url>
// - Marketplace hosts are hotlink-protected, so they're fetched server-side with a browser-like Referer.
// - Supabase Storage is proxied so each photo is pulled from Supabase roughly once per edge location
//   instead of once per visitor (keeps Supabase egress low). Only public storage objects are allowed.
// Errors are never cached, so an upstream outage can't get stuck at the edge.
const ALLOW = ["si.geilicdn.com", "geilicdn.com", "img.alicdn.com", "alicdn.com", "cdn.qualit.ly"];
const SUPABASE = ["uptpghuduqjqmrxwatbm.supabase.co", "uiiegkpjqtgrkazccinf.supabase.co", "ckiynlgfmlvlyaozuduc.supabase.co"];
const RASTER = /^image\/(jpeg|jpg|pjpeg|png|webp|gif|avif|bmp)\b/i;
const NO_DOC = "default-src 'none'; sandbox";   // opened as a page of its own, a photo can load and run nothing

// Supabase product, cleaned and QC photos that scripts/mirror_photos.py has copied into the site (img/m/...) are served
// from the site's own static files, so Supabase is only asked for photos that have no copy yet. Same rule as
// mirror_path() in mirror_photos.py: products/<pc|pc2|qc>/<name>.webp?v=<n>  ->  /img/m/<dir>/<name>[.v<n>].webp
function mirrorPath(t) {
  if (t.hostname !== "uptpghuduqjqmrxwatbm.supabase.co") return "";
  const m = /^\/storage\/v1\/object\/public\/products\/(pc|pc2|qc)\/([A-Za-z0-9_-]{1,80})\.webp$/.exec(t.pathname);
  if (!m) return "";
  for (const k of t.searchParams.keys()) if (k !== "v") return "";
  const v = t.searchParams.get("v") || "";
  if (v && !/^[A-Za-z0-9_-]{1,20}$/.test(v)) return "";
  return "/img/m/" + m[1] + "/" + m[2] + (v ? ".v" + v : "") + ".webp";
}

export async function onRequestGet({ request, env }) {
  const url = new URL(request.url);
  const u = url.searchParams.get("u");
  if (!u) return new Response("missing u", { status: 400 });
  let t;
  try { t = new URL(u); } catch (e) { return new Response("bad url", { status: 400 }); }
  if (t.protocol !== "https:") return new Response("bad protocol", { status: 400 });
  const host = t.hostname.toLowerCase();
  const isSupabase = SUPABASE.includes(host);
  if (isSupabase && !t.pathname.startsWith("/storage/v1/object/public/")) return new Response("forbidden path", { status: 403 });
  const ok = isSupabase || ALLOW.some(h => host === h || host.endsWith("." + h));
  if (!ok) return new Response("forbidden host", { status: 403 });

  const cache = caches.default;
  // "c" is the cache generation: bumped 9 Nov 2026 when the site copies went from 900 px to the full stored size, so
  // the edge stops handing out the old copies. Site copies are kept one day (they are re-read from our own files, never
  // from Supabase), so a copy that is replaced shows within a day.
  const ck = new URL(url.toString()); ck.searchParams.set("c", "2");
  const ckey = new Request(ck.toString(), { method: "GET" });
  const hit = await cache.match(ckey);
  if (hit) return hit;

  const mp = mirrorPath(t);
  if (mp && env && env.ASSETS) {
    try {
      const a = await env.ASSETS.fetch(new Request(new URL(mp, url.origin).toString()));
      const act = a.headers.get("content-type") || "";
      if (a.ok && RASTER.test(act)) {
        const own = new Response(a.body, { status: 200, headers: {
          "content-type": act,
          "cache-control": "public, max-age=86400, s-maxage=86400",
          "access-control-allow-origin": "*",
          "x-content-type-options": "nosniff",
          "content-security-policy": NO_DOC,
          "x-pc-photo": "site"
        } });
        try { await cache.put(ckey, own.clone()); } catch (e) {}
        return own;
      }
    } catch (e) {}
  }

  const headers = { "Accept": "image/avif,image/webp,image/apng,image/*,*/*" };
  if (!isSupabase) {
    headers["User-Agent"] = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0 Safari/537.36";
    headers["Referer"] = "https://weidian.com/";
  }

  let up;
  try {
    up = await fetch(t.toString(), {
      headers,
      cf: { cacheEverything: true, cacheTtlByStatus: { "200-299": 2592000, "300-599": 0 } }
    });
  } catch (e) {
    return new Response("fetch error", { status: 502, headers: { "cache-control": "no-store" } });
  }
  if (!up.ok) return new Response("upstream " + up.status, { status: 502, headers: { "cache-control": "no-store" } });
  const ct = up.headers.get("content-type") || "image/jpeg";
  // photos only (4 Dec 2026): an SVG is a document that can carry a script, and it would run on our own address
  if (!RASTER.test(ct)) return new Response("not an image", { status: 502, headers: { "cache-control": "no-store" } });
  const body = await up.arrayBuffer();
  const resp = new Response(body, {
    status: 200,
    headers: {
      "content-type": ct,
      "cache-control": "public, max-age=604800, s-maxage=2592000",
      "access-control-allow-origin": "*",
      "x-content-type-options": "nosniff",
      "content-security-policy": NO_DOC
    }
  });
  try { await cache.put(ckey, resp.clone()); } catch (e) {}
  return resp;
}

// Pages doesn't route HEAD to onRequestGet (it would fall through to the SPA's 200 text/html).
export async function onRequestHead(context) {
  const r = await onRequestGet(context);
  return new Response(null, { status: r.status, headers: r.headers });
}
