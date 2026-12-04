/**
 * Cloudflare Pages Function: a sign-up that still works while Supabase is down (owner, 4 Dec 2026: "build it", after the
 * database stopped answering for hours and every sign-up in that time was lost).
 *   POST /api/signup-backup  {"email": "...", "optin": true|false|undefined}
 *     -> {"ok": true, "sent": true}     Supabase answered from here: the sign-in email is on its way
 *     -> {"ok": true, "queued": true}   Supabase is down: the sign-up waits in a GitHub job and is sent when it is back
 *     -> {"ok": false, "why": "..."}     a bad address, too many tries, or the backup could not be started
 * The page calls this only after its own call to Supabase failed (time-out, network error or 5xx). Here Supabase gets one
 * more try (from Cloudflare, which also helps visitors in China); when that fails too, the sign-up is encrypted
 * (AES-GCM, key from UNSUB_SECRET, which the GitHub job has as well) and handed to the workflow signup-backup.yml through
 * GH_DISPATCH_TOKEN. The job waits for Supabase and then asks it for the same sign-in email the page would have
 * (scripts/signup_backup.py). Nothing is stored in this repository; the address is never in a log.
 */
import { netKey } from "../_lib/guard.js";
const SUPA = "https://uptpghuduqjqmrxwatbm.supabase.co";
const ANON = "sb_publishable_qFcO570Cpl0_VWS6e_sAUg_noD-2XmY";   // the site's public key (also in index.html)
const REPO = "nichoessung-dev/manifest", WORKFLOW = "signup-backup.yml";
const ORIGIN = /^https:\/\/(www\.)?puroclassico\.com$|^https:\/\/([a-z0-9-]+\.)?manifest-bq9\.pages\.dev$|^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;
const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,190}\.[a-z]{2,24}$/i;
const PER_HOUR = 6;   // sign-ups from one network address in an hour (an IPv6 address counts by its /64)
// 4 Dec 2026 (security pass): every sign-up kept here becomes a GitHub job that can wait for hours, so a script must not
// be able to queue them without end: at most PER_EMAIL a day for one address and ALL_HOUR an hour for everyone together
// (per data centre; far above a real hour of sign-ups).
const PER_EMAIL = 3, ALL_HOUR = 150;
const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });

const b64u = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
async function sha(s) { return crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)); }

export async function encrypt(secret, obj) {
  const key = await crypto.subtle.importKey("raw", await sha("signup-backup:" + secret), "AES-GCM", false, ["encrypt"]);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode(JSON.stringify(obj)));
  const out = new Uint8Array(12 + ct.byteLength); out.set(iv, 0); out.set(new Uint8Array(ct), 12);
  return b64u(out);
}

// one sign-in email from Supabase: "sent", "rate" (Supabase said too many), "bad" (it refused the address) or "down"
export async function otp(email, optin, redirect, ms = 8000) {
  const body = { email, create_user: true };
  if (typeof optin === "boolean") body.data = { marketing_opt_in: optin };
  try {
    const r = await fetch(`${SUPA}/auth/v1/otp?redirect_to=${encodeURIComponent(redirect)}`, {
      method: "POST", signal: AbortSignal.timeout(ms),
      headers: { apikey: ANON, authorization: "Bearer " + ANON, "content-type": "application/json" }, body: JSON.stringify(body) });
    if (r.ok) return "sent";
    if (r.status === 429) return "rate";
    if (r.status >= 400 && r.status < 500) return "bad";
    return "down";
  } catch (e) { return "down"; }
}

async function tooMany(what, limit = PER_HOUR, seconds = 3600) {
  const key = new Request("https://signup-backup.internal/ip/" + b64u(await sha("ip:" + what)), { method: "GET" });
  const hit = await caches.default.match(key).catch(() => null), n = hit ? +(await hit.text()) || 0 : 0;
  if (n >= limit) return true;
  await caches.default.put(key, new Response(String(n + 1), { headers: { "cache-control": "public, max-age=" + seconds } })).catch(() => {});
  return false;
}

export async function onRequestPost({ request, env }) {
  const origin = request.headers.get("origin") || "";
  if (!ORIGIN.test(origin)) return json({ ok: false, why: "origin" }, 403);
  let b = {};
  try { b = (await request.json()) || {}; } catch (e) { return json({ ok: false, why: "bad request" }, 400); }
  const email = String(b.email || "").trim().toLowerCase();
  if (email.length > 254 || !EMAIL.test(email)) return json({ ok: false, why: "email" }, 400);
  const optin = typeof b.optin === "boolean" ? b.optin : undefined;
  if (await tooMany(netKey(request.headers.get("cf-connecting-ip") || "") || "?")) return json({ ok: false, why: "rate" }, 429);
  const redirect = /^https:\/\/(www\.)?puroclassico\.com$/.test(origin) ? "https://www.puroclassico.com" : origin;

  const r = await otp(email, optin, redirect);
  if (r === "sent") return json({ ok: true, sent: true });
  if (r === "rate") return json({ ok: false, why: "rate" }, 429);
  if (r === "bad") return json({ ok: false, why: "email" }, 400);

  if (!env.GH_DISPATCH_TOKEN || !env.UNSUB_SECRET) return json({ ok: false, why: "not set up" }, 503);
  if (await tooMany("em:" + email, PER_EMAIL, 86400) || await tooMany("all", ALL_HOUR, 3600)) return json({ ok: false, why: "rate" }, 429);
  const blob = await encrypt(env.UNSUB_SECRET, { e: email, o: optin, r: redirect, t: Date.now() });
  try {
    const d = await fetch(`https://api.github.com/repos/${REPO}/actions/workflows/${WORKFLOW}/dispatches`, {
      method: "POST", signal: AbortSignal.timeout(10000),
      headers: { authorization: "Bearer " + env.GH_DISPATCH_TOKEN, accept: "application/vnd.github+json", "x-github-api-version": "2022-11-28",
        "user-agent": "puroclassico-signup-backup", "content-type": "application/json" },
      body: JSON.stringify({ ref: "main", inputs: { blob, tries: "0" } }) });
    if (d.status === 204) return json({ ok: true, queued: true });
    return json({ ok: false, why: "backup " + d.status }, 503);
  } catch (e) {
    return json({ ok: false, why: "backup" }, 503);
  }
}

export function onRequestGet() { return json({ ok: false, why: "POST only" }, 405); }
