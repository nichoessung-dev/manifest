// The Christmas giveaway on the new Discord (owner, 3 Dec 2026): he chose (1) a slim bar over the header of every page,
// closable, (2) a card on the homepage and (3) a line in the emails (mailer.py giveaway_line). The settings are GIVEAWAY in
// site.js. Shown only before the end and while DISCORD_INVITE is set; ?giveaway=1 shows it anyway, to look at it (its
// links then carry ?giveaway=1 to /giveaway). Puro Classico only: never on the niche sites or Archive Finds (the
// middleware asks giveawayRewrite only for Puro Classico's host). The page /giveaway is renderGiveaway().
// The app's words for the bar and the card are gw_* in index.html (ten languages, the date from window.PC_GW).
import { GIVEAWAY, giveawayOpen, giveawayLive, DISCORD_INVITE, page, crumbs, esc, ic, icSteps } from "./site.js";

const preview = url => !!url && url.searchParams.get("giveaway") === "1";
// show the bar and the card: before the end, with the invite set (or in a preview)
export const giveawayShow = url => giveawayOpen() && (!!DISCORD_INVITE || preview(url));
const href = url => "/giveaway" + (!DISCORD_INVITE && preview(url) ? "?giveaway=1" : "");

// The end in Central European Time (as the owner gave it): "24 Dec", "24 December 2026", "18:00"
const fmt = (o, loc = "en-GB") => { try { return new Date(GIVEAWAY.end).toLocaleString(loc, { timeZone: "Europe/Paris", ...o }); } catch (e) { return ""; } };
const endDay = () => fmt({ day: "numeric", month: "short" }) || "24 Dec";
const endLong = () => fmt({ day: "numeric", month: "long", year: "numeric" }) || "24 December 2026";
const endTime = () => fmt({ hour: "2-digit", minute: "2-digit", hourCycle: "h23" }) || "18:00";
const prize = () => String(GIVEAWAY.prize || "").trim();

// The gift (the #i-gift icon of the site's set), drawn inline so it needs no sprite
const GIFT = (px, cls) => `<svg class="${cls}" width="${px}" height="${px}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><rect x="3.5" y="8" width="17" height="4" rx="1"/><path d="M5 12v8.5h14V12M12 8v12.5"/><path d="M12 8c-2 0-4.5-.6-4.5-2.6A1.9 1.9 0 0 1 9.4 3.5C11.3 3.5 12 8 12 8Zm0 0c2 0 4.5-.6 4.5-2.6a1.9 1.9 0 0 0-1.9-1.9C12.7 3.5 12 8 12 8Z"/></svg>`;

// One style block for the bar and the card, with the tokens both the app and ds.css define (--surface-2, --ink, --muted,
// --line, --fill, --fill-ink), so it follows light and dark on every page. The bar is in the flow above the header, so
// the header and the sticky filter rows under it behave as before.
const CSS = `<style id="pc-gw-css">
#pc-gw{position:relative;z-index:46;display:flex;align-items:center;justify-content:center;flex-wrap:wrap;column-gap:10px;row-gap:2px;box-sizing:border-box;min-height:36px;margin:0;padding:6px 44px;background:var(--surface-2);color:var(--ink);border-bottom:1px solid var(--line);font-size:13px;line-height:1.35;font-weight:500;text-align:center;letter-spacing:0}
#pc-gw .pc-gw-t{display:inline-flex;align-items:center;gap:8px;min-width:0}
#pc-gw .pc-gw-i{flex:none;color:var(--ink)}
#pc-gw .pc-gw-e{color:var(--muted)}
#pc-gw .pc-gw-a{display:inline-flex;align-items:center;min-height:24px;color:var(--ink);font-weight:600;text-decoration:underline;text-decoration-thickness:1px;text-underline-offset:3px;text-decoration-color:color-mix(in srgb,var(--ink) 40%,transparent);white-space:nowrap}
#pc-gw .pc-gw-x{position:absolute;top:50%;right:max(6px,env(safe-area-inset-right));display:grid;place-items:center;width:32px;height:32px;margin:-16px 0 0;padding:0;border:0;border-radius:999px;background:transparent;color:var(--muted);cursor:pointer;box-shadow:none}
@media (hover:hover){#pc-gw .pc-gw-a:hover{text-decoration-color:var(--ink)}#pc-gw .pc-gw-x:hover{color:var(--ink);background:color-mix(in srgb,var(--ink) 7%,transparent)}}
@media (max-width:560px){#pc-gw{padding:6px 40px 6px 12px;font-size:12.5px;column-gap:8px}#pc-gw .pc-gw-i{display:none}#pc-gw .pc-gw-x{right:max(4px,env(safe-area-inset-right))}}
@media (max-width:479px){#pc-gw .pc-gw-e{display:none}}
@media (max-width:340px){#pc-gw{font-size:12px;padding-left:8px;padding-right:36px}}
@media print{#pc-gw,.pc-gwc-sec{display:none}}
.pc-gwc-sec{padding:10px 0}
html .pc-gwc{display:flex;align-items:center;gap:16px;box-sizing:border-box;padding:18px 20px;border:1px solid var(--line);border-radius:16px;background:var(--surface-2);color:var(--ink)}
html .pc-gwc .pc-gwc-ic{flex:none;display:grid;place-items:center;width:48px;height:48px;border-radius:999px;background:var(--surface,transparent);color:var(--ink)}
html .pc-gwc .pc-gwc-tx{flex:1;min-width:0}
html .pc-gwc .pc-gwc-h{margin:0 0 4px;padding:0;font-size:18px;line-height:1.25;font-weight:650;letter-spacing:-.01em;color:var(--ink)}
html .pc-gwc .pc-gwc-p{margin:0;font-size:14px;line-height:1.5;color:var(--muted)}
html .pc-gwc .pc-gwc-btn{flex:none;display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:0 20px;border-radius:999px;background:var(--fill);color:var(--fill-ink);font-size:14px;font-weight:600;line-height:1.2;text-decoration:none;white-space:nowrap}
@media (hover:hover){html .pc-gwc .pc-gwc-btn:hover{opacity:.9}}
@media (max-width:640px){html .pc-gwc{flex-wrap:wrap;gap:12px 14px;padding:16px}html .pc-gwc .pc-gwc-ic{width:40px;height:40px}html .pc-gwc .pc-gwc-h{font-size:16px}html .pc-gwc .pc-gwc-tx{flex-basis:calc(100% - 54px)}html .pc-gwc .pc-gwc-btn{width:100%}}
</style>`;

// English on the server; on app pages the app puts the visitor's language in (data-i18n, gw_* keys in index.html).
// The words with a prize set are not keys of their own: the app builds them from window.PC_GW.prize.
function barHtml(url) {
  const p = prize(), key = "pc.gw.x", val = GIVEAWAY.end;
  const msg = p ? `Win ${esc(p)} in our Christmas giveaway on Discord.` : "Christmas giveaway on our Discord.";
  return CSS + `<div id="pc-gw" role="region" aria-label="Christmas giveaway"><span class="pc-gw-t">${GIFT(16, "pc-gw-i")}<span><span data-i18n="gw_bar">${msg}</span> <span class="pc-gw-e" data-i18n="gw_ends">Ends ${esc(endDay())}</span></span></span>` +
    `<a class="pc-gw-a" href="${href(url)}" data-i18n="gw_enter">Enter</a>` +
    `<button type="button" class="pc-gw-x" aria-label="Close">${GIFT_X}</button></div>` +
    // a visitor who closed it never sees it again for this giveaway: removed here, before the first paint
    `<script>window.PC_GW=${JSON.stringify({ end: GIVEAWAY.end, prize: p, pt: GIVEAWAY.prizeT || {} }).replace(/</g, "\\u003c")};(function(){var b=document.getElementById("pc-gw"),k=${JSON.stringify(key)},v=${JSON.stringify(val)};if(!b)return;try{if(localStorage.getItem(k)===v){b.parentNode.removeChild(b);return}}catch(e){}b.querySelector(".pc-gw-x").addEventListener("click",function(){try{localStorage.setItem(k,v)}catch(e){}b.parentNode.removeChild(b)})})()</script>`;
}
const GIFT_X = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true" focusable="false"><path d="M18 6 6 18M6 6l12 12"/></svg>`;

function cardHtml(url) {
  const p = prize();
  return `<div class="pc-gwc-sec"><div class="v9-wrap"><div class="pc-gwc"><span class="pc-gwc-ic" aria-hidden="true">${GIFT(22, "pc-gwc-g")}</span>` +
    `<div class="pc-gwc-tx"><h2 class="pc-gwc-h" data-i18n="gw_card_h">${p ? "Win " + esc(p) : "Christmas giveaway"}</h2>` +
    `<p class="pc-gwc-p"><span data-i18n="gw_card_p">Join our Discord and react 🎉 on the giveaway post to enter. Every friend you invite who joins is one more entry.</span> <span data-i18n="gw_card_end">Ends ${esc(endDay())} at ${esc(endTime())} CET.</span></p></div>` +
    `<a class="pc-gwc-btn" href="${href(url)}" data-i18n="gw_card_btn">Enter the giveaway</a></div></div></div>`;
}

// Pages that never get the bar: the giveaway page itself, the owner's pages, the email and creator pages
const NO_BAR = /^\/(giveaway|partner|admin|stats|links|reddit|extension|lab|unsubscribe|c|r|e)(\/|\.html|$)/;
export function giveawayRewrite(res, url) {
  if (!(res.headers.get("content-type") || "").includes("text/html") || !res.body || (res.status !== 200 && res.status !== 404)) return res;
  if (NO_BAR.test(url.pathname)) return res;
  let bar = false;
  const put = { element(e) { if (bar) return; bar = true; e.before(barHtml(url), { html: true }); } };
  let rw = new HTMLRewriter().on("div.masthead", put).on("header.h", put);
  // the homepage card after the second row (Popular Now); /spreadsheet and the hubs leave the rows out
  if (url.pathname === "/" || url.pathname === "/index.html") rw = rw.on('section.v9-row[data-row="pop"]', { element(e) { e.after(cardHtml(url), { html: true }); } });
  const out = rw.transform(res), h = new Headers(out.headers);
  h.delete("etag"); h.delete("content-length");   // not the file's own copy any more
  return new Response(out.body, { status: out.status, statusText: out.statusText, headers: h });
}

// /giveaway: what it is, how to enter, the end, how the winner is picked and the short rules
export function renderGiveaway(url) {
  const path = "/giveaway", p = prize(), open = giveawayOpen(), live = giveawayLive(), look = !live && open && preview(url);
  const bc = crumbs([["Home", "/"], ["Christmas giveaway", path]]);
  const when = `${endLong()} at ${endTime()} CET`;
  const h1 = p ? `Win ${esc(p)}` : "Christmas giveaway";
  const join = live ? `<a class="btn primary lg" href="/discord" rel="noopener">${ic("users", "sm")}Join the Discord</a>`
    : look ? `<a class="btn primary lg" href="/giveaway?giveaway=1">${ic("users", "sm")}Join the Discord</a>` : "";
  const lead = !open ? `This giveaway has ended. The winner was drawn on ${esc(endLong())} and announced in our Discord.`
    : live || look ? `Our Christmas giveaway runs on our Discord until ${esc(when)}. It is free to enter.`
    : "The giveaway opens soon. Check back here in a few days.";
  const body = `${bc.html}<div class="gw-top">${GIFT(28, "gw-ic")}<h1>${h1}</h1></div>
<p class="lead">${lead}</p>
${open && join ? `<p class="gw-cta">${join}</p>` : ""}
<dl class="gw-facts"><div><dt>Prize</dt><dd>${p ? esc(p[0].toUpperCase() + p.slice(1)) : "Prize announced soon"}</dd></div><div><dt>Ends</dt><dd>${esc(when)}</dd></div><div><dt>Entry</dt><dd>Free, no purchase needed</dd></div></dl>
<h2>How to enter</h2>
${icSteps([["users", "Join our Discord"], ["star", "React 🎉 on the giveaway post"], ["user-plus", "Invite friends: each friend who joins is one more entry"]])}
<div class="prose"><h2>How the winner is picked</h2>
<p>When the giveaway ends, our bot draws one winner at random from everyone who reacted 🎉, counting one extra entry for every friend you invited who joined. The winner is announced in the Discord.</p>
<h2>Rules</h2>
<ul>${p && GIVEAWAY.prizeNote ? `<li>The prize: ${esc(GIVEAWAY.prizeNote)}</li>` : ""}<li>Free to enter. No purchase needed.</li><li>One winner.</li><li>Open where giveaways are allowed.</li><li>We contact the winner in Discord. We never ask for a password or a payment.</li></ul></div>`;
  const css = `<style>.gw-top{display:flex;align-items:center;gap:12px;margin:0 0 8px}.gw-top h1{margin:0}.gw-ic{flex:none;color:var(--ink)}
.gw-cta{margin:0 0 24px}.gw-facts{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:12px;margin:0 0 28px;padding:0}
.gw-facts>div{padding:14px 16px;border-radius:var(--r-lg);background:var(--surface-2)}.gw-facts dt{margin:0 0 4px;font-size:13px;color:var(--muted)}.gw-facts dd{margin:0;font-size:15px;font-weight:600;color:var(--ink);line-height:1.4}</style>`;
  const res = page({ title: "Christmas giveaway on our Discord | Puro Classico",
    desc: `${p ? "Win " + p + " in our" : "Our"} free Christmas giveaway on Discord: join, react 🎉 on the giveaway post and invite friends for more entries. Ends ${endLong()}.`,
    path, body, extraHead: css, robots: live ? "index,follow" : "noindex,follow" });
  res.headers.set("cache-control", "public, max-age=300");
  return res;
}
