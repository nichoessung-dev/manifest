// node scripts/test_partner_rpc.mjs: functions/api/partner-rpc.js with stand-ins for Supabase and the edge cache
import assert from "node:assert/strict";
const store = new Map();
globalThis.caches = { default: {
  put: async (k, r) => { store.set(k.url, await r.text()); },
  match: async k => (store.has(k.url) ? new Response(store.get(k.url)) : undefined) } };
let mode = "up", calls = [];
globalThis.fetch = async (u, o) => {
  calls.push(String(u));
  if (mode === "down") throw new Error("no answer");
  if (mode === "500") return new Response("{}", { status: 500 });
  if (mode === "baked") return /link_swaps/.test(String(u)) ? new Response(JSON.stringify({ swaps: { "11": ["weidian", 22] } })) : new Response("{}", { status: 503 });
  const b = JSON.parse(o.body || "{}");
  if (b.p_code === "BAD") return new Response(JSON.stringify({ message: "wrong code" }), { status: 400 });
  return new Response(JSON.stringify([{ ok: 1, u: String(u) }]), { status: 200 });
};
const { onRequestPost } = await import("../functions/api/partner-rpc.js");
const req = (body, qs = "", origin = "https://www.puroclassico.com") => ({ request: new Request("https://www.puroclassico.com/api/partner-rpc" + qs,
  { method: "POST", headers: { origin, "content-type": "application/json" }, body: JSON.stringify(body) }), env: {}, waitUntil: p => p });
let r = await onRequestPost(req({ fn: "partner_list", args: { p_code: "ABC" } }, "?offset=1000&limit=1000"));
assert.equal(r.status, 200); let d = await r.json(); assert.match(d[0].u, /rpc\/partner_list\?offset=1000&limit=1000$/);
await new Promise(r => setTimeout(r, 10));
mode = "down"; r = await onRequestPost(req({ fn: "partner_list", args: { p_code: "ABC" } }, "?offset=1000&limit=1000"));
assert.equal(r.status, 200); assert.equal(r.headers.get("x-pc-stale"), "1");
r = await onRequestPost(req({ fn: "partner_list", args: { p_code: "OTHER" } }));   // no copy: an empty list, marked stale
assert.equal(r.status, 200); assert.deepEqual(await r.json(), []); assert.equal(r.headers.get("x-pc-stale"), "1");
r = await onRequestPost(req({ fn: "partner_whoami", args: { p_code: "NEW" } })); assert.equal(r.status, 503);
calls = []; r = await onRequestPost(req({ fn: "partner_list", args: { p_code: "OTHER" } })); assert.equal(calls.length, 0);   // skipped while down
await new Promise(r => setTimeout(r, 5)); store.clear(); mode = "500"; calls = []; r = await onRequestPost(req({ fn: "approved_swaps", args: {} })); assert.equal(r.status, 503); assert.equal(calls.filter(u => /rpc/.test(u)).length, 2);
await new Promise(r => setTimeout(r, 5)); store.clear(); mode = "down"; calls = []; r = await onRequestPost(req({ fn: "partner_submit", args: { p_code: "ABC" } })); assert.equal(r.status, 503); assert.equal(calls.length, 1);
calls = []; r = await onRequestPost(req({ fn: "partner_submit", args: { p_code: "ABC" } })); assert.equal(r.status, 503); assert.equal(calls.length, 0);
// approved_swaps without the database and without a copy: the baked file
await new Promise(r => setTimeout(r, 5)); store.clear(); mode = "baked"; r = await onRequestPost(req({ fn: "approved_swaps", args: {} }));
assert.equal(r.status, 200); d = await r.json(); assert.deepEqual(d, [{ pid: "11", platform: "weidian", item_id: "22", status: "approved" }]);
await new Promise(r => setTimeout(r, 5)); store.clear(); mode = "up"; r = await onRequestPost(req({ fn: "partner_whoami", args: { p_code: "BAD" } })); assert.equal(r.status, 400); assert.match((await r.json()).message, /wrong code/);
r = await onRequestPost(req({ fn: "drop_everything", args: {} })); assert.equal(r.status, 400);
r = await onRequestPost(req({ fn: "partner_list", args: {} }, "", "https://evil.example")); assert.equal(r.status, 403);
r = await onRequestPost(req({ fn: "partner_list", args: {} }, "?offset=1;drop")); d = await r.json(); assert.match(d[0].u, /rpc\/partner_list$/);
console.log("partner-rpc: all pass");
