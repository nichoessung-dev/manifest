// Archive Finds sign-in codes (29 Nov 2026). POST /api/archive-auth {email, optin} from www.archive-finds.com: a 6-digit
// code by email, in his look and from his domain, instead of Supabase's own sign-in email (which is Puro Classico's and
// links back to puroclassico.com). The visitor types the code on his site (or taps the email's button, which opens his
// site with the code in the address fragment) and the app signs in with supabase.auth.verifyOtp({type: "email"}).
// The account is Supabase Auth (the same project as Puro Classico): a new address gets a new, unconfirmed user here,
// confirmed by the code; an existing one (a Puro Classico member) signs in with the same login. His member row
// (archive_members) is written by the app at sign-in, so his list stays apart from Puro Classico's.
// Env (Cloudflare Pages): SUPABASE_SERVICE_KEY, ARCHIVE_PLUNK_API_KEY (his Plunk project; without it: 503 and the site
// shows no email sign-in), ARCHIVE_FROM (default hello@archive-finds.com, its domain verified in that project).
// Limits: 6 codes per network address in 10 minutes and 3 per email address in 15 minutes (a 429 says so). The answer
// never says whether an address has an account.
import { SITE_NAME } from "../_lib/archive.js";   // his site's name (Wishifinds, owner 29 Nov 2026)
import { netKey } from "../_lib/guard.js";
const DAY = 3000;   // codes a day per data centre: a brake far above a normal day
const SUPA = "https://uptpghuduqjqmrxwatbm.supabase.co";
const PLUNK = "https://next-api.useplunk.com/v1/send";
const SITE = "https://www.archive-finds.com";
const HOSTS = /^(www\.)?archive-finds\.com$|^archive\.manifest-bq9\.pages\.dev$/i;
const EMAIL = /^[^\s@<>()[\]\\,;:"]{1,64}@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/i;
const J = { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" };
const json = (status, body) => new Response(JSON.stringify(body), { status, headers: J });
const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

export const ready = env => !!(env && env.SUPABASE_SERVICE_KEY && env.ARCHIVE_PLUNK_API_KEY);

// Counters in the edge cache (per data centre) plus this isolate's own memory: good enough to stop a script.
const seen = new Map();
async function over(kind, key, limit, windowMs) {
  const now = Date.now(), slot = Math.floor(now / windowMs), id = kind + ":" + key + ":" + slot;
  if (seen.size > 5000) seen.clear();
  let n = (seen.get(id) || 0) + 1; seen.set(id, n);
  try {
    const h = [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(id)))].slice(0, 10).map(b => b.toString(16).padStart(2, "0")).join("");
    const c = caches.default, req = new Request("https://archive-auth-rl.internal/" + h);
    const hit = await c.match(req);
    const v = (hit ? parseInt(await hit.text(), 10) || 0 : 0) + 1;
    await c.put(req, new Response(String(v), { headers: { "cache-control": "max-age=" + Math.ceil(windowMs / 1000) } }));
    n = Math.max(n, v);
  } catch (e) {}
  return n > limit;
}

function admin(env, path, body) {
  return fetch(SUPA + "/auth/v1/admin/" + path, { method: "POST", body: JSON.stringify(body),
    headers: { apikey: env.SUPABASE_SERVICE_KEY, Authorization: "Bearer " + env.SUPABASE_SERVICE_KEY, "Content-Type": "application/json" } });
}

// The code email: his cream and bottle green, Playfair heading, the code large, one button.
export function codeEmail(code, link) {
  const SERIF = "'Playfair Display',Georgia,'Times New Roman',serif", SANS = "Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif";
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark"><meta name="supported-color-schemes" content="light dark"><title>${SITE_NAME}</title>
<link href="https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,600;1,600&amp;display=swap" rel="stylesheet">
<style>@media (prefers-color-scheme:dark){.bg{background:#052419!important}.ink{color:#F1DFC1!important}.mut{color:#B9AB8F!important}.box{background:#0A2E21!important;border-color:#3A5A4B!important}.btn{background:#F1DFC1!important}.btn a{color:#052419!important}}</style></head>
<body class="bg" style="margin:0;padding:0;background:#F6EEDF;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">Your code is ${esc(code)}. It expires soon.</div>
<table role="presentation" class="bg" width="100%" cellpadding="0" cellspacing="0" bgcolor="#F6EEDF" style="background:#F6EEDF;"><tr><td align="center" style="padding:32px 16px 40px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;">
<tr><td class="ink" style="padding:0 0 28px;font-family:${SERIF};font-size:22px;line-height:26px;font-weight:600;color:#052419;">Archive <em style="font-style:italic;">Finds</em></td></tr>
<tr><td class="ink" style="padding:0 0 12px;font-family:${SERIF};font-size:30px;line-height:36px;font-weight:600;color:#052419;">Your sign-in <em style="font-style:italic;">code</em></td></tr>
<tr><td class="mut" style="padding:0 0 22px;font-family:${SANS};font-size:16px;line-height:24px;color:#56655C;">Type it on archive-finds.com to sign in, or tap the button on this device.</td></tr>
<tr><td style="padding:0 0 24px;"><table role="presentation" cellpadding="0" cellspacing="0"><tr><td class="box ink" style="padding:16px 26px;border:1px solid #E4D6BC;border-radius:3px;background:#FFFBF2;font-family:'SFMono-Regular',Menlo,Consolas,monospace;font-size:32px;line-height:36px;font-weight:700;letter-spacing:.28em;color:#052419;">${esc(code)}</td></tr></table></td></tr>
<tr><td style="padding:0 0 28px;"><table role="presentation" cellpadding="0" cellspacing="0"><tr><td class="btn" bgcolor="#052419" style="border-radius:3px;background:#052419;"><a href="${esc(link)}" style="display:inline-block;padding:15px 28px;font-family:${SANS};font-size:15px;line-height:18px;font-weight:600;color:#F1DFC1;text-decoration:none;">Sign in</a></td></tr></table></td></tr>
<tr><td class="mut" style="padding:0;font-family:${SANS};font-size:13px;line-height:20px;color:#56655C;">The code expires soon. If you didn't ask for it, ignore this email: nobody can sign in without it.</td></tr>
<tr><td class="mut" style="padding:28px 0 0;font-family:${SANS};font-size:12px;line-height:18px;color:#56655C;">&copy; ${SITE_NAME}</td></tr>
</table></td></tr></table></body></html>`;
}

export async function onRequestGet({ env }) {
  return json(200, { email: ready(env) });
}

export async function onRequestPost(context) {
  const { request, env } = context;
  if (!ready(env)) return json(503, { error: "Email sign-in is not set up yet." });
  let origin = "";
  try { origin = new URL(request.headers.get("origin") || "").hostname; } catch (e) {}
  if (!HOSTS.test(origin) || !HOSTS.test(new URL(request.url).hostname)) return json(403, { error: "forbidden" });
  let body = null;
  try { const t = await request.text(); if (t.length > 2000) return json(413, { error: "too large" }); body = JSON.parse(t); } catch (e) {}
  const email = String(body && body.email || "").trim().toLowerCase();
  if (email.length > 254 || !EMAIL.test(email)) return json(400, { error: "That email doesn't look right." });
  // (4 Dec 2026: an IPv6 address counts by its /64, and at most DAY codes a day per data centre, as in niche-auth.js)
  const ip = netKey(request.headers.get("cf-connecting-ip") || "");
  if ((ip && await over("ip", ip, 6, 600000)) || await over("em", email, 3, 900000) || await over("day", "all", DAY, 86400000))
    return json(429, { error: "Too many codes. Wait a few minutes, then try again." });
  // a new address becomes an unconfirmed user (the code confirms it); an existing one is left as it is (422)
  try { await admin(env, "users", { email, email_confirm: false, user_metadata: { marketing_opt_in: !!(body && body.optin), joined_on: "archive-finds.com" } }); } catch (e) {}
  // (a 502 from a Function is shown as Cloudflare's own "error code: 502" page, so these failures answer 503 with a
  // short reason: no keys or addresses in it)
  let code = "", why = "";
  try {
    const r = await admin(env, "generate_link", { type: "magiclink", email });
    const t = await r.text();
    let d = null; try { d = JSON.parse(t); } catch (e) {}
    code = String((d && ((d.properties && d.properties.email_otp) || d.email_otp)) || "");
    if (!r.ok) why = `auth ${r.status}: ${String((d && (d.msg || d.message || d.error_description || d.error)) || t).slice(0, 120)}`;
  } catch (e) { why = "auth: no answer"; }
  if (!/^\d{6,10}$/.test(code)) return json(503, { error: "We couldn't make a code just now. Try again in a minute.", why: why || "auth: no code in the answer" });
  const link = `${SITE}/#afx-otp=${code}&e=${encodeURIComponent(email)}`;
  const from = (env.ARCHIVE_FROM || "hello@archive-finds.com").trim();
  let sent = false;
  try {
    const r = await fetch(PLUNK, { method: "POST", headers: { Authorization: "Bearer " + env.ARCHIVE_PLUNK_API_KEY, "Content-Type": "application/json" },
      body: JSON.stringify({ to: email, subject: `Your ${SITE_NAME} code: ${code}`, body: codeEmail(code, link), from: { name: SITE_NAME, email: from } }) });
    sent = r.ok;
    if (!r.ok) {
      const t = await r.text();
      let d = null; try { d = JSON.parse(t); } catch (e) {}
      const e = d && (d.error || d);
      why = `plunk ${r.status}: ${String((e && (e.message || e.code)) || t).slice(0, 140)}`;
      console.error("archive-auth:", why);
    }
  } catch (e) { why = "plunk: no answer"; }
  if (!sent) return json(503, { error: "We couldn't send the email just now. Try again in a minute.", why });
  return json(200, { ok: true, len: code.length });   // the code's length (the Supabase project's setting, 8 here): the form waits for all of it
}

export async function onRequest() { return json(405, { error: "POST an email" }); }
