// Fast checks without a browser: the extension's agent table, default agent, link reader and price reader against
// the site's own sources (site.js, index.html). Usage: node tests/unit.js
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const { siteAgents, appAgents } = require("./expected");

const SRC = path.join(__dirname, "..", "src");
const box = { encodeURIComponent, decodeURIComponent, URL, URLSearchParams, Intl, console };
box.self = box;
vm.createContext(box);
for (const f of ["config/sites.js", "config/agents.js", "config/rates.js", "lib/core.js"]) vm.runInContext(fs.readFileSync(path.join(SRC, f), "utf8"), box, { filename: f });
const A = box.HH_AGENTS, HH = box.HH;
const SITE = siteAgents(), APP = appAgents();

const results = [];
function check(name, ok, detail) { results.push({ name, ok: !!ok, detail }); console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? "  | " + detail : ""}`); }
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// ----- agents: order, default, codes and every link builder, against site.js and index.html
check("agent order = site.js AGENT_ORDER", same(A.ORDER, SITE.AGENT_ORDER), A.ORDER.slice(0, 7).join(","));
check("agent order = index.html AGENT_ORDER", same(A.ORDER, APP.AGENT_ORDER));
check("default agent is Oopbuy, as site.js and index.html", A.DEFAULT === "oopbuy" && A.DEFAULT === SITE.DEFAULT_AGENT && A.DEFAULT === APP.DEFAULT_AGENT,
  `${A.DEFAULT} / ${SITE.DEFAULT_AGENT} / ${APP.DEFAULT_AGENT}`);
check("settings default agent is the default agent", HH.DEFAULTS.agent === "oopbuy" && HH.normalize({}).agent === "oopbuy" && HH.normalize({ agent: "nope" }).agent === "oopbuy");
check("a saved pick is kept (MyCNBox stays MyCNBox)", HH.normalize({ agent: "mycnbox" }).agent === "mycnbox");
check("invite codes = site.js REFS", same(sortObj(A.REFS), sortObj(SITE.REFS)));
check("invite codes = index.html AGENT_REFS", same(sortObj(A.REFS), sortObj(APP.REFS)));
check("every site agent is supported, none extra", same(Object.keys(A.AGENTS).sort(), Object.keys(SITE.AGENTS).sort()) && same(Object.keys(A.AGENTS).sort(), Object.keys(APP.AGENTS).sort()),
  `${Object.keys(A.AGENTS).length} agents`);
check("agent names = site", Object.keys(A.AGENTS).every(k => A.AGENTS[k].name === SITE.AGENTS[k].name && A.AGENTS[k].name === APP.AGENTS[k].name));
const IDS = { weidian: ["7663734281", "4377868868"], taobao: ["1001850548644", "760438413422"], "1688": ["943758051124", "1000220367211"] };
let n = 0; const bad = [];
for (const k of A.ORDER) for (const pl of Object.keys(IDS)) for (const id of IDS[pl]) {
  n++;
  const mine = A.link(k, { platform: pl, id }), s = SITE.AGENTS[k].build({ platform: pl, id }), app = APP.AGENTS[k].build({ platform: pl, id });
  if (mine !== s || mine !== app) bad.push(`${k}/${pl}/${id}: ${mine} | site ${s} | app ${app}`);
}
check(`link builders = site.js and index.html (${n} links: 17 agents x 3 marketplaces x 2 items)`, !bad.length, bad.slice(0, 3).join(" ; "));
check("Oopbuy link for a Weidian item", A.link("oopbuy", { platform: "weidian", id: "7663734281" }) === "https://oopbuy.com/product/weidian/7663734281?inviteCode=LHQC0OS8O");
check("links need a real item (no link for a bad id or marketplace)", A.link("oopbuy", { platform: "weidian", id: "12a" }) === "" && A.link("oopbuy", { platform: "amazon", id: "7663734281" }) === "");

// ----- no new-user offers and no invite code on show (v1.2): the code is only inside the links a person clicks
const rd = f => fs.readFileSync(path.join(SRC, f), "utf8");
const PAGES = ["popup/popup.html", "popup/popup.js", "options/options.html", "options/options.js"].map(rd).join("\n");
check("no offer table, no offer settings", !A.OFFERS && !A.offer && !HH.offerFor && !("offers" in HH.DEFAULTS) && !("offers" in HH.normalize({ offers: true })));
check("the popup and settings show no sign-up offer, invite code or site name", !/New to |coupon|invite code\b|Puro Classico|See it on/i.test(PAGES) && !Object.values(A.REFS).some(c => PAGES.includes(c)));
check("the page panel shows no sign-up offer or site name", !/New to |See it on|Puro Classico|drawOffer/.test(rd("content/content.js")));
check("QC lookups: stored photos first (cached=1), a live lookup allowed (live=1), and they say they come from the extension",
  box.HH_SITES.every(x => /[?&]cached=1(?:&|$)/.test(x.qc) && /[?&]live=1(?:&|$)/.test(x.qc)) && /"x-haul-helper": chrome\.runtime\.getManifest\(\)\.version/.test(rd("background.js")) && /QC_WAIT, QC_HEADERS/.test(rd("background.js")));
check("the commission note is in the popup and the settings page", ["popup/popup.html", "options/options.html"].every(f => /Agent links include invite codes\. We may earn a commission at no cost to you\./.test(fs.readFileSync(path.join(SRC, f), "utf8"))));

// ----- the link reader (popup)
const D = [
  ["Weidian link", "https://weidian.com/item.html?itemID=7663734281", "weidian", "7663734281"],
  ["Weidian mobile link", "https://weidian.com/item.html?itemID=7663734281&spider_token=1", "weidian", "7663734281"],
  ["Taobao link", "https://item.taobao.com/item.htm?spm=a1z10.1-c.w4004.2&id=760438413422&ns=1", "taobao", "760438413422"],
  ["Tmall link", "https://detail.tmall.com/item.htm?id=760438413422&skuId=5133", "taobao", "760438413422"],
  ["1688 link", "https://detail.1688.com/offer/943758051124.html?spm=a2615", "1688", "943758051124"],
  ["share text", "【淘宝】https://item.taobao.com/item.htm?id=760438413422 「Ralph Lauren」", "taobao", "760438413422"],
  ["bare Weidian id", "7663734281", "weidian", "7663734281"],
  ["Oopbuy link", "https://oopbuy.com/product/1688/943758051124?inviteCode=x", "1688", "943758051124"],
  ["KakoBuy link", "https://www.kakobuy.com/item/details?url=https%3A%2F%2Fweidian.com%2Fitem.html%3FitemID%3D7663734281&affcode=x", "weidian", "7663734281"],
  ["USFans 1688 link", "https://www.usfans.com/product/1/943758051124", "1688", "943758051124"],
  ["Joyagoo link", "https://joyagoo.com/product?id=1001850548644&platform=TAOBAO", "taobao", "1001850548644"],
  ["site find link", "https://www.puroclassico.com/product/7663734281", "weidian", "7663734281"],
];
for (const [name, text, pl, id] of D) { const r = HH.detectInput(text); check(`reader: ${name}`, r.platform === pl && r.id === id, `${r.platform} ${r.id}`); }
check("reader: share short link, shop link and junk are told apart", HH.detectInput("https://m.tb.cn/h.5Xyz").short && HH.detectInput("https://shop1234567.v.weidian.com/?userid=1234567").shop && HH.detectInput("hello").none);

// ----- prices
const P = HH.parsePrices("¥128 - 256, shipping ￥10.00, CN¥1,288 and 45.00元 or CNY 30");
check("prices: ranges, full-width yen, CN¥, 元 and CNY", same(P.map(p => [p.lo, p.hi]), [[128, 256], [10, null], [1288, null], [45, null], [30, null]]), JSON.stringify(P.map(p => [p.lo, p.hi])));
check("prices: converted with the built-in rates", HH.convert({ lo: 1200 }, box.HH_RATES_FALLBACK.rates.USD, "USD") === "$180.07", HH.convert({ lo: 1200 }, box.HH_RATES_FALLBACK.rates.USD, "USD"));
check("built-in rates cover every currency, dated", HH.CURRENCIES.every(c => box.HH_RATES_FALLBACK.rates[c] > 0) && /^\d{4}-\d\d-\d\d$/.test(box.HH_RATES_FALLBACK.date), box.HH_RATES_FALLBACK.date);

// ----- manifest
const M = JSON.parse(fs.readFileSync(path.join(SRC, "manifest.json"), "utf8"));
check("manifest: version 1.4.0, storage only, two hosts", M.version === "1.4.0" && same(M.permissions, ["storage"]) && same(M.host_permissions, ["https://www.puroclassico.com/*", "https://open.er-api.com/*"]));
const matches = M.content_scripts[0].matches;
check("manifest: content script on the marketplaces and every agent site", ["weidian.com", "taobao.com", "tmall.com", "tmall.hk", "1688.com"].concat(A.ORDER.flatMap(k => A.AGENTS[k].hosts)).every(d => matches.includes(`*://*.${d}/*`)),
  `${matches.length} patterns`);

function sortObj(o) { return Object.keys(o).sort().reduce((a, k) => (a[k] = o[k], a), {}); }
const failed = results.filter(r => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} passed`);
process.exit(failed.length ? 1 : 0);
