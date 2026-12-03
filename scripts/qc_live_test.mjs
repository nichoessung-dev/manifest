// Checks of the live QC lookups for Haul Helper (functions/api/qc.js, &live=1) with a pretend repsapi.pl, storage and
// counter: no network, no keys. Usage: node scripts/qc_live_test.mjs
import fs from "fs";
import { fileURLToPath } from "url";
import path from "path";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const store = new Map();          // storage: object name -> { type, body }
const edge = new Map();           // the edge cache
const use = new Map();            // the counter: who -> n
let calls = 0, repsStatus = 200, rpc = true;
const SMALL = new Set();          // photo tokens that are small photos
function webp(side) {             // a WebP header (VP8X) of side x side, padded like a real photo
  const b = new Uint8Array(4000); b.set([82, 73, 70, 70, 0, 0, 0, 0, 87, 69, 66, 80, 86, 80, 56, 88, 10, 0, 0, 0, 0, 0, 0, 0]);
  const n = side - 1; b[24] = n & 255; b[25] = (n >> 8) & 255; b[26] = 0; b[27] = n & 255; b[28] = (n >> 8) & 255; b[29] = 0;
  return b.buffer;
}
const HAS = { "weidian/7000000001": 12, "taobao/700000000002": 3, "weidian/7000000004": 2 };   // listings with QC photos on record
globalThis.caches = { default: { match: async r => { const v = edge.get(r.url); return v ? new Response(v.body, v.init) : null; },
  put: async (r, res) => { edge.set(r.url, { body: await res.text(), init: { status: res.status, headers: [...res.headers] } }); } } };
globalThis.fetch = async (u, o = {}) => {
  u = String(u); const m = o.method || "GET";
  if (u.startsWith("https://repsapi.pl/v1/qc")) {
    calls++;
    if (repsStatus !== 200) return new Response("{}", { status: repsStatus });
    const q = new URL(u).searchParams, k = q.get("platform") + "/" + q.get("id"), n = HAS[k] || 0;
    const ph = Array.from({ length: n }, (_, i) => `https://repsapi.pl/v1/photos/${q.get("id")}x${i}.webp?c=clean`);
    if (k === "weidian/7000000004") ph.forEach(x => SMALL.add(new URL(x).pathname));
    return Response.json({ total_photos: n, batches: n ? [{ date: "2026-10-01", photos: ph.slice(Math.ceil(n / 2)) }, { date: "2026-11-20", photos: ph.slice(0, Math.ceil(n / 2)) }] : [] });
  }
  if (u.startsWith("https://repsapi.pl/v1/photos/")) {
    const t = new URL(u);
    if (t.searchParams.get("w") !== "1080" || t.searchParams.get("c") !== "clean") return new Response("bad link", { status: 400 });
    return new Response(webp(SMALL.has(t.pathname) ? 256 : 1080), { headers: { "content-type": "image/webp" } });
  }
  if (u.includes("/rest/v1/rpc/qc_lookup_take")) {
    if (!rpc) return new Response("{}", { status: 404 });
    const b = JSON.parse(o.body), a = use.get("all") || 0, w = use.get(b.p_who) || 0;
    if (a >= b.p_cap) return Response.json("cap");
    if (w >= b.p_who_cap) return Response.json("who");
    use.set("all", a + 1); use.set(b.p_who, w + 1); return Response.json("ok");
  }
  if (u.includes("/storage/v1/object/public/products/qc-x/")) { const v = store.get(u.split("/qc-x/")[1]); return v ? new Response(v.body, { headers: { "content-type": v.type } }) : new Response("{}", { status: 400 }); }
  if (u.includes("/storage/v1/object/products/qc-x/todo/") && m === "POST") { store.set("todo/" + u.split("/todo/")[1], { type: "text/plain", body: "1" }); return Response.json({}); }
  if (u.includes("/storage/v1/object/products/qc-x/") && m === "POST") { store.set(u.split("/qc-x/")[1], { type: o.headers["content-type"], body: o.body }); return Response.json({}); }
  throw new Error("unexpected fetch " + u);
};
const { onRequestGet, webpSide } = await import(path.join(ROOT, "functions/api/qc.js"));
const bank = fs.readFileSync(path.join(ROOT, "data/qc_bank.json"), "utf8");
const ENV = { QUALITLY_KEY: "x", REPSAPI_KEY: "k", SUPABASE_SERVICE_KEY: "s", UNSUB_SECRET: "u", ASSETS: { fetch: async () => new Response(bank) } };
const HELPER = { "x-haul-helper": "1.3.0", "sec-fetch-site": "none", "user-agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/147.0.0.0 Safari/537.36" };
let ipN = 0;
async function ask(listing, { headers = HELPER, ip, env = ENV, live = true } = {}) {
  const [sf, id] = listing.split("/");
  const req = new Request(`https://www.puroclassico.com/api/qc?storefront=${sf}&id=${id}&cached=1${live ? "&live=1" : ""}`, { headers: { ...headers, "cf-connecting-ip": ip || `198.51.100.${++ipN % 250}` } });
  const waits = [];
  const r = await onRequestGet({ request: req, env, waitUntil: p => waits.push(p) });
  await Promise.all(waits);
  return { status: r.status, j: await r.json(), cc: r.headers.get("cache-control") };
}
let fails = 0;
const check = (name, ok, detail) => { if (!ok) fails++; console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? "  | " + detail : ""}`); };

check("the photo header reader: 1080 and 256", webpSide(webp(1080)) === 1080 && webpSide(webp(256)) === 256 && webpSide(new ArrayBuffer(10)) === 0);
let a = await ask("weidian/7000000001");
check("an item with QC photos: looked up once, 5 photos stored (the newest run first), answered from our storage", a.status === 200 && a.j.thumbnails.length === 5 && a.j.qc_count === 12 && calls === 1
  && a.j.thumbnails.every(t => t.startsWith("https://www.puroclassico.com/api/img?u=") && decodeURIComponent(t).includes("/public/products/qc-x/weidian-7000000001-")) && store.has("weidian-7000000001.json") && store.has("weidian-7000000001-4.webp"), JSON.stringify([a.status, a.j.qc_count, calls]));
check("an item the site does not list: no find_id (it has no page on the site)", !("find_id" in a.j));
check("new photos: a note for the badge job, and the answer is kept 10 minutes only", store.has("todo/weidian-7000000001") && /max-age=600\b/.test(a.cc) && !a.j.thumbnails[0].includes("b%3D1"), a.cc);
{ const rec = JSON.parse(store.get("weidian-7000000001.json").body); Object.assign(rec, { badged: true, mark: "pill", b: 2 }); store.get("weidian-7000000001.json").body = JSON.stringify(rec); edge.clear(); }
a = await ask("weidian/7000000001", { headers: {} });
check("after the mark job: the photo links carry ?b=2 and the answer is kept a day", a.j.thumbnails.every(t => decodeURIComponent(t).endsWith(".webp?b=2")) && /max-age=86400\b/.test(a.cc), a.cc);
edge.clear();
a = await ask("weidian/7000000001", { headers: {} });
check("the same item again, by anyone (no extension header): the stored photos, no second lookup", a.status === 200 && a.j.thumbnails.length === 5 && calls === 1);
a = await ask("weidian/7000000003");
check("an item without QC photos: remembered as none, no note for the badge job", a.status === 404 && a.j.saved === true && calls === 2 && JSON.parse(store.get("weidian-7000000003.json").body).files.length === 0 && !store.has("todo/weidian-7000000003"));
edge.clear(); a = await ask("weidian/7000000003");
check("asked again: no second lookup while that answer is fresh", a.status === 404 && calls === 2);
{ const m = JSON.parse(store.get("weidian-7000000003.json").body); m.at = new Date(Date.now() - 15 * 86400000).toISOString(); store.get("weidian-7000000003.json").body = JSON.stringify(m); edge.clear(); }
a = await ask("weidian/7000000003");
check("15 days later it is asked again", calls === 3);
a = await ask("weidian/7000000004");
check("small photos are left out (none stored, remembered as none)", a.status === 404 && a.j.saved === true && calls === 4 && store.has("weidian-7000000004.json") && ![...store.keys()].some(k => k.startsWith("weidian-7000000004-")), JSON.stringify(a.j));
let before = calls;
a = await ask("taobao/700000000002", { headers: {} });
check("no extension header: no lookup", a.status === 404 && a.j.cached === false && calls === before);
a = await ask("taobao/700000000002", { headers: { ...HELPER, origin: "https://evil.example" } });
check("a web page's origin: no lookup", a.status === 404 && calls === before);
a = await ask("taobao/700000000002", { headers: { ...HELPER, "sec-fetch-site": "cross-site" } });
check("a request made by a web page (sec-fetch-site: cross-site): no lookup", a.status === 404 && calls === before);
a = await ask("taobao/700000000002", { headers: { ...HELPER, "user-agent": "python-requests/2.32 (like a script, long enough)" } });
check("a script's user agent: no lookup", a.status === 404 && calls === before);
a = await ask("taobao/700000000002", { live: false });
check("without live=1 (the site's own pages): no lookup", a.status === 404 && calls === before);
a = await ask("taobao/700000000002", { env: { ...ENV, REPSAPI_KEY: "" } });
check("no repsapi.pl key: no lookup", a.status === 404 && calls === before);
a = await ask("taobao/700000000002", { env: { ...ENV, QC_LIVE_CAP: "0" } });
check("QC_LIVE_CAP=0 switches it off", a.status === 404 && calls === before);
rpc = false; a = await ask("taobao/700000000002"); rpc = true;
check("the counter is not there (SQL not run): no lookup", a.status === 404 && calls === before);
repsStatus = 429; a = await ask("taobao/700000000002"); repsStatus = 200;
check("repsapi.pl busy: nothing remembered, so it is asked another time", a.status === 404 && a.j.limit === "busy" && !store.has("taobao-700000000002.json"));
a = await ask("taobao/700000000002");
check("then it works: 3 photos", a.status === 200 && a.j.thumbnails.length === 3);
// one address: LIVE_BURST a minute, then 50 a day
before = calls; let st = [];
for (let i = 0; i < 10; i++) st.push((await ask("weidian/71000000" + (10 + i), { ip: "203.0.113.9" })).j.limit || "ok");
check("one address: 8 lookups a minute, then it waits", calls - before === 8 && st.slice(8).every(x => x === "minute"), st.join(" "));
before = calls; st = [];
for (let i = 0; i < 9; i++) st.push((await ask("weidian/72000000" + (10 + i), { ip: "2001:db8:1:2:" + (i + 1) + "::1" })).j.limit || "ok");
check("an IPv6 line counts as one address, whatever its last half", calls - before === 8 && st[8] === "minute", st.join(" "));
// the day: with the counter at the cap nobody gets a lookup; one address stops at 50
use.set("all", 3000); before = calls;
a = await ask("weidian/7300000001");
check("the day's 3,000 are used: no lookup, stored photos still answer", a.j.limit === "day" && calls === before && (await ask("weidian/7000000001")).status === 200);
use.set("all", 10);
const known = new Set(use.keys());
a = await ask("weidian/7400000001", { ip: "192.0.2.77" });
const mine = [...use.keys()].find(k => !known.has(k));
use.set(mine, 50); before = calls;
a = await ask("weidian/7400000002", { ip: "192.0.2.77" });
const other = await ask("weidian/7400000003", { ip: "192.0.2.78" });
check("one address's 50 a day are used: no lookup for it, others go on", a.j.limit === "you" && other.j.limit !== "you" && calls - before === 1 && /^[0-9a-f]{24}$/.test(mine) && !mine.includes("192"), `${mine} ${a.j.limit}`);
// a find of the site with nothing stored: the answer still names the find, so the extension can link its page
{
  const { P } = await import(path.join(ROOT, "functions/_lib/site.js"));
  const items = JSON.parse(bank).items;
  const p = P.find(x => !x.qcSrc && /^\d{8,14}$/.test(String(x.itemId || x.id)) && !items[x.platform + "/" + String(x.itemId || x.id)]);
  if (p) {
    a = await ask(p.platform + "/" + String(p.itemId || p.id), { headers: {}, live: false });
    check("a find with nothing stored: 'nothing' names the find", a.status === 404 && a.j.find_id === String(p.id), JSON.stringify(a.j));
  }
}
console.log(fails ? `\n${fails} FAILED` : "\nall passed", `(${calls} lookups made)`);
process.exit(fails ? 1 : 0);
