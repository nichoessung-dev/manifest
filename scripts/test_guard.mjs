// Tests for the security pass of 4 Dec 2026 (no network). Run: node scripts/test_guard.mjs
// functions/_lib/guard.js and the APIs it guards: the Buy click counter, the owner's HioBuy test tool, the paused AI QC
// check, the email click tracker, the photo proxy, the sign-up backup and the niche sign-in codes.
import assert from "node:assert/strict";

const kept = new Map();
globalThis.caches = { default: {
  match: async r => kept.has(r.url) ? new Response(kept.get(r.url)) : undefined,
  put: async (r, res) => { kept.set(r.url, await res.text()); } } };
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";

const { netKey, ownOrigin, fromOurPages, budget, isOwner } = await import("../functions/_lib/guard.js");

// ---- guard.js
assert.equal(netKey("203.0.113.9"), "203.0.113.9");
assert.equal(netKey("2001:db8:1:2:aaaa:bbbb:cccc:dddd"), netKey("2001:db8:1:2::1"), "one key for a whole /64");
assert.notEqual(netKey("2001:db8:1:2::1"), netKey("2001:db8:1:3::1"));
assert.equal(netKey(""), "");
for (const o of ["https://www.puroclassico.com", "https://puroclassico.com", "https://fb.puroclassico.com", "https://www.archive-finds.com",
  "https://repsheet.manifest-bq9.pages.dev", "https://www.oldmoneysheet.com", "https://www.thehaulhelper.com", "http://localhost:8788"]) assert.ok(ownOrigin(o), o);
for (const o of ["https://evil.example", "https://puroclassico.com.evil.example", "http://www.puroclassico.com", "https://xpuroclassico.com", "", null]) assert.ok(!ownOrigin(o), String(o));
const rq = h => new Request("https://www.puroclassico.com/api/click", { method: "POST", headers: h });
assert.ok(fromOurPages(rq({ origin: "https://www.puroclassico.com" })));
assert.ok(fromOurPages(rq({ referer: "https://www.puroclassico.com/product/123" })), "no Origin: the Referer's origin");
assert.ok(!fromOurPages(rq({ origin: "https://evil.example", referer: "https://www.puroclassico.com/" })), "a foreign Origin is never rescued by a Referer");
assert.ok(!fromOurPages(rq({})));
assert.ok(isOwner(rq({ "x-admin-token": "s3cret-token" }), { ADMIN_TOKEN: "s3cret-token" }));
assert.ok(!isOwner(rq({ "x-admin-token": "s3cret-tokeX" }), { ADMIN_TOKEN: "s3cret-token" }));
assert.ok(!isOwner(rq({ "x-admin-token": "" }), { ADMIN_TOKEN: "" }), "no variable: nobody is the owner");
assert.ok(!isOwner(rq({}), {}));
for (let i = 0; i < 3; i++) assert.equal(await budget("t-day", 3), true);
assert.equal(await budget("t-day", 3), false, "the day's fourth is refused");
{ const c = globalThis.caches; globalThis.caches = undefined; assert.equal(await budget("t-open", 1), true, "no cache: the request goes on"); globalThis.caches = c; }

// ---- /api/click: only from our pages, and a limit per network line
const click = await import("../functions/api/click.js");
async function postClick(headers, ip) {
  const calls = [], waits = [];
  globalThis.fetch = async (url, init) => { calls.push({ url: String(url), body: JSON.parse(init.body) }); return new Response(null, { status: 201 }); };
  const request = new Request("https://www.puroclassico.com/api/click", { method: "POST", body: JSON.stringify({ a: "oopbuy", i: "1234567", pl: "weidian", pg: "/product/1" }),
    headers: { "user-agent": UA, "content-type": "application/json", "cf-connecting-ip": ip || "198.51.100.7", ...headers } });
  const res = await click.onRequestPost({ request, env: { SUPABASE_SERVICE_KEY: "k" }, waitUntil: p => waits.push(p) });
  await Promise.all(waits);
  return { status: res.status, calls };
}
let out = await postClick({ origin: "https://www.puroclassico.com" });
assert.equal(out.status, 204); assert.equal(out.calls.length, 1); assert.match(out.calls[0].url, /\/rest\/v1\/buy_clicks$/);
assert.equal((await postClick({ origin: "https://www.thehaulhelper.com" })).calls.length, 1, "a niche site's page");
assert.equal((await postClick({ referer: "https://www.puroclassico.com/brand/moncler" })).calls.length, 1, "a browser that sends no Origin");
assert.equal((await postClick({ origin: "https://evil.example", cookie: "pc_ref=waldo" })).calls.length, 0, "another site's page");
assert.equal((await postClick({ cookie: "pc_ref=waldo" })).calls.length, 0, "a bare script");
let counted = 0;
for (let i = 0; i < 40; i++) counted += (await postClick({ origin: "https://www.puroclassico.com" }, "2001:db8:9:9::" + (i + 1).toString(16))).calls.length;
assert.equal(counted, 30, "one /64 gets 30 clicks a minute, whatever address it sends from");

// ---- /api/hio-check: the owner only
const hio = await import("../functions/api/hio-check.js");
globalThis.fetch = async () => new Response(JSON.stringify({ ok: 1 }), { status: 200, headers: { "content-type": "application/json" } });
const hioGet = (h, env) => hio.onRequestGet({ request: new Request("https://www.puroclassico.com/api/hio-check?beta=1&mode=usage", { headers: h }), env });
assert.equal((await hioGet({}, { HIOBUY_API_KEY: "k", ADMIN_TOKEN: "tok-123456" })).status, 404, "a stranger");
assert.equal((await hioGet({ "x-admin-token": "wrong-12345" }, { HIOBUY_API_KEY: "k", ADMIN_TOKEN: "tok-123456" })).status, 404);
assert.equal((await hioGet({ "x-admin-token": "tok-123456" }, { HIOBUY_API_KEY: "k" })).status, 404, "no ADMIN_TOKEN set: closed");
assert.equal((await hioGet({ "x-admin-token": "tok-123456" }, { HIOBUY_API_KEY: "k", ADMIN_TOKEN: "tok-123456" })).status, 200, "the owner");

// ---- /api/qc-check: paused, so a stranger never starts a paid check
const qcc = await import("../functions/api/qc-check.js");
const { P } = await import("../functions/_lib/site.js");
const find = P.find(p => p.platform === "weidian" && /^[1-9][0-9]{5,19}$/.test(String(p.itemId || p.id)));
const lid = String(find.itemId || find.id);
const png = new Uint8Array(900).fill(7);
const ASSETS = { fetch: async req => {
  const u = new URL(req.url);
  if (u.pathname === "/data/qc_ai.json") return new Response(JSON.stringify({ items: {} }), { headers: { "content-type": "application/json" } });
  if (u.pathname === "/data/qc_bank.json") return new Response(JSON.stringify({ items: { ["weidian/" + lid]: [1, 2] } }), { headers: { "content-type": "application/json" } });
  return new Response(png, { headers: { "content-type": "image/webp" } });
} };
let paid = 0;
globalThis.fetch = async url => {
  if (String(url).includes("api.anthropic.com")) { paid++; return new Response(JSON.stringify({ stop_reason: "end_turn", content: [{ type: "text", text: '{"checks":[{"area":"logo","status":"good","note":"logo is sharp and centred"}],"summary":"Looks fine."}' }] }), { status: 200, headers: { "content-type": "application/json" } }); }
  return new Response(png, { headers: { "content-type": "image/webp" } });
};
const qcGet = (q, h) => qcc.onRequestGet({ request: new Request(`https://www.puroclassico.com/api/qc-check?storefront=weidian&id=${lid}&pid=${find.id}&beta=1${q}`, { headers: { "cf-connecting-ip": "198.51.100.8", ...h } }),
  env: { ANTHROPIC_API_KEY: "k", ADMIN_TOKEN: "tok-123456", ASSETS } });
assert.equal((await qcGet("", {})).status, 503, "a stranger: paused");
assert.equal((await qcGet("&fresh=1", {})).status, 503, "fresh=1 opens nothing for a stranger");
assert.equal(paid, 0, "no paid call for a stranger");
let r = await qcGet("", { "x-admin-token": "tok-123456" });
assert.equal(r.status, 200); assert.equal(paid, 1, "the owner starts a check");
assert.equal((await r.json()).checks.length, 1);
r = await qcGet("&fresh=1", {});
assert.equal(r.status, 200, "the answer kept at the edge is served to everyone"); assert.equal(paid, 1, "and fresh=1 from a stranger does not skip it");
await qcGet("&fresh=1", { "x-admin-token": "tok-123456" });
assert.equal(paid, 2, "fresh=1 is the owner's");

// ---- /e/<send>/<campaign>/<link>: a link with a wrong signature never reaches a social host
const track = await import("../functions/e/[[path]].js");
const b64u = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
async function sign(secret, msg) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode("e1:" + secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return b64u(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(msg))).slice(0, 16);
}
const SID = "AZO5cKq7cACAAAAAAAAAAA";   // 22 base64url characters: a 16-byte id
globalThis.fetch = async () => new Response(null, { status: 201 });
async function eGo(dest, signed, host = "www.puroclassico.com") {
  const h = signed ? await sign("sec", `${SID}|weekly|card-1|${dest}`) : "AAAAAAAAAAAAAAAA";
  const res = await track.onRequest({ request: new Request(`https://${host}/e/${SID}/weekly/card-1?u=${encodeURIComponent(dest)}&h=${h}`), env: { UNSUB_SECRET: "sec" }, waitUntil: () => {} });
  return res.headers.get("location");
}
assert.equal(await eGo("https://discord.gg/someone-elses", false), "https://www.puroclassico.com/", "an unsigned Discord invite lands on our homepage");
assert.equal(await eGo("https://www.tiktok.com/@anyone", false), "https://www.puroclassico.com/");
assert.equal(await eGo("https://www.reddit.com/r/anything", false), "https://www.puroclassico.com/");
assert.equal(await eGo("https://discord.gg/someone-elses", false, "www.archive-finds.com"), "https://www.archive-finds.com/", "on his host: his homepage");
assert.equal(await eGo("https://discord.gg/ours", true), "https://discord.gg/ours", "a signed link goes where the email pointed");
assert.equal(await eGo("https://oopbuy.com/product/weidian/123?inviteCode=LHQC0OS8O", false), "https://oopbuy.com/product/weidian/123?inviteCode=LHQC0OS8O", "a mangled agent link still reaches the agent");
assert.match(await eGo("https://www.puroclassico.com/product/123", false), /^https:\/\/www\.puroclassico\.com\/product\/123\?utm_source=email/);
assert.equal(await eGo("https://evil.example/", true), "https://www.puroclassico.com/", "a host off the list, signed or not");

// ---- /api/img: photos only, never a document
const img = await import("../functions/api/img.js");
kept.clear();
const imgGet = async (ct, u = "https://img.alicdn.com/x/y.jpg") => {
  globalThis.fetch = async () => new Response(new Uint8Array(600), { status: 200, headers: { "content-type": ct } });
  return img.onRequestGet({ request: new Request("https://www.puroclassico.com/api/img?u=" + encodeURIComponent(u)), env: {} });
};
assert.equal((await imgGet("image/svg+xml", "https://img.alicdn.com/x/a.svg")).status, 502, "an SVG is not passed on");
assert.equal((await imgGet("text/html", "https://img.alicdn.com/x/b.jpg")).status, 502);
r = await imgGet("image/webp", "https://img.alicdn.com/x/c.webp");
assert.equal(r.status, 200); assert.equal(r.headers.get("content-security-policy"), "default-src 'none'; sandbox"); assert.equal(r.headers.get("x-content-type-options"), "nosniff");
assert.equal((await imgGet("image/jpeg; charset=binary", "https://img.alicdn.com/x/d.jpg")).status, 200);

// ---- /api/signup-backup: a script cannot queue jobs without end
const sb = await import("../functions/api/signup-backup.js");
kept.clear();
let jobs = 0;
globalThis.fetch = async url => {
  if (String(url).includes("supabase.co")) return new Response("down", { status: 503 });
  if (String(url).includes("api.github.com")) { jobs++; return new Response(null, { status: 204 }); }
  return new Response(null, { status: 404 });
};
const sbPost = (email, ip) => sb.onRequestPost({ request: new Request("https://www.puroclassico.com/api/signup-backup", { method: "POST", body: JSON.stringify({ email }),
  headers: { origin: "https://www.puroclassico.com", "content-type": "application/json", "cf-connecting-ip": ip } }), env: { GH_DISPATCH_TOKEN: "t", UNSUB_SECRET: "s" } });
for (let i = 0; i < 3; i++) assert.equal((await sbPost("same@example.com", "203.0.113." + (10 + i))).status, 200);
assert.equal((await sbPost("same@example.com", "203.0.113.99")).status, 429, "one address is kept three times a day");
assert.equal(jobs, 3);
for (let i = 0; i < 6; i++) assert.equal((await sbPost(`v6-${i}@example.com`, "2001:db8:7:7::" + (i + 1))).status, 200);
assert.equal((await sbPost("v6-more@example.com", "2001:db8:7:7:ffff::1")).status, 429, "one /64 is one address: six an hour");
assert.equal(jobs, 9);

// ---- /api/niche-auth: sign-in codes count by /64 too
const na = await import("../functions/api/niche-auth.js");
kept.clear();
let mails = 0;
globalThis.fetch = async (url, init) => {
  const u = String(url);
  if (u.endsWith("/auth/v1/admin/users")) return new Response("{}", { status: 200 });
  if (u.endsWith("/auth/v1/admin/generate_link")) return new Response(JSON.stringify({ properties: { email_otp: "123456" } }), { status: 200 });
  if (u.includes("useplunk.com")) { mails++; return new Response("{}", { status: 200 }); }
  return new Response(null, { status: 404 });
};
const naPost = (email, ip) => na.onRequestPost({ request: new Request("https://www.thehaulhelper.com/api/niche-auth", { method: "POST", body: JSON.stringify({ email, optin: true }),
  headers: { origin: "https://www.thehaulhelper.com", "content-type": "application/json", "cf-connecting-ip": ip } }), env: { SUPABASE_SERVICE_KEY: "k", REPSHEET_PLUNK_API_KEY: "p" } });
for (let i = 0; i < 6; i++) assert.equal((await naPost(`m${i}@example.com`, "2001:db8:5:5::" + (i + 1))).status, 200);
assert.equal((await naPost("m7@example.com", "2001:db8:5:5:abcd::9")).status, 429, "the seventh code from one /64 in ten minutes");
assert.equal(mails, 6);

console.log("guard ok: clicks, owner tools, the AI check, email links, photos, sign-up backup and sign-in codes");
