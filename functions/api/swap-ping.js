/**
 * Cloudflare Pages Function: start the Swaps workflow right after a partner swap (owner, 29 Nov 2026: GitHub runs its
 * 15-minute schedule only a few times a day, so a swapped Priority find waited hours to go live; "lets do it").
 *   POST /api/swap-ping  {"code": "<partner code>"}  -> {"ok": true, "started": true | false, "why": "..."}
 * /partner calls it after a swap and after an undo. The code must be a partner or owner code (partner_whoami, the same
 * database function the portal signs in with). GitHub keeps one waiting run behind a running one (the workflow's
 * concurrency group) and drops older waiting ones, so a burst of swaps costs at most two runs; a start within 10 s of the
 * last one is skipped (a double click), the run it started picks that swap up too.
 * Env: GH_DISPATCH_TOKEN, a fine-grained GitHub token with Actions read and write on nichoessung-dev/manifest only.
 * Without it the answer is {"ok": true, "started": false, "why": "not set up"} and the portal says "soon".
 */
const SUPA = "https://uptpghuduqjqmrxwatbm.supabase.co";
const ANON = "sb_publishable_qFcO570Cpl0_VWS6e_sAUg_noD-2XmY";   // the portal's own public key
const REPO = "nichoessung-dev/manifest", WORKFLOW = "swaps.yml";
const ORIGIN = /^https:\/\/([a-z0-9-]+\.)*(puroclassico\.com|manifest-bq9\.pages\.dev)$/;
const GAP = 10;   // seconds
const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });

export async function onRequestPost({ request, env }) {
  const origin = request.headers.get("origin") || "";
  if (origin && !ORIGIN.test(origin)) return json({ ok: false, why: "origin" }, 403);
  if (!env.GH_DISPATCH_TOKEN) return json({ ok: true, started: false, why: "not set up" });
  let code = "";
  try { code = String((await request.json()).code || "").trim().toUpperCase().slice(0, 64); } catch (e) { /* no body */ }
  if (!/^[A-Z0-9_-]{3,64}$/.test(code)) return json({ ok: false, why: "code" }, 400);
  const who = await fetch(SUPA + "/rest/v1/rpc/partner_whoami", {
    method: "POST", headers: { apikey: ANON, authorization: "Bearer " + ANON, "content-type": "application/json" },
    body: JSON.stringify({ p_code: code }) }).then(r => (r.ok ? r.json() : null)).catch(() => null);
  if (!Array.isArray(who) || !who.length) return json({ ok: false, why: "code" }, 403);
  const mark = new Request("https://swap-ping.internal/last", { method: "GET" });
  try { if (await caches.default.match(mark)) return json({ ok: true, started: true, why: "a run was started seconds ago" }); } catch (e) { /* no cache */ }
  const r = await fetch(`https://api.github.com/repos/${REPO}/actions/workflows/${WORKFLOW}/dispatches`, {
    method: "POST",
    headers: { authorization: "Bearer " + env.GH_DISPATCH_TOKEN, accept: "application/vnd.github+json", "x-github-api-version": "2022-11-28",
      "user-agent": "puroclassico-swap-ping", "content-type": "application/json" },
    body: JSON.stringify({ ref: "main" }) });
  if (r.status !== 204) return json({ ok: false, started: false, why: "github " + r.status }, 502);
  try { await caches.default.put(mark, new Response("1", { headers: { "cache-control": "max-age=" + GAP } })); } catch (e) { /* no cache */ }
  return json({ ok: true, started: true });
}
