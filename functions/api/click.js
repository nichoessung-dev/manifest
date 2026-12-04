/**
 * Cloudflare Pages Function: one "Buy" click on an agent link (sent by /track.js).
 * Route: POST /api/click  { a: agent, i: item id, pl: platform, pg: page path, r: source, c: campaign }  ->  204
 * Stores agent, item, platform, page, the visitor's country (Cloudflare's CF-IPCountry) and, in the ref column, the
 * member referral code cookie (pc_ref) or else "~" + the visit's source from track.js ("~google", "~tiktok", "~email.news")
 * in Supabase table buy_clicks. No IP address, no user id, nothing else about the visitor.
 * Campaign (29 Oct 2026): the link's utm_campaign (max 40 chars) goes in its own column, buy_clicks.campaign
 * (OWNER_SQL.sql), so it is kept next to a member code too, and when "source.campaign" does not fit the 24-char ref column.
 * Until the owner has added that column the insert with it fails (4xx) and is sent again without it, exactly as before.
 * Only from our own pages (the Origin header, else the Referer's origin) and at most LIMIT clicks a minute from one
 * network line (an IPv6 address by its /64), per isolate (4 Dec 2026): any script could post here and add Buy clicks to a
 * creator's /c/<code> page with a pc_ref cookie it wrote itself. This raises the bar, it is no proof: the numbers still
 * come from the browser, so a creator is paid on the agent's own numbers.
 * Env: SUPABASE_SERVICE_KEY (already set for /r/<code>).
 */
import { ARCHIVE_HOST } from "../_lib/archive.js";
import { nicheTag } from "../_lib/niche_hosts.js";   // the owner's niche sites (1 Dec 2026): "@oldmoney/..." as the page
import { netKey, fromOurPages } from "../_lib/guard.js";
const SUPA = "https://uptpghuduqjqmrxwatbm.supabase.co";
const AGENTS = new Set(["mycnbox", "kakobuy", "oopbuy", "lovegobuy", "sugargoo", "litbuy", "usfans", "joyagoo", "superbuy", "cssbuy",
  "hipobuy", "boonbuy", "fishgoo", "hubbuy", "itaobuy", "gtbuy", "bbdbuy"]);   // keys as in AGENTS (site.js) and track.js AG
const LIMIT = 30, WINDOW = 60000, seen = new Map();
function limited(ip) {
  const k = netKey(ip);
  if (!k) return false;
  const now = Date.now();
  if (seen.size > 5000) for (const [x, v] of seen) if (now - v.t > WINDOW) seen.delete(x);
  const v = seen.get(k);
  if (!v || now - v.t > WINDOW) { seen.set(k, { t: now, n: 1 }); return false; }
  return ++v.n > LIMIT;
}

export async function onRequestPost(context) {
  const { request, env } = context;
  const done = new Response(null, { status: 204, headers: { "cache-control": "no-store" } });
  try {
    if (!env || !env.SUPABASE_SERVICE_KEY) return done;
    if (!fromOurPages(request) || limited(request.headers.get("cf-connecting-ip") || "")) return done;
    const b = JSON.parse((await request.text()).slice(0, 1000) || "{}");
    const agent = String(b.a || "");
    // Archive Finds (28 Nov 2026): his clicks go to their own table (scripts/archive_stats.sql), with his Discord button
    // ("discord") and copied coupon codes ("code", the code as the campaign) as well
    const arch = ARCHIVE_HOST.test(new URL(request.url).hostname);
    if (!AGENTS.has(agent) && !(arch && (agent === "discord" || agent === "code"))) return done;
    const ua = request.headers.get("user-agent") || "";
    if (/bot|crawl|spider|preview|headless/i.test(ua)) return done;
    const cookie = request.headers.get("cookie") || "";
    const src = String(b.r || "").toLowerCase().replace(/[^a-z0-9_.-]/g, "").slice(0, 23);
    const ref = (cookie.match(/(?:^|;\s*)pc_ref=([a-z0-9_-]{3,24})/) || [])[1] || (src ? "~" + src : null);
    const row = {
      agent,
      item_id: /^\d{5,20}$/.test(String(b.i || "")) ? String(b.i) : null,
      platform: ["weidian", "taobao", "1688"].includes(b.pl) ? b.pl : null,
      page: (nicheTag(new URL(request.url).hostname) + String(b.pg || "").replace(/[^\w\/\-.]/g, "")).slice(0, 120) || null,
      country: (request.headers.get("cf-ipcountry") || (request.cf && request.cf.country) || "").slice(0, 2) || null,
      ref,
    };
    const campaign = String(b.c || "").toLowerCase().replace(/[^a-z0-9_.-]/g, "").replace(/^[._-]+/, "").slice(0, 40);
    const insert = r => fetch(`${SUPA}/rest/v1/${arch ? "archive_clicks" : "buy_clicks"}`, {
      method: "POST",
      headers: { apikey: env.SUPABASE_SERVICE_KEY, Authorization: "Bearer " + env.SUPABASE_SERVICE_KEY, "Content-Type": "application/json", Prefer: "return=minimal" },
      body: JSON.stringify(r),
    });
    // With a campaign: insert with the campaign column; a 4xx (the column is not there yet) sends the same row without it.
    context.waitUntil((campaign ? insert({ ...row, campaign }).then(res => (res.status >= 400 && res.status < 500 ? insert(row) : res)) : insert(row)).catch(() => {}));
  } catch (e) {}
  return done;
}
