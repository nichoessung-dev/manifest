// Tests for the addresses and cache rules of /app.js and /app.css (speed pass, 4 Dec 2026; no network).
// Run: node scripts/test_app_files.mjs
// The middleware names each file by a hash of the file's own text. The rules: a year only when the hash asked for is the
// hash of the text sent, one day on a host that rewrites the file after that, never kept for a wrong hash (also not by
// the Archive's and the niche sites' own caches), 5 minutes without a hash. And the main site's header logo is preloaded
// on the main site only.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";

const kept = new Map();
globalThis.caches = { default: {
  match: async r => { const v = kept.get(r.url); return v ? new Response(v.body, { headers: v.headers }) : undefined; },
  put: async (r, res) => { kept.set(r.url, { body: await res.text(), headers: [...res.headers] }); } } };
globalThis.fetch = async () => new Response("", { status: 404 });   // no network: the lists a rewrite asks for come back empty

const { onRequest } = await import("../functions/_middleware.js");
const { ARCH_VER } = await import("../functions/_lib/archive.js");
const { NICHE_VER } = await import("../functions/_lib/niche.js");

const page = (js, css, rows) => `<!doctype html><html><head><meta charset="utf-8"><style data-split="css">${css[0]}</style><style data-split="css">${css[1]}</style></head>` +
  `<body><script id="pc-catalog">var P=${rows}</script><script data-split="js">${js}</script></body></html>`;
const sha = s => createHash("sha256").update(s).digest("hex").slice(0, 16);
let INDEX, ETAG;
const deploy = (js, css, rows) => { INDEX = page(js, css, rows); ETAG = sha(INDEX); };
const ASSETS = { fetch: async () => new Response(INDEX, { headers: { "content-type": "text/html; charset=utf-8", etag: `"${ETAG}"` } }) };
const ask = async (host, path) => {
  const waits = [];
  const res = await onRequest({ request: new Request(`https://${host}${path}`), env: { ASSETS }, params: {}, data: {}, waitUntil: p => waits.push(p), next: async () => new Response("", { status: 404 }) });
  await Promise.all(waits);
  return { status: res.status, cc: res.headers.get("cache-control"), leak: res.headers.get("x-app-v"), body: await res.text() };
};
const YEAR = "public, max-age=31536000, immutable", DAY = "public, max-age=86400", FIVE = "public, max-age=300";

const JS1 = 'console.log("one")', JS2 = 'console.log("two")', CSS = [".a{color:red}", ".b{color:blue}"], CSS_TEXT = CSS.join("\n");
deploy(JS1, CSS, "[1]");
const MAIN = "www.puroclassico.com";

// ---- the main site: twice each, the first answer is made from index.html, the second comes from the kept copy
for (let i = 0; i < 2; i++) {
  let r = await ask(MAIN, `/app.js?v=${sha(JS1)}`);
  assert.deepEqual([r.status, r.cc, r.body], [200, YEAR, JS1], "the right hash: a year");
  assert.equal(sha(r.body), sha(JS1)); assert.equal(r.leak, null, "the kept copy's own header stays inside");
  r = await ask(MAIN, `/app.css?v=${sha(CSS_TEXT)}`);
  assert.deepEqual([r.status, r.cc, r.body], [200, YEAR, CSS_TEXT], "the styles: both marked blocks, a year");
  r = await ask(MAIN, "/app.js?v=deadbeefdeadbeef");
  assert.deepEqual([r.status, r.cc, r.body], [200, "no-store", JS1], "a wrong hash gets the file, and nobody keeps it");
  r = await ask(MAIN, `/app.js?v=${ETAG}`);
  assert.equal(r.cc, "no-store", "index.html's ETag (the address before 4 Dec 2026) is a wrong hash too");
  r = await ask(MAIN, "/app.css?v=x"); assert.equal(r.cc, "no-store");
  r = await ask(MAIN, "/app.js"); assert.deepEqual([r.cc, r.body], [FIVE, JS1], "no hash: 5 minutes");
}

// ---- a catalogue update: index.html changes, the two files do not, so their addresses still answer a year
const etag1 = ETAG;
deploy(JS1, CSS, "[1,2]");
assert.notEqual(ETAG, etag1);
let r = await ask(MAIN, `/app.js?v=${sha(JS1)}`); assert.deepEqual([r.cc, r.body], [YEAR, JS1], "the same address after a catalogue update");
r = await ask(MAIN, `/app.css?v=${sha(CSS_TEXT)}`); assert.equal(r.cc, YEAR);

// ---- a new script: its own address a year; the old address gets the new text, never kept (a year-long copy can
//      only ever hold the text its address names)
deploy(JS2, CSS, "[1,2]");
r = await ask(MAIN, `/app.js?v=${sha(JS2)}`); assert.deepEqual([r.cc, r.body], [YEAR, JS2]);
r = await ask(MAIN, `/app.js?v=${sha(JS1)}`); assert.deepEqual([r.cc, r.body], ["no-store", JS2]);
r = await ask(MAIN, `/app.css?v=${sha(CSS_TEXT)}`); assert.equal(r.cc, YEAR, "the styles did not change");

// ---- hosts that rewrite the files after this: one day for the right hash, and their own cache never keeps a wrong one
const layer = (name, host, path) => [...kept.keys()].filter(k => k.includes(`/${name}/`) && k.includes(host) && k.endsWith(path));
for (const [host, name, ver, mark] of [["www.archive-finds.com", "arch", ARCH_VER, `&av=${ARCH_VER}`], ["repsheet.manifest-bq9.pages.dev", "niche", NICHE_VER, `&nv=repsheet-${NICHE_VER}`]]) {
  const good = `/app.js?v=${sha(JS2)}${mark}`, bad = `/app.js?v=deadbeefdeadbeef${mark}`;
  for (let i = 0; i < 2; i++) {
    r = await ask(host, good); assert.deepEqual([r.status, r.cc], [200, DAY], host + ": the right hash, one day");
    assert.ok(r.body.includes('console.log("two")'), host + ": the script");
    r = await ask(host, bad); assert.deepEqual([r.status, r.cc], [200, "no-store"], host + ": a wrong hash");
  }
  assert.equal(layer(name, host, good).length, 1, host + ": its own cache keeps the right one");
  assert.ok(layer(name, host, good)[0].includes(`/${ver}/`), host + ": under its version");
  assert.equal(layer(name, host, bad).length, 0, host + ": and never a wrong one");
}
r = await ask("www.archive-finds.com", `/app.css?v=${sha(CSS_TEXT)}&av=${ARCH_VER}`); assert.equal(r.cc, DAY, "his recoloured styles: one day");
r = await ask("www.archive-finds.com", `/app.css?v=nope&av=${ARCH_VER}`); assert.equal(r.cc, "no-store");
r = await ask("fb.puroclassico.com", `/app.js?v=${sha(JS2)}`); assert.equal(r.cc, DAY, "fb.*: its codes are swapped in after, one day");

// ---- the pages name the files by these hashes, and his pages add his version (read from the source: no HTMLRewriter here)
const fs = await import("node:fs");
const src = f => fs.readFileSync(new URL("../functions/" + f, import.meta.url), "utf8");
const mw = src("_middleware.js"), ar = src("_lib/archive.js");
assert.match(mw, /e\.replace\(appTags\.css\(av\.css\)/, "the stylesheet's address is the hash of the styles");
assert.match(mw, /e\.replace\(appTags\.js\(av\.js\)/, "the script's address is the hash of the script");
assert.match(mw, /href="\/app\.js\?v=\$\{av\.js\}" as="script"/, "the preload has the script's own address");
assert.equal((mw.match(/await appVers\(ctx, url\.origin, ver\)/g) || []).length, 3, "home, /spreadsheet and the hubs ask for the hashes");
assert.equal((ar.match(/&av=\$\{ARCH_VER\}"/g) || []).length >= 4, true, "his app.js, its preload and his app.css carry ARCH_VER");

// ---- the main site's header logo is preloaded on the main site only (4 Dec 2026): the other sites never show it, so
//      their pages lose the tag and their Link header keeps the font alone (the copies their own caches keep too)
const { nicheRewrite, nicheOf } = await import("../functions/_lib/niche.js");
const { archiveRewrite, noWordmarkLink } = await import("../functions/_lib/archive.js");
const TAG = (fs.readFileSync(new URL("../index.html", import.meta.url), "utf8").slice(0, 30000).match(/<link rel="preload" href="\/img\/wordmark\.webp[^>]*>/) || [])[0];
assert.ok(TAG, "index.html preloads the logo: the main site shows it");
assert.ok(src("_lib/site.js").includes(TAG), "the server pages preload it with the same tag");
const EARLY = (mw.match(/const EARLY_LINK = '([^']+)'/) || [])[1] || "";
assert.ok(/inter-latin\.woff2/.test(EARLY) && /wordmark\.webp/.test(EARLY), "the Link header names the font and the logo");
const FONT_TAG = '<link rel="preload" href="/fonts/inter-latin.woff2" as="font" type="font/woff2" crossorigin>', FONT_LINK = '</fonts/inter-latin.woff2>; rel=preload; as=font; type="font/woff2"; crossorigin';
const small = () => new Response(`<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Puro Classico</title>\n${FONT_TAG}\n${TAG}\n</head><body><main><h1>x</h1></main></body></html>`,
  { headers: { "content-type": "text/html; charset=utf-8", link: EARLY, "cache-control": "public, max-age=0, must-revalidate" } });
const through = async (u, rewrite) => { const waits = [], url = new URL(u);
  const res = await rewrite({ request: new Request(u), env: {}, waitUntil: p => waits.push(p) }, small(), url); await Promise.all(waits);
  return { status: res.status, link: res.headers.get("link"), body: await res.text() }; };
for (const [u, rewrite] of [["https://repsheet.manifest-bq9.pages.dev/brands", (c, res, url) => nicheRewrite(c, res, url, nicheOf(url))],
  ["https://oldmoney.manifest-bq9.pages.dev/brands", (c, res, url) => nicheRewrite(c, res, url, nicheOf(url))], ["https://www.archive-finds.com/brands", archiveRewrite]]) {
  r = await through(u, rewrite);
  assert.equal(r.status, 200); assert.ok(!r.body.includes("wordmark.webp"), u + ": no logo preload in the page");
  assert.ok(r.body.includes(FONT_TAG), u + ": the font's preload stays"); assert.equal(r.link, FONT_LINK, u + ": the Link header keeps the font alone");
  const copies = [...kept].filter(([k]) => k.includes(new URL(u).host + "/brands"));
  assert.ok(copies.length >= 1, u + ": the page is kept by the site's own cache");
  for (const [k, v] of copies) { assert.ok(!v.body.includes("wordmark.webp"), k); assert.ok(!v.headers.some(([h, x]) => h === "link" && /wordmark/.test(x)), k + ": the kept copy's header"); }
}
// The app's round buttons beside a find's photo (4 Dec 2026): Old Money Sheet's and Archive Finds' pages hide them, the
// general site's page carries their look and no rule that hides them all.
{ const HIDE = ".gmain .g-nav{display:none!important}";
  const om = await through("https://oldmoney.manifest-bq9.pages.dev/tools", (c, res, url) => nicheRewrite(c, res, url, nicheOf(url)));
  const rp = await through("https://repsheet.manifest-bq9.pages.dev/tools", (c, res, url) => nicheRewrite(c, res, url, nicheOf(url)));
  const ar = await through("https://www.archive-finds.com/tools", archiveRewrite);
  assert.ok(om.body.includes("#drawer " + HIDE), "Old Money Sheet hides the photo buttons");
  assert.ok(ar.body.includes("html[data-site] #drawer " + HIDE), "Archive Finds hides the photo buttons");
  assert.ok(!rp.body.includes(HIDE) && rp.body.includes('html[data-niche="repsheet"] body #drawer .gmain .g-nav{position:absolute;'), "the general site keeps them, in its look"); }
let hd = new Headers({ link: "</img/wordmark.webp?v=1>; rel=preload; as=image" }); noWordmarkLink(hd); assert.equal(hd.get("link"), null, "a header with the logo alone goes");
hd = new Headers({ link: FONT_LINK }); noWordmarkLink(hd); assert.equal(hd.get("link"), FONT_LINK, "a header without the logo stays as it is");
assert.match(mw, /body = noWordmark\(body\)\.replace\(/, "fb.*: the lockup is another file"); assert.match(mw, /if \(\/html\/i\.test\(type\)\) noWordmarkLink\(out\.headers\)/);

console.log("app files: all passed");
