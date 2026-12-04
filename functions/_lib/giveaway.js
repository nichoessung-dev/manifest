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

// One style block for the bar and the card. Both are a dark panel with a soft red and green glow (owner, 4 Dec 2026:
// "make the thing on top look nicer"), the same in light and dark (a touch lighter in dark, so it stands off the page),
// with a white Enter pill. The bar is one link (the whole strip is the tap target) in the flow above the header, so the
// header and the sticky filter rows under it behave as before; the close button sits outside the link.
const DARK = (sel, css) => `@media (prefers-color-scheme:dark){:root:not([data-theme="light"]) ${sel}{${css}}}:root[data-theme="dark"] ${sel}{${css}}`;
const GLOW = "radial-gradient(55% 160% at 12% 0%,rgba(220,38,38,.30),transparent 62%),radial-gradient(50% 160% at 88% 100%,rgba(22,163,74,.24),transparent 62%)";
const CSS = `<style id="pc-gw-css">
#pc-gw{position:relative;z-index:46;margin:0;background:#0E0E10;color:#fff;border-bottom:1px solid rgba(255,255,255,.06);overflow:hidden;font-size:13px;line-height:1.25;font-weight:500;letter-spacing:0}
#pc-gw::before{content:"";position:absolute;inset:0;pointer-events:none;background:${GLOW}}
#pc-gw .pc-gw-in{position:relative;display:flex;align-items:center;justify-content:center;gap:10px;box-sizing:border-box;min-height:42px;padding:7px 52px;color:#fff;text-decoration:none;-webkit-tap-highlight-color:transparent}
#pc-gw .pc-gw-ic{flex:none;display:grid;place-items:center;width:26px;height:26px;border-radius:999px;background:rgba(255,255,255,.12);color:#fff}
#pc-gw .pc-gw-k{flex:none;font-weight:650;letter-spacing:.005em;white-space:nowrap}
#pc-gw .pc-gw-dot{flex:none;width:3px;height:3px;border-radius:50%;background:rgba(255,255,255,.45)}
#pc-gw .pc-gw-m{min-width:0;color:rgba(255,255,255,.9);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#pc-gw .pc-gw-left{flex:none;padding:4px 9px;border-radius:999px;background:rgba(255,255,255,.1);color:rgba(255,255,255,.82);font-size:12px;font-variant-numeric:tabular-nums;white-space:nowrap}
#pc-gw .pc-gw-go{flex:none;display:inline-flex;align-items:center;gap:5px;height:28px;padding:0 11px 0 13px;border-radius:999px;background:#fff;color:#0E0E10;font-size:12.5px;font-weight:650;white-space:nowrap;transition:background-color .15s}
#pc-gw .pc-gw-go svg{transition:transform .15s}
#pc-gw .pc-gw-x{position:absolute;top:50%;right:max(8px,env(safe-area-inset-right));display:grid;place-items:center;width:32px;height:32px;margin:-16px 0 0;padding:0;border:0;border-radius:999px;background:transparent;color:rgba(255,255,255,.62);cursor:pointer;box-shadow:none}
#pc-gw .pc-gw-in:focus-visible,#pc-gw .pc-gw-x:focus-visible{outline:2px solid #fff;outline-offset:-4px;border-radius:999px}
@media (hover:hover){#pc-gw .pc-gw-in:hover .pc-gw-go{background:#EDEDED}#pc-gw .pc-gw-in:hover .pc-gw-go svg{transform:translateX(2px)}#pc-gw .pc-gw-x:hover{color:#fff;background:rgba(255,255,255,.1)}}
${DARK("#pc-gw", "background:#18181B;border-bottom-color:rgba(255,255,255,.08)")}
@media (max-width:760px){#pc-gw .pc-gw-k,#pc-gw .pc-gw-dot{display:none}}
@media (max-width:560px){#pc-gw .pc-gw-in{justify-content:flex-start;gap:9px;min-height:44px;padding:6px 46px 6px 12px}#pc-gw .pc-gw-left{display:none}#pc-gw .pc-gw-m{flex:1}#pc-gw .pc-gw-x{right:max(6px,env(safe-area-inset-right))}}
@media (max-width:389px){#pc-gw .pc-gw-ic{display:none}}@media (max-width:359px){#pc-gw{font-size:12.5px}#pc-gw .pc-gw-in{padding-left:10px;padding-right:42px}}
@media (prefers-reduced-motion:reduce){#pc-gw .pc-gw-go,#pc-gw .pc-gw-go svg{transition:none}}
@media print{#pc-gw,.pc-gwc-sec{display:none}}
.pc-gwc-sec{padding:10px 0}
html .pc-gwc{position:relative;display:flex;align-items:center;gap:18px;box-sizing:border-box;padding:22px 24px;border-radius:20px;background:#0E0E10;color:#fff;overflow:hidden;isolation:isolate}
html .pc-gwc::before{content:"";position:absolute;inset:0;z-index:-1;pointer-events:none;background:${GLOW}}
${DARK("html .pc-gwc", "background:#18181B;box-shadow:inset 0 0 0 1px rgba(255,255,255,.08)")}
html .pc-gwc .pc-gwc-ic{flex:none;display:grid;place-items:center;width:52px;height:52px;border-radius:999px;background:rgba(255,255,255,.12);color:#fff}
html .pc-gwc .pc-gwc-tx{flex:1;min-width:0}
html .pc-gwc .pc-gwc-h{margin:0 0 5px;padding:0;font-size:19px;line-height:1.25;font-weight:650;letter-spacing:-.01em;color:#fff}
html .pc-gwc .pc-gwc-p{margin:0;font-size:14px;line-height:1.5;color:rgba(255,255,255,.74)}
html .pc-gwc .pc-gwc-btn{flex:none;display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:44px;padding:0 20px;border-radius:999px;background:#fff;color:#0E0E10;font-size:14px;font-weight:650;line-height:1.2;text-decoration:none;white-space:nowrap}
@media (hover:hover){html .pc-gwc .pc-gwc-btn:hover{background:#EDEDED}}
@media (max-width:640px){html .pc-gwc{flex-wrap:wrap;gap:12px 14px;padding:18px}html .pc-gwc .pc-gwc-ic{width:42px;height:42px}html .pc-gwc .pc-gwc-h{font-size:17px}html .pc-gwc .pc-gwc-tx{flex-basis:calc(100% - 56px)}html .pc-gwc .pc-gwc-btn{width:100%}}
</style>`;
const ARROW = px => `<svg width="${px}" height="${px}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M5 12h14M13 6l6 6-6 6"/></svg>`;

// "19 days left" while 2 days or more are left, else "Ends 24 Dec" (English here; the app's gw_left in each language).
// The pages are kept at the edge for a while, so the inline script works it out again in the visitor's browser.
const leftText = (now = Date.now()) => { const d = Math.floor((Date.parse(GIVEAWAY.end) - now) / 864e5); return d >= 2 ? d + " days left" : "Ends " + endDay(); };

// English on the server; on app pages the app puts the visitor's language in (data-i18n, gw_* keys in index.html).
function barHtml(url) {
  const p = prize(), key = "pc.gw.x", val = GIVEAWAY.end, short = String(GIVEAWAY.short || "").trim() || (p ? "Win " + p : "Christmas giveaway");
  return CSS + `<div id="pc-gw" role="region" aria-label="Christmas giveaway"><a class="pc-gw-in" href="${href(url)}">` +
    `<span class="pc-gw-ic">${GIFT(15, "pc-gw-i")}</span><span class="pc-gw-k" data-i18n="gw_title">Christmas giveaway</span><span class="pc-gw-dot" aria-hidden="true"></span>` +
    `<span class="pc-gw-m" data-i18n="gw_bar_s">${esc(short)}</span><span class="pc-gw-left" data-i18n="gw_left">${esc(leftText())}</span>` +
    `<span class="pc-gw-go"><span data-i18n="gw_enter">Enter</span>${ARROW(13)}</span></a>` +
    `<button type="button" class="pc-gw-x" aria-label="Close">${GIFT_X}</button></div>` +
    // a visitor who closed it never sees it again for this giveaway: removed here, before the first paint
    `<script>window.PC_GW=${JSON.stringify({ end: GIVEAWAY.end, prize: p, pt: GIVEAWAY.prizeT || {}, short, st: GIVEAWAY.shortT || {} }).replace(/</g, "\\u003c")};(function(){var b=document.getElementById("pc-gw"),k=${JSON.stringify(key)},v=${JSON.stringify(val)};if(!b)return;try{if(localStorage.getItem(k)===v){b.parentNode.removeChild(b);return}}catch(e){}` +
    `try{var d=Math.floor((Date.parse(v)-Date.now())/864e5),l=b.querySelector(".pc-gw-left");if(l&&d>=2)l.textContent=d+" days left"}catch(e){}` +
    `b.querySelector(".pc-gw-x").addEventListener("click",function(){try{localStorage.setItem(k,v)}catch(e){}b.parentNode.removeChild(b)})})()</script>`;
}
const GIFT_X = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true" focusable="false"><path d="M18 6 6 18M6 6l12 12"/></svg>`;

function cardHtml(url) {
  const p = prize();
  return `<div class="pc-gwc-sec"><div class="v9-wrap"><div class="pc-gwc"><span class="pc-gwc-ic" aria-hidden="true">${GIFT(24, "pc-gwc-g")}</span>` +
    `<div class="pc-gwc-tx"><h2 class="pc-gwc-h" data-i18n="gw_card_h">${p ? "Win " + esc(p) : "Christmas giveaway"}</h2>` +
    `<p class="pc-gwc-p"><span data-i18n="gw_card_p">Join our Discord and react 🎉 on the giveaway post to enter. Every friend you invite who joins is one more entry.</span> <span data-i18n="gw_card_end">Ends ${esc(endDay())} at ${esc(endTime())} CET.</span></p></div>` +
    `<a class="pc-gwc-btn" href="${href(url)}"><span data-i18n="gw_card_btn">Enter the giveaway</span>${ARROW(15)}</a></div></div></div>`;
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

// /giveaway (owner, 4 Dec 2026: "make the giveaway page look nicer"): a dark hero with the prize, a live countdown and the
// Discord button, three numbered steps, then how the winner is picked and the rules side by side.
const MAX_EXTRA = 50;   // scripts/discord_giveaway.py MAX_EXTRA: extra entries for invites, at most
export function renderGiveaway(url) {
  const path = "/giveaway", p = prize(), open = giveawayOpen(), live = giveawayLive(), look = !live && open && preview(url);
  const bc = crumbs([["Home", "/"], ["Christmas giveaway", path]]);
  const when = `${endLong()} at ${endTime()} CET`;
  const h1 = p ? `Win ${esc(p)}` : "Christmas giveaway";
  const join = live ? `<a class="gw-btn" href="/discord" rel="noopener">Join the Discord${ARROW(16)}</a>`
    : look ? `<a class="gw-btn" href="/giveaway?giveaway=1">Join the Discord${ARROW(16)}</a>` : "";
  const sub = !open ? `This giveaway has ended. The winner was drawn on ${esc(endLong())} and announced in our Discord.`
    : live || look ? (p && GIVEAWAY.prizeNote ? esc(GIVEAWAY.prizeNote) + " Free to enter on our Discord." : `Our Christmas giveaway runs on our Discord until ${esc(when)}. It is free to enter.`)
    : "The giveaway opens soon. Check back here in a few days.";
  // the countdown as it is now (the script below keeps it ticking); "00" once it ended
  const ms = Math.max(0, Date.parse(GIVEAWAY.end) - Date.now()), two = n => String(n).padStart(2, "0");
  const parts = [["d", Math.floor(ms / 864e5), "days"], ["h", Math.floor(ms / 36e5) % 24, "hours"], ["m", Math.floor(ms / 6e4) % 60, "min"], ["s", Math.floor(ms / 1e3) % 60, "sec"]];
  const count = open && (live || look) ? `<div class="gw-count" role="timer" aria-label="Time left">${parts.map(([k, n, w]) => `<div><b data-u="${k}">${two(n)}</b><span>${w}</span></div>`).join("")}</div>` : "";
  const steps = [["Join our Discord", "It is free and takes a minute."],
    ["React 🎉 on the giveaway post", "In the giveaway channel. That is your entry."],
    ["Invite your friends", `Every friend who joins with your invite link is one more entry, up to ${MAX_EXTRA}.`]];
  const body = `${bc.html}<section class="gw-hero">${GIFT(260, "gw-deco")}<div class="gw-in">
<span class="gw-badge">${GIFT(14, "gw-bi")}Christmas giveaway</span>
<h1>${h1}</h1>
<p class="gw-sub">${sub}</p>
${count}
${open && join ? `<div class="gw-act">${join}<a class="gw-how" href="#how">How it works</a></div>` : ""}
${open ? `<p class="gw-when">Ends ${esc(when)}</p>` : ""}
</div></section>
<h2 id="how" class="gw-h2">How to enter</h2>
<ol class="gw-steps">${steps.map(([t, d], i) => `<li><span class="gw-n">${i + 1}</span><b>${t}</b><span>${d}</span></li>`).join("")}</ol>
<div class="gw-two"><section class="gw-box"><h2>How the winner is picked</h2>
<p>When the giveaway ends, our bot draws one winner at random from everyone who reacted 🎉. You get one entry, plus one for every friend you invited who joined. The winner is announced in the Discord.</p></section>
<section class="gw-box"><h2>Rules</h2>
<ul>${p && GIVEAWAY.prizeNote ? `<li>The prize: ${esc(GIVEAWAY.prizeNote)}</li>` : ""}<li>Free to enter. No purchase needed.</li><li>One winner.</li><li>Open where giveaways are allowed.</li><li>We contact the winner in Discord. We never ask for a password or a payment.</li></ul></section></div>
${count ? `<script>(function(){var e=Date.parse(${JSON.stringify(GIVEAWAY.end)}),q=function(k){return document.querySelector('.gw-count [data-u="'+k+'"]')},t=function(n){return(n<10?"0":"")+n};function u(){var m=Math.max(0,e-Date.now());q("d").textContent=t(Math.floor(m/864e5));q("h").textContent=t(Math.floor(m/36e5)%24);q("m").textContent=t(Math.floor(m/6e4)%60);q("s").textContent=t(Math.floor(m/1e3)%60);if(m>0)setTimeout(u,1000-Date.now()%1000)}try{u()}catch(x){}})()</script>` : ""}`;
  const css = `<style>
.gw-hero{position:relative;margin:4px 0 40px;padding:44px 44px 36px;border-radius:28px;background:#0E0E10;color:#fff;overflow:hidden;isolation:isolate}
.gw-hero::before{content:"";position:absolute;inset:0;z-index:-1;background:radial-gradient(50% 90% at 8% 0%,rgba(220,38,38,.34),transparent 65%),radial-gradient(45% 90% at 96% 100%,rgba(22,163,74,.28),transparent 65%)}
${DARK(".gw-hero", "background:#18181B;box-shadow:inset 0 0 0 1px rgba(255,255,255,.08)")}
.gw-deco{position:absolute;right:-24px;top:50%;z-index:-1;width:260px;height:260px;margin-top:-130px;color:rgba(255,255,255,.07);stroke-width:1.1}
.gw-in{position:relative;max-width:640px}
.gw-badge{display:inline-flex;align-items:center;gap:7px;margin:0 0 18px;padding:6px 12px 6px 10px;border-radius:999px;background:rgba(255,255,255,.12);color:#fff;font-size:13px;font-weight:600}
.gw-hero h1{margin:0 0 12px;color:#fff;font-size:clamp(30px,5vw,48px);line-height:1.06;letter-spacing:-.025em}
.gw-sub{margin:0 0 26px;max-width:560px;color:rgba(255,255,255,.74);font-size:17px;line-height:1.55}
.gw-count{display:flex;gap:10px;margin:0 0 26px}
.gw-count>div{display:flex;flex-direction:column;align-items:center;justify-content:center;min-width:74px;padding:12px 6px 10px;border-radius:16px;background:rgba(255,255,255,.08);box-shadow:inset 0 0 0 1px rgba(255,255,255,.08)}
.gw-count b{font-size:30px;line-height:1;font-weight:650;letter-spacing:-.02em;font-variant-numeric:tabular-nums;color:#fff}
.gw-count span{margin-top:6px;font-size:12px;color:rgba(255,255,255,.6)}
.gw-act{display:flex;flex-wrap:wrap;align-items:center;gap:10px 20px;margin:0 0 16px}
.gw-btn{display:inline-flex;align-items:center;gap:8px;min-height:50px;padding:0 24px;border-radius:999px;background:#fff;color:#0E0E10!important;font-size:16px;font-weight:650;text-decoration:none!important;transition:background-color .15s}
.gw-btn svg{transition:transform .15s}
.gw-how{color:rgba(255,255,255,.82)!important;font-size:15px;font-weight:500;text-decoration:underline;text-underline-offset:4px;text-decoration-color:rgba(255,255,255,.35)}
@media (hover:hover){.gw-btn:hover{background:#EDEDED}.gw-btn:hover svg{transform:translateX(2px)}.gw-how:hover{color:#fff!important}}
.gw-when{margin:0;color:rgba(255,255,255,.55);font-size:13px}
.gw-h2{margin:0 0 16px}
.gw-steps{display:grid;grid-template-columns:repeat(3,1fr);gap:14px;margin:0 0 40px;padding:0;list-style:none;counter-reset:none}
.gw-steps li{display:flex;flex-direction:column;gap:6px;margin:0;padding:22px;border-radius:20px;background:var(--surface-2)}
.gw-n{display:grid;place-items:center;width:34px;height:34px;margin:0 0 8px;border-radius:999px;background:var(--fill);color:var(--fill-ink);font-size:15px;font-weight:650}
.gw-steps b{color:var(--ink);font-size:17px;line-height:1.3;font-weight:650}
.gw-steps li>span:last-child{color:var(--muted);font-size:14.5px;line-height:1.5}
.gw-two{display:grid;grid-template-columns:1fr 1fr;gap:14px;margin:0 0 12px}
.gw-box{padding:24px;border-radius:20px;border:1px solid var(--line)}
.gw-box h2{margin:0 0 10px;font-size:19px}
.gw-box p,.gw-box li{color:var(--ink-2,var(--ink));font-size:15px;line-height:1.6}
.gw-box p{margin:0}.gw-box ul{margin:0;padding-left:20px}.gw-box li{margin:0 0 6px}
@media (max-width:860px){.gw-steps,.gw-two{grid-template-columns:1fr}.gw-steps li{flex-direction:row;flex-wrap:wrap;align-items:center;column-gap:14px;padding:18px}.gw-n{margin:0}.gw-steps b{flex:1}.gw-steps li>span:last-child{flex-basis:100%;padding-left:48px}}
@media (max-width:640px){.gw-hero{margin:0 0 32px;padding:30px 20px 24px;border-radius:24px}.gw-deco{width:180px;height:180px;margin-top:-90px;right:-40px;top:30%}.gw-sub{font-size:15.5px;margin-bottom:22px}
.gw-count{gap:8px}.gw-count>div{flex:1;min-width:0;padding:10px 4px 9px;border-radius:14px}.gw-count b{font-size:24px}.gw-count span{font-size:11px}.gw-act{flex-direction:column;align-items:stretch;gap:12px}.gw-btn{justify-content:center}.gw-how{text-align:center}.gw-when{text-align:center}}
@media (prefers-reduced-motion:reduce){.gw-btn,.gw-btn svg{transition:none}}
</style>`;
  const res = page({ title: "Christmas giveaway on our Discord | Puro Classico",
    desc: `${p ? "Win " + p + " in our" : "Our"} free Christmas giveaway on Discord: join, react 🎉 on the giveaway post and invite friends for more entries. Ends ${endLong()}.`,
    path, body, extraHead: css, robots: live ? "index,follow" : "noindex,follow" });
  res.headers.set("cache-control", "public, max-age=300");
  return res;
}
