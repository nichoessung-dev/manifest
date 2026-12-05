// Shared server-side rendering for the SEO pages (product pages, hubs, guides, sitemaps, 404).
// Everything here is plain HTML + a little CSS so Google sees real content without running JS.
import { ROWS, PREFIX, BUILT } from "./catalog.js";
import * as COUNTS from "./counts.js";
import * as SIG from "./signals.js";
import { PQ } from "./photo_quality.js";
import { PQ_LOW } from "./photo_low.js";
import { SG_MAIN } from "./store_gallery.js";   // finds with a store main photo: the old photo-quality penalty no longer applies
import { CUT_RX, cutPath, TILE_LIGHT_IDS, TILE_CUT_IDS } from "./photo_tiles.js";
// Read through the namespace so a link_swaps.js written before SWAP_PRICE / SWAP_HIDE existed still loads.
import * as LSW from "./link_swaps.js";
import * as RD from "./rowdays.js";
const { CHECKED, DEMAND, DEAD, SOLD_OUT } = SIG;
// QC photo bank results (scripts/gen_signals.py from data/qc_bank.json, 28 Oct 2026), read through the namespace so a
// signals.js written before these lists existed still loads. QC_BANKED: { id: "YYYY-MM-DD" }, the finds whose QC photos
// are stored and the day they were. NO_QC: finds the catalogue only flags as having QC photos (qc 1) that the bank looked
// up and found none for. They count as finds without QC photos everywhere: page text and title, indexing, hub counts.
export const QC_BANKED = SIG.QC_BANKED || {};
const NO_QC = new Set(SIG.NO_QC || []);

export const SITE = "https://www.puroclassico.com";
export const MYCNBOX_INVITE = "https://mycnbox.com/login/main-login?inviteCode=AACPYA";
// The Discord invite lives here and nowhere else. Every page, static file and email links to /discord on our own
// domain, and functions/_middleware.js redirects that address to this URL: a new invite is a change to this one line.
// Empty since 2 Dec 2026 (owner: "temporary remove it, im making a new one and i dont want anybody to have the old server
// link"; the old invite was discord.gg/FUUsSCGqQf): /discord then goes to the homepage, and on Puro Classico and the
// niche sites the middleware takes the Discord links out of every page (noDiscord). Wishifinds keeps his own Discord.
// Put the new server's never-expiring invite here to bring every link back.
// The new server's invite since 3 Dec 2026 (owner: "https://discord.gg/YrM3JD3Ge this link").
export const DISCORD_INVITE = "https://discord.gg/YrM3JD3Ge";
// The Christmas giveaway on the new Discord (owner, 3 Dec 2026): a slim bar over the header of every Puro Classico page,
// a card on the homepage and the page /giveaway (functions/_lib/giveaway.js), plus a line in the emails (mailer.py
// GIVEAWAY_END: the same end). end: 24 Dec 2026 18:00 CET. prize "" says "Christmas giveaway" and "Prize announced soon";
// a prize ("a Moncler jacket") makes it "Win a Moncler jacket". It shows only before the end and while DISCORD_INVITE is
// set; ?giveaway=1 on any page shows it anyway, to look at it. Never on the niche sites or Archive Finds.
// The prize (owner, 3 Dec 2026: "make the giveaway free 5kg shipping"; 4 Dec 2026: "make the giveaway 10kg shipping");
// prizeT: its words in the app's other languages. short / shortT: the bar's one line (all widths, a phone included).
export const GIVEAWAY = { end: "2026-12-24T17:00:00Z", prize: "free shipping for a 10 kg parcel",
  prizeNote: "We pay the shipping of one parcel up to 10 kg from your agent's warehouse to your home.",
  prizeT: { no: "gratis frakt på en pakke på 10 kg", sv: "gratis frakt för ett paket på 10 kg", da: "gratis fragt på en pakke på 10 kg",
    de: "kostenlosen Versand für ein 10-kg-Paket", nl: "gratis verzending voor een pakket van 10 kg", fr: "la livraison gratuite d'un colis de 10 kg",
    it: "la spedizione gratuita di un pacco da 10 kg", es: "el envío gratis de un paquete de 10 kg", zh: "10 公斤包裹的免费运费" },
  short: "Win free shipping up to 10 kg",
  shortT: { no: "Vinn gratis frakt opptil 10 kg", sv: "Vinn gratis frakt upp till 10 kg", da: "Vind gratis fragt op til 10 kg",
    de: "Gewinne Gratisversand bis 10 kg", nl: "Win gratis verzending tot 10 kg", fr: "Gagnez 10 kg de livraison offerte",
    it: "Vinci la spedizione gratis fino a 10 kg", es: "Gana envío gratis hasta 10 kg", zh: "赢取 10 公斤免费运费" } };
export const giveawayOpen = (now = globalThis.__PC_NOW || Date.now()) => now < Date.parse(GIVEAWAY.end);
export const giveawayLive = now => !!DISCORD_INVITE && giveawayOpen(now);
export { BUILT };

// ------------------------------------------------------------------ data
// Brand spelling variants -> one name (same map as scripts/clean_catalog.py and loadProducts() in index.html).
// The catalogue is cleaned at build time; this is the safety net for rows imported before the next clean run.
export const BRAND_ALIAS = { "Essential": "Essentials", "Arcteryx": "Arc'teryx", "Cp": "CP Company", "Cdg": "Comme des Garcons",
  "Comme Des Garcons": "Comme des Garcons", "Comme des Garçons": "Comme des Garcons", "Ami Paris": "Ami", "Alo": "Alo Yoga",
  "Purple": "Purple Brand", "Carhart": "Carhartt", "Merta": "Mertra", "Aime": "Aime Leon Dore", "PROJECT G/R": "Project GR",
  "Parajumper": "Parajumpers", "ERD": "Enfants Riches Déprimés", "Polo": "Ralph Lauren",
  // the same brand in another letter case (2 Dec 2026: the checked titles of swapped Priority finds write a brand the way
  // the brand does, "AMI", "LOEWE", "adidas"; 43 finds, 41 of them his, stood outside their brand's hub and as a second
  // brand in the filters). The titles stay as they are.
  "adidas": "Adidas", "AMIRI": "Amiri", "ASICS": "Asics", "AMI": "Ami", "LOEWE": "Loewe", "lululemon": "Lululemon", "VLONE": "Vlone", "DSQUARED2": "Dsquared2", "NBA": "Nba", "KENZO": "Kenzo", "GHD": "Ghd", "doyourthing": "Doyourthing", "KROEN": "Kroen" };
function normBrand(p) {
  if (p.brand === "Uncategorized") { p.brand = ""; p.title = String(p.title).replace(/^Uncategorized\s+/, ""); }
  const nb = BRAND_ALIAS[p.brand];
  if (nb) { if (p.title.startsWith(p.brand + " ") && !p.title.toLowerCase().startsWith(nb.toLowerCase() + " ")) p.title = nb + p.title.slice(p.brand.length); p.brand = nb; }
  return p;
}
// Partner link swaps approved on /partner (link_swaps.js, scripts/bake_swaps.py every 15 minutes, owner 12 Nov 2026):
//   SWAPS: the find keeps its page, title and photo, its Buy buttons go to the partner's item;
//   SWAP_PRICE: [item id, cny, usd] the partner item's own price (Weidian), used only while it belongs to the item in force;
//   SWAP_HIDE: look-alike id -> swapped find: the other finds of the same item (same name group and category), left out of
//   P (so of every hub, row, sitemap, search index and count) like removed finds; their page says where the item is now.
//   Swapped finds rank first everywhere: score() below.
const SWAPS = LSW.SWAPS || {}, SWAP_PRICE = LSW.SWAP_PRICE || {};
export const SWAP_HIDE = LSW.SWAP_HIDE || {};
export const SWAPPED = new Set(Object.keys(SWAPS));
export const swapped = p => !!p && SWAPPED.has(String(p.id));
// A short fingerprint of the swaps, prices and look-alikes: in the edge cache keys of product, hub and search pages, so a
// new swap or a new partner price never waits for an old cached copy to expire.
export const SWAP_VER = (s => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return ("0000000" + h.toString(16)).slice(-8); })(JSON.stringify([SWAPS, SWAP_PRICE, SWAP_HIDE]));
// Every find, look-alikes included (idx().byId: their product pages still answer); P is the visible spreadsheet.
export const P_ALL = ROWS.map(r => normBrand({ id: r[0], title: r[1], brand: r[2], cat: r[3], platform: r[4], seller: r[5], usd: r[6], cny: r[7],
  qc: NO_QC.has(r[0]) ? 0 : r[8], best: r[9], views: r[10], img: r[11], g: r[12], itemId: r[13], variants: r[14], ar: r[15] ? 1 : 0,
  // a find moved to its original seller keeps the QC photos of the listing it had (r[16], "platform/id"; apply_originals.py)
  qcSrc: typeof r[16] === "string" && r[16].includes("/") ? r[16].split("/") : undefined }));
export const SWAP_KEY = {};   // find id -> "item id-price" of a swapped find (functions/product/[id].js cache key)
for (const p of P_ALL) {
  const s = SWAPS[p.id]; if (!s) continue;
  p.qcSrc = p.qcSrc || [p.platform, String(p.itemId || p.id)];   // its own listing: the QC bank goes by listing (as the app's p._qcSrc)
  p.platform = s[0]; p.itemId = s[1];
  const pr = SWAP_PRICE[p.id];
  if (Array.isArray(pr) && String(pr[0]) === String(s[1]) && +pr[1] > 0) { p.cny = +pr[1]; if (+pr[2] > 0) p.usd = +pr[2]; p.swapPrice = true; }
  SWAP_KEY[p.id] = p.itemId + "-" + p.cny;
}
// The price each find shows (a swapped find: his item's), in its product page's cache key (functions/product/[id].js):
// that page is kept a day per catalogue day, so a price fixed by the Prices workflow at noon showed the old price until
// the next day (5 Dec 2026). With the price in the key a new price makes a new page at once.
export const CNY_KEY = new Map(P_ALL.map(p => [p.id, p.cny]));
export const P = P_ALL.filter(p => !SWAP_HIDE[p.id]);
// Real view stats (data/stats.json, refreshed every 6h by the Stats workflow): { id: [all, 30d, 7d, favourites] }
// VIEWS_VER counts the different stats files this server instance has loaded (0 = none yet); every cache derived from
// the numbers (idx(), and the model, brand-facts and related-brands caches in pages.js) is rebuilt when it moves.
let VIEWS = {}, VIEWS_AT = 0, VIEWS_VER = 0, VIEWS_GEN = null;
const STATS_TTL = 10 * 60 * 1000, STATS_RETRY = 30 * 1000;
// QC photos on the site (owner, 2 Dec 2026: "why does it say 161 qc photos make it only say the amount we have on the
// website"): p.qcN is how many QC photos of a find the site stores and shows (the QC bank's count from its slim copy
// data/qc_counts.json, by the find's own listing like the app's pcQcKey()), the only QC number a page prints. p.qc stays
// the catalogue's count of photos at the source: "has QC photos", ranking and indexing are unchanged. Read with the views.
let QCN_UPD = null, QCN_VER = 0;
async function loadQcN(origin) {
  try {
    const r = await fetch(origin + "/data/qc_counts.json"); if (!r.ok) return;
    const j = await r.json(), it = j && j.items; if (!it) return;
    if (QCN_VER && j.updated && j.updated === QCN_UPD) return;   // the same file: nothing to do
    for (const p of P_ALL) {
      const s = p.qcSrc || [p.platform, String(p.itemId || p.id)], e = it[s[0] + "/" + String(s[1]).replace(/^0+/, "")];
      p.qcN = p.qc > 0 && Array.isArray(e) && +e[1] > 0 ? +e[1] : 0;
    }
    QCN_UPD = j.updated || null; QCN_VER++;
  } catch (e) {}
}
export async function ensureStats(origin) {
  const loaded = VIEWS_VER > 0;
  if (loaded && Date.now() - VIEWS_AT < STATS_TTL) return;
  const qcn = loadQcN(origin);
  // Loaded before: one request refreshes and the others keep the numbers they have. Never loaded: every request waits
  // for its own read, so no page is rendered without view numbers just because another request got here first.
  // (The read is not shared between requests on purpose: Workers ties a fetch to the request that started it.)
  if (loaded) VIEWS_AT = Date.now();
  let ok = false;
  try {
    const r = await fetch(origin + "/data/stats.json");
    if (r.ok) { const s = await r.json(); if (s && s.p) { ok = true; VIEWS_AT = Date.now();
      // The file changes every 6 hours. Re-reading the same file (same `generated` stamp) keeps every derived cache.
      if (VIEWS_VER === 0 || !s.generated || s.generated !== VIEWS_GEN) { VIEWS = s.p; VIEWS_GEN = s.generated; VIEWS_VER++; } } }
  } catch (e) {}
  if (!ok && loaded) VIEWS_AT = Date.now() - STATS_TTL + STATS_RETRY;   // a failed refresh is retried after 30 s, not after 10 min
  await qcn;
}
// False until a stats file has been read. functions/_middleware.js gives a page rendered in that state a short cache time.
export const statsLoaded = () => VIEWS_VER > 0;
// Popularity = views (30 days, last 7 days count double), then favourites, all-time views, curated best-of, QC count.
// A bad main photo (photo_quality.js, from the vision labels) ranks lower: views x (1 - 0.6 x score). Owner, 10 Nov 2026.
// Partner-swapped finds (SWAPPED) get 1e15 on top, above any popularity (at most ~1e14), so they come first in every list
// sorted by score(): the homepage cards, hubs, product page rows, search index, AI chat (owner, 12 Nov 2026: "insane priority").
// Archive finds (p.ar, the Archive import of scripts/import_archive.py: original 1688 / Taobao listings) get 5e14: right
// after the partner finds, above every other find (owner, 26 Nov 2026: "i want the real links we get to rank high").
// A find without a top quality photo (PQ_LOW, scripts/find_photos.py) comes last of all, his finds too (owner, 4 Dec 2026:
// "find photos on the internett or rank them really low, only the top quality is accpepted").
export const score = p => { const v = VIEWS[p.id] || [0, 0, 0, 0], q = SG_MAIN.has(p.id) ? 0 : PQ[p.id] || 0;
  if (PQ_LOW.has(p.id)) return -1e15 + Math.min(v[1] + v[2], 99999);
  return (SWAPPED.has(p.id) ? 1e15 : p.ar ? 5e14 : 0) + Math.min(Math.floor((v[1] + v[2]) * (1 - 0.6 * q)), 99999) * 1e9 + Math.min(v[3], 999) * 1e6 + Math.min(v[0], 999) * 1e3 + p.best * 500 + Math.min(p.qc, 499); };
// The same numbers for pages that print them (the "top picks" on brand hubs): [views all time, last 30 days, last 7 days, favourites].
const NO_VIEWS = [0, 0, 0, 0];
export const views = p => VIEWS[p.id] || NO_VIEWS;
// Indexable product pages: real QC photos, hand-curated, or finds visitors already look at (DEMAND, see
// scripts/gen_signals.py), unless the weekly link check found the listing gone. The rest are noindex,follow.
const DEMAND_SET = new Set(DEMAND), GONE = new Map([...DEAD.map(i => [i, "dead"]), ...SOLD_OUT.map(i => [i, "sold_out"])]);
export const gone = p => GONE.get(p.id) || null;               // "dead" | "sold_out" | null
// Finds a visitor can see (23 Nov 2026, SEO pass): the app leaves out finds hidden after reports or the photo check
// (data/reported.json "hidden") and listings the link check found gone, but P still holds them (their product pages
// answer). Counts in the titles and copy of the marketplace, QC and agent spreadsheets used P and said "13,770 Weidian
// finds" where the app shows about 10,000. functions/_middleware.js hands the hidden set over (setHidden) before it
// renders those pages; without it (a failed read) shown() only leaves out gone listings.
let HIDDEN = null, HIDDEN_VER = 0;
export const setHidden = s => { const n = s && s.size ? s : null; if (n !== HIDDEN) { HIDDEN = n; HIDDEN_VER++; } };
export const hiddenVer = () => HIDDEN_VER;   // moves when another hidden set comes in: caches built on shown() key on it
export const shown = p => GONE.get(p.id) !== "dead" && !(HIDDEN && HIDDEN.has(String(p.id)));
export const LINKS_CHECKED = CHECKED;                          // date of that link check (YYYY-MM-DD)
export const GONE_COUNTS = { dead: DEAD.length, sold: SOLD_OUT.length };   // what that check found, for page copy
const baseIndexable = p => !GONE.has(p.id) && (p.qc >= 1 || p.best === 1 || DEMAND_SET.has(p.id));
// One listing per name group (12 Nov 2026, SEO check): a group is 2 or more finds that share brand and title (idx().titleCount's
// key; a find with a name of its own is not a group, so the rule does not open thousands of single thin pages). When no
// listing of a group is indexable by the rule above, its best one is (idx().groupPick): its brand has a hub,
// its link is not gone, its main photo is not a bad one (photo_quality.js under 0.6), then most views (all time), then the
// lowest real price, then catalogue order. The other listings stay noindex,follow, canonical unchanged. So a search like
// "asics gel kayano 14 rep" has one page to land on without opening every near copy.
export const PICK_PQ_MAX = 0.6;
export const indexable = p => !SWAP_HIDE[p.id] && (baseIndexable(p) || idx().groupPick.has(p.id));
// The days a find's row first appeared in catalog.js and last changed (rowdays.js, scripts/gen_rowdays.py); null when the
// row is newer than that file. A code is two base-36 indexes into DAYS of the same width (1 digit until 23 Nov 2026, 2 since,
// 3 past 1,296 days), so each is half the code.
const RD_DAYS = RD.DAYS || [], RD_ROW = RD.ROWDAY || {};
export function rowDays(p) {
  const v = RD_ROW[p.id]; if (!v) return null;
  const w = v.length >> 1;
  return { added: RD_DAYS[parseInt(v.slice(0, w), 36)] || null, changed: RD_DAYS[parseInt(v.slice(w), 36)] || null };
}
// The newest finds: rows are appended to the catalogue, so the last rows are the newest. Gone listings and finds without a
// photo are left out; `skip` takes ids removed after reports.
export function newest(n = Infinity, brand = null, skip = null, plat = null) {   // plat (23 Nov 2026): one marketplace only; no PQ_LOW find (4 Dec 2026)
  const out = [];
  for (let i = P.length - 1; i >= 0 && out.length < n; i--) {
    const p = P[i];
    if (GONE.has(p.id) || !p.img || PQ_LOW.has(p.id) || (brand && p.brand !== brand) || (plat && p.platform !== plat) || (skip && skip.has(String(p.id)))) continue;
    out.push(p);
  }
  return out;
}

let _idx = null, _idxVer = -1;
export function idx() {
  const dv = VIEWS_VER * 1e6 + QCN_VER;   // new view numbers or new QC photo counts (p.qcN): the lists and facts are made again
  if (_idx && _idxVer === dv) return _idx;
  _idxVer = dv;
  const byId = new Map(), byBrand = new Map(), byCat = new Map();
  for (const p of P_ALL) byId.set(p.id, p);   // look-alikes too: their own product page still answers
  for (const p of P) {
    if (p.brand) { if (!byBrand.has(p.brand)) byBrand.set(p.brand, []); byBrand.get(p.brand).push(p); }
    if (!byCat.has(p.cat)) byCat.set(p.cat, []); byCat.get(p.cat).push(p);
  }
  const sortAll = m => { for (const l of m.values()) l.sort((a, b) => score(b) - score(a)); };
  sortAll(byBrand); sortAll(byCat);
  const all = P.slice().sort((a, b) => score(b) - score(a));
  const brandSlug = new Map(), slugBrand = new Map();
  // 15 Nov 2026: a brand keeps its hub when partner swaps hide its look-alikes. The partner-swap refresh hid 35 of 47
  // Arc'teryx finds, the visible 12 fell under BRAND_MIN and /brand/arcteryx (a top Search Console page) went 404.
  // So the hub is decided on every find of the brand (P_ALL); the page still lists only the visible ones.
  const allCount = new Map(); for (const p of P_ALL) if (p.brand) allCount.set(p.brand, (allCount.get(p.brand) || 0) + 1);
  for (const [b, l] of byBrand) { const n = Math.max(l.length, allCount.get(b) || 0);
    if (n >= BRAND_MIN || n >= (BRAND_ALLOW.get(b) || Infinity)) { const s = slug(b); brandSlug.set(b, s); slugBrand.set(s, b); } }
  const titleCount = new Map();   // listings sharing a title get a distinguishing suffix on their product page
  for (const p of P) { const k = ((p.brand || "") + "|" + p.title).toLowerCase(); titleCount.set(k, (titleCount.get(k) || 0) + 1); }
  // groupPick: see indexable() above. Built here because it reads the view stats, like the rest of idx().
  const groups = new Map();
  for (const p of P) { const k = ((p.brand || "") + "|" + p.title).toLowerCase(); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(p); }
  const groupPick = new Set(), realPrice = p => (p.cny >= 5 && p.cny < 99999 ? p.cny : Infinity);
  for (const l of groups.values()) {
    if (l.length < 2 || l.some(baseIndexable)) continue;   // a name shared by 2+ listings, none of them indexable yet
    let best = null;
    for (const p of l) {
      if (GONE.has(p.id) || !p.img || !brandSlug.has(p.brand) || PQ_LOW.has(p.id) || (SG_MAIN.has(p.id) ? 0 : PQ[p.id] || 0) >= PICK_PQ_MAX) continue;
      if (!best) { best = p; continue; }
      const dv = (VIEWS[p.id] || NO_VIEWS)[0] - (VIEWS[best.id] || NO_VIEWS)[0];
      if (dv > 0 || (dv === 0 && realPrice(p) < realPrice(best))) best = p;
    }
    if (best) groupPick.add(best.id);
  }
  _idx = { byId, byBrand, byCat, all, brandSlug, slugBrand, titleCount, groupPick };
  return _idx;
}
export const BRAND_MIN = 20;   // a brand gets its own hub page from this many finds
// Brands under BRAND_MIN that get a hub anyway. This is a hand-kept list, not a lower limit: a brand goes on it only when
//   1. people search for it: it is in a Search Console query we already show for, or Google's autocomplete offers a
//      "<brand> ... spreadsheet" search (checked 10 Oct 2026); and
//   2. there is a real page to show: 10+ finds (5+ when the evidence is Search Console itself); and
//   3. visitors here look at it: 30+ views in the last 30 days, a little more than the median hub of a 20+ brand gets
//      (27.5 on 10 Oct 2026).
// As counted on 10 Oct 2026 (finds / marked as having QC photos / views in 30 days / search evidence):
//   Jacob Cohen 7 / 5 / 238 / Search Console: "jacob cohen spreadsheet", "jacob cohen reps", "jacob cohen kakobuy"
//   Tom Ford 16 / 5 / 60 / autocomplete "tom ford cnfans spreadsheet"      Comme des Garcons 16 / 4 / 34 / "comme des garcons spreadsheet"
//   Rimowa 11 / 2 / 41 / "rimowa spreadsheet"
//   Brunello Cucinelli 19 / 6 / 53 / none found: the one exception to rule 1, kept because it is one find short of
//   BRAND_MIN, has more views than most hubs, and /old-money names it in its text.
// Looked at and left off: Nocta (11 / 9 / 13, autocomplete "nocta spreadsheet") and Aime Leon Dore (18 / 14 / 14,
// autocomplete only for a spreadsheet of an agent that has closed). Both fail rule 3: no find of theirs has 5 views, so
// the hub would be the generated sentences and a short grid, with no picks. Add the name back when the views are there.
// Do not add the other small brands in bulk: a hub with a handful of finds and no demand is a thin page.
// The number is that brand's own floor (rule 2): under it the hub is gone again (404) instead of going thin.
// 5 where the evidence is Search Console itself, 10 everywhere else.
export const BRAND_ALLOW = new Map([["Jacob Cohen", 5], ["Brunello Cucinelli", 10], ["Tom Ford", 10], ["Comme des Garcons", 10], ["Rimowa", 10]]);
// Hubs the footer of every page links to: first the brands named in Search Console queries we already show for
// (28 Sep - 6 Oct 2026, most impressions first), then the largest hubs. Brands without a hub are skipped.
// Refresh the first list from Search Console (Performance > Queries) every month or two.
export const FOOTER_BRANDS = ["Ralph Lauren", "Golden Goose", "Arc'teryx", "Jacob Cohen", "Mertra", "Derschutze", "Goyard", "Chrome Hearts", "Maison Margiela",
  "Essentials", "Celine", "Burberry", "Corteiz", "Moncler", "Salomon", "Hoka", "Dior", "Acne Studios", "Stussy", "Givenchy"];
export const FOOTER_LARGEST = 14;   // ...plus the hubs with the most finds (the footer's whole list before the Search Console names were added)

export const CATS = {
  Tops:        { slug: "tops",        name: "Tops",               h: "Rep Tops: Hoodies, T-Shirts, Sweaters & Knitwear" },
  Outerwear:   { slug: "jackets",     name: "Jackets & Outerwear", h: "Rep Jackets, Coats & Outerwear" },
  Shoes:       { slug: "sneakers",    name: "Sneakers & Shoes",   h: "Rep Sneakers & Shoes" },
  Pants:       { slug: "pants",       name: "Pants & Jeans",      h: "Rep Pants, Jeans & Tracksuit Bottoms" },
  Shorts:      { slug: "shorts",      name: "Shorts",             h: "Rep Shorts" },
  Bags:        { slug: "bags",        name: "Bags",               h: "Rep Bags & Backpacks" },
  Accessories: { slug: "accessories", name: "Accessories",        h: "Rep Accessories: Belts, Jewellery, Wallets & More" },
  Headwear:    { slug: "hats",        name: "Hats & Headwear",    h: "Rep Hats, Caps & Beanies" },
  Toys:        { slug: "toys",        name: "Toys",               h: "Toy & Building-Set Finds" },
};
export const CAT_BY_SLUG = Object.fromEntries(Object.entries(CATS).map(([k, v]) => [v.slug, k]));

const REFS = { mycnbox: "LHYDVW", kakobuy: "w5war", lovegobuy: "9WJ54Y", oopbuy: "LHQC0OS8O", sugargoo: "3751749728009774836",
  litbuy: "N3GYNRNL7", usfans: "VKZFJG", joyagoo: "301083138", superbuy: "Expx5X", cssbuy: "R0dfOUY5QkM1RkU=", hipobuy: "6DJ8GVKLE", boonbuy: "NA6R4R4EC",
  fishgoo: "3920775520241738078", hubbuy: "082A1BdE", itaobuy: "6SMA234Z", gtbuy: "KI06I91RM", bbdbuy: "uDi7jz" };
// The order agents are listed in everywhere (owner, 11 Nov 2026: the ones that earn the most first). Same list as
// AGENT_ORDER in index.html and the A list in pages.js AGENT_JS. 30 Nov 2026 (owner, Oopbuy's offer: more per active user
// when Oopbuy is the site's default agent): Oopbuy is first and the default (DEFAULT_AGENT), MyCNBox second.
// 12 Nov 2026 (owner): Sugargoo, Superbuy and Fishgoo last until their item links open the product for signed-out visitors
export const AGENT_ORDER = ["oopbuy", "mycnbox", "kakobuy", "litbuy", "boonbuy", "hipobuy", "joyagoo", "usfans", "gtbuy", "lovegobuy", "itaobuy", "cssbuy", "hubbuy", "bbdbuy", "sugargoo", "superbuy", "fishgoo"];
export const DEFAULT_AGENT = AGENT_ORDER[0];
// What the default agent gives new members (its buy button's badge), as on its sign-up page
export const DEFAULT_OFFER = "Up to ¥3,500 coupons";
// Sign-up links with our codes and each agent's new-user offer (the coupon line under the buy button; the same as buy1.js)
export const SIGNUP = {
  oopbuy: { name: "Oopbuy", url: "https://oopbuy.com/register?inviteCode=LHQC0OS8O", offer: "¥3,500", code: "LHQC0OS8O" },
  mycnbox: { name: "MyCNBox", url: "https://mycnbox.com/login/main-login?inviteCode=AACPYA", offer: "$500", code: "AACPYA" },
  kakobuy: { name: "KakoBuy", url: "https://ikako.vip/r/w5war", offer: "$410", code: "w5war" },
  litbuy: { name: "Litbuy", url: "https://litbuy.com/register?inviteCode=N3GYNRNL7", offer: "40%", code: "N3GYNRNL7" },   // the Claim button on /litbuy-spreadsheet (1 Dec 2026), the offer as buy1.js
};
// The app saved its old default (MyCNBox until 30 Nov 2026) for visitors who never picked an agent ("pc.agent.picked" marks a
// real pick): the scripts below treat that saved value as no pick, so those visitors get the new default.
const OLD_DEFAULT = "mycnbox";
// CSSBuy reads the owner's invite code only on its sign-up page (item pages drop it), so its buttons open this link.
const CSSBUY_REG = `https://www.cssbuy.com/register?invite=${REFS.cssbuy}`;
const plOf = (p, m) => m[p.platform] != null ? m[p.platform] : m.weidian;
const PL_WORD = { weidian: "weidian", taobao: "taobao", "1688": "1688" }, PL_NUM = { weidian: 2, taobao: 1, "1688": 0 };
export function origUrl(p) {
  const id = p.itemId || p.id;
  if (p.platform === "taobao") return `https://item.taobao.com/item.htm?id=${id}`;
  if (p.platform === "1688") return `https://detail.1688.com/offer/${id}.html`;
  return `https://weidian.com/item.html?itemID=${id}`;
}
export const AGENTS = {
  mycnbox:   { name: "MyCNBox",   build: p => `https://mycnbox.com/goodsDetail?mallType=${p.platform}&itemId=${p.itemId || p.id}&referId=${REFS.mycnbox}` },
  // KakoBuy (1 Dec 2026): www.kakobuy.com/item/details answers 451 "Unavailable For Legal Reasons" to everyone; kakobuy.com
  // (no www) forwards to its new item host and keeps the affcode cookie. Same in index.html, pages.js, archive.js, the mailers.
  kakobuy:   { name: "KakoBuy",   build: p => `https://kakobuy.com/item/details?url=${encodeURIComponent(origUrl(p))}&affcode=${REFS.kakobuy}` },
  oopbuy:    { name: "Oopbuy",    build: p => `https://oopbuy.com/product/${p.platform}/${p.itemId || p.id}?inviteCode=${REFS.oopbuy}` },
  litbuy:    { name: "Litbuy",    build: p => `https://www.litbuy.com/product/${plOf(p, PL_WORD)}/${p.itemId || p.id}?inviteCode=${REFS.litbuy}` },
  joyagoo:   { name: "Joyagoo",   build: p => `https://joyagoo.com/product?id=${p.itemId || p.id}&platform=${plOf(p, { weidian: "WEIDIAN", taobao: "TAOBAO", "1688": "ALI_1688" })}&ref=${REFS.joyagoo}` },
  sugargoo:  { name: "Sugargoo",  build: p => `https://www.sugargoo.com/#/home/productDetail?productLink=${encodeURIComponent(origUrl(p))}&memberId=${REFS.sugargoo}` },
  hipobuy:   { name: "Hipobuy",   build: p => `https://hipobuy.com/product/${plOf(p, PL_WORD)}/${p.itemId || p.id}?inviteCode=${REFS.hipobuy}` },
  boonbuy:   { name: "Boonbuy",   build: p => `https://boonbuy.com/product/${plOf(p, PL_WORD)}/${p.itemId || p.id}?inviteCode=${REFS.boonbuy}` },
  usfans:    { name: "USFans",    build: p => `https://www.usfans.com/product/${plOf(p, { weidian: 3, taobao: 2, "1688": 1 })}/${p.itemId || p.id}?ref=${REFS.usfans}` },
  gtbuy:     { name: "GTBuy",     build: p => `https://www.gtbuy.com/product/${plOf(p, PL_NUM)}/${p.itemId || p.id}?inviteCode=${REFS.gtbuy}` },
  lovegobuy: { name: "LoveGoBuy", build: p => `https://www.lovegobuy.com/product?platform=${p.platform}&id=${p.itemId || p.id}&invite_code=${REFS.lovegobuy}` },
  superbuy:  { name: "Superbuy",  build: p => `https://www.superbuy.com/en/page/buy?from=search-input&url=${encodeURIComponent(origUrl(p))}&partnercode=${REFS.superbuy}` },
  itaobuy:   { name: "iTaoBuy",   build: p => `https://www.itaobuy.com/product-detail?url=${encodeURIComponent(origUrl(p))}&inviteCode=${REFS.itaobuy}` },
  cssbuy:    { name: "CSSBuy",    build: () => CSSBUY_REG },
  fishgoo:   { name: "Fishgoo",   build: p => `https://www.fishgoo.com/#/product?productLink=${encodeURIComponent(origUrl(p))}&memberId=${REFS.fishgoo}` },
  hubbuy:    { name: "Hubbuy",    build: p => `https://www.hubbuy.com/product/${plOf(p, PL_NUM)}/${p.itemId || p.id}?inviteCode=${REFS.hubbuy}` },
  bbdbuy:    { name: "BBDBuy",    build: p => `https://www.bbdbuyeu.com/goods/${plOf(p, { weidian: "WEIDIAN", taobao: "TAOBAO", "1688": "1688" })}/${p.itemId || p.id}?inviteCode=${REFS.bbdbuy}` },
};
// keep AGENTS in AGENT_ORDER even if someone adds an agent above in another place (Object.entries gives this order)
{ const o = {}; AGENT_ORDER.forEach(k => { if (AGENTS[k]) o[k] = AGENTS[k]; }); Object.keys(AGENTS).forEach(k => { if (!o[k]) o[k] = AGENTS[k]; });
  Object.keys(AGENTS).forEach(k => { delete AGENTS[k]; }); Object.assign(AGENTS, o); }

// ------------------------------------------------------------------ live numbers in copy (12 Nov 2026, SEO check)
// Titles, descriptions and copy said "9,000+" finds and named five agents after the catalogue and the agent list had grown.
// FINDS_PLUS is the catalogue size rounded down to the thousand ("12,000+"), QC_PLUS the finds marked as having QC photos
// rounded down to the hundred, AGENT_N the agents in AGENT_ORDER and AGENTS_LINE the first five by name plus "and N more
// agents". liveCopy() rewrites the old fixed phrases in any HTML or text: page() runs it on every server page and the
// middleware on the homepage and the app hubs (index.html stays as it is). Each rule is an exact phrase or a number in a
// fixed context, listed here so a new phrase is added on purpose.
const plusOf = (n, step) => (Math.floor(n / step) * step).toLocaleString("en-US") + "+";
// 15 Nov 2026: the visible finds (hidden, dead and look-alike finds left out), to the hundred, baked by scripts/bake_counts.py
// so the server and the app show the same number (the app no longer rewrites it on load)
export const FINDS_PLUS = COUNTS.FINDS_PLUS;
// 23 Nov 2026 (SEO pass): the QC count from the same bake (visible finds marked as having QC photos), so the homepage tile,
// the guides and the spreadsheets say "1,200+" like the app instead of counting hidden finds ("1,900+").
export const QC_PLUS = COUNTS.QC_PLUS || plusOf(P.filter(p => p.qc >= 1).length, 100);
// Another site on this engine (functions/_lib/archive.js, niche.js) writes its own two counts in place of these, in one
// pass: done one after the other, a count written by the first step is read as the other by the second when the
// strings meet (2 Dec 2026: QC_PLUS reached "2,400+", Old Money Sheet's number of finds, and its search line said
// "Search 300+ finds").
const _cntRx = [FINDS_PLUS, QC_PLUS].filter(Boolean).map(t => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
const CNT_RX = _cntRx.length ? new RegExp(_cntRx.join("|"), "g") : null;
export const swapCounts = (s, plus, qc) => CNT_RX ? s.replace(CNT_RX, m => m === FINDS_PLUS ? plus : qc) : s;
export const AGENT_N = AGENT_ORDER.length;
const AGENT_NAMES = AGENT_ORDER.map(k => AGENTS[k] ? AGENTS[k].name : k);
export const AGENTS_LINE = AGENT_N > 5 ? `${AGENT_NAMES.slice(0, 4).join(", ")}, ${AGENT_NAMES[4]} and ${AGENT_N - 5} more agents` : AGENT_NAMES.join(", ");
const OTHERS_LINE = AGENT_N > 5 ? `${AGENT_NAMES.slice(1, 5).join(", ")} and ${AGENT_N - 5} more agents` : AGENT_NAMES.slice(1).join(", ");
export const AGENT_NAMES_ALL = AGENT_NAMES.join(", ");
export const LIVE_RULES = [
  // the finds count: 5,000+ to 19,999+, not after a currency sign or a digit (prices such as ¥99,999+ stay)
  [/(?<![$¥€£\d.,])(?:[5-9]|1\d),\d{3}\+/g, FINDS_PLUS],
  // the QC count in its two phrasings
  [/(?<![$¥€£\d.,])\d,\d{3}\+(?= finds our catalogue marks as having buyer QC| with buyer QC photos)/g, QC_PLUS],
  [/MyCNBox, KakoBuy, Oopbuy, LoveGoBuy, Sugargoo or any shopping agent/g, AGENTS_LINE],
  // "...were all operating on 10 October 2026" was checked for those five only, so it keeps the five names
  [/MyCNBox, KakoBuy, Oopbuy, LoveGoBuy (?:or|and) Sugargoo(?! were)/g, AGENTS_LINE],
  [/also has KakoBuy, Oopbuy, LoveGoBuy and Sugargoo (buttons|links)/g, `also has $1 for ${OTHERS_LINE}`],
  [/Buy via MyCNBox, KakoBuy, Oopbuy or any agent\./g, `Buy via MyCNBox, KakoBuy, Oopbuy and ${AGENT_N - 3} more agents.`],
  [/\b(links|buttons) for 5 agents\b/g, `$1 for ${AGENT_N} agents`],
  [/\bin one tap on \d+ agents\b/g, `in one tap on ${AGENT_N} agents`],
];
export const liveCopy = s => { s = String(s); for (const [re, to] of LIVE_RULES) s = s.replace(re, to); return s; };

// ------------------------------------------------------------------ helpers
export const esc = s => String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
export const slug = s => String(s).toLowerCase().replace(/&/g, " and ").replace(/['’]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
// Prices: one source of truth, the CNY listing price × the same USD rate the SPA uses (CUR.USD.rate).
// Seller placeholder prices (¥1 to 4 "ask me", ¥99,999+ "not for sale") are not real prices.
export const USD_RATE = 0.14;
// Prices in the visitor's currency (5 Nov 2026): the pages are cached for everyone, so they are rendered in USD with the
// yuan price in a <small> next to it; this script swaps the dollar amount for the currency picked in the app
// (manifest.state.cur), with the same rates as the app's CUR table. CNY shows the yuan price alone.
const CUR_JS = `<script>(function(){try{var c=(JSON.parse(localStorage.getItem("manifest.state")||"{}")||{}).cur;` +
  `var R={EUR:["\u20ac",.13],NOK:["kr ",1.45],SEK:["kr ",1.47],DKK:["kr ",.97],GBP:["\u00a3",.11],CHF:["CHF ",.125],PLN:["z\u0142 ",.55],CAD:["C$",.19],AUD:["A$",.21],JPY:["JP\u00a5",21],CNY:["\u00a5",1]}[c];if(!R)return;` +
  `document.querySelectorAll("small").forEach(function(s){var m=/^\u00a5(\d+)$/.exec(s.textContent.trim());if(!m)return;var n=s.previousSibling;` +
  `while(n&&!(n.nodeType===3&&/\$[\d,]+/.test(n.nodeValue)))n=n.previousSibling;if(!n)return;var v=Math.max(1,Math.round(+m[1]*R[1]));` +
  `n.nodeValue=n.nodeValue.replace(/\$[\d,]+/,R[0]+v.toLocaleString("en-US"));if(c==="CNY")s.remove();});}catch(e){}})();</script>`;
export const isPH = cny => !(cny >= 5 && cny < 99999);
export const money = cny => { const v = Math.round((+cny || 0) * USD_RATE); return isPH(cny) ? "Ask seller" : "$" + Math.max(1, v).toLocaleString("en-US"); };
export function rawImg(p) {
  const i = p.img || ""; const k = i.charAt(0);
  return PREFIX[k] && i.charAt(1) !== ":" ? PREFIX[k] + i.slice(1) : i;
}
export function imgSrc(p) {
  const r = rawImg(p); if (!r) return "";
  if (r.charAt(0) === "/") return SITE + r;            // images hosted on the site itself (/img/p/<id>.webp)
  return /\.supabase\.co\/storage\/v1\/object\/public\//.test(r) ? SITE + "/api/img?u=" + encodeURIComponent(r) : r;
}
// Grid thumbnails: the cards show photos about 200 px wide, so they load a 400 px copy instead of the 1000-1600 px original.
// 28 Nov 2026 (owner): our own copies (scripts/resize_photos.py, img/r/<400|720>/<key>.webp), no longer Cloudflare image
// resizing, which billed $59.50 in November (every photo in every size, once a month). Only a find's own photo has a copy;
// QC photos and anything else stay the original. The original stays in data-o for when a copy fails.
// rsKey: the copy's key for a site path, "" for none. The same rule in index.html (rsKey), the QC tool's inline script
// (pages.js RS_IMG_JS), scripts/resize_photos.py (key_of) and functions/_middleware.js (rsOrigin).
export const RS_SB = "https://uptpghuduqjqmrxwatbm.supabase.co/storage/v1/object/public/products/";
export function rsKey(path) {
  path = String(path || "");
  let m = /^\/img\/((?:rl|fr|p|p2|cut|white)\/[\w.\/-]+?)\.webp(?:\?c=1)?$/.exec(path);
  if (m) return m[1];
  if (path.indexOf("/api/img?u=") !== 0) return "";
  let u = ""; try { u = decodeURIComponent(path.slice(11).split("&")[0]); } catch (e) { return ""; }
  if (u.indexOf(RS_SB) !== 0) return "";
  m = /^((?:pc|pc2|store|store2)\/[\w.\/-]+?)\.webp(?:\?v=([\w-]{1,20}))?$/.exec(u.slice(RS_SB.length));
  return m ? "s/" + m[1] + (m[2] ? ".v" + m[2] : "") : "";
}
// The copy of an absolute site photo address at width w (400 or 720); the address itself when it has none.
export function rsSrc(src, w = 400) {
  if (!src || src.indexOf(SITE + "/") !== 0) return src;
  const k = rsKey(src.slice(SITE.length));
  return k ? SITE + "/img/r/" + (w <= 400 ? 400 : 720) + "/" + k + ".webp" : src;
}
export function thumbSrc(src) { return rsSrc(src, 400); }
// 15 Nov 2026: img/rl/ was cut out in place on 11 Nov and Cloudflare's resize cache kept the white copies (same in index.html)
export const rlBust = (p) => /^\/img\/rl\/[^?]+$/.test(p) ? p + "?c=1" : p;
// Dark mode photo tiles (photo_tiles.js, owner 26 Nov 2026): the photo u (the find's own photo by default) is a transparent
// cut-out that sits on the category grey in dark mode. cutCls() is the class for its photo box (" pc-cut" or "").
export const isCut = (p, u) => !!p && !TILE_LIGHT_IDS.has(String(p.id)) && ((TILE_CUT_IDS.has(String(p.id)) && (u === undefined || cutPath(u) === cutPath(rawImg(p)))) || CUT_RX.test(cutPath(u === undefined ? rawImg(p) : u)));
export const cutCls = (p, u) => (isCut(p, u) ? " pc-cut" : "");
export const IMG_FALLBACK = `onerror="if(this.dataset.o){this.src=this.dataset.o;this.dataset.o=''}else this.remove()"`;
export const productUrl = p => "/product/" + encodeURIComponent(p.id);
export const brandUrl = b => { const s = idx().brandSlug.get(b); return s ? "/brand/" + s : null; };
export const catUrl = c => CATS[c] ? "/category/" + CATS[c].slug : null;
const ld = o => '<script type="application/ld+json">' + JSON.stringify(o).replace(/</g, "\\u003c") + "</script>";

// ------------------------------------------------------------------ icons (v9 icon pass, 29 Oct 2026)
// ONE icon set for every page: 24px grid, 1.75 stroke, round caps and joins, currentColor, own paths in a lucide-like
// style (icons/SPEC.md section 1). ICONS maps a name to the inner markup; ic(name, cls) returns the whole <svg>. Icons are
// decorative (aria-hidden) and always sit next to a visible text label. index.html carries the same names and paths as
// <symbol id="i-NAME"> in its #pc-icons sprite: change both together (icons_check.py in the v9 scratchpad diffs them).
export const ICONS = {
  // reused from the code before the icon pass
  "camera": '<path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1Z"/><circle cx="12" cy="13.5" r="3.5"/>',
  "link": '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
  "box": '<path d="M3 7.5 12 3l9 4.5v9L12 21l-9-4.5Z"/><path d="M3 7.5 12 12l9-4.5"/><path d="M12 12v9"/>',
  "ruler": '<path d="M3 15.5 15.5 3 21 8.5 8.5 21Z"/><path d="m7 12 1.5 1.5"/><path d="m10 9 2 2"/><path d="m13 6 1.5 1.5"/>',
  "pin": '<path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11Z"/><circle cx="12" cy="10" r="2.5"/>',
  "check": '<path d="M20 6 9 17l-5-5"/>',
  "copy": '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1"/>',
  "alert": '<circle cx="12" cy="12" r="9"/><path d="M12 8v4.5"/><path d="M12 16h.01"/>',
  "x": '<path d="M18 6 6 18M6 6l12 12"/>',
  "share": '<path d="M12 3v12"/><path d="m7 8 5-5 5 5"/><path d="M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/>',
  "ext": '<path d="M14 4h6v6"/><path d="M20 4 10 14"/><path d="M19 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h5"/>',
  "arrow-right": '<path d="M5 12h14"/><path d="m13 6 6 6-6 6"/>',
  "chevron-left": '<path d="m15 6-6 6 6 6"/>',
  "chevron-right": '<path d="m9 6 6 6-6 6"/>',
  "chevron-down": '<path d="m6 9 6 6 6-6"/>',
  "image": '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-5-5L5 21"/>',
  "plus": '<path d="M12 5v14M5 12h14"/>',
  "minus": '<path d="M5 12h14"/>',
  "paste": '<rect x="6" y="4" width="12" height="17" rx="2"/><path d="M9 4h6v3H9z"/>',
  "search": '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>',
  "star": '<path d="M12 3.6l2.5 5.2 5.7.8-4.1 4 1 5.7L12 16.9 6.9 19.3l1-5.7-4.1-4 5.7-.8z"/>',
  "sun": '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  "moon": '<path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z"/>',
  "monitor": '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>',
  "globe": '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
  "menu": '<path d="M4 7h16M4 12h16M4 17h16"/>',
  "shoe": '<path d="M2.5 9.5 6 10.5l2.5-2 2.5 2.5 2.5 2.5 5.5 1.5a2.5 2.5 0 0 1 2 2.5V18H2.5Z"/><path d="M2.5 15h19"/><path d="M9.5 11.5l1.5-1"/><path d="M11.5 13.5l1.5-1"/>',
  "tee": '<path d="M8.5 3.5 4 6 2.5 10l3.5 1.5V20.5h12V11.5L21.5 10 20 6l-4.5-2.5a3.5 3.5 0 0 1-7 0Z"/>',
  "jacket": '<path d="M8.5 3.5 4 6 2.5 10l3.5 1.5V20.5h12V11.5L21.5 10 20 6l-4.5-2.5L12 7Z"/><path d="M12 7v13.5"/><path d="M8.5 3.5 12 7l3.5-3.5"/>',
  "hoodie": '<path d="M8 4 3.5 7 5 11.5l2-.8V21h10V10.7l2 .8L20.5 7 16 4"/><path d="M8 4a4 4 0 0 0 8 0"/><path d="M10.5 8.5v3M13.5 8.5v3"/>',
  "pants": '<path d="M6.5 3h11l1 18h-5L12 10l-1.5 11h-5Z"/><path d="M6.5 6.5h11"/>',
  "shorts": '<path d="M5.5 5h13l1.5 10.5h-6L12 10.5l-2 5H4Z"/><path d="M5.5 8h13"/>',
  "bag": '<path d="M5 8.5h14l-1 12H6Z"/><path d="M9 8.5V7a3 3 0 0 1 6 0v1.5"/>',
  "watch": '<path d="M9 7.5 9.7 3h4.6l.7 4.5"/><path d="M9 16.5l.7 4.5h4.6l.7-4.5"/><path d="M12 10v2.2l1.4 1"/><circle cx="12" cy="12" r="5"/>',
  "cap": '<path d="M4 15.5a8 8 0 0 1 16 0Z"/><path d="M12 7.5V6"/><path d="M15 15.5h6.5"/>',
  // new in the icon pass
  "store": '<path d="M4 10v10h16V10"/><path d="M3 10 5 4h14l2 6a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0Z"/><path d="M10 20v-5h4v5"/>',
  "tag": '<path d="M3 12V4a1 1 0 0 1 1-1h8l9 9-9 9Z"/><circle cx="7.5" cy="7.5" r="1.5"/>',
  "coins": '<circle cx="9" cy="9" r="6"/><path d="M15.5 9.2A6 6 0 1 1 9.2 15.5"/><path d="M9 6.5v5M7.5 8h3"/>',
  "hash": '<path d="M5 9h14M5 15h14M10 4 8 20M16 4l-2 16"/>',
  "scale": '<path d="M6.5 8h11l2.5 12H4Z"/><circle cx="12" cy="5.5" r="2.5"/>',
  "chart": '<path d="M4 20V11M10 20V4M16 20v-6M3 20h18"/>',
  "layers": '<path d="m12 3 9 5-9 5-9-5Z"/><path d="m3 13 9 5 9-5"/>',
  "sheet": '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18M3 15h18M9 4v16"/>',
  "grid": '<rect x="3.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.5"/>',
  "eye": '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="3"/>',
  "flame": '<path d="M12 21a6.5 6.5 0 0 0 6.5-6.5c0-4-3-6-3.5-9.5-2 1.5-3 3.5-3 5.5-1-1-1.5-2-1.5-3.5C8 9 5.5 11.5 5.5 14.5A6.5 6.5 0 0 0 12 21Z"/>',
  "award": '<circle cx="12" cy="9" r="6"/><path d="m8.5 14-1.5 7 5-2.5 5 2.5-1.5-7"/>',
  "truck": '<path d="M2.5 6.5h11v10h-11Z"/><path d="M13.5 10h4l3 3.5v3h-7"/><circle cx="7" cy="17.5" r="1.75"/><circle cx="17" cy="17.5" r="1.75"/>',
  "home": '<path d="M3.5 10.5 12 4l8.5 6.5V20H15v-5.5H9V20H3.5Z"/>',
  "warehouse": '<path d="M3 20V9l9-5 9 5v11"/><path d="M7 20v-7h10v7M7 16.5h10"/>',
  "user": '<circle cx="12" cy="8" r="3.5"/><path d="M5 20a7 7 0 0 1 14 0"/>',
  "user-plus": '<circle cx="10" cy="8" r="3.5"/><path d="M3.5 20a6.5 6.5 0 0 1 13 0"/><path d="M19 8v6M16 11h6"/>',
  "users": '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.2a6.5 6.5 0 0 1 3.5 5.8"/>',
  "cart": '<circle cx="9" cy="20" r="1.25"/><circle cx="18" cy="20" r="1.25"/><path d="M2.5 3.5H5l2.5 12h11l2-8.5H6"/>',
  "card": '<rect x="2.5" y="5.5" width="19" height="13" rx="2"/><path d="M2.5 10h19M6.5 15h3"/>',
  "shield": '<path d="M12 3 5 6v5.5c0 4.2 3 7.8 7 9.5 4-1.7 7-5.3 7-9.5V6Z"/><path d="m9 12 2 2 4-4"/>',
  "info": '<circle cx="12" cy="12" r="9"/><path d="M12 11v5.5"/><path d="M12 7.5h.01"/>',
  "bulb": '<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.5 10.9c.6.4 1 1.1 1 1.8V16h5v-.3c0-.7.4-1.4 1-1.8A6 6 0 0 0 12 3Z"/>',
  "list": '<path d="M9 6h11M9 12h11M9 18h11"/><path d="M4 6h.01M4 12h.01M4 18h.01"/>',
  "book": '<path d="M12 6.5C10.5 5 8 4.5 3 4.5v14c5 0 7.5.5 9 2 1.5-1.5 4-2 9-2v-14c-5 0-7.5.5-9 2Z"/><path d="M12 6.5v14"/>',
  "play": '<circle cx="12" cy="12" r="9"/><path d="m10 8.5 5 3.5-5 3.5Z"/>',
  "help": '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6v.4"/><path d="M12 17h.01"/>',
  "message": '<path d="M4 5h16v11H9l-5 4Z"/>',
  "clock": '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  "zap": '<path d="M13 2.5 4.5 13.5H12l-1 8 8.5-11H12Z"/>',
  "gift": '<rect x="3.5" y="8" width="17" height="4" rx="1"/><path d="M5 12v8.5h14V12M12 8v12.5"/><path d="M12 8c-2 0-4.5-.6-4.5-2.6A1.9 1.9 0 0 1 9.4 3.5C11.3 3.5 12 8 12 8Zm0 0c2 0 4.5-.6 4.5-2.6a1.9 1.9 0 0 0-1.9-1.9C12.7 3.5 12 8 12 8Z"/>',
  "sliders": '<path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/>',
  "check-circle": '<circle cx="12" cy="12" r="9"/><path d="m8.5 12 2.5 2.5 4.5-5"/>',
  "x-circle": '<circle cx="12" cy="12" r="9"/><path d="m9 9 6 6M15 9l-6 6"/>',
  "scissors": '<circle cx="6" cy="6.5" r="2.5"/><circle cx="6" cy="17.5" r="2.5"/><path d="M8 8.5 20 18M8 15.5 20 6"/>',
  "palette": '<path d="M12 3a9 9 0 0 0 0 18c1.1 0 1.5-.8 1.5-1.5 0-1.2-1-1.5-1-2.5s.7-1.5 1.5-1.5H16a5 5 0 0 0 5-5c0-4.1-4-7.5-9-7.5Z"/><circle cx="7.5" cy="11" r="1"/><circle cx="10" cy="7" r="1"/><circle cx="15" cy="7.5" r="1"/>',
  "type": '<path d="M5 6.5V4.5h14v2M12 4.5v15M9 19.5h6"/>',
  "split": '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M12 4v16"/>',
  "refresh": '<path d="M20 11a8 8 0 0 0-14.5-4.5L4 8"/><path d="M4 4v4h4"/><path d="M4 13a8 8 0 0 0 14.5 4.5L20 16"/><path d="M20 20v-4h-4"/>',
  "grid-lg": '<rect x="4" y="4" width="7" height="7" rx="2"/><rect x="13" y="4" width="7" height="7" rx="2"/><rect x="4" y="13" width="7" height="7" rx="2"/><rect x="13" y="13" width="7" height="7" rx="2"/>', /* r6 A */
  "grid-sm": '<rect x="3.5" y="3.5" width="4.5" height="4.5" rx="1.2"/><rect x="9.75" y="3.5" width="4.5" height="4.5" rx="1.2"/><rect x="16" y="3.5" width="4.5" height="4.5" rx="1.2"/><rect x="3.5" y="9.75" width="4.5" height="4.5" rx="1.2"/><rect x="9.75" y="9.75" width="4.5" height="4.5" rx="1.2"/><rect x="16" y="9.75" width="4.5" height="4.5" rx="1.2"/><rect x="3.5" y="16" width="4.5" height="4.5" rx="1.2"/><rect x="9.75" y="16" width="4.5" height="4.5" rx="1.2"/><rect x="16" y="16" width="4.5" height="4.5" rx="1.2"/>', /* r6 A */
};
// ic("camera") -> <svg class="ic" ...>; ic("gift", "sm") is the 16px inline size; extra class names (i-sys, i-cp...) go
// in the same string. Fixed width/height attributes keep the layout still while ds.css loads.
export function ic(name, cls = "") {
  const sm = /(^|\s)sm(\s|$)/.test(cls), px = sm ? 16 : 20;
  return `<svg class="ic${cls ? " " + cls : ""}" width="${px}" height="${px}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${ICONS[name] || ICONS.info}</svg>`;
}
// A round muted tile holding an icon (the .v9-cat-ic / .tk-ic look): <span class="ic-tile">
export const icTile = (name, cls = "") => `<span class="ic-tile${cls ? " " + cls : ""}" aria-hidden="true">${ic(name)}</span>`;

// v9 product card (29 Oct 2026), the rep-find pattern: square photo well, brand, title (2 lines), price, then two
// small pills: "QC" (to the QC photos on the find's page, only for finds marked as having them) and a black "Buy"
// (the MyCNBox link; AGENT_SWAP_JS below points it at the visitor's own agent from the app's saved state).
// The card is a <div>: a link cannot hold the two pill links, so the photo and text are one link and the pills two more.
export const QC_ICON = ic("camera");
// Colour badge (round 8, item 28, the rep-find pill): the number of real colour variants of a find, shown as a small dark
// pill with a palette icon over the card photo, only from 2. A variant name counts once (case and spacing ignored); the
// importer's "Standard" placeholder, sizes and quantities are not colours. Same rules as colourCount() in index.html.
const NOT_COLOUR = /^(standard|default|as pictures?|same as pictures?|one ?size|os|eu\d+|[smlx]{1,3}|\d+)$/i;
export function colourCount(p) {
  if (!p.variants) return 0;
  const seen = new Set();
  for (const v of String(p.variants).split("|")) {
    const n = v.split("·")[0].trim().replace(/\s+/g, " ");
    if (!n || NOT_COLOUR.test(n) || /×\s*\d/.test(n)) continue;
    seen.add(n.toLowerCase().replace(/\bgray\b/g, "grey"));
  }
  return seen.size;
}
const PALETTE_SM = ic("palette", "sm");
// The pill markup. icon: the app-style cards (pages.js appCards) pass the app sprite icon so they match index.html byte for byte.
// owner, 9 Nov 2026: "remove this color icon": no colour-count badge on cards (kept as a function so callers stay the same).
// owner, 12 Nov 2026: "add a (recommended) tag on every swaped link": the slot now carries the Recommended pill on a
// partner-swapped find. With an icon argument (pages.js appCards, the app's card markup) it is the app's .rbadge (styled in
// index.html); without, a pill styled inline for the ds.css cards (.ci is position:relative there).
// owner, 15 Nov 2026: "make the recommended a lot more subtle": an icon-only dot on cards (label for screen readers and
// on hover), plain muted text next to the title on the product page.
const REC_DOT = "display:inline-flex;align-items:center;justify-content:center;width:22px;height:22px;border-radius:999px;box-sizing:border-box;" +
  "background:rgba(16,16,16,.5);-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px);box-shadow:inset 0 0 0 1px rgba(255,255,255,.08)";
const REC_TEXT = "display:inline-flex;align-items:center;gap:5px;font:500 12px/1 var(--font,inherit);color:var(--muted,#99A2AB);white-space:nowrap";
const SR = "position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap";
const REC_ICON = `<span style="display:inline-flex;color:#F2C14E;opacity:.85">${ic("award", "sm")}</span>`;
// 24 Nov 2026 (owner): no "Best batch" anywhere; swapped() still marks the friend finds (sorting, partner links).
export const recBadge = (p, app = false, where = "card") => (!swapped(p) || where !== "card" && !app) ? "" : app
  ? `<span class="rbadge" title="Recommended">${ic("award", "sm")}<span>Recommended</span></span>`
  : where === "card"
    ? `<span class="rbadge" title="Recommended" style="position:absolute;top:8px;left:8px;z-index:2;${REC_DOT}">${REC_ICON}<span style="${SR}">Recommended</span></span>`
    : `<span class="rbadge" style="vertical-align:middle;margin-left:10px;${REC_TEXT}">${REC_ICON}Best batch</span>`;
// 18 Nov 2026 (owner): no badge on cards any more ("Best batch" shows only on the product page, recBadge "inline")
export const colourBadge = (p, icon) => "";
// The card's title as the app's cards show it (gridTitle() in index.html): without the brand that sits above it and without
// words we keep out of copy. The full title stays in the photo's alt text.
const GRID_DROP = /(^|\s)(replicas?|reps?|fakes?|1:1)(?=\s|$)/gi;
export function gridTitle(p) {
  let t = String(p.title || ""); const b = String(p.brand || "");
  if (b && t.toLowerCase().indexOf(b.toLowerCase() + " ") === 0) t = t.slice(b.length + 1);
  t = t.replace(GRID_DROP, " ").replace(/\s+/g, " ").trim();
  if (!t) t = String(p.title || "").replace(GRID_DROP, " ").replace(/\s+/g, " ").trim();
  return t ? t.charAt(0).toUpperCase() + t.slice(1) : "";
}
// v10 card (26 Nov 2026, owner: server pages should look like the app): the app's card (index.html #pc-rail-css). A real
// card with a hairline, the photo on its tile, the brand as a small capitals label, the short title, then the price with a
// soft "Buy" pill on one line. The QC camera is a small chip on the photo. The photo and text link fills the card
// (.cl::after), the QC chip and Buy sit above it.
const CAM_SM = ic("camera", "sm");
export function card(p, lazy = true) {
  const src = imgSrc(p), u = productUrl(p), ag = AGENTS[DEFAULT_AGENT];
  return `<div class="c rc"><a class="cl" href="${u}">` +
    `<span class="ci${cutCls(p)}">${src ? `<img src="${esc(thumbSrc(src))}" data-o="${esc(src)}" alt="${esc(p.title)}" width="300" height="300"${lazy ? ' loading="lazy"' : ""} decoding="async" ${IMG_FALLBACK}>` : ""}${colourBadge(p)}</span>` +
    `<span class="cb">${p.brand ? `<span class="cbr">${esc(p.brand)}</span>` : ""}<span class="ct">${esc(gridTitle(p))}</span></span></a>` +
    (p.qc >= 1 ? `<a class="cq" href="${u}#qc" aria-label="QC photos: ${esc(p.title)}">${CAM_SM}</a>` : "") +
    `<span class="ca"><span class="cp">${money(p.cny)}</span>` +
    `<a class="cbuy" href="${esc(ag.build(p))}" data-agent="${DEFAULT_AGENT}" data-pl="${esc(p.platform)}" data-iid="${esc(p.itemId || p.id)}" target="_blank" rel="sponsored nofollow noopener" aria-label="Buy ${esc(p.title)} via ${ag.name}">Buy</a></span></div>`;
}
// The spreadsheet banner (26 Nov 2026, owner: "convert more to the main page"): one calm card at the end of the server
// pages that sends visitors into /spreadsheet, filtered to what they were looking at. q: a search (a brand), cat: a
// category key (Shoes, Outerwear ...), label: the main button. A search field submits to /spreadsheet?q=. No popups.
// sub (28 Nov 2026): a subcategory slug of that category (functions/_lib/subcats.js), picked in the sheet too (?sub=).
// page() adds a plain one to any page without one (and without a guide's own closing panel); the hubs and the product
// page place theirs. SX_CSS is self-contained (only the shared colour tokens), so it works in ds.css pages and the app hubs.
export function sheetCta({ q = "", cat = "", sub = "", label = "", h = "", p = "" } = {}) {
  const href = q ? `/spreadsheet?q=${encodeURIComponent(q)}` : cat ? `/spreadsheet?cat=${encodeURIComponent(cat)}${sub ? `&amp;sub=${encodeURIComponent(sub)}` : ""}` : "/spreadsheet";
  const main = label || (q || cat ? "See them all" : "Browse all finds");
  return `<aside class="sx" aria-label="The spreadsheet"><div class="sx-t"><p class="sx-e">${ic("sheet", "sm")}The spreadsheet</p>` +
    `<h2 class="sx-h">${esc(h || `All ${FINDS_PLUS} finds in one place`)}</h2>` +
    `<p class="sx-p">${esc(p || "Search by brand, filter by price and see buyer QC photos. Every find opens on your agent.")}</p></div>` +
    `<div class="sx-r"><form class="sx-f" action="/spreadsheet" method="get" role="search">${ic("search", "sm")}` +
    `<input name="q" type="search" autocomplete="off" enterkeyhint="search" placeholder="Search ${FINDS_PLUS} finds" aria-label="Search ${FINDS_PLUS} finds">` +
    `<button type="submit" aria-label="Search">${ic("arrow-right", "sm")}</button></form>` +
    `<div class="sx-a"><a class="sx-b" href="${href}">${esc(main)}${ic("arrow-right", "sm")}</a>` +
    `${q || cat ? `<a class="sx-l" href="/spreadsheet">Browse all finds</a>` : ""}</div></div></aside>`;
}
export const SX_CSS = `<style id="sx-css">.sx{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,400px);gap:20px 40px;align-items:center;margin:48px 0 8px;padding:28px 32px;` +
  `border:1px solid var(--line);border-radius:22px;background:var(--surface);color:var(--ink)}` +
  `:root:not([data-theme="dark"]) .sx{border-color:color-mix(in srgb,var(--ink) 15%,transparent);box-shadow:0 1px 2px rgba(0,0,0,.05)}` +
  `@media (prefers-color-scheme:dark){:root:not([data-theme="light"]):not([data-theme="dark"]) .sx{border-color:var(--line);box-shadow:none}}` +
  `.sx .sx-e{display:flex;align-items:center;gap:6px;margin:0 0 8px;font-size:13px;font-weight:500;color:var(--muted)}.sx .sx-e .ic{width:15px;height:15px}` +
  `.sx .sx-h{margin:0;font-size:clamp(22px,1vw + 16px,28px);font-weight:650;line-height:1.15;letter-spacing:-.025em;color:var(--ink);text-wrap:balance}` +
  `.sx .sx-p{margin:8px 0 0;max-width:34rem;font-size:15px;line-height:1.5;color:var(--muted);text-wrap:pretty}` +
  `.sx-f{position:relative;display:flex;align-items:center;height:48px;margin:0;border:1px solid var(--field-line,var(--line-2));border-radius:999px;background:color-mix(in srgb,var(--ink) 3%,var(--surface))}` +
  `.sx-f>.ic{position:absolute;left:16px;width:17px;height:17px;color:var(--muted);pointer-events:none}` +
  `.sx .sx-f input{flex:1;min-width:0;height:100%;margin:0;padding:0 8px 0 42px;border:0;border-radius:999px;background:transparent;box-shadow:none;color:var(--ink);font:inherit;font-size:16px;outline:0;-webkit-appearance:none;appearance:none}` +
  `.sx-f input::placeholder{color:var(--muted)}.sx-f input::-webkit-search-cancel-button{display:none}` +
  `.sx-f:focus-within{border-color:var(--accent,var(--ink));box-shadow:0 0 0 4px color-mix(in srgb,var(--accent,var(--ink)) 18%,transparent)}` +
  `.sx-f button{display:grid;place-items:center;flex:none;width:38px;height:38px;margin-right:4px;padding:0;border:0;border-radius:999px;background:color-mix(in srgb,var(--ink) 10%,transparent);color:var(--ink);cursor:pointer;-webkit-tap-highlight-color:transparent}` +
  `.sx-f button .ic{width:17px;height:17px}` +
  `.sx-a{display:flex;flex-wrap:wrap;align-items:center;gap:8px 18px;margin-top:12px}` +
  `.sx .sx-b{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:44px;padding:0 22px;border-radius:999px;background:var(--fill);color:var(--fill-ink);font-size:15px;font-weight:600;white-space:nowrap;text-decoration:none;-webkit-tap-highlight-color:transparent;transition:opacity .1s linear,transform .12s cubic-bezier(.22,1,.36,1)}` +
  `.sx .sx-b .ic{width:16px;height:16px}` +
  `.sx .sx-l{display:inline-flex;align-items:center;min-height:44px;color:var(--ink);font-size:14.5px;font-weight:500;text-decoration:underline;text-decoration-color:color-mix(in srgb,var(--ink) 30%,transparent);text-underline-offset:3px}` +
  `@media (hover:hover){.sx .sx-b:hover{opacity:.88}.sx .sx-l:hover{text-decoration-color:currentColor}.sx-f button:hover{background:var(--fill);color:var(--fill-ink)}}` +
  `.sx .sx-b:active{transform:scale(.97)}` +
  `@media (max-width:760px){.sx{grid-template-columns:minmax(0,1fr);gap:18px;margin-top:36px;padding:22px 18px;border-radius:18px}.sx-a{flex-direction:column;align-items:stretch;gap:4px}.sx .sx-l{justify-content:center}}` +
  `.hx-app>.sx{box-sizing:border-box;width:calc(100% - 32px);max-width:1232px;margin:56px auto 0}` +
  `@media (prefers-reduced-motion:reduce){.sx .sx-b{transition:none}.sx .sx-b:active{transform:none}}</style>`;
export const grid = (list, eager = 0) => `<div class="g">${list.map((p, i) => card(p, i >= eager)).join("")}</div>`;

export function crumbs(items) {
  const html = `<nav class="bc" aria-label="Breadcrumb">${items.map((it, i) => i < items.length - 1 ? `<a href="${it[1]}">${esc(it[0])}</a><span aria-hidden="true">›</span>` : `<span aria-current="page">${esc(it[0])}</span>`).join("")}</nav>`;
  const data = { "@context": "https://schema.org", "@type": "BreadcrumbList",
    itemListElement: items.map((it, i) => ({ "@type": "ListItem", position: i + 1, name: it[0], item: SITE + it[1] })) };
  return { html, data };
}

export function pager(base, page, pages) {
  if (pages <= 1) return "";
  const u = n => n === 1 ? base : `${base}/${n}`;
  let out = '<nav class="pg" aria-label="Pages">';
  if (page > 1) out += `<a href="${u(page - 1)}" rel="prev">${ic("chevron-left", "sm")}Previous</a>`;
  for (let n = 1; n <= pages; n++) {
    if (n === page) out += `<span aria-current="page">${n}</span>`;
    else if (n === 1 || n === pages || Math.abs(n - page) <= 2) out += `<a href="${u(n)}">${n}</a>`;
    else if (Math.abs(n - page) === 3) out += "<i>…</i>";
  }
  if (page < pages) out += `<a href="${u(page + 1)}" rel="next">Next${ic("chevron-right", "sm")}</a>`;
  return out + "</nav>";
}

// ------------------------------------------------------------------ layout
// Styles live in /ds.css (the design system, see DESIGN.md); bump DS_VER when that file changes so browsers fetch it again.
export const DS_VER = "55";

export const GUIDE_LINKS = [
  ["How to order (video)", "/how-to-order"],
  ["How to buy from Weidian", "/guides/how-to-buy-from-weidian"],
  ["How to read QC photos", "/guides/how-to-qc"],
  ["Rep sizing guide", "/guides/sizing"],
  ["Best shopping agent", "/guides/best-shopping-agent"],
  ["How to buy from Taobao", "/guides/how-to-buy-from-taobao"],
  ["How to buy from 1688", "/guides/how-to-buy-from-1688"],
  ["Oopbuy review: is it legit?", "/guides/oopbuy-review"],
  ["Oopbuy vs KakoBuy", "/guides/oopbuy-vs-kakobuy"],
  ["MyCNBox review", "/guides/mycnbox-review"],
  ["KakoBuy vs MyCNBox", "/guides/kakobuy-vs-mycnbox"],
  ["Shipping lines explained", "/guides/shipping-lines"],
  ["What is a rep spreadsheet?", "/guides/what-is-a-rep-spreadsheet"],
  ["Pandabuy alternatives", "/guides/pandabuy-alternatives"],
  ["Rep terms glossary (GL/RL, W2C…)", "/guides/rep-glossary"],
  ["W2C: how to find any rep", "/guides/how-to-find-reps"],
  ["Oopbuy coupon code (¥3,500)", "/guides/oopbuy-coupon-code"],
  ["MyCNBox coupon code ($500)", "/guides/mycnbox-coupon-code"],
  ["KakoBuy coupon code ($410)", "/guides/kakobuy-coupon-code"],
  ["All agent sign-up bonuses", "/guides/agent-coupons"],
];
// The guides in every footer (28 Oct 2026): the ones with the most Search Console impressions (28 days to 26 Oct: rep
// spreadsheet 3,689, Pandabuy alternatives 3,611, MyCNBox review 2,317, Weidian 2,086, QC 1,221, best agent 746), not the
// first 7 of GUIDE_LINKS, which gave site-wide links to Taobao (153) and 1688 and none to the top three.
export const FOOTER_GUIDES = ["/how-to-order", "/guides/oopbuy-coupon-code", "/guides/what-is-a-rep-spreadsheet", "/guides/pandabuy-alternatives", "/guides/mycnbox-review",
  "/guides/how-to-buy-from-weidian", "/guides/how-to-qc", "/guides/best-shopping-agent"];
export const TOOL_LINKS = [["QC Photo Checker", "/tools/qc-checker"], ["Link Converter", "/tools/link-converter"], ["Shipping Calculator", "/tools/shipping-calculator"], ["Size Estimator", "/tools/size-estimator"], ["Parcel Tracker", "/tools/parcel-tracker"]];

// ------------------------------------------------------------------ v9 tools kit (shared by pages.js and tools9.js)
// Markup helpers for the tool pages (styles: the "v9 tools kit" block in ds.css). One icon set for the homepage
// tool cards (index.html .v9-tool-ic), the tools hub and every tool page.
// Built from ICONS (stroke 1.75 everywhere); the names stay so pages.js and the inline scripts keep working.
export const TK_ICONS = { "qc-checker": ic("camera"), "link-converter": ic("link"), "shipping-calculator": ic("box"), "size-estimator": ic("ruler"), "parcel-tracker": ic("pin") };
// Small UI icons (16 to 20px in the kit). Use with class names from ds.css (.i-cp/.i-ok inside .tk-copy).
export const TK_I = { check: ic("check"), copy: ic("copy"), alert: ic("alert"), x: ic("x"), link: ic("link"), share: ic("share"), ext: ic("ext"),
  right: ic("arrow-right"), prev: ic("chevron-left"), next: ic("chevron-right"), image: ic("image") };
// One line per tool (the homepage v9_tool_*_d strings), for the hub and the "More Free Tools" cards.
export const TOOL_ONE = {
  "qc-checker": "See real buyer photos of any listing.",
  "link-converter": "Turn any seller link into agent buy links.",
  "shipping-calculator": "Ballpark your parcel cost by weight and country.",
  "size-estimator": "Find your size from height, weight and fit.",
  "parcel-tracker": "Spot the carrier and track your parcel.",
};
export const TK_TRUST = { free: "Free", nosign: "No sign-up", local: "Runs in your browser", nostore: "Nothing is stored" };
// <header class="tk-hero">: icon tile (omit slug for the hub), tool name above the h1, lead, trust facts.
export function tkHero({ slug = "", name = "", h1, lead, trust = [] }) {
  return `<header class="tk-hero">${slug && TK_ICONS[slug] ? `<span class="tk-hero-ic">${TK_ICONS[slug]}</span>` : ""}` +
    `<h1>${name ? `<span class="tk-name">${esc(name)}<span class="vh">: </span></span>` : ""}${esc(h1)}</h1><p class="lead">${esc(lead)}</p>` +
    (trust.length ? `<ul class="tk-trust">${trust.map(t => `<li>${TK_I.check}${esc(t)}</li>`).join("")}</ul>` : "") + `</header>`;
}
// "More Free Tools": the 4 other tools as compact cards, then the How to order link.
export function tkRelated(path) {
  return `<h2 class="h-ic">${icTile("grid")}More Free Tools</h2><div class="tk-related">${TOOL_LINKS.filter(([, u]) => u !== path).map(([n, u]) => { const k = u.replace(/^\/tools\//, "");
    return `<a href="${u}"><span class="tk-ic">${TK_ICONS[k] || ""}</span><span><b>${esc(n)}</b><span>${esc(TOOL_ONE[k] || "")}</span></span></a>`; }).join("")}</div>` +
    `<p><a class="more" href="/how-to-order">${ic("play", "sm")}How to order</a></p>`;
}
// A copy button for the kit (TK.copy swaps the icon and label for 1.5 s): <button class="btn sm tk-copy" data-copy="...">
export const tkCopyBtn = (label = "Copy", attrs = "") => `<button type="button" class="btn sm tk-copy"${attrs}>${ic("copy", "i-cp")}${ic("check", "i-ok")}<span class="l">${esc(label)}</span></button>`;
// "How It Works" (icon pass): three icon steps that restate the tool's own text, then that text (the SEO copy, with its
// links) in a <details> right under them. toolShell() and tools9.js toolPage9() both use it.
export const TOOL_HOW = {
  "qc-checker": [["search", "Search or paste a link"], ["camera", "Buyer QC photos"], ["book", "QC guide"]],
  "link-converter": [["link", "Paste any link"], ["hash", "We read the item ID"], ["users", "Pick your agent"]],
  "shipping-calculator": [["globe", "Pick your country"], ["box", "Add items or weight"], ["coins", "See ballpark prices"]],
  "size-estimator": [["ruler", "Height and weight"], ["user", "Pick your fit"], ["tag", "Get your size label"]],
  "parcel-tracker": [["paste", "Paste the number"], ["truck", "Carrier detected"], ["ext", "Open tracking"]],
};
export const icSteps = steps => `<ol class="ic-steps">${steps.map(([n, t]) => `<li>${icTile(n)}<span>${esc(t)}</span></li>`).join("")}</ol>`;
export const more = (label, html) => `<details class="more"><summary>${esc(label)}${ic("chevron-down", "sm")}</summary>${html}</details>`;
export const howItWorks = (slug, about) => `<h2 class="h-ic">${icTile("list")}How It Works</h2>` + (TOOL_HOW[slug] ? icSteps(TOOL_HOW[slug]) + (about ? more("Details", `<div class="prose">${about}</div>`) : "") : `<div class="prose">${about}</div>`);
// The page every tool shares. ui = the tool's card markup + script. about = the SEO text (kept, shown under "How It Works").
// jsonld is passed through unchanged so the structured data stays byte-identical.
export function toolShell({ slug, name, h1, lead, trust = [], ui, about = "", faq = "", title, desc, jsonld = [], wide = false, bc, extra = "" }) {
  const path = "/tools/" + slug;
  // extra (23 Nov 2026): sections of the tool's own data under How It Works (the QC finder's agent table and QC finds).
  const body = `<div class="tk-page${wide ? " wide" : ""}">${bc}${tkHero({ slug, name, h1, lead, trust })}${ui}` +
    `<div class="tk-below">${howItWorks(slug, about)}${extra}${faq}${tkRelated(path)}</div></div>`;
  return page({ title, desc, path, body, jsonld });
}
// Client helpers every tool page inlines once (ES5, no libraries): window.TK.
// TK.esc, TK.copy(text, btn, msg), TK.say(msg), TK.debounce(fn, ms), TK.qs.get(k) / TK.qs.set({k: v}) (replaceState,
// 300 ms debounce), TK.recent(key, max).list/add(item, same)/remove(i)/clear, TK.seg(el, onChange) (roving radiogroup),
// TK.pasteBtn(input, btn), TK.ago(t), TK.store(get|set) on localStorage and TK.sess on sessionStorage (all in try/catch).
export const TK_JS = String.raw`var TK=(function(){var D=document;
function esc(s){return String(s==null?"":s).replace(/[&<>"']/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;"}[c];});}
function say(m){var r=D.getElementById("tk-live");if(!r){r=D.createElement("div");r.id="tk-live";r.className="vh";r.setAttribute("aria-live","polite");D.body.appendChild(r);}r.textContent="";setTimeout(function(){r.textContent=m;},40);}
function copy(t,b,m){function ok(){if(b){var l=b.querySelector(".l");if(l&&!b.getAttribute("data-label"))b.setAttribute("data-label",l.textContent);b.classList.add("ok");if(l)l.textContent="Copied";clearTimeout(b._t);b._t=setTimeout(function(){b.classList.remove("ok");if(l)l.textContent=b.getAttribute("data-label");},1500);}say(m||"Copied");}
function fb(){var a=D.createElement("textarea"),d=false;a.value=t;a.setAttribute("readonly","");a.style.cssText="position:fixed;top:0;left:0;width:1px;height:1px;opacity:0";D.body.appendChild(a);a.select();try{d=D.execCommand("copy");}catch(e){}D.body.removeChild(a);if(d){ok();return;}var x=D.createElement("input");x.readOnly=true;x.value=t;x.className="tk-in tk-copyfb";x.setAttribute("aria-label","Copy this text");x.addEventListener("blur",function(){if(x.parentNode)x.parentNode.removeChild(x);});(b&&b.parentNode?b.parentNode:D.body).insertBefore(x,b?b.nextSibling:null);x.focus();x.select();say("Press Ctrl+C to copy");}
try{if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(t).then(ok,fb);return;}}catch(e){}fb();}
function debounce(f,ms){var h;return function(){var a=arguments,s=this;clearTimeout(h);h=setTimeout(function(){f.apply(s,a);},ms);};}
var pend={},qt;function qget(k){try{return new URLSearchParams(location.search).get(k);}catch(e){return null;}}
function qset(o){for(var k in o)pend[k]=o[k];clearTimeout(qt);qt=setTimeout(function(){try{var u=new URL(location.href);for(var k in pend){if(pend[k]==null||pend[k]==="")u.searchParams.delete(k);else u.searchParams.set(k,pend[k]);}pend={};history.replaceState(history.state,"",u.pathname+(u.search||"")+u.hash);}catch(e){}},300);}
function sget(S,k,d){try{var v=S.getItem(k);return v==null?d:JSON.parse(v);}catch(e){return d;}}function sset(S,k,v){try{if(v==null)S.removeItem(k);else S.setItem(k,JSON.stringify(v));}catch(e){}}
var LS,SS;try{LS=window.localStorage;}catch(e){}try{SS=window.sessionStorage;}catch(e){}
function recent(k,max){max=max||6;function list(){var a=sget(LS,k,[]);return Array.isArray(a)?a:[];}
return{list:list,add:function(it,same){var a=list().filter(function(x){return !same(x,it);});a.unshift(it);sset(LS,k,a.slice(0,max));},remove:function(i){var a=list();a.splice(i,1);sset(LS,k,a);},clear:function(){sset(LS,k,null);}};}
function seg(el,on){var bs=[].slice.call(el.querySelectorAll('[role="radio"]'));function pick(b,fire,focus){bs.forEach(function(x){var c=x===b;x.setAttribute("aria-checked",c?"true":"false");x.tabIndex=c?0:-1;});if(focus)b.focus();if(fire&&on)on(b.getAttribute("data-v"),b);}
bs.forEach(function(b,i){b.addEventListener("click",function(){pick(b,true);});b.addEventListener("keydown",function(e){var j=e.key==="ArrowRight"||e.key==="ArrowDown"?i+1:e.key==="ArrowLeft"||e.key==="ArrowUp"?i-1:e.key==="Home"?0:e.key==="End"?bs.length-1:null;if(j==null)return;e.preventDefault();j=(j+bs.length)%bs.length;pick(bs[j],true,true);});});
var cur=bs.filter(function(b){return b.getAttribute("aria-checked")==="true";})[0]||bs[0];pick(cur,false);
return{get:function(){var c=bs.filter(function(b){return b.getAttribute("aria-checked")==="true";})[0];return c?c.getAttribute("data-v"):"";},set:function(v,fire){var b=bs.filter(function(x){return x.getAttribute("data-v")===String(v);})[0];if(b)pick(b,!!fire);}};}
function pasteBtn(i,b){if(!b)return;try{if(!(navigator.clipboard&&navigator.clipboard.readText))return;}catch(e){return;}b.hidden=false;b.addEventListener("click",function(){navigator.clipboard.readText().then(function(t){t=String(t||"").trim();if(!t){say("Clipboard is empty");return;}i.value=t.slice(0,2000);i.dispatchEvent(new Event("input",{bubbles:true}));i.dispatchEvent(new CustomEvent("tk:paste"));},function(){i.focus();say("Paste with Ctrl+V");});});}
function ago(t){var s=Math.max(0,(Date.now()-t)/1000|0);if(s<60)return"Just now";if(s<3600)return(s/60|0)+" min ago";if(s<86400)return(s/3600|0)+" h ago";var d=s/86400|0;return d===1?"Yesterday":d+" days ago";}
return{esc:esc,say:say,copy:copy,debounce:debounce,qs:{get:qget,set:qset},recent:recent,seg:seg,pasteBtn:pasteBtn,ago:ago,store:{get:function(k,d){return sget(LS,k,d);},set:function(k,v){sset(LS,k,v);}},sess:{get:function(k,d){return sget(SS,k,d);},set:function(k,v){sset(SS,k,v);}}};})();`;

function footer() {
  const { byBrand, brandSlug } = idx();
  const largest = [...brandSlug.keys()].sort((a, b) => byBrand.get(b).length - byBrand.get(a).length).slice(0, FOOTER_LARGEST);
  const searched = FOOTER_BRANDS.filter(b => brandSlug.has(b));
  const topBrands = searched.concat(largest.filter(b => !searched.includes(b))).map(b => [b + " reps", "/brand/" + brandSlug.get(b)]);
  const half = Math.ceil(topBrands.length / 2);
  const FOOT_IC = { "Categories": "grid", "Brands": "tag", "More brands": "tag", "Spreadsheets": "sheet", "Guides": "book", "Tools & best reps": "award", "Puro Classico": "info" };
  const col = (t, links) => `<div><h4>${ic(FOOT_IC[t] || "info", "sm")}${t}</h4>${links.map(([n, u]) => `<a href="${u}">${/ →$/.test(n) ? esc(n.slice(0, -2)) + ic("arrow-right", "sm") : esc(n)}</a>`).join("")}</div>`;
  return `<footer class="f"><div class="w">
<div class="fbar"><a class="logo" href="/" aria-label="Puro Classico home"></a><nav class="flinks" aria-label="Puro Classico"><a href="/discord">${ic("message", "sm")}Discord</a><a href="/about">About</a><a href="/guides/how-we-check">How we check</a><a href="/terms">Terms</a><a href="/privacy">Privacy</a></nav></div>
<details class="fall"><summary>All pages${ic("chevron-down", "sm")}</summary><div class="cols">
${col("Categories", Object.values(CATS).filter(c => c.slug !== "toys").map(c => [c.name, "/category/" + c.slug]))}
${col("Brands", topBrands.slice(0, half))}
${col("More brands", topBrands.slice(half).concat([["All brands →", "/brands"]]))}
${col("Spreadsheets", [["Rep spreadsheet", "/"], ["Oopbuy spreadsheet", "/oopbuy-spreadsheet"], ["MyCNBox spreadsheet", "/mycnbox-spreadsheet"], ["KakoBuy spreadsheet", "/kakobuy-spreadsheet"], ["Litbuy spreadsheet", "/litbuy-spreadsheet"], ["Hipobuy spreadsheet", "/hipobuy-spreadsheet"], ["LoveGoBuy spreadsheet", "/lovegobuy-spreadsheet"], ["Sugargoo spreadsheet", "/sugargoo-spreadsheet"], ["Weidian spreadsheet", "/weidian-spreadsheet"], ["Taobao spreadsheet", "/taobao-spreadsheet"], ["1688 spreadsheet", "/1688-spreadsheet"], ["Old money spreadsheet", "/old-money"], ["Stockholm style spreadsheet", "/stockholm-spreadsheet"], ["Grisch spreadsheet", "/grisch-spreadsheet"], ["QC spreadsheet", "/qc-spreadsheet"], ["CNFans spreadsheet", "/cnfans-spreadsheet"]])}
${col("Guides", FOOTER_GUIDES.map(u => GUIDE_LINKS.find(g => g[1] === u)).filter(Boolean).concat([["All guides →", "/guides"]]))}
${col("Tools & best reps", TOOL_LINKS.concat([["Best reps by model →", "/best"]]))}
${col("Puro Classico", [["Browse all finds", "/"], ["About Puro Classico", "/about"], ["How we check", "/guides/how-we-check"], ["Discord community", "/discord"], ["Terms", "/terms"], ["Privacy", "/privacy"]])}
</div></details><p class="disc">Puro Classico is an independent directory of third-party listings on Weidian, Taobao and 1688. We don't sell, stock or ship any products, and we are not affiliated with, endorsed by or connected to any brand named on this site; brand names are used only to describe listings. Links to shopping agents are affiliate links: we may earn a commission if you order, at no extra cost to you. Prices are shown as listed by the seller and can change.</p><p class="legal">© Puro Classico</p></div></footer>`;
}

// v9 (29 Oct 2026) page scripts. Server pages run no app script, so the few behaviours live here, each in its own try.
// THEME_HEAD runs in <head> before the first paint: the saved choice ("manifest.theme", the app's key) becomes
// data-theme on <html>; anything else is "system" (no attribute, ds.css follows prefers-color-scheme). data-theme-pref
// tells the toggle's icon which of the three it is, and "js" lets ds.css fold the phone nav into the menu button.
// how-to-order.html, privacy.html and terms.html carry copies of THEME_HEAD and PAGE_JS: change them together.
export const THEME_HEAD = `<script>(function(){var d=document.documentElement,t;try{t=localStorage.getItem("manifest.theme")}catch(e){}if(t!=="light"&&t!=="dark"&&t!=="system")t="light";d.setAttribute("data-theme-pref",t);if(t!=="system")d.setAttribute("data-theme",t);d.classList.add("js","js-fade");var f=function(e){var i=e.target;if(i&&i.tagName==="IMG")i.classList.add("is-in")};document.addEventListener("load",f,true);document.addEventListener("error",f,true);try{var k=t==="dark"||(t==="system"&&matchMedia("(prefers-color-scheme: dark)").matches),m=document.querySelector('meta[name="theme-color"]');if(m)m.content=k?"#0A0A0A":"#FFFFFF"}catch(e){}})();</script>`;
// js-fade (round 4): ds.css hides a card photo until it has loaded and fades it in; the capture listeners above mark
// every <img> that loaded (or failed) with .is-in, and PAGE_JS marks the ones that were already complete. No JS, no fade.
// The theme buttons ([data-theme-set], in the globe popover) save "manifest.theme"; an old [data-theme-toggle] button still
// cycles light -> dark -> system. The globe opens its popover (Escape or a tap outside closes it).
export const PAGE_JS = `<script>(function(){var d=document.documentElement;try{var b=document.querySelector("[data-theme-toggle]"),L={system:"System",light:"Light",dark:"Dark"},` +
  `tc=function(){try{var t=d.getAttribute("data-theme-pref"),k=t==="dark"||(t==="system"&&matchMedia("(prefers-color-scheme: dark)").matches),m=document.querySelector('meta[name="theme-color"]');if(m)m.content=k?"#0A0A0A":"#FFFFFF"}catch(e){}},` +
  `lb=function(t){if(b){b.setAttribute("aria-label","Theme: "+L[t]+". Change theme");b.title="Theme: "+L[t]}[].forEach.call(document.querySelectorAll("[data-theme-set]"),function(x){x.setAttribute("aria-pressed",x.getAttribute("data-theme-set")===t?"true":"false")})};lb(d.getAttribute("data-theme-pref")||"light");` +
  `var st=function(t){d.setAttribute("data-theme-pref",t);if(t==="system")d.removeAttribute("data-theme");else d.setAttribute("data-theme",t);try{localStorage.setItem("manifest.theme",t)}catch(e){}lb(t);tc()};` +
  `if(b)b.addEventListener("click",function(){var c=d.getAttribute("data-theme-pref")||"light";st(c==="system"?"light":c==="light"?"dark":"system")});` +
  `document.addEventListener("click",function(e){var x=e.target&&e.target.closest&&e.target.closest("[data-theme-set]");if(x)st(x.getAttribute("data-theme-set"))});` +
  `try{matchMedia("(prefers-color-scheme: dark)").addEventListener("change",tc)}catch(e){}}catch(e){}` +
  /* the globe: a popover with the theme choice and a link to the app's language / currency / agent pickers */
  `try{var gb=document.getElementById("set-btn"),gp=document.getElementById("hprefs");if(gb&&gp){var gs=function(o,f){gp.hidden=!o;gb.setAttribute("aria-expanded",o?"true":"false");if(!o&&f)gb.focus()};` +
  `gb.addEventListener("click",function(){gs(gp.hidden)});document.addEventListener("click",function(e){if(!gp.hidden&&!(e.target.closest&&e.target.closest("#hprefs,#set-btn")))gs(false)});` +
  `document.addEventListener("keydown",function(e){if(e.key==="Escape"&&!gp.hidden)gs(false,true)})}}catch(e){}` +
  /* the MyCNBox pill goes after its first use, as in the app (a real link: removed after the click, not during it) */
  `try{var mc=document.getElementById("pc-mycnbox-btn");if(mc)mc.addEventListener("click",function(){try{localStorage.setItem("pc.mycnbox.cta","1")}catch(e){}setTimeout(function(){if(mc.parentNode)mc.parentNode.removeChild(mc)},0)})}catch(e){}` +
  `try{var tb=document.getElementById("tools-btn"),tm=document.getElementById("tools-menu");if(tb&&tm){var ts=function(o,f){tm.hidden=!o;tb.setAttribute("aria-expanded",o?"true":"false");if(!o&&f)tb.focus()};` +
  `tb.addEventListener("click",function(){ts(tm.hidden)});document.addEventListener("click",function(e){if(!tm.hidden&&!(e.target.closest&&e.target.closest(".tools-nav")))ts(false)});` +
  `document.addEventListener("keydown",function(e){if(e.key==="Escape"&&!tm.hidden)ts(false,true)})}}catch(e){}` +
  `try{var si=document.getElementById("pcs-hi"),kb=document.querySelector(".pcs-kbd");if(kb)kb.textContent=/Mac|iPhone|iPad|iPod/.test(navigator.platform||navigator.userAgent||"")?"\u2318K":"Ctrl K";` +
  `if(si&&si.form)si.form.addEventListener("submit",function(e){if(!si.value.trim()){e.preventDefault();si.focus()}})}catch(e){}` +   /* r6 C: keys and the phone button are SEARCH_BOOT_JS's */
  /* r6 B: disclosure height fallback (item 14, only without ::details-content) and the affiliate label popover (item 17) */
  `try{if(!(window.CSS&&CSS.supports&&CSS.supports("selector(::details-content)"))){var DS="details.v9-more,details.v9-step-d,#seo details.seo-q,.hub-seo details,details.more,details.tk-more,.faq details,details.faq-d",DRM=matchMedia("(prefers-reduced-motion: reduce)");document.addEventListener("click",function(e){var s=e.target&&e.target.closest&&e.target.closest("summary"),d=s&&s.parentElement;if(!d||d.tagName!=="DETAILS"||d.firstElementChild!==s||!d.matches(DS)||DRM.matches||!d.animate)return;e.preventDefault();var h0=d.getBoundingClientRect().height,A=d._pcA,want=A?!d._pcW:!d.open;if(A){A.onfinish=null;A.cancel()}d._pcW=want;d.open=false;var hc=d.getBoundingClientRect().height;d.open=true;var ho=d.getBoundingClientRect().height;d.style.overflow="hidden";d.style.boxSizing="border-box";var a=d.animate({height:[h0+"px",(want?ho:hc)+"px"]},{duration:240,easing:"cubic-bezier(.22,1,.36,1)"});d._pcA=a;if(want)[].forEach.call(d.children,function(c){if(c!==s)try{c.animate({opacity:[0,1]},{duration:220,easing:"ease-out"})}catch(x){}});a.onfinish=function(){d.open=want;d.style.overflow="";d.style.boxSizing="";d._pcA=null}})}}catch(e){}` +
  `try{var AC=null,AH=matchMedia("(hover: hover)"),afp=function(l){var p=l.querySelector(".aff-pop");if(!p)return;l.classList.remove("up");var r=p.getBoundingClientRect(),t=l.getBoundingClientRect().top;if(r.bottom>innerHeight-8&&t>r.height+16)l.classList.add("up")},afs=function(l,o){var b=l&&l.querySelector(".aff-btn");if(!b)return;if(o){if(AC&&AC!==l)afs(AC,false);AC=l;l.classList.remove("shut");l.classList.add("open");afp(l)}else{l.classList.remove("open");if(AC===l)AC=null}b.setAttribute("aria-expanded",o?"true":"false")};document.addEventListener("click",function(e){var b=e.target&&e.target.closest&&e.target.closest(".aff-btn");if(b){var l=b.closest(".aff-lb");e.preventDefault();afs(l,AH.matches?true:!l.classList.contains("open"));return}if(AC&&!AC.contains(e.target))afs(AC,false)});document.addEventListener("mouseover",function(e){if(!AH.matches)return;var l=e.target&&e.target.closest&&e.target.closest(".aff-lb");if(l&&!l.classList.contains("open")&&!l.classList.contains("shut"))afs(l,true)});document.addEventListener("mouseout",function(e){if(!AH.matches)return;var l=e.target&&e.target.closest&&e.target.closest(".aff-lb");if(l&&!l.contains(e.relatedTarget)){l.classList.remove("shut");if(!l.contains(document.activeElement))afs(l,false)}});document.addEventListener("focusin",function(e){var b=e.target&&e.target.closest&&e.target.closest(".aff-btn");if(b&&b.matches(":focus-visible"))afs(b.closest(".aff-lb"),true)});document.addEventListener("focusout",function(e){var b=e.target&&e.target.closest&&e.target.closest(".aff-btn");if(b){var l=b.closest(".aff-lb");if(!l.matches(":hover"))afs(l,false)}});document.addEventListener("keydown",function(e){if(e.key==="Escape"&&AC){var l=AC;e.stopPropagation();afs(l,false);l.classList.add("shut")}},true)}catch(e){}` +
  `try{[].forEach.call(document.images,function(i){if(i.complete)i.classList.add("is-in")})}catch(e){}})();</script>`;
// The card "Buy" pills open the default agent; a visitor who picked another agent in the app (manifest.state.agent) gets
// that agent's link instead. The link formats and codes are the same as AGENTS above and the link converter's.
const AGENT_SWAP_JS = `<script>(function(){try{var a=String((JSON.parse(localStorage.getItem("manifest.state")||"{}")||{}).agent||"").replace(/[^a-z0-9]/g,"");` +
  `if(a==="${OLD_DEFAULT}"&&localStorage.getItem("pc.agent.picked")!=="1")a="";if(!a||a==="${DEFAULT_AGENT}")return;` +
  `var o=function(p,i){return p==="taobao"?"https://item.taobao.com/item.htm?id="+i:p==="1688"?"https://detail.1688.com/offer/"+i+".html":"https://weidian.com/item.html?itemID="+i},` +
  `B={mycnbox:["MyCNBox",function(p,i){return "https://mycnbox.com/goodsDetail?mallType="+p+"&itemId="+i+"&referId=${REFS.mycnbox}"}],kakobuy:["KakoBuy",function(p,i){return "https://kakobuy.com/item/details?url="+encodeURIComponent(o(p,i))+"&affcode=${REFS.kakobuy}"}],oopbuy:["Oopbuy",function(p,i){return "https://oopbuy.com/product/"+p+"/"+i+"?inviteCode=${REFS.oopbuy}"}],` +
  `lovegobuy:["LoveGoBuy",function(p,i){return "https://www.lovegobuy.com/product?platform="+p+"&id="+i+"&invite_code=${REFS.lovegobuy}"}],sugargoo:["Sugargoo",function(p,i){return "https://www.sugargoo.com/#/home/productDetail?productLink="+encodeURIComponent(o(p,i))+"&memberId=${REFS.sugargoo}"}],` +
  `litbuy:["Litbuy",function(p,i){return "https://www.litbuy.com/product/"+p+"/"+i+"?inviteCode=${REFS.litbuy}"}],joyagoo:["Joyagoo",function(p,i){return "https://joyagoo.com/product?id="+i+"&platform="+({taobao:"TAOBAO","1688":"ALI_1688"}[p]||"WEIDIAN")+"&ref=${REFS.joyagoo}"}],` +
  `hipobuy:["Hipobuy",function(p,i){return "https://hipobuy.com/product/"+p+"/"+i+"?inviteCode=${REFS.hipobuy}"}],boonbuy:["Boonbuy",function(p,i){return "https://boonbuy.com/product/"+p+"/"+i+"?inviteCode=${REFS.boonbuy}"}],usfans:["USFans",function(p,i){return "https://www.usfans.com/product/"+({taobao:2,"1688":1}[p]||3)+"/"+i+"?ref=${REFS.usfans}"}],` +
  `gtbuy:["GTBuy",function(p,i){return "https://www.gtbuy.com/product/"+({taobao:1,"1688":0}[p]!=null?{taobao:1,"1688":0}[p]:2)+"/"+i+"?inviteCode=${REFS.gtbuy}"}],superbuy:["Superbuy",function(p,i){return "https://www.superbuy.com/en/page/buy?from=search-input&url="+encodeURIComponent(o(p,i))+"&partnercode=${REFS.superbuy}"}],` +
  `itaobuy:["iTaoBuy",function(p,i){return "https://www.itaobuy.com/product-detail?url="+encodeURIComponent(o(p,i))+"&inviteCode=${REFS.itaobuy}"}],cssbuy:["CSSBuy",function(){return "${CSSBUY_REG}"}],` +
  `fishgoo:["Fishgoo",function(p,i){return "https://www.fishgoo.com/#/product?productLink="+encodeURIComponent(o(p,i))+"&memberId=${REFS.fishgoo}"}],hubbuy:["Hubbuy",function(p,i){return "https://www.hubbuy.com/product/"+({taobao:1,"1688":0}[p]!=null?{taobao:1,"1688":0}[p]:2)+"/"+i+"?inviteCode=${REFS.hubbuy}"}],` +
  `bbdbuy:["BBDBuy",function(p,i){return "https://www.bbdbuyeu.com/goods/"+({taobao:"TAOBAO","1688":"1688"}[p]||"WEIDIAN")+"/"+i+"?inviteCode=${REFS.bbdbuy}"}]}[a];if(!B)return;` +
  `[].forEach.call(document.querySelectorAll("a.cbuy[data-iid]"),function(l){l.href=B[1](l.getAttribute("data-pl"),l.getAttribute("data-iid"));l.setAttribute("data-agent",a);l.setAttribute("aria-label",(l.getAttribute("aria-label")||"").replace(/ via [A-Za-z]+$/," via "+B[0]))})}catch(e){}})();</script>`;
const ICON_GLOBE = ic("globe");
export const NAV = [["/", "Finds"], ["/brands", "Brands"], ["/tools", "Tools"], ["/guides", "Guides"], ["/how-to-order", "How to Order"]];
// The section a path belongs to (round 4, 29 Oct 2026). index.html mirrors it: the homepage markup marks Finds, and
// _middleware.js hubApp() moves aria-current to navKey(spec.path) on the app hubs, so no page marks nothing by accident.
export function navKey(path = "") {
  const p = String(path || "/").replace(/[?#].*$/, "") || "/";
  if (p === "/feed" || p.startsWith("/feed/")) return "swipe";
  if (p === "/brands" || p.startsWith("/brand/")) return "brands";
  if (p === "/tools" || p.startsWith("/tools/")) return "tools";
  if (p === "/guides" || p.startsWith("/guides/")) return "guides";
  if (p === "/how-to-order") return "how";
  if (p === "/" || p.startsWith("/category/") || /^\/[^/]*-spreadsheet/.test(p) || p.startsWith("/old-money") || p === "/best" || p.startsWith("/best/") || p.startsWith("/product/")) return "finds";
  return "";
}
const NAV_KEY = { "/": "finds", "/feed": "swipe", "/brands": "brands", "/tools": "tools", "/guides": "guides", "/how-to-order": "how" };
// The header search shell (the app's #pcs-hd has the same markup and sizes). Server pages have no catalogue: the form
// is a plain GET to /?q=..., and the button, Cmd/Ctrl+K and "/" focus the field when it shows, else open /?s=1 (PAGE_JS).
// The placeholder carries the app's count (index.html numbers(): the catalogue rounded down to the hundred, "9,200+"), so the
// field reads the same on both sides of a page change.
const FINDS_N = FINDS_PLUS;   // the header search placeholder: same rounding as every other finds count (liveCopy above)
const SEARCH_SHELL = `<div class="pcs-hd" id="pcs-hd"><form class="pcs-hf" action="/" method="get" role="search">${ic("search", "sm")}` +
  `<input class="pcs-hi" id="pcs-hi" name="q" type="search" placeholder="Search ${FINDS_N} finds" aria-label="Search finds" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false" enterkeyhint="search">` +
  `<kbd class="pcs-kbd" aria-hidden="true">\u2318K</kbd></form><button class="pcs-hb" id="pcs-hb" type="button" aria-label="Search finds">${ic("search")}</button></div>`;
// r6 GROUP C: the header search on server pages (item 10). Page load adds only this; the first search intent (focus,
// hover or touch on #pcs-hd, Cmd/Ctrl+K, "/", the phone button, ?s=1) loads /pcs.css, /search-index.json and /pcs.js once.
// It also owns those keys and the button (capture phase), falling back to the old focus-or-/?s=1 when pcs.js fails.
// GENERATED by V/r6/tools/gen_boot.py (hashes of pcs.js / pcs.css); the static pages carry the same <script id="pcs-boot">.
const SEARCH_BOOT_JS = `<script id="pcs-boot" data-v="${BUILT}">(function(){var w=window,d=document,B=w.PCS_BOOT=w.PCS_BOOT||{},hd=d.getElementById("pcs-hd"),si=d.getElementById("pcs-hi"),hb=d.getElementById("pcs-hb"),me=d.getElementById("pcs-boot"),v=me&&me.getAttribute("data-v"),bt=0;if(!hd||w.PCS)return;function ld(){if(B.go)return;B.go=1;B.css=new Promise(function(r){var l=d.createElement("link");l.rel="stylesheet";l.href="/pcs.css?v=0cc49aee";l.onload=l.onerror=function(){r()};d.head.appendChild(l)});B.idx=w.fetch?fetch("/search-index.json"+(v?"?v="+encodeURIComponent(v):"")).then(function(r){if(!r.ok)throw 0;return r.json()}):Promise.reject(0);B.idx.catch(function(){});var s=d.createElement("script");s.src="/pcs.js?v=dcf9295d";s.async=true;s.onerror=function(){B.fail=1;un();var x=B.want;B.want=null;if(x)old()};d.head.appendChild(s)}function un(){clearTimeout(bt);bt=0;if(hb)hb.classList.remove("is-busy")}B.onready=un;function vis(){return si&&si.offsetParent&&si.getClientRects().length}function old(){if(vis()){si.focus();try{si.select()}catch(e){}}else location.href="/?s=1"}function want(f){if(w.PCS&&w.PCS.ready){w.PCS.open(f);return}if(vis()){si.focus();ld();return}if(B.fail){old();return}B.want={from:f};ld();if(hb&&!bt)bt=setTimeout(function(){hb.classList.add("is-busy")},200)}w.addEventListener("keydown",function(e){if(e.isComposing)return;var t=e.target,ty=t&&(t.isContentEditable||/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName||""));if((e.key==="k"||e.key==="K")&&(e.metaKey||e.ctrlKey)&&!e.altKey||e.key==="/"&&!ty&&!e.metaKey&&!e.ctrlKey&&!e.altKey){e.preventDefault();e.stopImmediatePropagation();want(d.activeElement)}},true);w.addEventListener("click",function(e){if(hb&&e.target.closest&&e.target.closest("#pcs-hb")){e.preventDefault();e.stopImmediatePropagation();want(hb)}},true);hd.addEventListener("focusin",ld);hd.addEventListener("pointerenter",ld);hd.addEventListener("touchstart",ld,{passive:true});if(/[?&]s=1(&|$)/.test(location.search))ld()})();</script>`;
// The header every server page shares (the static pages carry a copy). `path` marks the current section. It is the app's
// header (index.html .masthead), item for item and pixel for pixel (5 Nov 2026, "the menu doesn't stay the same"): logo,
// Finds, Swipe, Brands, Tools (+ chevron), Guides, How to Order, the search shell, then the MyCNBox pill, Sign in and the
// globe. Under 1100px the links fold into the Tools menu (its .nl-mob rows), as in the app. Sign in and the language /
// currency / agent pickers live in the app, so here they are links to /?signin=1 and /?prefs=1; the globe popover holds
// the theme choice (Light / Dark / System, the app's "manifest.theme" key) like the app's. HEADER_JS (in PAGE_JS) hides the
// MyCNBox pill once it was used (the app's "pc.mycnbox.cta" key) and shows "@name" for a signed-in visitor.
// Before the first paint, like the app: no MyCNBox pill once it was used, "@name" for a signed-in visitor (supabase-js
// keeps the session under sb-<project>-auth-token; the app's sign-in button shows the part of the e-mail before the @).
const CTA_GONE_JS = ``;
const AUTH_NAME_JS = `<script>try{var _s=JSON.parse(localStorage.getItem("sb-uptpghuduqjqmrxwatbm-auth-token")||"null"),_u=_s&&(_s.user||(_s.currentSession&&_s.currentSession.user)),_e=_u&&_u.email;if(_e){var _a=document.getElementById("auth-btn");_a.textContent="@"+String(_e).split("@")[0];_a.setAttribute("data-in","1");_a.href="/"}}catch(e){}</script>`;
export function header(path = "") {
  const on = navKey(path), cur = u => NAV_KEY[u] === on ? ' aria-current="page"' : "";
  const mob = NAV.filter(([u]) => u !== "/tools").map(([u, t]) => `<a class="nl-mob" href="${u}"${cur(u)}>${t}</a>`).join("");
  const items = NAV.map(([u, t]) => u === "/tools"
    ? `<div class="tools-nav"><a href="/tools"${cur(u)}>${t}</a><button class="tools-btn" id="tools-btn" type="button" aria-expanded="false" aria-haspopup="true" aria-controls="tools-menu" aria-label="Menu"><span class="tb-l">Menu</span>${ic("chevron-down", "sm")}</button>` +
      // phones (owner, 1 Dec 2026, "Rename to Menu"): the button says Menu and the main pages come first, then the tools
      `<div class="tools-menu" id="tools-menu" hidden>${mob}<div class="tools-sep nl-mob" aria-hidden="true"></div>${TOOL_LINKS.concat([["All tools", "/tools"]]).map(([n, l]) => `<a href="${l}">${esc(n)}</a>`).join("")}</div></div>`
    : `<a href="${u}"${cur(u)}>${t}</a>`).join("");
  return `<header class="h"><div class="w"><a href="/" aria-label="Puro Classico home"><span class="logo" role="img" aria-label="Puro Classico"></span></a>
<nav id="pc-nav" aria-label="Main">${items}<span class="nl-pill" aria-hidden="true"></span></nav>
${SEARCH_SHELL}<div class="hr">${CTA_GONE_JS}` +
    `<a class="hauth" id="auth-btn" href="/?signin=1">Sign in</a>${AUTH_NAME_JS}` +
    `<button class="ibtn hset" id="set-btn" type="button" aria-expanded="false" aria-haspopup="true" aria-controls="hprefs" aria-label="Theme, language, currency and agent" title="Theme, language, currency and agent">${ICON_GLOBE}</button>` +
    `<div class="hprefs" id="hprefs" hidden><div class="hseg" role="group" aria-label="Theme"><button type="button" data-theme-set="light" aria-pressed="false">Light</button><button type="button" data-theme-set="dark" aria-pressed="false">Dark</button><button type="button" data-theme-set="system" aria-pressed="false">System</button></div>` +
    `<a class="hprefs-l" href="/?prefs=1">Language, currency and agent</a></div></div></div></header>`;
}

// The year in our own page titles (1 Dec 2026): the templates say 2026 ("Oopbuy Spreadsheet 2026", "agent in 2026"); from
// 26 December they name the coming year, and so every year (447 titles said 2026; they carry about 80% of the Buy taps
// from Google). yearRoll() only goes on our titles, descriptions, h1 and breadcrumbs, never on a find's own title ("Adidas
// World Cup 2026 Jersey"), and a date ("9 November 2026", "2026-11-30") always stays. globalThis.__PC_NOW: a test clock.
export function titleYear(now = globalThis.__PC_NOW || Date.now()) {
  const d = new Date(now), y = d.getUTCFullYear();
  return d.getUTCMonth() === 11 && d.getUTCDate() >= 26 ? y + 1 : y;
}
const ROLL_MON = /(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+$/;
export function yearRoll(s) {
  if (!s || typeof s !== "string" || s.indexOf("2026") < 0) return s;
  const y = titleYear();
  if (y <= 2026) return s;
  return s.replace(/\b2026\b(?!-\d)/g, (m, off) => ROLL_MON.test(s.slice(Math.max(0, off - 12), off)) || /\d-$/.test(s.slice(0, off)) ? m : String(y));
}
// structured data: the page's own name and headline, and the breadcrumb names (never an ItemList of finds)
const rollLd = o => {
  if (!o || typeof o !== "object" || Array.isArray(o)) return o;
  const t = o["@type"];
  if (t === "BreadcrumbList" && Array.isArray(o.itemListElement)) return { ...o, itemListElement: o.itemListElement.map(it => it && it.name ? { ...it, name: yearRoll(it.name) } : it) };
  if (/^(Article|TechArticle|BlogPosting|WebPage|CollectionPage|HowTo)$/.test(t)) {
    const r = { ...o };
    for (const k of ["headline", "name", "description"]) if (typeof r[k] === "string") r[k] = yearRoll(r[k]);
    return r;
  }
  return o;
};

export function page({ title, desc, path, body, jsonld = [], robots = "index,follow,max-image-preview:large", image, status = 200, extraHead = "", ogType = "website", roll = true }) {   // ogType: "article" on guides (25 Nov 2026)
  const url = SITE + path;
  // our own titles name the coming year from 26 December (yearRoll above); a find's page (roll: false) keeps its title
  if (roll && titleYear() > 2026) {
    title = yearRoll(title); desc = yearRoll(desc); jsonld = jsonld.map(rollLd);
    body = body.replace(/(<h1\b[^>]*>)([\s\S]*?)(<\/h1>)/, (m, a, t, c) => a + yearRoll(t) + c)
      .replace(/(<span aria-current="page">)([^<]*)/, (m, a, t) => a + yearRoll(t));
  }
  // the spreadsheet banner (sheetCta above): a plain one at the end of any page that has none, except a guide, whose own
  // closing panel already sends readers to the spreadsheet, and error pages
  if (status === 200 && body.indexOf('class="sx"') < 0 && body.indexOf('class="ga-end"') < 0) body += sheetCta();
  if (body.indexOf('class="sx"') >= 0 && extraHead.indexOf('id="sx-css"') < 0) extraHead += SX_CSS;
  if (title.length > 60) title = title.replace(/ [·|] Puro Classico$/, "");   // Google shows about 60 characters, and prints the site name above every result anyway
  const img = image || SITE + "/og-2.png";   // og-2: without "replica" (copy rule, 5 Dec 2026)
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<meta name="robots" content="${robots}">
${status === 200 ? `<link rel="canonical" href="${esc(url)}">` : ""}
<meta property="og:type" content="${ogType}"><meta property="og:site_name" content="Puro Classico">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${esc(url)}"><meta property="og:image" content="${esc(img)}">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${esc(title)}"><meta name="twitter:description" content="${esc(desc)}"><meta name="twitter:image" content="${esc(img)}">
<meta name="theme-color" content="#FFFFFF"><link rel="icon" type="image/png" href="/favicon.png?v=4">
<link rel="manifest" href="/manifest.webmanifest"><link rel="apple-touch-icon" href="/img/pwa/apple-touch-icon.png?v=4">
${THEME_HEAD}
<link rel="preload" href="/fonts/inter-latin.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/ds.css?v=${DS_VER}">
<link rel="preload" href="/img/wordmark.webp?v=1" as="image" type="image/webp" fetchpriority="high" crossorigin>
${jsonld.map(ld).join("\n")}
${extraHead}
</head>
<body>
<a class="skip-link" href="#main">Skip to content</a>
${header(path)}
<main id="main"><div class="w">
${body}
</div></main>
${footer()}
${PAGE_JS}${SEARCH_BOOT_JS}${body.indexOf('class="cbuy"') >= 0 ? AGENT_SWAP_JS : ""}${CUR_JS}
<script src="/buy1.js?v=5" defer></script>
<script src="/track.js?v=9" defer></script>
<script src="/feedback.js?v=3" defer></script>
<script id="pc-chat-boot">try{if(!matchMedia("(max-width: 820px), (hover: none) and (pointer: coarse)").matches){var _cs=document.createElement("script");_cs.src="/chat.js?v=12";_cs.defer=true;document.body.appendChild(_cs);}}catch(e){}</script>
</body>
</html>`;
  return new Response(liveCopy(html), { status, headers: { "content-type": "text/html; charset=utf-8",
    "cache-control": status === 200 ? "public, max-age=300, s-maxage=3600" : "public, max-age=60" } });
}

export function notFound(path) {
  const { all } = idx();
  const body = `<h1>Page not found</h1><p class="lead">That page doesn't exist (or the find was removed). Try one of these instead.</p>
<div class="chips"><a href="/spreadsheet">Browse all finds</a><a href="/brands">All brands</a><a href="/category/sneakers">Sneakers</a><a href="/category/jackets">Jackets</a><a href="/old-money">Old money</a><a href="/how-to-order">How to order</a></div>
<h2>Popular right now</h2>${grid(all.slice(0, 12))}`;
  return page({ title: "Page not found · Puro Classico", desc: "This page doesn't exist.", path, body, robots: "noindex,follow", status: 404 });
}
