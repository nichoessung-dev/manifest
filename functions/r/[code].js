// Referral link: /r/<code> -> sets a 30-day pc_ref cookie, counts the click, redirects home (a creator code: their page).
// Env (Cloudflare Pages > Settings > Environment variables): SUPABASE_SERVICE_KEY
const SUPA = "https://uptpghuduqjqmrxwatbm.supabase.co";
// Creator links (owner, 29 Nov 2026, paying TikTok creators per sign-up and per view): a creator's code lands on the page
// that fits their videos and carries the code as the visit's campaign (utm_campaign), so /stats counts that creator's
// visits and Buy clicks. Every other code (members' own referral links) lands home as before.
const CREATORS = { grishism: "/grisch-spreadsheet" };
export async function onRequestGet(context){
  const { params, request, env } = context;
  const raw = (params.code || "").toString().toLowerCase();
  const code = raw.replace(/[^a-z0-9_-]/g, "").slice(0, 24);
  const origin = new URL(request.url).origin;
  const land = CREATORS[code];
  const headers = new Headers({ "Location": origin + (land || "/") + "?ref=" + encodeURIComponent(code) + (land ? "&utm_campaign=" + encodeURIComponent(code) : "") });
  if (code && code.length >= 3) {
    headers.append("Set-Cookie",
      `pc_ref=${code}; Path=/; Max-Age=2592000; SameSite=Lax; Secure`);
    // best-effort click count (never blocks the redirect)
    try {
      if (env && env.SUPABASE_SERVICE_KEY) {
        context.waitUntil(fetch(`${SUPA}/rest/v1/rpc/bump_referral_click`, {
          method: "POST",
          headers: { apikey: env.SUPABASE_SERVICE_KEY, Authorization: "Bearer " + env.SUPABASE_SERVICE_KEY, "Content-Type": "application/json" },
          body: JSON.stringify({ p_code: code })
        }).catch(()=>{}));
      }
    } catch(e){}
  }
  return new Response(null, { status: 302, headers });
}

// HEAD (link previews, crawlers): same redirect + cookie, but don't count it as a click.
export async function onRequestHead(context) {
  return onRequestGet({ ...context, env: {} });
}
