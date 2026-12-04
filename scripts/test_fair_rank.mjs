// Fair turns and the score per time shown (index.html fairMix, rkPrep; owner, 4 Dec 2026: "give every product a chance so
// we can give it a score"). The real functions from index.html with stand-ins for the app's state. No network.
//   node scripts/test_fair_rank.mjs
import fs from "fs";
const src = fs.readFileSync(new URL("../index.html", import.meta.url), "utf8");
const grab = name => { const i = src.indexOf("function " + name + "("); if (i < 0) throw new Error("no " + name); let d = 0; const j = src.indexOf("{", i);
  for (let k = j; k < src.length; k++) { if (src[k] === "{") d++; else if (src[k] === "}") { d--; if (!d) return src.slice(i, k + 1); } } };
const consts = src.match(/const TEST_EVERY=[^;]+;/)[0];
const fails = []; const ok = (c, m) => { if (!c) fails.push(m); };

let NOW = Date.UTC(2026, 11, 4, 10, 0, 0);
const RealDate = Date;
globalThis.Date = class extends RealDate { constructor(...a) { super(...(a.length ? a : [NOW])); } static now() { return NOW; } };
globalThis.window = { __pcStatsIn: 1 };
globalThis.SW_SELLS = { "ralph lauren": 3.76, "nike": 0.92 };
globalThis.SOLD = new Set(["sold1"]);
globalThis.isPH = p => !p;
globalThis.STATS = { generated: "x", totals: { seen_days: 0, seen_30d: 0 } };
const code = [consts, ...["swFold", "swSellW", "swDailyW", "pcSeenOn", "pcTestN", "pcTestable", "fairMix", "rkH", "rkPrep", "popScore"].map(grab)].join("\n")
  .replace("const swHash", "var swHash");
const swHash = src.match(/const swHash=[^\n]+/)[0].replace("const ", "globalThis.");
eval(swHash);
(0, eval)(code.replace(/^const /, "var ").replace(/\nconst /g, "\nvar "));
eval("globalThis.RK_MEMO={k:null}");

// 1000 finds in popular order: the first 400 seen a lot, the other 600 not (testable)
const mk = (n, f) => Array.from({ length: n }, (_, i) => f(i));
const L = mk(1000, i => ({ id: "f" + i, img: "x", price: 100, brand: i % 3 ? "Ralph Lauren" : "Nike", views: i < 400 ? 50 : (i % 7 === 0 ? 2 : 0), buys: 0, seen: 0 }));
L.push({ id: "sold1", img: "x", price: 100, brand: "Nike", views: 0 });
L.push({ id: "nophoto", img: "", price: 100, brand: "Nike", views: 0 });
const r = fairMix(L);
ok(r.length === L.length && new Set(r).size === L.length, "every find once");
const tests = [];
for (let k = 3; k < 200; k += 4) tests.push(r[k]);
ok(tests.every(p => p.views < 10 && p.img && p.id !== "sold1"), "the test places hold untested finds with a photo");
ok(tests.length === 50 && new Set(tests).size === 50, "50 test places in the first 200");
const rest = r.filter(p => !tests.includes(p)), want = L.filter(p => !tests.includes(p));
ok(rest.every((p, i) => p === want[i]), "every other place keeps the popular order");
ok(tests.slice(0, 20).every(p => p.views === 0), "least shown first (no opens before two opens)");
// conveyor: 30 minutes later the find at test place j+16 is at test place j
NOW += 18e5;
const r2 = fairMix(L), tests2 = []; for (let k = 3; k < 200; k += 4) tests2.push(r2[k]);
ok(tests2.slice(0, 34).every((p, j) => p === tests[j + 16]), "the test finds move 16 test places up every 30 minutes");
NOW += 60000;
ok(fairMix(L).every((p, i) => p === r2[i]), "the same order within a slot");
// a search, saved list or price sort is not mixed (swapFirst0 calls fairMix only for the popular order): stats not in
window.__pcStatsIn = 0; ok(fairMix(L) === L, "no stats yet: the list as it is"); window.__pcStatsIn = 1;
// times shown: once counted SEEN_DAYS days, the least shown go first and a find shown TEST_SEEN times is tested
STATS.totals = { seen_days: 6, seen_30d: 9999 };
L.forEach((p, i) => { p.seen = i < 400 ? 300 : (i % 2 ? 5 : 30); });
L[999].seen = 80;
NOW = Date.UTC(2026, 11, 5, 0, 5, 0);   // the conveyor walks the queue through the day, least shown first from midnight
const r3 = fairMix(L), t3 = []; for (let k = 3; k < 200; k += 4) t3.push(r3[k]);
ok(t3.every(p => p.seen < 10), "with times shown: the finds shown least go first");
ok(!r3.slice(0, 200).some((p, k) => k % 4 === 3 && p.seen >= 50), "a find shown 50 times takes no test place");

// the score: per time shown, an unproven find between the good and the poor ones
const P = [
  { id: "good", brand: "Nike", views: 40, buys: 10, seen: 200, img: "x", price: 1 },     // 55 interest per 200 shown
  { id: "poor", brand: "Nike", views: 1, buys: 0, seen: 400, img: "x", price: 1 },       // 1 per 400
  { id: "new", brand: "Nike", views: 0, buys: 0, seen: 0, img: "x", price: 1 },
  { id: "big", brand: "Nike", views: 120, buys: 0, seen: 3000, img: "x", price: 1 },     // many opens, shown a lot
];
globalThis.ALL = P; STATS.totals = { seen_days: 30, seen_30d: 3600 }; STATS.generated = "y";
let S = rkPrep().base;
const sc = id => S.get(P.find(p => p.id === id));
ok(sc("good") > sc("big"), "a find wanted more per time shown is above one with more opens from more showings");
ok(sc("good") > sc("new") && sc("new") > sc("poor"), "an unproven find sits between the wanted and the unwanted ones");
STATS.totals = { seen_days: 0, seen_30d: 0 }; STATS.generated = "z";
S = rkPrep().base;
ok(sc("big") > sc("good") && sc("good") > sc("poor"), "before times shown are counted: plain popularity with Buy clicks");

// /api/seen takes ids only, each once, at most 200
const { seenIds } = await import("../functions/api/seen.js");
const ids = seenIds({ i: ["7728738210", "7728738210", "bad id!", "<x>", ...Array.from({ length: 300 }, (_, i) => "a" + i)] });
ok(ids.length === 200 && ids[0] === "7728738210" && !ids.includes("bad id!") && ids.filter(x => x === "7728738210").length === 1, "/api/seen: valid ids, each once, 200 at most");
ok(seenIds({ i: "x" }) === null && seenIds(null) === null && seenIds({ i: [] }) === null, "/api/seen: nothing to count");

console.log(fails.length ? "FAIL " + fails.join("; ") : "ok");
process.exit(fails.length ? 1 : 0);
