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
import { P, shown, esc, FINDS_PLUS, QC_PLUS, setHidden, hiddenVer, idx, BRAND_ALIAS } from "./site.js";
import { reportedIds } from "./reported.js";
import { PRODUCT_TPL } from "./pages.js";   // in the key of the kept pages: a new page template starts fresh
import { NICHE_HOSTS } from "./niche_hosts.js";   // each site's hosts and address

export const NICHE_VER = "n1";
export const MAIN = "https://www.puroclassico.com";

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
const SITES = [{
  key: "oldmoney",
  name: "Old Money Sheet",
  keep: p => styleMatch(p, "old") >= 1,
  brandOk: b => { const s = claims().get(sn(b)); return !!(s && s.has("old")); },   // brands with a page of their own here
  // homepage words (sentence case, calm; the copy rules of CLAUDE.md)
  title: c => `Old Money Spreadsheet: ${c.plus} Quiet Luxury Finds`,
  desc: c => `The old money spreadsheet: ${c.plus} finds from Ralph Lauren, Loro Piana, Moncler, Burberry and more, with real buyer QC photos and one-tap buy links for your agent.`,
  h1: "The old money spreadsheet",
  sub: c => `${c.plus} quiet luxury finds from Weidian, Taobao and 1688: knits, polos, loafers and jackets, with real buyer QC photos and one-tap buy links for your agent.`,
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
  words: { v9_row_tops: "Knits & tops", v9_row_jackets: "Jackets & coats", v9_row_shoes: "Loafers & sneakers", v9_all_p: "Every old money find, filtered your way." },
  trend: [["Ralph Lauren", "Ralph Lauren"], ["Cable knit", "cable knit"], ["Quarter zip", "quarter zip"], ["Loafers", "loafer"], ["Loro Piana", "Loro Piana"], ["Polo", "polo"], ["Moncler", "Moncler"], ["Cashmere", "cashmere"]],
  theme: { light: "#FAF7F0", dark: "#0F1726" },
  icons: { fav: "/img/niche/oldmoney-favicon.png", apple: "/img/niche/oldmoney-180.png", i192: "/img/niche/oldmoney-192.png", i512: "/img/niche/oldmoney-512.png", og: "/img/niche/oldmoney-og.png" },
  light: `--ground:#FAF7F0;--surface:#FFFDF8;--surface-2:#F1ECE0;--muted-bg:#F1ECE0;--ink:#14213D;--ink-2:#33405B;--muted:#6A6558;--faint:#6A6558;
--line:#E4DCCB;--line-2:#D9D0BC;--input:#D9D0BC;--ring:#8A7A5A;--input-line:#A39779;
--fill:#14213D;--fill-ink:#FAF7F0;--fill-hover:#1E2F54;--accent:#14213D;--brand-red:#14213D;--brand-red-hover:#1E2F54;
--well:#F3EEE3;--tile-bg:#F3EEE3;--studio-a:#F3EEE3;--studio-b:#F3EEE3;
--hdr:rgba(250,247,240,.72);--hdr-solid:#FAF7F0;--glass:rgba(250,247,240,.72);--glass-fill:rgba(255,253,248,.9);--glass-solid:#FFFDF8;--pill-line:rgba(20,33,61,.12);--pill-bg:rgba(255,253,248,.75);
--v8-chip:#FFFDF8;--v8-ring-well:#14213D;--v8-ring-gap:#FAF7F0;--photo-edge:rgba(20,33,61,.07);
--bg:#FAF7F0;--hover:#F1ECE0;--header:rgba(250,247,240,.72);--header-solid:#FAF7F0;--pill-out:rgba(20,33,61,.12);--pill-out-fill:rgba(255,253,248,.75);--card:#FFFDF8;--text:#14213D;--bg2:#FFFDF8;
--om-gold:#9A7B3F;color-scheme:light`,
  dark: `--ground:#0F1726;--surface:#172236;--surface-2:#1F2C45;--muted-bg:#1F2C45;--ink:#F3EBDB;--ink-2:#DCD3C0;--muted:#A9AFBD;--faint:#A9AFBD;
--line:rgba(243,235,219,.11);--line-2:rgba(243,235,219,.17);--input:rgba(243,235,219,.17);--ring:#B9A57C;--input-line:rgba(243,235,219,.42);
--fill:#F3EBDB;--fill-ink:#0F1726;--fill-hover:#E6DCC6;--accent:#F3EBDB;--brand-red:#F3EBDB;--brand-red-hover:#E6DCC6;
--well:#EFE9DC;--tile-bg:#EFE9DC;--studio-a:#EFE9DC;--studio-b:#EFE9DC;
--hdr:rgba(15,23,38,.72);--hdr-solid:#0F1726;--glass:rgba(15,23,38,.72);--glass-fill:rgba(23,34,54,.9);--glass-solid:#172236;--pill-line:rgba(243,235,219,.16);--pill-bg:rgba(23,34,54,.72);
--v8-chip:#172236;--v8-ring-well:#0F1726;--v8-ring-gap:#F3EBDB;--photo-edge:rgba(243,235,219,.1);
--bg:#0F1726;--hover:#1F2C45;--header:rgba(15,23,38,.72);--header-solid:#0F1726;--pill-out:rgba(243,235,219,.16);--pill-out-fill:rgba(23,34,54,.72);--card:#172236;--text:#F3EBDB;--bg2:#172236;
--om-gold:#C9B07A;color-scheme:dark`,
  cut: "#1F2C45",   // the dark tile under a cut-out photo in dark mode (Puro Classico's is #262626)
}].map(s => ({ ...NICHE_HOSTS.find(h => h.key === s.key), ...s }));
export const nicheOf = url => SITES.find(s => s.host.test(url.hostname)) || null;
export const nicheBare = url => SITES.find(s => s.bare === url.hostname) || null;   // example.com -> www.example.com
// The catalogue's own rows (index.html) carry brand spellings the server merges (BRAND_ALIAS): tested under the merged name.
export const nicheRows = (site, rows) => rows.filter(p => { const nb = p && BRAND_ALIAS[p.brand]; return site.keep(nb ? { ...p, brand: nb } : p); });
export const nicheList = (site, list) => list.filter(site.keep);

// A hub's words on a niche host: its count of finds is the site's own ("880 finds", not Puro Classico's "4,323").
export function nicheSpec(site, spec, list) {
  const a = list.length, b = nicheList(site, list).length;
  if (a === b) return spec;
  const nf = n => n.toLocaleString("en-US"), re = new RegExp(`(?<![\\d,.])${nf(a)}(?![\\d,])`, "g"), out = { ...spec };
  for (const k of ["title", "desc", "sub", "h"]) if (typeof out[k] === "string") out[k] = out[k].replace(re, nf(b));
  return out;
}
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

// ---------------------------------------------------------------- pages this site does not have
// A path's new address on a niche host, or null to serve it. Lists of every find (pages 2 and up of a hub, /new, /best)
// are Puro Classico's: here the first page is the app, which holds only the site's finds.
export function nicheRedirect(site, path) {
  let m;
  if (/^\/(partner|admin|stats|reddit|links|extension|archive-stats|lab|feed)(\/|\.html|$)/.test(path)) return "/";
  if (/^\/about\/?$/.test(path)) return MAIN + "/about";   // who runs the sites: one page, on the main site
  if (/^\/(old-money|grisch-spreadsheet|stockholm-spreadsheet)(\/\d+)?\/?$/.test(path)) return "/";   // the whole site is that list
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
  return null;
}

// ---------------------------------------------------------------- the look
const nicheCss = site => `<style id="niche-css">
:root,:root[data-theme="light"]{${site.light}}
:root[data-theme="dark"]{${site.dark}}
@media (prefers-color-scheme:dark){:root:not([data-theme="light"]){${site.dark}}}
html,body{background:var(--ground)}
html[data-niche] body :is(h1,h2,.v9-hero-h,.v9-head h2,.hx-top h1,.hx-title,.hx-h2,.sp-h,.pp-title,.pt h1,.gh1,.seo-in h2){font-family:${SERIF}!important;font-weight:400!important;letter-spacing:-.005em!important}
html[data-niche] body .hero h1.hero-h.v9-hero-h{font-family:${SERIF}!important;font-weight:400!important;letter-spacing:-.012em!important;font-size:clamp(38px,4.2vw + 14px,72px)!important;line-height:1.02!important;max-width:18ch!important}
html.hub[data-niche] body .hero h1.hero-h.v9-hero-h{font-size:clamp(32px,2vw + 20px,48px)!important;max-width:none!important}
html[data-niche][data-sp] body .hero h1.spx-h1{font-family:${SERIF}!important;font-weight:400!important;letter-spacing:-.012em!important;font-size:clamp(40px,3vw + 26px,72px)!important}
html[data-niche] :is(.v9-cats,.pcs-cph){--_catbg:var(--surface-2)}
html:root[data-theme="dark"][data-niche] :is(.v9-cats,.pcs-cph){--_catbg:${site.cut}}
@media (prefers-color-scheme:dark){html:root:not([data-theme="light"])[data-niche] :is(.v9-cats,.pcs-cph){--_catbg:${site.cut}}}
html[data-niche] :is(.v9-head h2,.hx-h2){font-size:clamp(28px,1.6vw + 18px,38px)!important;line-height:1.1!important}
html[data-niche] .seo-in h2{font-size:clamp(28px,1.6vw + 18px,36px)!important}
html[data-niche] body :is(h2.sec-label,summary h2,summary h3){font-family:Inter,system-ui,sans-serif!important;font-weight:600!important;letter-spacing:0!important}
html[data-niche] .hero{background:none!important}
.brand-img,header.h .logo,footer.f .logo{display:none!important}
a.brand,header.h .w>a:first-child,footer.f a.logo{text-decoration:none!important}
a.brand::after,header.h .w>a:first-child::after{content:"${site.name}";font:400 25px/1 ${SERIF};color:var(--ink);white-space:nowrap;letter-spacing:-.005em}
@media (max-width:560px){a.brand::after,header.h .w>a:first-child::after{font-size:21px}}
html[data-niche] .niche-eye{display:flex;align-items:center;justify-content:center;gap:12px;margin:0 0 14px;font:600 11.5px/1 Inter,system-ui,sans-serif;letter-spacing:.2em;text-transform:uppercase;color:var(--om-gold)}
html[data-niche] .niche-eye::before,html[data-niche] .niche-eye::after{content:"";width:28px;height:1px;background:currentColor;opacity:.6}
html[data-niche] :is(.sty-chip,#sty-chip,.sty-row){display:none!important}
html[data-niche] :is(#pc-ask,.pc-askrow,#pd-ask,.pd-ask){display:none!important}
html:root[data-theme="dark"][data-niche] :is(.card .thumb,.gmain,.sim-thumb,.ftile,.pcs-well,.ci,.pimg).pc-cut{--well:${site.cut};background:${site.cut}!important}
@media (prefers-color-scheme:dark){html:root:not([data-theme="light"])[data-niche] :is(.card .thumb,.gmain,.sim-thumb,.ftile,.pcs-well,.ci,.pimg).pc-cut{--well:${site.cut};background:${site.cut}!important}}
::selection{background:color-mix(in srgb,var(--om-gold) 30%,transparent)}
.niche-foot{margin:18px 0 0;font:400 13.5px/1.6 Inter,system-ui,sans-serif;color:var(--muted)}
.niche-foot a{color:inherit;text-decoration:underline;text-underline-offset:3px}
</style>`;
// In the head before the first paint: the serif, the site mark on <html> (the styles above hang on it) and the theme colour.
const nicheHead = site => `<link rel="preload" href="/fonts/instrument-serif-latin.woff2" as="font" type="font/woff2" crossorigin>` +
  `<style>@font-face{font-family:"Instrument Serif";font-style:normal;font-weight:400;font-display:swap;src:url(/fonts/instrument-serif-latin.woff2) format("woff2")}` +
  `@font-face{font-family:"Instrument Serif";font-style:italic;font-weight:400;font-display:swap;src:url(/fonts/instrument-serif-italic-latin.woff2) format("woff2")}</style>` +
  `<script>document.documentElement.setAttribute("data-niche","${site.key}")</script>`;

// ---------------------------------------------------------------- the rewrite
const BRAND_RE = /https?:\/\/(?:www\.)?puroclassico\.com|(?<![@.\w-])puroclassico\.com|Puro Classico|Puro classico|puro classico|PURO CLASSICO|PuroClassico/g;
function swap(s, origin, host, site, c) {
  s = s.replace(BRAND_RE, m => m.startsWith("http") ? origin : m.endsWith(".com") ? host : m === "PURO CLASSICO" ? site.name.toUpperCase() : m === "puro classico" ? site.name.toLowerCase() : site.name);
  if (FINDS_PLUS) s = s.split(FINDS_PLUS).join(c.plus);
  if (QC_PLUS && QC_PLUS !== c.qc) s = s.split(QC_PLUS).join(c.qc);
  return s;
}
const ld = o => '<script type="application/ld+json">' + JSON.stringify(o).replace(/</g, "\\u003c") + "</script>";
function homeLd(site, c) {
  const o = site.origin;
  return ld({ "@context": "https://schema.org", "@graph": [
    { "@type": "WebSite", "@id": o + "/#website", name: site.name, url: o + "/", description: site.desc(c), inLanguage: "en",
      publisher: { "@type": "Organization", "@id": MAIN + "/#org", name: "Puro Classico", url: MAIN + "/" },
      potentialAction: { "@type": "SearchAction", target: { "@type": "EntryPoint", urlTemplate: o + "/spreadsheet?q={search_term_string}" }, "query-input": "required name=search_term_string" } },
    { "@type": "CollectionPage", "@id": o + "/#page", name: site.title(c), url: o + "/", description: site.desc(c), isPartOf: { "@id": o + "/#website" } },
    { "@type": "FAQPage", "@id": o + "/#faq", mainEntity: site.faq.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) }] });
}
function aboutHtml(site, c) {
  const brands = nicheBrands(site).slice(0, 18), cats = [["Tops", "/category/tops"], ["Jackets", "/category/jackets"], ["Shoes", "/category/sneakers"], ["Pants", "/category/pants"], ["Shorts", "/category/shorts"], ["Bags", "/category/bags"], ["Accessories", "/category/accessories"], ["Hats", "/category/hats"]];
  return `<section id="seo" aria-label="About ${esc(site.name)}"><div class="wrap seo-in">${site.about(c)}` +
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
    col("Spreadsheets", [["Old money spreadsheet", "/"], ["Oopbuy spreadsheet", "/oopbuy-spreadsheet"], ["KakoBuy spreadsheet", "/kakobuy-spreadsheet"], ["MyCNBox spreadsheet", "/mycnbox-spreadsheet"], ["Litbuy spreadsheet", "/litbuy-spreadsheet"], ["Weidian spreadsheet", "/weidian-spreadsheet"], ["Taobao spreadsheet", "/taobao-spreadsheet"], ["1688 spreadsheet", "/1688-spreadsheet"]]),
    col("Guides", [["How to order (video)", "/how-to-order"], ["How to read QC photos", "/guides/how-to-qc"], ["Sizing guide", "/guides/sizing"], ["Best shopping agent", "/guides/best-shopping-agent"], ["Oopbuy coupon code", "/guides/oopbuy-coupon-code"], ["All guides", "/guides"]]),
    col("Tools", [["Link Converter", "/tools/link-converter"], ["QC Finder", "/tools/qc-checker"], ["Shipping Calculator", "/tools/shipping-calculator"], ["Size Estimator", "/tools/size-estimator"], ["Parcel Tracker", "/tools/parcel-tracker"]]),
  ];
}
const PART_OF = site => `${esc(site.name)} is part of <a href="${MAIN}/">Puro Classico</a>, an independent directory of third-party listings. We don't sell products and aren't affiliated with any brand named on this site. Agent links are affiliate links: we may earn a commission if you order, at no extra cost to you.`;

function page(s, url, site, c) {
  const origin = url.origin, home = url.pathname === "/" || url.pathname === "/index.html";
  s = s.replace(/<meta charset="utf-8">/i, m => m + nicheHead(site));
  const css = nicheCss(site);
  s = /<\/head>/i.test(s) ? s.replace(/<\/head>/i, css + "</head>") : s.replace(/<div class="masthead"/, css + '<div class="masthead"');   // index.html has no </head>
  // no assistant here: it answers from every find of Puro Classico
  s = s.replace(/<script src="\/chat\.js[^"]*"[^>]*><\/script>/g, "").replace(/<script id="pc-chat-boot">[\s\S]*?<\/script>/g, "");
  // the site's own scripts under their own addresses: Cloudflare keeps /app.js and the static scripts by address
  s = s.replace(/(\b(?:src|href)="\/(?:app|pcs|track)\.js\?v=[^"&]+)"/g, `$1&nv=${site.key}-${NICHE_VER}"`);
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
      .replace(/(<meta (?:property|name)="(?:og:image:alt|twitter:image:alt)" content=")[^"]*"/gi, `$1${esc(site.name)}: ${esc(site.h1.toLowerCase())}"`)
      .replace(/(<meta property="og:url" content=")[^"]*"/i, `$1${site.origin}/"`)
      .replace(/(<link rel="canonical" href=")[^"]*"/i, `$1${site.origin}/"`);
    s = s.replace(/(<h1 class="hero-h v9-hero-h"[^>]*>)[\s\S]*?<\/h1>\s*<p class="hero-sub v9-hero-sub"[^>]*>[\s\S]*?<\/p>/,
      (m, h) => `<p class="niche-eye">Quiet luxury, for less</p>${h.replace(/ data-i18n="[^"]*"/, "")}${esc(site.h1)}</h1><p class="hero-sub v9-hero-sub">${esc(site.sub(c))}</p>`);
    s = s.replace(/<section id="seo" aria-label="[^"]*">[\s\S]*?<\/section>/, () => aboutHtml(site, c));
    s = s.replace(/<script type="application\/ld\+json">\s*\{"@context":"https:\/\/schema\.org","@graph":[\s\S]*?<\/script>/, () => homeLd(site, c));
  } else {
    // every other page belongs to www.puroclassico.com in Google's eyes (the same finds and copy)
    s = s.replace(/(<link rel="canonical" href=")([^"]*)"/i, (m, a, href) => { try { const u = new URL(href, origin); return `${a}${MAIN}${u.pathname}${u.search}"`; } catch (e) { return m; } });
  }
  // the app's footer: the bar's line, the "All pages" lists and the small print
  const cols = footLinks(site);
  s = s.replace(/(<span data-i18n="footer_line">)[^<]*(<\/span>)/, `$1${esc(site.line)}$2`)
    .replace(/<nav class="seo-links" aria-label="Explore">[\s\S]*?<\/nav>/, () => `<nav class="seo-links" aria-label="Explore">${cols.map(([h, l]) => `<div><b>${esc(h)}</b>${l.map(([t, u]) => `<a href="${u}">${esc(t)}</a>`).join("")}</div>`).join("")}</nav>`)
    .replace(/(<p class="wrap seo-disc">)[\s\S]*?(<\/p>)/, (m, a, z) => a + PART_OF(site) + z);
  // the server pages' footer (site.js): the same lists
  s = s.replace(/(<details class="fall"><summary>[\s\S]*?<\/summary><div class="cols">)[\s\S]*?(<\/div>\s*<\/details>)/, (m, a, z) => a + cols.map(([h, l]) => `<div><h4>${esc(h)}</h4>${l.map(([t, u]) => `<a href="${u}">${esc(t)}</a>`).join("")}</div>`).join("") + z);
  // /brands: only the brands of this site
  if (url.pathname === "/brands") s = brandsPage(s, site);
  s = s.split('placeholder="Try Moncler or Jordan 4"').join(`placeholder="${esc(site.hint)}"`);
  // the /spreadsheet hero's trending searches: this site's, not Puro Classico's
  s = s.replace(/(<div class="spx-trend"[^>]*>[\s\S]*?<span class="spx-tl">[\s\S]*?<\/span>)[\s\S]*?(<\/div>)/, (m, head, end) => head +
    site.trend.map(([label, q]) => `<a class="spx-chip" href="/spreadsheet?q=${encodeURIComponent(q)}" data-q="${esc(q)}">${esc(label)}</a>`).join("") + end);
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
];
// The app's own words on this site (the T table in index.html, every language): put in right before a known line of the app.
export const T_ANCHOR = "/* 12 Nov 2026: the Recommended pill on partner-swapped finds */";
const tPatch = site => `;(function(){try{var o=${JSON.stringify({ ...site.words, footer_line: site.line })};for(var l in T)Object.assign(T[l],o)}catch(e){}})();\n`;
export async function nicheRewrite(ctx, res, url, site) {
  if (res.headers.get("x-niche-done")) { const r = new Response(res.body, res); r.headers.delete("x-niche-done"); return r; }   // kept, already rewritten
  const type = res.headers.get("content-type") || "";
  if (!(res.status === 200 || (res.status >= 400 && /html/i.test(type))) || !/html|javascript|json/i.test(type)) return res;
  if (/^\/(api|e|go|r|c)\//.test(url.pathname) || url.pathname === "/catalog.js") return res;   // the APIs and tracked links pass as they are; the catalogue is filtered where it is made
  const html = /html/i.test(type), js = /javascript/i.test(type);
  if (!html && !js && !/^\/(search-index\.json|data\/dashboard\.json)$/.test(url.pathname)) return res;
  if (js && !/^\/(app|pcs|track|size|also|buy1|feedback)\.js$/.test(url.pathname)) return res;
  const cacheable = !html && url.searchParams.has("v");
  const short = !cacheable && (res.status === 200 || (res.status === 404 && html)) && ctx.request.method === "GET" && !res.headers.has("set-cookie") && shortOk(url);
  const key = cacheable ? new Request(`https://ssr-cache.internal/niche/${site.key}/${NICHE_VER}/${url.host}${url.pathname}${url.search}`) : short ? shortKey(site, url) : null;
  if (key && !short) { const hit = await caches.default.match(key).catch(() => null); if (hit) return hit; }
  const [rep, raw] = await Promise.all([reportedIds(ctx.env, url.origin), res.text()]);
  setHidden(rep);   // so the counts leave out the hidden finds
  const c = nicheCounts(site);
  let body;
  if (url.pathname === "/search-index.json") body = searchIndex(raw, site);
  else if (url.pathname === "/data/dashboard.json") body = dashboard(raw, site);
  else {
    body = swap(raw, url.origin, url.host, site, c);
    if (html) body = page(body, url, site, c);
    else if (url.pathname === "/app.js" || url.pathname === "/pcs.js") {
      for (const [from, to] of APP_PATCHES) body = body.split(from).join(to);
      if (url.pathname === "/app.js") body = body.replace(T_ANCHOR, m => tPatch(site) + m);
    }
  }
  const out = new Response(body, res);
  for (const h of ["content-length", "content-encoding", "etag"]) out.headers.delete(h);
  if (key && !short) ctx.waitUntil(caches.default.put(key, out.clone()).catch(() => {}));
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
  try { const j = JSON.parse(raw); if (j && j.search) j.search.top = site.trend.map(([, q]) => [q, 9, 9, 9]); return JSON.stringify(j); } catch (e) { return raw; }
}

// ---------------------------------------------------------------- small files
export const nicheRobots = site => `User-agent: *\nAllow: /\n\nSitemap: ${site.origin}/sitemap.xml\n`;
export const nicheSitemap = site => new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n<url><loc>${site.origin}/</loc></url>\n</urlset>\n`,
  { headers: { "content-type": "application/xml; charset=utf-8", "cache-control": "public, max-age=3600" } });
export const nicheManifest = site => JSON.stringify({ name: site.name, short_name: site.name, start_url: "/", display: "standalone", background_color: site.theme.light, theme_color: site.theme.light,
  icons: [{ src: site.icons.i192, sizes: "192x192", type: "image/png" }, { src: site.icons.i512, sizes: "512x512", type: "image/png" }] });
