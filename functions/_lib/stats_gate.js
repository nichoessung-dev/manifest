// /stats behind a code (owner, 2 Dec 2026: "make /stats hidden behind a code ... on my website only (puroclassico.com)").
// The code is the Cloudflare Pages secret STATS_CODE, never in this public repository. The right code sets an HttpOnly
// cookie for 30 days (pc_st: an HMAC of a fixed text under the code, so a new code signs everyone out); 8 wrong codes from
// one network in 15 minutes lock the form for the rest of those 15 minutes. Without STATS_CODE the page stays locked.
// His site's /stats (archive-stats.html) and the niche sites are not gated here (the middleware calls this for
// puroclassico.com and its previews only).
const COOKIE = "pc_st", TRIES = 8, WINDOW = 900, enc = new TextEncoder();

async function mac(key, msg) {
  const k = await crypto.subtle.importKey("raw", enc.encode(key), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return [...new Uint8Array(await crypto.subtle.sign("HMAC", k, enc.encode(msg)))].map(b => b.toString(16).padStart(2, "0")).join("");
}
const token = code => mac(code, "puroclassico-stats-v1");
const cookieOf = req => { const m = (req.headers.get("cookie") || "").match(/(?:^|;\s*)pc_st=([0-9a-f]{64})/); return m ? m[1] : ""; };

function form(msg, status) {
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow"><title>Stats</title><style>
:root{--bg:#f6f6f4;--card:#fff;--ink:#0a0a0a;--mut:#6b6b6b;--line:#e4e4e0;--bad:#b42318}
@media (prefers-color-scheme:dark){:root{--bg:#0b0b0c;--card:#161618;--ink:#f4f4f2;--mut:#9a9a9a;--line:#2a2a2d;--bad:#f97066}}
*{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;background:var(--bg);color:var(--ink);font:16px/1.5 system-ui,-apple-system,"Segoe UI",Inter,sans-serif;padding:16px}
form{width:100%;max-width:340px;background:var(--card);border:1px solid var(--line);border-radius:16px;padding:28px 24px}
h1{margin:0 0 4px;font-size:22px;font-weight:650;letter-spacing:-.01em}p{margin:0 0 18px;color:var(--mut);font-size:14px}
input{width:100%;height:48px;border:1px solid var(--line);border-radius:12px;background:transparent;color:var(--ink);font-size:20px;letter-spacing:.3em;text-align:center;outline:none}
input:focus{border-color:var(--ink)}button{margin-top:12px;width:100%;height:46px;border:0;border-radius:12px;background:var(--ink);color:var(--card);font-size:15px;font-weight:600;cursor:pointer}
.bad{margin:10px 0 0;color:var(--bad);font-size:14px;text-align:center}</style></head><body>
<form method="post" action="/stats"><h1>Stats</h1><p>Enter the code to see the numbers.</p>
<input name="code" type="password" inputmode="numeric" autocomplete="current-password" aria-label="Code" required autofocus>
<button type="submit">Open</button>${msg ? `<div class="bad" role="alert">${msg}</div>` : ""}</form></body></html>`;
  return new Response(html, { status, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "x-robots-tag": "noindex, nofollow" } });
}

// null: signed in, the page is served as before; else the code form, or the answer to a POST of the code
export async function statsGate(ctx) {
  const req = ctx.request, code = ctx.env.STATS_CODE ? String(ctx.env.STATS_CODE) : "";
  if (req.method === "POST") {
    let given = "";
    try { given = String((await req.formData()).get("code") || "").trim().slice(0, 64); } catch (e) { /* no form */ }
    const ip = req.headers.get("cf-connecting-ip") || "x", slot = Math.floor(Date.now() / 1000 / WINDOW);
    const key = new Request("https://stats-gate.internal/t/" + (await mac("pc-stats-ip", ip)).slice(0, 24) + "/" + slot, { method: "GET" });
    let n = 0;
    try { const hit = await caches.default.match(key); if (hit) n = parseInt(await hit.text(), 10) || 0; } catch (e) { /* no cache */ }
    if (n >= TRIES) return form("Too many tries. Try again in 15 minutes.", 429);
    if (code && given && (await mac("pc-stats-cmp", given)) === (await mac("pc-stats-cmp", code))) {
      return new Response(null, { status: 303, headers: { location: "/stats", "cache-control": "no-store",
        "set-cookie": `${COOKIE}=${await token(code)}; Path=/; Max-Age=2592000; HttpOnly; Secure; SameSite=Lax` } });
    }
    try { await caches.default.put(key, new Response(String(n + 1), { headers: { "cache-control": "max-age=" + WINDOW } })); } catch (e) { /* no cache */ }
    return form("That code is not right.", 401);
  }
  if (code && cookieOf(req) === (await token(code))) return null;
  return form("", 401);
}
