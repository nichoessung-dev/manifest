// Niche sites (owner, 1 Dec 2026: "one for oldmoney, then one for women"): the owner's own spreadsheet sites for one
// group of finds each, on the same engine and deployment as www.puroclassico.com (docs/PLAYBOOK.md 3.1, strategy C, like
// Wishifinds in archive.js). On a niche host the middleware (functions/_middleware.js):
//   - serves only the finds of the site's group (site.keep: the same style rules as the app's "Your style"),
//   - rewrites every page and script on the way out (nicheRewrite): the site's name, domain, look and homepage words,
//   - points Google at www.puroclassico.com for every page but the site's homepage (canonical), so the sites do not
//     compete: the niche site ranks with its homepage for its own searches.
// Everything else is Puro Classico's: every agent with the owner's codes, the accounts, the emails, the guides and tools.
// A new site is one entry in SITES (name, hosts, keep, look, words). Change NICHE_VER after editing anything here (it
// keys the kept copies). The anchors this file patches in the app's script are checked by scripts/test_niche.mjs.
import { OLD_MONEY } from "./content.js";
import { P, shown, esc, setHidden, hiddenVer, idx, BRAND_ALIAS, SIGNUP, DEFAULT_AGENT, AGENTS, grid, score, money, productUrl, swapCounts } from "./site.js";
import { reportedIds } from "./reported.js";
import { PRODUCT_TPL, agentBestHtml, agentBestTitle, hubSpec, hubList } from "./pages.js";   // PRODUCT_TPL in the key of the kept pages: a new page template starts fresh
import { NICHE_HOSTS, nicheVar } from "./niche_hosts.js";   // each site's hosts and address
import { SITE_BUILD } from "./site_build.js";
import { appAccounts, acctJs, noWordmark, noWordmarkLink } from "./archive.js";   // the account script and app patches Wishifinds runs, on this site's own tables

export const NICHE_VER = "n44";   // n44: Haul Helper's own tutorial video in the tour and on /how-to-order (5 Dec 2026); n43: the main site's share image is /og-2.png now; Haul Helper and Bob swap it for their own as before (5 Dec 2026); n42: Bob Grisch SEO: Litbuy with code BOB in every description, FAQ and structured data, his own publisher, share image and offer, no claims from Puro Classico's link check (5 Dec 2026); n41: Haul Helper SEO: its own share image on every page, no " rep" in photo alt texts, robots.txt like the main site, its own favicon.ico, the Google check file as it is, fuller /extension tags (5 Dec 2026); n40: the privacy page on thehaulhelper.com names the Google Ads tag and how to turn it off (5 Dec 2026); n39: sign-ups send the site's own code again, not Puro Classico's email (5 Dec 2026); n38: the conversion fires once per member (5 Dec 2026); n37: Haul Helper's sign-up conversion is on (5 Dec 2026); n36: Haul Helper's Google tag on thehaulhelper.com (5 Dec 2026); n35: Bob Grisch's build asks for its own buy1.js and uses his Litbuy sign-up link (4 Dec 2026); n34: the buttons beside a find's photo are the app's own now (no patches); a site without photoNav hides them (4 Dec 2026); n33: Haul Helper's "Sign in" keeps its place between Menu and the globe from 561 to 719px (4 Dec 2026); n32: the main site's header logo is no longer preloaded on these sites, in the page or the Link header (4 Dec 2026); n31: an answer that says no-store (the app files asked for by a wrong hash) is not kept by the site's own cache (4 Dec 2026)
export const MAIN = "https://www.puroclassico.com";

// Haul Helper's Google Ads tag (owner, 5 Dec 2026: "Haul Helper only ... Gate it on the Haul Helper domain so Puro Classico
// and the other sites don't load it"): the tag in the head of every page of thehaulhelper.com (not its preview, not Bob's
// or any other site), and a conversion when a new member row is made (acctJs `onNew`: the upsert returns a row only when
// it added one, so a member signing in again does not count). `signup` is the conversion's label from Google Ads; nothing
// fires while it is empty. The middleware widens this host's CSP for Google's hosts (`adsCsp`).
export const ADS = { host: /^(www\.)?thehaulhelper\.com$/i, id: "AW-18453883052", signup: "zsQmCJiBwMUdEKzRv99E" };   // signup: the "HH Signup" conversion (owner, 5 Dec 2026)
export const adsOn = host => ADS.host.test(host || "");
const adsHead = () => `<script async src="https://www.googletagmanager.com/gtag/js?id=${ADS.id}"></script><script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${ADS.id}');</script>`;
const adsNew = () => ADS.signup ? `try{var hk="hh.conv."+u.id;if(!window.__hhConv&&!get(hk)){window.__hhConv=1;put(hk,1);if(typeof gtag==="function")gtag("event","conversion",{send_to:"${ADS.id}/${ADS.signup}"})}}catch(e){}` : "";   // once per member (the code path and the sign-in listener both make the row)
// Google's own list for the Google tag and Ads conversions (img-src is https: already)
const ADS_SRC = {
  "script-src": "https://www.googletagmanager.com https://www.googleadservices.com https://googleads.g.doubleclick.net https://www.google.com https://pagead2.googlesyndication.com",
  "connect-src": "https://www.googletagmanager.com https://*.googletagmanager.com https://www.googleadservices.com https://*.doubleclick.net https://www.google.com https://*.google.com https://google.com https://pagead2.googlesyndication.com https://*.google-analytics.com https://*.analytics.google.com",
  "frame-src": "https://www.googletagmanager.com https://*.doubleclick.net https://www.google.com",
};
// the privacy page on the Google Ads host: what the tag does, who gets it and how to turn it off (Google's personalized
// advertising policy asks for these points)
const ADS_PRIV = `<p id="ads"><b>Google Ads.</b> This site (thehaulhelper.com) uses the Google Ads tag from Google. It sets cookies (such as _gcl_au) so we can see which of our Google ads led to a visit or a sign-up, and so our ads can be shown again to people who visited this site. Google and other third-party vendors use cookies to show ads based on your past visits to this site and other sites. When you make an account, the tag tells Google that a sign-up happened; it does not send your email address or your account. You can turn off personalized ads in <a href="https://adssettings.google.com" rel="noopener">Google's Ads Settings</a>, opt out of other vendors' cookies at <a href="https://optout.aboutads.info" rel="noopener">optout.aboutads.info</a>, or block cookies in your browser. How Google uses this data: <a href="https://business.safety.google/privacy/" rel="noopener">Google's business data responsibility</a>.</p>`;
const adsPrivacy = s => s
  .replace(/<p>We do not currently use advertising or third-party tracking cookies\.[^<]*<\/p>/, ADS_PRIV)
  .replace(/(and Google or Discord if you choose their sign-in\.)/, "Google (the Google Ads tag, see above), $1")
  .replace(/Last updated: [^<]+/, "Last updated: 5 December 2026");
export const adsCsp = csp => csp.split(";").map(d => { const k = d.trim().split(/\s+/)[0]; return ADS_SRC[k] ? d.replace(/\s*$/, " " + ADS_SRC[k]) : d; }).join(";");

// ---------------------------------------------------------------- styles
// The app's "Your style" rules (PC_STY_DEF and pcStyleMatch in index.html, STYLES in scripts/mailer.py): 2 a core match
// (the brand belongs to the style), 1 a softer one (a style word in the title, from a brand no style claims), 0 none.
// scripts/test_niche.mjs compares these lists with index.html's.
const sn = s => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "");
export const STYLES = {
  old: { brands: OLD_MONEY.brands.concat(["Hermès", "Polo Ralph Lauren", "Brunello Cucinelli", "Loro Piana"]),
    soft: /\b(cable.?knit|cashmere|merino|quarter.?zip|oxford shirt|loafers?|penny|boat shoes?|knit polo|polo shirt|cardigan|chinos?|quilted|harrington|tweed|linen shirt|gilet)\b/i },
  archive: { brands: ["Rick Owens", "Maison Margiela", "MM6 Maison Margiela", "Raf Simons", "Comme des Garcons", "Yohji Yamamoto", "Y-3", "Helmut Lang", "Undercover", "Number Nine", "Number (N)ine",
      "Vivienne Westwood", "Chrome Hearts", "Enfants Riches Deprimes", "ERD", "Alyx", "1017 Alyx 9SM", "Kapital", "Visvim", "Needles", "Mastermind", "Jil Sander", "Maison Mihara Yasuhiro", "Vetements", "Mowalola",
      "Jean Paul Gaultier", "Issey Miyake", "Dries Van Noten", "Ann Demeulemeester", "Boris Bidjan Saberi", "Julius", "Saint Michael", "Hysteric Glamour", "Martine Rose", "Our Legacy", "Guidi", "Kiko Kostadinov", "Craig Green"],
    soft: /\b(archive|ramones?|geobasket|tabi|drkshdw|kiss boots?)\b/i },
  street: { brands: ["Supreme", "Balenciaga", "Corteiz", "Stussy", "Hellstar", "Essentials", "Fear of God", "Fear of God Essentials", "Bape", "A Bathing Ape", "Palace", "Trapstar", "Represent", "Nike", "Jordan", "Air Jordan",
      "Denim Tears", "Broken Planet", "Sp5der", "Syna World", "Gallery Dept", "Off-White", "Palm Angels", "Rhude", "Kith", "Aime Leon Dore", "Cole Buxton", "Travis Scott", "Cactus Jack", "Vlone", "Eric Emanuel", "Yeezy",
      "Carhartt", "Purple Brand", "Amiri", "Human Made", "Anti Social Social Club", "Drew House", "Nocta", "Carsicko", "Sicko", "Godspeed", "Who Decides War", "Cactus Plant Flea Market", "Protect London", "No Faith Studios",
      "Dime", "Golf Wang", "Kaws", "Evisu", "Racer Worldwide", "Fyredwrld", "Akimbo", "Revenge", "Vicinity", "6PM", "Derschutze", "Mertra", "Minus Two"],
    soft: /\b(dunks?|air force|af1|air max|jordan|yeezy|tech fleece|box logo|graphic tee|nuptse)\b/i },
  women: { brands: ["Skims", "Alo Yoga", "Brandy Melville", "Juicy Couture", "Polene", "Chloe", "Isabel Marant", "Jimmy Choo", "I AM GIA", "Alice Hollywood", "Van Cleef & Arpels", "Tiffany", "Jaded London", "Rhode", "Miu Miu"],
    word: /\b(women'?s?|womens|wmns|ladies|dress|skirt|bikini|heels|stiletto|bra|leggings|crop top|handbag|blouse|corset)\b/i },
};
let _claim = null;
const claims = () => {
  if (_claim) return _claim;
  _claim = new Map();
  for (const k of Object.keys(STYLES)) for (const b of STYLES[k].brands) { const n = sn(b); if (n) { if (!_claim.has(n)) _claim.set(n, new Set()); _claim.get(n).add(k); } }
  return _claim;
};
export function styleMatch(p, k) {
  if (!p) return 0;
  if (k === "archive" && p.ar) return 2;
  const d = STYLES[k], bs = claims().get(sn(p.brand)), own = !!(bs && bs.has(k)), t = p.title || "";
  if (k === "women") {
    if (p.g === "w" || own || d.word.test(t)) return 2;
    if (p.cat === "Bags" && !/backpack|duffle|duffel|messenger|waist ?bag|belt ?bag|sling|luggage|suitcase|trolley/i.test(t)) return 1;
    if (p.cat === "Accessories" && /\b(necklace|bracelet|earrings?|rings?|pendant|scarf|sunglass(es)?|hair|jewel(le)?ry|charm|brooch|anklet)\b/i.test(t)) return 1;
    return 0;
  }
  if (own) return 2;
  if (p.cat !== "Toys" && d.soft.test(t) && !(bs && bs.size)) return 1;
  return 0;
}

// ---------------------------------------------------------------- the sites
// Its hosts and address are in niche_hosts.js (the same key).
// look: the tokens of the app (index.html) and of the server pages (ds.css) in the site's colours, light and dark.
const SERIF = `"Instrument Serif","Iowan Old Style","Palatino Linotype",Palatino,Georgia,serif`;
const SANS = `Inter,"Inter Fallback",system-ui,-apple-system,"Segoe UI",Roboto,sans-serif`;   // the general site's one font (every page loads Inter)
const SITES = [{
  key: "oldmoney",
  name: "Old Money Sheet",
  keep: p => styleMatch(p, "old") >= 1,
  brandOk: b => { const s = claims().get(sn(b)); return !!(s && s.has("old")); },   // brands with a page of their own here
  // homepage words (sentence case, calm; the copy rules of CLAUDE.md)
  title: c => `Old Money Spreadsheet: ${c.plus} Quiet Luxury Finds`,
  desc: c => `The old money spreadsheet: ${c.plus} finds from Ralph Lauren, Loro Piana, Moncler, Burberry and more, with real buyer QC photos and one-tap buy links for your agent.`,
  h1: "The old money spreadsheet",
  sub: c => `${c.plus} quiet luxury finds from Weidian, Taobao and 1688, with real buyer QC photos.`,
  line: "Old money and quiet luxury finds, indexed for easy browsing. Buy links via your agent.",
  about: c => `<h2>The spreadsheet for the old money look</h2>` +
    `<p class="seo-p1">Old Money Sheet is a searchable spreadsheet of ${c.plus} <strong>old money and quiet luxury finds</strong> from Weidian, Taobao and 1688: cable knits, quarter-zips, polos, Oxford shirts, loafers, quilted jackets and clean leather sneakers from Ralph Lauren, Loro Piana, Brunello Cucinelli, Lacoste, Burberry, Moncler and the other brands of the look. ` +
    `Many finds have real <strong>buyer QC photos</strong>, and every find opens on your shopping agent in one tap.</p>`,
  faq: [
    ["What is the old money look?", "The understated style built on good basics instead of big logos: cashmere and cable knits, polos, Oxford shirts, chinos, loafers, quilted jackets and clean leather sneakers, in navy, cream, grey and brown."],
    ["How do I order a find?", "Open a find and tap Buy. It opens on your shopping agent (Oopbuy, KakoBuy, MyCNBox and more) with the item ready. The agent buys it from the seller, photographs it at its warehouse and ships it to you."],
    ["What should I check in the QC photos?", "Knit texture and ribbing on sweaters, the embroidery of small chest logos (dense and clean), the collar shape on polos, and the leather grain and stitching on shoes and belts. Compare the colour with the listing."],
    ["Is the spreadsheet free?", "Yes. You pay your agent for the item and shipping only. Links to agents are affiliate links: we may earn a commission if you order, at no extra cost to you."],
  ],
  hint: "Try Ralph Lauren or loafers",
  // the sign-up card and sign-in sheet (owner, 1 Dec 2026: "Coupons and weekly edit"; "All steps like Puro"; its own list and sender)
  acct: { gate_h: "Get up to \u00a53,500 in coupons", gate_sub: "Sign up free. We email you Oopbuy's new-user coupons, worth up to \u00a53,500, and the best new old money finds every week.",
    send_link: "Email me a code", gate_optin: "Email me the weekly edit", cont_guest: "Continue as guest", magic_title: "Sign in", magic_sub: "We email you a short code. No password to remember.",
    check_email: "Check your inbox for the code." },
  joined: "You're in. Your Oopbuy coupons are on their way to your inbox.",
  nudge: "Saved on this device. Sign up free to keep your saves everywhere and get up to \u00a53,500 in Oopbuy coupons.",
  words: { v9_row_tops: "Knits & tops", v9_row_jackets: "Jackets & coats", v9_row_shoes: "Loafers & sneakers", v9_all_p: "Every old money find, filtered your way." },
  trend: [["Ralph Lauren", "Ralph Lauren"], ["Cable knit", "cable knit"], ["Quarter zip", "quarter zip"], ["Loafers", "loafer"], ["Loro Piana", "Loro Piana"], ["Polo", "polo"], ["Moncler", "Moncler"], ["Cardigans", "cardigan"]],
  theme: { light: "#FAF7F0", dark: "#0F1726" },
  icons: { fav: "/img/niche/oldmoney-favicon.png", apple: "/img/niche/oldmoney-180.png", i192: "/img/niche/oldmoney-192.png", i512: "/img/niche/oldmoney-512.png", og: "/img/niche/oldmoney-og.png" },
  light: `--ground:#FAF7F0;--surface:#FFFDF8;--surface-2:#F1ECE0;--muted-bg:#F1ECE0;--ink:#14213D;--ink-2:#33405B;--muted:#6A6558;--faint:#6A6558;
--line:#E4DCCB;--line-2:#D9D0BC;--input:#D9D0BC;--ring:#8A7A5A;--input-line:#A39779;
--fill:#14213D;--fill-ink:#FAF7F0;--fill-hover:#1E2F54;--accent:#14213D;--brand-red:#14213D;--brand-red-hover:#1E2F54;
--well:#F3EEE3;--tile-bg:#F3EEE3;--studio-a:#F3EEE3;--studio-b:#F3EEE3;
--hdr:rgba(250,247,240,.72);--hdr-solid:#FAF7F0;--glass:rgba(250,247,240,.72);--glass-fill:rgba(255,253,248,.9);--glass-solid:#FFFDF8;--pill-line:rgba(20,33,61,.12);--pill-bg:rgba(255,253,248,.75);
--v8-chip:#FFFDF8;--v8-ring-well:#14213D;--v8-ring-gap:#FAF7F0;--photo-edge:rgba(20,33,61,.07);
--bg:#FAF7F0;--hover:#F1ECE0;--header:rgba(250,247,240,.72);--header-solid:#FAF7F0;--pill-out:rgba(20,33,61,.12);--pill-out-fill:rgba(255,253,248,.75);--card:#FFFDF8;--text:#14213D;--bg2:#FFFDF8;
--om-gold:#9A7B3F;--om-err:#A33A2B;color-scheme:light`,
  dark: `--ground:#0F1726;--surface:#172236;--surface-2:#1F2C45;--muted-bg:#1F2C45;--ink:#F3EBDB;--ink-2:#DCD3C0;--muted:#A9AFBD;--faint:#A9AFBD;
--line:rgba(243,235,219,.11);--line-2:rgba(243,235,219,.17);--input:rgba(243,235,219,.17);--ring:#B9A57C;--input-line:rgba(243,235,219,.42);
--fill:#F3EBDB;--fill-ink:#0F1726;--fill-hover:#E6DCC6;--accent:#F3EBDB;--brand-red:#F3EBDB;--brand-red-hover:#E6DCC6;
--well:#EFE9DC;--tile-bg:#EFE9DC;--studio-a:#EFE9DC;--studio-b:#EFE9DC;
--hdr:rgba(15,23,38,.72);--hdr-solid:#0F1726;--glass:rgba(15,23,38,.72);--glass-fill:rgba(23,34,54,.9);--glass-solid:#172236;--pill-line:rgba(243,235,219,.16);--pill-bg:rgba(23,34,54,.72);
--v8-chip:#172236;--v8-ring-well:#0F1726;--v8-ring-gap:#F3EBDB;--photo-edge:rgba(243,235,219,.1);
--bg:#0F1726;--hover:#1F2C45;--header:rgba(15,23,38,.72);--header-solid:#0F1726;--pill-out:rgba(243,235,219,.16);--pill-out-fill:rgba(23,34,54,.72);--card:#172236;--text:#F3EBDB;--bg2:#172236;
--om-gold:#C9B07A;--om-err:#F19A8C;color-scheme:dark`,
  cut: "#1F2C45",   // the dark tile under a cut-out photo in dark mode (Puro Classico's is #262626)
}, {
  // The general site (owner, 3 Dec 2026: "a general rep site that has no niche ... a simple design eveybody can like ...
  // based on simplisity and make it feel effortless"). Every find. `all`: nothing is from outside the group, so the
  // passes that keep a niche site to its own finds are skipped. `display`: its font in place of the serif (Inter, which
  // every page already loads). `skin`: its own shapes, after the shared look (REP_SKIN below). `acct`: its own list
  // (below), on once its key and tables exist.
  // Haul Helper since the evening of 3 Dec 2026 (owner: "a new spreadsheet that is kind of neutral and has the same voice
  // of tone as the tool and where we can build a whole comunity around it"; he chose to rebrand this site, not build a
  // second general one): the name, the blue and the mark of the browser extension (extensions/haul-helper), and its
  // calm, short words. The key stays "repsheet". Its own words say "finds", never "rep": the same name is a listing in
  // the Chrome Web Store. Working address thehaulhelper.com (free on 3 Dec 2026; haulhelper.com is taken).
  key: "repsheet",
  name: "Haul Helper",
  all: true,
  keep: () => true,
  brandOk: () => true,
  sheet: "Finds spreadsheet",
  title: c => `Haul Helper: ${c.plus} Finds With Real QC Photos`,
  desc: c => `Haul Helper is one simple sheet of ${c.plus} finds from Weidian, Taobao and 1688, with real buyer QC photos and one-tap links for your shopping agent.`,
  h1: "Every find, with real QC photos",
  sub: c => `${c.plus} finds from Weidian, Taobao and 1688. See what buyers got, then open it on your agent.`,
  line: "Finds from Weidian, Taobao and 1688 in one simple sheet. Buy links via your agent.",
  about: c => `<h2>One simple sheet for every find</h2>` +
    `<p class="seo-p1">Haul Helper is a searchable sheet of ${c.plus} <strong>finds from Weidian, Taobao and 1688</strong>: sneakers, hoodies, jackets, pants, bags and accessories from more than a hundred brands. ` +
    `Many finds have real <strong>buyer QC photos</strong>, and every find opens on your shopping agent in one tap.</p>`,
  faq: [
    ["What is Haul Helper?", "A simple sheet of finds from Chinese marketplaces that you can search and filter. Each find has a photo, a price and a link that opens the exact listing on your shopping agent."],
    ["How do I order a find?", "Open a find and tap Buy. It opens on your shopping agent (Oopbuy, KakoBuy, MyCNBox and more) with the item ready. The agent buys it from the seller, photographs it at its warehouse and ships it to you."],
    ["What are QC photos?", "Real photos of an item taken at the agent's warehouse before it ships. They show what buyers got, so you can check the stitching, the colour and the logo before you order."],
    ["Is Haul Helper free?", "Yes. You pay your agent for the item and shipping only. Links to agents are affiliate links: we may earn a commission if you order, at no extra cost to you."],
    ["Is there a browser extension?", "Yes. Haul Helper for Chrome and Edge shows buyer QC photos and a one-click agent link on Taobao, Weidian, 1688 and Tmall item pages. It is free and needs no account."],
  ],
  hint: "Try Moncler or Jordan 4",
  // the sign-up card and sign-in sheet (owner, 3 Dec 2026: "make it have a full email system"): its own list and sender,
  // like Old Money Sheet's. The words are calm and short, as the extension's.
  acct: { gate_h: "Get up to \u00a53,500 in coupons", gate_sub: "Sign up free. We email you Oopbuy's new-user coupons, worth up to \u00a53,500, and the best new finds every week.",
    send_link: "Email me a code", gate_optin: "Email me the weekly finds", cont_guest: "Continue as guest", magic_title: "Sign in", magic_sub: "We email you a short code. No password to remember.",
    check_email: "Check your inbox for the code." },
  joined: "You're in. Your Oopbuy coupons are on their way to your inbox.",
  nudge: "Saved on this device. Sign up free to keep your saves everywhere and get up to \u00a53,500 in Oopbuy coupons.",
  words: { v9_all_p: "Every find, filtered your way." },
  theme: { light: "#FFFFFF", dark: "#0B0B0C" },
  icons: { fav: "/img/niche/haulhelper-favicon.png", apple: "/img/niche/haulhelper-180.png", i192: "/img/niche/haulhelper-192.png", i512: "/img/niche/haulhelper-512.png", og: "/img/niche/haulhelper-og.png" },
  display: SANS,
  skin: site => REP_SKIN,
  patches: () => REP_PATCHES,
  photoNav: true,   // the app's round buttons beside a find's photo show here, in the skin's look (.g-nav)
  // its own tutorial video (owner, 5 Dec 2026: "use this tutorial video for thehaulhelper"): a 25 second phone video of
  // this site, Oopbuy and the five steps. In the tour's first step (tourVideo) and on /how-to-order (howToMain).
  video: { src: "/media/hh-tutorial.mp4", poster: "/media/hh-tutorial-poster.jpg", secs: 25, w: 1080, h: 1920,
    name: "How to buy from China in 30 seconds", up: "2026-12-05",
    desc: "Pick a find on Haul Helper, tap Buy, pay on Oopbuy, check the QC photos and ship it home: the whole order in 25 seconds." },
  ext: true,   // the browser extension has its page here (extPage below): it carries this site's name
  light: `--ground:#FFFFFF;--surface:#FFFFFF;--surface-2:#F5F5F7;--muted-bg:#F5F5F7;--ink:#111113;--ink-2:#2C2C31;--muted:#6B6B70;--faint:#6B6B70;
--line:#E8E8ED;--line-2:#D7D7DC;--input:#D7D7DC;--ring:#8E8E93;--input-line:#8E8E93;
--fill:#0071E3;--fill-ink:#FFFFFF;--fill-hover:#0077ED;--accent:#0071E3;--brand-red:#0071E3;--brand-red-hover:#0077ED;
--well:#F5F5F7;--tile-bg:#F5F5F7;--studio-a:#F5F5F7;--studio-b:#F5F5F7;
--hdr:rgba(255,255,255,.8);--hdr-solid:#FFFFFF;--glass:rgba(255,255,255,.8);--glass-fill:rgba(255,255,255,.92);--glass-solid:#FFFFFF;--pill-line:rgba(17,17,19,.1);--pill-bg:rgba(255,255,255,.8);
--v8-chip:#FFFFFF;--v8-ring-well:#111113;--v8-ring-gap:#FFFFFF;--photo-edge:rgba(17,17,19,.06);
--bg:#FFFFFF;--hover:#F5F5F7;--header:rgba(255,255,255,.8);--header-solid:#FFFFFF;--pill-out:rgba(17,17,19,.1);--pill-out-fill:rgba(255,255,255,.8);--card:#FFFFFF;--text:#111113;--bg2:#FFFFFF;
--om-gold:#6B6B70;--om-err:#C2362B;color-scheme:light`,
  dark: `--ground:#0B0B0C;--surface:#161618;--surface-2:#1E1E21;--muted-bg:#1E1E21;--ink:#F5F5F7;--ink-2:#DCDCE1;--muted:#A1A1A6;--faint:#A1A1A6;
--line:rgba(245,245,247,.1);--line-2:rgba(245,245,247,.16);--input:rgba(245,245,247,.16);--ring:#8E8E93;--input-line:rgba(245,245,247,.42);
--fill:#0071E3;--fill-ink:#FFFFFF;--fill-hover:#1A7FE8;--accent:#4DA3FF;--brand-red:#0071E3;--brand-red-hover:#1A7FE8;
--well:#F0F0F2;--tile-bg:#F0F0F2;--studio-a:#F0F0F2;--studio-b:#F0F0F2;
--hdr:rgba(11,11,12,.8);--hdr-solid:#0B0B0C;--glass:rgba(11,11,12,.8);--glass-fill:rgba(22,22,24,.92);--glass-solid:#161618;--pill-line:rgba(245,245,247,.16);--pill-bg:rgba(22,22,24,.8);
--v8-chip:#161618;--v8-ring-well:#0B0B0C;--v8-ring-gap:#F5F5F7;--photo-edge:rgba(245,245,247,.1);
--bg:#0B0B0C;--hover:#1E1E21;--header:rgba(11,11,12,.8);--header-solid:#0B0B0C;--pill-out:rgba(245,245,247,.16);--pill-out-fill:rgba(22,22,24,.8);--card:#161618;--text:#F5F5F7;--bg2:#161618;
--om-gold:#A1A1A6;--om-err:#F19A8C;color-scheme:dark`,
  cut: "#27272A",
}].map(s => ({ ...NICHE_HOSTS.find(h => h.key === s.key), ...s }));
// Bob Grisch (owner, 3 Dec 2026: oldmoneysheet.com becomes the site of one TikTok creator, @bobgrisch, with "only his
// products"; "Rename it for him", name "Bob Grisch", "Litbuy only, his code BOB"). His finds are his own sheet's
// (scripts/site_sheet.py, data/sites/bob.json) and live only in his own build of the engine (site_build.js), so `all`:
// every find of that build is his. `own`: its pages are its own in Google's eyes (no canonical to Puro Classico: the main
// site has none of these finds). `agent`: one agent, every Buy opens it (the build sets the app's LOCK_AGENT and his
// code). The general site's look in white and ink, without its mark and blue. No `acct`: no sign-in, stars or tour.
{ const rep = SITES.find(s => s.key === "repsheet"), BOB = 'data-niche="bob"';
  SITES.push({ ...rep, ...NICHE_HOSTS.find(h => h.key === "bob"), key: "bob", name: "Bob Grisch", own: true, agent: "litbuy", ext: false, video: null, patches: () => BOB_PATCHES,
    // his sign-up card (the offer as his link in bio names it, read 3 Dec 2026) and his own list
    acct: { ...rep.acct, gate_h: "Get 40% off shipping", gate_sub: "Sign up free. We email you Bob's Litbuy code for 40% off shipping and new-user coupons, and his best new finds every week." },
    joined: "You're in. Your Litbuy code is on its way to your inbox.",
    nudge: "Saved on this device. Sign up free to keep your saves everywhere and get 40% off shipping on Litbuy.",
    sheet: "Finds spreadsheet",
    // his code and his public profiles (the publisher in the home page's structured data; 5 Dec 2026, SEO pass), the offer
    // on /how-to-order as his link in bio and the card name it, and /spreadsheet's own title and description
    code: "BOB", sameAs: ["https://www.tiktok.com/@bobgrisch", "https://beacons.ai/chinasideoffical"],
    offer: ["40% off shipping", "plus new-user coupons when you join with Bob's link."],
    sheetTitle: c => `Finds Spreadsheet: Search ${c.plus} Finds | Bob Grisch`,
    sheetDesc: c => `Search and filter all ${c.plus} finds from Bob Grisch's sheet in one place. Every find opens on Litbuy with code BOB.`,
    title: c => `Bob Grisch: ${c.plus} Finds on Litbuy With Code BOB`,
    desc: c => `Every find from Bob Grisch's sheet in one place: ${c.plus} items with photos and prices. Each one opens on Litbuy with code BOB.`,
    h1: "Bob's finds, all in one place",
    sub: c => `${c.plus} finds from Bob's sheet. Tap one to open it on Litbuy with code BOB.`,
    line: "Bob Grisch's finds in one simple sheet. Buy links open on Litbuy with code BOB.",
    about: c => `<h2>Every find from Bob's sheet</h2>` +
      `<p class="seo-p1">This is the home of <strong>Bob Grisch's finds</strong>: ${c.plus} sneakers, hoodies, jackets, pants, football shirts and accessories from his own sheet, easy to search and filter. ` +
      `Every find opens on <strong>Litbuy</strong> in one tap, with Bob's code BOB already in the link.</p>`,
    faq: [
      ["What is this site?", "Every find from Bob Grisch's sheet in one place that you can search and filter. Each find has a photo, a price and a link that opens the exact listing on Litbuy."],
      ["How do I order a find?", "Open a find and tap Buy. It opens on Litbuy with the item ready. Litbuy buys it from the seller, photographs it at its warehouse and ships it to you."],
      ["What do I get with code BOB?", "New Litbuy accounts made with code BOB get Litbuy's new-user offer: money off shipping and a pack of coupons. Litbuy's sign-up page shows the offer of the day."],
      ["Is this site free?", "Yes. You pay Litbuy for the item and shipping only. The links carry Bob's Litbuy code, so he may earn a commission if you order, at no extra cost to you."],
    ],
    hint: "Try Stussy or Jordan 4",
    words: { v9_all_p: "Every find from Bob's sheet." },
    icons: { fav: "/img/niche/bob-favicon.png", apple: "/img/niche/bob-180.png", i192: "/img/niche/bob-192.png", i512: "/img/niche/bob-512.png", og: "/img/niche/bob-og.png" },
    skin: () => REP_SKIN.replace(REP_CATS, WORD_CATS).split('data-niche="repsheet"').join(BOB) +
      `\nhtml[${BOB}] a.brand::before,html[${BOB}] header.h .w>a:first-child::before,html[${BOB}] body #gate .gate-card .gate-logo-img::before{content:none!important;display:none!important}\n` +
      /* one agent: the Buy button has no menu of other agents */
      `html[${BOB}] body :is(.buy-split .buy-more,.buy-split .bs-more,.buy-dd .buy-dd-btn,.bb-more){display:none!important}\n`,
    light: rep.light.replace("--fill:#0071E3;--fill-ink:#FFFFFF;--fill-hover:#0077ED;--accent:#0071E3;--brand-red:#0071E3;--brand-red-hover:#0077ED", "--fill:#111113;--fill-ink:#FFFFFF;--fill-hover:#2C2C31;--accent:#111113;--brand-red:#111113;--brand-red-hover:#2C2C31"),
    dark: rep.dark.replace("--fill:#0071E3;--fill-ink:#FFFFFF;--fill-hover:#1A7FE8;--accent:#4DA3FF;--brand-red:#0071E3;--brand-red-hover:#1A7FE8", "--fill:#F5F5F7;--fill-ink:#0B0B0C;--fill-hover:#E2E2E7;--accent:#F5F5F7;--brand-red:#F5F5F7;--brand-red-hover:#E2E2E7"),
  }); }
// On a site's own build (site_build.js) every host is that site.
export const nicheOf = url => SITE_BUILD ? SITES.find(s => s.key === SITE_BUILD) || null : SITES.find(s => s.host.test(url.hostname)) || null;
export const nicheBare = url => SITES.find(s => s.bare === url.hostname) || null;   // example.com -> www.example.com
// The catalogue's own rows (index.html) carry brand spellings the server merges (BRAND_ALIAS): tested under the merged name.
export const nicheRows = (site, rows) => rows.filter(p => { const nb = p && BRAND_ALIAS[p.brand]; return site.keep(nb ? { ...p, brand: nb } : p); });
export const nicheList = (site, list) => list.filter(site.keep);

// A hub's words on a niche host: its count of finds is the site's own ("880 finds", not Puro Classico's "4,323").
export function nicheSpec(site, spec, list) {
  const a = list.length, b = nicheList(site, list).length, out = { ...spec };
  // A site with its own build (Bob Grisch): the weekly link check is Puro Classico's (his finds are not in it), so the
  // subtitle says nothing about it, and "from Weidian, Taobao and 1688" names the one marketplace his finds are on. The
  // subtitle is also the app's (window.PC_PAGE.sub), so it is changed here, not in the page's HTML.
  if (site.own && site.agent) {
    out.linkCheck = false;
    const plat = site.all ? onePlat() : "";
    const A = (AGENTS[site.agent] || {}).name;
    if (typeof out.sub === "string") {
      if (plat) out.sub = out.sub.replace(/\bWeidian, Taobao and 1688\b/g, plat);
      if (A) out.sub = out.sub.replace(/a one-tap buy link for your shopping agent/g, `a one-tap ${A} buy link`);
      // the offer his code gets, as his link in bio names it ("40% in coupons" was the main site's reading of Litbuy's page)
      if (site.offer && site.code) out.sub = out.sub.replace(/ New users get [^.]* in coupons with code \w+\./, ` New users get ${site.offer[0]} with code ${site.code}.`);
    }
  }
  if (a !== b) {
    const nf = n => n.toLocaleString("en-US"), re = new RegExp(`(?<![\\d,.])${nf(a)}(?![\\d,])`, "g");
    for (const k of ["title", "desc", "sub", "h"]) if (typeof out[k] === "string") out[k] = out[k].replace(re, nf(b));
  }
  // The plain name as the page's one serif line: "Tops", "Sweatshirts", "Ralph Lauren" (the main site's search titles,
  // "Rep Tops: Hoodies, T-Shirts, Sweaters & Knitwear", stay there: these pages point at it with their canonical).
  if (typeof out.h === "string") {
    out.h = hubName(out.h);
    if (typeof out.title === "string") {   // the title keeps the count it already names ("881 Finds", "2,400+ Finds")
      const n = (out.title.match(/(\d[\d,]*\+?)\s+(?:Rep\s+)?Finds\b/i) || [])[1];
      out.title = `${out.h}${n ? `: ${n} finds` : ""} | ${site.name}`;
    }
  }
  // The About columns: nothing picked or counted from the whole catalogue. An agent page's "best finds by category" is
  // made again from this site's finds; "New finds this week" goes (the site has no /new page and the list is every
  // site's); "... on the spreadsheet, in numbers" goes where the numbers are the main site's (a brand's own stay).
  if (Array.isArray(out.about)) {
    const agent = spec.preset && spec.preset.agent, brand = spec.preset && spec.preset.brand, mine = mineOf(site);
    out.about = out.about.map(([t, h]) => agent && t === agentBestTitle(agent) ? [t, agentBestHtml(agent, mine)] : [t, h])
      .filter(([t, h]) => h && !/^New .*finds this week$/.test(t) && (brand || !/ on the spreadsheet, in numbers$/.test(t)));
  }
  return out;
}
// Is this find one of the site's own? (as nicheRows: tested under the brand's merged name)
export const mineOf = site => p => { const nb = p && BRAND_ALIAS[p.brand]; return !!p && !!site.keep(nb ? { ...p, brand: nb } : p); };
export const hubName = h => String(h).replace(/^Rep\s+/, "").replace(/:.*$/, "").replace(/\s+Reps$/, "").trim() || String(h);
const plus = n => n < 100 ? String(n) : (Math.floor(n / 100) * 100).toLocaleString("en-US") + "+";
const _cnt = new Map();
export function nicheCounts(site) {
  const c = _cnt.get(site.key);
  if (c && Date.now() - c.at < 600000 && c.v === hiddenVer()) return c;
  const l = P.filter(p => site.keep(p) && shown(p));   // the finds a visitor sees
  const n = { n: l.length, plus: plus(l.length), qc: plus(l.filter(p => p.qc >= 1).length), at: Date.now(), v: hiddenVer() };
  _cnt.set(site.key, n);
  return n;
}
// The site's brands that have a page of their own, most finds first: [name, slug, finds].
function nicheBrands(site) {
  const { byBrand, brandSlug } = idx();
  return [...byBrand].filter(([b]) => site.brandOk(b) && brandSlug.has(b)).map(([b, l]) => [b, brandSlug.get(b), l.length]).sort((a, z) => z[2] - a[2]);
}

// ---------------------------------------------------------------- accounts (1 Dec 2026)
// Owner: "we need a custom signup process, custom mail system"; its own member list and sender, like Wishifinds. The app's
// account parts (the sign-up card, the tour, the account menu, the stars, saved finds) on the site's own tables
// (scripts/<key>_accounts.sql: <key>_members, <key>_saves) with sign-in by a 6-digit code from the site's own domain
// (functions/api/niche-auth.js). They switch themselves on when the site's Plunk key (<KEY>_PLUNK_API_KEY in Cloudflare
// Pages) and its tables are there. Until then the site has no sign-in at all, so nobody joins Puro Classico's list from
// it; on a preview or local host, or with ?acct=1, the account parts show so they can be looked at (sending a code then
// answers "not set up yet").
const SUPA = "https://uptpghuduqjqmrxwatbm.supabase.co";
const _tab = new Map();
async function tablesReady(env, site) {
  if (!env || !env.SUPABASE_SERVICE_KEY) return false;
  const t = _tab.get(site.key);
  if (t && Date.now() - t.at < (t.ok ? 3600e3 : 300e3)) return t.ok;
  let ok = false;
  try { ok = (await fetch(`${SUPA}/rest/v1/${site.key}_members?select=id&limit=1`, { headers: { apikey: env.SUPABASE_SERVICE_KEY, Authorization: "Bearer " + env.SUPABASE_SERVICE_KEY } })).ok; } catch (e) {}
  _tab.set(site.key, { ok, at: Date.now() });
  return ok;
}
export async function nicheAccounts(env, url, site, fwd) {
  if (!site.acct) return { on: false, live: false };   // a site without a card and a list of its own has no account parts at all
  // (a site's own build has no keys: main says whether the list is on, with the page request it hands over)
  const live = SITE_BUILD ? !!fwd : !!(env && nicheVar(env, site, "PLUNK_API_KEY") && env.SUPABASE_SERVICE_KEY) && await tablesReady(env, site);
  const q = url.searchParams.get("acct");   // ?acct=1 shows the account parts anywhere, ?acct=0 the state without them
  const look = q !== "0" && (/\.pages\.dev$|\.localhost$/i.test(url.hostname) || q === "1");
  return { on: q !== "0" && (live || look), live };
}
// The app's script with accounts on (/app.js?...&a=1): Wishifinds' patches (the member and saves tables, the code
// sign-in in place of Supabase's Puro Classico email, no Google redirect) on this site's tables.
const TOUR_VIDEO = '<div class="tw-vwrap"><button type="button" class="tw-vcard" data-act="video" aria-label="Play the video, 0:56"><img src="${vid.poster}" alt="" loading="lazy" decoding="async"><span class="tw-play" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M7 4.5v15l12.5-7.5z" fill="currentColor"/></svg></span><span class="tw-vmeta" aria-hidden="true"><span>Watch how it works</span><span class="tw-vdur">0:56</span></span></button></div>';
// A site with its own `video` gets it back in the tour's first step, as a phone shaped card (tw-vport), and the app's
// player plays it (VID_LINE: the app picks Puro Classico's portrait or landscape file).
export const VID_LINE = 'const vid=phone?{src:"/media/tutorial-portrait.mp4",poster:"/media/tutorial-poster-portrait.jpg"}:{src:"/media/tutorial-landscape.mp4?v=2",poster:"/media/tutorial-poster.jpg?v=2"};';
const mmss = n => Math.floor(n / 60) + ":" + String(n % 60).padStart(2, "0");
const tourVideo = v => TOUR_VIDEO.split("0:56").join(mmss(v.secs)).replace('class="tw-vwrap"', 'class="tw-vwrap tw-vport"');
function appAcct(body, site) {
  return appAccounts(body, false).split("archive_saves").join(site.key + "_saves").split("archive_members").join(site.key + "_members");
}
// Before the first paint. Accounts off: the sign-up card and the tour never open (their marks are set). On: a browser
// that was here while they were off gets them once.
const acctHead = on => `<script>try{var l=localStorage;l.setItem("pc.wbpop.seen","1");l.setItem("pc.welcome","3");` +
  (on ? `if(l.getItem("nx.off")==="1"){l.removeItem("pc.gate");l.removeItem("pc.tut.seen");l.removeItem("nx.off")}`
      : `l.setItem("pc.gate","1");l.setItem("pc.tut.seen","1");l.setItem("nx.off","1")`) + `}catch(e){}</script>`;
const ACCT_OFF_CSS = `<style id="niche-acct-off">#auth-btn,.hauth,#acct-menu,#gate,button.fav,[data-fav],.d-fav,#saved-chip,#pp-saved,.pp-fav,.pcrec-ask,.fs-row[data-r="saved"]{display:none!important}` +
  // the phone header without "Sign in": Menu sits next to the globe
  `@media (max-width:560px){html[data-niche][data-pg] body :is(.v9-nav,header.h nav){margin-right:0!important}}</style>`;
const acctCss = site => `<style id="niche-acct-css">
/* the sign-up card and the sign-in sheet: paper, a hairline, square corners, one ink button */
${N} :is(#gate .gate-card,#auth-modal .sheet){border-radius:4px!important;background:var(--ground)!important;border:1px solid var(--line-2)!important;box-shadow:0 40px 90px -40px rgba(10,16,30,.45)!important}
${N} #gate .gate-card{padding:44px 40px 30px!important;max-width:440px!important}
${N} #gate .gate-logo{margin:0 0 22px!important}
${N} #gate .gate-logo-img{display:block!important;width:auto!important;height:auto!important;background:none!important;-webkit-mask:none!important;mask:none!important}
${N} #gate .gate-logo-img::after{content:"${site.name}";font:400 22px/1 ${SERIF};color:var(--ink);letter-spacing:-.005em}
${N} #gate h2{font-size:34px!important;line-height:1.06!important;margin:0 0 12px!important}
${N} #gate .gate-card>p[data-i18n="gate_sub"]{margin:0 0 26px!important;font-size:15px!important;line-height:1.55!important;color:var(--muted)!important}
${N} :is(#gate-google,#gate-discord,#auth-google,#auth-discord,.gis-slot,#gate .ordiv,#auth-modal .ordiv,#m-ref){display:none!important}
${N} #gate .gate-email{display:grid!important;grid-template-columns:1fr;gap:14px!important}
${N} :is(#gate-email-input,#auth-email){width:100%!important;height:48px!important;padding:0 2px!important;border:0!important;border-bottom:1px solid var(--ink)!important;border-radius:0!important;background:none!important;box-shadow:none!important;font-size:16px!important;color:var(--ink)!important;outline:0!important}
${N} :is(#gate-email-send,#auth-send,#afx-code-go){width:100%;height:50px!important;border-radius:2px!important;background:var(--fill)!important;color:var(--fill-ink)!important;border:1px solid var(--fill)!important;box-shadow:none!important;font:500 15px/1 Inter,system-ui,sans-serif!important;letter-spacing:.01em!important}
${N} #gate .gate-optin{margin-top:16px!important;font-size:13px!important;color:var(--muted)!important;opacity:1!important;justify-content:center;align-items:center;gap:8px}
/* the card's small words at full strength: with the app's fading they were 2.8 to 3.9 to 1 on the paper, under the 4.5 small text needs */
${N} #gate .gate-optin :is(span,a,label){color:var(--muted)!important;opacity:1!important}
${N} #gate .gate-optin input{width:15px!important;height:15px!important;margin:0!important;accent-color:var(--fill)}
${N} #gate .gate-guest{margin-top:10px!important;font-size:13.5px!important;color:var(--muted)!important;opacity:1!important;background:none!important;border:0!important;text-decoration:underline;text-underline-offset:4px}
${N} :is(#gate-email-status,#auth-status){font-size:13.5px!important;color:var(--muted)!important}
${N} :is(#gate-email-status,#auth-status).err{color:var(--om-err,#A33A2B)!important}   /* a red that reads on the paper and, lighter, on the navy (the one red was 2.7 to 1 in dark mode) */
.afx-code-l{margin:2px 0 12px;font:400 14.5px/1.5 Inter,system-ui,sans-serif;color:var(--muted);text-align:center}
.afx-code-l b{color:var(--ink);font-weight:600}
${N} #afx-code{box-sizing:border-box!important;width:100%!important;height:60px!important;text-align:center!important;font:400 34px/1 ${SERIF}!important;font-variant-numeric:tabular-nums lining-nums;letter-spacing:.3em!important;color:var(--ink)!important;background:none!important;border:0!important;border-bottom:1px solid var(--ink)!important;border-radius:0!important;padding:0 0 0 .3em!important;outline:0!important;box-shadow:none!important}
${N} #afx-code::placeholder{color:var(--line-2)!important;opacity:1}
#afx-code-go{margin-top:14px;cursor:pointer}
.afx-code-more{display:flex;justify-content:center;gap:20px;margin-top:14px}
.afx-code-more button{background:none;border:0;padding:6px 2px;font:450 13px/1.2 Inter,system-ui,sans-serif;color:var(--muted);text-decoration:underline;text-underline-offset:4px;cursor:pointer}
.afx-toast{position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:2147483000;width:min(460px,calc(100vw - 32px));box-sizing:border-box;padding:14px 12px 14px 18px;background:var(--fill);color:var(--fill-ink);border-radius:2px;box-shadow:0 20px 50px -20px rgba(10,16,30,.5);font:450 14.5px/1.45 Inter,system-ui,sans-serif;display:flex;gap:12px;align-items:center}
.afx-toast>span{flex:1;min-width:0}.afx-toast button{flex:none;background:var(--fill-ink);color:var(--fill);border:0;border-radius:2px;padding:9px 14px;font:500 13px/1 Inter,system-ui,sans-serif;cursor:pointer}
.afx-toast .afx-x{background:transparent;color:var(--fill-ink);padding:6px;font-size:18px;line-height:1}
</style>`;

// ---------------------------------------------------------------- pages this site does not have
// A path's new address on a niche host, or null to serve it. Lists of every find (pages 2 and up of a hub, /new, /best)
// are Puro Classico's: here the first page is the app, which holds only the site's finds.
export function nicheRedirect(site, path) {
  let m;
  // the extension's page and its zip are this site's own on a site with `ext`; its privacy policy stays one page, on the
  // main site (it names the address the extension really asks, which the name swap would change)
  if (site.ext && /^\/extension(\.html|\/haul-helper-v[\d.]+\.zip)?\/?$/.test(path)) return null;
  if (site.ext && /^\/extension\/privacy(\.html)?\/?$/.test(path)) return MAIN + "/extension/privacy";
  if (/^\/(partner|admin|stats|reddit|links|extension|archive-stats|lab|feed)(\/|\.html|$)/.test(path)) return "/";
  if (/^\/about\/?$/.test(path)) return MAIN + "/about";   // who runs the sites: one page, on the main site
  // a site with one agent (`agent`): the other agents' spreadsheets are not its pages
  if (site.agent && (m = path.match(/^\/([a-z0-9]+)-spreadsheet(\/.*)?$/)) && !/^(weidian|taobao|1688|grisch|stockholm)$/.test(m[1]) && m[1] !== site.agent) return "/" + site.agent + "-spreadsheet";
  // ... nor the guides and tools, which compare every agent and carry Puro Classico's codes (its own /how-to-order stays)
  if (site.agent && /^\/(guides|tools|models|old-money|(grisch|stockholm|taobao|1688)-spreadsheet)(\/|$)/.test(path)) return "/";
  if ((m = path.match(/^\/(old-money|grisch-spreadsheet|stockholm-spreadsheet)(\/\d+)?\/?$/))) return site.all ? (m[2] ? "/" + m[1] : null) : "/";   // the whole site is that list (a site with every find keeps the style pages, without pages 2 and up)
  if (/^\/(best|new|qc-spreadsheet|cnfans-spreadsheet)(\/|$)/.test(path)) return "/spreadsheet";
  if ((m = path.match(/^\/brand\/([a-z0-9-]+)(\/\d+)?\/?$/))) {
    const b = idx().slugBrand.get(m[1]);
    if (!b || !site.brandOk(b)) return "/spreadsheet";
    return m[2] ? "/brand/" + m[1] : null;
  }
  if ((m = path.match(/^\/(category\/[a-z0-9-]+(?:\/[a-z0-9-]+)?)\/\d+\/?$/))) return "/" + m[1];
  if ((m = path.match(/^\/((?:weidian|taobao|1688)-spreadsheet)\/\d+\/?$/))) return "/" + m[1];
  if ((m = path.match(/^\/([a-z0-9]+-spreadsheet)\/([a-z0-9-]+)(?:\/\d+)?\/?$/)) && !/^\d+$/.test(m[2])) {   // agent x brand, agent x style
    const b = idx().slugBrand.get(m[2]);
    return b && site.brandOk(b) ? null : "/" + m[1];
  }
  // a category or a type with almost none of this site's finds (toys: 0, jerseys: 2 of 674) is not a page of this site
  if ((m = path.match(/^\/category\/([a-z0-9-]+)(?:\/([a-z0-9-]+))?\/?$/))) {
    const n = ownCount(site, path.replace(/\/$/, ""));
    if (n >= 0 && n < MIN_HUB) return m[2] ? "/category/" + m[1] : "/spreadsheet";
  }
  return null;
}
const MIN_HUB = 4, _own = new Map(); let _ownIdx = null;
function ownCount(site, path) {   // this site's finds in a hub, counted once per catalogue; -1: no such hub
  if (_ownIdx !== idx()) { _own.clear(); _ownIdx = idx(); }
  const k = site.key + path; if (_own.has(k)) return _own.get(k);
  let n = -1; try { const spec = hubSpec(path); if (spec) n = hubList(spec).list.filter(mineOf(site)).length; } catch (e) {}
  _own.set(k, n); return n;
}

// ---------------------------------------------------------------- the look
// Owner, 1 Dec 2026, on the first version ("this website looks way to much like our current switch it up alot") and on
// three busier concepts ("wayyy to much is happening eveything is competing for attention. make it extremly clean and
// simple"): a quiet page. The name in the middle of a row of plain words, one serif line, one search line, the categories
// as a row of words, then only photos: soft tiles without frames, the name in serif, the price, a small Buy. No pills,
// badges, rows of cards, logos or buttons on the way. Two colours (paper and ink), light and dark.
const N = "html[data-niche] body";
const G = ":is(#grid,#pp-grid)";   // the sheet's tiles, and the same sheet under an open find
// The welcome tour in the site's look (owner, 1 Dec 2026: "All steps like Puro", in the old money look): paper, hairlines,
// square corners, words in place of pills, no agent logos, one ink button a step.
const TW = `${N} #tut-pop`;
const tourCss = `
/* the welcome tour */
${TW} .tw-card{border-radius:4px!important;background:var(--ground)!important;border:1px solid var(--line-2)!important;box-shadow:0 40px 90px -40px rgba(10,16,30,.45)!important}
@media (max-width:640px){${TW} .tw-card{border-radius:4px 4px 0 0!important;border-bottom:0!important}}
${TW} .tw-prog{height:2px!important;background:var(--line)!important}
${TW} .tw-prog i{background:var(--ink)!important;border-radius:0!important}
${TW} .tw-x{border-radius:2px!important}
${TW} .tw-confetti{display:none!important}
${TW} .tw-step h2{font-size:34px!important;line-height:1.06!important;margin:0 40px 12px 0!important}
${TW} .tw-lead{margin:0 0 26px!important;font-size:15px!important;line-height:1.55!important;color:var(--muted)!important}
${TW} .tw-lab{margin:0 0 12px!important;font:500 10.5px/1 Inter,system-ui,sans-serif!important;letter-spacing:.16em!important;text-transform:uppercase;color:var(--muted)!important}
${TW} .tw-lab small{font:inherit!important;letter-spacing:.06em!important;text-transform:none}
${TW} .tw-note{color:var(--muted)!important}
${TW} .tw-btn{min-height:50px!important;min-width:132px;padding:0 26px!important;border-radius:2px!important;background:var(--fill)!important;color:var(--fill-ink)!important;border:1px solid var(--fill)!important;box-shadow:none!important;font:500 15px/1 Inter,system-ui,sans-serif!important;letter-spacing:.01em!important}
${TW} :is(.tw-btn.tw-ghost,.tw-text,.tw-unit,.tw-chg,.tw-toggle){min-width:0!important;padding-inline:4px!important;border:0!important;border-radius:0!important;background:none!important;box-shadow:none!important;color:var(--muted)!important;font-weight:450!important;text-decoration:underline;text-underline-offset:4px}
${TW} :is(.tw-btn.tw-ghost,.tw-text,.tw-unit,.tw-chg,.tw-toggle):hover{color:var(--ink)!important}
${TW} .tw-foot .tw-text:first-child{margin-left:-4px!important}
${TW} .tw-foot.end [data-act="next"]{min-height:54px!important}
/* how ordering works: four numbered lines */
${TW} .tw-how{display:block!important;margin:0!important;border-top:1px solid var(--line)}
${TW} .tw-how li{display:grid!important;grid-template-columns:40px minmax(0,1fr);align-items:baseline;gap:0!important;padding:15px 0!important;border-bottom:1px solid var(--line);text-align:left!important;font:500 15.5px/1.3 Inter,system-ui,sans-serif!important;color:var(--ink)!important}
${TW} .tw-how .ic-t{display:contents!important}
${TW} .tw-how :is(.ic-t svg,.tw-arr){display:none!important}
${TW} .tw-how .tw-num{position:static!important;grid-row:1/span 2;min-width:0!important;height:auto!important;padding:0!important;border-radius:0!important;background:none!important;box-shadow:none!important;color:var(--muted)!important;font:400 24px/1 ${SERIF}!important;text-align:left!important}
${TW} .tw-how li small{grid-column:2;display:block;margin-top:5px;font:400 14px/1.45 Inter,system-ui,sans-serif;color:var(--muted)}
/* your size */
${TW} .tw-hw{gap:28px!important}
${TW} .tw-fld{gap:0!important;font:500 10.5px/1 Inter,system-ui,sans-serif!important;letter-spacing:.16em!important;text-transform:uppercase;color:var(--muted)!important}
${TW} .tw-inb{height:46px!important;padding:0!important;border:0!important;border-bottom:1px solid var(--line-2)!important;border-radius:0!important;background:none!important}
${TW} .tw-inb:focus-within{border-bottom-color:var(--ink)!important}
${TW} .tw-inb input{font-weight:400!important;font-size:17px!important}
${TW} .tw-inb i{font-size:13px;letter-spacing:0;text-transform:none}
${TW} .tw-opts{margin-top:14px!important}
${TW} .tw-seg{gap:22px!important;padding:0!important;border-radius:0!important;background:none!important}
${TW} .tw-seg button{min-height:40px!important;padding:0!important;border-radius:0!important;background:none!important;color:var(--muted)!important;font-weight:450!important}
${TW} .tw-seg button[aria-pressed="true"]{color:var(--ink)!important;font-weight:500!important;text-decoration:underline;text-underline-offset:6px}
${TW} .tw-res{margin:14px 0 26px!important;padding:12px 0!important;border-radius:0!important;background:none!important;border-top:1px solid var(--line);border-bottom:1px solid var(--line)}
${TW} .tw-res .sz{border-radius:2px!important;font:400 22px/1 ${SERIF}!important}
${TW} .tw-res.empty .sz{border:1px dashed var(--line-2)!important}
${TW} .tw-ch{border-radius:2px!important;background:none!important;border:1px solid var(--line-2)!important;box-shadow:none!important;font-weight:500!important}
@media (hover:hover){${TW} .tw-ch:hover{border-color:var(--ink)!important}}
${TW} .tw-ch[aria-pressed="true"]{background:var(--fill)!important;border-color:var(--fill)!important;color:var(--fill-ink)!important}
/* agent and currency: names in hairline boxes, the chosen one in an ink frame */
${TW} .tw-grid{gap:8px!important}
${TW} .tw-t{min-height:54px!important;padding:8px 10px!important;gap:6px!important;border-radius:2px!important;border:1px solid var(--line-2)!important;background:none!important;box-shadow:none!important;font:500 14.5px/1.2 Inter,system-ui,sans-serif!important;color:var(--ink)!important}
${TW} .tw-t:hover{background:none!important}
@media (hover:hover){${TW} .tw-t:hover{border-color:var(--ink)!important}}
${TW} .tw-t.on{border-color:var(--ink)!important;box-shadow:inset 0 0 0 1px var(--ink)!important}
${TW} .tw-t.on::before,${TW} .tw-t.on::after{display:none!important}
${TW} #tw-ag img{display:none!important}
${TW} #tw-ag .tw-t.tw-feat{min-height:0!important;margin-top:8px;padding:24px 56px 22px 20px!important;justify-content:flex-start!important;text-align:left!important}
${TW} #tw-ag .tw-t.tw-feat .tw-ft{gap:7px!important}
${TW} #tw-ag .tw-t.tw-feat .tw-ft b{font:400 28px/1 ${SERIF}!important;letter-spacing:-.005em!important}
${TW} #tw-ag .tw-t.tw-feat .tw-ft small{font:400 14px/1.4 Inter,system-ui,sans-serif!important;color:var(--muted)!important}
${TW} #tw-ag .tw-t.tw-feat .tw-badge{top:-8px!important;left:14px!important;padding:0 8px!important;border-radius:0!important;background:var(--ground)!important;color:var(--ink)!important;font:500 10.5px/16px Inter,system-ui,sans-serif!important;letter-spacing:.16em!important;text-transform:uppercase}
${TW} #tw-ag .tw-t.tw-feat.on::before{display:block!important;top:50%!important;right:20px!important;width:18px!important;height:18px!important;margin-top:-9px!important;background:var(--ink)!important;-webkit-mask-size:18px 18px!important;mask-size:18px 18px!important}
${TW} .tw-cur .tw-t{min-height:66px!important}
${TW} .tw-cur .tw-t b{font:400 21px/1 ${SERIF}!important}
${TW} .tw-cur .tw-t span{font:500 10.5px/1 Inter,system-ui,sans-serif!important;letter-spacing:.14em;color:var(--muted)}
/* the agent account: the offer as a card of paper, not a coloured ticket */
${TW} .tw-tix{margin:0 0 16px!important;padding:22px 22px 18px!important;border-radius:2px!important;background:none!important;border:1px solid var(--ink);color:var(--ink)!important;box-shadow:none!important;--fg:var(--ink)!important;--cut:var(--line-2)!important}
${TW} .tw-tix::after,${TW} .tw-tix-logo,${TW} .tw-tix-cut::before,${TW} .tw-tix-cut::after{display:none!important}
${TW} .tw-tix-name{font:400 21px/1 ${SERIF}!important;letter-spacing:0!important}
${TW} .tw-tix-tag{padding:0!important;border-radius:0!important;background:none!important;color:var(--muted)!important;font:500 10.5px/1 Inter,system-ui,sans-serif!important;letter-spacing:.16em!important}
${TW} .tw-tix-amt{margin:16px 0 0!important;font:400 62px/1 ${SERIF}!important;letter-spacing:-.02em!important}
${TW} .tw-tix-amt small{font:400 15px/1 Inter,system-ui,sans-serif!important;letter-spacing:0!important;color:var(--muted)}
${TW} .tw-tix-sub{margin:8px 0 0!important;font:400 14.5px/1.45 Inter,system-ui,sans-serif!important}
${TW} .tw-tix-sub span{color:var(--muted)}
${TW} .tw-tix-cut{height:1px!important;margin:18px 0 14px!important;background:repeating-linear-gradient(90deg,var(--line-2) 0 6px,transparent 6px 11px)!important}
${TW} .tw-tix-code small{font:500 10.5px/1 Inter,system-ui,sans-serif!important;letter-spacing:.16em!important;color:var(--muted)}
${TW} .tw-tix-code b{font:600 18px/1 Inter,system-ui,sans-serif!important;letter-spacing:.12em!important;font-feature-settings:"zero" 1,"tnum" 1!important}
${TW} .tw-tix-copy{min-height:38px!important;border-radius:2px!important;background:none!important;color:var(--ink)!important;border:1px solid var(--ink)!important;font-weight:500!important}
${TW} .tw-su-go{min-height:52px!important;margin:0 0 16px!important}
${TW} .tw-su-steps{gap:9px!important}
${TW} .tw-su-steps li{color:var(--muted)!important}
${TW} .tw-su-steps li::before{width:18px!important;height:auto!important;border-radius:0!important;background:none!important;color:var(--ink)!important;font:400 17px/1 ${SERIF}!important;place-items:center start!important}
${TW} .tw-su-steps b{color:var(--ink)}
/* all set */
${TW} .tw-ok{display:none!important}
${TW} .tw-end-hd{align-items:flex-start!important;text-align:left!important;padding-top:0!important}
${TW} .tw-end-hd h2{margin:0 40px 12px 0!important}
${TW} .tw-end-hd .tw-lead{margin:0 0 20px!important}
${TW} .tw-sum{margin:0 0 22px!important;border:0!important;border-top:1px solid var(--line)!important;border-radius:0!important}
${TW} .tw-sum li{padding:6px 0!important;border-top:0!important;border-bottom:1px solid var(--line)}
${TW} .tw-sum li:has([data-go="1"]){display:none!important}
${TW} .tw-sum .k{width:92px!important;font:500 10.5px/1 Inter,system-ui,sans-serif!important;letter-spacing:.16em!important;text-transform:uppercase}
${TW} .tw-sum .v{font-weight:500!important}
${TW} .tw-sum .v>img{display:none!important}
${TW} .tw-pf img{border-radius:0!important;outline:0!important;background:var(--well)!important}
`;
// A find's page in the site's look (owner, 1 Dec 2026: "custom product pages"): the photo on a quiet tile, the name in
// the serif, facts as plain lines, one ink Buy button with square corners, and under it a sheet of labelled rows with
// hairlines between them. One look for the app's find view (#drawer) and the server's /product/ pages (data-pg).
const FD = `${N} #drawer`, FP = `html[data-niche][data-pg="product"] body`, FW = `${FP} main>.w`;
const UI = "Inter,system-ui,sans-serif";
// a rule for the light theme only (chosen, or the system's when none is chosen)
const LIGHT = (sel, css) => `html[data-niche][data-theme="light"] body ${sel}{${css}}\n@media (prefers-color-scheme:light){html[data-niche]:not([data-theme="dark"]) body ${sel}{${css}}}`;
const LABEL = `font:500 10.5px/1.4 ${UI}!important;letter-spacing:.16em!important;text-transform:uppercase!important;color:var(--muted)!important`;
const WORD = `height:auto!important;min-height:0!important;padding:6px 0!important;border:0!important;border-radius:0!important;background:none!important;box-shadow:none!important;color:var(--ink)!important;font:450 13.5px/1.2 ${UI}!important;text-decoration:underline;text-underline-offset:4px;text-decoration-color:color-mix(in srgb,var(--ink) 30%,transparent)`;
const findCss = site => `
/* a find: the app's view */
${site.photoNav ? "" : `/* the app's round buttons beside the photo (4 Dec 2026) show only on a site with photoNav */
${FD} .gmain .g-nav{display:none!important}
`}${FD} .pp-bar{border:0!important;background:var(--ground)!important;box-shadow:none!important;-webkit-backdrop-filter:none!important;backdrop-filter:none!important}
${FD} .pp-bar::after{content:"${site.name}";position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);font:400 22px/1 ${SERIF};letter-spacing:-.005em;color:var(--ink);white-space:nowrap;pointer-events:none}
${FD} .pp-search{visibility:hidden!important}
${FD} .p-back{height:auto!important;min-height:40px!important;padding:0 2px!important;border:0!important;border-radius:0!important;background:none!important;box-shadow:none!important;color:var(--ink)!important;font:450 13.5px/1 ${UI}!important}
${FD} .dshare{border:0!important;background:none!important;box-shadow:none!important;color:var(--ink)!important}
${FD} .d-grid{gap:clamp(28px,5vw,76px)!important;align-items:start!important}
${FD} .gmain{border:0!important;border-radius:0!important;box-shadow:none!important}
${FD} .gallery-fav{background:none!important;border:0!important;box-shadow:none!important;color:var(--ink)!important}
${FD} .thumbs{gap:8px!important}
${FD} .qcthumb-btn{border:0!important;border-radius:0!important;outline:0!important;box-shadow:none!important;opacity:.5;transition:opacity .15s ease}
${FD} .qcthumb-btn.on{opacity:1;box-shadow:inset 0 -2px 0 var(--ink)!important}
@media (hover:hover){${FD} .qcthumb-btn:hover{opacity:1}}
${FD} .qcthumb-btn img{border-radius:0!important}
${FD} .gtabs{gap:24px!important;padding:0!important;border:0!important;border-radius:0!important;background:none!important}
${FD} .gtab{height:auto!important;min-height:38px!important;padding:0!important;border:0!important;border-radius:0!important;background:none!important;box-shadow:none!important;color:var(--muted)!important;font:450 13.5px/1 ${UI}!important}
${FD} .gtab[aria-pressed="true"]{color:var(--ink)!important;text-decoration:underline;text-underline-offset:6px}
${FD} .d-titlerow{display:flex!important;flex-direction:column!important;align-items:flex-start!important;gap:14px!important;margin:0!important}
${FD} .d-brand{order:-1!important;margin:0!important;${LABEL}}
${FD} h1.d-title{margin:0!important;font-size:clamp(32px,3vw,48px)!important;line-height:1.04!important}
${FD} .d-price{margin:20px 0 0!important;padding:0!important}
${FD} .d-price .p{font:400 34px/1 ${SERIF}!important;letter-spacing:-.01em!important;color:var(--ink)!important}
${FD} .buy-block{margin:26px 0 0!important;padding:26px 0 0!important;border-top:1px solid var(--line)!important}
${FD} .buy-block>.sec-label{display:none!important}
${FD} .buy-dd[data-ag]{min-height:56px;border-radius:2px!important;box-shadow:none!important}
${FD} .buy-dd[data-ag]::before{border-radius:2px!important;background:var(--fill)!important}
${FD} .buy-dd[data-ag] .agent.primary{min-height:56px!important;padding:0 20px!important;border-radius:2px 0 0 2px!important;gap:12px!important;color:var(--fill-ink)!important;font:500 15px/1 ${UI}!important;letter-spacing:.01em!important}
${FD} .buy-dd[data-ag] .agent.primary:only-child{border-radius:2px!important}
${FD} .buy-dd .agent-ic{display:none!important}
${FD} .buy-dd[data-ag] .agent.primary .agent-badge{padding:0!important;border:0!important;border-radius:0!important;background:none!important;color:var(--fill-ink)!important;opacity:.66;font:400 13px/1 ${UI}!important;letter-spacing:0!important}
${FD} .buy-dd[data-ag] .buy-dd-caret{flex:0 0 56px!important;align-self:stretch!important;width:56px!important;height:auto!important;margin:0!important;border:0!important;border-left:1px solid color-mix(in srgb,var(--fill-ink) 22%,transparent)!important;border-radius:0 2px 2px 0!important;background:none!important;color:var(--fill-ink)!important}
${FD} .buy-dd .buy-dd-menu{padding:0!important;border-radius:2px!important;background:var(--ground)!important;border:1px solid var(--line-2)!important;box-shadow:0 30px 60px -30px rgba(10,16,30,.35)!important}
${FD} .buy-dd-item{padding:14px 18px!important;font:450 14px/1.2 ${UI}!important}
${FD} .buy-dd-more{font:450 13.5px/1.2 ${UI}!important}
${FD} .buy-hint{padding:0!important;margin-top:12px!important;color:var(--muted)!important;font:400 13px/1.45 ${UI}!important}
${FD} .report-row{margin-top:22px!important}
${FD} .report-link{${WORD};color:var(--muted)!important;font-size:13px!important}
${FD} .report-link svg{display:none!important}
${FD} .rw-opt{border-radius:2px!important}
${FD} .similar-wrap{margin-top:56px!important;padding-top:34px!important;border-top:1px solid var(--line)!important}
${FD} :is(.sim-head .sec-label,.pp-allh){font:400 30px/1.1 ${SERIF}!important;letter-spacing:-.008em!important;color:var(--ink)!important}
${FD} .v9-arr{border:0!important;border-radius:0!important;background:none!important;box-shadow:none!important;color:var(--ink)!important}
${FD} .sim-card{padding:0!important;border:0!important;border-radius:0!important;background:none!important;box-shadow:none!important;text-align:left!important}
${FD} .sim-thumb{border:0!important;border-radius:0!important;box-shadow:none!important}
${FD} .sim-t{margin-top:12px!important;font:400 17px/1.2 ${SERIF}!important;color:var(--ink)!important}
${FD} .sim-p{font:450 13.5px/1 ${UI}!important;color:var(--ink)!important}
${FD} :is(.pp-allh .ic-tile,.pp-all-p svg){display:none!important}
${FD} #pp-browse{margin-top:56px!important;padding-top:34px!important;border-top:1px solid var(--line)!important}
${LIGHT(":is(#drawer .gmain,#drawer .qcthumb-btn,#drawer .sim-thumb,main .pd-media>.pimg,main .pd-media>.thumbs>a,main .pd-media>.thumbs>button,main .g>.c .ci,main .psim-t .ci)", "background:var(--well)!important")}
/* the facts under the name, as words (the labels the icons carry) */
${N} :is(#drawer,.pd-info) .pstats{display:block!important;margin:14px 0 0!important;padding:0!important;white-space:normal!important;overflow:visible!important}
${N} :is(#drawer,.pd-info) .pst{display:inline!important;padding:0!important;border:0!important;background:none!important;font-size:0!important;white-space:normal!important}
${N} :is(#drawer,.pd-info) .pst svg{display:none!important}
${N} :is(#drawer,.pd-info) .pst::after{content:attr(aria-label);font:400 13.5px/1.55 ${UI};color:var(--muted)}
${N} :is(#drawer,.pd-info) .pst+.pst::before{content:"\\00B7";margin:0 8px;font:400 13.5px/1.55 ${UI};color:var(--muted)}
/* the bar with the price and Buy that stays on phones */
${N} :is(.d-buybar,.buybar){border-radius:2px!important;background:var(--ground)!important;border:1px solid var(--line-2)!important;box-shadow:0 20px 50px -24px rgba(10,16,30,.4)!important;-webkit-backdrop-filter:none!important;backdrop-filter:none!important}
${N} :is(.d-buybar,.buybar) .bb-buy{border-radius:2px!important;background:var(--fill)!important;color:var(--fill-ink)!important;font:500 15px/1 ${UI}!important}
${N} :is(.d-buybar,.buybar) .bb-price{font:400 24px/1.1 ${SERIF}!important;letter-spacing:-.01em!important}
/* a find: the /product/ page */
${FP} .bc{margin:0 0 26px!important;font-size:12.5px!important}
${FP} .pd{gap:clamp(28px,5vw,76px)!important}
${FP} .pimg{border-radius:0!important}
${FP} .thumbs{gap:8px!important;margin:10px 0 0!important;padding:0!important}
${FP} .thumbs>:is(a,button){width:64px!important;height:64px!important;border-radius:0!important;outline:0!important;box-shadow:none!important;opacity:.5!important}
${FP} .thumbs>.on{opacity:1!important;outline:0!important;box-shadow:inset 0 -2px 0 var(--ink)!important}
@media (hover:hover){${FP} .thumbs>:is(a,button):hover{opacity:1!important}}
${FP} .thumbs img{border-radius:0!important}
${FP} .qc-load{margin:18px 0 0!important}
${FP} .qc-load .btn{${WORD}}
${FP} .qc-load .btn svg{display:none!important}
${FP} .qc-h{margin:26px 0 0!important;${LABEL}}
${FP} .qc-n{font:inherit!important;color:inherit!important}
${FP} .qcs a{border-radius:0!important;box-shadow:none!important}
${FP} .qcs a.on{box-shadow:inset 0 -2px 0 var(--ink)!important}
${FP} .qcs .qc-all{border-radius:0!important;background:none!important;box-shadow:inset 0 0 0 1px var(--line-2)!important;font:400 22px/1 ${SERIF}!important}
${FP} .qcs .qc-all small{font:400 11.5px/1 ${UI}!important}
${FP} :is(.qc-tool,.pd-bl,.pd-hubs,.ic-row,main .note){display:none!important}
${FP} .pd-brand{display:block!important;margin:0 0 14px!important;${LABEL}}
${FP} .pd-info h1{margin:0!important;font-size:clamp(32px,3vw,48px)!important;line-height:1.04!important}
${FP} .pd-info .price{margin:20px 0 0!important;font:400 34px/1 ${SERIF}!important;letter-spacing:-.01em!important;color:var(--ink)!important}
${FP} .pd-info .price small{margin-left:12px!important;font:400 13px/1 ${UI}!important;letter-spacing:0!important;color:var(--muted)!important}
${FP} .pcrec-w{margin:18px 0 0!important}
${FP} .buybox{margin:26px 0 0!important;padding:26px 0 0!important;border-top:1px solid var(--line)}
${FP} .buy-split[data-ag]{border-radius:2px!important;box-shadow:none!important}
${FP} .buy-split[data-ag]::before{border-radius:2px!important;background:var(--fill)!important}
${FP} .buy-split[data-ag] .buy-main a{min-height:56px!important;padding:0 20px!important;border-radius:2px 0 0 2px!important;gap:12px!important;color:var(--fill-ink)!important;font:500 15px/1 ${UI}!important;letter-spacing:.01em!important}
${FP} .buy-split[data-ag] .buy-main a small{padding:0!important;border:0!important;border-radius:0!important;background:none!important;color:var(--fill-ink)!important;opacity:.66;font:400 13px/1 ${UI}!important}
@media (min-width:641px){${FP} .buy-split[data-ag] .buy-main a small{display:inline!important}}
${FP} .buy-split[data-ag] .buy-more>summary{align-self:stretch!important;width:56px!important;height:auto!important;min-height:56px!important;margin:0!important;border-left:1px solid color-mix(in srgb,var(--fill-ink) 22%,transparent)!important;border-radius:0 2px 2px 0!important;background:none!important;color:var(--fill-ink)!important}
${FP} .buy-menu{padding:6px 0!important;border-radius:2px!important;background:var(--ground)!important;border:1px solid var(--line-2)!important;box-shadow:0 30px 60px -30px rgba(10,16,30,.35)!important}
${FP} .buy-menu .buy-or{margin:0!important;padding:12px 18px 6px!important;${LABEL}}
${FP} .buy-menu .buy-alt{display:block!important}
${FP} .buy-menu .buy-alt a{display:block;min-height:0!important;padding:12px 18px!important;border:0!important;border-radius:0!important;background:none!important;color:var(--ink)!important;font:450 14px/1.2 ${UI}!important;text-align:left!important;text-decoration:none!important}
${FP} .buy-menu .buy-alt a:hover{background:var(--surface-2)!important}
${FP} .buy-menu :is(button,.buy-all){${WORD};margin:6px 18px 8px!important;color:var(--muted)!important}
${FP} .buy-hint{padding:0!important;margin-top:12px!important;color:var(--muted)!important;font:400 13px/1.45 ${UI}!important}
/* under the photo: a sheet of rows, the label on the left */
${FW}>h2,${FW}>.sh h2,${FW} .pd-more::before{margin:0;font:400 28px/1.12 ${SERIF}!important;letter-spacing:-.008em!important;color:var(--ink)!important}
${FW}>:is(p,.prose,.ic-list,.ic-steps,details.more){max-width:none!important;margin-top:0;margin-bottom:0;padding-right:max(0px,calc(100% - 66ch))}
${FW} .prose p,${FW}>p{margin-top:0!important;margin-bottom:12px!important;font-size:15px!important;line-height:1.65!important;color:var(--ink-2)}
${FW} .prose p:last-child{margin-bottom:0!important}
${FW} details.more>summary{${WORD}}
${FW} details.more>summary svg{display:none!important}
${FW} .pd-more{margin-bottom:0!important}
${FW} .pd-more::before{content:"Details";display:block}
${FW} details.dcard{margin:0!important;padding:0!important;border:0!important;border-radius:0!important;background:none!important;box-shadow:none!important}
${FW} details.dmore>summary{display:none!important}
${FW} dl.kv{max-width:760px;grid-template-columns:190px minmax(0,1fr)!important;font-size:14.5px!important}
${FW} dl.kv dt{padding:13px 20px 13px 0!important;border-top:1px solid var(--line)!important;${LABEL};line-height:1.6!important}
${FW} dl.kv dd{padding:12px 0!important;border-top:1px solid var(--line)!important;line-height:1.55!important}
${FW} dl.kv :is(dt:first-of-type,dt:first-of-type+dd){border-top:0!important;padding-top:0!important}
${FW} dl.kv dt svg{display:none!important}
${FW} dl.kv dd>a{min-height:0!important}
${FW} .pd-more p.more{margin:18px 0 0!important}
${FW} .pd-more p.more a{${WORD}}
${FW} .pd-more p.more svg{display:none!important}
${FW} .ic-list{margin-bottom:14px}
${FW} .ic-list li{max-width:66ch;margin:0!important;padding:11px 0!important;border-top:1px solid var(--line);font-size:15px;line-height:1.5;color:var(--ink)}
${FW} .ic-list li:last-child{border-bottom:1px solid var(--line)}
${FW} .ic-list li svg{display:none!important}
${FW} .ic-steps{display:flex!important;flex-wrap:wrap;gap:10px 40px!important;counter-reset:s}
${FW} .ic-steps li{padding:0!important;border:0!important;border-radius:0!important;background:none!important;gap:12px!important;font:450 15px/1.4 ${UI}!important;color:var(--ink)!important}
${FW} .ic-steps li .ic-tile{display:none!important}
${FW} .ic-steps li::after{position:static!important;order:-1;min-width:0!important;height:auto!important;border-radius:0!important;background:none!important;color:var(--muted)!important;font:400 24px/1 ${SERIF}!important}
${FW} .steps{max-width:66ch}
${FW}>.sh{margin:72px 0 0!important;padding:34px 0 0!important;border-top:1px solid var(--line);align-items:baseline}
${FW}>.sh .vm{${WORD};color:var(--muted)!important}
${FW}>.sh .vm svg{display:none!important}
${FW}>aside.sx{display:none!important}
/* "People also liked" (the row the server adds from members' saves): a full row of the same tiles */
${FW}>section.psim{margin:44px 0 0!important;padding:30px 0 0!important;border-top:1px solid var(--line)}
${FW}>section.psim>h2{margin:0 0 24px!important;font:400 28px/1.12 ${SERIF}!important;letter-spacing:-.008em!important;color:var(--ink)!important}
${FW} .psim-r{grid-auto-columns:minmax(170px,1fr)!important;gap:18px!important;padding:0!important}
${FW} .psim-t{gap:0!important}
${FW} .psim-t .ci{aspect-ratio:4/5!important;border-radius:0!important}
${FW} .psim-t .ci img{box-sizing:border-box;padding:11%!important;object-fit:contain!important;border-radius:0!important}
${FW} .psim-n{margin-top:12px;font:400 17px/1.2 ${SERIF}!important;color:var(--ink)!important}
${FW} .psim-p{margin-top:6px;font:450 13.5px/1 ${UI}!important;color:var(--ink)!important}
${FW} .psim-t:hover .psim-n{text-decoration:none!important}
@media (max-width:700px){${FW} .psim-r{grid-auto-columns:44%!important;gap:12px!important}}
${FW}>:is(h2,.pd-more){margin-top:44px!important;padding-top:30px!important;border-top:1px solid var(--line)}
@media (min-width:901px){
  ${FW}{display:grid;grid-template-columns:minmax(200px,320px) minmax(0,1fr);column-gap:0;align-items:start}
  ${FW}>*{grid-column:2;min-width:0}
  ${FW}>:is(.bc,.pd,.sh,.g,.pd-more,.psim,.buybar,aside,script,style){grid-column:1/-1}
  ${FW}>h2{grid-column:1;align-self:stretch;padding-right:32px}
  ${FW}>:is(h2+*,h2+.ic-row+*){margin-top:44px!important;padding-top:30px!important;border-top:1px solid var(--line)}
  ${FW}>:is(.prose,.ic-list,.ic-steps,p)+:is(p,details.more,.ic-list){margin-top:14px!important}
  ${FW}>.pd{margin-bottom:28px}
  ${FW}>.pd-more{display:grid;grid-template-columns:minmax(200px,320px) minmax(0,1fr);align-items:start}
  ${FW}>.pd-more::before{grid-column:1;grid-row:1/span 3;padding-right:32px}
  ${FW}>.pd-more>*{grid-column:2}
}
@media (max-width:900px){
  /* phones: the parts of the top are as wide as the screen, so the QC photos slide inside their own row (as a column
     with align-items:start the row grew as wide as all its photos and the page cut it off) */
  ${FP} .pd{align-items:stretch!important}
  ${FW}>h2,${FW} .pd-more::before{margin-bottom:14px!important}
  ${FW}>:is(.prose,.ic-list,.ic-steps,p)+:is(p,details.more,.ic-list){margin-top:12px!important}
  ${FW} dl.kv{grid-template-columns:1fr!important}
  ${FW} dl.kv dt{padding:12px 0 0!important}
  ${FW} dl.kv dd{border-top:0!important;padding:3px 0 12px!important}
  ${FW} dl.kv dt:first-of-type+dd{padding-top:3px!important}
}
/* cards the server draws (more from the brand, similar finds): the same quiet tiles as the sheet */
${N} main .g{grid-template-columns:repeat(4,minmax(0,1fr))!important;gap:52px 26px!important;margin:30px 0 0!important}
@media (max-width:1100px){${N} main .g{grid-template-columns:repeat(3,minmax(0,1fr))!important;gap:44px 20px!important}}
@media (max-width:700px){${N} main .g{grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:30px 12px!important;margin-top:22px!important}}
/* the links of a best-finds table are touch targets of 24px and more (a name over a small "Buy on" line were 20 and 16) */
${N} table.bt td>a{display:inline-block;padding:3px 0}
${N} table.bt td small a{display:inline-block;padding:5px 0}
/* a guide's finds are one sliding row on phones (ds.css, up to 760px): the tile columns above gave that row two or three
   columns of no width, so its first cards were squeezed to nothing with their Buy over the next card (2 Dec 2026) */
@media (max-width:760px){${N} main .ga-finds .g{grid-template-columns:none!important;grid-auto-columns:44%!important;gap:0 12px!important;margin:22px -16px 0!important;padding:2px 16px 6px!important}}
${N} main .g>.c{padding:0!important;border:0!important;border-radius:0!important;background:none!important;box-shadow:none!important}
${N} main .g>.c .cl{border-radius:0!important}
${N} main .g>.c .ci{aspect-ratio:4/5!important;border-radius:0!important}
${N} main .g>.c .ci img{box-sizing:border-box;padding:11%!important;object-fit:contain!important;border-radius:0!important;transition:transform .5s cubic-bezier(.22,1,.36,1)!important}
${N} main .g>.c .cb{padding:14px 0 0!important;gap:6px!important}
${N} main .g>.c .cbr{${LABEL}}
${N} main .g>.c .ct{font:400 20px/1.18 ${SERIF}!important;letter-spacing:-.004em!important;color:var(--ink)!important}
${N} main .g>.c .cq{display:none!important}
${N} main .g>.c .ca{display:flex!important;align-items:baseline!important;justify-content:space-between!important;gap:12px!important;padding:8px 0 0!important}
${N} main .g>.c .cp{margin:0!important;padding:0!important;font:450 14px/1 ${UI}!important;color:var(--ink)!important}
${N} main .g>.c .cbuy{flex:none!important;min-height:0!important;padding:9px 0 9px 14px!important;margin:-9px 0!important;border-radius:0!important;background:none!important;box-shadow:none!important;color:var(--ink)!important;font:500 10.5px/1 ${UI}!important;letter-spacing:.16em!important;text-transform:uppercase;text-decoration:underline;text-underline-offset:4px;text-decoration-color:color-mix(in srgb,var(--ink) 30%,transparent)}
@media (max-width:700px){${N} main .g>.c .ct{font-size:17px!important}}
`;
// The rest of the site in the same look (owner, 2 Dec 2026: "continue making everything perfect"): the hubs' chips and
// boxes, and the pages the server builds from the design system (guides, tools, the brand index, the legal pages). The
// same rules everywhere: words in place of pills, labels in place of badges, no icon tiles, square corners, hairlines,
// one ink button.
const MN = `${N} main`;
const baseCss = site => `
/* hubs: the types and the chosen filters as words */
${N} .sub-row{gap:4px 26px!important}
${N} .sub-chip{min-height:0!important;padding:6px 0!important;border:0!important;border-radius:0!important;background:none!important;color:var(--muted)!important;font:450 13.5px/1.2 ${UI}!important}
${N} .sub-chip:is([aria-pressed="true"],[aria-current="page"]){color:var(--ink)!important;text-decoration:underline;text-underline-offset:6px}
${N} .sub-chip .sub-n{font-size:12px!important;color:var(--muted)!important;opacity:1}
@media (hover:hover){${N} .sub-chip:hover{color:var(--ink)!important}}
${N} #af-row{gap:4px 22px!important;margin:6px 0 10px!important}
/* a hub before the app has started: the row of chosen filters keeps the height it will have here (28.2px: one line of
   13.5px words; the main site's chips are 32px, so the finds jumped up 4px), and the filters wait unseen until they are
   built (their words slid sideways when the labels arrived) */
html.af-pre[data-niche] body #af-row[hidden]{min-height:28.2px!important}
${N} .filters-row:not(.pp-filters){transition:opacity .2s ease}
${N} .filters-row:not(.pp-filters):not(:has(.csel)){opacity:0}
${N} :is(#af-row,#empty-x) .af-chip{height:auto!important;min-height:0!important;padding:6px 0!important;border:0!important;border-radius:0!important;background:none!important;color:var(--ink)!important;font:450 13.5px/1.2 ${UI}!important}
${N} :is(#af-row,#empty-x) .af-chip svg{opacity:.55}
${N} #af-row .af-clear{height:auto!important;min-height:0!important;padding:6px 0!important;color:var(--muted)!important;font:450 13.5px/1.2 ${UI}!important}
${N} .pc-fbtn .pc-fbadge{position:static!important;min-width:0!important;height:auto!important;padding:0!important;border-radius:0!important;background:none!important;box-shadow:none!important;color:var(--muted)!important;font:450 13.5px/1 ${UI}!important}
${N} .pc-fbtn .pc-fbadge::before{content:"("}
${N} .pc-fbtn .pc-fbadge::after{content:")"}
/* the default agent's offer on its hub: paper and ink, not the agent's colours */
${N} .hub-promo{margin:22px 0 6px!important;padding:16px 18px!important;border-radius:2px!important;background:none!important;border:1px solid var(--ink)!important;box-shadow:none!important;color:var(--ink)!important;gap:12px 20px!important;max-width:760px}
${N} .hub-promo img{display:none!important}
${N} .hub-promo .hp-t b{font:400 22px/1.15 ${SERIF}!important;color:var(--ink)!important}
${N} .hub-promo .hp-t span{font:400 13.5px/1.45 ${UI}!important;color:var(--muted)!important}
${N} .hub-promo .hp-code{min-height:44px!important;padding:0 14px!important;border-radius:2px!important;border:1px dashed var(--line-2)!important;background:none!important;color:var(--ink)!important;font:450 13px/1 ${UI}!important}
${N} .hub-promo .hp-code b{font:600 14px/1 ${UI}!important;letter-spacing:.1em!important;font-feature-settings:"zero" 1,"tnum" 1!important}
${N} .hub-promo .hp-go{min-height:44px!important;padding:0 22px!important;border-radius:2px!important;background:var(--fill)!important;color:var(--fill-ink)!important;font:500 14.5px/1 ${UI}!important}
/* nothing found, nothing saved: one serif line, then words to pick */
${N} .empty b{margin-bottom:10px!important;font:400 30px/1.1 ${SERIF}!important;letter-spacing:-.008em!important;color:var(--ink)!important}
${N} #empty-x .ex-h{${LABEL}}
${N} #empty-x .ex-row{gap:4px 22px!important}
${N} .ex-pop{height:auto!important;min-height:0!important;padding:6px 0!important;border:0!important;border-radius:0!important;background:none!important;box-shadow:none!important;color:var(--ink)!important;font:450 14.5px/1.3 ${UI}!important;text-decoration:underline;text-underline-offset:5px;text-decoration-color:color-mix(in srgb,var(--ink) 30%,transparent)}
${N} #empty #empty-clear{height:auto!important;min-height:0!important;padding:6px 0!important;border:0!important;border-radius:0!important;background:none!important;box-shadow:none!important;color:var(--muted)!important;font:450 13.5px/1.2 ${UI}!important;text-decoration:underline;text-underline-offset:4px}
/* the about block under the sheet (the homepage and every hub): text on the page, a hairline above, words to pick */
${N} #seo{margin-top:72px!important;background:none!important;border:0!important}
${N} #seo>.wrap{max-width:var(--maxw,1280px)!important;padding-block:0 28px!important}
${N} #seo .seo-in>h2{margin:0 0 16px!important;padding-top:44px!important;border-top:1px solid var(--line)!important;font:400 34px/1.08 ${SERIF}!important;letter-spacing:-.01em!important;color:var(--ink)!important}
${N} #seo .seo-p1{max-width:66ch!important;margin:0 0 6px!important;font-size:15.5px!important;line-height:1.65!important;color:var(--muted)!important}
${N} #seo .seo-p1 strong{color:var(--ink);font-weight:500}
${N} #seo .seo-lbl{margin:26px 0 6px!important;${LABEL}}
${N} #seo .seo-chips{gap:2px 24px!important}
${N} #seo .seo-chips a{min-height:0!important;padding:6px 0!important;border:0!important;border-radius:0!important;background:none!important;color:var(--ink)!important;font:450 14.5px/1.3 ${UI}!important}
@media (hover:hover){${N} #seo .seo-chips a:hover{text-decoration:underline;text-underline-offset:5px}}
${N} #seo .seo-qs{display:block!important;max-width:760px;margin:34px 0 0!important;border-top:1px solid var(--line)}
${N} #seo details.seo-q{border:0!important;border-bottom:1px solid var(--line)!important;border-radius:0!important;background:none!important}
${N} #seo details.seo-q>summary{min-height:0!important;padding:15px 0!important;background:none!important}
${N} #seo details.seo-q>summary h3{font:450 15.5px/1.4 ${UI}!important;color:var(--ink)!important}
${N} #seo details.seo-q p{padding:0 0 16px!important;max-width:62ch;color:var(--muted)!important}
/* a missing page: one quiet line */
${N} .pc-miss{display:block!important;margin:0 auto 22px!important;padding:0!important;border-radius:0!important;background:none!important;color:var(--muted)!important;font:400 14px/1.5 ${UI}!important;text-align:center}
/* buttons */
${N} .btn{min-height:46px!important;padding:0 22px!important;border-radius:2px!important;border:1px solid var(--line-2)!important;background:none!important;box-shadow:none!important;color:var(--ink)!important;font:500 14.5px/1.2 ${UI}!important;letter-spacing:.01em}
${N} .btn.lg{min-height:50px!important;padding:0 26px!important}
${N} .btn.sm{min-height:40px!important;padding:0 16px!important;font-size:13.5px!important}
${N} .btn:is(.primary,.light,.red){background:var(--fill)!important;border-color:var(--fill)!important;color:var(--fill-ink)!important}
${N} .btn:is(.ghost,.secondary){border-color:var(--line-2)!important}
@media (hover:hover){${N} .btn:not(.primary):hover{border-color:var(--ink)!important;background:none!important}${N} .btn.primary:hover{opacity:.9}}
${N} .btn .ic{color:inherit!important}
${N} header.h .hcta{display:none!important}
${N} .skip-link{border-radius:2px!important}
/* labels, facts, icon tiles */
${N} :is(.eyebrow.pill,article.prose>.eyebrow:first-child){display:block!important;min-height:0!important;margin:0 0 14px!important;padding:0!important;border-radius:0!important;background:none!important;${LABEL}}
${N} .eyebrow.pill .ic{display:none!important}
${MN} :is(.ic-tile,.tk-hero-ic,.tk-ic,.tk-arrow){display:none!important}
${MN} :is(.ga-facts,.tk-trust,.ic-row.tight){display:flex!important;flex-wrap:wrap;gap:2px 0!important;margin:16px 0 0!important;padding:0!important;list-style:none}
${MN} :is(.ga-facts,.tk-trust,.ic-row.tight)>*{display:inline!important;min-height:0!important;padding:0!important;border:0!important;border-radius:0!important;background:none!important;font:400 13px/1.6 ${UI}!important;color:var(--muted)!important}
${MN} :is(.ga-facts,.tk-trust,.ic-row.tight)>* .ic{display:none!important}
${MN} :is(.ga-facts,.tk-trust,.ic-row.tight)>*:not(:last-child)::after{content:"\\00B7";margin:0 8px}   /* after, so a wrapped line never starts with the dot */
/* headings and text */
${MN} .w>h1,${MN} .ga-hero h1,${MN} .tk-hero h1{font-size:clamp(34px,3.4vw,52px)!important;line-height:1.04!important;margin:0 0 14px!important}
${MN} :is(.w>h2,.prose h2,.ga-main h2,.gl>h2,.tk-below h2,.faq>h2,h2.h-ic){margin:52px 0 16px!important;padding-top:30px!important;border-top:1px solid var(--line)!important;font-size:28px!important;line-height:1.12!important;gap:0!important}
${MN} .lead{color:var(--muted)!important;font-size:16px!important;line-height:1.6!important}
/* link lists (the guides) */
${MN} .gl-list{gap:0 34px!important}
${MN} .gl a{min-height:0!important;padding:14px 0!important;gap:0!important;border-radius:0!important;background:none!important;box-shadow:none!important;border:0!important;border-bottom:1px solid var(--line)!important}
${MN} .gl a .gl-t{font:450 15px/1.35 ${UI}!important;color:var(--ink)!important}
${MN} .gl a .gl-d{font:400 13.5px/1.45 ${UI}!important;color:var(--muted)!important}
${MN} .gl a>.ic{display:none!important}
@media (hover:hover){${MN} .gl a:hover .gl-t{text-decoration:underline;text-underline-offset:4px}}
/* chips that are links: words */
${MN} .chips{gap:6px 26px!important}
${MN} .chips a,${MN} .chips>span{min-height:0!important;padding:6px 0!important;border:0!important;border-radius:0!important;background:none!important;color:var(--ink)!important;font:450 14.5px/1.3 ${UI}!important}
${MN} .chips a .ic{display:none!important}
${MN} .chips a span{font-size:12.5px!important;color:var(--muted)!important}
${MN} .chips a.hot{text-decoration:underline;text-underline-offset:5px}
@media (hover:hover){${MN} .chips a:hover{text-decoration:underline;text-underline-offset:5px}}
/* a guide: the side list, the note and the closing block as plain parts */
${MN} :is(.ga-toc,.toc){padding:0 0 0 22px!important;border:0!important;border-left:1px solid var(--line)!important;border-radius:0!important;background:none!important;box-shadow:none!important}
${MN} :is(.ga-toc,.toc) .eyebrow{margin:0 0 10px!important;${LABEL}}
${MN} :is(.ga-toc,.toc) .eyebrow .ic,${MN} :is(.ga-toc,.toc) a .ic{display:none!important}
${MN} :is(.ga-toc,.toc) a{padding:6px 0!important;border-radius:0!important;background:none!important;font:400 13.5px/1.4 ${UI}!important;color:var(--muted)!important}
@media (hover:hover){${MN} :is(.ga-toc,.toc) a:hover{color:var(--ink)!important}}
${MN} .ga-card{display:none!important}
${MN} details.ga-toc-m{border:0!important;border-top:1px solid var(--line)!important;border-bottom:1px solid var(--line)!important;border-radius:0!important;background:none!important;box-shadow:none!important}
${MN} .ga-how{padding:22px 0 0!important;border:0!important;border-top:1px solid var(--line)!important;border-radius:0!important;background:none!important;box-shadow:none!important}
${MN} .ga-how>.ic,${MN} .ga-how .ic-tile{display:none!important}
${MN} .ga-end{margin-top:52px!important;padding:34px 0 0!important;border:0!important;border-top:1px solid var(--line)!important;border-radius:0!important;background:none!important;box-shadow:none!important;color:var(--ink)!important}
${MN} .ga-end h2{margin:0 0 10px!important;padding:0!important;border:0!important;color:var(--ink)!important}
${MN} .ga-end p{color:var(--muted)!important}
${MN} .ga-end .btn.primary{background:var(--fill)!important;border-color:var(--fill)!important;color:var(--fill-ink)!important}
${MN} .ga-end .btn:not(.primary){background:none!important;border-color:var(--line-2)!important;color:var(--ink)!important}
${MN} .ga-more .gl-list a,${MN} .ga-more>.gl a{border:0!important;border-bottom:1px solid var(--line)!important}
${MN} .faq details{border-radius:0!important;background:none!important}
${MN} .faq summary{font:450 15px/1.4 ${UI}!important}
${MN} .steps>li,${MN} .ic-steps-list>li{border-radius:0!important;background:none!important}
${MN} .ga-qc-r a,${MN} .ga-qc-r>*,${MN} .tk-qcs-r a,${MN} .tk-qcs-r img{border-radius:0!important}
/* the tools: hairline boxes and square fields */
${MN} :is(.tk-card,.tk-hc,.tk-out,.tk-empty,.tk-haul,.tk-det,.tk-recent,.tk-flow-tip,.tk-sumbar){border-radius:2px!important;box-shadow:none!important;background:none!important;border-color:var(--line-2)!important}
${MN} :is(.tk-in,.tk-inwrap,.tk-unitwrap,.tk-field select,.tk-field input,.tk-seg,.tk-seg>*,.tk-toggle,.tk-toggle>*,.tk-chip,.tk-kbd,.tk-x,.tk-copy,.tk-related a,.tk-add,.tk-unit){border-radius:2px!important;box-shadow:none!important}
${MN} .tk-chip{background:none!important;border:1px solid var(--line-2)!important;font-weight:450!important}
${MN} .tk-seg,${MN} .tk-toggle{background:none!important;border:1px solid var(--line-2)!important}
${MN} :is(.tk-seg,.tk-toggle)>[aria-pressed="true"],${MN} :is(.tk-seg,.tk-toggle)>.on,${MN} :is(.tk-seg,.tk-toggle)>[aria-selected="true"]{background:var(--fill)!important;color:var(--fill-ink)!important}
${MN} .tk-hc h2,${MN} .tk-hc h3,${MN} .tk-name{font-family:${SERIF}!important;font-weight:400!important}
${MN} .tk-related a{background:none!important;border:0!important;border-bottom:1px solid var(--line)!important;border-radius:0!important}
${MN} .tk-hc{display:flex!important;flex-direction:column!important;align-items:stretch!important;gap:6px!important;padding:20px!important;text-align:left!important}
${MN} .tk-hc>details.more>summary{justify-content:flex-start!important}
${MN} .tk-hc>:is(h2,.one,.long){padding:0!important;margin:0!important}
${MN} .tk-hc>.ic-row.tight{flex-wrap:wrap!important;overflow:visible!important;margin:6px 0 0!important}
${MN} .tk-hc>details.more{margin:4px 0 0!important}
${MN} .tk-hc>details.more>summary{padding-left:0!important}
${MN} .btn>.ic:first-child{display:none!important}
/* the brand index: a letter, then its brands as words */
html[data-niche][data-pg="brands"] body main .az-h{margin:0!important;padding:22px 0 0!important;border-top:1px solid var(--line)!important;font:400 26px/1 ${SERIF}!important;color:var(--muted)!important}
html[data-niche][data-pg="brands"] body main .az-h+.chips{margin:0!important;padding:18px 0 22px!important;border-top:1px solid var(--line)}
html[data-niche][data-pg="brands"] body main .chips a{font-size:15.5px!important}
@media (max-width:700px){html[data-niche][data-pg="brands"] body main .az-h+.chips{border-top:0!important;padding-top:10px!important}}
@media (min-width:701px){
  html[data-niche][data-pg="brands"] body main .w{display:grid;grid-template-columns:120px minmax(0,1fr);column-gap:0;align-items:start}
  html[data-niche][data-pg="brands"] body main .w>*{grid-column:1/-1}
  html[data-niche][data-pg="brands"] body main .w>.az-h{grid-column:1;align-self:stretch}
  html[data-niche][data-pg="brands"] body main .w>.az-h+.chips{grid-column:2}
}
/* the block that points back at the sheet under a page: one line of words */
${MN} aside.sx{margin:64px 0 0!important;padding:30px 0 0!important;border:0!important;border-top:1px solid var(--line)!important;border-radius:0!important;background:none!important;box-shadow:none!important}
${MN} aside.sx :is(.sx-e,.sx-f,.sx-r){display:none!important}
${MN} aside.sx .sx-h{font:400 28px/1.12 ${SERIF}!important;color:var(--ink)!important}
${MN} aside.sx .sx-p{color:var(--muted)!important}
/* what opens over the page (menus, the settings, the filters' boxes): paper, a hairline, square corners */
${N} :is(.menu,.tools-menu,.cselmenu,.price-pop,#acct-menu,.v9-prefs,.hprefs){border-radius:2px!important;background:var(--ground)!important;border:1px solid var(--line-2)!important;box-shadow:0 30px 60px -30px rgba(10,16,30,.35)!important}
${N} :is(.cselitem,.tools-menu a,.tools-menu button,#acct-menu>*){border-radius:0!important;font:450 14px/1.3 ${UI}!important}
${N} .cselitem.sel{background:none!important;font-weight:500!important}
@media (hover:hover){${N} :is(.cselitem,.tools-menu a,#acct-menu>*):hover{background:var(--surface-2)!important}}
${N} .masthead .mast-tools .v9-prefs .selwrap .cselbtn,${N} .v9-prefs :is(.cselbtn,select.mini){border-radius:2px!important;background:none!important;border:1px solid var(--line-2)!important;box-shadow:none!important}
${N} .masthead .v9-prefs .v9-theme-seg{padding:0!important;border-radius:2px!important;background:none!important;border:1px solid var(--line-2)!important;overflow:hidden}
${N} .masthead .v9-prefs .v9-theme-seg button{border-radius:0!important;box-shadow:none!important;background:none!important}
${N} .masthead .v9-prefs .v9-theme-seg button[aria-pressed="true"]{background:var(--fill)!important;color:var(--fill-ink)!important}
/* the phone menu: the site's own pages (the main site's bonus and affiliate boxes are not this site's) */
${N} .tools-menu :is(a[href="#welcome-bonus"],a[href="#affiliate"]),${N} .tools-menu .tools-sep:not(.v9-mob){display:none!important}
${N} .v9-prefs :is(.cselbtn,.cselitem) img{display:none!important}
${N} :is(.v9-prefs,.hprefs) .hseg{padding:0!important;border-radius:2px!important;background:none!important;border:1px solid var(--line-2)!important;overflow:hidden}
${N} :is(.v9-prefs,.hprefs) .hseg button{border-radius:0!important;box-shadow:none!important}
${N} :is(.v9-prefs,.hprefs) .hseg button[aria-pressed="true"]{background:var(--fill)!important;color:var(--fill-ink)!important}
${N} .hprefs .hprefs-l{border-radius:0!important;background:none!important;font:450 14px/1.3 ${UI}!important;text-decoration:underline!important;text-underline-offset:3px;text-decoration-thickness:1px!important}
${N} .cselmenu .ms-s{border:0!important;border-bottom:1px solid var(--line-2)!important;border-radius:0!important;background:none!important;box-shadow:none!important}
${N} .cselmenu .ms-ck{border-radius:2px!important}
${N} .cselmenu .ms-done,${N} .price-pop .pp-show,${N} .fs-show{border-radius:2px!important;background:var(--fill)!important;color:var(--fill-ink)!important;font:500 14.5px/1 ${UI}!important;box-shadow:none!important}
${N} .fs-clear{border-radius:2px!important;background:none!important;border:1px solid var(--line-2)!important;font:500 14.5px/1 ${UI}!important}
${N} .price-pop .pp-box{border-radius:2px!important;background:none!important;box-shadow:none!important}
${N} .price-pop .pp-presets>*{border-radius:2px!important;background:none!important;border:1px solid var(--line-2)!important}
${N} .price-pop .pp-hist i{border-radius:0!important}
${N} .toolbar .subdeck.fs-on{border-radius:4px 4px 0 0!important;background:var(--ground)!important}
${N} .fs-foot{background:var(--ground)!important}
/* search: a line to type on, words to pick */
${N} .pcs-dlg{background:var(--ground)!important}
${N} .pcs-ov.is-pal .pcs-dlg{border-radius:4px!important;border:1px solid var(--line-2)!important;box-shadow:0 40px 90px -40px rgba(10,16,30,.45)!important}
${N} .pcs-ov .pcs-top{padding:14px 18px 6px!important;gap:6px!important}
${N} .pcs-ov .pcs-fld{height:50px!important;padding:0!important;border:0!important;border-bottom:1px solid var(--ink)!important;border-radius:0!important;background:none!important;box-shadow:none!important;outline:0!important}
${N} .pcs-ov .pcs-fld>svg{display:none!important}
${N} .pcs-ov .pcs-oi{font-size:16px!important;outline:0!important;box-shadow:none!important}
${N} .pcs-ov :is(.pcs-back,.pcs-oclr,.pcs-x){border-radius:2px!important;background:none!important}
${N} .pcs-ov .pcs-panel{padding:6px 18px 14px!important;background:var(--ground)!important;border-radius:0 0 4px 4px!important}
${N} .pcs-ov .pcs-h{margin:16px 0 6px!important;padding:0!important}
${N} .pcs-ov .pcs-h>span{${LABEL}}
${N} .pcs-ov .pcs-chips{gap:4px 22px!important;padding:0!important}
${N} .pcs-ov .pcs-chip{height:auto!important;padding:6px 0!important;gap:0!important;border-radius:0!important;background:none!important;color:var(--ink)!important;font:450 14.5px/1.3 ${UI}!important}
${N} .pcs-ov .pcs-chip.is-act,${N} .pcs-ov .pcs-tile.is-act{background:none!important;text-decoration:underline;text-underline-offset:5px}
@media (hover:hover){${N} .pcs-ov :is(.pcs-chip,.pcs-tile):hover{text-decoration:underline;text-underline-offset:5px}}
${N} .pcs-ov :is(.pcs-bt,.pcs-cph){display:none!important}
${N} .pcs-ov .pcs-tile{min-height:0!important;padding:6px 0!important;margin-right:22px;border-radius:0!important;font:450 14.5px/1.3 ${UI}!important}
${N} .pcs-ov .pcs-row{min-height:0!important;margin:0 -8px!important;padding:8px!important;border-radius:0!important}
${N} .pcs-ov .pcs-row.is-act{background:var(--surface-2)!important}
${N} .pcs-ov .pcs-row .pcs-n{font:400 12.5px/1 ${UI}!important;color:var(--muted)!important}
${N} .pcs-ov .pcs-well,${N} .pcs-ov .pcs-well img{border-radius:0!important}
${N} .pcs-ov .pcs-qc{height:auto!important;padding:0!important;border:0!important;border-radius:0!important;background:none!important;color:var(--muted)!important;font:500 9.5px/1 ${UI}!important;letter-spacing:.14em!important}
${N} .pcs-ov .pcs-qc svg{display:none!important}
${N} .pcs-ov .pcs-all{margin:10px -18px -14px!important;padding:0 18px!important;border-radius:0!important;background:var(--ground)!important;font:450 14px/1 ${UI}!important}
${N} .pcs-ov.is-sheet .pcs-all{min-height:48px!important;margin:14px 0 0!important;border-radius:2px!important;background:var(--fill)!important;color:var(--fill-ink)!important;box-shadow:none!important}
${N} .pcs-kbd{border-radius:2px!important}
/* numbered lists: a serif numeral, then the line */
${MN} .steps li{min-height:0!important;margin:0 0 14px!important;padding-left:40px!important}
${MN} .steps li::before{top:-3px!important;left:0!important;display:block!important;width:auto!important;height:auto!important;border-radius:0!important;background:none!important;color:var(--muted)!important;font:400 24px/1.15 ${SERIF}!important}
${MN} .tk-flow{gap:0 34px!important}
${MN} .tk-flow a{padding:14px 0 14px 40px!important;border-radius:0!important;background:none!important;border-top:1px solid var(--line)}
${MN} .tk-flow a::before{top:11px!important;left:0!important;display:block!important;width:auto!important;height:auto!important;border-radius:0!important;background:none!important;color:var(--muted)!important;font:400 24px/1.15 ${SERIF}!important}
${MN} .tk-flow b{font:450 15px/1.3 ${UI}!important}
${MN} .ga-finds{border-bottom:0!important}
${MN} .ga-finds .ga-sh h2{margin:0!important;padding:0!important;border:0!important}
/* how to order: five numbered lines and the agent's offer */
${N} main.nh{padding-top:40px!important}
${N} .nh .nh-k{margin:0 0 14px!important;${LABEL}}
${N} .nh h1{max-width:15ch;margin:0 0 18px!important;font-size:clamp(38px,4.4vw,64px)!important;line-height:1.0!important}
${N} .nh .nh-lead{max-width:52ch;margin:0!important;font:400 16.5px/1.6 ${UI};color:var(--muted)}
${N} .nh .nh-grid{display:grid;grid-template-columns:minmax(0,680px) 380px;justify-content:space-between;gap:clamp(32px,7vw,104px);align-items:start;margin:54px 0 0}
${N} .nh .nh-steps{counter-reset:nh;border-top:1px solid var(--line)}
${N} .nh .nh-step{counter-increment:nh;display:grid;grid-template-columns:56px minmax(0,1fr);padding:22px 0;border-bottom:1px solid var(--line)}
${N} .nh .nh-step::before{content:counter(nh);grid-row:1/span 2;font:400 34px/1 ${SERIF};color:var(--muted)}
${N} .nh .nh-step b{font:500 16.5px/1.3 ${UI};color:var(--ink)}
${N} .nh .nh-step span{grid-column:2;margin-top:6px;font:400 14.5px/1.55 ${UI};color:var(--muted)}
${N} .nh .nh-offer{position:sticky;top:24px;padding:26px 26px 22px;border:1px solid var(--ink);border-radius:2px}
${N} .nh .nh-ag{display:block;font:400 22px/1 ${SERIF};color:var(--ink)}
${N} .nh .nh-amt{display:flex;align-items:baseline;gap:10px;margin:18px 0 0;font:400 62px/1 ${SERIF};letter-spacing:-.02em;color:var(--ink)}
${N} .nh .nh-amt small{font:400 15px/1 ${UI};letter-spacing:0;color:var(--muted)}
${N} .nh .nh-sub{margin:8px 0 0;font:400 14.5px/1.5 ${UI};color:var(--muted)}
${N} .nh .nh-code{display:flex;align-items:center;justify-content:space-between;gap:12px;margin:20px 0 16px;padding:16px 0 0;border-top:1px dashed var(--line-2)}
${N} .nh .nh-code small{display:block;${LABEL}}
${N} .nh .nh-code b{font:600 18px/1.4 ${UI};letter-spacing:.12em;font-feature-settings:"zero" 1,"tnum" 1;color:var(--ink)}
${N} .nh .nh-code button{min-height:38px;padding:0 16px;border:1px solid var(--ink);border-radius:2px;background:none;color:var(--ink);font:500 13.5px/1 ${UI};cursor:pointer}
${N} .nh .nh-offer .btn{width:100%;box-sizing:border-box}
${N} .nh .nh-note{margin:14px 0 0;font:400 12.5px/1.5 ${UI};color:var(--muted)}
${N} .nh .nh-faq{max-width:680px;margin:76px 0 0}
${N} .nh .nh-faq h2{margin:0 0 6px!important;padding:30px 0 0!important;border-top:1px solid var(--line)!important;font-size:28px!important;line-height:1.12!important}
${N} .nh .nh-faq details{border-bottom:1px solid var(--line)}
${N} .nh .nh-faq summary{padding:16px 0;font:450 15.5px/1.4 ${UI};color:var(--ink);cursor:pointer;list-style:none}
${N} .nh .nh-faq summary::-webkit-details-marker{display:none}
${N} .nh .nh-faq details p{max-width:62ch;margin:0 0 18px;font:400 14.5px/1.6 ${UI};color:var(--muted)}
${N} .nh .nh-next{display:flex;flex-wrap:wrap;align-items:center;gap:14px 26px;margin:44px 0 0}
${N} .nh .nh-next a:not(.btn){${WORD}}
@media (max-width:900px){${N} .nh .nh-grid{grid-template-columns:minmax(0,1fr);gap:34px;margin-top:34px}${N} .nh .nh-offer{position:static;order:-1}${N} .nh .nh-faq{margin-top:52px}}
/* the legal pages: text on the page, no box */
html[data-niche]:is([data-pg="privacy"],[data-pg="terms"]) body .card{padding:0!important;border:0!important;border-radius:0!important;background:none!important;box-shadow:none!important}
html[data-niche]:is([data-pg="privacy"],[data-pg="terms"]) body .card h2{margin:34px 0 10px!important;font-size:22px!important}
`;
// The phone header's two drawings (the app's own line icons, as masks so they take the ink colour) and "Sign in" as a figure.
const NP = "html[data-niche][data-pg] body";   // as N, one attribute stronger
const lineIcon = d => `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23000' stroke-width='1.75' stroke-linecap='round' stroke-linejoin='round'%3E${d}%3C/svg%3E")`;
const USER_ICON = lineIcon("%3Ccircle cx='12' cy='8' r='3.5'/%3E%3Cpath d='M5 20a7 7 0 0 1 14 0'/%3E");
const MENU_ICON = lineIcon("%3Cpath d='M4 7h16M4 12h16M4 17h16'/%3E");
const figure = pre => `${pre} #auth-btn{position:relative;flex:none!important;width:36px!important;padding:0!important;font-size:0!important;color:transparent!important}
  ${pre} #auth-btn::before{content:"";position:absolute;inset:0;margin:auto;width:20px;height:20px;background:var(--ink);-webkit-mask:${USER_ICON} center/contain no-repeat;mask:${USER_ICON} center/contain no-repeat}
  ${pre} :is(.v9-nav,header.h nav){margin-right:6px!important}
  ${pre} #set-btn{margin-left:-6px!important}`;
// After the header, before the first paint of what follows: do the words of "Sign in" (or the member's name) fit in the
// phone header's one row? html.nx-roomy when they do, html.nx-tight when they do not (then it shows as a figure). Measured
// again when the window, the fonts, the language or the member changes.
const FIT_JS = `<script>(function(){var d=document,h=d.documentElement,a=d.getElementById("auth-btn"),q=window.matchMedia&&matchMedia("(max-width:560px)");if(!a||!q)return;` +
  `function fit(){var c=h.classList;if(!q.matches){c.remove("nx-tight","nx-roomy");return}c.remove("nx-tight");c.add("nx-roomy");var t=a.scrollWidth>a.clientWidth;c.toggle("nx-tight",t);c.toggle("nx-roomy",!t)}` +
  `fit();addEventListener("resize",fit);addEventListener("load",fit);if(d.fonts&&d.fonts.ready)d.fonts.ready.then(fit);` +
  `try{new MutationObserver(fit).observe(a,{childList:true,characterData:true,subtree:true,attributes:true,attributeFilter:["data-in"]})}catch(e){}})()</script>`;
const sharedCss = site => `<style id="niche-css">
:root,:root[data-theme="light"]{${site.light}}
:root[data-theme="dark"]{${site.dark}}
@media (prefers-color-scheme:dark){:root:not([data-theme="light"]){${site.dark}}}
html,body{background:var(--ground)}
::selection{background:color-mix(in srgb,var(--ink) 16%,transparent)}
/* type: the serif for names and titles, the interface font for everything small */
${N} :is(h1,h2,.v9-hero-h,.hx-top h1,.hx-title,.hx-h2,.sp-h,.pp-title,.pt h1,.gh1,.seo-in h2){font-family:${SERIF}!important;font-weight:400!important;letter-spacing:-.008em!important}
${N} :is(h2.sec-label,summary h2,summary h3,.v9-vh){font-family:Inter,system-ui,sans-serif!important;font-weight:600!important;letter-spacing:0!important}
${N} .hero h1.hero-h.v9-hero-h{font-family:${SERIF}!important;font-weight:400!important;letter-spacing:-.014em!important;font-size:clamp(44px,5.2vw + 14px,92px)!important;line-height:.98!important;max-width:none!important;margin:0 auto!important}
html.hub[data-niche] body .hero h1.hero-h.v9-hero-h{font-size:clamp(34px,2.4vw + 20px,56px)!important;margin:0!important}
html[data-niche][data-sp] body .hero h1.spx-h1{font-family:${SERIF}!important;font-weight:400!important;letter-spacing:-.014em!important;font-size:clamp(44px,5.2vw + 14px,92px)!important;background:none!important;-webkit-text-fill-color:currentColor!important;color:var(--ink)!important}
/* header: the name in the middle, plain words left and right */
.brand-img,header.h .logo,footer.f .logo{display:none!important}
a.brand,header.h .w>a:first-child,footer.f a.logo{text-decoration:none!important}
a.brand::after,header.h .w>a:first-child::after{content:"${site.name}";font:400 25px/1 ${SERIF};color:var(--ink);white-space:nowrap;letter-spacing:-.005em}
${N} .masthead,${N} header.h{border-bottom:0!important;background:var(--ground)!important;-webkit-backdrop-filter:none!important;backdrop-filter:none!important;box-shadow:none!important}
${N} .mast-row{position:relative;padding-block:22px!important}
${N} header.h .w{position:relative;height:72px!important}
/* quiet words are ink at .68: on the paper that is 5.4 to 1 (at .6 it was 4.2, under the 4.5 small text needs) */
${N} :is(.v9-nl,.v9-nav .tools-btn,header.h nav>a,header.h nav .tools-nav>a,header.h nav .tools-btn){height:auto!important;min-height:0!important;padding:6px 0!important;margin-right:28px;border-radius:0!important;background:none!important;color:var(--ink)!important;font-size:13.5px!important;font-weight:450!important;opacity:.68;transition:opacity .15s ease!important}
${N} :is(.v9-nl,header.h nav>a):is(:hover,[aria-current="page"]){opacity:1;background:none!important}
${N} .nl-pill{display:none!important}
${N} :is(.v9-nav,header.h nav) .tools-nav,${N} #tools-btn{background:none!important}
${N} #tools-btn[aria-expanded="true"]{opacity:1!important}
${N} .mast-div{display:none!important}
${N} :is(.mast-tools .auth-btn,header.h .hauth){height:auto!important;min-height:0!important;padding:6px 2px!important;border:0!important;border-radius:0!important;background:none!important;box-shadow:none!important;color:var(--ink)!important;font-size:13.5px!important;font-weight:450!important}
${N} :is(.mast-tools .set-btn,header.h .hset,.pcs-hb){background:none!important;border:0!important;box-shadow:none!important;color:var(--ink)!important}
@media (min-width:1000px){
  ${N} .mast-row>a.brand,${N} header.h .w>a:first-child{position:absolute!important;left:50%;top:50%;transform:translate(-50%,-50%);margin:0!important}
  ${N} .v9-nav .tools-nav,${N} .v9-nav>a[href="/guides"],${N} header.h nav .tools-nav,${N} header.h nav>a[href="/guides"]{display:none!important}
  ${N} .pcs-hd{margin-left:auto!important;flex:none!important;width:auto!important;min-width:0!important}
  ${N} .pcs-hf{display:none!important}
  ${N} .pcs-hb{display:inline-flex!important;align-items:center;gap:8px;width:auto!important;height:auto!important;padding:6px 2px!important;font:450 13.5px/1 Inter,system-ui,sans-serif}
  ${N} .pcs-hb svg{display:none}
  ${N} .pcs-hb::after{content:"Search"}
  ${N} .mast-tools,${N} header.h .hr{gap:22px!important;margin-left:22px!important}
}
@media (max-width:999px){a.brand::after,header.h .w>a:first-child::after{font-size:22px}${N} .mast-row{padding-block:14px!important}}
/* the name keeps its width whatever font shows it: its fallback serif is wider and moved everything after it when the
   real one arrived */
@media (max-width:999px){${N} .mast-row>a.brand::after,${N} header.h .w>a:first-child::after{display:block;width:5.63em}}
/* phones: one row at every width and in every language (2 Dec 2026: on a 360px screen the globe wrapped under the name,
   in Norwegian from 375px and in French from 390px, and for a moment on every first visit while the serif loaded, a
   layout shift of 0.35). The search takes the free room, and "Sign in" (or the member's name) becomes a figure when the
   words do not fit: FIT_JS after the header measures it (html.nx-tight or html.nx-roomy); under 358px it is the figure
   before that script has run. Under 340px the name is a little smaller and Menu is three lines. */
@media (max-width:560px){
  ${N} .masthead,${N} header.h{overflow-x:clip}
  ${N} .mast-row,${N} header.h .w{flex-wrap:nowrap!important;column-gap:0!important;row-gap:0!important;align-items:center!important}
  ${N} header.h .w{padding-top:0!important;padding-bottom:0!important}
  ${N} .mast-row>a.brand,${N} header.h .w>a:first-child{flex:none!important;margin-right:0!important}
  ${N} .pcs-hd{order:1!important;flex:1 1 0!important;min-width:44px!important;display:flex!important;justify-content:flex-end!important;margin:0!important}
  ${N} :is(.v9-nav,header.h nav){order:2!important;flex:none!important;margin:0 14px 0 2px!important}
  ${N} #tools-btn{height:44px!important;line-height:44px!important;margin:0!important;padding:0!important}
  ${N} #pcs-hb svg{width:20px!important;height:20px!important}
  ${N} #auth-btn{order:3!important;display:block;flex:0 1 auto!important;min-width:0!important;max-width:none!important;height:44px!important;line-height:44px!important;padding-block:0!important;overflow:hidden!important;white-space:nowrap!important;text-overflow:ellipsis;text-align:center}
  ${N} #set-btn{order:4!important;flex:none!important;margin:0 -12px 0 2px!important}
  ${figure("html.nx-tight[data-niche] body")}
}
@media (max-width:357.98px){
  ${figure("html[data-niche]:not(.nx-roomy) body")}
}
@media (max-width:339.98px){
  a.brand::after,header.h .w>a:first-child::after{font-size:20px}
  ${NP} :is(.v9-nav,header.h nav){margin:0 2px 0 -2px!important}
  ${NP} #set-btn{margin-left:0!important}
  ${N} #tools-btn{position:relative;width:40px!important;opacity:1!important}
  ${N} #tools-btn>*{display:none!important}
  ${N} #tools-btn::before{content:"";position:absolute;inset:0;margin:auto;width:20px;height:20px;background:var(--ink);-webkit-mask:${MENU_ICON} center/contain no-repeat;mask:${MENU_ICON} center/contain no-repeat}
}
/* the homepage: one line, one search line */
${N} .hero{background:none!important}
html:not(.hub)[data-niche] body .hero .v9-hero-in{padding:clamp(56px,10vh,128px) var(--_gut,24px) 40px!important;gap:0!important;text-align:center}
html:not(.hub)[data-niche] body .v9-hero-sub{margin:22px auto 0!important;max-width:44ch!important;font-size:16px!important;line-height:1.55!important;color:var(--muted)!important}
${N} :is(.v9-hero-actions,.v9-trust,.niche-eye){display:none!important}
${N} .v9-hero-search{position:relative;display:flex!important;align-items:center;width:min(440px,100%)!important;max-width:440px!important;height:48px!important;margin:44px auto 0!important;padding:0!important;border:0!important;border-bottom:1px solid var(--ink)!important;border-radius:0!important;background:none!important;box-shadow:none!important}
${N} .v9-hero-search>svg{display:none!important}
${N} .v9-hero-search input{flex:1;height:100%!important;padding:0!important;border:0!important;background:none!important;box-shadow:none!important;font-size:16px!important;color:var(--ink)!important;outline:0!important}
${N} .v9-hero-search input::placeholder{color:var(--muted)!important;opacity:1}
${N} .v9-hero-search .v9-s-go{position:static!important;display:grid!important;place-items:center;align-self:center;margin:0!important;transform:none!important;width:32px!important;height:32px!important;border:0!important;border-radius:0!important;background:none!important;color:var(--ink)!important;box-shadow:none!important}
/* /spreadsheet and a missing page: the same quiet hero */
${N} .spx :is(.spx-trend,.spx-trust,.spx-kbd,.spx-video,.spx-proof){display:none!important}
html[data-niche][data-sp] body .hero .v9-hero-in{padding:clamp(56px,10vh,128px) var(--_gut,24px) 40px!important}
${N} :is(.spx,.hero,.v9-hero-in),${N} :is(.spx,.hero,.v9-hero-in)::before,${N} :is(.spx,.hero,.v9-hero-in)::after{background:none!important;box-shadow:none!important}
${N} .spx-form{position:relative;display:flex!important;align-items:center;width:min(440px,100%)!important;max-width:440px!important;height:48px!important;margin:40px auto 0!important;padding:0!important;border:0!important;border-bottom:1px solid var(--ink)!important;border-radius:0!important;background:none!important;box-shadow:none!important}
${N} .spx-form>svg{display:none!important}
${N} .spx-form input{flex:1;height:100%!important;padding:0!important;border:0!important;background:none!important;box-shadow:none!important;font-size:16px!important;color:var(--ink)!important;outline:0!important}
${N} .spx-form .spx-go{position:static!important;display:grid!important;place-items:center;margin:0!important;transform:none!important;width:32px!important;height:32px!important;border:0!important;border-radius:0!important;background:none!important;color:var(--ink)!important;box-shadow:none!important}
/* hubs: the title and the finds */
${N} :is(.hx-shop,details.hx-rel){display:none!important}
/* phones: the filter button without its ring */
${N} .pc-fbtn{width:auto!important;height:auto!important;padding:8px 0!important;border:0!important;border-radius:0!important;background:none!important;box-shadow:none!important;display:inline-flex!important;align-items:center;gap:8px}
${N} .pc-fbtn .pc-vh{position:static!important;width:auto!important;height:auto!important;margin:0!important;overflow:visible!important;clip:auto!important;clip-path:none!important;white-space:nowrap;font:450 13.5px/1 Inter,system-ui,sans-serif}
@media (min-width:761px){${N} .pc-fbtn{display:none!important}}
/* the categories: a row of words */
${N} .v9-cats{padding:26px 0 8px!important;margin:0!important}
${N} .v9-cat-row{display:flex!important;flex-wrap:wrap;justify-content:center;gap:10px 34px!important;overflow:visible!important;padding:0!important;margin:0!important}
${N} .v9-cat{flex:none!important;width:auto!important;min-width:0!important;padding:6px 0!important;gap:0!important}
${N} .v9-cat-ic{display:none!important}
${N} .v9-cat-l{font:500 11.5px/1 Inter,system-ui,sans-serif!important;letter-spacing:.16em!important;text-transform:uppercase;color:var(--ink)!important;opacity:.68;transition:opacity .15s ease}
${N} .v9-cat:is(:hover,.is-on) .v9-cat-l{opacity:1}
${N} .v9-cat.is-on .v9-cat-l{text-decoration:underline;text-underline-offset:6px}
@media (max-width:640px){${N} .v9-cat-row{flex-wrap:nowrap;justify-content:flex-start;overflow-x:auto!important;gap:26px!important;padding:0 16px!important;scrollbar-width:none}${N} .v9-cat-row::-webkit-scrollbar{display:none}}
${N} :is(.v9-row,.v9-mini,.v9-all-head,.sty-chip,#sty-chip,.sty-row,.hx-home){display:none!important}
${N} :is(#pc-ask,.pc-askrow,#pd-ask,.pd-ask){display:none!important}
/* the filters: words, not pills */
${N} .toolbar{border:0!important;background:var(--ground)!important;box-shadow:none!important;-webkit-backdrop-filter:none!important;backdrop-filter:none!important}
${N} .toolbar .deck label.search{display:none!important}
${N} .toolbar :is(.deck,.subdeck){border:0!important;background:var(--ground)!important;box-shadow:none!important;-webkit-backdrop-filter:none!important;backdrop-filter:none!important}
@media (min-width:761px){${N} .toolbar .deck{display:none!important}
  /* the filter row sticks at the very top: it used to sit under the search row hidden here, 64px down, with photos showing above it (owner, 1 Dec 2026: "is it bugged?") */
  ${N} .toolbar .subdeck{top:0!important}}
${N} .filters-row{gap:4px 26px!important;padding-block:18px 14px!important;border-bottom:1px solid var(--line)}
${N} .filters-row :is(.csel,.fsel,.price-ctrl){background:none!important;border:0!important;box-shadow:none!important}
html:not(.hub)[data-niche] body .filters-row .fsel:has(#f-type){display:none!important}
${N} .filters-row :is(.cselbtn,.price-btn,.saved-chip,.csel>button,.fsel button){height:auto!important;min-height:0!important;padding:6px 0!important;border:0!important;border-radius:0!important;background:none!important;box-shadow:none!important;color:var(--ink)!important;font:450 13.5px/1 Inter,system-ui,sans-serif!important;letter-spacing:0!important}
${N} .filters-row :is(.cselbtn,.price-btn,.saved-chip):is(:hover,[aria-expanded="true"],[aria-pressed="true"]){text-decoration:underline;text-underline-offset:5px}
${N} .filters-row .saved-chip svg{display:none!important}
${N} .filters-row :is(.fsel:has(#f-color),.fsel:has(#f-gender),.fsel:has(#f-source),.pc-dens,.pc-div){display:none!important}
${N} .filters-row .count{font:450 13.5px/1 Inter,system-ui,sans-serif!important;color:var(--muted)!important}
/* the finds: soft tiles, no frames */
${N} ${G}{grid-template-columns:repeat(4,minmax(0,1fr))!important;gap:52px 26px!important;padding-top:34px!important}
@media (max-width:1100px){${N} ${G}{grid-template-columns:repeat(3,minmax(0,1fr))!important;gap:44px 20px!important}}
@media (max-width:700px){${N} ${G}{grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:30px 12px!important;padding-top:22px!important}}
${N} ${G}${G}>.card.card{padding:0!important;border:0!important;border-radius:0!important;background:none!important;box-shadow:none!important;transform:none!important}
${N} ${G}>.card .thumb{aspect-ratio:4/5!important;border:0!important;border-radius:0!important;background:var(--well)!important;overflow:hidden}
${N} ${G}>.card .thumb img.pimg{box-sizing:border-box;width:100%!important;height:100%!important;padding:11%!important;object-fit:contain!important;border-radius:0!important;transition:transform .5s cubic-bezier(.22,1,.36,1)}
@media (hover:hover){${N} ${G}>.card:hover .thumb img.pimg{transform:scale(1.035)}}
${N} ${G}>.card .tbadges{display:none!important}
${N} ${G}>.card .fav{top:8px!important;right:8px!important;width:32px!important;height:32px!important;background:none!important;border:0!important;box-shadow:none!important;color:var(--ink)!important;opacity:.32}
${N} ${G}>.card .fav[aria-pressed="true"]{opacity:1}
@media (hover:hover){${N} ${G}>.card .fav{opacity:0;transition:opacity .15s ease}${N} ${G}>.card:hover .fav,${N} ${G}>.card .fav:is(:focus-visible,[aria-pressed="true"]){opacity:.9}}
${N} ${G}>.card :is(.body,.price-row,.card-acts,.thumb)::before,${N} ${G}>.card :is(.body,.price-row,.card-acts)::after,${N} ${G}>.card::before,${N} ${G}>.card::after{content:none!important}
${N} ${G}>.card :is(.body,.price-row,.card-acts){border:0!important;box-shadow:none!important;background:none!important}
${N} ${G}>.card .body{display:grid!important;grid-template-columns:1fr auto;gap:5px 12px!important;padding:14px 0 0!important;align-items:baseline}
${N} ${G}>.card .brand-line{grid-column:1/-1;font:500 10.5px/1 Inter,system-ui,sans-serif!important;letter-spacing:.16em!important;text-transform:uppercase;color:var(--muted)!important}
${N} ${G}>.card a.title{grid-column:1/-1;font:400 20px/1.18 ${SERIF}!important;letter-spacing:-.004em!important;color:var(--ink)!important;min-height:0!important;margin:0!important;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
${N} ${G}>.card .price-row{display:block!important;margin:2px 0 0!important}
${N} ${G}>.card .price{font:450 14px/1 Inter,system-ui,sans-serif!important;color:var(--ink)!important;font-variant-numeric:tabular-nums}
${N} ${G}>.card :is(.cat,.starcount){display:none!important}
${N} ${G}>.card .card-acts{display:block!important;margin:0!important;padding:0!important;position:static!important}
${N} ${G}>.card .buy-pill{display:inline!important;height:auto!important;min-height:0!important;padding:0!important;border:0!important;border-radius:0!important;background:none!important;box-shadow:none!important;color:var(--ink)!important;font:500 10.5px/1 Inter,system-ui,sans-serif!important;letter-spacing:.16em!important;text-transform:uppercase;opacity:.68;text-decoration:underline;text-decoration-color:transparent;text-underline-offset:5px;transition:opacity .15s ease,text-decoration-color .15s ease}
${N} ${G}>.card .buy-pill:hover{opacity:1;text-decoration-color:currentColor}
@media (max-width:700px){${N} ${G}>.card a.title{font-size:17px!important}}
/* a tile that waits for its photo (a find opened early, more finds loading) is the site's tile, not the main site's grey.
   The app sets --sk-tile on cut-outs with a selector list that holds an id, so the dark rule lists the same parts */
html[data-niche]{--sk-tile:var(--well);--sk-band:rgba(255,255,255,.5)}
html:root[data-theme="dark"][data-niche],html:root[data-theme="dark"][data-niche] :is(.pc-cut,.sk-card .sk-im,#drawer .sim-skel .sim-thumb,#drawer .gmain.pc-wait,#drawer .thumbs .pc-sk,#grid>.card .thumb){--sk-tile:${site.cut};--sk-band:rgba(255,255,255,.06)}
@media (prefers-color-scheme:dark){html:root:not([data-theme="light"])[data-niche],html:root:not([data-theme="light"])[data-niche] :is(.pc-cut,.sk-card .sk-im,#drawer .sim-skel .sim-thumb,#drawer .gmain.pc-wait,#drawer .thumbs .pc-sk,#grid>.card .thumb){--sk-tile:${site.cut};--sk-band:rgba(255,255,255,.06)}}
html:root[data-theme="dark"][data-niche] :is(.card .thumb,.gmain,.sim-thumb,.ftile,.pcs-well,.ci,.pimg,.thumbs>a,.thumbs>button,.thumbs .qcthumb-btn).pc-cut{--well:${site.cut};--sk-tile:${site.cut};background:${site.cut}!important}
@media (prefers-color-scheme:dark){html:root:not([data-theme="light"])[data-niche] :is(.card .thumb,.gmain,.sim-thumb,.ftile,.pcs-well,.ci,.pimg,.thumbs>a,.thumbs>button,.thumbs .qcthumb-btn).pc-cut{--well:${site.cut};--sk-tile:${site.cut};background:${site.cut}!important}}
/* the find: one ink button */
html[data-niche] [data-ag]{--ag1:var(--fill)!important;--ag2:var(--fill)!important;--agi:var(--fill-ink)!important}
${tourCss}${findCss(site)}${baseCss(site)}/* the footer */
.niche-foot{margin:18px 0 0;font:400 13.5px/1.6 Inter,system-ui,sans-serif;color:var(--muted)}
.niche-foot a{color:inherit;text-decoration:underline;text-underline-offset:3px}
/* the footer's last line is one paragraph with a link in it (the footer's rows are flex rows, which broke it in three) */
${N} footer .seo-disc{display:block!important}
${N} footer .seo-disc a{display:inline!important;color:inherit!important;text-decoration:underline;text-underline-offset:3px}
</style>`;
// The general site's own shapes (Rep Spreadsheet, 3 Dec 2026; Haul Helper since that evening). The shared look above is square and serif; here the same
// parts are soft and sans: one bold line, one filled search field, the categories as words with a soft pill under the
// chosen one, rounded photo tiles, round buttons. White and near black, and one blue for the main action (`--fill`).
// --rs-r: what the shared look's square corners become on this site (faced() below swaps them for this variable).
const R = `html[data-niche="repsheet"] body`, RH = `html[data-niche="repsheet"]`;
// the site's mark (the extension's: extensions/haul-helper/tools/icons.js): in the header and on the sign-up card
const HH_MARK = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Cdefs%3E%3ClinearGradient id='g' x1='0' y1='0' x2='0' y2='1'%3E%3Cstop offset='0' stop-color='%234AA3FF'/%3E%3Cstop offset='1' stop-color='%230A66F0'/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect width='64' height='64' rx='14.5' fill='url(%23g)'/%3E%3Cg fill='none' stroke='%23fff' stroke-linecap='round' stroke-linejoin='round' stroke-width='4.6'%3E%3Cpath d='M15 25v-5.5a4.5 4.5 0 0 1 4.5-4.5H25'/%3E%3Cpath d='M39 15h5.5a4.5 4.5 0 0 1 4.5 4.5V25'/%3E%3Cpath d='M49 39v5.5a4.5 4.5 0 0 1-4.5 4.5H39'/%3E%3Cpath d='M25 49h-5.5a4.5 4.5 0 0 1-4.5-4.5V39'/%3E%3Cpath d='M24.5 32.5l5.2 5.2L40 26.8' stroke-width='5'/%3E%3C/g%3E%3C/svg%3E")`;
// The category row has two looks. The general site's: soft cards with the app's category photos. Bob Grisch's site keeps
// the row of words (WORD_CATS): those photos show finds that are not in his sheet (his site has only his products).
const REP_CATS = `/* the categories: soft cards with a picture of what is inside (owner, 4 Dec 2026, on the row of grey words: "make
   these look better and more highlited and show more what they actually are"). The app's own category photos
   (/img/cat/), which the shared look hides. The chosen one has the site's colour around it. */
${R} .v9-cats{padding:28px 0 12px!important}
${R} .v9-cat-row{gap:10px!important;justify-content:center!important}
${R} .v9-cat{flex:1 1 0!important;min-width:100px!important;max-width:164px;flex-direction:column!important;align-items:center!important;gap:9px!important;padding:14px 6px 13px!important;border-radius:20px!important;background:var(--surface-2)!important;box-shadow:inset 0 0 0 0 var(--fill);transition:background-color .2s ease,box-shadow .2s ease}
${R} .v9-cat .v9-cat-ic{display:grid!important;place-items:center;width:60px!important;height:60px!important;border-radius:0!important;background:none!important;box-shadow:none!important;outline:0!important;transform:none!important;overflow:visible!important}
${R} .v9-cat-ph img{width:100%!important;height:100%!important;object-fit:contain;transition:transform .35s cubic-bezier(.2,.8,.2,1),opacity .3s ease!important}
${R} .v9-cat-l{font:600 13.5px/1.2 ${SANS}!important;letter-spacing:-.008em!important;text-transform:none!important;opacity:1!important;color:var(--ink)!important;text-decoration:none!important;transition:color .2s ease}
@media (hover:hover){${R} .v9-cat:hover{background:color-mix(in srgb,var(--ink) 8%,var(--ground))!important}${R} .v9-cat:hover .v9-cat-ph img{transform:translateY(-3px) scale(1.07)}}
${R} .v9-cat-ph img[src*="/img/cat/headwear."]{width:84%!important;height:84%!important}
${R} .v9-cat-ph img[src*="/img/cat/outerwear."]{width:92%!important;height:92%!important}
${R} .v9-cat:active .v9-cat-ph img{transform:scale(.95)}
${R} .v9-cat.is-on{background:color-mix(in srgb,var(--fill) 9%,var(--ground))!important;box-shadow:inset 0 0 0 2px var(--fill)}
${R} .v9-cat.is-on .v9-cat-l{color:var(--accent)!important}
${R} .v9-cat:focus-visible{outline:2px solid var(--fill)!important;outline-offset:2px}
${RH}[data-theme="dark"] body .v9-cat:not(.is-on){background:#27272A!important}
@media (prefers-color-scheme:dark){${RH}:not([data-theme="light"]) body .v9-cat:not(.is-on){background:#27272A!important}}
@media (hover:hover){${RH}[data-theme="dark"] body .v9-cat:not(.is-on):hover{background:#333337!important}}
@media (max-width:640px){${R} .v9-cats{padding:20px 0 8px!important}${R} .v9-cat-row{gap:8px!important}${R} .v9-cat{flex:0 0 84px!important;min-width:84px!important;padding:12px 4px 11px!important;border-radius:18px!important;gap:7px!important}${R} .v9-cat .v9-cat-ic{width:46px!important;height:46px!important}${R} .v9-cat-l{font-size:12.5px!important}}
@media (prefers-reduced-motion:reduce){${R} .v9-cat-ph img{transition:none!important;transform:none!important}}
`;
const WORD_CATS = `/* the categories: words, a soft pill under the one you point at, ink under the chosen one */
${R} .v9-cats{padding:22px 0 2px!important}
${R} .v9-cat-row{gap:4px!important}
${R} .v9-cat{padding:10px 16px!important;border-radius:999px!important;transition:background .15s ease}
${R} .v9-cat-l{font:500 14.5px/1 ${SANS}!important;letter-spacing:-.005em!important;text-transform:none!important;opacity:.74}
@media (hover:hover){${R} .v9-cat:hover{background:var(--surface-2)!important}${R} .v9-cat:hover .v9-cat-l{opacity:1}}
${R} .v9-cat.is-on{background:var(--fill)!important}
${R} .v9-cat.is-on .v9-cat-l{color:var(--fill-ink)!important;opacity:1;text-decoration:none!important}
@media (max-width:640px){${R} .v9-cat-row{gap:2px!important}}
@media (min-width:640.02px) and (max-width:819.98px){${R} .v9-cat{padding-inline:13px!important}}
`;
const REP_SKIN = `
/* ---- Rep Spreadsheet: its own shapes ---- */
${RH}{--rs-r:12px;--rs-b:14px;--rs-c:24px}
/* round buttons: the Buy button and its bar, the page buttons. The menu that opens from Buy is a soft box */
${R} :is(.buy-dd[data-ag],.buy-split[data-ag],.d-buybar,.buybar,.btn,.tw-btn,.nh-code button,.fs-show,.fs-clear,.pp-show,.ms-done){--rs-b:999px}
${R} :is(.buy-dd .buy-dd-menu,.buy-split .buy-more>div,.buy-split .buy-more>ul,.buy-menu){--rs-b:16px}
${R} .ms-ck{--rs-b:5px}
${R} :is(.d-buybar,.buybar){padding:8px 8px 8px 22px!important;border-color:var(--line)!important;box-shadow:0 12px 40px -12px rgba(0,0,0,.22)!important}
${FD} .pp-bar::after{font:700 18px/1 ${SANS}!important;letter-spacing:-.035em!important}
${N} #gate .gate-logo-img::after{font:700 19px/1 ${SANS}!important;letter-spacing:-.035em!important}
/* the find: the brand as a quiet word, the name bold, the price plain */
${FD} .d-brand{font:500 13.5px/1.3 ${SANS}!important;letter-spacing:0!important;text-transform:none!important;color:var(--muted)!important}
${FD} h1.d-title{font-size:clamp(28px,2.4vw,40px)!important;line-height:1.08!important;letter-spacing:-.03em!important}
${FD} .d-price .p{font:600 30px/1 ${SANS}!important;letter-spacing:-.03em!important}
${R} :is(.d-buybar,.buybar) .bb-price{font:600 21px/1.1 ${SANS}!important;letter-spacing:-.025em!important}
${FD} :is(.gmain,.sim-thumb){--rs-r:20px}
${FD} .qcthumb-btn{--rs-r:12px;overflow:hidden}
${FD} .qcthumb-btn.on{box-shadow:inset 0 0 0 2px var(--ink)!important}
/* a find's own page: the same parts */
${FP} :is(.pd-media>.pimg,.pd-media .pimg){--rs-r:20px}
${FP} .thumbs>:is(a,button){--rs-r:12px;overflow:hidden}
${FP} .thumbs>.on,${FP} .qcs a.on{box-shadow:inset 0 0 0 2px var(--ink)!important}
${FP} .qcs a{--rs-r:12px;overflow:hidden}
/* type */
${R} :is(h1,h2,.v9-hero-h,.hx-top h1,.hx-title,.hx-h2,.sp-h,.pp-title,.pt h1,.gh1,.seo-in h2){font-weight:650!important;letter-spacing:-.022em!important}
${R} :is(h2.sec-label,summary h2,summary h3,.v9-vh){font-weight:600!important;letter-spacing:-.005em!important}
${R} .hero h1.hero-h.v9-hero-h{font-weight:680!important;letter-spacing:-.038em!important;font-size:clamp(38px,3.4vw + 18px,72px)!important;line-height:1.03!important}
html.hub[data-niche="repsheet"] body .hero h1.hero-h.v9-hero-h{font-size:clamp(30px,2vw + 18px,48px)!important}
html[data-niche="repsheet"][data-sp] body .hero h1.spx-h1{font-weight:680!important;letter-spacing:-.038em!important;font-size:clamp(38px,3.4vw + 18px,72px)!important}
/* header: the mark and the name on the left, bold. The mark is the extension's (extensions/haul-helper/tools/icons.js) */
${RH} a.brand::after,${RH} header.h .w>a:first-child::after{font:700 19px/1 ${SANS};letter-spacing:-.035em}
${RH} a.brand,${RH} header.h .w>a:first-child{display:inline-flex!important;align-items:center!important;gap:9px!important}
${RH} a.brand::before,${RH} header.h .w>a:first-child::before{content:"";flex:none;width:26px;height:26px;background:${HH_MARK} center/contain no-repeat}
@media (max-width:999px){${RH} a.brand,${RH} header.h .w>a:first-child{gap:8px!important}${RH} a.brand::before,${RH} header.h .w>a:first-child::before{width:24px;height:24px}}
@media (min-width:1000px){
  ${R} .mast-row>a.brand,${R} header.h .w>a:first-child{position:static!important;transform:none!important;margin:0 40px 0 0!important}
}
@media (max-width:999px){${R} .mast-row>a.brand::after,${R} header.h .w>a:first-child::after{width:auto;font-size:18px}}
@media (max-width:339.98px){${RH} a.brand::after,${RH} header.h .w>a:first-child::after{font-size:16.5px}}
/* the homepage: the line, then the search field */
html:not(.hub)[data-niche="repsheet"] body .hero .v9-hero-in{padding:clamp(40px,7vh,92px) var(--_gut,24px) 26px!important}
html:not(.hub)[data-niche="repsheet"] body .v9-hero-sub{margin:16px auto 0!important;max-width:66ch!important;font-size:16.5px!important;text-wrap:balance}
html[data-niche="repsheet"][data-sp] body .hero .v9-hero-in{padding:clamp(40px,7vh,92px) var(--_gut,24px) 26px!important}
${R} :is(.v9-hero-search,.spx-form){width:min(580px,100%)!important;max-width:580px!important;height:58px!important;margin:32px auto 0!important;padding:0 9px 0 22px!important;border:1px solid transparent!important;border-radius:999px!important;background:var(--surface-2)!important;transition:background .18s ease,border-color .18s ease,box-shadow .18s ease}
${R} :is(.v9-hero-search,.spx-form):focus-within{background:var(--surface)!important;border-color:var(--line-2)!important;box-shadow:0 8px 30px rgba(0,0,0,.08)!important}
${R} :is(.v9-hero-search,.spx-form)>svg{display:block!important;position:static!important;transform:none!important;flex:none;width:20px;height:20px;margin:0 12px 0 0!important;color:var(--muted)}
${R} :is(.v9-hero-search,.spx-form) input{font-size:17px!important;letter-spacing:-.005em}
${R} :is(.v9-hero-search .v9-s-go,.spx-form .spx-go){width:40px!important;height:40px!important;border-radius:50%!important;color:var(--muted)!important;transition:background .18s ease,color .18s ease}
${R} :is(.v9-hero-search,.spx-form) input:not(:placeholder-shown)~:is(.v9-s-go,.spx-go){background:var(--fill)!important;color:var(--fill-ink)!important}
/* the search that opens from the header: the same filled field */
${R} .pcs-ov .pcs-fld{height:48px!important;padding:0 18px!important;border:1px solid transparent!important;border-radius:999px!important;background:var(--surface-2)!important}
${R} .pcs-ov .pcs-fld:focus-within{border-color:var(--line-2)!important}
${R} .pcs-ov .pcs-fld>svg{display:block!important;flex:none;width:18px;height:18px;margin-right:10px;color:var(--muted)}
/* the extension's line over the home page's title (EXT_CHIP): not on phones, where it cannot be installed */
${R} .xt-chip{display:flex;width:fit-content;align-items:center;gap:8px;margin:0 auto 24px;padding:5px 12px 5px 6px;border-radius:999px;background:var(--surface-2);color:var(--ink)!important;font:500 13px/1 ${SANS};text-decoration:none!important;transition:background-color .2s ease}
${R} .xt-chip i{flex:none;width:22px;height:22px;background:${HH_MARK} center/contain no-repeat}
${R} .xt-chip b{font-weight:600}
${R} .xt-chip em{font-style:normal;color:var(--muted)}
${R} .xt-chip svg{flex:none;color:var(--muted);transition:transform .2s ease}
@media (hover:hover){${R} .xt-chip:hover{background:color-mix(in srgb,var(--ink) 8%,var(--ground))}${R} .xt-chip:hover svg{transform:translateX(2px)}}
@media (max-width:640px){${R} .xt-chip{display:none}}
@media (min-width:640.02px){html:not(.hub)[data-niche="repsheet"] body .hero .v9-hero-in:has(.xt-chip){padding-top:clamp(28px,5vh,72px)!important}}
${R} #seo .seo-ext{margin-top:10px!important}
${R} #seo .seo-ext a{color:var(--ink);font-weight:500;text-decoration:underline;text-underline-offset:3px;text-decoration-color:var(--line-2)}
${REP_CATS}/* the finds: rounded tiles, the name and the price */
${R} ${G}{gap:40px 20px!important}
${R} ${G}>.card .thumb{border-radius:20px!important}
${R} ${G}>.card .body{padding:13px 4px 0!important;gap:4px 10px!important}
${R} ${G}>.card .brand-line{font:500 12.5px/1.2 ${SANS}!important;letter-spacing:0!important;text-transform:none!important}
${R} ${G}>.card a.title{font:500 15px/1.32 ${SANS}!important;letter-spacing:-.008em!important}
${R} ${G}>.card .price{font:600 14.5px/1 ${SANS}!important}
${R} ${G}>.card .price-row{align-self:center}
${R} ${G}>.card .buy-pill{display:inline-flex!important;align-items:center;height:28px!important;padding:0 13px!important;border-radius:999px!important;background:var(--surface-2)!important;font:600 12.5px/1 ${SANS}!important;letter-spacing:0!important;text-transform:none!important;opacity:1!important;text-decoration:none!important;transition:background .15s ease,color .15s ease}
@media (hover:hover){${R} ${G}>.card .buy-pill:hover{background:var(--fill)!important;color:var(--fill-ink)!important}}
@media (max-width:700px){${R} ${G}{gap:26px 12px!important}${R} ${G}>.card .thumb{border-radius:16px!important}${R} ${G}>.card a.title{font-size:14px!important}}

/* the photo viewer: a quiet dark sheet over a blurred page, and a cut-out sits on a light tile (through its clear parts the page showed) */
${R} .pc-qclb{background:rgba(11,11,12,.9)!important;-webkit-backdrop-filter:blur(28px);backdrop-filter:blur(28px)}
${R} .pc-qclb img{background:#F5F5F7;border-radius:20px!important;box-shadow:none!important}
${R} .pc-qclb-x{border-radius:999px!important;font-size:22px!important}
/* server cards (the style pages, the rows under a find's page, a guide's finds): the same tile as the app's */
${R} main .g>.c .ci{--rs-r:20px}
${R} main .g>.c .cb{padding:13px 4px 0!important;gap:4px!important}
${R} main .g>.c .cbr{font:500 12.5px/1.2 ${SANS}!important}
${R} main .g>.c .ct{font:500 15px/1.32 ${SANS}!important;letter-spacing:-.008em!important}
${R} main .g>.c .ca{align-items:center!important;padding:6px 4px 0!important}
${R} main .g>.c .cp{font:600 14.5px/1 ${SANS}!important}
${R} main .g>.c .cbuy{display:inline-flex!important;align-items:center;height:28px!important;padding:0 13px!important;margin:0!important;border-radius:999px!important;background:var(--surface-2)!important;font:600 12.5px/1 ${SANS}!important;letter-spacing:0!important;text-transform:none!important;text-decoration:none!important;transition:background .15s ease,color .15s ease}
@media (hover:hover){${R} main .g>.c .cbuy:hover{background:var(--fill)!important;color:var(--fill-ink)!important}}
@media (max-width:700px){${R} main .g>.c .ci{--rs-r:16px}${R} main .g>.c .ct{font-size:14px!important}}
/* tablets. From 561 to 719px the app wraps its header and, without a Sign in, nothing pushed the search and the globe
   to the right; from 720px Menu stood beside the name. The phone's one row (name, then search, Menu and the globe on
   the right) holds up to 999px. From 1000 to 1099px the app hides the menu's words, and this header has no Menu
   there: the words show from 1000px. */
@media (min-width:560.02px) and (max-width:999.98px){
  ${R} .mast-row,${R} header.h .w{flex-wrap:nowrap!important;justify-content:flex-start!important;column-gap:0!important;row-gap:0!important;align-items:center!important}
  ${R} header.h .w{padding-top:0!important;padding-bottom:0!important}
  ${R} .mast-row>a.brand,${R} header.h .w>a:first-child{flex:none!important;margin-right:0!important}
  ${R} .pcs-hd{order:1!important;flex:1 1 0!important;min-width:44px!important;display:flex!important;justify-content:flex-end!important;margin:0!important}
  ${R} :is(.v9-nav,header.h nav){order:2!important;flex:none!important;margin:0 14px 0 6px!important}
  ${R} #tools-btn{margin:0!important}
  ${R} .tools-menu{left:auto!important;right:0!important;transform-origin:top right!important}
  ${R} :is(.mast-tools,header.h .hr){order:4!important;flex:none!important;margin-left:0!important;padding:0!important;gap:0!important}
  /* (4 Dec 2026) under 720px the app's .mast-tools is display:contents, so "Sign in" is an item of the row itself:
     without an order of its own it stood glued to the name, on the left, from 561 to 719px */
  ${R} #auth-btn{order:3!important}
  ${R} #set-btn{order:4!important;flex:none!important;margin:0 -10px 0 2px!important}
}
/* one header height on every page and width: the app's row was 56px from 720px up and a server page's 72px, so the
   name moved 8px between the home page and a guide or a find's page */
@media (min-width:560.02px){${R} .mast-row{height:72px!important;min-height:72px!important;padding-block:0!important}}
@media (min-width:1000px) and (max-width:1099.98px){
  ${R} .v9-nav>.v9-nl:not([href="/guides"]),${R} header.h nav>a:not([href="/guides"]){display:flex!important}
  ${R} :is(.v9-nl,header.h nav>a){margin-right:19px!important}   /* four words since "Extension" (4 Dec 2026): in French the globe stood 11px outside at 1000px */
}
/* tablets, the parts under the header. One filter control: the words in a row from 561px (the phone's Filters button
   and its deck stayed above them up to 760px), and the count with them from 720px, where it fits. Without the deck the row sticks to the top of the screen when
   the page scrolls (it hung 64px down, under where the deck was), and a row that slides keeps its left margin on a
   touch screen (the app's snap pulled the first word to the screen's edge). The categories are one row at
   every width under 1100px: in the middle when they fit, sliding when they do not (from 641px they wrapped, one word
   alone on a second line; in Spanish the row needs 886px). A sliding row runs to the edges of the screen (it was cut
   off inside the page's margin) and starts on the tiles' left edge. */
@media (min-width:560.02px){${R} .toolbar .deck{display:none!important}${R} .toolbar .subdeck{top:0!important}}
@media (min-width:560.02px) and (max-width:719.98px){${R} .filters-row .count{display:none!important}${R} .filters-row{column-gap:18px!important}}
${R} .filters-row{scroll-padding-inline:22px}
@media (max-width:1099.98px){
  ${R} .v9-cat-row{flex-wrap:nowrap!important;justify-content:flex-start!important;overflow-x:auto!important;scrollbar-width:none;margin-inline:-24px!important;padding:2px 22px!important;scroll-padding-inline:22px}
  ${R} .v9-cat-row::-webkit-scrollbar{display:none}
  ${R} .v9-cat-row>:first-child{margin-left:auto!important}
  ${R} .v9-cat-row>:last-child{margin-right:auto!important}
}
@media (max-width:560px){${R} .v9-cat-row{margin-inline:-16px!important}}
@media (min-width:1100px){${R} .v9-cat-row{margin-inline:-2px!important}}
/* how to order: the offer is a soft card and its Copy a pill (both kept the square ink frame: their corners are set
   without !important, which faced() does not turn) */
${R} .nh .nh-offer{padding:28px 28px 24px!important;border:0!important;border-radius:24px!important;background:var(--surface-2)!important}
${R} .nh .nh-code{border-top:1px solid var(--line-2)!important}
${R} .nh .nh-code button{border:0!important;border-radius:999px!important;background:var(--ground)!important;transition:background .15s ease,color .15s ease}
@media (hover:hover){${R} .nh .nh-code button:hover{background:var(--fill)!important;color:var(--fill-ink)!important}}
@media (max-width:560px){${R} .nh .nh-offer{padding:24px 22px 22px!important;border-radius:20px!important}}
/* /how-to-order with the site's own video (5 Dec 2026): the title on the left, the video as a phone shaped card on the right */
${R} .nh .nh-hero{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:clamp(32px,6vw,96px);align-items:center}
${R} .nh .nh-vid{position:relative;width:clamp(240px,24vw,300px);aspect-ratio:9/16;margin:0;overflow:hidden;border-radius:28px;background:#E4E5E9;box-shadow:0 0 0 1px var(--line),0 40px 80px -40px rgba(10,16,30,.5)}
${R} .nh .nh-vid :is(.nh-play,video){position:absolute;inset:0;width:100%;height:100%}
${R} .nh .nh-vid video{object-fit:cover;background:#E4E5E9}
${R} .nh .nh-play{display:block;padding:0;border:0;background:none;cursor:pointer;-webkit-tap-highlight-color:transparent}
${R} .nh .nh-play img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;transition:transform .6s cubic-bezier(.2,.8,.2,1)}
${R} .nh .nh-play::after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,rgba(0,0,0,0) 60%,rgba(0,0,0,.5))}
${R} .nh .nh-pi{position:absolute;left:50%;top:50%;z-index:1;display:grid;place-items:center;width:68px;height:68px;margin:-34px 0 0 -34px;border-radius:999px;background:var(--fill);color:#fff;box-shadow:0 14px 32px -8px rgba(0,113,227,.6);transition:transform .25s cubic-bezier(.2,.8,.2,1)}
${R} .nh .nh-pi svg{width:26px;height:26px;margin-left:3px}
${R} .nh .nh-vm{position:absolute;left:18px;right:18px;bottom:16px;z-index:1;display:flex;justify-content:space-between;gap:12px;color:#fff;font:600 14px/1.2 ${SANS};text-align:left}
${R} .nh .nh-vm b{font-weight:500;opacity:.85;font-feature-settings:"tnum" 1}
@media (hover:hover){${R} .nh .nh-play:hover img{transform:scale(1.03)}${R} .nh .nh-play:hover .nh-pi{transform:scale(1.06)}}
${R} .nh .nh-play:active .nh-pi{transform:scale(.96)}
${R} .nh .nh-play:focus-visible{outline:2px solid var(--fill);outline-offset:-2px;border-radius:28px}
@media (max-width:760px){${R} .nh .nh-hero{grid-template-columns:minmax(0,1fr);gap:28px}${R} .nh .nh-vid{width:min(64vw,280px);justify-self:center}}
@media (prefers-reduced-motion:reduce){${R} .nh :is(.nh-play img,.nh-pi){transition:none}}
/* tool pages. A step's number stands before its words: it sat on the corner of the icon tile, and with the tile gone
   on the words themselves ("Pas(1) any link"). On phones the title starts at the page's left edge: it stood 52px in,
   beside the place of the hidden icon. */
${R} main .tk-below .ic-steps li::after{position:static!important;order:-1;flex:none;min-width:20px!important;height:20px!important;font:600 11px/20px ${SANS}!important}
${R} main .tk-hero>h1{grid-column:1/-1!important}
/* a hairline keeps straight ends: these parts have a line on one side only, and the rounded corners bent its ends */
${R} main :is(.faq>details,aside.sx,nav.toc,aside.ga-how,section.ga-end,.tk-flow li>a){border-radius:0!important}
/* the closing section of a tool page and of the brand list ends in its button (the title and one sentence stood alone,
   with nothing to tap); its search stays out, the header has one */
${R} main aside.sx .sx-r{display:block!important;margin:20px 0 0!important}
${R} main aside.sx .sx-f{display:none!important}
${R} main aside.sx .sx-b{display:inline-flex!important;align-items:center;height:46px;padding:0 24px!important;border:0!important;border-radius:999px!important;background:var(--fill)!important;color:var(--fill-ink)!important;font:600 14.5px/1 ${SANS}!important;text-decoration:none!important;transition:background .15s ease}
@media (hover:hover){${R} main aside.sx .sx-b:hover{background:var(--fill-hover)!important}}
/* ---- owner, 4 Dec 2026 ---- */
/* the card's opt-in line is small print ("make this way smaller"): 10px beside a 10px box (13px and 15px: the line was
   as wide as the button over it). It keeps 24px of height to tap. One more name than the shared card's rules, which
   come later in the page. */
${R} #gate label.gate-optin{min-height:24px;margin-top:6px!important;gap:5px!important;font-size:10px!important;line-height:1.2!important}
${R} #gate label.gate-optin input{width:10px!important;height:10px!important}
${R} #gate #gate-guest{margin-top:2px!important}
/* the tour's agent step ("make it autoselected oopbuy and make oopbuy highlited"): the chosen agent wears the site's
   colour, a 2px frame, a light tint and a check; the recommended one keeps a tinted frame and its label as a filled
   pill also when another agent is chosen. (The tour always starts on the default agent: TOUR_PATCHES.) */
${R} #tut-pop .tw-t{transition:border-color .18s ease,background-color .18s ease,box-shadow .18s ease,transform .12s ease!important}
${R} #tut-pop .tw-t.on{border-color:var(--fill)!important;box-shadow:inset 0 0 0 1px var(--fill)!important;background:color-mix(in srgb,var(--fill) 8%,transparent)!important}
@media (hover:hover){${R} #tut-pop .tw-t:not(.on):hover{border-color:color-mix(in srgb,var(--fill) 45%,var(--line-2))!important;background:var(--surface-2)!important}}
${R} #tut-pop .tw-t.on::after{display:block!important;top:7px!important;right:7px!important;width:16px!important;height:16px!important;margin:0!important;background:var(--fill)!important;animation:hh-pop .3s cubic-bezier(.2,.9,.3,1.35) both}
${R} #tut-pop .tw-t.on::before{display:block!important;top:7px!important;right:7px!important;width:16px!important;height:16px!important;margin:0!important;background:var(--fill-ink)!important;-webkit-mask-size:10px 10px!important;mask-size:10px 10px!important;animation:hh-pop .3s cubic-bezier(.2,.9,.3,1.35) both}
${R} #tut-pop #tw-ag .tw-t.tw-feat{padding:26px 62px 22px 20px!important;border-color:color-mix(in srgb,var(--fill) 36%,var(--line-2))!important}
${R} #tut-pop #tw-ag .tw-t.tw-feat.on{border-color:var(--fill)!important}
${R} #tut-pop #tw-ag .tw-t.tw-feat .tw-badge{top:-11px!important;left:16px!important;padding:0 10px!important;border-radius:999px!important;background:var(--fill)!important;color:var(--fill-ink)!important;font:600 11.5px/22px ${SANS}!important;letter-spacing:0!important}
${R} #tut-pop #tw-ag .tw-t.tw-feat.on::after{top:50%!important;right:18px!important;width:26px!important;height:26px!important;margin-top:-13px!important}
${R} #tut-pop #tw-ag .tw-t.tw-feat.on::before{top:50%!important;right:18px!important;width:26px!important;height:26px!important;margin-top:-13px!important;background:var(--fill-ink)!important;-webkit-mask-size:14px 14px!important;mask-size:14px 14px!important}
@keyframes hh-pop{from{opacity:0;transform:scale(.4)}to{opacity:1;transform:none}}
/* the finish ("some kind of checkmark animation or something satisfying when you finish the signup process"): the
   app's check is back, in the site's colour: it pops in, draws itself and a ring runs out from it, with one soft burst
   of confetti (TOUR_PATCHES gives it the site's colours); then the title, each row and each find rise in, one after
   another, and the button last. */
${R} #tut-pop .tw-ok{display:block!important;width:56px!important;height:56px!important;margin:4px 0 16px}
${R} #tut-pop .tw-ok circle{fill:var(--fill)}
${R} #tut-pop .tw-ok path{stroke:var(--fill-ink)}
${R} #tut-pop .tw-ok::after{border-color:var(--fill)}
${R} #tut-pop .tw-confetti{display:block!important}
${R} #tut-pop .tw-end-hd{align-items:center!important;text-align:center!important}
${R} #tut-pop .tw-end-hd h2{margin:0 0 8px!important}
${R} #tut-pop .tw-end.play .tw-end-hd h2{animation-delay:.24s}
${R} #tut-pop .tw-end.play .tw-end-hd .tw-lead{animation-delay:.3s}
${R} #tut-pop .tw-end.play .tw-sum{animation-delay:.36s}
${R} #tut-pop .tw-end.play .tw-sum li{animation:tw-up .42s ease-out both;animation-delay:calc(.4s + var(--hh-i,0)*.07s)}
${R} #tut-pop .tw-sum li:nth-child(2){--hh-i:1}
${R} #tut-pop .tw-sum li:nth-child(3){--hh-i:2}
${R} #tut-pop .tw-sum li:nth-child(4){--hh-i:3}
${R} #tut-pop .tw-end.play .tw-pick{animation-delay:.6s}
${R} #tut-pop .tw-end.play .tw-pf{animation:hh-rise .5s cubic-bezier(.2,.8,.2,1) both;animation-delay:calc(.66s + var(--hh-i,0)*.06s)}
${R} #tut-pop .tw-pf:nth-child(2){--hh-i:1}
${R} #tut-pop .tw-pf:nth-child(3){--hh-i:2}
${R} #tut-pop .tw-pf:nth-child(4){--hh-i:3}
${R} #tut-pop .tw-pf:nth-child(5){--hh-i:4}
${R} #tut-pop .tw-pf img{transition:transform .25s cubic-bezier(.2,.8,.2,1)}
@media (hover:hover){${R} #tut-pop .tw-pf:hover img{transform:scale(1.04)}}
@keyframes hh-rise{from{opacity:0;transform:translateY(12px) scale(.96)}to{opacity:1;transform:none}}
/* "Show my finds" ("make some kind of animation on this button"): the button is there from the start; once the page
   has landed it swells once, then a soft light runs across it every few seconds and its arrow leans forward with it.
   It lifts under the pointer and gives when pressed. (No fill mode on the swell: a finished animation that kept its
   last frame would hold the button's transform against the pointer rules.) */
${R} #tut-pop .tw-foot.end [data-act="next"]{position:relative;overflow:hidden;isolation:isolate;box-shadow:0 10px 26px -12px color-mix(in srgb,var(--fill) 70%,transparent)!important;transition:transform .18s cubic-bezier(.2,.8,.2,1),box-shadow .18s ease,background-color .15s ease!important;animation:hh-btn .6s cubic-bezier(.3,.7,.3,1) 1.05s}
${R} #tut-pop .tw-foot.end [data-act="next"]::after{content:"";position:absolute;inset:0;z-index:-1;background:linear-gradient(105deg,transparent 32%,rgba(255,255,255,.34) 50%,transparent 68%);transform:translateX(-120%);animation:hh-sheen 3.6s cubic-bezier(.4,0,.2,1) 1.2s infinite;pointer-events:none}
${R} #tut-pop .tw-foot.end [data-act="next"] svg{animation:hh-nudge 3.6s cubic-bezier(.4,0,.2,1) 1.2s infinite}
${R} #tut-pop .tw-foot.end [data-act="next"]:active{transform:scale(.975)!important}
@media (hover:hover){
  ${R} #tut-pop .tw-foot.end [data-act="next"]:hover{transform:translateY(-1px);box-shadow:0 14px 30px -12px color-mix(in srgb,var(--fill) 85%,transparent)!important}
  ${R} #tut-pop .tw-foot.end [data-act="next"]:hover svg{animation:none;transform:translateX(5px)}
}
@keyframes hh-btn{0%,100%{transform:none}45%{transform:scale(1.03)}}
@keyframes hh-sheen{0%{transform:translateX(-120%)}36%,100%{transform:translateX(120%)}}
@keyframes hh-nudge{0%,8%{transform:none}22%{transform:translateX(5px)}36%,100%{transform:none}}
@media (prefers-reduced-motion:reduce){
  ${R} #tut-pop .tw-t.on::before,${R} #tut-pop .tw-t.on::after,${R} #tut-pop .tw-end.play :is(.tw-sum li,.tw-pf),${R} #tut-pop .tw-foot.end [data-act="next"],${R} #tut-pop .tw-foot.end [data-act="next"] svg{animation:none!important;opacity:1}
  ${R} #tut-pop .tw-foot.end [data-act="next"]::after{display:none}
}
/* the header's search is a field, as on Puro Classico ("make search here work the same as it does on puroclassico"):
   you type in the header and the results open under it. It was the word "Search", which opened a box in the middle of
   the page. From 1000px, where the header shows its words; under that the icon opens the search sheet as before. The
   results hang from the field's right edge (the field stands on the right, the app's box starts at its left edge). */
@media (min-width:1000px){
  ${R} .pcs-hd{position:relative!important;display:block!important;flex:0 1 280px!important;width:auto!important;min-width:170px!important;margin:0 0 0 auto!important}
  ${R} .pcs-hf{display:flex!important;align-items:center!important;gap:9px!important;box-sizing:border-box!important;width:100%!important;height:40px!important;min-width:0!important;padding:0 9px 0 15px!important;border:1px solid transparent!important;border-radius:999px!important;background:var(--surface-2)!important;color:var(--muted)!important;transition:background .18s ease,border-color .18s ease,box-shadow .18s ease}
  ${R} .pcs-hf:focus-within{background:var(--surface)!important;border-color:var(--line-2)!important;box-shadow:0 6px 24px rgba(0,0,0,.08)!important}
  ${R} .pcs-hf>svg{display:block!important;flex:none;width:17px!important;height:17px!important}
  ${R} .pcs-hi{font:400 14.5px/1 ${SANS}!important;letter-spacing:-.005em}
  ${R} .pcs-hb{display:none!important}
  ${R} .pcs-hd .pcs-kbd{border-radius:7px!important;border-color:var(--line-2)!important;background:var(--ground);font:500 11px/18px ${SANS}!important}
  ${R} .pcs-hd .pcs-panel{left:auto!important;right:0!important;width:min(560px,100vw - 44px)!important;padding:8px!important;border:1px solid var(--line)!important;border-radius:18px!important;box-shadow:0 24px 60px -24px rgba(0,0,0,.3),0 2px 8px rgba(0,0,0,.05)!important}
}
/* five finds a row on a desktop ("i think we maybe show should more products per row"): the sheet and the same sheet
   under an open find. Four from 900px (it was three up to 1100px), three from 701px, two on a phone. */
@media (min-width:1240px){${R} ${G}{grid-template-columns:repeat(5,minmax(0,1fr))!important;gap:36px 18px!important}}
@media (min-width:900px) and (max-width:1239.98px){${R} ${G}{grid-template-columns:repeat(4,minmax(0,1fr))!important;gap:36px 18px!important}}
/* a find's photo: round buttons on its two sides step through the photos of the view, the listing's or the QC photos
   ("make bottons on the side of the photos to scroll to the left and to the rigth"; the app has the buttons itself
   since 4 Dec 2026 and shows them when the view has more than one photo; this is their look here) */
${R} #drawer .gmain .g-nav{position:absolute;top:50%;z-index:3;display:grid;place-items:center;width:40px;height:40px;margin:-20px 0 0;padding:0;border:0;border-radius:999px;background:rgba(255,255,255,.94);color:#111113;box-shadow:0 1px 2px rgba(0,0,0,.1),0 8px 22px -8px rgba(0,0,0,.32);cursor:pointer;-webkit-tap-highlight-color:transparent;transition:transform .16s cubic-bezier(.2,.8,.2,1),background-color .15s ease,box-shadow .15s ease}
${R} #drawer .gmain .g-nav[hidden]{display:none!important}
${R} #drawer .gmain .g-prev{left:12px}
${R} #drawer .gmain .g-next{right:12px}
${R} #drawer .gmain .g-nav svg{width:20px;height:20px}
${R} #drawer .gmain .g-nav:active{transform:scale(.92)}
${R} #drawer .gmain .g-nav:focus-visible{outline:2px solid var(--fill);outline-offset:2px}
@media (hover:hover){${R} #drawer .gmain .g-nav:hover{background:#FFFFFF;transform:scale(1.06);box-shadow:0 1px 2px rgba(0,0,0,.12),0 10px 26px -8px rgba(0,0,0,.4)}}
@media (max-width:700px){${R} #drawer .gmain .g-nav{width:36px;height:36px;margin-top:-18px}${R} #drawer .gmain .g-prev{left:8px}${R} #drawer .gmain .g-next{right:8px}}
/* ---- the sign-up card and every step of the tour, nicer (owner, 4 Dec 2026: "make the signup steps look even nicer") ----
   The card: the site's mark over the name, the email as a filled field with a soft ring. The tour: a slim progress bar
   beside the close button, word buttons with a soft pill under the pointer, "How ordering works" as four icon tiles on
   a line, the size fields filled and the fit as a segmented control, the agents with their logos, the offer as a soft
   card in the site's colour, the summary as one grouped card. The card's rules carry one class or id more than the
   shared ones, which come later in the page (acctCss). */
${R} #gate .gate-card .gate-logo{margin:0 0 18px!important}
${R} #gate .gate-card .gate-logo-img{display:inline-flex!important;flex-direction:column;align-items:center;gap:12px}
${R} #gate .gate-card .gate-logo-img::before{content:"";width:52px;height:52px;background:${HH_MARK} center/contain no-repeat;filter:drop-shadow(0 10px 14px rgba(10,102,240,.26))}
${R} #gate .gate-card #gate-email-input,${R} #auth-modal .sheet #auth-email{height:52px!important;padding:0 16px!important;border:1px solid transparent!important;border-radius:14px!important;background:var(--surface-2)!important;transition:background-color .15s ease,border-color .15s ease,box-shadow .15s ease}
${R} #gate .gate-card #gate-email-input:focus,${R} #auth-modal .sheet #auth-email:focus{background:var(--surface)!important;border-color:var(--fill)!important;box-shadow:0 0 0 4px color-mix(in srgb,var(--fill) 16%,transparent)!important}
${R} #gate .gate-card #gate-email-send,${R} #auth-modal .sheet #auth-send{height:52px!important}
${R} :is(#gate,#auth-modal) #afx-code{height:60px!important;border:1px solid transparent!important;border-radius:16px!important;background:var(--surface-2)!important;font:600 28px/1 ${SANS}!important;letter-spacing:.3em!important;transition:background-color .15s ease,border-color .15s ease,box-shadow .15s ease}
${R} :is(#gate,#auth-modal) #afx-code:focus{background:var(--surface)!important;border-color:var(--fill)!important;box-shadow:0 0 0 4px color-mix(in srgb,var(--fill) 16%,transparent)!important}
/* the tour's frame */
${R} #tut-pop .tw-prog{height:4px!important;margin:24px 62px 0 32px;border-radius:999px;overflow:hidden;background:color-mix(in srgb,var(--ink) 8%,transparent)!important}
${R} #tut-pop .tw-prog i{border-radius:999px!important;background:var(--fill)!important;transition:width .5s cubic-bezier(.3,.7,.2,1)!important}
${R} #tut-pop .tw-x{top:4px!important;right:8px!important;border-radius:999px!important}
${R} #tut-pop .tw-body{padding-top:22px!important}
${R} #tut-pop .tw-step h2{margin-right:0!important}
${R} #tut-pop .tw-step h2:focus,${R} #tut-pop .tw-step h2:focus-visible{outline:0!important;box-shadow:none!important}
${R} #tut-pop :is(.tw-btn.tw-ghost,.tw-text,.tw-unit,.tw-chg,.tw-toggle){min-height:44px!important;padding-inline:14px!important;border-radius:999px!important;font-weight:500!important;text-decoration:none!important;transition:color .15s ease,background-color .15s ease}
@media (hover:hover){${R} #tut-pop :is(.tw-btn.tw-ghost,.tw-text,.tw-unit,.tw-chg,.tw-toggle):hover{background:var(--surface-2)!important}}
${R} #tut-pop .tw-foot :is(.tw-text:first-child,.tw-btn.tw-ghost){margin-left:-14px!important}
${R} #tut-pop #tw-ag .tw-toggle{margin-top:14px!important;padding-inline:18px!important;background:var(--surface-2)!important;color:var(--ink)!important}
@media (hover:hover){${R} #tut-pop #tw-ag .tw-toggle:hover{background:color-mix(in srgb,var(--ink) 9%,transparent)!important}}
@media (max-width:560px){${R} #tut-pop .tw-prog{margin-left:20px;margin-right:58px}${R} #tut-pop .tw-body{padding-top:20px!important}${R} #tut-pop .tw-seg button{padding:0 12px!important}${R} #tut-pop .tw-unit{padding-inline:8px!important}}
${R} #tut-pop .tw-unit{white-space:nowrap}
${R} #tut-pop .tw-res .tx{text-align:left}
/* how ordering works: an icon tile with its number, the tiles joined by a line; the rows come in one after another */
${R} #tut-pop .tw-how{display:grid!important;grid-template-columns:minmax(0,1fr)!important;gap:10px!important;margin:4px 0 0!important;border-top:0!important}
${R} #tut-pop .tw-how li{position:relative;grid-template-columns:46px minmax(0,1fr)!important;column-gap:16px!important;align-items:start!important;padding:9px 0!important;border-bottom:0!important;font:600 15.5px/1.35 ${SANS}!important;animation:hh-rise .5s cubic-bezier(.2,.8,.2,1) both;animation-delay:calc(.08s + var(--hh-i,0)*.07s)}
${R} #tut-pop .tw-how li:nth-child(2){--hh-i:1}
${R} #tut-pop .tw-how li:nth-child(3){--hh-i:2}
${R} #tut-pop .tw-how li:nth-child(4){--hh-i:3}
${R} #tut-pop .tw-how li:not(:last-child)::after{content:"";position:absolute;left:22.5px;top:61px;bottom:-13px;width:1px;background:var(--line-2)}
${R} #tut-pop .tw-how .ic-t{position:relative;display:grid!important;grid-row:1/span 2;place-items:center;width:46px;height:46px;border-radius:14px;background:color-mix(in srgb,var(--fill) 10%,transparent);color:var(--accent)}
${R} #tut-pop .tw-how .ic-t svg{display:block!important;width:22px;height:22px}
${R} #tut-pop .tw-how .tw-num{position:absolute!important;top:-5px;left:-5px;grid-row:auto!important;box-sizing:border-box;min-width:19px!important;height:19px!important;padding:0 5px!important;border-radius:999px!important;background:var(--fill)!important;color:var(--fill-ink)!important;box-shadow:0 0 0 2.5px var(--ground)!important;font:600 11px/19px ${SANS}!important;text-align:center!important}
${R} #tut-pop .tw-how li small{margin-top:3px!important;font:400 14px/1.45 ${SANS}!important}
/* your size: filled fields, the fit as a segmented control, the suggestion on a soft card */
${R} #tut-pop .tw-hw{gap:12px!important}
${R} #tut-pop .tw-fld{gap:8px!important;font:500 13px/1 ${SANS}!important;letter-spacing:0!important;text-transform:none!important}
${R} #tut-pop .tw-inb{height:52px!important;padding:0 16px!important;border:1px solid transparent!important;border-radius:14px!important;background:var(--surface-2)!important;transition:background-color .15s ease,border-color .15s ease,box-shadow .15s ease}
${R} #tut-pop .tw-inb:focus-within{background:var(--surface)!important;border-color:var(--fill)!important;box-shadow:0 0 0 4px color-mix(in srgb,var(--fill) 16%,transparent)}
${R} #tut-pop .tw-inb input{font:600 17px/1 ${SANS}!important}
${R} #tut-pop .tw-seg{gap:2px!important;padding:3px!important;border-radius:999px!important;background:var(--surface-2)!important}
${R} #tut-pop .tw-seg button{min-height:36px!important;padding:0 16px!important;border-radius:999px!important;color:var(--muted)!important;font-weight:500!important;text-decoration:none!important;transition:color .15s ease,background-color .15s ease,box-shadow .15s ease}
${R} #tut-pop .tw-seg button[aria-pressed="true"]{background:var(--hh-seg,#FFFFFF)!important;color:var(--ink)!important;font-weight:600!important;text-decoration:none!important;box-shadow:0 1px 2px rgba(0,0,0,.1),0 3px 10px -3px rgba(0,0,0,.16)}
${RH}[data-theme="dark"] body #tut-pop{--hh-seg:#3A3A3E}
@media (prefers-color-scheme:dark){${RH}:not([data-theme="light"]) body #tut-pop{--hh-seg:#3A3A3E}}
${R} #tut-pop .tw-res{margin:14px 0 22px!important;padding:12px 14px!important;border:0!important;border-radius:16px!important;background:var(--surface-2)!important;transition:background-color .2s ease}
${R} #tut-pop .tw-res:not(.empty){background:color-mix(in srgb,var(--fill) 9%,transparent)!important}
${R} #tut-pop .tw-res .sz{border-radius:12px!important;font:700 18px/1 ${SANS}!important}
${R} #tut-pop .tw-ch{border-color:transparent!important;background:var(--surface-2)!important}
@media (hover:hover){${R} #tut-pop .tw-ch:not([aria-pressed="true"]):hover{border-color:transparent!important;background:color-mix(in srgb,var(--ink) 9%,transparent)!important}}
/* pick your agent: the agents' own logos */
${R} #tut-pop #tw-ag img{display:block!important;box-shadow:none!important}
${R} #tut-pop #tw-ag .tw-t:not(.tw-feat){min-height:96px!important;padding:14px 8px 12px!important;gap:10px!important}
${R} #tut-pop #tw-ag .tw-t:not(.tw-feat) img{width:38px!important;height:38px!important;border-radius:11px!important}
${R} #tut-pop #tw-ag .tw-t.tw-feat{padding:20px 62px 18px 18px!important;gap:16px!important}
${R} #tut-pop #tw-ag .tw-t.tw-feat img{width:52px!important;height:52px!important;border-radius:14px!important}
${R} #tut-pop #tw-ag .tw-t.tw-feat .tw-ft b{font:650 21px/1.1 ${SANS}!important;letter-spacing:-.02em!important}
@media (max-width:560px){
  ${R} #tut-pop #tw-ag .tw-t:not(.tw-feat){min-height:84px!important;padding:12px 8px 10px!important;gap:8px!important}
  ${R} #tut-pop #tw-ag .tw-t:not(.tw-feat) img{width:34px!important;height:34px!important;border-radius:10px!important}
  ${R} #tut-pop #tw-ag .tw-t.tw-feat{padding:18px 54px 16px 16px!important;gap:14px!important}
  ${R} #tut-pop #tw-ag .tw-t.tw-feat img{width:46px!important;height:46px!important}
}
/* the agent account: the offer on a soft card in the site's colour */
${R} #tut-pop .tw-tix{margin:0 0 12px!important;padding:16px 20px 14px!important;border:0!important;border-radius:20px!important;background:linear-gradient(180deg,color-mix(in srgb,var(--fill) 10%,var(--ground)),color-mix(in srgb,var(--fill) 5%,var(--ground)))!important;box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--fill) 18%,transparent)!important}
${R} #tut-pop .tw-tix-logo{display:grid!important;width:34px!important;height:34px!important;border-radius:10px!important;box-shadow:0 1px 3px rgba(0,0,0,.14)!important}
${R} #tut-pop .tw-tix-name{font:650 17px/1 ${SANS}!important;letter-spacing:-.01em!important}
${R} #tut-pop .tw-tix-tag{padding:6px 11px!important;border-radius:999px!important;background:var(--fill)!important;color:var(--fill-ink)!important;font:600 11.5px/1 ${SANS}!important;letter-spacing:0!important;text-transform:none!important}
${R} #tut-pop .tw-tix-amt{margin-top:12px!important;font:700 52px/1 ${SANS}!important;letter-spacing:-.045em!important}
${R} #tut-pop .tw-tix-sub{margin-top:6px!important}
${R} #tut-pop .tw-tix-cut{margin:14px 0 12px!important}
${R} #tut-pop .tw-su-go{margin-bottom:12px!important}
${R} #tut-pop .tw-su-steps{gap:7px!important}
${R} #tut-pop .tw-tix-cut{background:repeating-linear-gradient(90deg,color-mix(in srgb,var(--fill) 36%,transparent) 0 6px,transparent 6px 11px)!important}
${R} #tut-pop .tw-tix-copy{border:0!important;background:var(--ground)!important;color:var(--ink)!important;box-shadow:0 0 0 1px color-mix(in srgb,var(--fill) 24%,transparent),0 1px 2px rgba(0,0,0,.06)!important}
${R} #tut-pop .tw-su-steps li::before{width:22px!important;height:22px!important;border-radius:999px!important;background:color-mix(in srgb,var(--fill) 12%,transparent)!important;color:var(--accent)!important;font:600 12px/1 ${SANS}!important;place-items:center!important}
${R} #tut-pop .tw-su-steps li.done::before{background:var(--fill)!important;color:var(--fill-ink)!important}
/* all set: the choices as one grouped card */
${R} #tut-pop .tw-sum{margin:0 0 16px!important;padding:0 6px 0 16px!important;border:0!important;border-radius:16px!important;background:var(--surface-2)!important}
${R} #tut-pop .tw-sum li{min-height:40px!important;padding:2px 0!important}
${R} #tut-pop .tw-sum li:last-child{border-bottom:0!important}
@media (hover:hover){${R} #tut-pop .tw-sum .tw-chg:hover{background:color-mix(in srgb,var(--ink) 8%,transparent)!important}}
@media (prefers-reduced-motion:reduce){${R} #tut-pop .tw-prog i{transition:none!important}${R} #tut-pop .tw-how li{animation:none!important;opacity:1}}
/* its own video in the first step (5 Dec 2026): a phone shaped card beside the four steps, over them on phones */
${R} #tut-pop .tw-step[data-s="0"]:has(.tw-vport){display:grid;grid-template-columns:auto minmax(0,1fr);column-gap:26px;align-items:start}
${R} #tut-pop .tw-step[data-s="0"]:has(.tw-vport)>:not(.tw-vport,.tw-how){grid-column:1/-1}
${R} #tut-pop .tw-vport{aspect-ratio:9/16!important;width:calc(min(46dvh,372px) * 9 / 16)!important;max-height:none!important;margin:6px 0 0!important;border-radius:22px!important;background:#E4E5E9!important;box-shadow:0 0 0 1px var(--line),0 22px 44px -26px rgba(10,16,30,.5)}
${R} #tut-pop .tw-vport :is(.tw-vcard,video){background:#E4E5E9!important}
${R} #tut-pop .tw-vport video{object-fit:cover!important}
${R} #tut-pop .tw-vport .tw-vcard::after{background:linear-gradient(180deg,rgba(0,0,0,0) 58%,rgba(0,0,0,.55))}
${R} #tut-pop .tw-vport .tw-play{width:58px;height:58px;margin:-29px 0 0 -29px;background:var(--fill);color:#fff;box-shadow:0 10px 26px -6px rgba(0,113,227,.55)}
${R} #tut-pop .tw-vport .tw-play svg{width:22px;height:22px;margin-left:3px}
${R} #tut-pop .tw-vport .tw-vmeta{left:14px;right:14px;bottom:12px;font-size:13px}
${R} #tut-pop .tw-step[data-s="0"]:has(.tw-vport) .tw-how{margin-top:6px!important}
@media (max-width:560px){${R} #tut-pop .tw-step[data-s="0"]:has(.tw-vport){display:block}
  ${R} #tut-pop .tw-vport{width:calc(min(36dvh,330px) * 9 / 16)!important;margin:4px auto 18px!important}
  ${R} #tut-pop .tw-vport .tw-vmeta{justify-content:flex-end}${R} #tut-pop .tw-vport .tw-vmeta>span:first-child{display:none}}`;
// A site with a look of its own on the same parts (the general site): its font in place of the serif, its corners in
// place of the square ones (--rs-r), and its own shapes after the shared rules (the same selectors, later in the sheet).
const CORNERS = [["0", "var(--rs-r,0px)"], ["2px", "var(--rs-b,2px)"], ["4px", "var(--rs-c,4px)"], ["2px 0 0 2px", "var(--rs-b,2px) 0 0 var(--rs-b,2px)"], ["0 2px 2px 0", "0 var(--rs-b,2px) var(--rs-b,2px) 0"],
  ["4px 4px 0 0", "var(--rs-c,4px) var(--rs-c,4px) 0 0"], ["0 0 4px 4px", "0 0 var(--rs-c,4px) var(--rs-c,4px)"]];
const faced = (site, css) => {
  if (!site.display) return css;
  // the serif's regular is this font's semibold; the small capital labels are plain small words
  css = css.split(SERIF).join("\u0001").replace(/font:400 ([\d.]+px\/[\d.]+) \u0001/g, `font:600 $1 ${site.display}`).split("\u0001").join(site.display);
  css = css.replace(/text-transform:uppercase/g, "text-transform:none").replace(/letter-spacing:\.(?:0[5-9]|1\d?|3)em/g, "letter-spacing:0")
    .replace(/font:500 10\.5px\//g, "font:500 12.5px/").replace(/font:(400|500) 11\.5px\/1 /g, "font:$1 12.5px/1 ");
  // ... but a part drawn as one line under it (a list row, a field with an underline) keeps straight ends
  return css.replace(/\{[^{}]*\}/g, rule => {
    if (/border-bottom:1px|box-shadow:inset 0 -\d/.test(rule)) return rule;
    for (const [from, to] of CORNERS) rule = rule.split(`border-radius:${from}!important`).join(`border-radius:${to}!important`);
    return rule;
  });
};
const nicheCss = site => { const css = faced(site, sharedCss(site)); return site.skin ? css.replace(/<\/style>$/, () => site.skin(site) + "</style>") : css; };
// In the head before the first paint: the serif (a site with its own font loads none), the site mark on <html> (the
// styles above hang on it) and the theme colour.
const nicheHead = site => (site.display ? "" : `<link rel="preload" href="/fonts/instrument-serif-latin.woff2" as="font" type="font/woff2" crossorigin>` +
  `<style>@font-face{font-family:"Instrument Serif";font-style:normal;font-weight:400;font-display:swap;src:url(/fonts/instrument-serif-latin.woff2) format("woff2")}` +
  `@font-face{font-family:"Instrument Serif";font-style:italic;font-weight:400;font-display:swap;src:url(/fonts/instrument-serif-italic-latin.woff2) format("woff2")}</style>`) +
  `<script>(function(e){e.setAttribute("data-niche","${site.key}");e.setAttribute("data-pg",location.pathname.split("/")[1]||"home")})(document.documentElement)</script>`;

// ---------------------------------------------------------------- the rewrite
const BRAND_RE = /https?:\/\/(?:www\.)?puroclassico\.com|(?<![@.\w-])puroclassico\.com|Puro Classico|Puro classico|puro classico|PURO CLASSICO|PuroClassico/g;
function swap(s, origin, host, site, c) {
  s = s.replace(BRAND_RE, m => m.startsWith("http") ? origin : m.endsWith(".com") ? host : m === "PURO CLASSICO" ? site.name.toUpperCase() : m === "puro classico" ? site.name.toLowerCase() : site.name);
  return swapCounts(s, c.plus, c.qc);   // the site's two counts for the main site's, in one pass
}
const ld = o => '<script type="application/ld+json">' + JSON.stringify(o).replace(/</g, "\\u003c") + "</script>";
function homeLd(site, c) {
  const o = site.origin;
  return ld({ "@context": "https://schema.org", "@graph": [
    { "@type": "WebSite", "@id": o + "/#website", name: site.name, url: o + "/", description: site.desc(c), inLanguage: "en",
      // a site of its own (`sameAs`: its creator's public profiles) is its own publisher, the "#org" its other pages name
      publisher: site.sameAs ? { "@type": "Organization", "@id": o + "/#org", name: site.name, url: o + "/", logo: o + site.icons.i512, sameAs: site.sameAs }
        : { "@type": "Organization", "@id": MAIN + "/#org", name: "Puro Classico", url: MAIN + "/" },
      potentialAction: { "@type": "SearchAction", target: { "@type": "EntryPoint", urlTemplate: o + "/spreadsheet?q={search_term_string}" }, "query-input": "required name=search_term_string" } },
    { "@type": "CollectionPage", "@id": o + "/#page", name: site.title(c), url: o + "/", description: site.desc(c), isPartOf: { "@id": o + "/#website" } },
    { "@type": "FAQPage", "@id": o + "/#faq", mainEntity: site.faq.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) }] });
}
// The site's own "How to order" page (2 Dec 2026): the main site's page is about MyCNBox and plays its video, which shows
// that site. Here: the default agent's five steps as numbered lines (the tour's and the welcome email's words), its
// new-user offer with our link, four questions. No video.
function howToMain(site) {
  const a = SIGNUP[DEFAULT_AGENT] || { name: "your agent", url: "/spreadsheet", offer: "", code: "" }, A = esc(a.name);
  const steps = [
    [`Make your ${A} account`, "Use our link, so the new-user coupons land in your account."],
    ["Find a piece", "Search the sheet or browse by category. Open the QC photos: real photos from people who bought it."],
    ["Tap Buy", `The exact listing opens on ${A}, ready to order. Pick your size and colour, then pay for the item.`],
    ["Check your QC photos", `${A} photographs your item at its warehouse. Look at the stitching, the colour and the logo before you approve it.`],
    ["Ship it home", "Put a few pieces in one parcel and pick a shipping line. Most parcels arrive in one to three weeks."]];
  const faq = [
    ["Do I pay shipping when I buy the item?", `No. At checkout you pay for the item and its delivery to the ${A} warehouse in China. You pay international shipping later, when you send your parcel.`],
    ["How long does delivery take?", "Most parcels arrive in one to three weeks, depending on the shipping line and your country."],
    ["What are QC photos?", "Real photos of your own item, taken at the warehouse before it ships. If something is wrong you can usually ask for a return or an exchange."],
    // (a site with one agent has no arrow to other agents)
    site.agent ? ["Which agent do the links open?", `${A}. Every Buy button here opens the find on ${A}${site.code ? ` with code ${esc(site.code)} in the link` : ""}, so there is nothing to copy.`]
      : ["Can I use another agent?", "Yes. Every find opens on the other agents too: use the arrow next to the Buy button. The steps are the same."]];
  const v = site.video, head = `<p class="nh-k">How to order</p><h1>Your first order in five steps</h1>` +
    `<p class="nh-lead">An agent buys the find for you in China, sends you photos to check, then ships it home. The first time takes about ten minutes.</p>`;
  return `<main class="wrap nh" id="main">` + (v ? `<div class="nh-hero"><div class="nh-intro">${head}</div>` +
    `<figure class="nh-vid"><button type="button" class="nh-play" data-src="${esc(v.src)}" aria-label="Play the video: ${esc(v.name)}, ${mmss(v.secs)}">` +
    `<img src="${esc(v.poster)}" alt="" width="720" height="1280" decoding="async" fetchpriority="high"><span class="nh-pi" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M7 4.5v15l12.5-7.5z" fill="currentColor"/></svg></span>` +
    `<span class="nh-vm" aria-hidden="true">Watch how it works<b>${mmss(v.secs)}</b></span></button></figure></div>` +
    `<script>document.addEventListener("click",function(e){var b=e.target.closest&&e.target.closest(".nh-play");if(!b)return;var f=b.parentNode,m=document.createElement("video");` +
    `m.setAttribute("playsinline","");m.controls=true;m.preload="auto";m.poster=b.querySelector("img").src;m.src=b.getAttribute("data-src");f.replaceChild(m,b);try{m.focus({preventScroll:true});var r=m.play();r&&r.catch&&r.catch(function(){})}catch(x){}})</script>`
      : head) +
    `<div class="nh-grid"><div class="nh-steps" role="list">${steps.map(([t, d]) => `<div class="nh-step" role="listitem"><b>${t}</b><span>${d}</span></div>`).join("")}</div>` +
    `<aside class="nh-offer" aria-label="${A} new-user offer"><p class="nh-k">New-user offer</p><b class="nh-ag">${A}</b>` +
    (site.offer ? `<p class="nh-amt">${esc(site.offer[0])}</p><p class="nh-sub">${esc(site.offer[1])}</p>`
      : a.offer ? `<p class="nh-amt"><small>Up to</small>${esc(a.offer)}</p><p class="nh-sub">in new-user coupons when you join with our link.</p>` : "") +
    (a.code ? `<div class="nh-code"><span><small>Invite code</small><b>${esc(a.code)}</b></span><button type="button" data-copy="${esc(a.code)}">Copy</button></div>` : "") +
    `<a class="btn primary" href="${esc(a.url)}" target="_blank" rel="sponsored noopener">Create my ${A} account</a>` +
    `<p class="nh-note">Sign-up offers are set by ${A} and can change. Our agent links are affiliate links: we may earn a commission at no extra cost to you.</p></aside></div>` +
    `<section class="nh-faq"><h2>Questions</h2>${faq.map(([q, t]) => `<details><summary>${q}</summary><p>${t}</p></details>`).join("")}</section>` +
    // (a site with one agent has no guides)
    `<p class="nh-next"><a class="btn primary" href="/spreadsheet">Open the sheet</a>${site.agent ? "" : '<a href="/guides/how-to-qc">How to read QC photos</a><a href="/guides/sizing">Sizing guide</a>'}</p>` +
    `<script>document.addEventListener("click",function(e){var b=e.target.closest&&e.target.closest("[data-copy]");if(!b)return;var c=b.getAttribute("data-copy"),d=function(){b.textContent="Copied";setTimeout(function(){b.textContent="Copy"},1400)};try{navigator.clipboard.writeText(c).then(d,d)}catch(x){d()}})</script></main>`;
}
function howTo(s, site) {
  const a = SIGNUP[DEFAULT_AGENT] || { name: "your agent" };
  const title = `How to order | ${site.name}`, desc = `Your first order in five steps: make your ${a.name} account, find a piece, tap Buy, check the QC photos and ship it home.`;
  return s.replace(/<main[\s\S]*?<\/main>/, () => howToMain(site))
    .replace(/<title>[^<]*<\/title>/, () => `<title>${esc(title)}</title>`)
    .replace(/(<meta name="description" content=")[^"]*(")/, (m, x, y) => x + esc(desc) + y)
    .replace(/(<meta property="og:title" content=")[^"]*(")/, (m, x, y) => x + esc(title) + y)
    .replace(/(<meta property="og:description" content=")[^"]*(")/, (m, x, y) => x + esc(desc) + y)
    .replace(/<meta property="og:type" content="video\.other">/, '<meta property="og:type" content="website">')
    .replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/g, "")   // the main site's video and its steps
    .replace(/<script>(?:(?!<\/script>)[\s\S])*tutorial-landscape\.mp4(?:(?!<\/script>)[\s\S])*<\/script>/g, "")   // ... and its player
    .replace("</head>", () => site.video ? videoLd(site) + "</head>" : "</head>");
}
// The site's own video for Google (a VideoObject on /how-to-order, the page that plays it).
function videoLd(site) {
  const v = site.video, o = site.origin;
  return ld({ "@context": "https://schema.org", "@type": "VideoObject", name: v.name,
    description: v.desc, thumbnailUrl: [o + v.poster], uploadDate: v.up + "T12:00:00+01:00", duration: "PT" + v.secs + "S",
    contentUrl: o + v.src, embedUrl: o + "/how-to-order", width: v.w, height: v.h,
    publisher: { "@type": "Organization", name: site.name, logo: { "@type": "ImageObject", url: o + site.icons.i512 } } });
}
// The browser extension's own page on a site with `ext` (owner, 4 Dec 2026: "add a section for the google extension
// itself on the site"). The extension carries this site's name, so the page is this site's own: its own canonical and a
// line in its sitemap. The main site's /extension stays as it is; the words here follow it (extension.html). EXT: keep
// the version and the zip in step with extension.html; `store` is the Chrome Web Store address once the listing is
// live, and then the first button opens the store and the zip steps become the second way.
export const EXT = { ver: "1.4", zip: "/extension/haul-helper-v1.4.zip", kb: 55, store: "" };
const XT = "html[data-niche] body main.xt";
const EXT_CSS = `<style id="xt-css">
${XT}{max-width:1180px;margin:0 auto;padding:52px 24px 104px}
${XT} .xt-hero{display:grid;grid-template-columns:minmax(0,5fr) minmax(0,7fr);gap:56px;align-items:center}
${XT} .xt-k{display:inline-flex;align-items:center;height:28px;margin:0 0 18px;padding:0 12px;border-radius:999px;background:color-mix(in srgb,var(--fill) 10%,transparent);color:var(--accent);font:600 12.5px/1 ${SANS}}
${XT} h1{margin:0 0 18px!important;font:600 clamp(38px,4.5vw,58px)/1.04 ${SANS}!important;letter-spacing:-.038em!important;color:var(--ink)}
${XT} .xt-lead{max-width:44ch;margin:0;font:400 17px/1.55 ${SANS};color:var(--muted)}
${XT} .xt-cta{display:flex;flex-wrap:wrap;align-items:center;gap:10px 24px;margin:30px 0 0}
${XT} .xt-cta .btn{min-height:50px!important;padding:0 26px!important;font-size:15px!important}
${XT} .xt-more{padding:10px 0;font:500 15px/1 ${SANS};color:var(--ink);text-decoration:none}
@media (hover:hover){${XT} .xt-more:hover{color:var(--accent)}}
${XT} .xt-fine{margin:16px 0 0;font:400 13px/1.5 ${SANS};color:var(--muted)}
${XT} .xt-shot{margin:0;aspect-ratio:16/10;border-radius:24px;overflow:hidden;background:var(--surface-2);box-shadow:0 0 0 1px var(--line),0 40px 70px -40px rgba(0,0,0,.28)}
${XT} .xt-shot img,${XT} .xt-pic img{display:block;width:100%;height:100%;object-fit:cover;object-position:top center;border-radius:0}
${XT} .xt-sec{margin-top:104px;scroll-margin-top:96px}
${XT} h2{margin:0 0 10px!important;padding:0!important;border:0!important;font:600 clamp(28px,3vw,38px)/1.1 ${SANS}!important;letter-spacing:-.032em!important;color:var(--ink)}
${XT} .xt-sub{max-width:58ch;margin:0 0 32px;font:400 16px/1.6 ${SANS};color:var(--muted)}
${XT} .xt-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:20px}
${XT} .xt-card{margin:0;border-radius:24px;overflow:hidden;background:var(--surface-2)}
${XT} .xt-pic{aspect-ratio:16/10;overflow:hidden;background:var(--surface-2)}
${XT} .xt-card figcaption{padding:22px 24px 26px}
${XT} .xt-card b{display:block;font:600 17px/1.3 ${SANS};letter-spacing:-.012em;color:var(--ink)}
${XT} .xt-card span{display:block;margin-top:6px;font:400 14.5px/1.55 ${SANS};color:var(--muted)}
${XT} .xt-two{display:grid;grid-template-columns:minmax(0,1fr) 360px;gap:64px;align-items:start}
${XT} .xt-steps{list-style:none;margin:0;padding:0;counter-reset:xt}
${XT} .xt-steps li{counter-increment:xt;display:grid;grid-template-columns:44px minmax(0,1fr);padding:18px 0;border-bottom:1px solid var(--line)}
${XT} .xt-steps li:first-child{padding-top:4px}
${XT} .xt-steps li:last-child{border-bottom:0}
${XT} .xt-steps li::before{content:counter(xt);grid-row:1/span 2;display:grid;place-items:center;width:30px;height:30px;border-radius:999px;background:color-mix(in srgb,var(--fill) 10%,transparent);color:var(--accent);font:600 13.5px/1 ${SANS}}
${XT} .xt-steps b{font:600 16px/1.35 ${SANS};letter-spacing:-.01em;color:var(--ink)}
${XT} .xt-steps span{grid-column:2;margin-top:4px;font:400 14.5px/1.55 ${SANS};color:var(--muted)}
${XT} .xt-steps code{padding:2px 6px;border-radius:6px;background:var(--surface-2);font:500 13px/1.4 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;color:var(--ink)}
${XT} .xt-get{position:sticky;top:96px;padding:28px;border-radius:24px;background:var(--surface-2)}
${XT} .xt-mark{display:block;width:48px;height:48px;margin:0 0 16px;background:${HH_MARK} center/contain no-repeat;filter:drop-shadow(0 10px 14px rgba(10,102,240,.24))}
${XT} .xt-get b{display:block;font:600 21px/1.2 ${SANS};letter-spacing:-.02em;color:var(--ink)}
${XT} .xt-get p{margin:6px 0 0;font:400 14.5px/1.5 ${SANS};color:var(--muted)}
${XT} .xt-get .btn{width:100%;box-sizing:border-box;margin:20px 0 0;min-height:50px!important;font-size:15px!important}
${XT} .xt-get .xt-file{margin:10px 0 0;font-size:12.5px;text-align:center}
${XT} .xt-get .xt-note{margin:18px 0 0;padding:16px 0 0;border-top:1px solid var(--line-2);font-size:12.5px;line-height:1.55}
${XT} .xt-faq{max-width:760px}
${XT} .xt-faq h2{margin-bottom:14px!important}
${XT} .xt-faq details{border-bottom:1px solid var(--line)}
${XT} .xt-faq summary{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:17px 0;font:500 16px/1.4 ${SANS};color:var(--ink);cursor:pointer;list-style:none}
${XT} .xt-faq summary::-webkit-details-marker{display:none}
${XT} .xt-faq summary::after{content:"";flex:none;width:9px;height:9px;margin-right:4px;border-right:1.75px solid var(--muted);border-bottom:1.75px solid var(--muted);transform:translateY(-3px) rotate(45deg);transition:transform .2s ease}
${XT} .xt-faq details[open] summary::after{transform:translateY(2px) rotate(-135deg)}
${XT} .xt-faq details p{max-width:64ch;margin:0 0 18px;font:400 15px/1.6 ${SANS};color:var(--muted)}
${XT} .xt-faq details p a,${XT} .xt-disc a{color:var(--ink);text-decoration:underline;text-underline-offset:3px;text-decoration-color:var(--line-2)}
${XT} .xt-disc{max-width:76ch;margin:56px 0 0;font:400 13px/1.6 ${SANS};color:var(--muted)}
${XT} .xt-next{display:flex;flex-wrap:wrap;align-items:center;gap:12px 26px;margin:28px 0 0}
${XT} .xt-next a:not(.btn){padding:10px 0;font:500 14.5px/1 ${SANS};color:var(--ink);text-decoration:none}
@media (hover:hover){${XT} .xt-next a:not(.btn):hover{color:var(--accent)}}
@media (max-width:900px){
  ${XT}{padding-top:32px}
  ${XT} .xt-hero{grid-template-columns:minmax(0,1fr);gap:36px}
  ${XT} .xt-two{grid-template-columns:minmax(0,1fr);gap:28px}
  ${XT} .xt-get{position:static;order:-1}
  ${XT} .xt-sec{margin-top:76px}
}
@media (max-width:640px){
  ${XT}{padding:24px 16px 72px}
  ${XT} .xt-grid{grid-template-columns:minmax(0,1fr);gap:14px}
  ${XT} .xt-shot,${XT} .xt-card,${XT} .xt-get{border-radius:20px}
  ${XT} .xt-get{padding:24px 22px}
  ${XT} .xt-card figcaption{padding:18px 20px 22px}
  ${XT} .xt-cta{justify-content:center}
  ${XT} .xt-cta .btn{flex:1 1 100%}
  ${XT} .xt-sec{margin-top:60px}
}
</style>`;
function extMain(site) {
  const N = esc(site.name), shot = (f, alt, hi) => `<img src="/img/extension/${f}-3.webp" width="1200" height="750" alt="${alt}"${hi ? ' fetchpriority="high"' : ' loading="lazy" decoding="async"'}>`;
  const cards = [
    ["agents", `The ${N} agent menu on an item page, with the list of shopping agents.`, "Open it on your agent in one click", "The button opens the item on Oopbuy. The arrow next to it lists all 17 agents."],
    ["link-converter", `The ${N} popup over an item page: the item link, an Open button, QC photos and the other agents.`, "Paste any link", "The toolbar popup turns marketplace links, agent links, share text and item IDs into a link for every agent."],
    ["currency", "An agent's product page with the price in a second currency next to the CNY price.", "Prices in your currency, fewer pop-ups", "Your currency shows next to CNY prices. Sign-up and promo pop-ups on agent sites are closed for you, with a switch per site."],
    ["settings", `The ${N} settings: the agent, the currency and four feature switches.`, "Set it once", "Pick your agent and currency, and switch each feature on or off. Settings sync with your browser."]];
  const steps = [
    ["Download the zip", "Unzip it. You get a folder with manifest.json inside."],
    ["Open the extensions page", "Type <code>chrome://extensions</code> in the address bar. In Edge: <code>edge://extensions</code>."],
    ["Turn on Developer mode", "The switch is at the top right in Chrome, and on the left in Edge."],
    ["Click Load unpacked", `Choose the unzipped folder. Keep the folder: the browser loads ${N} from it.`],
    ["Pin it", `Click the puzzle piece in the toolbar, then the pin next to ${N}.`]];
  const faq = [
    ["Is the extension free?", "Yes. No account, no ads and nothing to pay. It works in Chrome and Edge."],
    ["Which agents does it work with?", "17 shopping agents: Oopbuy, MyCNBox, KakoBuy, Litbuy, Boonbuy, Hipobuy, Joyagoo, USFans, GTBuy, LoveGoBuy, iTaoBuy, CSSBuy, Hubbuy, BBDBuy, Sugargoo, Superbuy and Fishgoo. Oopbuy is the default. Pick another one in the settings, or open the item on any agent from the menu."],
    ["Where do the QC photos come from?", "From buyers. An agent photographs every item at its warehouse before it ships, and the extension shows the photos stored for the item you are looking at. When there are none yet, the panel says so."],
    ["Does it change links or track me?", `No. It never rewrites links on the pages you visit and never redirects you. Invite codes are only in the links you click. There is no analytics and no browsing history: it only looks up QC photos by marketplace and item ID, and loads one exchange-rates file a day. Read the <a href="${MAIN}/extension/privacy">privacy policy</a>.`],
    ["What does the pop-up closer close?", "Sign-up and promo pop-ups on agent sites. It never touches login, checkout, payment or security check pages, and you can switch it off for each site."],
    ["How do I update or remove it?", "A copy loaded from the zip does not update itself. Remove it on the extensions page and add the store version once it is out. Removing it deletes its settings."]];
  const get = EXT.store ? `<a class="btn primary" href="${esc(EXT.store)}" target="_blank" rel="noopener">Add to Chrome</a>` : `<a class="btn primary" href="#install">Get the extension</a>`;
  return `<main class="xt" id="main"><section class="xt-hero"><div><p class="xt-k">Free for Chrome and Edge</p><h1>The ${N.replace(/ /g, "&nbsp;")} extension</h1>` +
    `<p class="xt-lead">Buyer QC photos and one-click agent links on Taobao, Weidian, 1688 and Tmall item pages, with prices in your currency. No account.</p>` +
    `<p class="xt-cta">${get}<a class="xt-more" href="#what">See what it does</a></p><p class="xt-fine">Version ${EXT.ver}, for Chrome and Edge on a computer. Works with 17 shopping agents.</p></div>` +
    `<figure class="xt-shot">${shot("qc-photos", `An item page with the ${N} panel in the corner: four buyer QC photos and an Open in Oopbuy button.`, 1)}</figure></section>` +
    `<section class="xt-sec" id="what" aria-labelledby="xt-what"><h2 id="xt-what">What it does</h2>` +
    `<p class="xt-sub">Open an item on Taobao, Weidian, 1688 or Tmall and the buyer QC photos show in the corner. Click one to see it large.</p>` +
    `<div class="xt-grid">${cards.map(([f, alt, t, d]) => `<figure class="xt-card"><div class="xt-pic">${shot(f, alt)}</div><figcaption><b>${t}</b><span>${d}</span></figcaption></figure>`).join("")}</div></section>` +
    `<section class="xt-sec" id="install" aria-labelledby="xt-install"><h2 id="xt-install">Add it in a minute</h2>` +
    `<p class="xt-sub">Until ${N} is in the Chrome Web Store, you add it by hand from a zip. The same steps work in Edge.</p>` +
    `<div class="xt-two"><ol class="xt-steps">${steps.map(([t, d]) => `<li><b>${t}</b><span>${d}</span></li>`).join("")}</ol>` +
    `<aside class="xt-get" aria-label="Download"><span class="xt-mark" aria-hidden="true"></span><b>${N} ${EXT.ver}</b><p>Free. No account, no ads.</p>` +
    `<a class="btn primary" href="${EXT.zip}" download>Download ${N}</a><p class="xt-file">${esc(EXT.zip.split("/").pop())}, ${EXT.kb} KB</p>` +
    `<p class="xt-note">A copy loaded from the zip does not update itself. When ${N} is in the store, remove this copy and add it from the store.</p></aside></div></section>` +
    `<section class="xt-sec xt-faq" aria-labelledby="xt-faq"><h2 id="xt-faq">Questions</h2>${faq.map(([q, t]) => `<details><summary>${q}</summary><p>${t}</p></details>`).join("")}</section>` +
    `<p class="xt-disc">Agent links in the extension include our invite codes. We may earn a commission at no cost to you. A code is only used when you click a ${N} button or link. ${N} is independent and not affiliated with Taobao, Tmall, Weidian, 1688 or any shopping agent.</p>` +
    `<p class="xt-next"><a class="btn primary" href="/spreadsheet">Browse all finds</a><a href="/how-to-order">How to order</a><a href="${MAIN}/extension/privacy">Privacy policy</a></p></main>`;
}
const EXT_TITLE = site => `${site.name} extension for Chrome: QC photos on item pages`;
const EXT_DESC = site => `${site.name} is a free Chrome and Edge extension: buyer QC photos and one-click agent links on Taobao, Weidian, 1688 and Tmall item pages, with prices in your currency.`;
function extPage(s, site) {
  const title = EXT_TITLE(site), desc = EXT_DESC(site), o = site.origin;
  // (SEO pass, 5 Dec 2026: where to get it, that it is free and its size, all as the page says)
  const app = ld({ "@context": "https://schema.org", "@type": "SoftwareApplication", name: site.name, applicationCategory: "BrowserApplication", operatingSystem: "Chrome, Edge", softwareVersion: EXT.ver + ".0",
    url: o + "/extension", image: o + "/img/extension/og-3.jpg", description: "See buyer QC photos and open Taobao, Weidian, 1688 and Tmall items on your shopping agent in one click. Prices in your currency.",
    downloadUrl: o + EXT.zip, installUrl: EXT.store || undefined, fileSize: EXT.kb + " KB", isAccessibleForFree: true,
    offers: { "@type": "Offer", price: "0", priceCurrency: "USD" }, publisher: { "@type": "Organization", "@id": MAIN + "/#org", name: "Puro Classico", url: MAIN + "/" } });
  // the share card for X and the others, the picture's words, and the site's home-screen icon and app file (the main
  // site's static page has none of these)
  const alt = `${site.name}: buyer QC photos on a Weidian item page, with an Open in Oopbuy button`;
  const share = `<meta property="og:image:alt" content="${esc(alt)}"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${esc(title)}">` +
    `<meta name="twitter:description" content="${esc(desc)}"><meta name="twitter:image" content="${o}/img/extension/og-3.jpg"><meta name="twitter:image:alt" content="${esc(alt)}">`;
  return s.replace(/<main[\s\S]*?<\/main>/, () => extMain(site))
    .replace(/<meta property="og:image:height" content="\d+">/, m => m + share)
    .replace(/<link rel="icon"[^>]*>/, m => m + `<link rel="apple-touch-icon" href="${site.icons.apple}"><link rel="manifest" href="/manifest.webmanifest">`)
    .replace(/<style>\s*\/\* \/extension[\s\S]*?<\/style>/, () => EXT_CSS)   // the main site's layout of the page, for ours
    .replace(/<title>[^<]*<\/title>/, () => `<title>${esc(title)}</title>`)
    .replace(/(<meta name="description" content=")[^"]*(")/, (m, x, y) => x + esc(desc) + y)
    .replace(/(<meta property="og:title" content=")[^"]*(")/, (m, x, y) => x + esc(title) + y)
    .replace(/(<meta property="og:description" content=")[^"]*(")/, (m, x, y) => x + esc(desc) + y)
    .replace(/(<meta property="og:url" content=")[^"]*(")/, (m, x, y) => x + o + "/extension" + y)
    .replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/, () => app);
}
// The extension on the home page of a site with `ext`: one quiet line over the title.
const EXT_CHIP = site => `<a class="xt-chip" href="/extension"><i aria-hidden="true"></i><span><b>${esc(site.name)} for Chrome</b><em> QC photos on any item page</em></span><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="m9 6 6 6-6 6"/></svg></a>`;
function aboutHtml(site, c) {
  const brands = nicheBrands(site).slice(0, 18), cats = [["Tops", "/category/tops"], ["Jackets", "/category/jackets"], ["Shoes", "/category/sneakers"], ["Pants", "/category/pants"], ["Shorts", "/category/shorts"], ["Bags", "/category/bags"], ["Accessories", "/category/accessories"], ["Hats", "/category/hats"]];
  const ext = site.ext ? `<p class="seo-p1 seo-ext">The <a href="/extension">${esc(site.name)} extension</a> for Chrome and Edge shows the same QC photos on Taobao, Weidian, 1688 and Tmall item pages, with a button that opens the item on your agent.</p>` : "";
  return `<section id="seo" aria-label="About ${esc(site.name)}"><div class="wrap seo-in">${site.about(c)}${ext}` +
    `<p class="seo-lbl">Brands</p><div class="seo-chips">${brands.map(([b, s]) => `<a href="/brand/${s}">${esc(b)}</a>`).join("")}</div>` +
    `<p class="seo-lbl">Categories</p><div class="seo-chips">${cats.map(([t, u]) => `<a href="${u}">${t}</a>`).join("")}</div>` +
    `<div class="seo-qs">${site.faq.map(([q, a]) => `<details class="seo-q"><summary><h3>${esc(q)}</h3></summary><p>${esc(a)}</p></details>`).join("")}</div>` +
    `</div></section>`;
}
// The "All pages" lists of both footers (the app's and the server pages'), with this site's brands and without the lists
// of pages it does not have.
function footLinks(site) {
  const brands = nicheBrands(site).slice(0, 14);
  const col = (h, links) => [h, links];
  return [
    col("Categories", [["Tops", "/category/tops"], ["Jackets & outerwear", "/category/jackets"], ["Sneakers & shoes", "/category/sneakers"], ["Pants & jeans", "/category/pants"], ["Shorts", "/category/shorts"], ["Bags", "/category/bags"], ["Accessories", "/category/accessories"], ["Hats", "/category/hats"]]),
    col("Brands", brands.map(([b, s]) => [b, "/brand/" + s]).concat([["All brands", "/brands"]])),
    col("Spreadsheets", [[site.sheet || "Old money spreadsheet", "/"], ["Oopbuy spreadsheet", "/oopbuy-spreadsheet"], ["KakoBuy spreadsheet", "/kakobuy-spreadsheet"], ["MyCNBox spreadsheet", "/mycnbox-spreadsheet"], ["Litbuy spreadsheet", "/litbuy-spreadsheet"], ["Weidian spreadsheet", "/weidian-spreadsheet"], ["Taobao spreadsheet", "/taobao-spreadsheet"], ["1688 spreadsheet", "/1688-spreadsheet"]]),
    col("Guides", [["How to order", "/how-to-order"], ["How to read QC photos", "/guides/how-to-qc"], ["Sizing guide", "/guides/sizing"], ["Best shopping agent", "/guides/best-shopping-agent"], ["Oopbuy coupon code", "/guides/oopbuy-coupon-code"], ["All guides", "/guides"]]),
    col("Tools", (site.ext ? [["Browser extension", "/extension"]] : []).concat([["Link Converter", "/tools/link-converter"], ["QC Finder", "/tools/qc-checker"], ["Shipping Calculator", "/tools/shipping-calculator"], ["Size Estimator", "/tools/size-estimator"], ["Parcel Tracker", "/tools/parcel-tracker"]])),
  ];
}
// (a creator's own site, `own`: the same notice without our name)
const PART_OF = site => site.own ? `${esc(site.name)} is an independent directory of third-party listings. We don't sell products and aren't affiliated with any brand named on this site. Agent links are affiliate links: we may earn a commission if you order, at no extra cost to you.` : `${esc(site.name)} is part of <a href="${MAIN}/">Puro Classico</a>, an independent directory of third-party listings. We don't sell products and aren't affiliated with any brand named on this site. Agent links are affiliate links: we may earn a commission if you order, at no extra cost to you.`;

// The end of the element that starts at i: its own tag name is counted, so the cards inside a grid do not end it.
function elEnd(s, i) {
  const tag = (s.slice(i, i + 24).match(/^<([a-z0-9]+)/i) || [])[1]; if (!tag) return -1;
  const re = new RegExp(`<${tag}\\b|</${tag}>`, "gi"); re.lastIndex = i;
  for (let depth = 0, m; (m = re.exec(s));) { if (m[0][1] === "/") { if (--depth === 0) return m.index + m[0].length; } else depth++; }
  return -1;
}
// A guide's "Popular finds" (pages.js renderGuide: the 8 most viewed finds of the whole catalogue, of one marketplace, one
// category or with QC photos): here the site's own most viewed finds under the same rule, and the count in its link is
// the site's. With fewer than four the block goes.
function ownGuideFinds(s, url, site, c) {
  const at = s.indexOf('class="ga-finds"'); if (at < 0) return s;
  const a = s.lastIndexOf("<", at), b = elEnd(s, a); if (b < 0) return s;
  const box = s.slice(a, b), g0 = box.indexOf('<div class="g">'), g1 = g0 < 0 ? -1 : elEnd(box, g0); if (g1 < 0) return s;
  const { byId, all } = idx(), mine = mineOf(site), nf = n => n.toLocaleString("en-US");
  const was = [...box.slice(g0, g1).matchAll(/<a class="cl" href="\/product\/([^"#?]+)"/g)].map(m => { try { return byId.get(decodeURIComponent(m[1])); } catch (e) { return null; } }).filter(Boolean);
  const head = box.slice(0, g0);
  const plat = (head.match(/href="\/(weidian|taobao|1688)-spreadsheet"/) || [])[1] || "";
  const qc = /href="\/qc-spreadsheet"/.test(head) && was.length ? Math.max(1, Math.min(...was.map(p => p.qc || 0))) : 0;
  const cat = /href="\/category\//.test(head) && was.length && was.every(p => p.cat === was[0].cat) ? was[0].cat : "";
  const pool = all.filter(p => shown(p) && mine(p) && (!plat || p.platform === plat) && (!qc || p.qc >= qc) && (!cat || p.cat === cat));
  // the number in the block's own link ("Open the Weidian spreadsheet: 10,332 finds", "All 4,351 tops") and in the button
  // right after a bare grid ("Open all 11,402 finds") is this site's
  // (the last number of the link's words: "Open the 1688 spreadsheet: 3,210 finds" keeps its 1688)
  const own = t => t.replace(/(<a [^>]*href="\/[^"]*"[^>]*>[^<]*?)\d[\d,]*(?=[^<\d]*<)/, (m, x) => x + nf(pool.length));
  if (pool.length < 4) return s.slice(0, a) + s.slice(b);
  const tail = s.slice(b), next = /<a /.test(head) ? tail : tail.replace(/^(\s*<p>)(<a class="btn" href="\/spreadsheet">[^<]*<)/, (m, x, y) => x + own(y));
  return s.slice(0, a) + own(head) + swap(grid(pool.slice(0, 8)), url.origin, url.host, site, c) + box.slice(g1) + next;
}
// The rows under a find's page are picked from the whole catalogue: "Similar <category>" (3 to 6 of 8 from outside the
// group), the also-liked tiles, and "More <brand> finds" for a brand the site keeps only some finds of (a Patagonia
// fleece is here, the brand's other finds are not). The site's own stay, and a row is filled up with the site's most
// viewed finds of that brand or category (not the open find, none already on the page, two a brand at most among the
// similar ones). With fewer than four a row goes, heading and all.
function ownProductRows(s, url, site, c) {
  const { byId, byCat, byBrand } = idx(), mine = mineOf(site), find = id => { try { return byId.get(decodeURIComponent(id)); } catch (e) { return null; } };
  const open = find(url.pathname.split("/")[2] || "");
  s = s.replace(/<section class="psim">[\s\S]*?<\/section>/, sec => {
    const tiles = sec.match(/<a class="psim-t"[\s\S]*?<\/a>/g) || [], own = tiles.filter(t => mine(find((t.match(/href="\/product\/([^"#?]+)/) || [])[1] || "")));
    return own.length === tiles.length ? sec : own.length >= 4 ? sec.replace(/(<div class="psim-r">)[\s\S]*(<\/div>\s*<\/section>)$/, (m, x, y) => x + own.join("") + y) : "";
  });
  if (!open) return s;
  for (const [head, pool, cap] of [[/<div class="sh"><h2>More [^<]* finds<\/h2>/, byBrand.get(open.brand) || [], 99], [/<div class="sh"><h2>Similar /, byCat.get(open.cat) || [], 2]]) {
    const at = s.search(head), g0 = at < 0 ? -1 : s.indexOf('<div class="g">', at), g1 = g0 < 0 || g0 - at > 1500 ? -1 : elEnd(s, g0);
    if (g1 < 0) continue;
    const was = [...s.slice(g0, g1).matchAll(/<a class="cl" href="\/product\/([^"#?]+)"/g)].map(m => find(m[1])).filter(Boolean);
    if (was.every(mine)) continue;
    const onPage = new Set([...s.matchAll(/href="\/product\/([^"#?]+)"/g)].map(m => { try { return decodeURIComponent(m[1]); } catch (e) { return m[1]; } })).add(String(open.id));
    const keep = was.filter(mine), names = new Set(keep.map(p => p.brand + "|" + p.title)), per = new Map();
    for (const p of keep) per.set(p.brand, (per.get(p.brand) || 0) + 1);
    for (const p of pool) {
      if (keep.length >= was.length) break;
      const k = p.brand + "|" + p.title;
      if (!shown(p) || !mine(p) || onPage.has(String(p.id)) || names.has(k) || (per.get(p.brand) || 0) >= cap) continue;
      keep.push(p); names.add(k); per.set(p.brand, (per.get(p.brand) || 0) + 1);
    }
    s = keep.length >= 4 ? s.slice(0, g0) + swap(grid(keep), url.origin, url.host, site, c) + s.slice(g1) : s.slice(0, at) + s.slice(g1);
  }
  return s;
}
// A section of a guide (from its h2 to the next one) and its lines in the "On this page" lists.
function dropSection(s, id) {
  const a = s.indexOf(`<h2 id="${id}"`); if (a < 0) return s;
  const b = s.indexOf("<h2 ", a + 4); if (b < 0) return s;
  s = s.slice(0, a) + s.slice(b);
  const li = new RegExp(`<li><a href="#${id}">[\\s\\S]*?</a></li>`, "g"), n = (s.match(li) || []).length;
  return n ? s.replace(li, "").replace(/(\d+)( sections)/g, (m, k, t) => (k - 1) + t) : s;
}
// The QC tool's "Finds with the most buyer QC photos" (pages.js qcFinderExtra: the 12 of the whole catalogue): the site's
// own 12, written the same way. When the photo counts are not loaded the lines of outside finds just go, and with
// fewer than four lines the block goes. Its sentence about the main site's QC spreadsheet and count ends earlier.
function ownQcList(s, site) {
  const at = s.indexOf("Finds with the most buyer QC photos</h2>"); if (at < 0) return s;
  const a = s.lastIndexOf('<section class="prose">', at), b = a < 0 ? -1 : elEnd(s, a); if (b < 0) return s;
  const { byId, all } = idx(), mine = mineOf(site);
  const most = all.filter(p => p.qc >= 1 && p.qcN >= 1 && p.img && shown(p) && mine(p)).sort((x, y) => y.qcN - x.qcN || score(y) - score(x)).slice(0, 12);
  let sec = s.slice(a, b).replace(/, or browse all [\d,]+ finds with QC photos in the (?:<a\b[^>]*>)?QC spreadsheet(?:<\/a>)?/, "");
  const lines = most.length >= 4
    ? most.map(p => `<li><a href="${productUrl(p)}#qc">${p.brand && !p.title.toLowerCase().startsWith(p.brand.toLowerCase()) ? esc(p.brand) + " " : ""}${esc(p.title)}</a>: ${p.qcN.toLocaleString("en-US")} QC photos on its page, ${money(p.cny)}</li>`)
    : (sec.match(/<li>[\s\S]*?<\/li>/g) || []).filter(li => { try { return mine(byId.get(decodeURIComponent((li.match(/href="\/product\/([^"#?]+)/) || [])[1] || ""))); } catch (e) { return false; } });
  if (lines.length < 4) return s.slice(0, a) + s.slice(b);
  sec = sec.replace(/<ul>[\s\S]*<\/ul>/, () => "<ul>" + lines.join("") + "</ul>");
  return s.slice(0, a) + sec + s.slice(b);
}
// Links to pages this site does not have (other brands, /best, /new, a category without its finds: nicheRedirect). A list
// line or a chip that is only such a link goes, with its group when nothing is left; so does the link beside a heading
// ("See all new finds") and a button. Inside a sentence the words stay, without the link. A page that lives on the main
// site (About) is linked there directly. Scripts are left as they are.
function ownLinks(s, site) {
  const to = h => { const p = h.replace(/[?#].*$/, ""); return /^\/(?!\/)/.test(p) && !/^\/(product|img|api|go|e|r|c|fonts)\//.test(p) ? nicheRedirect(site, p) : null; };
  const out = h => { const t = to(h); return !!t && !/^https?:/.test(t); };
  const A = /<a\b([^>]*)\bhref="([^"]+)"([^>]*)>((?:(?!<\/a>)[\s\S])*)<\/a>/g;
  const { byId } = idx(), mine = mineOf(site), foreign = id => { try { const p = byId.get(decodeURIComponent(id)); return !!p && !mine(p); } catch (e) { return false; } };
  const fix = t => {
    // a list line that opens with a find from outside the group ("AP Royal Oak Watch: 20 QC photos on its page")
    t = t.replace(/<li>\s*<a\b[^>]*\bhref="\/product\/([^"#?]+)[^"]*"[^>]*>(?:(?!<\/li>)[\s\S])*<\/li>/g, (m, id) => foreign(id) ? "" : m);
    t = t.replace(/<li>\s*<a\b[^>]*\bhref="([^"]+)"[^>]*>(?:(?!<\/a>)[\s\S])*<\/a>\s*<\/li>/g, (m, h) => out(h) ? "" : m);
    t = t.replace(/<div class="hx-group"><h3>[^<]*<\/h3><ul class="hx-links[^"]*"><\/ul><\/div>/g, "");
    t = t.replace(/<div class="hx-chips">([\s\S]*?)<\/div>/g, (m, inner) => { const kept = inner.replace(A, (x, a, h) => out(h) ? "" : x); return kept.trim() ? `<div class="hx-chips">${kept}</div>` : ""; });
    t = t.replace(/<nav class="hx-row[^"]*"[^>]*>\s*<\/nav>/g, "");
    t = t.replace(/(<\/h[23]>)\s*<a\b[^>]*\bhref="([^"]+)"[^>]*>(?:(?!<\/a>)[\s\S])*<\/a>/g, (m, end, h) => out(h) ? end : m);
    // (a one-agent site: every such link in the header's menu goes whole)
    if (site.agent) t = t.replace(/<nav id="pc-nav"[\s\S]*?<\/nav>/, nav => nav.replace(A, (x, a, h) => out(h) ? "" : x));
    // (... and in the footer's row of words, where "How we check" stood as a bare word)
    if (site.agent) t = t.replace(/<nav class="flinks"[\s\S]*?<\/nav>/, nav => nav.replace(A, (x, a, h) => out(h) ? "" : x));
    // one of a row of links with dots between them ("Litbuy spreadsheet · CNFans spreadsheet"): the link, its dot and a note in brackets after it
    t = t.replace(/\s*(?:·|&middot;)\s*<a\b[^>]*\bhref="([^"]+)"[^>]*>(?:(?!<\/a>)[\s\S])*<\/a>(?:\s*\([^()<]*\))?/g, (m, h) => out(h) ? "" : m);
    t = t.replace(/<a\b[^>]*\bhref="([^"]+)"[^>]*>(?:(?!<\/a>)[\s\S])*<\/a>(?:\s*\([^()<]*\))?\s*(?:·|&middot;)\s*/g, (m, h) => out(h) ? "" : m);
    // (a one-agent site has no guides or tools: their menu lines go whole, a bare word would stand in the menu)
    const whole = site.agent ? /\bclass="[^"]*\b(btn|nl-mob|v9-nl|v9-mob|mono)\b|\bdata-i18n=/ : /\bclass="[^"]*\bbtn\b/;
    return t.replace(A, (m, a, h, b, inner) => { const d = to(h); return !d ? m : /^https?:/.test(d) ? `<a${a}href="${d}"${b}>${inner}</a>` : whole.test(a + b) ? "" : inner; });
  };
  return s.split(/(<script\b[\s\S]*?<\/script>)/).map((part, i) => i % 2 ? part : fix(part)).join("");
}
// The QC tool opens with a row of example photos picked for the main site (pages.js QC_STRIP): here only the ones that
// are this site's finds stay, and with fewer than four the row goes.
function ownExamples(s, site) {
  return s.replace(/<section class="tk-qcs"[\s\S]*?<\/section>/, sec => {
    const { byId } = idx();
    const own = mineOf(site), mine = (sec.match(/<li>[\s\S]*?<\/li>/g) || []).filter(li => {
      const id = (li.match(/href="\/product\/([^"#?]+)/) || [])[1];
      try { return own(id && byId.get(decodeURIComponent(id))); } catch (e) { return false; }
    });
    return mine.length >= 4 ? sec.replace(/(<ul class="tk-qcs-r">)[\s\S]*?(<\/ul>)/, (m, x, y) => x + mine.join("") + y) : "";
  });
}

// A site with its own finds and one agent (Bob Grisch, `own` and `agent`; SEO pass of 5 Dec 2026). The server pages his
// build borrows from the engine named Puro Classico's agents in what Google reads: every hub's and find's description
// ("Buy via MyCNBox, KakoBuy, Oopbuy or your agent"), the brand and Weidian FAQ answers and their structured data ("buy
// links for Litbuy, Oopbuy, MyCNBox ... and 12 more agents", "opens it in MyCNBox"), a find's "Spreadsheets" row, the
// "Shop this on" agent pills, the Litbuy page's table of MyCNBox with our MyCNBox code, a video and tools his site has not
// got, and Puro Classico's weekly link check as if it were his. Here every Buy opens one agent with his code: a list of
// agents becomes that agent, and the lines about other agents, the video, the tools and the link check go. The page's
// text and structured data only: its other scripts stay as they are.
const AGN = Object.values(AGENTS).map(a => a.name).concat("CNFans").join("|");
const AG_ONE = `(?:<a [^>]*>)?(?:${AGN})(?:<\\/a>)?`;
const AG_LIST = new RegExp(`${AG_ONE}(?:(?:,\\s*|\\s+(?:and|or)\\s+)${AG_ONE})+(?:,?\\s+(?:and|or)\\s+(?:\\d+ more agents|more|every other agent|any (?:other )?shopping agent|another shopping agent|your agent|other agents))?`, "g");
// the one marketplace of a build whose finds all come from one ("Weidian"), else ""
let ONE_PLAT = null;
const onePlat = () => { if (ONE_PLAT === null) { const k = new Set(P.map(p => p.platform)); ONE_PLAT = k.size === 1 ? ({ weidian: "Weidian", taobao: "Taobao", "1688": "1688" })[[...k][0]] || "" : ""; } return ONE_PLAT; };
const LD_Q = q => new RegExp(`,?\\{"@type":"Question","name":"${q}","acceptedAnswer":\\{"@type":"Answer","text":"(?:[^"\\\\]|\\\\.)*"\\}\\}`, "g");
function oneAgent(s, site) {
  const A = (AGENTS[site.agent] || {}).name; if (!A) return s;
  const tail = site.code ? ` with code ${site.code}` : "", plat = site.all ? onePlat() : "";
  const words = t => {
    t = t
      // the Weidian FAQ: Puro Classico's weekly check of its own links, with its numbers (his finds are not in it)
      .replace(LD_Q("Are the [^\"]* links still working\\?"), "")
      .replace(/Finds are added as we find them: [\d,]+ in the last 7 days\.(?: Every Weidian link is checked each week \([^)]*\): deleted listings are hidden and sold-out ones are marked\.)?/g, `The finds come from ${site.name}'s own sheet and are updated from it regularly.`)
      // "Pick your agent" in the marketplace page's steps, and the FAQ answers about other agents
      .replace(/The Buy button on (?:each|every) find opens it in MyCNBox(?:, and each find(?:'|&#39;)s (?:own )?page has (?:a )?buttons? for [^."<]*)?\./g, `Every Buy button here opens the find on ${A}${tail}.`)
      .replace(/Each find(?:'|&#39;)s page has buy links for [^."<]*?, so this one [^."<]*? spreadsheet works with each of those agents\./g, `Every find opens on ${A}${tail}.`)
      .split(" (MyCNBox by default)").join("")
      .replace(AG_LIST, A)
      .split(`${A} all take `).join(`${A} takes `)
      .split(`Open it on ${A}.`).join(`Open it on ${A}${tail}.`)
      .split(`Buy via ${A}.`).join(`Buy on ${A}${tail}.`)
      .split("Buy via Oopbuy or any agent.").join(`Buy on ${A}${tail}.`)
      .split("Price, QC &amp; Agent Links").join(`Price, QC &amp; ${A} Link`).split("Price, QC & Agent Links").join(`Price, QC & ${A} Link`)
      .replace(/\b[Yy]our agent\b/g, A);
    // every find on the site comes from one marketplace
    return plat ? t.split("Weidian, Taobao and 1688").join(plat) : t;
  };
  const html = t => {
    // a find's page: the "Spreadsheets" row (other agents' pages), "More finds: ... on the Oopbuy spreadsheet", the tools,
    // the guides and the video
    t = t.replace(/<dt>(?:<svg\b(?:(?!<\/svg>)[\s\S])*<\/svg>)?Spreadsheets<\/dt><dd>(?:(?!<\/dd>)[\s\S])*<\/dd>/g, "")
      // ... and "Link check: Online on <day>", the day of Puro Classico's weekly check of its own finds (his are not in it)
      .replace(/<dt>(?:<svg\b(?:(?!<\/svg>)[\s\S])*<\/svg>)?Link check<\/dt><dd>Online on [^<]*<\/dd>/g, "")
      .replace(/<p class="pd-hubs"[^>]*>[\s\S]*?<\/p>/g, "")
      .replace(/<p class="qc-tool"[^>]*>[\s\S]*?<\/p>/g, "")
      .replace(/<p>Step by step: <a href="\/guides\/how-to-qc">[\s\S]*?<\/p>/g, `<p>No buyer photos yet? ${A} photographs your own item at its warehouse: check those photos before you ship.</p>`)
      .split("<strong>Buy via Oopbuy</strong> (or your agent)").join(`<strong>Buy via ${A}</strong>`)
      .split(', check our <a href="/guides/sizing">sizing guide</a>, and pay').join(" and pay")
      .split(' (<a href="/guides/how-to-qc">what to look for</a>)').join("")
      .split(' (<a href="/tools/shipping-calculator">shipping calculator</a>)').join("")
      .replace(/ <a href="\/how-to-order">Watch the [\w-]+ video<\/a>\./g, "")
      .split('New to this? <a href="/how-to-order">Watch the how-to-order video</a>.').join('New to this? See <a href="/how-to-order">how to order</a>.')
      .split(', see <a href="/guides/how-to-qc">how to read QC photos</a>, then').join(", then")
      // the agent's own page: its table beside MyCNBox (our MyCNBox code in it) and the line about all six agents
      .replace(/<h3>[^<]* side by side<\/h3>[\s\S]*?<p>All [a-z]+ agents[\s\S]*?<\/p>/g, "")
      .replace(/ Our <a href="\/tools\/shipping-calculator">shipping calculator<\/a> gives a second estimate\./g, "")
      // the marketplace page: its steps, its video and its tools
      .replace(/<li><strong>Pick your agent\.<\/strong>[\s\S]*?<\/li>/g, `<li><strong>Make your ${A} account.</strong> Every Buy button here opens the find on ${A}${site.code ? `, with code ${site.code} in the link` : ""}.</li>`)
      .replace(/<p>Prefer video\?[\s\S]*?<\/p>/g, "")
      .replace(/ through any agent<\/h3>/g, ` on ${A}</h3>`)
      .replace(/ Our guide on <a href="\/guides\/how-to-qc">how to read QC photos<\/a> goes through each check\./g, "")
      .replace(/, or browse only those finds on the <a href="\/qc-spreadsheet">QC finder spreadsheet<\/a>\./g, ".")
      .replace(/ ?The <a href="\/tools\/link-converter">link converter<\/a> turns a full [^<]{0,40} link, or an agent link, into a buy link for every agent, and the <a href="\/tools\/qc-checker">QC photo finder<\/a> looks up buyer QC photos for it\./g, "")
      .split(' See the <a href="/guides/sizing">rep sizing guide</a> or try the <a href="/tools/size-estimator">size estimator</a>.').join("")
      .split(' For other weights, the <a href="/tools/shipping-calculator">shipping calculator</a> gives a ballpark and <a href="/guides/shipping-lines">shipping lines explained</a> says what tax-free, EMS and express lines mean.').join("")
      .split(' Get a rough figure with the <a href="/tools/shipping-calculator">shipping calculator</a>, compare lines in <a href="/guides/shipping-lines">shipping lines explained</a>, and follow').join(" Follow")
      .replace(/<details><summary>Are the [^<]* links still working\?<\/summary>[\s\S]*?<\/details>/g, "")
      // the share of the site's finds on this marketplace, when it is all of them
      .replace(/On this spreadsheet ([\d,]+) of the \1 finds \(100%\) are (\w+) listings; the rest are on <a href="\/taobao-spreadsheet">Taobao<\/a> and <a href="\/1688-spreadsheet">1688<\/a>\./g, (m, n, p) => `Every one of the ${n} finds on this spreadsheet is a ${p} listing.`)
      // the hidden header link and the app's hidden blocks that name other agents: Puro Classico's MyCNBox sign-up with its
      // code, a Trustpilot score of MyCNBox and the tools strip (nothing reads them but their styles)
      .replace(/<a class="hcta" id="pc-mycnbox-btn"[^>]*>[^<]*<\/a>/g, "");
    // (... and the /spreadsheet hero's hidden line "Buy in 17 agents · Links checked weekly · Watch the 56s video")
    for (const open of ['<div class="hx-shop">', '<div class="v9-trust">', '<section class="v9-sec v9-mini"', '<div class="spx-proof">']) {
      for (let i = t.indexOf(open), n = 0; i >= 0 && n < 20; i = t.indexOf(open, i), n++) { const e = elEnd(t, i); if (e < 0) break; t = t.slice(0, i) + t.slice(e); }
    }
    return words(t);
  };
  const ld = t => words(t).replace(/"mainEntity":\[,/g, '"mainEntity":[');   // a question taken out first in its list
  return s.split(/(<script\b[\s\S]*?<\/script>)/).map((part, i) => i % 2 === 0 ? html(part) : /^<script type="application\/ld\+json">/.test(part) ? ld(part) : part).join("");
}

// The head of every page of a site with its own finds (5 Dec 2026, SEO pass): the main site's search keywords (its
// agents) and Search Console token go; a page that shared the main site's picture (og.png says "Puro Classico", the
// how-to video's poster shows its site) shares this site's, and a page without a picture, a title to share or a site
// name (the legal pages) gets them. /spreadsheet gets the site's own title and description (`sheetTitle`, `sheetDesc`):
// it had the main site's "The Easiest Spreadsheet to Use for China" and a list of its agents and brands.
function ownHead(s, url, site, c) {
  s = s.replace(/<meta name="keywords" content="[^"]*">\s*/gi, "").replace(/<meta name="google-site-verification" content="[^"]*">\s*/gi, "");
  const pic = site.origin + site.icons.og, alt = `${esc(site.name)}: ${esc(site.h1)}`;
  const theirs = () => /(<meta (?:property|name)="(?:og:image|twitter:image)" content=")(?:https?:\/\/[^"\/]*)?\/(?:og(?:-2)?\.png|media\/tutorial-poster\.jpg)(?:\?[^"]*)?"/gi;
  if (theirs().test(s)) s = s.replace(theirs(), (m, a) => `${a}${pic}"`)
    .replace(/(<meta (?:property|name)="(?:og:image:alt|twitter:image:alt)" content=")[^"]*"/gi, (m, a) => `${a}${alt}"`)
    .replace(/(<meta property="og:image:width" content=")\d+"/i, (m, a) => `${a}1200"`).replace(/(<meta property="og:image:height" content=")\d+"/i, (m, a) => `${a}630"`);
  const add = [];
  if (!/<meta property="og:title"/i.test(s)) {
    const t = (s.match(/<title>([^<]*)<\/title>/i) || [])[1], u = (s.match(/<link rel="canonical" href="([^"]*)"/i) || [])[1];
    if (t) add.push('<meta property="og:type" content="website">', `<meta property="og:title" content="${t}">`, ...(u ? [`<meta property="og:url" content="${u}">`] : []));
  }
  if (!/<meta property="og:site_name"/i.test(s)) add.push(`<meta property="og:site_name" content="${esc(site.name)}">`);
  if (!/<meta property="og:image"/i.test(s)) add.push(`<meta property="og:image" content="${pic}">`, '<meta property="og:image:width" content="1200">', '<meta property="og:image:height" content="630">', `<meta property="og:image:alt" content="${alt}">`);
  else if (!/<meta property="og:image:alt"/i.test(s) && s.includes(`<meta property="og:image" content="${pic}">`)) add.push(`<meta property="og:image:alt" content="${alt}">`);
  if (!/<meta name="twitter:card"/i.test(s)) add.push('<meta name="twitter:card" content="summary_large_image">');
  if (add.length) s = s.replace(/<meta name="description" content="[^"]*">/i, m => m + "\n" + add.join("\n"));
  // /brands: its title is "Brands | <site>" (page()), its share title was the main site's
  if (/^\/brands\/?$/.test(url.pathname)) s = s.replace(/(<meta (?:name|property)="(?:og:title|twitter:title)" content=")[^"]*"/gi, (m, a) => `${a}Brands | ${esc(site.name)}"`);
  if (site.sheetTitle && /^\/spreadsheet\/?$/.test(url.pathname)) {
    const T = site.sheetTitle(c), D = site.sheetDesc(c), J = x => JSON.stringify(x).slice(1, -1).replace(/</g, "\\u003c");
    s = s.replace(/<title>[^<]*<\/title>/i, () => `<title>${esc(T)}</title>`)
      .replace(/(<meta (?:name|property)="(?:og:title|twitter:title)" content=")[^"]*"/gi, (m, a) => `${a}${esc(T)}"`)
      .replace(/(<meta (?:name|property)="(?:description|og:description|twitter:description)" content=")[^"]*"/gi, (m, a) => `${a}${esc(D)}"`)
      .replace(/("@type":"CollectionPage","@id":"[^"]*\/spreadsheet#page","name":")[^"]*(","url":"[^"]*","description":")[^"]*"/, (m, a, b) => `${a}${J(T)}${b}${J(D)}"`);
  }
  return s;
}

// for scripts/test_niche.mjs: the steps that keep a server page to the site's own finds and pages
export const nicheParts = { elEnd, ownGuideFinds, dropSection, ownProductRows, ownQcList, ownLinks, ownExamples, oneAgent, ownHead };

function page(s, url, site, c, acct = { on: false }) {
  const origin = url.origin, home = url.pathname === "/" || url.pathname === "/index.html";
  const ads = adsOn(url.hostname);
  s = s.replace(/<meta charset="utf-8">/i, m => m + (ads ? adsHead() : "") + nicheHead(site) + acctHead(acct.on));
  const css = nicheCss(site) + (acct.on ? faced(site, acctCss(site)) : ACCT_OFF_CSS);
  s = /<\/head>/i.test(s) ? s.replace(/<\/head>/i, css + "</head>") : s.replace(/<div class="masthead"/, css + '<div class="masthead"');   // index.html has no </head>
  // the phone header's fit check, right after the header (the app's masthead ends with the account menu)
  s = s.includes('id="acct-menu" hidden></div>') ? s.replace('id="acct-menu" hidden></div>', m => m + FIT_JS) : s.replace("</header>", m => m + FIT_JS);
  // no assistant here: it answers from every find of Puro Classico
  s = s.replace(/<script src="\/chat\.js[^"]*"[^>]*><\/script>/g, "").replace(/<script id="pc-chat-boot">[\s\S]*?<\/script>/g, "");
  // the site's own scripts under their own addresses: Cloudflare keeps /app.js and the static scripts by address
  s = s.replace(/(\b(?:src|href)="\/(?:app|pcs|track)\.js\?v=[^"&]+)"/g, `$1&nv=${site.key}-${NICHE_VER}"`);
  if (url.pathname.startsWith("/product/")) s = s.replace('<details class="dcard dmore">', '<details class="dcard dmore" open>');   // the Details rows show without a click
  if (/^\/how-to-order\/?$/.test(url.pathname)) s = howTo(s, site);
  const extHere = !!site.ext && /^\/extension(\.html)?\/?$/.test(url.pathname);
  if (extHere) s = extPage(s, site);
  // ... and a word for it in both headers' menus (the row of words, and the Menu list of small screens)
  if (site.ext) { const cur = extHere ? ' aria-current="page"' : "";
    s = s.replace(/(<a class="(v9-mob|nl-mob)" href="\/how-to-order"[^>]*>[^<]*<\/a>)/g, (m, x, k) => `${x}<a class="${k}" href="/extension"${cur}>Extension</a>`)
      .replace(/(<a class="v9-nl" href="\/how-to-order"[^>]*>[^<]*<\/a>)(\s*<span class="nl-pill")/, (m, x, y) => `${x}<a class="v9-nl" href="/extension">Extension</a>${y}`)
      .replace(/(<a href="\/how-to-order"[^>]*>[^<]*<\/a>)(<span class="nl-pill")/, (m, x, y) => `${x}<a href="/extension"${cur}>Extension</a>${y}`); }
  if (!site.all && s.includes('class="tk-qcs"')) s = ownExamples(s, site);
  if (!site.all && url.pathname.startsWith("/tools/")) s = ownQcList(s, site);
  if (!site.all && url.pathname.startsWith("/guides/")) {
    s = ownGuideFinds(s, url, site, c);
    // the explainer's two sections of the main site's numbers (its count per category, this week's new finds) are not this site's
    if (url.pathname === "/guides/what-is-a-rep-spreadsheet") s = dropSection(dropSection(s, "what-is-in-this-rep-spreadsheet"), "new-finds-this-week");
  }
  if (!site.all && url.pathname.startsWith("/product/")) s = ownProductRows(s, url, site, c);
  if (site.own && site.agent) s = oneAgent(s, site);
  s = ownLinks(s, site);
  // a one-agent site: a find's page has no menu of other agents (their links carry Puro Classico's codes)
  if (site.agent) s = s.replace(/<details class="buy-more">[\s\S]*?<\/details>/g, "");
  // this site's page has no video, and its indexes carry plain names
  s = s.split("How to order (video)").join("How to order").split("A 56-second walkthrough: find").join("Five steps: find");
  if (/^\/brands\/?$/.test(url.pathname)) s = s.replace(/<h1>Rep brands A to Z<\/h1>/, "<h1>Brands</h1>").replace(/<title>[^<]*<\/title>/, () => `<title>Brands | ${esc(site.name)}</title>`);
  if (/^\/tools\/?$/.test(url.pathname)) s = s.replace(/<h1>Free Rep Tools<\/h1>/, "<h1>Tools</h1>");
  // the privacy page names this site's own emails and the box on its sign-up card
  if (/^\/privacy\/?$/.test(url.pathname) && site.acct) s = s.split('"Email me new drops &amp; deals"').join(`"${esc(site.acct.gate_optin)}"`).split("weekly picks, saved-find alerts").join("the weekly edit, saved-find alerts");
  // the host with the Google Ads tag says so (5 Dec 2026: the page said "no advertising cookies" while the tag ran)
  if (/^\/privacy\/?$/.test(url.pathname) && ads) s = adsPrivacy(s);
  if (acct.on) {
    // the app with this site's account calls (the script and its preload under the same address), the card's words in the
    // HTML itself so Puro Classico's never flash, and the code form at the end of the page
    s = s.replace(/(\b(?:src|href)="\/app\.js\?v=[^"]+)"/g, `$1&a=1"`)
      .replace(/(data-i18n="(gate_h|gate_sub|send_link|gate_optin|cont_guest|magic_title|magic_sub)"[^>]*>)[^<]*/g, (m, a, k) => a + esc(site.acct[k]));
    const tail = acctJs({ api: "/api/niche-auth", members: site.key + "_members", del: site.key + "_delete_me", name: site.name, joined: site.joined, nudge: site.nudge, onNew: ads ? adsNew() : "" });
    s = /<\/body>/i.test(s) ? s.replace(/<\/body>/i, tail + "</body>") : s + tail;
  } else if (site.own && site.acct) {
    // the hidden card's words are this site's too, not Puro Classico's offer of another agent (5 Dec 2026, SEO pass)
    s = s.replace(/(data-i18n="(gate_h|gate_sub|send_link|gate_optin|cont_guest|magic_title|magic_sub)"[^>]*>)[^<]*/g, (m, a, k) => a + esc(site.acct[k]));
  }
  s = s.replace(/(<link rel="(?:icon|shortcut icon)"[^>]*href=")[^"]*"/gi, `$1${site.icons.fav}"`).replace(/(<link rel="apple-touch-icon"[^>]*href=")[^"]*"/gi, `$1${site.icons.apple}"`);
  s = s.replace(/<meta name="theme-color" content="[^"]*">/i, `<meta name="theme-color" content="${site.theme.light}">`);
  if (home) {
    const T = site.title(c), D = site.desc(c);
    s = s.replace(/<title>[^<]*<\/title>/i, `<title>${esc(T)}</title>`)
      .replace(/(<meta name="description" content=")[^"]*"/i, `$1${esc(D)}"`).replace(/(<meta property="og:title" content=")[^"]*"/i, `$1${esc(T)}"`)
      .replace(/(<meta property="og:description" content=")[^"]*"/i, `$1${esc(D)}"`).replace(/(<meta name="twitter:title" content=")[^"]*"/i, `$1${esc(T)}"`)
      .replace(/(<meta name="twitter:description" content=")[^"]*"/i, `$1${esc(D)}"`)
      .replace(/<meta name="keywords" content="[^"]*">\s*/i, "")
      .replace(/<meta name="google-site-verification" content="[^"]*">\s*/i, "")   // Puro Classico's; this site gets its own when its domain is verified
      .replace(/(<meta (?:property|name)="(?:og:image|twitter:image)" content=")[^"]*"/gi, `$1${site.origin}${site.icons.og}"`)
      .replace(/(<meta (?:property|name)="(?:og:image:alt|twitter:image:alt)" content=")[^"]*"/gi, `$1${esc(site.name)}: ${esc(site.own || site.key === "repsheet" ? site.h1 : site.h1.toLowerCase())}"`)   // Haul Helper's keeps "QC" in capitals; Bob's says "Bob's", not "bob's"
      .replace(/(<meta property="og:url" content=")[^"]*"/i, `$1${site.origin}/"`)
      .replace(/(<link rel="canonical" href=")[^"]*"/i, `$1${site.origin}/"`);
    s = s.replace(/(<h1 class="hero-h v9-hero-h"[^>]*>)[\s\S]*?<\/h1>\s*<p class="hero-sub v9-hero-sub"[^>]*>[\s\S]*?<\/p>/,
      (m, h) => `${site.ext ? EXT_CHIP(site) : ""}${h.replace(/ data-i18n="[^"]*"/, "")}${esc(site.h1)}</h1><p class="hero-sub v9-hero-sub">${esc(site.sub(c))}</p>`);
    s = s.replace(/<section id="seo" aria-label="[^"]*">[\s\S]*?<\/section>/, () => aboutHtml(site, c));
    s = s.replace(/<script type="application\/ld\+json">\s*\{"@context":"https:\/\/schema\.org","@graph":[\s\S]*?<\/script>/, () => homeLd(site, c));
  } else {
    // every other page belongs to www.puroclassico.com in Google's eyes (the same finds and copy)
    // (a site with finds of its own, `own`: the page is its own)
    // (... and so is the page of the extension that carries this site's name)
    s = s.replace(/(<link rel="canonical" href=")([^"]*)"/i, (m, a, href) => { try { const u = new URL(href, origin); return `${a}${site.own || extHere ? site.origin : MAIN}${u.pathname}${u.search}"`; } catch (e) { return m; } });
  }
  if (site.own) s = ownHead(s, url, site, c);
  // the app's footer: the bar's line, the "All pages" lists and the small print
  // (a site with one agent: without the links to pages it does not have, and without a list left empty)
  const cols = site.agent ? footLinks(site).map(([h, l]) => [h, l.filter(([, u]) => !nicheRedirect(site, u))]).filter(([, l]) => l.length) : footLinks(site);
  s = s.replace(/(<span data-i18n="footer_line">)[^<]*(<\/span>)/, `$1${esc(site.line)}$2`)
    .replace(/<nav class="seo-links" aria-label="Explore">[\s\S]*?<\/nav>/, () => `<nav class="seo-links" aria-label="Explore">${cols.map(([h, l]) => `<div><b>${esc(h)}</b>${l.map(([t, u]) => `<a href="${u}">${esc(t)}</a>`).join("")}</div>`).join("")}</nav>`)
    .replace(/(<p class="wrap seo-disc">)[\s\S]*?(<\/p>)/, (m, a, z) => a + PART_OF(site) + z);
  // the server pages' footer (site.js): the same lists
  s = s.replace(/(<details class="fall"><summary>[\s\S]*?<\/summary><div class="cols">)[\s\S]*?(<\/div>\s*<\/details>)/, (m, a, z) => a + cols.map(([h, l]) => `<div><h4>${esc(h)}</h4>${l.map(([t, u]) => `<a href="${u}">${esc(t)}</a>`).join("")}</div>`).join("") + z);
  // /brands: only the brands of this site
  if (url.pathname === "/brands" && !site.all) s = brandsPage(s, site);
  s = s.split('placeholder="Try Moncler or Jordan 4"').join(`placeholder="${esc(site.hint)}"`);
  // the /spreadsheet hero's trending searches: this site's, not Puro Classico's
  if (site.trend) s = s.replace(/(<div class="spx-trend"[^>]*>[\s\S]*?<span class="spx-tl">[\s\S]*?<\/span>)[\s\S]*?(<\/div>)/, (m, head, end) => head +
    site.trend.map(([label, q]) => `<a class="spx-chip" href="/spreadsheet?q=${encodeURIComponent(q)}" data-q="${esc(q)}">${esc(label)}</a>`).join("") + end);
  // Haul Helper (SEO pass, 5 Dec 2026): its own share picture where a page had the main site's (/og.png shows Puro
  // Classico's name and words: /spreadsheet, the guides, the tools, /brands), its own mark as a guide's publisher logo,
  // and the photos' alt texts without "rep" (its own words say "finds"; the app's are patched the same way, ALT_PATCHES).
  // The other sites stay as they are.
  if (site.key === "repsheet") s = s.split(origin + "/og.png").join(site.origin + site.icons.og).split(origin + "/og-2.png").join(site.origin + site.icons.og).split(origin + "/logo-mark.png").join(site.origin + site.icons.i512)
    .replace(/(\salt="[^"]*?) rep"/g, '$1"');
  return s;
}
function brandsPage(s, site) {
  const ok = new Set(nicheBrands(site).map(b => b[1]));
  let n = 0;
  s = s.replace(/<a href="\/brand\/([a-z0-9-]+)">[\s\S]*?<\/a>/g, (m, slug) => { if (!ok.has(slug)) return ""; n++; return m; });
  s = s.replace(/<h2 class="az-h">[^<]*<\/h2><div class="chips"><\/div>/g, "");
  return s.replace(/(<p class="lead">)[\s\S]*?(<\/p>)/, `$1The ${n} brands with their own page on ${esc(site.name)}, with the number of finds for each.$2`);
}

// Pages and data kept at the edge like Wishifinds' (archCachedPage): looked up before the page is made again.
const shortOk = url => !/^\/(api|e|go|r|c)\//.test(url.pathname) && !/^\/unsubscribe\/?$/.test(url.pathname) && !url.pathname.startsWith("/img/") && !url.hostname.endsWith(".localhost");   // never kept on a local test server
const shortKey = (site, url) => new Request(`https://ssr-cache.internal/niche-page/${site.key}/${NICHE_VER}/${PRODUCT_TPL}/${url.host}${url.pathname}${url.search}`);
const SHORT_TTL = 1800;
export async function nicheCachedPage(ctx, url, site) {
  if (ctx.request.method !== "GET" || !shortOk(url)) return null;
  const hit = await caches.default.match(shortKey(site, url)).catch(() => null);
  if (!hit) return null;
  const r = new Response(hit.body, hit);
  r.headers.set("cache-control", hit.headers.get("x-niche-cc") || "no-cache"); r.headers.delete("x-niche-cc"); r.headers.set("x-niche-done", "1");
  return r;
}
// The app's script on a niche host. Each patch names code of index.html; scripts/test_niche.mjs fails when one is gone.
export const APP_PATCHES = [
  // photo copies (/img/r/) and the search's thumbnails work on this host too
  ['/(^|\\.)(puroclassico|archive-finds)\\.com$/.test(location.hostname)', "true"],
  // the welcome tour has no "What's your style?" step: the whole site is one style
  ["const skip=k=>(k===3&&LOCKED)||(k===4&&!suOf());", "const skip=k=>k===1||(k===3&&LOCKED)||(k===4&&!suOf());"],
  // ... nor Puro Classico's video, which shows its own site
  [TOUR_VIDEO, ""],
  // ... and "How ordering works" is four lines with a short sentence each (this look has no icons to carry them)
  ['const how=[["cart","Tap Buy"],["store","Agent buys it"],["camera","Check QC photos"],["truck","Ships to you"]];',
   'const how=[["cart","Tap Buy<small>The find opens at your shopping agent.</small>"],["store","The agent buys it<small>It reaches the agent\'s warehouse in a few days.</small>"],["camera","Check the QC photos<small>Real photos of your item. Not right? Send it back.</small>"],["truck","It ships to you<small>Pick a shipping line and it comes to your door.</small>"]];'],
];
// A site's own patches (`patches` in SITES), after the shared ones. The general site: with no filter chosen the count is
// the sheet's size once ("11,424 finds", it said "11,424 of 11,424 finds"), in every language of the app: the words
// around the total go ("of {t} ", "von {t} ", "/ {t} "), and German's "Funden" stands as "Funde" without the "von".
export const COUNT_PATCHES = [
  ['_s=t("count").replace("{n}",_n).replace("{t}",_t);', '_k=list.length===ALL.length?t("count").replace(/\\S+ \\{t\\} /,"").replace(/Funden$/,"Funde"):t("count"), _s=_k.replace("{n}",_n).replace("{t}",_t);'],
  ['const _p=t("count").split("{n}");', 'const _p=_k.split("{n}");'],
];
// The general site's tour (owner, 4 Dec 2026). "why does it auto selected this, make it autoselected oopbuy": the app's
// tour opens on an agent the browser picked earlier (pc.agent.picked); here it always opens on the default agent, and
// the Buy buttons follow it as for a new visitor. The finish's confetti is in the site's colours (the app's are sand).
export const TOUR_PATCHES = [
  ['let _picked=false; try{ _picked=localStorage.getItem("pc.agent.picked")==="1"; }catch(e){}', "let _picked=false;"],
  ['const COLS=["#E9DCC6","#D8C3A5","#C8A27C","#B98B6E","#E7C9B5","#FFFFFF","#F4F1EA","#C9CCD1","#A9AEB5","#8F877C"];',
   'const COLS=["#0071E3","#4DA3FF","#9CCBFF","#D6E9FF","#0A66F0","#FFFFFF","#F4F1EA","#C9CCD1","#A9AEB5","#111113"];'],
];
// (The buttons beside a find's photo were three patches here, GAL_PATCHES, until 4 Dec 2026: the app has them itself
// since the owner asked for them on Puro Classico too. Their look on this site is still in REP_SKIN, .g-nav, and a
// site without `photoNav` hides them: findCss.)
// The photos' alt texts on the general site (SEO pass, 5 Dec 2026): the find's name without "rep" at the end, as page()
// does for the server's cards (its own words say "finds").
export const ALT_PATCHES = [
  ['const altOf=p=>{ const t=p.title||"", b=p.brand||""; return (b&&!t.toLowerCase().startsWith(b.toLowerCase())?b+" ":"")+t+" rep"; };',
   'const altOf=p=>{ const t=p.title||"", b=p.brand||""; return (b&&!t.toLowerCase().startsWith(b.toLowerCase())?b+" ":"")+t; };'],
];
export const REP_PATCHES = [...COUNT_PATCHES, ...TOUR_PATCHES, ...ALT_PATCHES];
// Bob Grisch's site is made from the general site's entry: the count, not the tour's two lines (his site has one agent
// and no agent step, and its finish keeps the app's own confetti colours).
export const BOB_PATCHES = [...COUNT_PATCHES];
// The app's own words on this site (the T table in index.html, every language): put in right before a known line of the app.
export const T_ANCHOR = "/* 12 Nov 2026: the Recommended pill on partner-swapped finds */";
const tPatch = (site, acct) => `;(function(){try{var o=${JSON.stringify({ ...site.words, footer_line: site.line, ...(acct ? site.acct : {}) })};for(var l in T)Object.assign(T[l],o)}catch(e){}})();\n`;
export async function nicheRewrite(ctx, res, url, site) {
  if (res.headers.get("x-niche-done")) { const r = new Response(res.body, res); r.headers.delete("x-niche-done"); return r; }   // kept, already rewritten
  const type = res.headers.get("content-type") || "";
  if (!(res.status === 200 || (res.status >= 400 && /html/i.test(type))) || !/html|javascript|json/i.test(type)) return res;
  if (/^\/(api|e|go|r|c)\//.test(url.pathname) || url.pathname === "/catalog.js") return res;   // the APIs and tracked links pass as they are; the catalogue is filtered where it is made
  const html = /html/i.test(type), js = /javascript/i.test(type);
  if (!html && !js && !/^\/(search-index\.json|data\/dashboard\.json)$/.test(url.pathname)) return res;
  if (js && !/^\/(app|pcs|track|size|also|buy1|feedback)\.js$/.test(url.pathname)) return res;
  const cacheable = !html && url.searchParams.has("v") && !url.hostname.endsWith(".localhost");   // a local test server keeps nothing
  const short = !cacheable && (res.status === 200 || (res.status === 404 && html)) && ctx.request.method === "GET" && !res.headers.has("set-cookie") && shortOk(url);
  const key = cacheable ? new Request(`https://ssr-cache.internal/niche/${site.key}/${NICHE_VER}/${url.host}${url.pathname}${url.search}`) : short ? shortKey(site, url) : null;
  if (key && !short) { const hit = await caches.default.match(key).catch(() => null); if (hit) return hit; }
  const [rep, raw, acct] = await Promise.all([reportedIds(ctx.env, url.origin), res.text(), html ? nicheAccounts(ctx.env, url, site, ctx.request.headers.get("x-site-acct") === "1") : null]);
  setHidden(rep);   // so the counts leave out the hidden finds
  const c = nicheCounts(site);
  let body;
  if (url.pathname === "/search-index.json") body = searchIndex(raw, site);
  else if (url.pathname === "/data/dashboard.json") body = dashboard(raw, site);
  else {
    body = swap(raw, url.origin, url.host, site, c);
    if (html) body = noWordmark(page(body, url, site, c, acct));   // the main site's logo is never shown here: not preloaded either (4 Dec 2026)
    else if (url.pathname === "/app.js" || url.pathname === "/pcs.js") {
      for (const [from, to] of APP_PATCHES) body = body.split(from).join(from === TOUR_VIDEO && site.video ? tourVideo(site.video) : to);
      if (site.video) body = body.split(VID_LINE).join(`const vid={src:${JSON.stringify(site.video.src)},poster:${JSON.stringify(site.video.poster)}};`);
      if (url.pathname === "/app.js" && site.patches) for (const [from, to] of site.patches()) body = body.split(from).join(to);
      if (url.pathname === "/app.js") {
        const a = url.searchParams.get("a") === "1";   // set by page() when the site's accounts are on
        if (a) body = appAcct(body, site);
        body = body.replace(T_ANCHOR, m => tPatch(site, a) + m);
      }
    }
  }
  const out = new Response(body, res);
  for (const h of ["content-length", "content-encoding", "etag"]) out.headers.delete(h);
  if (html) noWordmarkLink(out.headers);
  // (an answer that says no-store is not kept here either: /app.js or /app.css asked for by a wrong hash, 4 Dec 2026)
  if (key && !short && !/no-store/i.test(out.headers.get("cache-control") || "")) ctx.waitUntil(caches.default.put(key, out.clone()).catch(() => {}));
  if (key && short) {
    const keep = new Response(body, out); keep.headers.set("x-niche-cc", out.headers.get("cache-control") || "no-cache"); keep.headers.set("cache-control", "public, max-age=" + SHORT_TTL);
    ctx.waitUntil(caches.default.put(key, keep).catch(() => {}));
  }
  return out;
}
// The header search of the server pages reads /search-index.json: only this site's finds in it.
function searchIndex(raw, site) {
  try {
    const j = JSON.parse(raw), ok = new Set(P.filter(site.keep).map(p => String(p.id)));
    for (const k of Object.keys(j)) if (Array.isArray(j[k]) && j[k].length && Array.isArray(j[k][0])) j[k] = j[k].filter(r => ok.has(String(r[0])));
    return JSON.stringify(j);
  } catch (e) { return raw; }
}
// The search panel's Popular chips come from the week's top searches of Puro Classico: here the site's own.
function dashboard(raw, site) {
  if (!site.trend) return raw;   // a site with every find: the real top searches are its own
  try { const j = JSON.parse(raw); if (j && j.search) j.search.top = site.trend.map(([, q]) => [q, 9, 9, 9]); return JSON.stringify(j); } catch (e) { return raw; }
}

// ---------------------------------------------------------------- small files
// Haul Helper (SEO pass, 5 Dec 2026): the main site's own rules (robots.txt), so crawlers leave the APIs, the counted
// agent and creator links and the unsubscribe page alone here too. The other sites keep theirs as they are.
const HH_ROBOTS = "Allow: /api/img\nDisallow: /api/\nDisallow: /r/\nDisallow: /go/\nDisallow: /unsubscribe\nDisallow: /admin\nDisallow: /lab/\n";
export const nicheRobots = site => `User-agent: *\nAllow: /\n${site.key === "repsheet" ? HH_ROBOTS : ""}\nSitemap: ${site.origin}/sitemap.xml\n`;
export const nicheSitemap = site => new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n<url><loc>${site.origin}/</loc></url>\n${site.ext ? `<url><loc>${site.origin}/extension</loc></url>\n` : ""}</urlset>\n`,
  { headers: { "content-type": "application/xml; charset=utf-8", "cache-control": "public, max-age=3600" } });
export const nicheManifest = site => JSON.stringify({ name: site.name, short_name: site.name, start_url: "/", display: "standalone", background_color: site.theme.light, theme_color: site.theme.light,
  icons: [{ src: site.icons.i192, sizes: "192x192", type: "image/png" }, { src: site.icons.i512, sizes: "512x512", type: "image/png" }] });
