// Niche site sign-in codes (1 Dec 2026, owner: "we need a custom signup process, custom mail system"; Old Money Sheet
// first). POST /api/niche-auth {email, optin} from a niche site's own pages: a sign-in code by email, in the site's look
// and from the site's own domain, instead of Supabase's own sign-in email (which is Puro Classico's and links back to
// puroclassico.com). The same flow, limits and protections as functions/api/archive-auth.js (Wishifinds), for every
// site in functions/_lib/niche_hosts.js that has `mail`: the site is picked by the host the request came to.
// The visitor types the code on the site (or taps the email's button, which opens the site with the code in the
// address fragment, #afx-otp=<code>&e=<address>) and the app signs in with supabase.auth.verifyOtp({type: "email"}).
// The account is Supabase Auth (the same project as Puro Classico): a new address gets a new, unconfirmed user here,
// confirmed by the code; an existing one (a Puro Classico or Wishifinds member) signs in with the same login. The site's
// member row (<key>_members, scripts/<key>_accounts.sql) is written by the app at sign-in, so its list stays apart.
// Env (Cloudflare Pages): SUPABASE_SERVICE_KEY, and per site <KEY>_PLUNK_API_KEY (the site's own Plunk project;
// without it: 503 and the site shows no sign-in) and <KEY>_FROM (default: mail.from in niche_hosts.js, its domain
// verified in that project). Old Money Sheet: OLDMONEY_PLUNK_API_KEY, OLDMONEY_FROM (hello@oldmoneysheet.com).
// Limits: 6 codes per network address in 10 minutes and 3 per email address in 15 minutes (a 429 says so). The answer
// never says whether an address has an account. Since 4 Dec 2026 an IPv6 address counts by its /64 (one line could
// rotate through its addresses and mail codes to a list of strangers), and a site sends at most DAY codes a day per
// data centre: a brake far above a normal day, as every code is an email from the site's own domain.
import { NICHE_HOSTS, nicheMail, nicheVar, nicheHome } from "../_lib/niche_hosts.js";
import { netKey } from "../_lib/guard.js";
const DAY = 3000;
const SUPA = "https://uptpghuduqjqmrxwatbm.supabase.co";
const PLUNK = "https://next-api.useplunk.com/v1/send";
const EMAIL = /^[^\s@<>()[\]\\,;:"]{1,64}@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/i;
const J = { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" };
const json = (status, body) => new Response(JSON.stringify(body), { status, headers: J });
const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

// key: the site's key ("oldmoney"). True when the site can send its codes.
export const ready = (env, key) => {
  const s = NICHE_HOSTS.find(x => x.mail && x.key === key);
  return !!(s && env && env.SUPABASE_SERVICE_KEY && nicheVar(env, s, "PLUNK_API_KEY"));
};

// Counters in the edge cache (per data centre) plus this isolate's own memory: good enough to stop a script.
const seen = new Map();
async function over(kind, key, limit, windowMs) {
  const now = Date.now(), slot = Math.floor(now / windowMs), id = kind + ":" + key + ":" + slot;
  if (seen.size > 5000) seen.clear();
  let n = (seen.get(id) || 0) + 1; seen.set(id, n);
  try {
    const h = [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(id)))].slice(0, 10).map(b => b.toString(16).padStart(2, "0")).join("");
    const c = caches.default, req = new Request("https://niche-auth-rl.internal/" + h);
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

// Each site's look in the code email (the same colours as its pages, functions/_lib/niche.js, and as its other emails,
// scripts/niche_mailer.py). Old Money Sheet: cream paper, navy ink, the name in a serif, square corners, one button.
const SANS = "Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif";
const LOOKS = {
  oldmoney: { bg: "#FAF7F0", card: "#FFFDF8", ink: "#14213D", mut: "#6A6558", line: "#E4DCCB", btnInk: "#FAF7F0",
    dark: { bg: "#0F1726", card: "#172236", ink: "#F3EBDB", mut: "#A9AFBD", line: "#2A364D", btnInk: "#0F1726" },
    serif: "'Instrument Serif',Georgia,'Times New Roman',serif", weight: 400,
    font: "https://fonts.googleapis.com/css2?family=Instrument+Serif&amp;display=swap" },
  // Haul Helper: white and ink, Inter, round corners, the extension's blue button (in light and dark)
  repsheet: { bg: "#FFFFFF", card: "#F5F5F7", ink: "#111113", mut: "#6B6B70", line: "#E5E5EA", btnInk: "#FFFFFF", btn: "#0071E3", r: 14, rb: 999,
    dark: { bg: "#0B0B0C", card: "#1C1C1E", ink: "#F5F5F7", mut: "#A1A1A6", line: "#2C2C2E", btnInk: "#FFFFFF", btn: "#0071E3" },
    serif: SANS, weight: 600, font: "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&amp;display=swap" },
  // Bob Grisch: the same shapes in white and ink, no blue
  bob: { bg: "#FFFFFF", card: "#F5F5F7", ink: "#111113", mut: "#6B6B70", line: "#E5E5EA", btnInk: "#FFFFFF", r: 14, rb: 999,
    dark: { bg: "#0B0B0C", card: "#1C1C1E", ink: "#F5F5F7", mut: "#A1A1A6", line: "#2C2C2E", btnInk: "#0B0B0C" },
    serif: SANS, weight: 600, font: "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&amp;display=swap" },
};
const lookOf = site => LOOKS[site.key] || LOOKS.oldmoney;

// The code email: the site's name, the code large, one button. `host` is the address the visitor types the code on.
export function codeEmail(site, code, link, host) {
  const L = lookOf(site), D = L.dark, name = esc(site.mail.name);
  const head = `font-family:${L.serif};font-weight:${L.weight};color:${L.ink};`;
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark"><meta name="supported-color-schemes" content="light dark"><title>${name}</title>
<link href="${L.font}" rel="stylesheet">
<style>@media (prefers-color-scheme:dark){.bg{background:${D.bg}!important}.ink{color:${D.ink}!important}.mut{color:${D.mut}!important}.rule{background:${D.line}!important}.box{background:${D.card}!important;border-color:${D.line}!important}.btn{background:${D.btn || D.ink}!important}.btn a{color:${D.btnInk}!important}}</style></head>
<body class="bg" style="margin:0;padding:0;background:${L.bg};">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">Your code is ${esc(code)}. It expires soon.</div>
<table role="presentation" class="bg" width="100%" cellpadding="0" cellspacing="0" bgcolor="${L.bg}" style="background:${L.bg};"><tr><td align="center" style="padding:36px 16px 44px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;">
<tr><td class="ink" align="center" style="padding:0 0 20px;${head}font-size:26px;line-height:30px;text-align:center;">${name}</td></tr>
<tr><td class="rule" height="1" style="height:1px;line-height:1px;font-size:1px;background:${L.line};">&nbsp;</td></tr>
<tr><td class="ink" style="padding:34px 0 12px;${head}font-size:34px;line-height:40px;">Your sign-in code</td></tr>
<tr><td class="mut" style="padding:0 0 24px;font-family:${SANS};font-size:16px;line-height:25px;color:${L.mut};">Type it on ${esc(host)} to sign in, or tap the button on this device.</td></tr>
<tr><td style="padding:0 0 26px;"><table role="presentation" cellpadding="0" cellspacing="0"><tr><td class="box ink" style="padding:16px 26px;border:1px solid ${L.line};border-radius:${L.r || 2}px;background:${L.card};font-family:'SFMono-Regular',Menlo,Consolas,monospace;font-size:32px;line-height:36px;font-weight:700;letter-spacing:.28em;color:${L.ink};">${esc(code)}</td></tr></table></td></tr>
<tr><td style="padding:0 0 30px;"><table role="presentation" cellpadding="0" cellspacing="0"><tr><td class="btn" bgcolor="${L.btn || L.ink}" style="border-radius:${L.rb || 2}px;background:${L.btn || L.ink};"><a href="${esc(link)}" style="display:inline-block;padding:15px 30px;font-family:${SANS};font-size:15px;line-height:18px;font-weight:500;color:${L.btnInk};text-decoration:none;">Sign in</a></td></tr></table></td></tr>
<tr><td class="mut" style="padding:0;font-family:${SANS};font-size:13px;line-height:20px;color:${L.mut};">The code expires soon. If you didn't ask for it, ignore this email: nobody can sign in without it.</td></tr>
<tr><td class="mut" style="padding:28px 0 0;font-family:${SANS};font-size:12px;line-height:18px;color:${L.mut};">&copy; ${name}</td></tr>
</table></td></tr></table></body></html>`;
}

export async function onRequestGet({ request, env }) {
  const site = nicheMail(new URL(request.url).hostname);
  return json(200, { email: !!site && ready(env, site.key) });
}

export async function onRequestPost(context) {
  const { request, env } = context;
  const url = new URL(request.url), site = nicheMail(url.hostname);
  if (!site) return json(403, { error: "forbidden" });   // not one of the sites with a list of their own
  if (!ready(env, site.key)) return json(503, { error: "Email sign-in is not set up yet." });
  let origin = "";
  try { origin = new URL(request.headers.get("origin") || "").hostname; } catch (e) {}
  if (nicheMail(origin) !== site) return json(403, { error: "forbidden" });   // only from the site's own pages
  let body = null;
  try { const t = await request.text(); if (t.length > 2000) return json(413, { error: "too large" }); body = JSON.parse(t); } catch (e) {}
  const email = String(body && body.email || "").trim().toLowerCase();
  if (email.length > 254 || !EMAIL.test(email)) return json(400, { error: "That email doesn't look right." });
  const ip = netKey(request.headers.get("cf-connecting-ip") || "");
  if ((ip && await over(site.key + ":ip", ip, 6, 600000)) || await over(site.key + ":em", email, 3, 900000) || await over(site.key + ":day", "all", DAY, 86400000))
    return json(429, { error: "Too many codes. Wait a few minutes, then try again." });
  // a new address becomes an unconfirmed user (the code confirms it); an existing one is left as it is (422)
  try { await admin(env, "users", { email, email_confirm: false, user_metadata: { marketing_opt_in: !!(body && body.optin), joined_on: site.bare } }); } catch (e) {}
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
  // the button opens the host the visitor is on (the preview, or the site's one address)
  const home = nicheHome(site, url);
  const link = `${home}/#afx-otp=${code}&e=${encodeURIComponent(email)}`;
  const from = nicheVar(env, site, "FROM") || site.mail.from;
  let sent = false;
  try {
    const r = await fetch(PLUNK, { method: "POST", headers: { Authorization: "Bearer " + nicheVar(env, site, "PLUNK_API_KEY"), "Content-Type": "application/json" },
      body: JSON.stringify({ to: email, subject: `Your ${site.mail.name} code: ${code}`, body: codeEmail(site, code, link, new URL(home).hostname.replace(/^www\./, "")),
        from: { name: site.mail.name, email: from } }) });
    sent = r.ok;
    if (!r.ok) {
      const t = await r.text();
      let d = null; try { d = JSON.parse(t); } catch (e) {}
      const e = d && (d.error || d);
      why = `plunk ${r.status}: ${String((e && (e.message || e.code)) || t).slice(0, 140)}`;
      console.error("niche-auth:", site.key, why);
    }
  } catch (e) { why = "plunk: no answer"; }
  if (!sent) return json(503, { error: "We couldn't send the email just now. Try again in a minute.", why });
  return json(200, { ok: true, len: code.length });   // the code's length (the Supabase project's setting): the form waits for all of it
}

export async function onRequest() { return json(405, { error: "POST an email" }); }
