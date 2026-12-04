// Brakes for the public APIs (security pass, 4 Dec 2026).
import { v6prefix } from "./views.js";
import { nicheOrigin } from "./niche_hosts.js";

// The key one visitor's line counts under: an IPv6 address by its /64 (a home or phone line can use every address in
// its block, so a raw address was a new visitor on every request), an IPv4 address as it is.
export const netKey = ip => { ip = String(ip || "").trim(); return ip.includes(":") ? v6prefix(ip) : ip; };

// Our own pages: puroclassico.com and its subdomains, Archive Finds, the Pages previews, a local server, the niche sites.
const OWN_ORIGIN = /^https:\/\/([a-z0-9-]+\.)*(puroclassico\.com|archive-finds\.com|manifest-bq9\.pages\.dev)$|^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;
export const ownOrigin = origin => !!origin && (OWN_ORIGIN.test(origin) || nicheOrigin(origin));
// A request sent by one of our pages: its Origin header, or (browsers that leave Origin out of a same-site POST) the
// origin of its Referer. A script can write both, so this only keeps out other sites' pages and the laziest scripts.
export function fromOurPages(request) {
  const o = request.headers.get("origin");
  if (o) return ownOrigin(o);
  try { return ownOrigin(new URL(request.headers.get("referer") || "").origin); } catch (e) { return false; }
}

// A ceiling per day and data centre, kept in the edge cache: true while `name` has room. A brake on a script that runs
// in a loop, set far above a normal day; not an exact count (each data centre counts by itself and two requests at the
// same moment can count as one). When the cache cannot be read the request goes on.
export async function budget(name, perDay) {
  try {
    const c = caches.default, key = new Request("https://budget.internal/" + name + "/" + new Date().toISOString().slice(0, 10));
    const hit = await c.match(key), n = hit ? parseInt(await hit.text(), 10) || 0 : 0;
    if (n >= perDay) return false;
    await c.put(key, new Response(String(n + 1), { headers: { "cache-control": "max-age=86400" } }));
  } catch (e) {}
  return true;
}

// The owner's own calls: the x-admin-token header equal to ADMIN_TOKEN (Cloudflare Pages). Without the variable nobody is.
export const isOwner = (request, env) => {
  const want = String((env && env.ADMIN_TOKEN) || ""), got = String(request.headers.get("x-admin-token") || "");
  if (!want || got.length !== want.length) return false;
  let d = 0; for (let i = 0; i < want.length; i++) d |= want.charCodeAt(i) ^ got.charCodeAt(i);
  return d === 0;
};
