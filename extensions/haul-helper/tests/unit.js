// Fast checks without a browser: the extension's agent table, default agent, offers, link reader and price reader against
// the site's own sources (site.js, index.html, buy1.js). Usage: node tests/unit.js
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const { siteAgents, appAgents, buy1Offers } = require("./expected");

const SRC = path.join(__dirname, "..", "src");
const box = { encodeURIComponent, decodeURIComponent, URL, URLSearchParams, Intl, console };
box.self = box;
vm.createContext(box);
for (const f of ["config/sites.js", "config/agents.js", "config/rates.js", "lib/core.js"]) vm.runInContext(fs.readFileSync(path.join(SRC, f), "utf8"), box, { filename: f });
const A = box.HH_AGENTS, HH = box.HH;
const SITE = siteAgents(), APP = appAgents(), B1 = buy1Offers();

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

// ----- new-user offers: buy1.js table A, and site.js SIGNUP for the agents it lists
const offBad = [];
for (const k of Object.keys(B1)) {
  const [name, url, line, offer, code, more] = B1[k], o = A.offer(k);
  if (!o || o.name !== name || o.url !== url || o.line !== line || o.offer !== offer || o.code !== code || o.more !== (more || "")) offBad.push(k);
}
check(`offers = buy1.js table A (${Object.keys(B1).length} agents)`, !offBad.length && same(Object.keys(A.OFFERS).sort(), Object.keys(B1).sort()), offBad.join(","));
const sgBad = Object.keys(SITE.SIGNUP || {}).filter(k => { const o = A.offer(k), s = SITE.SIGNUP[k]; return !o || o.url !== s.url || o.code !== s.code || o.offer !== s.offer; });
check("offers = site.js SIGNUP (Oopbuy, MyCNBox, KakoBuy)", Object.keys(SITE.SIGNUP || {}).length >= 3 && !sgBad.length, sgBad.join(","));
const oo = A.offer("oopbuy");
check('Oopbuy offer reads "New to Oopbuy? Up to ¥3,500 in coupons" with its sign-up link', oo && `New to ${oo.name}? ${oo.short}` === "New to Oopbuy? Up to ¥3,500 in coupons"
  && oo.url === "https://oopbuy.com/register?inviteCode=LHQC0OS8O" && oo.code === "LHQC0OS8O", oo && `${oo.short} | ${oo.url}`);
check("no offer for an agent without one", A.offer("cssbuy") === null && A.offer("boonbuy") === null);
check("offer shows until used, then not again; switch turns it off", HH.offerFor(HH.normalize({})) && HH.offerFor(HH.normalize({})).id === "oopbuy"
  && HH.offerFor(HH.normalize({ offerDone: { oopbuy: true } })) === null && HH.offerFor(HH.normalize({ offers: false })) === null
  && HH.offerFor(HH.normalize({ agent: "mycnbox", offerDone: { oopbuy: true } })).id === "mycnbox");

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
check("manifest: version 1.1.0, storage only, two hosts", M.version === "1.1.0" && same(M.permissions, ["storage"]) && same(M.host_permissions, ["https://www.puroclassico.com/*", "https://open.er-api.com/*"]));
const matches = M.content_scripts[0].matches;
check("manifest: content script on the marketplaces and every agent site", ["weidian.com", "taobao.com", "tmall.com", "tmall.hk", "1688.com"].concat(A.ORDER.flatMap(k => A.AGENTS[k].hosts)).every(d => matches.includes(`*://*.${d}/*`)),
  `${matches.length} patterns`);

function sortObj(o) { return Object.keys(o).sort().reduce((a, k) => (a[k] = o[k], a), {}); }
const failed = results.filter(r => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} passed`);
process.exit(failed.length ? 1 : 0);
