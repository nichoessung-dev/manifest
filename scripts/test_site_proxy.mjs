// Tests for a site with its own build behind main (siteProxy in functions/_middleware.js; no network).
// Run: node scripts/test_site_proxy.mjs
// Bob Grisch's pages are made by the build on a preview deployment, and main hands them on under his domain. Cloudflare
// marks every answer of a preview deployment "x-robots-tag: noindex": on his domain that mark must not reach Google.
import assert from "node:assert/strict";

globalThis.caches = { default: { match: async () => undefined, put: async () => {} } };
const asked = [];
let answer = () => new Response("<html></html>", { headers: { "content-type": "text/html; charset=utf-8", "x-robots-tag": "noindex" } });
globalThis.fetch = async (u, init) => { asked.push({ url: String(u), host: new Headers((init || {}).headers).get("x-site-host"), redirect: (init || {}).redirect }); return answer(String(u)); };

const { onRequest } = await import("../functions/_middleware.js");
const { NICHE_HOSTS } = await import("../functions/_lib/niche_hosts.js");
const bob = NICHE_HOSTS.find(h => h.key === "bob");
assert.ok(bob && bob.build && /\.pages\.dev$/.test(new URL(bob.build).hostname), "the build lives on a preview deployment");

const ask = async (path, init = {}) => {
  const waits = [];
  const res = await onRequest({ request: new Request("https://www.oldmoneysheet.com" + path, init), env: {}, params: {}, data: {}, waitUntil: p => waits.push(p), next: async () => new Response("", { status: 404 }) });
  await Promise.all(waits);
  return res;
};

// a page that is found: handed on from the build, without the preview deployment's mark
let r = await ask("/");
assert.equal(r.status, 200);
assert.deepEqual([asked.at(-1).url, asked.at(-1).host, asked.at(-1).redirect], [bob.build + "/", "www.oldmoneysheet.com", "manual"], "asked from the build, under the site's host, redirects not followed");
assert.equal(r.headers.get("x-robots-tag"), null, "the preview mark does not reach his domain");
r = await ask("/product/123?x=1");
assert.equal(asked.at(-1).url, bob.build + "/product/123?x=1"); assert.equal(r.headers.get("x-robots-tag"), null);

// a page's own longer rule stays, and so does the header on a missing page
answer = () => new Response("", { headers: { "content-type": "text/html", "x-robots-tag": "noindex, nofollow" } });
r = await ask("/lab/x"); assert.equal(r.headers.get("x-robots-tag"), "noindex, nofollow", "a rule of the page's own is kept");
answer = () => new Response("", { status: 404, headers: { "content-type": "text/html", "x-robots-tag": "noindex" } });
r = await ask("/nope"); assert.deepEqual([r.status, r.headers.get("x-robots-tag")], [404, "noindex"], "a missing page keeps it");

// a redirect of the build comes back under the site's own domain
answer = () => new Response(null, { status: 302, headers: { location: bob.build + "/spreadsheet?q=1" } });
r = await ask("/old"); assert.deepEqual([r.status, r.headers.get("location")], [302, "https://www.oldmoneysheet.com/spreadsheet?q=1"]);

// the APIs and tracked links stay on main, where the keys are: never asked from the build
const n = asked.length;
answer = () => new Response("{}", { headers: { "content-type": "application/json" } });
for (const p of ["/api/niche-auth", "/e/x", "/go/litbuy", "/unsubscribe"]) await ask(p).catch(() => {});
assert.equal(asked.slice(n).filter(a => a.url.startsWith(bob.build)).length, 0, "API paths are not handed to the build");

console.log("site proxy: all passed");
