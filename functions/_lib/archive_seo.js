// Archive Finds SEO pages (owner, 29 Nov 2026: "set up all of the SEO work for archive-finds.com ... max it", choice "His
// own pages"): pages that only www.archive-finds.com has, each with its own canonical (unlike every other page of his
// site, which points Google at www.puroclassico.com, functions/_lib/archive.js). They target searches Puro Classico's pages
// do not (old money outfits and pieces, 2000s and archive fashion, his video series, brand edits in his style), so the
// two sites never compete for the same query.
//
// Each page: a list of finds (a filter over the catalogue, most viewed first, partner finds first as everywhere), its
// words (archive_seo_copy.js: title, description, h1, lead, intro, tips, FAQ), breadcrumbs, related edits, and the
// structured data the server hubs already carry (BreadcrumbList, ItemList, FAQPage), rendered by pages.js hub() so it
// looks and pages like the rest of the site. They are served on his host only (functions/_middleware.js), listed in his
// own sitemap (/sitemap.xml on his host) and linked from his homepage ("The edits") and from /edits.
//
// To add a page: an entry in PAGES (slug, group, name, test) and its words in archive_seo_copy.js. A page needs at least
// MIN_FINDS finds to be served and listed.
import { idx } from "./site.js";
import { OLD_MONEY } from "./content.js";
import { ARCH_COPY } from "./archive_seo_copy.js";
// His name, handle and icons (archive.js imports this file too: read them only inside functions, never while loading)
import { CREATOR, SITE_NAME, ICONS, ARCH_AGENT } from "./archive.js";

export const MIN_FINDS = 12;
const norm = s => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "");
const B = (...names) => { const s = new Set(names.map(norm)); return p => s.has(norm(p.brand)); };
const T = rx => p => rx.test(p.title || "");
const C = (...cats) => { const s = new Set(cats); return p => s.has(p.cat); };
const and = (...f) => p => f.every(g => g(p));
const or = (...f) => p => f.some(g => g(p));
const not = f => p => !f(p);
const under = usd => p => (p.usd || 0) > 0.7 && p.usd <= usd;

// The styles, as brand lists and words (the same families as his homepage's archiveKeep, archive.js)
const OLD = B(...OLD_MONEY.brands, "Tommy Hilfiger", "Gant", "Nautica", "Fred Perry", "Hugo Boss", "Barbour", "Canada Goose", "Stone Island", "Jacob Cohen");
const OLD_WORDS = T(/\b(cable.?knit|cashmere|merino|quarter.?zip|half.?zip|oxford|loafers?|penny|boat shoes?|knit polo|polo shirt|cardigan|chinos?|quilted|harrington|tweed|linen|gilet|varsity|rugby|pleated|trench|blazer)\b/i);
const OLD_ALL = or(OLD, OLD_WORDS);
const Y2K_B = B("Bape", "Evisu", "Diesel", "Dsquared2", "Von Dutch", "Ed Hardy", "True Religion", "Juicy Couture", "Christian Audigier", "Abercrombie & Fitch",
  "Hollister", "Chrome Hearts", "Supreme", "Stussy", "Rick Owens", "Balenciaga", "Maison Margiela", "Dolce & Gabbana", "Vivienne Westwood");
const Y2K_W = T(/\b(zip.?up hoodie|zip hoodie|full.?zip|baggy|bootcut|flare[ds]?|rhinestones?|trucker|graphic|distressed|washed|vintage|y2k|2000s|camo|camouflage|shox|track ?(jacket|pants|suit))\b/i);
const Y2K_ALL = or(Y2K_B, and(Y2K_W, C("Tops", "Pants", "Outerwear", "Headwear", "Shoes")));
const ARCHIVE_B = B("Maison Margiela", "Rick Owens", "Chrome Hearts", "Prada", "Miu Miu", "Helmut Lang", "Raf Simons", "Undercover", "Number (N)ine", "Yohji Yamamoto",
  "Comme des Garcons", "Issey Miyake", "Vivienne Westwood", "Jean Paul Gaultier", "Dior", "Saint Laurent", "Acne Studios", "Kapital", "Enfants Riches Deprimes",
  "Balenciaga", "Bottega Veneta", "Celine", "Loewe", "Our Legacy", "Visvim", "Hysteric Glamour");
const QUIET_B = B("Loro Piana", "Brunello Cucinelli", "Zegna", "Hermes", "Tom Ford", "The Row", "Bottega Veneta", "Celine", "Loewe", "Kiton", "Max Mara", "Jacob Cohen", "Moncler");
const PREP_B = B("Ralph Lauren", "Polo Ralph Lauren", "Lacoste", "Tommy Hilfiger", "Gant", "Nautica", "Fred Perry", "Abercrombie & Fitch", "Hollister", "Burberry");
const PREP_W = T(/\b(rugby|polo|oxford|cable.?knit|varsity|cricket|chinos?|boat shoes?|button.?down|crest)\b/i);

// Item words
const KNIT = T(/\b(knit|knitted|sweater|jumper|cable|cardigan|cashmere|merino|crewneck sweater)\b/i);
const QZIP = T(/\b(quarter.?zip|half.?zip|1\/4 zip)\b/i);
const POLO = and(T(/\bpolo\b/i), not(T(/\bpolo (ralph|by)\b/i)), C("Tops"));
const CARDI = T(/\bcardigan\b/i);
const LOAFER = T(/\b(loafers?|penny|moccasins?|driving shoes?|horsebit|boat shoes?)\b/i);
const SHIRT = and(T(/\b(shirt|oxford|button.?down|overshirt)\b/i), not(T(/\b(t-?shirt|tee|sweatshirt|polo shirt)\b/i)));
const JACKET = and(C("Outerwear"), T(/\b(quilted|harrington|blazer|trench|overshirt|wax|field|bomber|suede|leather|coat|gilet|vest|jacket)\b/i), not(T(/\b(puffer|down)\b/i)));
const WATCH = and(T(/\bwatch(es)?\b/i), C("Accessories"));
const BELT = T(/\bbelts?\b/i);
const SNEAKER = and(C("Shoes"), not(LOAFER), not(T(/\b(slides?|slippers?|sandals?|boots?|heels?)\b/i)));
const CAP = and(C("Headwear"), T(/\b(cap|hat|beanie|bucket)\b/i));
const TROUSERS = and(C("Pants"), T(/\b(chinos?|trousers?|pleated|tailored|slacks|linen|suit pants|dress pants|straight)\b/i));
const SCARF = T(/\b(scarf|scarves|shawl)\b/i);
const BAG = C("Bags");
const HOODIE = T(/\bhood(ie|ed)?s?\b/i);
const ZIPHOOD = T(/\b(zip.?up hood|zip hood|full.?zip hood|hooded zip|zip-up)\b/i);
const JEANS = and(C("Pants"), T(/\b(jeans?|denim)\b/i));
const TEE = and(C("Tops"), T(/\b(t-?shirts?|tees?)\b/i));
const TRUCKER = and(C("Headwear"), T(/\b(trucker|cap|hat)\b/i));
const Y2K_JACKET = and(C("Outerwear"), T(/\b(leather|varsity|track|bomber|denim|racing|moto)\b/i));
const PUFFER = T(/\b(puffer|down jacket|down coat|parka)\b/i);
const COLD = or(PUFFER, KNIT, SCARF, T(/\b(beanie|coat|fleece|gloves?|boots?)\b/i));
const AUTUMN = and(or(KNIT, CARDI, JACKET, SCARF, T(/\b(boots?|beanie|corduroy|suede|flannel|overshirt)\b/i)),
  T(/\b(brown|olive|beige|camel|cream|tan|khaki|burgundy|navy|green|grey|gray|chocolate|charcoal|ecru)\b/i));
const NAVY = T(/\bnavy\b/i);
const SUMMER = or(C("Shorts"), POLO, T(/\b(linen|loafers?|sunglasses|swim|short.?sleeve|boat shoes?|resort)\b/i));

// group: style (the big hubs), old (old money pieces), y2k (2000s pieces), brand, series (his video series), price
export const PAGES = [
  { slug: "old-money-outfits", group: "style", name: "Old money outfits", test: OLD_ALL },
  { slug: "quiet-luxury", group: "style", name: "Quiet luxury", test: QUIET_B },
  { slug: "preppy-style", group: "style", name: "Preppy style", test: or(PREP_B, and(PREP_W, C("Tops", "Pants", "Outerwear", "Shoes"))) },
  { slug: "2000s-fashion", group: "style", name: "2000s fashion", test: Y2K_ALL },
  { slug: "y2k-outfits", group: "style", name: "Y2K outfits", test: and(or(Y2K_B, Y2K_W), C("Tops", "Pants", "Outerwear", "Headwear", "Accessories", "Shorts")) },
  { slug: "archive-fashion", group: "style", name: "Archive fashion", test: ARCHIVE_B },

  { slug: "old-money-sweaters", group: "old", name: "Old money sweaters", test: and(OLD_ALL, KNIT, not(CARDI)) },
  { slug: "old-money-quarter-zips", group: "old", name: "Quarter zips", test: QZIP },
  { slug: "old-money-polo-shirts", group: "old", name: "Polo shirts", test: and(POLO, or(OLD_ALL, PREP_B)) },
  { slug: "old-money-cardigans", group: "old", name: "Cardigans", test: CARDI },
  { slug: "old-money-loafers", group: "old", name: "Loafers", test: LOAFER },
  { slug: "old-money-shirts", group: "old", name: "Shirts", test: and(SHIRT, or(OLD_ALL, PREP_B)) },
  { slug: "old-money-jackets", group: "old", name: "Jackets", test: and(JACKET, or(OLD_ALL, PREP_B, QUIET_B)) },
  { slug: "old-money-watches", group: "old", name: "Watches", test: and(WATCH, B("Rolex", "Cartier", "Omega", "Audemars Piguet", "Patek Philippe", "Vacheron Constantin", "Jaeger-LeCoultre", "IWC", "Tudor", "Hermes")) },
  { slug: "old-money-belts", group: "old", name: "Belts", test: and(BELT, or(OLD_ALL, QUIET_B, B("Hermes", "Louis Vuitton", "Gucci", "Ferragamo", "Dior", "Prada"))) },
  { slug: "old-money-sneakers", group: "old", name: "Sneakers", test: and(SNEAKER, or(OLD, QUIET_B, B("Common Projects", "Golden Goose", "Maison Margiela", "Lacoste", "Loro Piana", "Brunello Cucinelli", "Tom Ford", "Saint Laurent", "Valentino", "Philippe Model", "Christian Louboutin"))) },
  { slug: "old-money-caps", group: "old", name: "Caps and hats", test: and(CAP, or(OLD_ALL, PREP_B, QUIET_B)) },
  { slug: "old-money-trousers", group: "old", name: "Trousers", test: and(TROUSERS, or(OLD_ALL, PREP_B, QUIET_B, ARCHIVE_B)) },
  { slug: "old-money-scarves", group: "old", name: "Scarves", test: SCARF },
  { slug: "old-money-bags", group: "old", name: "Bags", test: and(BAG, or(QUIET_B, B("Hermes", "Louis Vuitton", "Celine", "Loewe", "Bottega Veneta", "Prada", "Goyard", "Dior", "Burberry", "Ralph Lauren", "Loro Piana"))) },

  { slug: "2000s-zip-hoodies", group: "y2k", name: "Zip hoodies", test: and(ZIPHOOD, C("Tops", "Outerwear")) },
  { slug: "2000s-jeans", group: "y2k", name: "Jeans", test: and(JEANS, or(Y2K_B, T(/\b(baggy|bootcut|flare[ds]?|wide.?leg|distressed|washed|vintage|loose|straight)\b/i))) },
  { slug: "2000s-graphic-tees", group: "y2k", name: "Graphic tees", test: and(TEE, or(Y2K_B, T(/\b(graphic|print(ed)?|logo|vintage|washed)\b/i))) },
  { slug: "2000s-trucker-hats", group: "y2k", name: "Trucker hats and caps", test: and(TRUCKER, or(Y2K_B, T(/\b(trucker|mesh|vintage|washed)\b/i))) },
  { slug: "2000s-sneakers", group: "y2k", name: "Sneakers", test: and(SNEAKER, or(B("Bape", "Prada", "Balenciaga", "Rick Owens", "Maison Margiela", "Dior", "Christian Louboutin", "Dsquared2", "Evisu", "Diesel"), T(/\b(shox|air max|tn|requin|america'?s cup|sta|dunk|bapesta|tl|track|runner|triple s)\b/i))) },
  { slug: "2000s-jackets", group: "y2k", name: "Jackets", test: Y2K_JACKET },

  { slug: "ralph-lauren-old-money", group: "brand", name: "Ralph Lauren", test: B("Ralph Lauren", "Polo Ralph Lauren") },
  { slug: "lacoste-outfits", group: "brand", name: "Lacoste", test: B("Lacoste") },
  { slug: "burberry-archive", group: "brand", name: "Burberry", test: B("Burberry") },
  { slug: "moncler-winter", group: "brand", name: "Moncler", test: B("Moncler") },
  { slug: "stone-island-archive", group: "brand", name: "Stone Island", test: B("Stone Island") },
  { slug: "loro-piana-quiet-luxury", group: "brand", name: "Loro Piana", test: B("Loro Piana") },
  { slug: "maison-margiela-archive", group: "brand", name: "Maison Margiela", test: B("Maison Margiela") },
  { slug: "chrome-hearts-archive", group: "brand", name: "Chrome Hearts", test: B("Chrome Hearts") },
  { slug: "prada-archive", group: "brand", name: "Prada", test: B("Prada", "Miu Miu") },
  { slug: "rick-owens-archive", group: "brand", name: "Rick Owens", test: B("Rick Owens") },
  { slug: "hermes-old-money", group: "brand", name: "Hermes", test: B("Hermes") },
  { slug: "bape-2000s", group: "brand", name: "Bape", test: B("Bape") },

  { slug: "fashion-wishlist", group: "series", name: "Fashion wishlist", test: or(OLD_ALL, ARCHIVE_B, QUIET_B) },
  { slug: "autumn-wishlist", group: "series", name: "Autumn wishlist", test: AUTUMN },
  { slug: "winter-fits", group: "series", name: "Winter fits", test: and(COLD, or(OLD_ALL, QUIET_B, ARCHIVE_B, Y2K_B)) },
  { slug: "fall-jackets", group: "series", name: "Fall jackets", test: and(C("Outerwear"), not(PUFFER)) },
  { slug: "clean-navy-outfits", group: "series", name: "Clean navy outfits", test: and(NAVY, not(C("Toys"))) },
  { slug: "winter-hoodies", group: "series", name: "Winter hoodies", test: and(HOODIE, C("Tops", "Outerwear"), or(T(/\b(heavy|heavyweight|fleece|thick|zip|washed|vintage)\b/i), Y2K_B, ARCHIVE_B, OLD)) },
  { slug: "old-money-summer", group: "series", name: "Old money summer", test: and(SUMMER, or(OLD_ALL, PREP_B, QUIET_B)) },

  { slug: "old-money-under-30", group: "price", name: "Old money under $30", test: and(OLD_ALL, under(30)) },
  { slug: "2000s-fashion-under-30", group: "price", name: "2000s under $30", test: and(Y2K_ALL, under(30)) },
  { slug: "archive-fashion-under-50", group: "price", name: "Archive under $50", test: and(ARCHIVE_B, under(50)) },
];
export const GROUPS = [["style", "The styles"], ["old", "Old money pieces"], ["y2k", "2000s pieces"], ["brand", "Brand edits"], ["series", "Seasonal edits"], ["price", "On a budget"]];
const BY_SLUG = new Map(PAGES.map(p => [p.slug, p]));

// The finds of a page, most viewed first (idx().all is sorted by score(), which puts partner finds first)
let _lists = null, _listsAt = null;
export function archPageList(slug) {
  const all = idx().all;
  if (_listsAt !== all) { _lists = new Map(); _listsAt = all; }
  if (!_lists.has(slug)) { const pg = BY_SLUG.get(slug); _lists.set(slug, pg ? all.filter(p => p.img && pg.test(p)) : []); }
  return _lists.get(slug);
}
// The pages that are served: in PAGES, with words, and with enough finds
export function archPages() {
  return PAGES.filter(p => ARCH_COPY[p.slug] && archPageList(p.slug).length >= MIN_FINDS);
}
export function archPage(slug) {
  const p = BY_SLUG.get(slug);
  return p && ARCH_COPY[slug] && archPageList(slug).length >= MIN_FINDS ? p : null;
}
// A path of his SEO pages: /<slug>, /<slug>/<page number>, or /edits
export function archSeoPath(path) {
  const m = path.match(/^\/([a-z0-9-]+)(?:\/(\d+))?$/);
  if (!m) return null;
  if (m[1] === "edits") return null;   // the /edits page is gone (owner, 29 Nov 2026): archiveRedirect sends it home
  return BY_SLUG.has(m[1]) ? { slug: m[1], nStr: m[2] } : null;
}

// ------------------------------------------------------------------ rendering (the hub template of pages.js)
import { hub } from "./pages.js";
import { esc, BUILT } from "./site.js";

const ORIGIN = "https://www.archive-finds.com";
const suffix = () => " | " + SITE_NAME;
const GROUP_NAME = Object.fromEntries(GROUPS);
const plusN = n => n >= 100 ? (Math.floor(n / 10) * 10).toLocaleString("en-US") + "+" : String(n);
function medUsd(list) {
  const a = list.map(p => p.usd).filter(x => x > 0.7).sort((x, y) => x - y);
  return a.length ? "$" + Math.round(a[Math.floor(a.length / 2)]) : "";
}
const fill = (s, list) => String(s || "").replace(/\{n\}/g, plusN(list.length)).replace(/\{med\}/g, medUsd(list))
  .replace(/\{a\} \{agent\}/g, ARCH_AGENT.a + " {agent}").replace(/\{agent\}/g, ARCH_AGENT.name).replace(/\{offer\}/g, ARCH_AGENT.offer);   // the site's agent, "a" or "an" before it, and its offer (archive_seo_copy.js)
const fullTitle = t => (t + suffix()).length <= 60 ? t + suffix() : t;
const linksOf = (group, except) => archPages().filter(p => p.group === group && p.slug !== except).map(p => [p.name, "/" + p.slug]);

// One of his pages, page n (pages 2+ list the next 60 finds, with their own title and description, as the other hubs)
export function renderArchPage(slug, n) {
  const pg = archPage(slug); if (!pg) return null;
  const c = ARCH_COPY[slug], list = archPageList(slug), f = s => fill(s, list);
  const tips = (c.tips || []).length ? `<h3>How to wear it</h3><ul class="afx-tips">${c.tips.map(t => `<li>${esc(f(t))}</li>`).join("")}</ul>` : "";
  const same = linksOf(pg.group, slug);
  const groups = [[`More ${GROUP_NAME[pg.group].toLowerCase()}`, same]].concat(GROUPS.filter(([g]) => g !== pg.group).map(([g, name]) => [name, linksOf(g, slug).slice(0, 8)]));
  return hub({
    path: "/" + slug, n, list, title: fullTitle(f(c.title)), desc: f(c.desc), h1: c.h1, lead: f(c.lead), intro: f(c.intro), extra: tips,
    key: pg.name, trail: [["Home", "/"], [pg.name, "/" + slug]], aboutTitle: "About " + (pg.group === "brand" || /^[A-Z0-9]{2}/.test(pg.name) ? pg.name : pg.name.charAt(0).toLowerCase() + pg.name.slice(1)),
    filters: same.slice(0, 12), groups, faq: (c.faq || []).map(([q, a]) => [f(q), f(a)]),
  });
}
// /edits: every edit, in its group, over his best finds (the Fashion wishlist list)
export function renderArchEdits(n) {
  const c = ARCH_COPY.edits; if (!c) return null;
  const list = archPageList("fashion-wishlist"), f = s => fill(s, list);
  return hub({
    path: "/edits", n, list, title: fullTitle(f(c.title)), desc: f(c.desc), h1: c.h1, lead: f(c.lead), intro: f(c.intro), key: "The edits",
    trail: [["Home", "/"], ["The edits", "/edits"]], aboutTitle: "Every edit", filters: linksOf("style"),
    groups: GROUPS.map(([g, name]) => [name, linksOf(g)]), faq: (c.faq || []).map(([q, a]) => [f(q), f(a)]),
  });
}

// His sitemap (/sitemap.xml on his host): his homepage and page 1 of every edit (no /edits page since 29 Nov 2026). Every other page of his site
// points at www.puroclassico.com (canonical), so it is not listed here.
export function archSitemap() {
  const day = String(BUILT || "").slice(0, 10) || new Date().toISOString().slice(0, 10);
  const urls = [["/", "1.0"]].concat(archPages().map(p => ["/" + p.slug, p.group === "style" || p.group === "series" ? "0.8" : "0.7"]));
  const body = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
    urls.map(([u, pr]) => `  <url><loc>${ORIGIN}${u}</loc><lastmod>${day}</lastmod><changefreq>daily</changefreq><priority>${pr}</priority></url>`).join("\n") + `\n</urlset>\n`;
  return new Response(body, { headers: { "content-type": "application/xml; charset=utf-8", "cache-control": "public, max-age=3600" } });
}
export function archSitemapUrls() { return ["/"].concat(archPages().map(p => "/" + p.slug)).map(u => ORIGIN + u); }

// ------------------------------------------------------------------ his homepage: the about block and structured data
// In place of Puro Classico's "agent-neutral rep finds spreadsheet" block (index.html #seo): what the site is, every edit
// (the same groups as /edits), and his FAQ. The FAQPage data below is the same questions, so it matches what is shown.
// His TikTok: "the @wishifinds TikTok" (CREATOR), or none without a creator
const ttName = () => (CREATOR ? `the @${CREATOR.handle} TikTok` : "");
// The agent and its offer follow the site's switches (ARCH_AGENT in archive.js): on Lu1s_10 this FAQ said a USFans
// sign-up gets "up to ¥3,500 in coupons", Oopbuy's offer (5 Dec 2026).
const pick = () => ARCH_AGENT.only ? "" : " (or the agent you pick)";
const homeFaq = () => [
  [`What is ${SITE_NAME}?`, (CREATOR ? `The spreadsheet behind ${ttName()}: ` : "A spreadsheet of ") + `old money, quiet luxury, preppy, 2000s and archive pieces from Weidian, Taobao and 1688, with buyer QC photos and one-tap ${ARCH_AGENT.name} links.`],
  ["How do I buy a find?", `Open a find and tap Buy. It opens the listing on ${ARCH_AGENT.name}${pick()}, which buys the item for you, photographs it in its warehouse and ships your haul to your door.`],
  [`Is there ${ARCH_AGENT.a} ${ARCH_AGENT.name} coupon?`, `New ${ARCH_AGENT.name} users who sign up through the link at the top of this page get ${ARCH_AGENT.offer}.`],
  ["What are QC photos?", "Quality check photos: real photos of your exact item, taken in the agent's warehouse before it ships. Check the stitching, logos, colour and size before you pay for shipping."],
  ["Where do the outfit ideas come from?", (CREATOR ? `From the videos on TikTok @${CREATOR.handle} and from` : "From") + " the edits on this site: old money outfits, quiet luxury, preppy style, 2000s fashion, Y2K and archive fashion, with every piece linked."],
];
const ICON = n => `<span class="ic-tile" aria-hidden="true"><svg class="ic" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false"><use href="#i-${n}"/></svg></span>`;
const CHEV = `<svg class="ic sm" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false"><use href="#i-chevron-down"/></svg>`;
export function archHomeSection(count) {
  const G_IC = { style: "layers", old: "award", y2k: "flame", brand: "tag", series: "star", price: "coins" };
  const edits = GROUPS.map(([g, name]) => { const L = linksOf(g); return L.length ? `<details class="seo-q seo-links"><summary>${ICON(G_IC[g] || "tag")}<h3>${esc(name)}</h3>${CHEV}</summary><div class="seo-lk"><div class="seo-chips">${L.map(([t, u]) => `<a href="${u}">${esc(t)}</a>`).join("")}<a href="/edits">all edits</a></div></div></details>` : ""; }).join("");
  const faq = homeFaq().map(([q, a]) => `<details class="seo-q"><summary>${ICON("info")}<h3>${esc(q)}</h3>${CHEV}</summary><p>${esc(a)}</p></details>`).join("");
  return `<section id="seo" aria-label="About ${esc(SITE_NAME)}"><div class="wrap seo-in"><h2>Archive styled finds, in one sheet</h2>` +
    `<p class="seo-p1">${esc(SITE_NAME)} is ` + (CREATOR ? `the spreadsheet behind the <a href="${CREATOR.url}" rel="noopener" target="_blank">@${esc(CREATOR.handle)}</a> TikTok` : "a spreadsheet of archive styled finds") + `: ` +
    `${esc(count || "")} finds in the <a href="/old-money-outfits">old money</a>, <a href="/quiet-luxury">quiet luxury</a>, <a href="/preppy-style">preppy</a>, ` +
    `<a href="/2000s-fashion">2000s</a> and <a href="/archive-fashion">archive</a> styles, from Weidian, Taobao and 1688. Many have real buyer QC photos, and every find opens on ${esc(ARCH_AGENT.name)}${ARCH_AGENT.only ? "" : " or your agent"} in one tap. ` +
    (archPages().length ? `Start with the <a href="/fashion-wishlist">fashion wishlist</a>.` : "") + `</p><div class="seo-qs">${edits}${faq}</div></div></section>`;
}
export function archHomeLd(desc) {
  const g = [
    { "@type": "Organization", "@id": ORIGIN + "/#org", name: SITE_NAME, url: ORIGIN + "/", logo: ORIGIN + ICONS.i512,
      sameAs: [CREATOR && CREATOR.url].filter(Boolean) },   // no Discord (neutral site, 3 Dec 2026)
    { "@type": "WebSite", "@id": ORIGIN + "/#website", url: ORIGIN + "/", name: SITE_NAME, alternateName: [SITE_NAME + " Spreadsheet", CREATOR && CREATOR.handle, SITE_NAME !== "Archive Finds" && "Archive Finds"].filter(Boolean),
      description: desc, publisher: { "@id": ORIGIN + "/#org" }, inLanguage: "en",
      potentialAction: { "@type": "SearchAction", target: { "@type": "EntryPoint", urlTemplate: ORIGIN + "/spreadsheet?q={search_term_string}" }, "query-input": "required name=search_term_string" } },
    { "@type": "CollectionPage", "@id": ORIGIN + "/#home", url: ORIGIN + "/", name: SITE_NAME + ": old money and 2000s finds spreadsheet", isPartOf: { "@id": ORIGIN + "/#website" },
      about: ["old money outfits", "quiet luxury", "2000s fashion", "archive fashion", ARCH_AGENT.name + " spreadsheet", "QC photos"],
      hasPart: archPages().filter(p => p.group === "style" || p.group === "series").map(p => ({ "@type": "CollectionPage", name: p.name, url: ORIGIN + "/" + p.slug })) },
    { "@type": "FAQPage", "@id": ORIGIN + "/#faq", mainEntity: homeFaq().map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) },
  ];
  return `<script type="application/ld+json">${JSON.stringify({ "@context": "https://schema.org", "@graph": g }).replace(/</g, "\\u003c")}</script>`;
}
// The footer's links to the edits (his footer, every page): the style hubs and his video series
export function archFooterEdits() {
  if (!archPages().length) return [];
  return archPages().filter(p => p.group === "style" || p.group === "series").map(p => [p.name, "/" + p.slug]);
}

// /llms.txt on his host: what the site is and where his pages are, for AI search tools (Puro Classico's file is about Puro)
export function archLlms() {
  const lines = ["# " + SITE_NAME, "", "> " + (CREATOR ? "The spreadsheet behind " + ttName() + ` (${CREATOR.url}): ` : "A spreadsheet of ") + `old money, quiet luxury, preppy, 2000s and archive fashion finds from Weidian, Taobao and 1688, with buyer QC photos and one-tap ${ARCH_AGENT.name} links.`, "",
    `Every find opens on the shopping agent ${ARCH_AGENT.name}${ARCH_AGENT.only ? "" : " (or the agent the visitor picks)"}, which buys the item, photographs it in its warehouse (QC photos) and ships it. New ${ARCH_AGENT.name} users who sign up through the link on the homepage get ${ARCH_AGENT.offer}.`, ""];
  for (const [g, name] of GROUPS) {
    const L = archPages().filter(p => p.group === g); if (!L.length) continue;
    lines.push("## " + name, "");
    for (const p of L) { const c = ARCH_COPY[p.slug] || {}, list = archPageList(p.slug); lines.push(`- [${p.name}](${ORIGIN}/${p.slug}): ${fill(c.lead || "", list)}`); }
    lines.push("");
  }
  lines.push("## More", "", `- [The full sheet](${ORIGIN}/spreadsheet)`, ...(CREATOR ? [`- [TikTok @${CREATOR.handle}](${CREATOR.url})`] : []), "");
  return new Response(lines.join("\n"), { headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "public, max-age=3600" } });
}
