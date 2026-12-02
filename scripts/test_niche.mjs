// Node test for the niche sites (functions/_lib/niche.js, 1 Dec 2026): node scripts/test_niche.mjs
// niche.js patches the app on the way out by naming lines of index.html and pcs.js, and repeats the app's style rules.
// When one of those lines changes, a niche site would quietly lose a feature (full-size photos, the style step back in
// the tour, the wrong finds). This test fails instead. No network.
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import { STYLES, styleMatch, nicheOf, nicheBare, nicheRows, nicheRedirect, nicheCounts, nicheSpec, nicheRobots, nicheManifest, APP_PATCHES, T_ANCHOR, hubName, mineOf } from "../functions/_lib/niche.js";
import { P, shown } from "../functions/_lib/site.js";
import { OLD_MONEY } from "../functions/_lib/content.js";
import { hubSpec, hubList } from "../functions/_lib/pages.js";

const read = f => fs.readFileSync(new URL("../" + f, import.meta.url), "utf8");
const html = read("index.html"), pcs = read("pcs.js");

// 1. the style rules are the app's: the same lists, and the same answer for every find
const a = html.indexOf("const PC_STY_KEYS="), b = html.indexOf("function pcStyleScore", a);
assert.ok(a > 0 && b > a, "index.html has the style rules (PC_STY_KEYS ... pcStyleScore)");
const ctx = { window: { PC_OLD_MONEY: OLD_MONEY.brands } };
vm.runInNewContext(html.slice(a, b) + ";this.PC_STY_DEF=PC_STY_DEF;this.pcStyleMatch=pcStyleMatch;", ctx);
for (const k of Object.keys(STYLES)) {
  assert.deepEqual([...STYLES[k].brands].sort(), [...ctx.PC_STY_DEF[k].brands()].sort(), `${k}: the brand list is index.html's`);
  for (const r of ["soft", "word"]) assert.equal(String(STYLES[k][r] || ""), String(ctx.PC_STY_DEF[k][r] || ""), `${k}: the ${r} rule is index.html's`);
}
let n = 0;
for (const p of P) for (const k of Object.keys(STYLES)) { assert.equal(styleMatch(p, k), ctx.pcStyleMatch(p, k), `${p.id} ${k}: styleMatch agrees with the app`); n++; }

// 2. every line niche.js patches is still in the app
const [photos, tour, video, how] = APP_PATCHES;
assert.equal(APP_PATCHES.length, 4);
assert.ok(html.includes(photos[0]), "index.html: cdnOf's host test");
assert.ok(pcs.includes(photos[0]), "pcs.js: the search thumbnails' host test");
assert.ok(html.includes(tour[0]), "index.html: the welcome tour's skip rule");
assert.equal(html.split(video[0]).length, 2, "index.html: the tour's video card, once");
assert.equal(html.split(how[0]).length, 2, "index.html: the tour's four steps, once");
assert.equal((how[1].match(/<small>/g) || []).length, 4, "each step has its sentence");
// ... and the account parts: the card's words, the tour's parts the site restyles, the calls Wishifinds' patches move
for (const k of ["gate_h", "gate_sub", "send_link", "gate_optin", "cont_guest", "magic_title", "magic_sub"]) assert.ok(html.includes(`data-i18n="${k}"`), `index.html: the ${k} line of the sign-up card`);
for (const s of ['id="gate-email-form"', 'id="gate-email-input"', 'id="gate-email-send"', 'id="gate-optin"', 'id="gate-guest"', 'class="gate-logo-img"', 'id="auth-btn"', 'id="acct-menu"',
  'class="tw-how"', 'class="tw-tix-amt"', 'class="tw-tix-code"', 'id="tw-ag"', 'id="tw-cu"', 'class="tw-sum"', 'data-go="${go}"', 'data-act="next"', 'class="tw-btn tw-ghost"', '.from("profiles")', '.from("favorites")', "signInWithOtp"])
  assert.ok(html.includes(s), `index.html still has ${s}`);
assert.equal(html.split(T_ANCHOR).length, 2, "index.html: the line the site's words go in front of, once");
for (const s of ['<meta charset="utf-8">', '<div class="masthead"', '<h1 class="hero-h v9-hero-h"', '<p class="hero-sub v9-hero-sub"', '<section id="seo" aria-label=', '<span data-i18n="footer_line">',
  '<nav class="seo-links" aria-label="Explore">', '<p class="wrap seo-disc">', '<link rel="canonical" href="https://www.puroclassico.com/">', '{"@context":"https://schema.org","@graph":'])
  assert.ok(html.includes(s), `index.html still has ${s}`);

// 3. each site: hosts, finds, words
const U = h => new URL("https://" + h + "/");
const om = nicheOf(U("www.oldmoneysheet.com"));
assert.ok(om && om.key === "oldmoney");
assert.equal(nicheOf(U("oldmoney.manifest-bq9.pages.dev")), om, "the preview host");
assert.equal(nicheOf(U("www.puroclassico.com")), null);
assert.equal(nicheOf(U("www.archive-finds.com")), null);
assert.equal(nicheOf(U("manifest-bq9.pages.dev")), null);
assert.equal(nicheBare(U("oldmoneysheet.com")), om, "the bare domain goes to www");
assert.equal(nicheBare(U("www.oldmoneysheet.com")), null);
for (const host of ["www.oldmoneysheet.com", "www.puroclassico.com"]) {
  const site = nicheOf(U(host));
  if (!site) continue;
  const kept = P.filter(p => site.keep(p) && shown(p));
  assert.ok(kept.length >= 500, `${site.key}: ${kept.length} finds`);
  assert.equal(nicheRows(site, [{ brand: "Polo", title: "x" }, { brand: "Nike", title: "Dunk Low" }]).length, 1, "a merged brand spelling (Polo) is tested under its real name");
  const c = nicheCounts(site);
  assert.match(c.plus, /^[\d,]+\+$/);
  for (const t of [site.name, site.title(c), site.desc(c), site.h1, site.sub(c), site.line, site.hint, site.about(c), ...site.faq.flat(), ...Object.values(site.words), ...Object.values(site.acct), site.joined, site.nudge, how[1]]) {
    assert.ok(!/[\u2013\u2014]/.test(t), `no dashes: ${t.slice(0, 60)}`);
    assert.ok(!/replica|\bfake\b|1:1/i.test(t), `copy rules: ${t.slice(0, 60)}`);
  }
  assert.ok(site.title(c).length <= 60, `title fits: ${site.title(c)}`);
  assert.ok(site.desc(c).length <= 170, `description fits (${site.desc(c).length})`);
  assert.ok(nicheRobots(site).includes(site.origin + "/sitemap.xml"));
  assert.equal(JSON.parse(nicheManifest(site)).name, site.name);
  for (const f of Object.values(site.icons)) assert.ok(fs.existsSync(new URL("../" + f.slice(1), import.meta.url)), `${f} exists`);
  // pages the site does not have
  assert.equal(nicheRedirect(site, "/"), null);
  assert.equal(nicheRedirect(site, "/spreadsheet"), null);
  assert.equal(nicheRedirect(site, "/product/760438413422"), null);
  assert.equal(nicheRedirect(site, "/category/tops"), null);
  assert.equal(nicheRedirect(site, "/category/tops/2"), "/category/tops");
  assert.equal(nicheRedirect(site, "/brand/nike"), "/spreadsheet");
  assert.equal(nicheRedirect(site, "/partner"), "/");
  assert.equal(nicheRedirect(site, "/admin.html"), "/");
  assert.equal(nicheRedirect(site, "/kakobuy-spreadsheet"), null);
  assert.equal(nicheRedirect(site, "/kakobuy-spreadsheet/nike"), "/kakobuy-spreadsheet");
  // a hub's count is the site's own
  const spec = hubSpec("/category/tops"), list = hubList(spec).list, own = list.filter(site.keep).length;
  const ns = nicheSpec(site, spec, list);
  assert.ok(own > 0 && own < list.length);
  assert.ok(ns.sub.includes(own.toLocaleString("en-US")) && !ns.sub.includes(list.length.toLocaleString("en-US")), `the category hub says ${own} finds: ${ns.sub}`);
}
// 4. the pages the site rewrites by naming their words (2 Dec 2026): its own How to order page, the plain names of the
//    brand and tool indexes, the email words of the privacy page, the plain hub names
const howPage = read("how-to-order.html"), priv = read("privacy.html"), pagesJs = read("functions/_lib/pages.js");
assert.equal(howPage.split("<main").length, 2, "how-to-order.html has one <main>"); assert.ok(howPage.includes("</main>"));
assert.ok(/<script>(?:(?!<\/script>)[\s\S])*tutorial-landscape\.mp4/.test(howPage), "how-to-order.html: the video player's script, by its file name");
for (const t of ["<title>", '<meta name="description" content="', '<meta property="og:title" content="', '<meta property="og:description" content="']) assert.ok(howPage.includes(t), `how-to-order.html still has ${t}`);
assert.ok(priv.includes('"Email me new drops &amp; deals"') && priv.includes("weekly picks, saved-find alerts"), "privacy.html: the email words the site replaces");
assert.ok(pagesJs.includes("Rep brands A to Z") && pagesJs.includes("Free Rep Tools") && pagesJs.includes("How to order (video)"), "pages.js: the index names the site makes plain");
//    the phone header's one row: the parts its rules name, in the app and on the server pages, and where the fit check goes in
const siteJs = read("functions/_lib/site.js");
for (const t of ['id="acct-menu" hidden></div>', 'id="pcs-hd"', 'id="tools-btn"', 'class="tb-l"', 'id="auth-btn"', 'id="set-btn"', 'class="wrap mast-row"', 'class="v9-nav"'])
  assert.ok(html.includes(t), `index.html: the header still has ${t}`);
for (const t of ["</header>", 'id="pcs-hd"', 'id="tools-btn"', 'class="tb-l"', 'id="auth-btn"', 'id="set-btn"']) assert.ok(siteJs.includes(t), `site.js: the server header still has ${t}`);
//    a hub before the app has started: the app's own placeholder for the row of chosen filters, and the built filters' class
assert.ok(html.includes("html.af-pre #af-row[hidden]{") && html.includes('class="wrap filters-row"') && html.includes('host.className="csel"'), "index.html: the hub's placeholder row, the filters row and the built filters' class");
assert.deepEqual(["Rep Tops: Hoodies, T-Shirts, Sweaters & Knitwear", "Rep Sweatshirts", "Ralph Lauren Reps", "Oopbuy Spreadsheet", "Ralph Lauren on KakoBuy"].map(hubName), ["Tops", "Sweatshirts", "Ralph Lauren", "Oopbuy Spreadsheet", "Ralph Lauren on KakoBuy"]);
{ const spec = hubSpec("/category/tops"), ns = nicheSpec(om, spec, hubList(spec).list);
  assert.equal(ns.h, "Tops"); assert.match(ns.title, /^Tops: [\d,]+ finds \| Old Money Sheet$/); }
//    only the site's own finds and pages (2 Dec 2026): the markup niche.js looks for on the server pages, a hub's About
//    columns without the main site's lists, and the pages the site does not have
for (const t of ['<section class="ga-finds"', '<div class="ga-finds">', '<div class="hx-group"><h3>', '<ul class="hx-links', '<div class="hx-chips">', '<nav class="hx-row open"', '<section class="tk-qcs"', '<ul class="tk-qcs-r">'])
  assert.ok(pagesJs.includes(t), `pages.js still writes ${t}`);
assert.ok(siteJs.includes('export const grid = (list, eager = 0) => `<div class="g">'), "site.js: the grid of server cards");
{ const mine = mineOf(om), spec = hubSpec("/kakobuy-spreadsheet"), ns = nicheSpec(om, spec, hubList(spec).list), titles = ns.about.map(a => a[0]);
  assert.ok(spec.about.some(a => /^New .*finds this week$/.test(a[0])) && spec.about[0][0].startsWith("Best KakoBuy finds by category"), "pages.js: the agent hub's About columns as niche.js expects them");
  assert.ok(!titles.some(t => /^New .*finds this week$/.test(t)), "an agent hub here has no 'New finds this week'");
  const ids = [...ns.about[0][1].matchAll(/href="\/product\/([^"#?]+)/g)].map(m => decodeURIComponent(m[1])), byId = new Map(P.map(p => [String(p.id), p]));
  assert.ok(ids.length >= 6 && ids.every(id => mine(byId.get(id))), "the agent hub's best finds are the site's own");
  const w = hubSpec("/weidian-spreadsheet"), nw = nicheSpec(om, w, hubList(w).list);
  assert.ok(w.about.some(a => / on the spreadsheet, in numbers$/.test(a[0])) && !nw.about.some(a => / in numbers$|^New /.test(a[0])), "a marketplace hub here has no numbers of the main site");
  const b = hubSpec("/brand/ralph-lauren"), nb = nicheSpec(om, b, hubList(b).list);
  assert.ok(nb.about.some(a => / on the spreadsheet, in numbers$/.test(a[0])), "a brand's own numbers stay"); }
assert.equal(nicheRedirect(om, "/category/toys"), "/spreadsheet");
assert.equal(nicheRedirect(om, "/category/tops/jerseys"), "/category/tops");
assert.equal(nicheRedirect(om, "/category/tops"), null);
assert.equal(nicheRedirect(om, "/category/tops/sweatshirts"), null);
assert.equal(nicheRedirect(om, "/brand/ralph-lauren"), null);
assert.equal(nicheRedirect(om, "/brand/ralph-lauren/2"), "/brand/ralph-lauren");
assert.equal(nicheRedirect(om, "/old-money"), "/");
assert.equal(nicheRedirect(om, "/kakobuy-spreadsheet/ralph-lauren"), null);
console.log(`niche sites ok: ${n} style checks, ${P.filter(p => om.keep(p) && shown(p)).length} old money finds`);
