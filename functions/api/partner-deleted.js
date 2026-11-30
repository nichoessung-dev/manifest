/**
 * Cloudflare Pages Function: the finds taken off /partner with its Delete button (owner, 30 Nov 2026: "a subtle delete
 * button for every find, a deleted section where the most recent deleted finds show ... easy to undo").
 *   POST /api/partner-deleted  {"code": "<partner code>", "op": "list"}            -> {"ok": true, "items": [{"key", "at"}]} newest first
 *                              {"code": "<partner code>", "op": "del",  "key": id} -> {"ok": true, "at": "<iso>"}
 *                              {"code": "<partner code>", "op": "undo", "key": id} -> {"ok": true}
 * One list for the whole portal (a find the partner deletes is gone for the owner too, and the other way round). It only
 * changes /partner: the find stays on the site. The code must be a partner or owner code (partner_whoami, as the portal
 * signs in). Kept in Supabase storage, bucket "partner" (private, made on the first delete), one small object per find:
 * deleted/<find id> ({"by": "owner" | "partner"}); its updated_at is when it was deleted. One object per find, so two people deleting at once never
 * overwrite each other, and no database change is needed. Env: SUPABASE_SERVICE_KEY.
 */
const SUPA = "https://uptpghuduqjqmrxwatbm.supabase.co";
const ANON = "sb_publishable_qFcO570Cpl0_VWS6e_sAUg_noD-2XmY";   // the portal's own public key
const BUCKET = "partner", DIR = "deleted";
const ORIGIN = /^https:\/\/([a-z0-9-]+\.)*(puroclassico\.com|manifest-bq9\.pages\.dev)$/;
const KEY = /^[0-9A-Za-z_-]{1,40}$/;   // a find id, or the swap id of a Priority find that is not on the site yet
const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });

export async function onRequestPost({ request, env }) {
  const origin = request.headers.get("origin") || "";
  if (origin && !ORIGIN.test(origin)) return json({ ok: false, why: "origin" }, 403);
  if (!env.SUPABASE_SERVICE_KEY) return json({ ok: false, why: "not set up" }, 503);
  let b = {};
  try { b = (await request.json()) || {}; } catch (e) { /* no body */ }
  const code = String(b.code || "").trim().toUpperCase().slice(0, 64), op = String(b.op || ""), key = String(b.key || "");
  if (op === "selftest") return selftest(env);   // TEMPORARY (30 Nov 2026): one live check of the storage calls, removed after
  if (!/^[A-Z0-9_-]{3,64}$/.test(code)) return json({ ok: false, why: "code" }, 400);
  if (!["list", "del", "undo"].includes(op)) return json({ ok: false, why: "op" }, 400);
  if (op !== "list" && !KEY.test(key)) return json({ ok: false, why: "key" }, 400);
  const who = await fetch(SUPA + "/rest/v1/rpc/partner_whoami", {
    method: "POST", headers: { apikey: ANON, authorization: "Bearer " + ANON, "content-type": "application/json" },
    body: JSON.stringify({ p_code: code }) }).then(r => (r.ok ? r.json() : null)).catch(() => null);
  if (!Array.isArray(who) || !who.length) return json({ ok: false, why: "code" }, 403);
  const H = { authorization: "Bearer " + env.SUPABASE_SERVICE_KEY, apikey: env.SUPABASE_SERVICE_KEY };
  try {
    if (op === "list") return json({ ok: true, items: await list(H) });
    if (op === "del") return json({ ok: true, at: await del(H, key, who[0].role) });
    await fetch(`${SUPA}/storage/v1/object/${BUCKET}/${DIR}/${key}`, { method: "DELETE", headers: H });   // gone already is fine
    return json({ ok: true });
  } catch (e) {
    return json({ ok: false, why: String((e && e.message) || e).slice(0, 200) }, 502);
  }
}

const missing = (status, d) => status === 404 || /not found/i.test(String((d && (d.error || d.message)) || ""));

// every deleted find, newest first (the storage list goes by name, 1,000 a page; sorted here by when it was deleted)
async function list(H) {
  const out = [];
  for (let off = 0; off < 100000; off += 1000) {
    const r = await fetch(`${SUPA}/storage/v1/object/list/${BUCKET}`, { method: "POST", headers: { ...H, "content-type": "application/json" },
      body: JSON.stringify({ prefix: DIR + "/", limit: 1000, offset: off, sortBy: { column: "name", order: "asc" } }) });
    const d = await r.json().catch(() => null);
    if (!r.ok || !Array.isArray(d)) { if (missing(r.status, d)) return []; throw new Error("list " + r.status); }   // no bucket yet: nothing deleted
    for (const o of d) if (o && o.id && KEY.test(o.name || "")) out.push({ key: o.name, at: o.updated_at || o.created_at || "" });
    if (d.length < 1000) break;
  }
  return out.sort((a, b) => (b.at || "").localeCompare(a.at || ""));
}

// one object per find; deleting it again moves it to the top (upsert renews updated_at). The bucket is made on first use.
async function del(H, key, role) {
  const put = () => fetch(`${SUPA}/storage/v1/object/${BUCKET}/${DIR}/${key}`, { method: "POST",
    headers: { ...H, "content-type": "application/json", "x-upsert": "true" }, body: JSON.stringify({ by: role === "owner" ? "owner" : "partner" }) });
  let r = await put();
  if (!r.ok) {
    const d = await r.json().catch(() => null);
    if (!missing(r.status, d)) throw new Error("save " + r.status);
    const mk = await fetch(`${SUPA}/storage/v1/bucket`, { method: "POST", headers: { ...H, "content-type": "application/json" },
      body: JSON.stringify({ id: BUCKET, name: BUCKET, public: false }) });
    if (!mk.ok && mk.status !== 409) { const m = await mk.json().catch(() => null); if (!/exist/i.test(JSON.stringify(m || {}))) throw new Error("bucket " + mk.status); }
    r = await put();
    if (!r.ok) throw new Error("save " + r.status);
  }
  return new Date().toISOString();
}

// TEMPORARY: delete, list, undo and list again on the fixed key "__selftest" only (no code needed, nothing else touched)
async function selftest(env) {
  const H = { authorization: "Bearer " + env.SUPABASE_SERVICE_KEY, apikey: env.SUPABASE_SERVICE_KEY }, k = "__selftest", out = {};
  try {
    out.del = await del(H, k, "owner");
    out.after_del = (await list(H)).filter(x => x.key === k);
    const u = await fetch(`${SUPA}/storage/v1/object/${BUCKET}/${DIR}/${k}`, { method: "DELETE", headers: H });
    out.undo = u.status;
    out.after_undo = (await list(H)).filter(x => x.key === k);
    out.total = (await list(H)).length;
  } catch (e) { out.error = String((e && e.message) || e); }
  return json(out);
}
