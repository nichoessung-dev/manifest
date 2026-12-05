// Archive Finds (owner, 28 Nov 2026: "make a archive-finds.com for my friend, make it in his tone of voice and make it
// extremely nice, just as nice as my current website"; "make it have his profile picture and be very connected to his
// tiktok profile"). His TikTok: @archivefinds10, "Archive styled fit inspo": bottle green covers with cream serif titles
// ("Best Winter Jackets", "Autumn Wishlist (2000s edition)", "Clean Outfits you need (navy edition)").
//
// The same engine and deployment as www.puroclassico.com (docs/PLAYBOOK.md 3.1, strategy C, like fb.*). On his hosts the
// middleware (functions/_middleware.js):
//   - serves every find, his style first (ARCH_ALL; archiveKeep: old money and 2000s brands); the owner's friend's store finds (the
//     partner swaps) lead every list through score() already, so the sheet is centered on that store,
//   - rewrites every page and script on the way out (archiveRewrite): his name, domain and look (bottle green #052419,
//     cream #F1DFC1, Playfair Display headings), his TikTok profile on the homepage, his agent codes (ARCHIVE_CODES),
//     and no sign-up, emails or chat assistant (those belong to Puro Classico's accounts),
//   - points Google at www.puroclassico.com for every page but his homepage (canonical), so the two sites do not compete.
// Hosts: www.archive-finds.com (once bought and added to the Pages project) and archive.manifest-bq9.pages.dev (the
// preview of the "archive" branch, for testing). Change ARCH_VER after editing anything here (it keys the cached copies).
import { OLD_MONEY } from "./content.js";
import { P, score, shown, cutCls, imgSrc, thumbSrc, esc, setHidden, hiddenVer, AGENTS, DEFAULT_AGENT, DEFAULT_OFFER, SIGNUP, swapCounts } from "./site.js";
import { reportedIds } from "./reported.js";
import { PRODUCT_TPL } from "./pages.js";   // in the key of his kept pages: a new page template or catalogue starts fresh
import { archSeoPath, archHomeSection, archHomeLd, archFooterEdits, archPages } from "./archive_seo.js";

export const ARCH_VER = "a91";   // a91: his SEO words name USFans and its own offer, not Oopbuy and ¥3,500; homepage cards link USFans with his code in the HTML; no hidden Trustpilot line (5 Dec 2026); a90: sign-ups send his own code again, not Puro Classico's email (5 Dec 2026); a89: the app's new buttons beside a find's photo are hidden here (4 Dec 2026); a88: the main site's header logo is no longer preloaded on his pages, in the page or the Link header (4 Dec 2026); a87: an answer that says no-store (the app files asked for by a wrong hash) is not kept by his own cache; a86: his copies of /app.css and /app.js carry this mark in their address, now that the address no longer changes with every catalogue update (4 Dec 2026); a84: /links for Lu1s_10 (owner, 3 Dec 2026); a83: one homepage button in the middle (owner, 3 Dec 2026: "make this be in the middle"); a82: lining numbers in the header name (3 Dec 2026); a81: Lu1s_10 (TikTok @luis9_k): his name, photo, USFans only with his code RUTSSN (owner, 3 Dec 2026); a80: the coupon button links to the Oopbuy sign-up (3 Dec 2026); a79: a neutral Archive Finds site: no creator, no TikTok or Discord, every agent with Oopbuy first and our codes (owner, 3 Dec 2026); a78: his stats count strictly (3 Dec 2026); a77: his Discord card on /links stands out (2 Dec 2026)
export const ARCHIVE_HOST = /^(www\.)?archive-finds\.com$|^archive\.manifest-bq9\.pages\.dev$/i;
export const isArchive = url => ARCHIVE_HOST.test(url.hostname);
export const MAIN = "https://www.puroclassico.com";
// The creator the site is built around (owner, 28 Nov 2026: "make it easy for me to swap out my friend from that site, so that
// its just a general archive finds site if i want"). Set CREATOR to null for a general Archive Finds site: no profile
// photo, handle, TikTok buttons or "from the videos" wording. To swap in someone else, change these fields (and the
// photo file). The agent codes (ARCHIVE_CODES below) are a separate switch.
// His main account (owner, 29 Nov 2026: "make the site go more with his main account ... use its profile picture"): the
// site carries its name (site), handle, photo and bio. It was built around his second account, @archivefinds10.
// Neutral since 3 Dec 2026 (owner: "rebrand archivefinds to a neutral archive finds website that has nothing to do with
// wishifinds or any tiktoks"): no creator. His fields were { name: "Wishi", site: "Wishifinds", handle: "wishifinds", ... }.
// Lu1s_10 since 3 Dec 2026 (owner: "Rebrand archive finds to instead of wishifinds make it customized for this guy"; he chose
// "USFans only, his code", the name "Lu1s_10", his TikTok photo and "Keep the green look"; no TikTok row, no /links).
export const CREATOR = { name: "Luis", site: "Lu1s_10", handle: "luis9_k", url: "https://www.tiktok.com/@luis9_k", avatar: "/img/archive/luis-160.webp", avatarLg: "/img/archive/luis-400.webp", bio: "Rep finds from my TikTok, with real QC photos." };
// The site's name: his (CREATOR.site), or Archive Finds without a creator. The header, titles, footer, app manifest,
// sign-in emails and his list emails (scripts/archive_mailer.py reads site from CREATOR) all use it.
export const SITE_NAME = (CREATOR && CREATOR.site) || "Archive Finds";
const BIO = (CREATOR && CREATOR.bio) || "Archive styled fit inspo.";
// His icons and share image: his profile photo (owner, 29 Nov 2026); the Archive Finds monogram without a creator. New
// file names, not new pictures under the old names: /img/* is kept 30 days by browsers and the CDN.
export const ICONS = CREATOR ? { fav: "/img/archive/luis-favicon.png", apple: "/img/archive/luis-apple-touch.png", i192: "/img/archive/luis-192.png", i512: "/img/archive/luis-512.png", og: "/img/archive/og-luis.jpg" }
  : { fav: "/img/archive/favicon.png", apple: "/img/archive/apple-touch-icon.png", i192: "/img/archive/icon-192.png", i512: "/img/archive/icon-512.png", og: "/img/archive/og.jpg" };
// Whose codes the sign-up card and the emails name ("Wishi's codes"); without a creator: "the codes". The emails
// (scripts/archive_mailer.py) read CREATOR, ARCHIVE_CODES, AGENT_SIGNUP, COUPONS and the Discord link in LINKS from this
// file, so the site and the emails change together (owner, 29 Nov 2026: the site and its email list are the owner's).
const WHOSE = CREATOR && CREATOR.name ? CREATOR.name + "'s" : "the";
const TT = CREATOR || { handle: "", url: "" };

// His agent codes, keyed by ours (REFS in site.js, plus the MyCNBox sign-up code AACPYA and the KakoBuy sign-up code).
// Empty until he sends them; until then every link keeps ours. Example: { LHYDVW: "<his MyCNBox referId>",
// AACPYA: "<his MyCNBox invite code>", w5war: "<his KakoBuy code>", LHQC0OS8O: "<his Oopbuy invite code>" }.
export const ARCHIVE_CODES = { VKZFJG: "RUTSSN" };   // his USFans code on every USFans link (owner, 3 Dec 2026, from his Beacons link usfans.com/register?ref=RUTSSN)
// One agent only (owner, 28 Nov 2026: "make it only for kakobuy"): every Buy button opens KakoBuy, the other agents'
// buttons, menus and logo rows are hidden, and the other agents' pages send visitors to his KakoBuy spreadsheet.
// ONLY_AGENT = null brings every agent back.
export const LINKS_PAGE = true;   // /links, his link in bio (owner, 3 Dec 2026: "make a /links"; off a few hours that day)
export const ONLY_AGENT = "usfans";   // USFans only with his code (owner, 3 Dec 2026); it was null (every agent) and before that "kakobuy"
// The one agent's name, sign-up and new-user offer. USFans: the offer as his Beacons page names it ("3x 40% Off shipping";
// the coupon amount differs between his Beacons and his TikTok bio, and USFans' own sign-up page shows none, 3 Dec 2026).
const ONE = ONLY_AGENT || DEFAULT_AGENT, ONE_NAME = AGENTS[ONE].name;
const ONE_REG = {
  usfans: { url: `https://www.usfans.com/register?ref=${ARCHIVE_CODES.VKZFJG || "VKZFJG"}`, offer: "40% off shipping 3 times and new-user coupons", short: "3x 40% off shipping" },
  kakobuy: { url: `https://ikako.vip/r/${ARCHIVE_CODES.w5war || "w5war"}`, offer: "up to $410 in coupons, mostly for shipping", short: "Up to $410 in coupons" },
};
const AGENT_SIGNUP = ONLY_AGENT && ONE_REG[ONLY_AGENT] ? ONE_REG[ONLY_AGENT].url : SIGNUP[DEFAULT_AGENT].url;   // the default agent's sign-up with our code without one agent (Oopbuy, 3 Dec 2026)
const ONE_OFFER = ONLY_AGENT && ONE_REG[ONLY_AGENT] ? ONE_REG[ONLY_AGENT].offer : "up to ¥3,500 in coupons";
const ONE_SHORT = ONLY_AGENT && ONE_REG[ONLY_AGENT] ? ONE_REG[ONLY_AGENT].short : "Up to ¥3,500 in coupons";
// The agent and its offer for the words of his SEO pages, his homepage's about block and FAQ, and /llms.txt
// (archive_seo.js, the {agent} and {offer} of archive_seo_copy.js). They were written for Oopbuy and its ¥3,500 on the
// neutral site, so on Lu1s_10 they said a USFans sign-up gets ¥3,500 in coupons (SEO check, 5 Dec 2026). "a" or "an"
// goes by the name's sound: a USFans, a KakoBuy, an Oopbuy.
export const ARCH_AGENT = { name: ONE_NAME, only: !!ONLY_AGENT, offer: ONE_OFFER, a: /^[AEIO]/i.test(ONE_NAME) ? "an" : "a" };

// ---------------------------------------------------------------- his finds
const norm = s => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "");
const EXTRA = ["Tommy Hilfiger", "Abercrombie & Fitch", "Hollister", "American Eagle", "Gant", "Nautica", "Diesel", "True Religion", "Von Dutch",
  "Ed Hardy", "Levis", "Levi's", "Carhartt", "Dickies", "Timberland", "UGG", "Canada Goose", "The North Face", "Stone Island", "CP Company",
  "C.P. Company", "Arc'teryx", "Fred Perry", "Calvin Klein", "Hugo Boss", "Armani", "Emporio Armani", "Patagonia", "Hermès"];
const BRANDS = new Set(OLD_MONEY.brands.concat(OLD_MONEY.linked || [], EXTRA).map(norm));
const SOFT = /\b(cable.?knit|cashmere|merino|quarter.?zip|oxford shirt|loafers?|penny|boat shoes?|knit polo|polo shirt|cardigan|chinos?|quilted|harrington|tweed|linen shirt|gilet|varsity|rugby)\b/i;
export const archiveKeep = p => !!p && (BRANDS.has(norm(p.brand)) || SOFT.test(p.title || ""));
// Every find on his site (owner, 28 Nov 2026: "every find"), his style (archiveKeep) right after the partner finds: in his
// catalogue his style gets the Archive mark ("ar"), which the app ranks right after the partner finds (index.html arFirst),
// and his server cards are ordered the same way (archiveOrder). false: only his style of finds, as before.
export const ARCH_ALL = true;
export const archiveShow = p => ARCH_ALL || archiveKeep(p);
export const archiveRows = rows => ARCH_ALL ? rows.map(p => p && !p.ar && archiveKeep(p) ? { ...p, ar: 1 } : p) : rows.filter(archiveKeep);
export function archiveOrder(list) {
  if (!ARCH_ALL) return list.filter(archiveKeep);
  const a = [], b = [], c = [];
  for (const p of list) (score(p) >= 1e15 ? a : p.ar || archiveKeep(p) ? b : c).push(p);
  return a.concat(b, c);
}

let _cnt = null, _cntAt = 0, _cntV = -1;
const plus = n => (Math.floor(n / 100) * 100).toLocaleString("en-US") + "+";
export function archiveCounts() {
  if (!_cnt || Date.now() - _cntAt > 600000 || _cntV !== hiddenVer()) {   // the finds a visitor sees: hidden ones (reported.json) left out
    const l = P.filter(p => archiveShow(p) && shown(p));
    _cnt = { n: l.length, plus: plus(l.length), qc: plus(l.filter(p => p.qc >= 1).length) }; _cntAt = Date.now(); _cntV = hiddenVer();
  }
  return _cnt;
}

// ---------------------------------------------------------------- his TikTok on the homepage
// His video series as tiles in his cover style, each opening those finds; the photo is his best matching cut-out.
const SERIES = [
  ["Best Winter", "Jackets", "", "/spreadsheet?cat=Outerwear", p => p.cat === "Outerwear" && /jacket|puffer|parka|coat/i.test(p.title || "")],
  ["Best Winter", "Hoodies", "", "/spreadsheet?q=hoodie", p => /hoodie/i.test(p.title || "")],
  ["Knitwear", "you need", "", "/spreadsheet?q=knit", p => /knit|sweater|cardigan|jumper/i.test(p.title || "")],
  ["Clean Outfits", "you need", "(navy edition)", "/spreadsheet?q=navy", p => /navy/i.test(p.title || "") && p.cat !== "Accessories"],
  ["Polo", "Ralph Lauren", "", "/brand/ralph-lauren", p => p.brand === "Ralph Lauren"],
  ["Shoes", "for the fit", "", "/spreadsheet?cat=Shoes", p => p.cat === "Shoes"],
];
let _picks = null, _picksAt = 0;
function seriesPicks() {
  if (!_picks || Date.now() - _picksAt > 600000) {
    const pool = P.filter(p => archiveKeep(p) && shown(p) && p.img && cutCls(p)).sort((a, b) => score(b) - score(a)), used = new Set();
    _picks = SERIES.map(s => { const p = pool.find(x => !used.has(x.id) && s[4](x)); if (p) used.add(p.id); return p || null; });
    _picksAt = Date.now();
  }
  return _picks;
}
// His real TikToks (scripts/archive_tiktok.py, every 4 hours): newest posts with copied covers, follower and like counts.
const TT_JSON = "https://uptpghuduqjqmrxwatbm.supabase.co/storage/v1/object/public/products/archive/tiktok.json";
let _tt = null, _ttAt = 0;
export async function archiveTikTok() {
  if (!CREATOR) return null;
  if (_tt && Date.now() - _ttAt < 600000) return _tt;
  try { const r = await fetch(TT_JSON, { cf: { cacheTtl: 600, cacheEverything: true } }); if (r.ok) { const j = await r.json(); if (j && Array.isArray(j.videos)) { _tt = j; _ttAt = Date.now(); } } } catch (e) {}
  return _tt;
}
const kfmt = n => n >= 1e6 ? (n / 1e6).toFixed(1).replace(/\.0$/, "") + "M" : n >= 1e3 ? (n / 1e3).toFixed(n >= 1e4 ? 0 : 1).replace(/\.0$/, "") + "K" : String(n || 0);
const caption = d => { const t = String(d || "").replace(/#\S+/g, "").replace(/\s+/g, " ").trim(); return t ? t.charAt(0).toUpperCase() + t.slice(1, 60) : "Watch on TikTok"; };
// His TikTok row under the profile (owner, 28 Nov 2026: "remove the tiktoks"). true puts it back.
const SHOW_VIDEOS = false;
function videosHtml(tt) {
  // owner, 28 Nov 2026: "only have the most viral tiktoks here and make this section way smaller": his 5 most viewed posts
  // (10K views or more where there are enough), in one small row
  const all = (tt && tt.videos || []).filter(x => x.cover).sort((a, b) => (b.plays || 0) - (a.plays || 0));
  // owner, 28 Nov 2026: "this section cover the whole line (add more tiktoks to the right)": his most viewed first, 8 to a row
  const v = all.slice(0, 10);
  if (v.length < 3) return seriesHtml();
  const tiles = v.map(x => `<a class="afx-vid" href="https://www.tiktok.com/@${TT.handle}/video/${esc(x.id)}" target="_blank" rel="noopener">` +
    `<img src="${esc(x.cover)}" alt="${esc(caption(x.desc))}" loading="lazy" decoding="async" width="480" height="640">` +
    `<span class="afx-vid-b"><span class="afx-vid-t">${esc(caption(x.desc))}</span><span class="afx-vid-v">${PLAY_ICON}${kfmt(x.plays)}</span></span></a>`).join("");
  return `<section class="afx-series" aria-labelledby="afx-series-h"><div class="afx-series-in"><div class="afx-series-top"><h2 id="afx-series-h">Recent <em class="afx-em">TikToks</em></h2>` +
    `<a href="${TT.url}" target="_blank" rel="noopener">See all ${tt.posts ? kfmt(tt.posts) + " " : ""}posts</a></div><div class="afx-vids">${tiles}</div></div></section>`;
}
const PLAY_ICON = '<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true" fill="currentColor"><path d="M8 5.5v13l11-6.5z"/></svg>';
const TT_ICON = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="currentColor"><path d="M16.6 5.82A4.28 4.28 0 0 1 15.54 3h-3.09v12.4a2.59 2.59 0 1 1-2.59-2.6c.27 0 .53.04.77.12V9.77a5.7 5.7 0 0 0-.77-.05A5.68 5.68 0 1 0 15.54 15.4V9.01a7.35 7.35 0 0 0 4.3 1.38V7.3a4.3 4.3 0 0 1-3.24-1.48z"/></svg>';
function profileHtml(c, tt) {
  if (!CREATOR) return `<h1 class="hero-h v9-hero-h afx-name" id="v9-hero-title">${esc(SITE_NAME)}</h1>` +
    `<p class="afx-bio">Old money and 2000s finds in one sheet: ${c.plus} finds, real QC photos and ${ONLY_AGENT ? "one-tap " + ONE_NAME + " links" : "one-tap links for your agent"}.</p>` +
    linksHtml();
  if (tt && tt.handle && tt.handle !== TT.handle) tt = null;   // TikTok numbers and photo of another account (the sync has not run yet)
  return `<div class="afx-prof"><a class="afx-av" href="${TT.url}" target="_blank" rel="noopener" aria-label="${esc(SITE_NAME)} on TikTok"><img src="${esc((tt && tt.avatar) || CREATOR.avatarLg || CREATOR.avatar)}" width="96" height="96" alt="${esc(SITE_NAME)}"></a>` +
    `<div class="afx-id"><h1 class="afx-name" id="v9-hero-title">${esc(SITE_NAME)}</h1><span class="afx-stats"><a class="afx-handle" href="${TT.url}" target="_blank" rel="noopener">@${TT.handle}</a>` +
    (tt && tt.followers ? `<span class="afx-sep" aria-hidden="true"> · </span><span><b>${kfmt(tt.followers)}</b> followers <span aria-hidden="true">·</span> <b>${kfmt(tt.likes)}</b> likes</span>` : "") + `</span></div></div>` +
    `<p class="afx-bio">${esc(CREATOR.bio)}</p>` +
    linksHtml();
}
// His link-in-bio (owner, 28 Nov 2026: "make it a full replacer for beacons.ai/wishifinds ... so he can have it in his bio
// easily without losing anything"): every link of his Beacons page as a button under his profile, codes with a copy
// button. To add one: { t: "Label", s: "small line", u: "https://...", code: "CODE" (optional), icon: "tiktok" | "discord" |
// "kakobuy" | "link" (optional), main: true (the cream button) }.
// From his Beacons page (beacons.ai/wishifinds, owner 28 Nov 2026). The spreadsheet button there is this site itself.
export const LINKS = [
  { t: ONLY_AGENT ? ONE_SHORT : "Get up to ¥3,500 in coupons", s: "Sign up to " + ONE_NAME + (CREATOR ? " with " + WHOSE + " code" : ""), u: AGENT_SIGNUP, icon: ONE, main: true },
];   // no Discord (owner, 3 Dec 2026: nothing of Wishifinds; his Discord was the second button)
const ARCH_DISCORD = (LINKS.find(x => x && x.icon === "discord") || {}).u || "";
// His coupon codes (Beacons, "Coupons"), each with a copy button.
export const COUPONS = [];   // his codes wishi20 and wishi15 went with the neutral site (3 Dec 2026)
const LINK_ICONS = {
  kakobuy: '<img src="/img/agents/kakobuy.webp?v=2" width="26" height="26" alt="">',
  oopbuy: '<img src="/img/agents/oopbuy.webp" width="26" height="26" alt="">',
  usfans: '<img src="/img/agents/usfans.webp" width="26" height="26" alt="">',
  tiktok: '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="currentColor"><path d="M16.6 5.82A4.28 4.28 0 0 1 15.54 3h-3.09v12.4a2.59 2.59 0 1 1-2.59-2.6c.27 0 .53.04.77.12V9.77a5.7 5.7 0 0 0-.77-.05A5.68 5.68 0 1 0 15.54 15.4V9.01a7.35 7.35 0 0 0 4.3 1.38V7.3a4.3 4.3 0 0 1-3.24-1.48z"/></svg>',
  discord: '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="#fff"><path d="M20.317 4.37a19.79 19.79 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.865-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.74 19.74 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.874-1.295 1.226-1.994a.076.076 0 0 0-.041-.106 13.1 13.1 0 0 1-1.872-.892.077.077 0 0 1-.008-.128c.126-.094.252-.192.372-.291a.074.074 0 0 1 .078-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.009c.12.1.246.198.373.292a.077.077 0 0 1-.006.127 12.3 12.3 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.84 19.84 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.03zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z"/></svg>',
  link: '<svg viewBox="0 0 24 24" width="19" height="19" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M10 14a5 5 0 0 0 7.07 0l2.83-2.83a5 5 0 0 0-7.07-7.07L11.5 5.5"/><path d="M14 10a5 5 0 0 0-7.07 0L4.1 12.83a5 5 0 0 0 7.07 7.07l1.33-1.33"/></svg>',
};
const COPY_ICON = '<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="11" height="11" rx="1.5"/><path d="M5 15V5a1 1 0 0 1 1-1h10"/></svg>';
const COPY_JS = `<script>document.addEventListener("click",function(e){var b=e.target.closest&&e.target.closest("[data-copy]");if(!b)return;e.preventDefault();e.stopPropagation();var c=b.getAttribute("data-copy"),d=function(){if(b.classList.contains("on"))return;var o=b.innerHTML;b.textContent="Copied";b.classList.add("on");setTimeout(function(){b.innerHTML=o;b.classList.remove("on")},1400)};try{navigator.clipboard.writeText(c).then(d,d)}catch(x){d()}AFB({a:"code",c:c})},true);` +
  // his /stats (scripts/archive_stats.py): copied codes and Discord button clicks, counted like Buy clicks (functions/api/click.js)
  `function AFB(o){try{o.pg=location.pathname;navigator.sendBeacon("/api/click",new Blob([JSON.stringify(o)],{type:"application/json"}))}catch(x){}}` +
  `document.addEventListener("click",function(e){var a=e.target.closest&&e.target.closest('a[href*="discord."]');if(a)AFB({a:"discord"})},true)</script>`;
function linksHtml() {
  const L = LINKS.filter(x => x && x.u && (x.icon !== "kakobuy" || ONLY_AGENT));   // the default agent's button always shows
  if (!L.length) return "";
  const cp = COUPONS.length ? `<div class="afx-cps"><div class="afx-cps-h">Codes</div>${COUPONS.map(([c, d]) => `<div class="afx-cp"><span class="afx-cp-x"><b>${esc(c)}</b> ${esc(d)}</span>` +
    `<button type="button" class="afx-copy" data-copy="${esc(c)}" aria-label="Copy code ${esc(c)}">${COPY_ICON}<span>Copy</span></button></div>`).join("")}</div>` : "";
  return `<div class="afx-links">${L.map(x => `<a class="afx-link${x.main ? " main" : ""}" href="${esc(x.u)}" target="_blank" rel="${SIGNUP[x.icon] || ONE_REG[x.icon] ? "sponsored noopener" : "noopener"}">` +
    `<span class="afx-link-i is-${esc(x.icon || "link")}">${LINK_ICONS[x.icon] || LINK_ICONS.link}</span><span class="afx-link-x"><span class="afx-link-t">${esc(x.t)}</span>${x.s ? `<span class="afx-link-s">${esc(x.s)}</span>` : ""}</span>` +
    (x.code ? `<button type="button" class="afx-copy" data-copy="${esc(x.code)}" aria-label="Copy code ${esc(x.code)}">${esc(x.code)}</button>` : "") + `</a>`).join("")}${cp}</div>` + COPY_JS;
}
function seriesHtml() {
  const picks = seriesPicks();
  const tiles = SERIES.map(([a, b, ed, href], i) => {
    const p = picks[i], src = p ? imgSrc(p) : "";
    return `<a class="afx-tile" href="${href}"><span class="afx-tt"><span>${esc(a)}</span><span class="afx-tt2">${esc(b)}</span>${ed ? `<span class="afx-ed">${esc(ed)}</span>` : ""}</span>` +
      (src ? `<img src="${esc(thumbSrc(src).replace(MAIN, ""))}" alt="${esc(p.title)}" loading="lazy" decoding="async">` : "") + `</a>`;
  }).join("");
  return `<section class="afx-series" aria-labelledby="afx-series-h"><div class="afx-series-in"><div class="afx-series-top"><h2 id="afx-series-h">${CREATOR ? "From the videos" : "The edits"}</h2>` +
    (CREATOR ? `<a href="${TT.url}" target="_blank" rel="noopener">See them on TikTok</a>` : "") + `</div><div class="afx-row">${tiles}</div></div></section>`;
}

// ---------------------------------------------------------------- his look
const PALETTE = `--ground:#052419;--surface:#0A2E21;--surface-2:#0F3628;--muted-bg:#0F3628;--ink:#F1DFC1;--ink-2:#E2D0B0;--muted:#B9AB8F;--faint:#A3967C;
--line:rgba(241,223,193,.12);--line-2:rgba(241,223,193,.2);--input:rgba(241,223,193,.2);--ring:#C9B48E;--input-line:rgba(241,223,193,.45);
--fill:#F1DFC1;--fill-ink:#052419;--fill-hover:#E6CFA8;--accent:#F1DFC1;--brand-red:#F1DFC1;--brand-red-hover:#E6CFA8;--well:#0E3427;--tile-bg:#0E3427;--studio-a:#0E3427;--studio-b:#0E3427;
--hdr:rgba(5,36,25,.72);--hdr-solid:#052419;--glass:rgba(5,36,25,.72);--glass-fill:rgba(10,46,33,.92);--glass-solid:#0A2E21;--pill-line:rgba(241,223,193,.18);--pill-bg:rgba(10,46,33,.72);
--v8-chip:#0A2E21;--v8-ring-well:#052419;--v8-ring-gap:#F1DFC1;--photo-edge:rgba(241,223,193,.1);--sk-tile:#0E3427;--sk-band:rgba(241,223,193,.06);
--bg:#052419;--hover:#0F3628;--header:rgba(5,36,25,.72);--header-solid:#052419;--pill-out:rgba(241,223,193,.18);--pill-out-fill:rgba(10,46,33,.72);--card:#0A2E21;--text:#F1DFC1;--bg2:#0A2E21;
--_fg:#F1DFC1;--_mutfg:#B9AB8F;--_bd:rgba(241,223,193,.14);color-scheme:dark`;
const SERIF = `"Playfair Display",Georgia,"Times New Roman",serif`;
const TILES = ":is(.card .thumb,.gmain,.sim-thumb,.ftile,.pcs-well,.thumbs .qcthumb-btn,.ci,.pimg)";
export const ARCH_CSS = `<style id="af-css">
:root,:root[data-theme="dark"],:root[data-theme="light"]{${PALETTE}}
html,body{background:#052419!important;color:#F1DFC1}
body{background-image:none!important}
html[data-site] body :is(h1,h2,.v9-hero-h,.v9-head h2,.hx-top h1,.hx-title,.hx-h2,.sp-h,.pp-title,.pt h1,.gh1,.afx-name){font-family:${SERIF}!important;font-weight:600!important;letter-spacing:0!important}
.brand-img,header.h .logo{display:none!important}
header.h .w>a:first-child{text-decoration:none!important}
${CREATOR ? `a.brand,header.h .w>a:first-child{display:inline-flex!important;align-items:center;gap:10px}
a.brand::before,header.h .w>a:first-child::before{content:"";flex:none;width:30px;height:30px;border-radius:50%;background:url(${CREATOR.avatar}) center/cover;box-shadow:0 0 0 1.5px rgba(241,223,193,.55)}` : ""}
a.brand::after,header.h .w>a:first-child::after{content:"${SITE_NAME}";font:600 23px/1 ${SERIF};color:#F1DFC1;white-space:nowrap;letter-spacing:.005em}
@media (max-width:560px){a.brand::after,header.h .w>a:first-child::after{font-size:20px}}
html[data-one-agent] :is(.v9-ag,.hx-shop,.buy-more,.buy-dd-caret,.buy-dd-menu,#set-agents,.set-row:has(#set-agents),.pcwf-agents,#pcwf-agents),
#auth-btn,#acct-menu,#gate,#aff-signin,.v9-tp,.v9-trust-sep,#pc-mycnbox-btn,[href*="discord.gg"],button.fav,[data-fav],.saved-chip,#saved-chip,#pp-saved{display:none!important}
#pc-ask,.pc-askrow,#pd-ask,.pd-ask{display:none!important}   /* no AI assistant on his site (owner, 29 Nov 2026: "remove this") */
html:root[data-theme] ${TILES}.pc-cut,html:root[data-theme] ${TILES}{--well:#0E3427;background:#0E3427!important}
html:root[data-theme] ${TILES}.pc-cut img{mix-blend-mode:normal!important;filter:none!important}
.v9-btn-primary,.btn.primary{background:#F1DFC1!important;color:#052419!important;border-color:#F1DFC1!important}
::selection{background:rgba(241,223,193,.28)}
.afx-prof{display:flex;align-items:center;gap:18px;justify-content:center;margin:4px 0 0}
.afx-av{flex:none;display:block;width:96px;height:96px;border-radius:50%;padding:3px;background:linear-gradient(135deg,#F1DFC1,#8C7A57);box-shadow:0 10px 30px rgba(0,0,0,.35)}
.afx-av img{display:block;width:90px;height:90px;border-radius:50%;object-fit:cover;border:3px solid #052419}
.afx-id{display:grid;gap:4px;text-align:left}
.afx-name{margin:0!important;font:600 clamp(34px,4.6vw,54px)/1 ${SERIF}!important;color:#F1DFC1}
.afx-handle{font:500 15px/1.2 Inter,system-ui,sans-serif;color:#B9AB8F;text-decoration:none}
.afx-handle:hover{color:#F1DFC1}
.afx-bio{max-width:560px;margin:16px auto 0;font:400 17px/1.55 Inter,system-ui,sans-serif;color:#E2D0B0;text-align:center;text-wrap:balance}
.afx-acts{display:flex;flex-wrap:wrap;gap:10px;justify-content:center;margin:16px 0 6px}
.afx-links{display:grid;gap:10px;width:100%;max-width:560px;margin:18px auto 8px}
.afx-link{display:flex;align-items:center;gap:12px;min-height:58px;padding:9px 12px 9px 10px;border-radius:16px;border:1px solid rgba(241,223,193,.22);background:rgba(10,46,33,.7);color:#F1DFC1;text-decoration:none;text-align:left;transition:border-color .15s,background .15s,transform .15s cubic-bezier(.22,1,.36,1)}
.afx-link:hover{border-color:rgba(241,223,193,.5);background:#0F3628}
.afx-link:active{transform:scale(.99)}
.afx-link.main{background:#F1DFC1;color:#052419;border-color:#F1DFC1}
.afx-link.main:hover{background:#E6CFA8}
.afx-link-i{flex:none;display:grid;place-items:center;width:38px;height:38px;border-radius:50%;background:rgba(241,223,193,.1)}
.afx-link.main .afx-link-i{background:#052419;color:#F1DFC1}
.afx-link-i img{border-radius:50%}
.afx-link-x{flex:1;min-width:0;display:grid;gap:1px}
.afx-link-t{font:600 15.5px/1.25 Inter,system-ui,sans-serif}
.afx-link-s{font:400 13px/1.3 Inter,system-ui,sans-serif;opacity:.78;overflow-wrap:anywhere}
.afx-copy{flex:none;height:34px;padding:0 12px;border-radius:999px;border:1px dashed currentColor;background:transparent;color:inherit;font:700 13px/1 ui-monospace,SFMono-Regular,Menlo,monospace;letter-spacing:.04em;cursor:pointer}
.afx-copy.on{border-style:solid}
.afx-cps{display:grid;gap:8px;padding:14px;border-radius:16px;border:1px solid rgba(241,223,193,.22);background:rgba(10,46,33,.7);text-align:left}
.afx-cps-h{font:600 18px/1.1 ${SERIF};color:#F1DFC1;margin:0 0 2px 2px}
.afx-cp{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:8px 8px 8px 12px;border-radius:12px;background:rgba(241,223,193,.06)}
.afx-cp-x{font:400 14.5px/1.35 Inter,system-ui,sans-serif;color:#E2D0B0}
.afx-cp-x b{font:700 14.5px ui-monospace,SFMono-Regular,Menlo,monospace;color:#F1DFC1;letter-spacing:.03em;margin-right:4px}
.afx-join{display:inline-flex;align-items:center;gap:8px;height:42px;padding:0 18px 0 10px;border-radius:999px;background:#F1DFC1;color:#052419;text-decoration:none;font:600 14px Inter,system-ui,sans-serif}
.afx-join img{border-radius:50%}
.afx-join:hover{background:#E6CFA8}
.afx-follow{display:inline-flex;align-items:center;gap:8px;height:42px;padding:0 18px;border-radius:999px;border:1px solid rgba(241,223,193,.4);color:#F1DFC1;text-decoration:none;font:600 14px Inter,system-ui,sans-serif;transition:background .15s,border-color .15s}
.afx-follow:hover{background:rgba(241,223,193,.08);border-color:#F1DFC1}
.afx-stats{font:400 14px/1.3 Inter,system-ui,sans-serif;color:#B9AB8F}.afx-stats b{color:#F1DFC1;font-weight:600}
.afx-vids{display:grid;grid-template-columns:repeat(8,minmax(0,1fr));gap:10px}
@media (max-width:1000px){.afx-vids{display:flex;overflow-x:auto;scroll-snap-type:x mandatory;padding-bottom:4px;scrollbar-width:none}.afx-vids::-webkit-scrollbar{display:none}.afx-vid{flex:0 0 150px;scroll-snap-align:start}}
@media (max-width:560px){.afx-vid{flex-basis:30%}}
.afx-vid{position:relative;display:block;aspect-ratio:3/4;border-radius:12px;overflow:hidden;background:#0A2E21;border:1px solid rgba(241,223,193,.14);text-decoration:none;transition:transform .2s cubic-bezier(.22,1,.36,1),border-color .2s}
.afx-vid img{display:block;width:100%;height:100%;object-fit:cover}
.afx-vid:hover{transform:translateY(-3px);border-color:rgba(241,223,193,.4)}
.afx-vid-b{position:absolute;inset:auto 0 0;display:grid;gap:2px;padding:22px 8px 7px;background:linear-gradient(transparent,rgba(3,20,14,.92))}
.afx-vid-t{display:none!important;font:600 12px/1.3 Inter,system-ui,sans-serif;color:#F1DFC1;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.afx-vid-v{display:inline-flex;align-items:center;gap:3px;font:600 12px Inter,system-ui,sans-serif;color:#F1DFC1}
.afx-series:has(.afx-vids) .afx-series-top{margin:14px 0 10px}
.afx-series:has(.afx-vids) .afx-series-top h2{font-size:20px}
.afx-foot{margin-top:56px;border-top:1px solid rgba(241,223,193,.12);background:#041c14}
.afx-foot-in{max-width:1280px;margin:0 auto;padding:40px max(16px,env(safe-area-inset-left)) calc(40px + env(safe-area-inset-bottom));display:grid;gap:12px;justify-items:center;text-align:center}
.afx-foot-brand{font:600 26px/1 ${SERIF};color:#F1DFC1;text-decoration:none}
.afx-foot p{margin:0;font:400 14px/1.6 Inter,system-ui,sans-serif;color:#B9AB8F;max-width:560px}
.afx-foot-links{display:flex;flex-wrap:wrap;justify-content:center;gap:8px 20px}
.afx-foot-links a{font:500 14px Inter,system-ui,sans-serif;color:#E2D0B0;text-decoration:none}
.afx-foot-links a:hover{color:#F1DFC1;text-decoration:underline;text-underline-offset:3px}
.afx-foot-edits{max-width:760px}.afx-foot-edits a{font:italic 500 15px/1.4 ${SERIF};color:#F1DFC1}
.afx-tips{margin:6px 0 0;padding-left:20px}.afx-tips li{margin:4px 0}
html[data-site] footer:not(.afx-foot),html[data-site] .hx-home,html[data-site] .v9-mini,#theme,#tools-btn,html[data-site] .pref-theme,html[data-site] #theme-menu,html[data-site] .hprefs .hseg,a[href="/how-to-order"],a[href="/guides"],a[href^="/guides/"],a[href="/tools"],a[href^="/tools/"],a[href="/about"]{display:none!important}
.afx-series{padding:8px 0 4px}
.afx-series-in{max-width:1280px;margin:0 auto;padding:0 max(16px,env(safe-area-inset-left))}
.afx-series-top{display:flex;align-items:baseline;justify-content:space-between;gap:12px;margin:18px 0 14px}
.afx-series-top h2{margin:0;font:600 28px/1.1 ${SERIF};color:#F1DFC1}
.afx-series-top a{font:500 14px Inter,system-ui,sans-serif;color:#B9AB8F;text-decoration:underline;text-underline-offset:3px}
.afx-row{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:14px}
@media (max-width:1000px){.afx-row{display:flex;overflow-x:auto;scroll-snap-type:x mandatory;padding-bottom:6px;scrollbar-width:none}.afx-row::-webkit-scrollbar{display:none}.afx-tile{flex:0 0 44%;scroll-snap-align:start}}
@media (max-width:560px){.afx-tile{flex-basis:58%}.afx-prof{gap:14px}.afx-av{width:78px;height:78px}.afx-av img{width:72px;height:72px}}
.afx-tile{position:relative;display:flex;flex-direction:column;align-items:center;aspect-ratio:3/4;padding:18px 12px 0;border-radius:14px;overflow:hidden;text-decoration:none;
  background:radial-gradient(circle at 50% 70%,#0F3A2B,#052419 72%),#052419;border:1px solid rgba(241,223,193,.14);transition:transform .2s cubic-bezier(.22,1,.36,1),border-color .2s}
.afx-tile::before{content:"";position:absolute;inset:0;background-image:radial-gradient(rgba(241,223,193,.55) .6px,transparent .7px);background-size:23px 29px;opacity:.18;pointer-events:none}
.afx-tile:hover{transform:translateY(-3px);border-color:rgba(241,223,193,.35)}
.afx-tt{position:relative;display:grid;text-align:center;font:600 clamp(19px,1.7vw,24px)/1.05 ${SERIF};color:#F1DFC1}
.afx-tt2{font-style:italic;font-weight:500}
.afx-ed{margin-top:4px;font:500 12px/1.2 ${SERIF};color:#C9B48E}
.afx-tile img{position:relative;margin-top:auto;width:88%;height:66%;object-fit:contain;object-position:bottom;filter:drop-shadow(0 14px 18px rgba(0,0,0,.45))}
@media (prefers-reduced-motion:reduce){.afx-tile,.afx-follow{transition:none}}
/* His own look (owner, 28 Nov 2026: "make the new website more on brand for him less like ours"): the look of his TikTok
   covers, not Puro Classico's. Serif titles with the last words in italic ("Fall Jackets you need"), film grain and dust
   on the green, square corners instead of pills, arch frames for the categories, cards as open photo plates with serif
   names and prices, buttons in small spaced capitals. The profile, links and codes take far less room
   (owner: "make all of this take up wayy less space"). */
:root,:root[data-theme="dark"],:root[data-theme="light"]{--r-card:4px;--r-well:3px;--r-pill:3px;--radius:4px;--_r:4px;--r-sm:3px;--r-md:4px;--r-lg:4px;--r-xl:4px;--card-pad:0px}
html[data-site] .hero{background:none!important}
html[data-site] .hero>*{position:relative}
html[data-site] :is(h1,h2,h3) em.afx-em,html[data-site] em.afx-em{font-family:${SERIF}!important;font-style:italic!important;font-weight:500!important;color:#E9D5B0}
html[data-site] .v9-hero-in{padding:18px var(--_gut) 4px!important;gap:10px!important}
html[data-site] .v9-hero-search{max-width:600px!important;margin:8px 0 0!important}
html[data-site] .v9-hero-actions{margin-top:0!important}
.afx-prof{gap:14px;margin:0}
.afx-av{width:66px;height:66px;padding:2px}
.afx-av img{width:62px;height:62px;border-width:2px}
.afx-id{gap:4px}
.afx-name{font-size:clamp(30px,2.4vw + 12px,42px)!important}
.afx-stats{font-size:13.5px}
.afx-handle{font-size:13.5px;color:#E2D0B0}
.afx-bio{margin:0 auto;font:italic 400 17px/1.45 ${SERIF};color:#E2D0B0}
.afx-bio span{font:400 14px/1.45 Inter,system-ui,sans-serif;font-style:normal;color:#B9AB8F;white-space:nowrap}
.afx-links{grid-template-columns:1fr 1fr;max-width:600px;gap:8px;margin:2px auto 0}
.afx-link:only-child{grid-column:1/-1;justify-self:center;width:min(100%,380px)}
.afx-link{min-height:50px;gap:10px;padding:6px 12px 6px 7px;border-radius:3px;background:rgba(10,46,33,.55)}
.afx-link-i{width:34px;height:34px}
.afx-link-i img{width:24px;height:24px}
.afx-link-i.is-kakobuy,.afx-link.main .afx-link-i.is-kakobuy{background:#fff;border-radius:9px}
.afx-link-i.is-kakobuy img{border-radius:0;width:22px;height:22px}
.afx-link-i.is-discord{background:#5865F2;border-radius:9px}
.afx-link-t{font:500 16px/1.2 ${SERIF}}
.afx-link-s{font:600 10px/1.3 Inter,system-ui,sans-serif;letter-spacing:.14em;text-transform:uppercase;opacity:.75}
.afx-cps{grid-column:1/-1;display:flex;flex-wrap:nowrap;align-items:center;gap:8px;padding:0;border:0;border-radius:0;background:none}
.afx-cps-h{flex:none;margin:0 4px 0 2px;font:600 10px/1 Inter,system-ui,sans-serif;letter-spacing:.16em;text-transform:uppercase;color:#C9B48E}
.afx-cp{flex:1 1 0;min-width:0;gap:6px;padding:4px 4px 4px 11px;border:1px dashed rgba(241,223,193,.4);border-radius:3px;background:rgba(241,223,193,.03)}
.afx-cp-x{font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.afx-cp-x b{font-size:13px}
.afx-copy{display:inline-flex;align-items:center;gap:6px;height:28px;padding:0 10px;border-radius:2px;border:1px solid rgba(241,223,193,.45);font:600 10px/1 Inter,system-ui,sans-serif;letter-spacing:.14em;text-transform:uppercase}
.afx-copy.on{background:#F1DFC1;color:#052419;border-color:#F1DFC1}
@media (max-width:560px){.afx-av{width:58px;height:58px}.afx-av img{width:54px;height:54px}.afx-prof{gap:12px}.afx-bio span{display:block}
  .afx-link{min-height:48px;padding:5px 8px 5px 5px;gap:8px}.afx-link-i{width:30px;height:30px}.afx-link-t{font-size:14.5px}.afx-link-s{font-size:9px;letter-spacing:.1em}
  .afx-cps-h{display:none}.afx-cp{padding-left:9px}.afx-cp-x,.afx-cp-x b{font-size:12.5px}.afx-copy{padding:0 8px}.afx-copy span{display:none}.afx-copy.on{font-size:9px;letter-spacing:.06em}
  .afx-stats{display:grid;gap:2px}.afx-sep{display:none}.afx-link-i{width:26px;height:26px}.afx-link-i img{width:20px;height:20px}.afx-link-i svg{width:17px;height:17px}.afx-link-t{font-size:14px}}
.afx-vids{grid-template-columns:repeat(10,minmax(0,1fr));gap:8px}
.afx-vid{border-radius:3px}
@media (max-width:1000px){.afx-vid{flex:0 0 112px}}
@media (max-width:560px){.afx-vid{flex-basis:26%}}
.afx-series:has(.afx-vids) .afx-series-top{margin:8px 0 8px}
.afx-series:has(.afx-vids) .afx-series-top h2{font-size:22px}
.afx-series-top a{font:italic 500 15px ${SERIF};color:#E2D0B0}
html[data-site] .v9-head .ic-tile,html[data-site] .v9-more .ic{display:none!important}
html[data-site] .v9-head h2{font-size:clamp(24px,1.4vw + 14px,32px)!important}
html[data-site] .v9-more{font:italic 500 16px/1 ${SERIF}!important;color:#E2D0B0!important;text-decoration:underline!important;text-underline-offset:4px;text-decoration-thickness:1px!important}
html[data-site] .v9-arr{border-radius:2px!important;border:1px solid rgba(241,223,193,.3)!important;background:transparent!important}
/* the app's round buttons beside a find's photo (4 Dec 2026, asked for on Puro Classico) are not part of this site's look */
html[data-site] #drawer .gmain .g-nav{display:none!important}
html[data-site] .v9-cat-ic{width:76px!important;height:96px!important;border-radius:999px 999px 3px 3px!important;overflow:hidden;
  background:radial-gradient(circle at 50% 72%,#14473A,#0A2E21 74%)!important;box-shadow:inset 0 0 0 1px rgba(241,223,193,.2)}
html[data-site] .v9-cat-ic img{width:62px!important;height:62px!important;object-fit:contain;margin-top:16px}
html[data-site] .v9-cat:hover .v9-cat-ic{box-shadow:inset 0 0 0 1px rgba(241,223,193,.55)}
html[data-site] .v9-cat-l{font:italic 500 16px/1.2 ${SERIF}!important;color:#F1DFC1!important}
html[data-site] body :is(#afx-x,*) :is(#afx-y,*) .card{background:transparent!important;border:0!important;box-shadow:none!important;padding:0!important}
html[data-site] body :is(#afx-x,*) :is(#afx-y,*) .card .thumb{border-radius:3px!important;box-shadow:inset 0 0 0 1px rgba(241,223,193,.1)!important}
html[data-site] body :is(#afx-x,*) :is(#afx-y,*) .card .body{padding:12px 2px 6px!important}
html[data-site] body :is(#afx-x,*) :is(#afx-y,*) .card .brand-line{font:600 10px/1.3 Inter,system-ui,sans-serif!important;letter-spacing:.18em!important;text-transform:uppercase!important;color:#C9B48E!important}
html[data-site] body :is(#afx-x,*) :is(#afx-y,*) .card .title{font:500 16px/1.3 ${SERIF}!important;color:#F1DFC1!important;letter-spacing:0!important}
html[data-site] body :is(#afx-x,*) :is(#afx-y,*) .card .title{min-height:0!important;margin-top:2px!important}
/* the list pages' server cards (pages.js grid(): his SEO pages, /best, /new) in the same open look as the app's cards
   (29 Nov 2026) */
html[data-site] body :is(#afx-x,*) :is(#afx-y,*) .c{background:transparent!important;border:0!important;box-shadow:none!important;padding:0!important}
html[data-site] body :is(#afx-x,*) :is(#afx-y,*) .c .ci{border-radius:3px!important;box-shadow:inset 0 0 0 1px rgba(241,223,193,.1)!important}
html[data-site] body :is(#afx-x,*) :is(#afx-y,*) .c .cb{padding:12px 2px 0!important}
html[data-site] body :is(#afx-x,*) :is(#afx-y,*) .c .cbr{font:600 10px/1.3 Inter,system-ui,sans-serif!important;letter-spacing:.18em!important;color:#C9B48E!important}
html[data-site] body :is(#afx-x,*) :is(#afx-y,*) .c .ct{min-height:0!important;margin-top:2px!important;font:500 16px/1.3 ${SERIF}!important;color:#F1DFC1!important;letter-spacing:0!important}
html[data-site] body :is(#afx-x,*) :is(#afx-y,*) .c .ca{align-items:center!important;padding:8px 2px 0!important}
html[data-site] body :is(#afx-x,*) :is(#afx-y,*) .c .cp{padding:0!important;font:600 19px/1 ${SERIF}!important;color:#F1DFC1!important;letter-spacing:0!important}
html[data-site] body :is(#afx-x,*) :is(#afx-y,*) .c .cbuy{flex:none!important;display:inline-flex!important;align-items:center;justify-content:center;height:32px!important;min-width:56px;padding:0 14px!important;border-radius:2px!important;
  background:transparent!important;color:#F1DFC1!important;border:1px solid rgba(241,223,193,.45)!important;font:600 10.5px/1 Inter,system-ui,sans-serif!important;letter-spacing:.16em!important;text-transform:uppercase!important}
html[data-site] body :is(#afx-x,*) :is(#afx-y,*) .c .cbuy:hover{background:#F1DFC1!important;color:#052419!important;border-color:#F1DFC1!important}
/* owner, 29 Nov 2026 ("make it same place on every product"): the brand and the name keep to one line each (a long name
   ends in "...", the full name is on the find's page and in its labels), so price and Buy sit at the same height on every
   card of a row, right under the name */
html[data-site] body :is(#afx-x,*) :is(#afx-y,*) .card :is(.title,.brand-line),html[data-site] body :is(#afx-x,*) :is(#afx-y,*) .c :is(.ct,.cbr){display:block!important;
  white-space:nowrap!important;overflow:hidden!important;text-overflow:ellipsis!important;-webkit-line-clamp:unset!important;-webkit-box-orient:unset!important;max-width:100%}
html[data-site] body :is(#afx-x,*) :is(#afx-y,*) .card .price-row{padding-top:0!important;min-height:32px!important;align-items:center!important}
html[data-site] body :is(#afx-x,*) :is(#afx-y,*) .card .card-acts{margin-top:8px!important}
html[data-site] body :is(#afx-x,*) :is(#afx-y,*) .card .price{font:600 19px/1 ${SERIF}!important;color:#F1DFC1!important;letter-spacing:0!important}
html[data-site] body :is(#afx-x,*) :is(#afx-y,*) .buy-pill{height:32px!important;border-radius:2px!important;background:transparent!important;color:#F1DFC1!important;border:1px solid rgba(241,223,193,.45)!important;
  font:600 10.5px/1 Inter,system-ui,sans-serif!important;letter-spacing:.16em!important;text-transform:uppercase!important}
html[data-site] body :is(#afx-x,*) :is(#afx-y,*) .buy-pill:hover{background:#F1DFC1!important;color:#052419!important;border-color:#F1DFC1!important}
html[data-site] :is(.v9-btn,.btn,.v9-btn-primary,.btn.primary){border-radius:2px!important;text-transform:uppercase;letter-spacing:.14em;font-size:12px!important}
html[data-site] :is(.v9-nav .v9-nl,.nl-pill){border-radius:999px!important}
html[data-site] kbd{display:none!important}
</style>`;
// Playfair Display from our own /fonts/ (latin, variable weight; OFL), preloaded and shown only once loaded (font-display
// block: from the cache on a refresh it is there at once), so his titles never jump from a stand-in font on a reload
// (owner, 29 Nov 2026: "make it so that when you refresh this search text doesnt lag")
const ARCH_HEAD = `<link rel="preload" href="/fonts/playfair-latin.woff2" as="font" type="font/woff2" crossorigin>` +
  `<link rel="preload" href="/fonts/playfair-italic-latin.woff2" as="font" type="font/woff2" crossorigin>` +
  `<style>@font-face{font-family:"Playfair Display";font-style:normal;font-weight:400 900;font-display:block;src:url(/fonts/playfair-latin.woff2) format("woff2")}` +
  `@font-face{font-family:"Playfair Display";font-style:italic;font-weight:400 900;font-display:block;src:url(/fonts/playfair-italic-latin.woff2) format("woff2")}/* lining numbers: Playfair's old-style "1" reads as an "i" in Lu1s_10 (3 Dec 2026) */*,*::before,*::after,html .afx-name{font-variant-numeric:lining-nums!important}</style>` +
  // his look is always dark green. Without his accounts: no sign-up card, welcome tour or agent chooser. With them (owner,
  // 29 Nov 2026: "make the signup process the same as on puroclassico.com"): the sign-up card opens like on Puro Classico
  // (never over the first page seen: after a find is opened or on the next page), then the tour (tourPatch below); Puro
  // Classico's old agent chooser (pc.wbpop.seen, pc.welcome) stays off. afx.flow: browsers that had the card and the tour
  // switched off by the old line get them once.
  `<script>try{var l=localStorage;l.setItem("manifest.theme","dark");` +
  `/*ACCT*/["pc.gate","pc.tut.seen","pc.wbpop.seen"].forEach(function(k){l.setItem(k,"1")});l.setItem("pc.welcome","3")}catch(e){}document.documentElement.setAttribute("data-theme","dark");document.documentElement.setAttribute("data-site","archive")` +
  (ONLY_AGENT ? `;document.documentElement.setAttribute("data-one-agent","${ONLY_AGENT}");document.documentElement.classList.add("agent-lock")` : "") + `</script>`;
// ?preview=visitor (owner, 29 Nov 2026: "send me a link where i can simulate the process"): this browser starts over as a
// first-time visitor (onboarding marks cleared, not saved finds or the account), then the sign-up card opens when a find is
// opened, as for a new visitor, even when signed in.
const ACCT_FLOW = 'if(/[?&]preview=visitor(&|$)/.test(location.search)){["pc.gate","pc.views","pc.tut.seen","pc.optin","pc.optin.asked","pc.optin.done","pc.agent.picked","pc.agent.saved","pc.taste","pc.size.asked","pc.hint.done","pc.body","pc.style","afx.flow"].forEach(function(k){l.removeItem(k)});try{sessionStorage.clear()}catch(e){}window.__pcPreview=1;history.replaceState(null,"",location.pathname)}' +
  'l.setItem("pc.wbpop.seen","1");l.setItem("pc.welcome","3");if(l.getItem("afx.flow")!=="1"){l.removeItem("pc.gate");l.removeItem("pc.tut.seen");l.setItem("afx.flow","1")}}catch(e){}';
// (29 Nov 2026: the pattern was /\/\*ACCT\*\/[^}]*\}catch.../, which stopped at the forEach's own "}" and never matched, so
// every visitor's card was marked as seen and never opened on his site)
const archHead = on => on ? ARCH_HEAD.replace(/\/\*ACCT\*\/[\s\S]*?\}catch\(e\)\{\}/, ACCT_FLOW) : ARCH_HEAD.replace("/*ACCT*/", "");
// The app's own words on his site (the T table in index.html, every language).
const ARCH_T = { v9_row_store: "Recommended finds", v9_most_popular: "Most wanted right now", v9_row_tops: "Hoodies & knits", v9_row_jackets: "Jackets you need", v9_row_shoes: "Shoes for the fit",
  v9_all_h: "The full sheet", v9_all_p: ARCH_ALL ? "Every find, archive pieces first." : "Every piece from the videos, filtered your way.", v9_cats_h: "Shop by category", v9_browse: "Browse the sheet",
  hero_h: SITE_NAME, footer: BIO, footer_line: BIO + " Buy links via your agent." };
Object.assign(ARCH_T, { gate_h: ONLY_AGENT ? "Get " + ONE_SHORT.replace(/^Up/, "up") : "Get up to ¥3,500 in coupons", gate_sub: ONLY_AGENT ? "Sign up free and we email you " + (CREATOR ? WHOSE + " " : "the ") + ONE_NAME + " link with " + ONE_OFFER + ", plus the best new finds." : "Sign up free and we email you up to ¥3,500 in " + AGENTS[DEFAULT_AGENT].name + " new-user coupons, plus the best new finds.",
  send_link: "Email me a code", gate_optin: "Email me new drops & deals", cont_guest: "Continue as guest", magic_title: "Sign in", magic_sub: "We email you a short code. No password to remember.",
  check_email: "Check your inbox for the code." });
if (ONLY_AGENT) Object.assign(ARCH_T, { v9_step1_h: "Make your " + ONE_NAME + " account", v9_step1_p: "Sign up free to " + ONE_NAME + " through " + (CREATOR ? WHOSE : "our") + " link. They buy from Chinese sellers for you." });
if (!CREATOR) ARCH_T.v9_all_p = "Every piece, filtered your way.";
const T_PATCH = `;(function(){try{var o=${JSON.stringify(ARCH_T)};for(var l in T)Object.assign(T[l],o)}catch(e){}})();\n`;

// ---------------------------------------------------------------- the rewrite
const reEsc = s => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const CODE_KEYS = Object.keys(ARCHIVE_CODES).filter(k => ARCHIVE_CODES[k]);
const CODE_RE = CODE_KEYS.length ? new RegExp(CODE_KEYS.map(reEsc).join("|"), "g") : null;
const BRAND_RE = /https?:\/\/(?:www\.)?puroclassico\.com|(?<![@.\w-])puroclassico\.com|Puro Classico|Puro classico|puro classico|PURO CLASSICO|PuroClassico/g;
function swap(s, origin, host) {
  if (CODE_RE) s = s.replace(CODE_RE, m => ARCHIVE_CODES[m]);
  s = s.replace(BRAND_RE, m => m.startsWith("http") ? origin : m.endsWith(".com") ? host : m === "PURO CLASSICO" ? SITE_NAME.toUpperCase() : m === "puro classico" ? SITE_NAME.toLowerCase() : SITE_NAME);
  const c = archiveCounts();
  return swapCounts(s, c.plus, c.qc);   // his two counts for the main site's, in one pass (site.js)
}
// The last words of each title in italic, like the titles on his covers ("Fall Jackets you need"): "Most wanted right now"
// -> "Most wanted <em>right now</em>". Page titles (h1) of more than 3 words (product names) stay as they are.
const AFX_JS = `<script>(function(){var E=function(s){return s.replace(/[&<>]/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;"}[c]})};` +
  `function em(el,h1){if(el.querySelector("em"))return;var t=el.textContent.trim();if(!t||t.length>44)return;var w=t.split(/\\s+/);if(w.length<2||(h1&&w.length>3))return;var n=/^(about|more|every|keep|from|all)$/i.test(w[0])?w.length-1:(w.length>=3?2:1);` +
  `el.innerHTML=E(w.slice(0,w.length-n).join(" "))+' <em class="afx-em">'+E(w.slice(-n).join(" "))+"</em>"}` +
  `function run(){var a=document.querySelectorAll("h1,h2");for(var i=0;i<a.length;i++){var h=a[i];if(h.closest(".afx-prof,.afx-foot,header,.afx-name"))continue;` +
  `var s=h.querySelector(":scope>span[data-i18n]");if(s){em(s,0);continue}if(h.children.length)continue;em(h,h.tagName==="H1")}}` +
  `var raf=0;function later(){if(raf)return;raf=requestAnimationFrame(function(){raf=0;run()})}run();` +
  `if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",run);try{new MutationObserver(later).observe(document.body,{childList:true,subtree:true,characterData:true})}catch(e){}})()</script>`;
function footerHtml(acct = { on: false }) {
  const links = (acct.on ? [["Sign in or join free", "/?signin=1"]] : []).concat(CREATOR ? [[`TikTok @${TT.handle}`, TT.url, 1]] : [], ONLY_AGENT ? [["Join " + ONE_NAME, AGENT_SIGNUP, 1]] : [], [["Privacy", "/privacy"], ["Terms", "/terms"]]);
  return `<footer class="afx-foot"><div class="afx-foot-in"><a class="afx-foot-brand" href="/">${esc(SITE_NAME)}</a><p>${CREATOR ? esc(CREATOR.bio) + " " : ""}Old money and 2000s finds, with real QC photos.</p>` +
    (archFooterEdits().length ? `<nav class="afx-foot-links afx-foot-edits" aria-label="The edits">${archFooterEdits().map(([t, u]) => `<a href="${u}">${esc(t)}</a>`).join("")}</nav>` : "") +
    `<div class="afx-foot-links">${links.map(([t, u, ext]) => `<a href="${u}"${ext ? ' target="_blank" rel="noopener"' : ""}>${esc(t)}</a>`).join("")}</div>` +
    `<p>${ONLY_AGENT ? "Links to " + ONE_NAME + " are affiliate links" : "Links to shopping agents are affiliate links"}: we may earn a commission at no extra cost to you. &copy; ${esc(SITE_NAME)}</p></div></footer>`;
}
// The italic last words of titles (AFX_JS's rule) already in the HTML, so the page does not change once its script runs:
// plain-text h1 and h2, and the app's row titles (their text from ARCH_T, as the app sets it).
const LEAD_WORD = /^(about|more|every|keep|from|all)$/i;
function emWords(t, h1) {
  const raw = t.trim(), w = raw.split(/\s+/);
  if (!raw || raw.length > 44 || w.length < 2 || (h1 && w.length > 3)) return null;
  // "About old money outfits" -> "About <em>old money outfits</em>": after a lead word, the whole subject (29 Nov 2026)
  const n = LEAD_WORD.test(w[0]) ? w.length - 1 : w.length >= 3 ? 2 : 1;
  return w.slice(0, w.length - n).join(" ") + ' <em class="afx-em">' + w.slice(-n).join(" ") + "</em>";
}
function emTitles(html) {
  // only outside <script> elements: a script that writes a title (the QC block's "Real QC photos") must stay as it is
  return html.split(/(<script\b[\s\S]*?<\/script>)/i).map((part, i) => i % 2 ? part : emTitlesIn(part)).join("");
}
// Links to pages his site does not have (the owner's guides, tools and about page, the other agents' spreadsheets) all
// redirected to his homepage: Google read about 25 of them on every page of his (29 Nov 2026). Out of the HTML: Puro
// Classico's app footer (hidden here), the other-agents row, a list item or menu entry that is only such a link, and a
// link list left empty; a link in running text keeps its words.
const deadHref = h => /^\/(?!\/)/.test(h) && archiveRedirect(h.split(/[?#]/)[0]) != null;
const LI_DEAD = /<li>\s*<a\b[^>]*?\bhref="([^"]*)"[^>]*>((?:(?!<\/?a\b|<\/?li\b)[\s\S])*?)<\/a>\s*<\/li>/g;
export function dropDeadLinks(html) {
  return html.split(/(<script\b[\s\S]*?<\/script>|<style\b[\s\S]*?<\/style>)/i).map((part, i) => {
    if (i % 2) return part;
    part = part.replace(/<footer>\s*<div class="wrap foot-bar">[\s\S]*?<\/footer>/, '<span id="foot-count" hidden></span>');   // the app's render() writes its count
    if (ONLY_AGENT) part = part.replace(/<div class="hx-shop">[\s\S]*?<\/div><\/div>/g, "");
    part = part.replace(LI_DEAD, (m, h) => deadHref(h) ? "" : m)
      .replace(/<div class="hx-group"><h3>[^<]*<\/h3><ul class="hx-links[^"]*"><\/ul><\/div>/g, "");
    return part.replace(/<a\b[^>]*?\bhref="([^"]*)"[^>]*>([\s\S]*?)<\/a>/g, (m, h, inner, off, all) => {
      if (!deadHref(h)) return m;
      const before = all.slice(Math.max(0, off - 40), off).replace(/\s+$/, ""), after = all.slice(off + m.length, off + m.length + 40).replace(/^\s+/, "");
      return before.endsWith(">") && after.startsWith("<") ? "" : inner;   // between tags: a menu entry; else running text
    });
  }).join("");
}
// His words (ARCH_T) already in the HTML for every element that shows one, so nothing changes once the app's script
// runs (owner, 29 Nov 2026: "this button on his site glitched when you refresh": "Browse Finds" became "Browse the
// sheet" a moment after the page showed). Only plain text right after the opening tag, outside scripts and styles.
function i18nNow(html) {
  return html.split(/(<script\b[\s\S]*?<\/script>|<style\b[\s\S]*?<\/style>)/i).map((part, i) => i % 2 ? part :
    part.replace(/(<[a-z0-9]+\b[^>]*\bdata-i18n="([a-z0-9_]+)"[^>]*>)([^<]+)(?=<)/gi, (m, open, key, text) =>
      ARCH_T[key] != null && text.trim() ? open + esc(ARCH_T[key]) : m)).join("");
}
function emTitlesIn(s) {
  s = s.replace(/<(h[12])((?:\s[^>]*)?)>([^<]{1,120})<\/\1>/g, (m, tag, attrs, text) => {
    if (/afx-name/.test(attrs)) return m;
    const e = emWords(text, tag === "h1"); return e ? `<${tag}${attrs}>${e}</${tag}>` : m;
  });
  return s.replace(/<span data-i18n="([a-z0-9_]+)">([^<]{1,120})<\/span><\/h2>/g, (m, key, text) => {
    const t = ARCH_T[key] ? esc(ARCH_T[key]) : text, e = emWords(t, false);
    return `<span data-i18n="${key}">${e || t}</span></h2>`;
  });
}
const ARCH_TREND = [["Ralph Lauren", "Ralph Lauren"], ["Quarter zip", "quarter zip"], ["Cable knit", "cable knit"], ["Loafers", "loafer"], ["Moncler", "Moncler"],
  ["Zip hoodie", "zip hoodie"], ["Baggy jeans", "baggy jeans"], ["Loro Piana", "Loro Piana"], ["Stone Island", "Stone Island"]];
const ORIG = { weidian: i => `https://weidian.com/item.html?itemID=${i}`, taobao: i => `https://item.taobao.com/item.htm?id=${i}`, "1688": i => `https://detail.1688.com/offer/${i}.html` };
// the one agent's item link with his code, for the server cards (AGENTS' builder, then his codes for ours)
const oneUrl = (pl, iid) => { let u = AGENTS[ONE].build({ platform: pl, itemId: iid, id: iid }); for (const k of CODE_KEYS) u = u.split(k).join(ARCHIVE_CODES[k]); return u; };
void ORIG;
// ---------------------------------------------------------------- accounts (29 Nov 2026)
// Owner, 29 Nov 2026: "make a complete email system and account system for archive finds". The app's own account
// machinery (the sign-up card #gate, the account menu, the stars, saved finds, settings) on his host, pointed at his own
// tables (scripts/archive_accounts.sql: archive_members, archive_saves), with sign-in by a 6-digit code from his domain
// (functions/api/archive-auth.js) instead of Supabase's Puro Classico email, and Google once his address is allowed.
// It switches itself on when everything it needs is there: ARCHIVE_PLUNK_API_KEY (Cloudflare Pages) and his tables;
// ARCHIVE_GOOGLE=1 adds "Continue with Google" (once https://www.archive-finds.com is an authorised JavaScript origin of
// the Google client). Until then the site stays as it was: no sign-in anywhere. ?afxacct=1 shows the account parts to
// look at them before that (sign-in itself then answers "not set up yet").
const SUPA = "https://uptpghuduqjqmrxwatbm.supabase.co";
let TABLES = { ok: null, at: 0 };
async function tablesReady(env) {
  if (!env || !env.SUPABASE_SERVICE_KEY) return false;
  if (TABLES.ok !== null && Date.now() - TABLES.at < (TABLES.ok ? 3600e3 : 300e3)) return TABLES.ok;
  try {
    const r = await fetch(`${SUPA}/rest/v1/archive_members?select=id&limit=1`, { headers: { apikey: env.SUPABASE_SERVICE_KEY, Authorization: "Bearer " + env.SUPABASE_SERVICE_KEY } });
    TABLES = { ok: r.ok, at: Date.now() };
  } catch (e) { TABLES = { ok: false, at: Date.now() }; }
  return TABLES.ok;
}
// Google sign-in shows once Google allows his address for the site's Google client (owner: Google Cloud, Credentials, the
// OAuth client, Authorized JavaScript origins: https://www.archive-finds.com). Found by itself: Google's button answers
// 200 for an allowed address and 403 otherwise (checked at most every 10 minutes, an hour once allowed).
// ARCHIVE_GOOGLE=0 turns it off, =1 on.
const GIS_CLIENT = "336486221723-74qu6phm5g88r9fsab0dvt473bub6p1r.apps.googleusercontent.com";
let GOOG = { ok: null, at: 0 };
async function googleReady(env) {
  if (env && env.ARCHIVE_GOOGLE === "0") return false;
  if (env && env.ARCHIVE_GOOGLE === "1") return true;
  if (GOOG.ok !== null && Date.now() - GOOG.at < (GOOG.ok ? 3600e3 : 600e3)) return GOOG.ok;
  try {
    // the button's own request (iframe_id included: without it Google answers 400 whatever the address)
    const r = await fetch(`https://accounts.google.com/gsi/button?type=standard&is_fedcm_supported=true&client_id=${GIS_CLIENT}&iframe_id=gsi_1_0`,
      { headers: { Referer: "https://www.archive-finds.com/", "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131 Safari/537.36" } });
    // 200: allowed; 403: not allowed (yet); anything else: unknown, asked again in a minute
    GOOG = { ok: r.status === 200, at: r.status === 200 || r.status === 403 ? Date.now() : Date.now() - 540e3 };
  } catch (e) { GOOG = { ok: false, at: Date.now() }; }
  return GOOG.ok;
}
export async function archAccounts(env, url) {
  const live = !!(env && env.ARCHIVE_PLUNK_API_KEY && env.SUPABASE_SERVICE_KEY) && await tablesReady(env);
  const on = live || !!(url && url.searchParams.get("afxacct") === "1");
  return { on, live, google: on && await googleReady(env) };
}
// What ARCH_CSS hides; with accounts on, the account parts come back (the QC filter chip, Puro Classico's Discord and
// MyCNBox parts stay hidden, and Discord sign-in, which needs a redirect his address does not have)
const HIDE_ALL = `#auth-btn,#acct-menu,#gate,#aff-signin,.v9-tp,.v9-trust-sep,#pc-mycnbox-btn,[href*="discord.gg"],button.fav,[data-fav],.saved-chip,#saved-chip,#pp-saved{display:none!important}`;
const hideAcct = google => `#aff-signin,.v9-tp,.v9-trust-sep,#pc-mycnbox-btn,[href*="discord.gg"],#qc-chip,#pp-qc,#gate-discord,#auth-discord,#m-ref` +
  (google ? "" : `,#gate-google,#auth-google,.gis-slot,#gate .ordiv,#auth-modal .ordiv`) + `{display:none!important}`;
// The app's sign-in calls on his host (the /app.js rewrite, a=1, or a=2 with Google)
// The welcome tour on his site (owner, 29 Nov 2026: "the same steps just tailored to this store"): the app's own tour
// (showTutorialPopup in index.html) after the sign-up card, step for step: how ordering works (KakoBuy, his steps in words
// instead of Puro Classico's video), style, size, his KakoBuy sign-up with his codes in place of the agent chooser,
// currency, and the picks. Each text is replaced only where index.html still has it exactly.
const TOUR_HOW = `<ol class="afx-tw-how"><li><b>Tap Buy on any find.</b> It opens on ${ONE_NAME} with the item ready${CREATOR ? ", through " + WHOSE + " link" : ""}.</li>` +
  `<li><b>Pick your size and pay.</b> You pay for the item and the trip to ${ONE_NAME}'s warehouse in China.</li>` +
  `<li><b>Check the QC photos, then ship.</b> ${ONE_NAME} photographs your item before it ships. Put a few finds in one parcel to save on shipping.</li></ol>`;
const TOUR_AGENT = `<section class="tw-step" data-s="3" data-name="agent" hidden><h2 id="tw-h3" tabindex="-1">Get your ${ONE_NAME} account</h2>` +
  `<p class="tw-lead">Every Buy button opens on ${ONE_NAME}. New accounts made through ${CREATOR ? WHOSE + " link" : "this link"} get ${ONE_OFFER}.</p>` +
  `<a class="afx-tw-reg" href="${AGENT_SIGNUP}" target="_blank" rel="sponsored noopener">${LINK_ICONS[ONE] || LINK_ICONS.link}<span class="afx-tw-reg-x"><b>Create my ${ONE_NAME} account</b><small>${ONE_SHORT}. It takes a minute.</small></span>` +
  `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></a>` +
  (COUPONS.length ? `<h3 class="tw-lab">${CREATOR ? WHOSE + " codes" : "Codes"}</h3><div class="afx-tw-cps">` + COUPONS.map(([c, d]) =>
    `<div class="afx-tw-cp"><span><b>${esc(c)}</b>${esc(d)}</span><button type="button" class="afx-tw-copy" data-afx-copy="${esc(c)}" aria-label="Copy code ${esc(c)}">Copy</button></div>`).join("") + `</div>` : "") +
  `<p class="tw-note">Already on ${ONE_NAME}? Tap Next.${COUPONS.length ? " Use the codes at checkout." : ""}</p></section>`;
const TOUR_R = [
  ['<p class="tw-lead">An agent buys the find for you in China, sends you photos to check, then ships it home.</p>', `<p class="tw-lead">${ONE_NAME} buys the find for you in China, sends you photos to check, then ships it home.</p>`],
  ['<div class="tw-vwrap"><button type="button" class="tw-vcard" data-act="video" aria-label="Play the video, 0:56"><img src="${vid.poster}" alt="" loading="lazy" decoding="async"><span class="tw-play" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M7 4.5v15l12.5-7.5z" fill="currentColor"/></svg></span><span class="tw-vmeta" aria-hidden="true"><span>Watch how it works</span><span class="tw-vdur">0:56</span></span></button></div>', ""],
  ['["store","Agent buys it"]', `["store","${ONE_NAME} buys it"]`],
  ['let agent=(_picked&&state&&A[state.agent])?state.agent:(A[DEFAULT_AGENT]?DEFAULT_AGENT:((state&&A[state.agent])?state.agent:ORDER[0]))', `let agent=A.${ONE}?"${ONE}":ORDER[0]`],
  ['<section class="tw-step" data-s="3" data-name="agent" hidden><h2 id="tw-h3" tabindex="-1">Pick your agent</h2><p class="tw-lead">Your Buy buttons open on this agent. You can change it any time.</p>\n      <div id="tw-ag" role="radiogroup" aria-labelledby="tw-h3"></div></section>', TOUR_AGENT],
  ['if(n===3) drawAgents();', 'if(n===3&&q("#tw-ag")) drawAgents();'],
  ['["old","Old money / Grisch","Ralph Lauren, Loro Piana, Moncler"]', '["old","Old money","Ralph Lauren, Loro Piana, Moncler"]'],
  ['<p class="tw-lead">Your spreadsheet is ready.</p>', '<p class="tw-lead">Your sheet is ready.</p>'],
];
export function tourPatch(body) {
  if (!ONLY_AGENT) return body;
  for (const [a, b] of TOUR_R) body = body.replace(a, () => b);
  return body.replace(/<\/ol><\/section>(\s*<section class="tw-step" data-s="1")/, (m, rest) => "</ol>" + TOUR_HOW + "</section>" + rest);
}
// The sign-in sheet and the sign-up card send the site's own code (afxSendCode), never Supabase's email. Both calls of the
// app's otpSend() (4 Dec 2026: the sign-ups-while-Supabase-is-down backup) are patched; until 5 Dec 2026 these patches named
// the older signInWithOtp lines, matched nothing, and every sign-up on these sites got Puro Classico's confirm email.
// scripts/test_niche.mjs fails when one no longer matches index.html.
export const ACCT_SEND = [
  ['try{ st.textContent=t(await otpSend(email)); }', 'try{ await window.afxSendCode(email,"signin",null,st); }'],
  ['try{ const oc=document.getElementById("gate-optin"); const w=await otpSend(email,!!(oc&&oc.checked)); if(st)st.textContent=t(w); }',
    'try{ const oc=document.getElementById("gate-optin"); await window.afxSendCode(email,"gate",!!(oc&&oc.checked),st); }'],
];
export function appAccounts(body, google) {
  body = body.split('.from("favorites")').join('.from("archive_saves")').split('.from("profiles")').join('.from("archive_members")');
  for (const [from, to] of ACCT_SEND) body = body.replace(from, to);
  body = body.replace("const HOSTS=/^(?:(?:www\\.)?puroclassico\\.com|v9-preview\\.manifest-bq9\\.pages\\.dev)$/;", google ? "const HOSTS=/^(?:www\\.)?archive-finds\\.com$/;" : "const HOSTS=/^$/;");
  // Google signs in on the page (Google Identity Services); when that fails, the email code, never the redirect flow
  // (Supabase would send the visitor back to puroclassico.com without his address in its redirect list)
  body = body.replace('const fallback=()=>{ off(); say("Google sign-in hit a snag, opening the Google page instead."); try{ oauth("google"); }catch(e){} };',
    'const fallback=()=>{ off(); say("Google sign-in didn\'t work just now. Use your email instead."); };')
    .replace("async function oauth(provider){", 'async function oauth(provider){ if(1){ try{ ["#gate-email-status","#auth-status"].forEach(function(i){ var a=document.querySelector(i); if(a){ a.textContent="Google is still loading. Try again in a second, or use your email."; a.classList.add("err"); } }); }catch(e){} return; }');
  // the one-time email question for members who never answered, in his words
  body = body.replace('<span class="ot-msg">🔔 Want first access to new drops &amp; restocks?</span>', '<span class="ot-msg">Get the weekly edit by email?</span>')
    .replace('<button type="button" id="ot-yes">Notify me</button>', '<button type="button" id="ot-yes">Yes, email me</button>');
  return body;
}
// His words on the sign-up card and the sign-in sheet (also in ARCH_T, for the app's language switch)
const ACCT_T = { gate_h: ONLY_AGENT ? "Get " + ONE_SHORT.replace(/^Up/, "up") : "Get up to ¥3,500 in coupons", gate_sub: ONLY_AGENT ? "Sign up free and we email you " + (CREATOR ? WHOSE + " " : "the ") + ONE_NAME + " link with " + ONE_OFFER + ", plus the best new finds." : "Sign up free and we email you up to ¥3,500 in " + AGENTS[DEFAULT_AGENT].name + " new-user coupons, plus the best new finds.",
  send_link: "Email me a code", gate_optin: "Email me new drops & deals", cont_guest: "Continue as guest", magic_title: "Sign in", magic_sub: "We email you a short code. No password to remember.",
  check_email: "Check your inbox for the code." };
const ACCT_CSS = `<style id="afx-acct-css">
html[data-site] #auth-btn{font:600 12px/1 Inter,system-ui,sans-serif!important;letter-spacing:.12em!important;text-transform:uppercase!important;color:#F1DFC1!important;background:transparent!important;border:1px solid rgba(241,223,193,.42)!important;border-radius:3px!important;padding:0 14px!important;height:34px!important;display:inline-flex!important;align-items:center}
html[data-site] #auth-btn:hover{border-color:#F1DFC1!important}
html[data-site] #gate .gate-logo-img{background:url(${CREATOR ? CREATOR.avatar : ICONS.fav}) center/cover no-repeat!important;-webkit-mask:none!important;mask:none!important;width:64px!important;height:64px!important;margin:0 auto 6px!important;border-radius:50%!important;filter:none!important;box-shadow:0 0 0 1px rgba(241,223,193,.4)}
html[data-site] #gate h2{font-family:"Playfair Display",Georgia,serif!important;font-weight:600!important;letter-spacing:0!important}
html[data-site] #gate-email-send,html[data-site] #afx-code-go{background:#F1DFC1!important;color:#052419!important;border-color:#F1DFC1!important}
.afx-code-l{margin:2px 0 10px;font:400 14px/1.5 Inter,system-ui,sans-serif;color:#E2D0B0;text-align:center}
.afx-code-l b{color:#F1DFC1;font-weight:600}
#afx-code{width:100%;height:52px;text-align:center;font:600 26px/1 "SFMono-Regular",Menlo,Consolas,monospace;letter-spacing:.32em;color:#F1DFC1;background:#0A2E21;border:1px solid rgba(241,223,193,.35);border-radius:3px;padding:0 0 0 .32em}
#afx-code:focus{outline:2px solid #F1DFC1;outline-offset:1px}
#afx-code-go{width:100%;height:48px;margin-top:10px;font:600 15px/1 Inter,system-ui,sans-serif;border:1px solid;border-radius:3px;cursor:pointer}
.afx-code-more{display:flex;justify-content:center;gap:18px;margin-top:12px}
.afx-code-more button{background:none;border:0;padding:6px 2px;font:500 13px/1.2 Inter,system-ui,sans-serif;color:#B9AB8F;text-decoration:underline;text-underline-offset:3px;cursor:pointer}
.afx-code-more button:hover{color:#F1DFC1}
.afx-toast{position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:2147483000;width:min(440px,calc(100vw - 32px));box-sizing:border-box;padding:14px 12px 14px 16px;background:#F1DFC1;color:#052419;border-radius:3px;box-shadow:0 10px 30px rgba(0,0,0,.35);font:500 14.5px/1.45 Inter,system-ui,sans-serif;display:flex;gap:12px;align-items:center}
.afx-toast>span{flex:1;min-width:0}.afx-toast button{flex:none;background:#052419;color:#F1DFC1;border:0;border-radius:3px;padding:9px 14px;font:600 13px/1 Inter,system-ui,sans-serif;cursor:pointer}
.afx-toast .afx-x{background:transparent;color:#052419;padding:6px;font-size:18px;line-height:1}
#acct-menu #m-del{color:#E9A99A}
.afx-join-l{display:block;margin:14px auto 0;text-align:center;font:500 13.5px/1.4 Inter,system-ui,sans-serif;color:#E2D0B0}
.afx-join-l a{color:#F1DFC1;text-decoration:underline;text-underline-offset:3px}
.afx-tw-how{margin:16px 0 2px;padding:0 0 0 20px;display:grid;gap:8px;font:400 14px/1.45 Inter,system-ui,sans-serif;color:#E2D0B0}
.afx-tw-how b{color:#F1DFC1;font-weight:600}
.afx-tw-reg{display:flex;align-items:center;gap:12px;margin:16px 0 4px;padding:13px 16px;border-radius:4px;background:#F1DFC1;color:#052419!important;text-decoration:none}
.afx-tw-reg img{width:38px;height:38px;border-radius:50%;flex:none}
.afx-tw-reg-x{display:flex;flex-direction:column;flex:1;min-width:0}
.afx-tw-reg-x b{font:600 16px/1.25 Inter,system-ui,sans-serif}
.afx-tw-reg-x small{font:400 13px/1.35 Inter,system-ui,sans-serif;color:#2C4A3D}
.afx-tw-reg+.tw-lab{margin-top:20px}
.afx-tw-cps{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:8px 0 14px}
.afx-tw-cp{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 8px 8px 12px;border:1px dashed rgba(241,223,193,.4);border-radius:3px}
.afx-tw-cp span{font:400 13px/1.3 Inter,system-ui,sans-serif;color:#E2D0B0;min-width:0}
.afx-tw-cp b{display:block;font:700 15px/1.3 ui-monospace,SFMono-Regular,Menlo,monospace;color:#F1DFC1;letter-spacing:.03em}
.afx-tw-copy{flex:none;background:rgba(241,223,193,.08);color:#F1DFC1;border:1px solid rgba(241,223,193,.35);border-radius:3px;padding:7px 10px;font:600 12.5px/1 Inter,system-ui,sans-serif;cursor:pointer}
.afx-tw-copy.on{background:#F1DFC1;color:#052419}
@media (max-width:420px){.afx-tw-cps{grid-template-columns:1fr}}
</style>`;
// The code form, the link in the code email (#afx-otp=...), his list choice at sign-in, the nudge after a first save
// and "Delete my data" in the account menu. Uses the app's own supabase client (sb), member (ME) and sign-up card.
// (1 Dec 2026: a function of the few things that differ per site, so the owner's niche sites, functions/_lib/niche.js, run
// the same script on their own tables; ACCT_JS below is his, exactly as before)
export const acctJs = o => `<script>(function(){
var D=document,LS;try{LS=localStorage}catch(e){LS=null}
function $(s,r){return (r||D).querySelector(s)}
function cl(){try{return typeof sb!=="undefined"&&sb?sb:null}catch(e){return null}}
function me(){try{return typeof ME!=="undefined"&&ME?ME:null}catch(e){return null}}
function esc(s){return String(s).replace(/[&<>"]/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]})}
function get(k){try{return LS&&JSON.parse(LS.getItem(k)||"null")}catch(e){return null}}
function put(k,v){try{LS&&(v==null?LS.removeItem(k):LS.setItem(k,JSON.stringify(v)))}catch(e){}}
var tt=0;function toast(html,btn,fn,ms){var o=$(".afx-toast");if(o)o.remove();var t=D.createElement("div");t.className="afx-toast";t.setAttribute("role","status");t.innerHTML="<span>"+html+"</span>"+(btn?"<button type=button class=afx-tb>"+esc(btn)+"</button>":"")+"<button type=button class=afx-x aria-label=Close>&times;</button>";D.body.appendChild(t);var b=$(".afx-tb",t);if(b)b.onclick=function(){t.remove();fn&&fn()};$(".afx-x",t).onclick=function(){t.remove()};clearTimeout(tt);tt=setTimeout(function(){t.remove()},ms||7000)}
function ready(fn,n){n=n||0;if(cl())return fn(cl());if(n<60)setTimeout(function(){ready(fn,n+1)},250)}
async function join(u,p){var c=cl();if(!c||!u)return;var row={id:u.id,email:u.email||null,auth_provider:(u.app_metadata&&u.app_metadata.provider)||"email",updated_at:new Date().toISOString(),source:(p&&p.where)||"signin"};
 if(p&&p.optin===true)row.marketing_opt_in=true;
 try{${o.onNew ? `var r0=await c.from("${o.members}").upsert(row,{onConflict:"id",ignoreDuplicates:true}).select("id");if(r0&&!r0.error&&r0.data&&r0.data.length){${o.onNew}}` : `await c.from("${o.members}").upsert(row,{onConflict:"id",ignoreDuplicates:true})`}}catch(e){}
 if(p&&p.optin===true){try{await c.from("${o.members}").update({marketing_opt_in:true,updated_at:row.updated_at}).eq("id",u.id)}catch(e){}}}
function closeAll(){try{var g=$("#gate");if(g&&!g.hidden&&typeof gateSignedIn==="function")gateSignedIn()}catch(e){}try{var m=$("#auth-modal");if(m)m.hidden=true}catch(e){}}
async function verify(code,st,p){var c=cl();if(!c){if(st){st.textContent="Still loading. Try again in a second.";st.classList.add("err")}return false}
 p=p||get("afx.pending");if(!p||!p.email){if(st){st.textContent="Send a new code first.";st.classList.add("err")}return false}
 if(st){st.classList.remove("err");st.textContent="Signing you in\\u2026"}
 var r;try{r=await c.auth.verifyOtp({email:p.email,token:String(code).trim(),type:"email"})}catch(e){r={error:e}}
 if(r.error||!r.data||!r.data.session){if(st){st.textContent=/expired|invalid|not found/i.test((r.error&&r.error.message)||"")?"That code is wrong or has expired. Check the email, or send a new one.":"We couldn't sign you in. Try again.";st.classList.add("err")}return false}
 await join(r.data.user||r.data.session.user,p);put("afx.pending",null);closeAll();
 toast(p.optin===true?"${o.joined}":"You're in. Your saves now follow you to every device.");return true}
function codeUI(where,email,st){var L=((get("afx.pending")||{}).len)||8;var box=where==="gate"?$("#gate-email-form"):($("#auth-email")&&$("#auth-email").parentNode);if(!box)return;
 if(!box.__afx)box.__afx=box.innerHTML;
 var wrap=D.createElement("div");wrap.className="afx-code";wrap.innerHTML='<p class="afx-code-l">We sent a code to <b>'+esc(email)+'</b></p><input id="afx-code" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]*" maxlength="10" aria-label="Code from the email" placeholder="'+"0".repeat(L)+'"><button type="button" id="afx-code-go">Sign in</button><div class="afx-code-more"><button type="button" id="afx-code-again">Send a new code</button><button type="button" id="afx-code-back">Use another email</button></div>';
 if(where==="gate"){box.innerHTML="";box.appendChild(wrap)}else{var i=$("#auth-email"),s=$("#auth-send");if(i)i.style.display="none";if(s)s.style.display="none";var o=$(".afx-code",box);if(o)o.remove();box.insertBefore(wrap,st||null)}
 var inp=$("#afx-code",wrap),go=function(){var v=(inp.value||"").replace(/\\D/g,"");if(v.length<(L||6)){if(st){st.textContent="Enter the whole code from the email ("+(L||6)+" digits).";st.classList.add("err")}return}verify(v,st)};
 inp.addEventListener("input",function(){var v=inp.value.replace(/\\D/g,"");if(v!==inp.value)inp.value=v;if(L&&v.length===L)go()});
 inp.addEventListener("keydown",function(e){if(e.key==="Enter"){e.preventDefault();go()}});
 $("#afx-code-go",wrap).onclick=go;
 $("#afx-code-again",wrap).onclick=function(){var p=get("afx.pending")||{};window.afxSendCode(email,where,p.optin,st)};
 $("#afx-code-back",wrap).onclick=function(){if(where==="gate"){box.innerHTML=box.__afx;var e2=$("#gate-email-input");if(e2){e2.value=email;e2.focus()}}else{wrap.remove();var i2=$("#auth-email"),s2=$("#auth-send");if(i2){i2.style.display="";i2.focus()}if(s2)s2.style.display=""}if(st){st.textContent="";st.classList.remove("err")}};
 setTimeout(function(){try{inp.focus()}catch(e){}},50)}
window.afxSendCode=async function(email,where,optin,st){if(st){st.classList.remove("err");st.textContent="Sending your code\\u2026"}
 try{var r=await fetch("${o.api}",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({email:email,optin:!!optin})});var d={};try{d=await r.json()}catch(e){}
  if(!r.ok){if(st){st.textContent=d.error||"Something went wrong. Try again.";st.classList.add("err")}return}
  put("afx.pending",{email:email,where:where,optin:optin===true?true:null,len:(+d.len>=6&&+d.len<=10)?+d.len:null,at:Date.now()});try{if(where==="gate"&&LS){LS.setItem("pc.optin",optin?"1":"0");LS.setItem("pc.optin.asked","1")}}catch(e){}codeUI(where,email,st);if(st){st.textContent="It can take a minute. Check spam too.";st.classList.remove("err")}
 }catch(e){if(st){st.textContent="No connection. Try again.";st.classList.add("err")}}};
// the button in the code email: #afx-otp=<code>&e=<address>
try{var h=location.hash;if(/^#afx-otp=/.test(h)){var q=new URLSearchParams(h.slice(1)),code=q.get("afx-otp"),em=q.get("e");history.replaceState(history.state,"",location.pathname+location.search);
 if(code&&em){var pp=get("afx.pending");var p={email:em,where:"link",optin:pp&&pp.email===em?pp.optin:null};ready(function(){verify(code,null,p).then(function(ok){if(!ok)toast("That sign-in link has expired. Send a new code.","Sign in",function(){try{showGate()}catch(e){}})})})}}}catch(e){}
// Google sign-in (or any other): his list choice from the sign-up card, then the member row
ready(function(c){try{c.auth.onAuthStateChange(function(ev,s){if(ev!=="SIGNED_IN"||!s||!s.user)return;var g=$("#gate"),oc=$("#gate-optin");var opt=!!(g&&!g.hidden&&oc&&oc.checked);setTimeout(function(){join(s.user,{where:"signin",optin:opt?true:null})},0)})}catch(e){}});
// a first save without an account: keep it on every device
D.addEventListener("click",function(e){var f=e.target&&e.target.closest&&e.target.closest("[data-fav],.d-fav");if(!f||me())return;setTimeout(function(){if(f.getAttribute("aria-pressed")!=="true")return;try{if(sessionStorage.getItem("afx.nudge"))return;sessionStorage.setItem("afx.nudge","1")}catch(e){}
 toast("${o.nudge}","Sign up free",function(){try{showGate()}catch(e){}},9000)},60)},true);
// "Delete my data" in the account menu: two taps, then his member row and saves go (archive_delete_me)
function addDel(){var m=$("#acct-menu");if(!m||m.hidden||$("#m-del",m)||!$("#m-out",m))return;var b=D.createElement("button");b.id="m-del";b.type="button";b.textContent="Delete my data";m.appendChild(b);var armed=0;
 b.addEventListener("click",async function(e){e.stopPropagation();if(!armed){armed=1;b.textContent="Tap again to delete";return}b.textContent="Deleting\\u2026";var c=cl();try{var r=await c.rpc("${o.del}");if(r.error)throw r.error;try{await c.auth.signOut()}catch(_){}m.hidden=true;toast("Your ${o.name} data is deleted.");setTimeout(function(){location.reload()},1800)}catch(err){b.textContent="Couldn't delete. Try again.";armed=0}})}
var am=$("#acct-menu");if(am&&window.MutationObserver)new MutationObserver(addDel).observe(am,{childList:true,attributes:true});
// his codes in the tour's KakoBuy step: copy, counted like the codes copied on his homepage (his /stats)
D.addEventListener("click",function(e){var b=e.target.closest&&e.target.closest("[data-afx-copy]");if(!b)return;e.preventDefault();var c=b.getAttribute("data-afx-copy"),d=function(){if(b.classList.contains("on"))return;b.textContent="Copied";b.classList.add("on");setTimeout(function(){b.textContent="Copy";b.classList.remove("on")},1400)};try{navigator.clipboard.writeText(c).then(d,d)}catch(x){d()}try{navigator.sendBeacon("/api/click",new Blob([JSON.stringify({a:"code",c:c,pg:location.pathname})],{type:"application/json"}))}catch(x){}});
})()</script>`;
const ACCT_JS = acctJs({ api: "/api/archive-auth", members: "archive_members", del: "archive_delete_me", name: SITE_NAME,
  joined: `You're in. ${WHOSE === "the" ? "The" : WHOSE} codes are on their way to your inbox.`,
  nudge: "Saved on this device. Sign up free to keep your saves everywhere" + (ONLY_AGENT ? " and get " + WHOSE + " " + ONE_NAME + " link." : " and get up to ¥3,500 in " + AGENTS[DEFAULT_AGENT].name + " coupons.") });
// Puro Classico's words about its 17 agents and MyCNBox, left in the pages his site borrows (the platform, KakoBuy, brand,
// category, "best" and "new" pages, product pages): in their text, titles, descriptions and structured data. His site is
// KakoBuy only (owner, 29 Nov 2026, after a Puro Classico page showed up on his site: "make sure other stuff like this
// also doesnt exist"). Lists of agents become KakoBuy; whole blocks about other agents go.
const AGN = "MyCNBox|KakoBuy|Oopbuy|Litbuy|Boonbuy|Hipobuy|Joyagoo|USFans|GTBuy|LoveGoBuy|iTaoBuy|CSSBuy|Hubbuy|BBDBuy|Sugargoo|Superbuy|Fishgoo|CNFans";
const AG_ONE = `(?:<a [^>]*>)?(?:${AGN})(?:<\/a>)?`;
const AG_LIST = new RegExp(`${AG_ONE}(?:(?:,\\s*|\\s+(?:and|or)\\s+)${AG_ONE})+(?:,?\\s+(?:and|or)\\s+(?:\\d+ more agents|more|every other agent|any (?:other )?shopping agent|another shopping agent|your agent|other agents))?`, "g");
const SIGN_LI = `<li><strong>Sign up to ${ONE_NAME}.</strong> Every Buy button here opens on ${ONE_NAME}. New accounts made through ` +
  `<a href="${AGENT_SIGNUP}" target="_blank" rel="sponsored noopener">${CREATOR ? esc(WHOSE) + " link" : "this link"}</a> get ${ONE_OFFER}.</li>`;
// Sentences on his pages that point at Puro Classico's tools and guides (size estimator, shipping calculator, QC finder, link
// converter, guides), which his site has not got (the sweep of 29 Nov 2026, owner: "make sure other stuff like this also
// doesnt exist"). dropDeadLinks would drop the links and leave their words in the sentence, so the sentence goes, or keeps
// what still helps. The KakoBuy invite link points at his KakoBuy sign-up, and "our Discord" (privacy, terms) at his Discord.
export function deTools(s) {
  return s
    .split(' For other weights, the <a href="/tools/shipping-calculator">shipping calculator</a> gives a ballpark and <a href="/guides/shipping-lines">shipping lines explained</a> says what tax-free, EMS and express lines mean.').join("")
    .split(' Get a rough figure with the <a href="/tools/shipping-calculator">shipping calculator</a>, compare lines in <a href="/guides/shipping-lines">shipping lines explained</a>, and follow').join(" Follow")
    .replace(/ ?The <a href="\/tools\/link-converter">link converter<\/a> turns a full [^<]{0,40} link, or an agent link, into a buy link for every agent, and the <a href="\/tools\/qc-checker">QC photo finder<\/a> looks up buyer QC photos for it\./g, "")
    .split(' For a link that is not on the spreadsheet, paste it into the <a href="/tools/qc-checker">QC finder</a>.').join("")
    .replace(/<details[^>]*><summary[^>]*>(?:(?!<\/summary>)[\s\S])*?Can I find QC photos for a link that is not here\?[\s\S]*?<\/details>/g, "")
    .replace(/,?\{"@type":"Question","name":"Can I find QC photos for a link that is not here\?","acceptedAnswer":\{"@type":"Answer","text":"[^"]*"\}\}/g, "")
    .split(' See the <a href="/guides/sizing">rep sizing guide</a> or try the <a href="/tools/size-estimator">size estimator</a>.').join("")
    .split(', or use the <a href="/tools/size-estimator">size estimator</a>.').join(".")
    .split(': see <a href="/guides/how-to-qc">how to read QC photos</a>.').join(".")
    .split(', see <a href="/guides/how-to-qc">how to read QC photos</a>, then').join(", then")
    .split('; read <a href="/guides/how-to-qc">how to read QC photos</a>.').join(".")
    .split(' (<a href="/guides/kakobuy-coupon-code">details</a>)').join("")
    .split('<a href="/guides/kakobuy-coupon-code">KakoBuy invite link</a>').join(`<a href="${AGENT_SIGNUP}" target="_blank" rel="sponsored noopener">KakoBuy invite link</a>`)
    .split('<a href="/discord">our Discord</a>').join(ARCH_DISCORD ? `<a href="${ARCH_DISCORD}" target="_blank" rel="noopener">our Discord</a>` : "our Discord");   // privacy and terms
}
export function deAgent(s) {
  return s
    // the KakoBuy page's comparison with MyCNBox (Puro Classico's MyCNBox code in it) and its "all six agents" line
    .replace(/<h3>KakoBuy and MyCNBox side by side<\/h3>[\s\S]*?<p>All six agents[\s\S]*?<\/p>/, "")
    // "Pick your agent" in the platform pages' how-to steps, and their video and agent-choice line
    .replace(/<li><strong>Pick your agent\.<\/strong>[\s\S]*?<\/li>/g, SIGN_LI)
    .replace(/<p>Prefer video\?[\s\S]*?<\/p>/g, "")
    .replace(/ Our guide on [^.<]*\./g, "")
    .replace(/ through any agent<\/h3>/g, " on " + ONE_NAME + "</h3>")
    // "X on other agents" and "can I use another agent?", visible and in the FAQ data
    .replace(/<div class="hx-group"><h3>[^<]*on other agents<\/h3>[\s\S]*?<\/div>/g, "")
    .replace(/<details><summary>[^<]*another agent\?<\/summary>[\s\S]*?<\/details>/g, "")
    .replace(/,\{"@type":"Question","name":"[^"]*another agent\?","acceptedAnswer":\{"@type":"Answer","text":"[^"]*"\}\}/g, "")
    .replace(/\{"@type":"Question","name":"[^"]*another agent\?","acceptedAnswer":\{"@type":"Answer","text":"[^"]*"\}\},?/g, "")
    // Puro Classico's Norwegian "grisch" pages (his old money pages take their place)
    .replace(/(?:<li>)?<a href="[^"]*grisch[^"]*"[^>]*>[^<]*<\/a>(?:<\/li>)?/gi, "")
    // the sentences, then any list of agents
    .replace(/The Buy button on (?:each|every) find opens it in MyCNBox(?:, and each find's (?:own )?page has (?:a )?buttons? for [^."]*)?\./g, "Every Buy button opens it on " + ONE_NAME + ".")
    .replace(/, so this one ([^."]*?) spreadsheet works with each of those agents\./g, ".")
    .replace(AG_LIST, ONE_NAME)
    .split(ONE_NAME + " all take ").join(ONE_NAME + " takes ")
    .replace(/one-tap links for \d+ agents/g, "one-tap " + ONE_NAME + " links")
    .replace(/(?:buy )?buttons? for \d+ (?:other )?agents/g, "a " + ONE_NAME + " button")
    .split("Every find opens on your agent.").join("Every find opens on " + ONE_NAME + ".")
    .split(">Buy through your agent<").join(">Buy on " + ONE_NAME + "<")
    .split("Price, QC &amp; Agent Links").join("Price, QC &amp; " + ONE_NAME + " Link").split("Price, QC & Agent Links").join("Price, QC & " + ONE_NAME + " Link")
    .split("Google or Discord sign-in").join("Google sign-in")
    .replace(/\b(?:MyCNBox|Oopbuy|KakoBuy)\b/g, ONE_NAME)
    // "an Oopbuy link" became "an USFans link" (5 Dec 2026)
    .replace(new RegExp(`\\b([Aa])n (${ONE_NAME})\\b`, "g"), (m, a, n) => ARCH_AGENT.a === "an" ? m : a + " " + n);
}
function page(s, url, tt, acct = { on: false }) {
  const origin = url.origin, home = url.pathname === "/";
  s = s.replace(/<meta charset="utf-8">/i, m => m + archHead(acct.on));
  const css = acct.on ? ARCH_CSS.replace(HIDE_ALL, hideAcct(acct.google)) + ACCT_CSS : ARCH_CSS;
  s = /<\/head>/i.test(s) ? s.replace(/<\/head>/i, css + "</head>") : s.replace(/<a class="brand"/, css + '<a class="brand"');
  if (acct.on) {
    // his words on the sign-up card in the HTML itself (no flash of Puro Classico's), and the app script with his account calls
    s = s.replace(/(data-i18n="(gate_h|gate_sub|send_link|gate_optin|cont_guest|magic_title|magic_sub)"[^>]*>)[^<]*/g, (m, a, k) => a + esc(ACCT_T[k]))
      .replace(/(<script src="\/app\.js\?v=[^"&]+)"/, `$1&a=${acct.google ? 2 : 1}&av=${ARCH_VER}"`)   // av: Cloudflare keeps /app.js a day by its address, so each ARCH_VER is a new one
      // and the preload of it the same address (29 Nov 2026: the preload kept the plain one, so phones fetched the app twice,
      // 163 KB more, and the script that ran was not the preloaded one)
      .replace(/(<link rel="preload" href="\/app\.js\?v=[^"&]+)"/, `$1&a=${acct.google ? 2 : 1}&av=${ARCH_VER}"`);
  } else {
    // without his accounts the script is still his copy (his words, his agent): the same mark on it and on its preload
    s = s.replace(/(<script src="\/app\.js\?v=[^"&]+)"/, `$1&av=${ARCH_VER}"`).replace(/(<link rel="preload" href="\/app\.js\?v=[^"&]+)"/, `$1&av=${ARCH_VER}"`);
  }
  // his styles too (4 Dec 2026): the address of /app.css no longer changes with every catalogue update (appVers in the
  // middleware), and his copy of it is recoloured here, so it has to change with ARCH_VER
  s = s.replace(/(<link rel="stylesheet" href="\/app\.css\?v=[^"&]+)"/, `$1&av=${ARCH_VER}"`);
  s = s.replace(/<script src="\/chat\.js[^"]*"[^>]*><\/script>/g, "");
  s = s.replace(/<script id="pc-chat-boot">[\s\S]*?<\/script>/g, "");   // the desktop-only loader (30 Nov 2026)
  s = s.replace(/(<script src="\/track\.js\?v=\d+)"/g, `$1&av=${ARCH_VER}"`);   // his track.js (live check-ins) has its own address
  // (29 Nov 2026: the "Edits" header link and the /edits page are gone, owner; his own pages stay, linked from his footer)
  if (ONLY_AGENT) s = s.split('String((JSON.parse(localStorage.getItem("manifest.state")||"{}")||{}).agent||"")').join(`"${ONLY_AGENT}"`)   // product pages and server cards pick his agent
    .replace(/<div class="buy-hint-w"><a class="buy-hint"[\s\S]*?<\/a>(?:<button[^>]*class="buy-hint-code"[\s\S]*?<\/button>)?<\/div>/g, "")   // with or without the code chip (gone 1 Dec 2026)
    .replace(/<div class="hub-promo"[\s\S]*?<\/a><\/div>/g, "")   // Puro's coupon box on its default agent's hub (1 Dec 2026)   // Puro's coupon line with its code chip (30 Nov 2026)
    .replace(/<a class="buy-hint"[\s\S]*?<\/a>/g, "")   // Puro's coupon line for its default agent (30 Nov 2026)
    .split("Buy via MyCNBox").join("Buy via " + ONE_NAME)
    // Puro's default agent's button (Oopbuy since 30 Nov 2026) and its coupon line, in the HTML before the script swaps in his link
    .split(`Buy via ${AGENTS[DEFAULT_AGENT].name}<small>${DEFAULT_OFFER}</small>`).join("Buy via " + ONE_NAME)
    .split(`Buy via ${AGENTS[DEFAULT_AGENT].name}</a></div><script>`).join("Buy via " + ONE_NAME + "</a></div><script>");
  // The server-rendered cards of the list pages (pages.js grid(), his SEO pages among them) carry a MyCNBox Buy link until
  // their script runs: on his host they carry his KakoBuy link (code wishi) in the HTML itself, as crawlers and visitors
  // without scripts see them (29 Nov 2026)
  if (ONLY_AGENT) s = s.replace(/<a class="cbuy" href="[^"]*" data-agent="(?:mycnbox|oopbuy)" data-pl="(weidian|taobao|1688)" data-iid="(\d{5,20})"([^>]*?)aria-label="([^"]*?) via (?:MyCNBox|Oopbuy)"/g,
    (m, pl, iid, mid, lab) => `<a class="cbuy" href="${esc(oneUrl(pl, iid))}" data-agent="${ONE}" data-pl="${pl}" data-iid="${iid}"${mid}aria-label="${lab} via ${ONE_NAME}"`);
  // ... and so do the homepage's cards (pages.js appCards: "buy-pill", Puro's default agent's link with Puro's code, the
  // listing in its address only), which said "Buy via USFans" over an Oopbuy link until the app ran (5 Dec 2026)
  if (ONLY_AGENT) s = s.replace(/<a class="buy-pill" href="https:\/\/oopbuy\.com\/product\/(weidian|taobao|1688)\/(\d{5,20})\?inviteCode=[^"]*" data-agent="oopbuy"/g,
    (m, pl, iid) => `<a class="buy-pill" href="${esc(oneUrl(pl, iid))}" data-agent="${ONE}"`);
  // The homepage's trust row (index.html .v9-trust) is hidden on his site (ARCH_CSS), but its words stayed in the HTML for
  // crawlers: "4.8 out of 5, USFans on Trustpilot" over MyCNBox's Trustpilot page (deAgent renames the agent), and with one
  // agent the logos of the others, each with the alt text "USFans". Out of the HTML; the empty row keeps the layout.
  s = s.replace(/<a class="v9-tp" [\s\S]*?<\/a>\s*<span class="v9-trust-sep" aria-hidden="true"><\/span>\s*/, "");
  if (ONLY_AGENT) s = s.replace(/<div class="v9-ag" [\s\S]*?<span class="v9-ag-more"[^>]*>[^<]*<\/span><\/div>/, "");
  s = s.replace(/(<link rel="(?:icon|shortcut icon)"[^>]*href=")[^"]*"/gi, `$1${ICONS.fav}"`).replace(/(<link rel="apple-touch-icon"[^>]*href=")[^"]*"/gi, `$1${ICONS.apple}"`);
  s = s.replace(/<meta name="theme-color" content="[^"]*">/i, '<meta name="theme-color" content="#052419">');
  s = s.replace(/(<meta (?:property|name)="(?:og:image|twitter:image)" content=")[^"]*"/gi, `$1${origin}${ICONS.og}"`);
  if (home) {
    const c = archiveCounts();
    // (5 Dec 2026: the description says where the finds are from, so it fills the 150 or so characters Google shows)
    const T = `${SITE_NAME}: Old Money and 2000s ${ONLY_AGENT ? ONE_NAME + " " : ""}Spreadsheet`, D = `The ${SITE_NAME} spreadsheet: ${c.plus} finds from Weidian, Taobao and 1688, ${ARCH_ALL ? "old money and 2000s pieces first" : "old money and 2000s finds from the TikTok"}, with buyer QC photos and one-tap ${ONLY_AGENT ? ONE_NAME + " links" : "links for every agent"}.`;
    s = s.replace(/<title>[^<]*<\/title>/i, `<title>${T}</title>`)
      .replace(/(<meta name="description" content=")[^"]*"/i, `$1${D}"`).replace(/(<meta property="og:title" content=")[^"]*"/i, `$1${T}"`)
      .replace(/(<meta property="og:description" content=")[^"]*"/i, `$1${D}"`).replace(/(<meta name="twitter:title" content=")[^"]*"/i, `$1${T}"`)
      .replace(/(<meta name="twitter:description" content=")[^"]*"/i, `$1${D}"`);
    s = s.replace(/<h1 class="hero-h v9-hero-h"[^>]*>[\s\S]*?<\/h1>\s*<p class="hero-sub v9-hero-sub"[^>]*>[\s\S]*?<\/p>/, profileHtml(c, tt));
    // SEO (29 Nov 2026): his own about block (what the site is, every edit, his FAQ) and structured data (his TikTok and
    // Discord, KakoBuy), not Puro Classico's "agent-neutral" block and its 17 agents
    s = s.replace(/<section id="seo" aria-label="[^"]*">[\s\S]*?<\/section>/, () => archHomeSection(c.plus));
    s = s.replace(/<script type="application\/ld\+json">\s*\{"@context":"https:\/\/schema\.org","@graph":[\s\S]*?<\/script>/, () => archHomeLd(D));
    const h = s.indexOf('<section class="hero"'), e = h < 0 ? -1 : s.indexOf("</section>", h);
    if (e > 0 && SHOW_VIDEOS) s = s.slice(0, e + 10) + (CREATOR ? videosHtml(tt) : seriesHtml()) + s.slice(e + 10);
  } else {
    // every other page belongs to www.puroclassico.com in Google's eyes (the same finds and copy)
    // ... except his own SEO pages (archive_seo.js), which are his alone and keep their own canonical
    if (!archSeoPath(url.pathname)) s = s.replace(/(<link rel="canonical" href=")([^"]*)"/i, (m, a, href) => { try { const u = new URL(href, origin); return `${a}${MAIN}${u.pathname}${u.search}"`; } catch (e) { return m; } });
  }
  if (ONLY_AGENT) s = s.replace(/<span class="spx-stack" aria-hidden="true">[\s\S]*?<\/span><span>Buy in <b>\d+<\/b> agents<\/span>/,
    `<span class="spx-stack" aria-hidden="true">${(LINK_ICONS[ONE] || LINK_ICONS.link).replace('width="26" height="26"', 'width="24" height="24"')}</span><span>One-tap <b>${ONE_NAME}</b> links</span>`);
  // Puro Classico's footer of the server pages (hidden on his site) out of the HTML too: its links are Puro's guides and
  // agent pages, which crawlers would otherwise read on every page of his (29 Nov 2026). His own footer goes in below.
  s = s.replace(/<footer class="f">[\s\S]*?<\/footer>/, "");
  // The related-links toggle of the list pages: he has no guides (29 Nov 2026)
  s = s.split("Guides and related pages").join("More edits");
  // His trending searches on /spreadsheet: his styles, not Puro Classico's (Nike, Watches, Arc'teryx) (29 Nov 2026)
  s = s.replace(/(<div class="spx-trend"[^>]*>[\s\S]*?<span class="spx-tl">[\s\S]*?<\/span>)[\s\S]*?(<\/div>)/, (m, head, end) => head +
    ARCH_TREND.map(([label, q]) => `<a class="spx-chip" href="/spreadsheet?q=${encodeURIComponent(q)}" data-q="${esc(q)}">${esc(label)}</a>`).join("") + end);
  // Product pages: the QC finder, the shipping calculator and the guides are Puro Classico's, so his copy does not point
  // at them (29 Nov 2026)
  if (ONLY_AGENT) s = s.replace(/<p class="pd-hubs"[^>]*>[\s\S]*?<\/p>/g, "");   // "More finds: ... on the Oopbuy spreadsheet"
  s = s.replace(/<p class="qc-tool"[^>]*>[\s\S]*?<\/p>/g, "")
    .replace(/<p>Step by step: <a href="\/guides\/how-to-qc">[\s\S]*?<\/p>/, "<p>No buyer photos yet? Your agent photographs your own item at its warehouse: check those photos before you ship.</p>")
    .split(', check our <a href="/guides/sizing">sizing guide</a>, and pay').join(" and pay")
    .split(' (<a href="/guides/how-to-qc">what to look for</a>)').join("")
    .split(' (<a href="/tools/shipping-calculator">shipping calculator</a>)').join("")
    .replace(/ <a href="\/how-to-order">Watch the [\w-]+ video<\/a>\./g, "");
  s = deTools(s);
  s = dropDeadLinks(emTitles(i18nNow(s)));
  if (ONLY_AGENT) s = deAgent(s);
  if (acct.on && home) s = s.replace(/(<a class="v9-btn v9-btn-primary" id="v9-browse"[\s\S]*?<\/a>\s*<\/div>)/, '$1<p class="afx-join-l">Free account: <a href="/?signin=1" onclick="try{if(typeof showGate===\'function\'){showGate();return false}}catch(e){}">save finds and get the weekly edit</a></p>');
  const tail = footerHtml(acct) + AFX_JS + (acct.on ? ACCT_JS : "");
  s = /<\/body>/i.test(s) ? s.replace(/<\/body>/i, tail + "</body>") : s + tail;
  return s;
}

// The response for his host: pages, scripts, styles and JSON rewritten; the scripts and styles kept in the edge cache.
// His QC photos with his own corner badge (owner, 29 Nov 2026): the banked photos carry Puro Classico's QR badge, so his
// site shows the copies scripts/archive_qc_badge.py makes (products/qc-af/<name>, listed in products/qc-af/index.json,
// read every 10 minutes). A photo without a copy yet shows as it is. The copies' folder is the index's "dir": a new folder
// whenever the badge's words change (qc-af for "Archive Finds", qc-wishifinds for "Wishifinds" since 29 Nov 2026), as the
// copies are kept a year by browsers; the index moves to the new folder only once every copy is in it.
const QC_AF_INDEX = "https://uptpghuduqjqmrxwatbm.supabase.co/storage/v1/object/public/products/qc-af/index.json";
const QC_OWN_BADGE = false;
let QC_AF = { at: 0, set: null, dir: "qc-af" };
async function archQc() {
  if (QC_AF.at && Date.now() - QC_AF.at < 600000) return QC_AF;
  QC_AF.at = Date.now();
  try {
    const r = await fetch(QC_AF_INDEX, { cf: { cacheTtl: 300 } });
    if (r.ok) { const j = await r.json(); QC_AF.set = new Set(j.names || []); QC_AF.dir = /^qc-[a-z0-9-]{1,30}$/.test(j.dir || "") ? j.dir : "qc-af"; }
  } catch (e) {}
  return QC_AF;
}
// plain and inside an /api/img?u=... address (URL-encoded)
const QC_RX = /(\/|%2F)products(\/|%2F)qc(\/|%2F)([a-z0-9]+-\d+-\d+\.webp)/gi;
export const qcSwap = (s, set, dir = "qc-af") => (set && set.size ? s.replace(QC_RX, (m, a, b, c, n) => (set.has(n) ? `${a}products${b}${dir}${c}${n}` : m)) : s);
// His pages and data files kept 30 minutes at the edge (29 Nov 2026): looked up in front of the page's own making (the
// middleware asks archCachedPage before route()), so a kept page answers at once; never the APIs (the live count, a
// visitor's own country, sign-in) or tracked links.
const shortOk = url => !/^\/(api|e|go|r)\//.test(url.pathname) && !/^\/unsubscribe\/?$/.test(url.pathname);
const shortKey = url => new Request(`https://ssr-cache.internal/arch-page/${ARCH_VER}/${PRODUCT_TPL}/${url.host}${url.pathname}${url.search}`);
const SHORT_TTL = 1800;   // 30 minutes: his category and brand pages take 1 to 2 s to make, the homepage a fraction of that
export async function archCachedPage(ctx, url) {
  if (ctx.request.method !== "GET" || !shortOk(url)) return null;
  const hit = await caches.default.match(shortKey(url)).catch(() => null);
  if (!hit) return null;
  const r = new Response(hit.body, hit);
  r.headers.set("cache-control", hit.headers.get("x-arch-cc") || "no-cache"); r.headers.delete("x-arch-cc"); r.headers.set("x-arch-done", "1");
  return r;
}
// Puro Classico's header logo (/img/wordmark.webp, a mask image) is preloaded by every page: a tag in the head and the
// Link header, which Cloudflare also sends ahead as Early Hints (EARLY_LINK in the middleware). A site with its own name
// in the header never shows it, so there it was 7 KB fetched first thing, at high priority, for nothing (Chrome: "was
// preloaded using link preload but not used"): his site, the niche sites, Bob's build and fb.* (4 Dec 2026). The font
// stays: every site sets its text in Inter.
const WORDMARK_TAG = /<link rel="preload" href="\/img\/wordmark\.webp[^"]*"[^>]*>\n?/g;
export const noWordmark = body => body.replace(WORDMARK_TAG, "");
export function noWordmarkLink(headers) {
  const link = headers.get("link");
  if (!link || !/wordmark\.webp/.test(link)) return;
  const rest = link.split(/,\s*(?=<)/).filter(x => !/wordmark\.webp/.test(x)).join(", ");
  if (rest) headers.set("link", rest); else headers.delete("link");
}
export async function archiveRewrite(ctx, res, url) {
  if (res.headers.get("x-arch-done")) { const r = new Response(res.body, res); r.headers.delete("x-arch-done"); return r; }   // kept, already his
  const type = res.headers.get("content-type") || "";
  // a missing page (404) is the spreadsheet with a notice (missApp in _middleware.js): it gets his look too, or his
  // visitors saw Puro Classico's header, the 17 agents line, the video and the chat (owner, 29 Nov 2026)
  if (!(res.status === 200 || (res.status >= 400 && /html/i.test(type))) || !/html|javascript|css|json|xml/i.test(type)) return res;
  const html = /html/i.test(type), cacheable = !html && url.searchParams.has("v");
  // (29 Nov 2026, owner: "everything on the new site doesnt feel as smooth and fast") his pages and data files were made
  // again on every visit, each after up to four lookups one after another (0.5 to 2 s on a new server instance), while
  // Puro Classico's come from the edge cache: now kept 5 minutes at the edge too, and the lookups run side by side
  // (never the APIs, which pass through here too: the live count, a visitor's own country, sign-in; nor tracked links)
  const short = !cacheable && (res.status === 200 || (res.status === 404 && html)) && /html|json/i.test(type) && ctx.request.method === "GET" && !res.headers.has("set-cookie") && shortOk(url);   // a missing page (the spreadsheet with a notice) too
  const key = cacheable ? new Request(`https://ssr-cache.internal/arch/${ARCH_VER}/${url.host}${url.pathname}${url.search}`) : short ? shortKey(url) : null;
  if (key && !short) { const hit = await caches.default.match(key).catch(() => null); if (hit) return hit; }
  const qcP = QC_OWN_BADGE && /html|json/i.test(type) ? archQc() : null;
  const [rep, raw, tt, acct] = await Promise.all([reportedIds(ctx.env, url.origin), res.text(),
    html && url.pathname === "/" ? archiveTikTok() : null, html ? archAccounts(ctx.env, url) : null]);
  setHidden(rep);   // so his counts leave out the hidden finds (archiveCounts)
  let body = swap(raw, url.origin, url.host);
  // owner, 30 Nov 2026 ("make it say puroclassico.com on both spreadsheets"): his site shows the bank's photos as they are,
  // with the puroclassico.com pill, not the copies with his own badge (QC_OWN_BADGE brings those back)
  if (QC_OWN_BADGE && qcP && /products(\/|%2F)qc(\/|%2F)/i.test(body)) { const q = await qcP; body = qcSwap(body, q.set, q.dir); }
  if (/css/i.test(type)) body = body.replace(CSS_HEX, m => CSS_MAP[m.toUpperCase()]);   // the greys and blacks of the dark theme in his greens
  if (/css|html/i.test(type)) body = square(body);   // his look: square corners, not pills (his styles go in after this)
  if (html) body = noWordmark(page(body, url, tt, acct));
  else if (url.pathname === "/track.js") body = trackPatch(body);
  else if (url.pathname === "/app.js") {
    const a = url.searchParams.get("a");   // set by page() when his accounts are on (2: with Google)
    if (a === "1" || a === "2") body = tourPatch(appAccounts(body, a === "2"));
    body = body.replace("/* 12 Nov 2026: the Recommended pill on partner-swapped finds */", m => T_PATCH + m);
    if (ONLY_AGENT) body = body.replace("const LOCK_AGENT = PCP && PCP.agent && AGENTS[PCP.agent] ? PCP.agent : null;", `const LOCK_AGENT = "${ONLY_AGENT}";`);
    if (ONLY_AGENT) body = body.split('"QC Photos & Buy on Any Agent"').join('"QC Photos & Buy on ' + ONE_NAME + '"');   // the tab title of an open find
  }
  const out = new Response(body, res);
  for (const h of ["content-length", "content-encoding", "etag"]) out.headers.delete(h);
  if (html) noWordmarkLink(out.headers);
  // (an answer that says no-store is not kept here either: /app.js or /app.css asked for by a wrong hash, 4 Dec 2026)
  if (key && !short && !/no-store/i.test(out.headers.get("cache-control") || "")) ctx.waitUntil(caches.default.put(key, out.clone()).catch(() => {}));
  if (key && short) {   // the edge keeps it SHORT_TTL; the visitor gets the page's own cache rule back on a hit
    const keep = new Response(body, out); keep.headers.set("x-arch-cc", out.headers.get("cache-control") || "no-cache"); keep.headers.set("cache-control", "public, max-age=" + SHORT_TTL);
    ctx.waitUntil(caches.default.put(key, keep).catch(() => {}));
  }
  return out;
}

// The literal colours of the dark theme (app.css, ds.css) in his palette: blacks to his green ground, greys to his
// green surfaces, the light text to his cream.
const CSS_MAP = { "#0A0A0A": "#052419", "#0B0D10": "#052419", "#121519": "#0A2E21", "#171717": "#0A2E21", "#181C21": "#0F3628", "#262626": "#0E3427",
  "#FAFAFA": "#F1DFC1", "#ECEFF2": "#F1DFC1", "#D4D4D4": "#E2D0B0", "#A1A1A1": "#B9AB8F", "#99A2AB": "#B9AB8F" };
const CSS_HEX = new RegExp(Object.keys(CSS_MAP).join("|"), "gi");
// Square corners for his look: every rounded corner of 6px or more in the app's styles becomes 4px (pills 3px); circles
// (50%) stay round.
const square = s => s.replace(/border-radius:([^;}"!]+)/g, (m, v) => "border-radius:" + v.replace(/(\d+(?:\.\d+)?)px/g, (x, n) => +n >= 100 ? "3px" : +n >= 6 ? "4px" : x));
// The other agents' spreadsheets and MyCNBox guides send his visitors to his one agent's pages.
export function archiveRedirect(path) {
  // the owner's own guides, how-to-order video, tools and about page are not part of his site
  if (/^\/(how-to-order|about|guides|tools|edits)(\/|\.html|$)/.test(path)) return "/";   // /edits: removed (owner, 29 Nov 2026)
  if (/^\/discord\/?$/i.test(path) && ARCH_DISCORD) return ARCH_DISCORD;   // his Discord, not Puro Classico's (his terms and privacy link /discord)
  if (/^\/(old-money|grisch-spreadsheet)(\/|$)/.test(path)) return "/old-money-outfits";
  if (/^\/stockholm-spreadsheet(\/|$)/.test(path)) return "/quiet-luxury";
  if (!ONLY_AGENT) return null;
  // the other agents' spreadsheets: the one agent's, or the homepage when the main site has no page for it (USFans)
  const own = ONE === "kakobuy" ? "/kakobuy-spreadsheet" : "/";
  if (ONE === "kakobuy" && /^\/kakobuy-spreadsheet\/grisch\/?$/.test(path)) return "/kakobuy-spreadsheet/old-money";
  if (new RegExp("^/(mycnbox|oopbuy|kakobuy|lovegobuy|sugargoo|hipobuy|litbuy|cnfans|boonbuy|joyagoo)-spreadsheet(/|$)").test(path) && !(ONE === "kakobuy" && path.startsWith("/kakobuy-"))) return own;
  return null;
}
// ---------------------------------------------------------------- his link in bio
// /links on his host (owner, 29 Nov 2026: "we need to make something like this", his Beacons page): the page for his TikTok
// bio in place of beacons.ai/wishifinds. His photo, name, handle and TikTok numbers, then the spreadsheet, his Discord and
// the KakoBuy sign-up as buttons, and his codes with a copy button. His visits and clicks count on his /stats (track.js,
// the code and Discord beacons). Not for Google (noindex): it only points at his pages.
const TRACK_SRC = "/track.js?v=9";   // the same version as the server pages (site.js)
// His track.js, for his /stats (archive-stats.html, scripts/archive_stats.py, /api/archive-live). Live viewers (owner,
// 29 Nov 2026: "add a live viewers"): a visit reports while it is used, not only after 2 minutes of use.
// Counted strictly (owner, 3 Dec 2026, chose "Real use only", "One Buy per find" and "Live now"; nothing about it in the
// site's words): a visit is sent only once it had real input (a tap, a wheel turn or a key, isTrusted) and 3 seconds on
// screen, and its beacon carries u: 1 (functions/api/visit.js leaves out his beacons without it); while it is used it
// reports every 30 seconds, only within a minute of the last real input (/api/archive-live counts the last 2 minutes);
// a Buy on the same find counts once a visit (V.bi, the finds bought in this visit). Puro Classico's track.js stays as it is.
export function trackPatch(s) {
  const P = [
    ["vBeat = 0, vVis", "vBeat = 0, vLive = 0, vVis"],
    ["    if (!V) return;\n    var body = JSON.stringify({ s: V.s,", "    if (!V || !V.u || V.a < 3000) return;\n    var body = JSON.stringify({ u: 1, s: V.s,"],
    ["    last = { href: href, t: now };\n",
      "    last = { href: href, t: now };\n    var bi = itemOf(href); if (bi && V) { V.bi = V.bi || []; if (V.bi.indexOf(bi) >= 0) return; V.bi.push(bi); V.bi = V.bi.slice(-200); vSave(); }\n"],
    ["if (V && V.a - vBeat >= 120000) { vBeat = V.a; vSend(); }",
      "if (V && V.u && V.a >= 3000 && Date.now() - (V.ri || 0) < 60000 && (V.a - vBeat >= 120000 || Date.now() - vLive >= 30000)) { vBeat = V.a; vLive = Date.now(); vSend(); }"],
    ["  if (V) {\n    var vInput",
      "  [\"pointerdown\", \"touchstart\", \"wheel\", \"keydown\"].forEach(function (k) { document.addEventListener(k, function (e) { var n = Date.now(); if (e.isTrusted === false || !V) return; if (!V.u || n - (V.ri || 0) > 1000) { V.u = 1; V.ri = n; vSave(); } }, { passive: true, capture: true }); });\n  if (V) {\n    var vInput"],
  ];
  for (const [a, b] of P) s = s.replace(a, b);
  return s;
}
const ARROW ='<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"/></svg>';
const GRAIN = "data:image/svg+xml;utf8," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160"><filter id="n"><feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 .55 0"/></filter><rect width="100%" height="100%" filter="url(#n)"/></svg>');
export async function archLinksPage(ctx, url) {
  setHidden(await reportedIds(ctx.env, url.origin));   // the count leaves out hidden finds, as on his other pages
  const origin = url.origin, c = archiveCounts();
  let tt = await archiveTikTok(); if (tt && tt.handle && tt.handle !== TT.handle) tt = null;
  const name = esc(SITE_NAME), av = esc((tt && tt.avatar) || (CREATOR && (CREATOR.avatarLg || CREATOR.avatar)) || ICONS.i512);
  const kako = LINKS.find(x => x && x.icon === ONE) || LINKS.find(x => x && x.icon === "kakobuy"), disc = ARCH_DISCORD;   // the one agent's sign-up
  const picks = seriesPicks().filter(Boolean).slice(0, 4);
  const collage = picks.length === 4 ? `<span class="i col">${picks.map(p => `<img src="${esc(thumbSrc(imgSrc(p)).replace(MAIN, ""))}" alt="" width="26" height="26" loading="eager">`).join("")}</span>`
    : `<span class="i"><img src="${esc(ICONS.i192)}" alt="" width="52" height="52"></span>`;
  const btn = (cls, href, icon, t, sub, rel) => `<a class="btn${cls}" href="${esc(href)}"${rel ? ` target="_blank" rel="${rel}"` : ""}>${icon}<span class="x"><span class="t">${t}</span><span class="s">${sub}</span></span><span class="arr">${ARROW}</span></a>`;
  const stats = tt && tt.followers ? ` <span aria-hidden="true">·</span> <b>${kfmt(tt.followers)}</b> followers <span aria-hidden="true">·</span> <b>${kfmt(tt.likes)}</b> likes` : "";
  const desc = `The ${SITE_NAME} spreadsheet${disc ? ", the Discord" : ""}, ${ONLY_AGENT ? ONE_SHORT.toLowerCase().replace(/^(\d)x /, "$1x ") + " on " + ONE_NAME : "up to ¥3,500 in " + AGENTS[DEFAULT_AGENT].name + " coupons"}${COUPONS.length ? " and the codes " + COUPONS.map(x => x[0]).join(" and ") : ""}.`;
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${name} | Links</title><meta name="description" content="${esc(desc)}"><meta name="robots" content="noindex, follow"><link rel="canonical" href="${origin}/links">
<meta property="og:title" content="${name}"><meta property="og:description" content="${esc(desc)}"><meta property="og:image" content="${origin}${ICONS.og}"><meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#052419"><link rel="icon" href="${ICONS.fav}"><link rel="apple-touch-icon" href="${ICONS.apple}">
<link rel="preload" href="/fonts/playfair-latin.woff2" as="font" type="font/woff2" crossorigin><link rel="preload" href="/fonts/inter-latin.woff2" as="font" type="font/woff2" crossorigin>
<style>
@font-face{font-family:"Playfair Display";font-weight:400 900;font-display:swap;src:url(/fonts/playfair-latin.woff2) format("woff2")}
@font-face{font-family:"Playfair Display";font-style:italic;font-weight:400 900;font-display:swap;src:url(/fonts/playfair-italic-latin.woff2) format("woff2")}
@font-face{font-family:Inter;font-weight:100 900;font-display:swap;src:url(/fonts/inter-latin.woff2) format("woff2")}
:root{--g:#052419;--g2:#0A2E21;--g3:#0F3628;--tile:#0E3427;--c:#F1DFC1;--c2:#E2D0B0;--m:#B9AB8F;--line:rgba(241,223,193,.16);color-scheme:dark}
*,*::before,*::after{box-sizing:border-box;font-variant-numeric:lining-nums!important}
html,body{margin:0;background:var(--g);color:var(--c)}
body{font:400 15px/1.45 Inter,system-ui,-apple-system,"Segoe UI",sans-serif;min-height:100vh;-webkit-font-smoothing:antialiased;-webkit-tap-highlight-color:transparent}
body::before{content:"";position:fixed;inset:0;pointer-events:none;background:radial-gradient(120% 60% at 50% 0%,rgba(241,223,193,.09),transparent 62%)}
body::after{content:"";position:fixed;inset:0;pointer-events:none;background:url("${GRAIN}");opacity:.06}
main{position:relative;z-index:1;max-width:520px;margin:0 auto;padding:44px 16px calc(28px + env(safe-area-inset-bottom));text-align:center}
.av{display:block;width:116px;height:116px;margin:0 auto 16px;border-radius:50%;overflow:hidden;box-shadow:0 0 0 2px rgba(241,223,193,.55),0 14px 34px rgba(0,0,0,.35)}
.av img{width:100%;height:100%;object-fit:cover;display:block}
h1{margin:0;font:600 42px/1.05 "Playfair Display",Georgia,serif;letter-spacing:.005em}
.hd{margin:9px 0 0;color:var(--m);font-size:14px}.hd a{color:var(--c);text-decoration:none;font-weight:600}.hd b{color:var(--c);font-weight:600}
.bio{margin:10px 0 0;font:italic 500 18px/1.4 "Playfair Display",Georgia,serif;color:var(--c2)}
.soc{display:flex;justify-content:center;gap:10px;margin:18px 0 28px}
.soc a{width:46px;height:46px;display:grid;place-items:center;border:1px solid var(--line);color:var(--c);transition:background-color .15s}
.soc a:hover{background:var(--g3)}.soc svg{width:21px;height:21px}
.btn{display:flex;align-items:center;gap:14px;min-height:80px;padding:12px 14px;margin:0 0 12px;background:var(--g2);border:1px solid var(--line);color:var(--c);text-decoration:none;text-align:left;transition:background-color .15s,transform .15s}
.btn:hover{background:var(--g3)}.btn:active{transform:scale(.99)}.btn:focus-visible,.copy:focus-visible,.soc a:focus-visible{outline:2px solid var(--c);outline-offset:3px}
.btn.main{background:var(--c);border-color:var(--c);color:var(--g)}.btn.main:hover{background:#E6CFA8}
.i{flex:none;width:54px;height:54px;display:grid;place-items:center;overflow:hidden;background:var(--tile)}
.i img{display:block}.i.dc{background:#5865F2}.i.dc svg{width:30px;height:30px}.i.kb{background:#fff}.i.kb img{width:40px;height:40px}
.col{grid-template-columns:1fr 1fr;gap:2px;padding:0;background:var(--g)}.col img{width:26px;height:26px;object-fit:contain;background:var(--tile)}
.x{flex:1;min-width:0}.t{display:block;font:600 19px/1.2 "Playfair Display",Georgia,serif}.s{display:block;margin-top:3px;font-size:13px;opacity:.8}
.arr{flex:none;opacity:.55;display:grid}
.codes h2{margin:30px 0 12px;font:600 24px/1.2 "Playfair Display",Georgia,serif}.codes h2 em{font-style:italic;font-weight:500}
.cp{display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:64px;padding:10px 12px 10px 16px;margin:0 0 10px;border:1px dashed rgba(241,223,193,.38);text-align:left}
.cp b{display:block;font:600 17px/1.2 ui-monospace,SFMono-Regular,Menlo,monospace;letter-spacing:.03em}.cp span{display:block;margin-top:2px;color:var(--c2);font-size:13px}
.copy{flex:none;display:inline-flex;align-items:center;gap:6px;height:38px;padding:0 14px;border:1px solid rgba(241,223,193,.45);background:transparent;color:var(--c);font:600 12px/1 Inter,system-ui,sans-serif;letter-spacing:.12em;text-transform:uppercase;cursor:pointer}
.copy:hover{background:var(--g3)}.copy.on{background:var(--c);color:var(--g)}
footer{margin:30px 0 0;color:var(--m);font-size:12px;line-height:1.6}footer a{color:var(--c2)}
/* his Discord stands out (owner, 2 Dec 2026: "make the discord on /links more noticeble"): filled in Discord's colour, a Join tag and a
   soft shine every few seconds; the icon under the bio in the same colour */
.btn.dcb{position:relative;overflow:hidden;background:#5865F2;border-color:#5865F2;color:#fff;box-shadow:0 12px 30px rgba(88,101,242,.32)}
.btn.dcb:hover{background:#4E5AE6}.btn.dcb .i.dc{background:rgba(255,255,255,.16)}.btn.dcb .s{opacity:.92}
.join{flex:none;padding:10px 14px;background:#fff;color:#4752C4;font:700 12px/1 Inter,system-ui,sans-serif;letter-spacing:.12em;text-transform:uppercase}
.btn.dcb::after{content:"";position:absolute;top:0;bottom:0;left:-60%;width:38%;background:linear-gradient(105deg,transparent,rgba(255,255,255,.22),transparent);transform:skewX(-18deg);animation:afx-shine 5s ease-in-out 1s infinite;pointer-events:none}
@keyframes afx-shine{0%{left:-60%}30%,100%{left:130%}}
.soc a.dc{background:#5865F2;border-color:#5865F2;color:#fff}.soc a.dc:hover{background:#4E5AE6}
@media (prefers-reduced-motion:reduce){.btn,.soc a{transition:none}.btn.dcb::after{animation:none;display:none}}
</style></head><body><main>
<a class="av" href="${TT.url || "/"}"${TT.url ? ' target="_blank" rel="noopener"' : ""} aria-label="${name}${TT.url ? " on TikTok" : ""}"><img src="${av}" alt="${name}" width="116" height="116"></a>
<h1>${name}</h1>
${CREATOR ? `<p class="hd"><a href="${TT.url}" target="_blank" rel="noopener">@${esc(TT.handle)}</a>${stats}</p>` : ""}<p class="bio">${esc(BIO)}</p>
<nav class="soc" aria-label="${name} elsewhere">${CREATOR ? `<a href="${TT.url}" target="_blank" rel="noopener" aria-label="TikTok">${LINK_ICONS.tiktok}</a>` : ""}${disc ? `<a class="dc" href="${esc(disc)}" target="_blank" rel="noopener" aria-label="Discord">${LINK_ICONS.discord.replace('fill="#fff"', 'fill="currentColor"')}</a>` : ""}</nav>
${btn(" main", "/spreadsheet", collage, `The ${name} spreadsheet`, `${esc(c.plus)} finds, my picks first, with QC photos`)}
${disc ? `<a class="btn dcb" href="${esc(disc)}" target="_blank" rel="noopener"><span class="i dc">${LINK_ICONS.discord}</span><span class="x"><span class="t">${CREATOR ? `${esc(WHOSE)} Reps Discord` : "The Discord"}</span><span class="s">Join the server, it's free</span></span><span class="join">Join</span></a>` : ""}
${kako ? btn("", kako.u, `<span class="i kb">${(LINK_ICONS[kako.icon] || LINK_ICONS.link).replace('width="26" height="26"', 'width="40" height="40"')}</span>`, esc(kako.t), esc(kako.s), "sponsored noopener") : ""}
${COUPONS.length ? `<section class="codes" aria-label="Codes"><h2>My <em>codes</em></h2>${COUPONS.map(([code, d]) => `<div class="cp"><div><b>${esc(code)}</b><span>${esc(d)} your order</span></div><button type="button" class="copy" data-copy="${esc(code)}" aria-label="Copy code ${esc(code)}">${COPY_ICON}<span>Copy</span></button></div>`).join("")}</section>` : ""}
<footer><a href="/">${esc(url.host.replace(/^www\./, ""))}</a><br>${ONLY_AGENT ? "Links to " + ONE_NAME + " are affiliate links" : "Links to shopping agents are affiliate links"}: we may earn a commission at no extra cost to you. &copy; ${name}</footer>
</main>${COPY_JS}<script src="${TRACK_SRC}&av=${ARCH_VER}" defer></script></body></html>`;
  return new Response(html, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "public, max-age=300", "x-robots-tag": "noindex, follow" } });
}
// His web app manifest ("Add to Home Screen"): his name, his green, his icons (29 Nov 2026; it was Puro Classico's, swapped
// only by name, with the white PC icons and a MyCNBox line)
export const ARCH_MANIFEST = JSON.stringify({
  id: "/", name: SITE_NAME, short_name: SITE_NAME,
  description: BIO.replace(/\.$/, "") + ": old money, quiet luxury and 2000s finds with buyer QC photos and one-tap " + (ONLY_AGENT ? ONE_NAME + " links." : "links for your agent."),
  lang: "en", start_url: "/?src=pwa", scope: "/", display: "standalone", background_color: "#052419", theme_color: "#052419",
  icons: [{ src: ICONS.i192, sizes: "192x192", type: "image/png", purpose: "any" }, { src: ICONS.i512, sizes: "512x512", type: "image/png", purpose: "any" }],
});
// robots.txt for his host: his homepage is his; the rest points at www.puroclassico.com (canonical), so no sitemap here.
export const ARCH_ROBOTS = "User-agent: *\nAllow: /\n\nSitemap: https://www.archive-finds.com/sitemap.xml\n";
// Owner-only pages never show on his host.
export const ARCH_BLOCK = /^\/(partner|admin|reddit|links|archive-stats)(\.html)?\/?$/;   // /stats is his own (archive-stats.html)
