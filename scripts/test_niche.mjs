// Node test for the niche sites (functions/_lib/niche.js, 1 Dec 2026): node scripts/test_niche.mjs
// niche.js patches the app on the way out by naming lines of index.html and pcs.js, and repeats the app's style rules.
// When one of those lines changes, a niche site would quietly lose a feature (full-size photos, the style step back in
// the tour, the wrong finds). This test fails instead. No network.
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import { STYLES, styleMatch, nicheOf, nicheBare, nicheRows, nicheRedirect, nicheCounts, nicheSpec, nicheRobots, nicheManifest, nicheSitemap, APP_PATCHES, VID_LINE, T_ANCHOR, hubName, mineOf, nicheParts, EXT, MAIN } from "../functions/_lib/niche.js";
import { P, shown, FINDS_PLUS, QC_PLUS, swapCounts } from "../functions/_lib/site.js";
import { OLD_MONEY } from "../functions/_lib/content.js";
import { hubSpec, hubList } from "../functions/_lib/pages.js";
import { ACCT_SEND, appAccounts } from "../functions/_lib/archive.js";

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
// ... and the line that picks the tour's video file, which a site with its own `video` swaps (Haul Helper, 5 Dec 2026)
assert.equal(html.split(VID_LINE).length, 2, "index.html: the tour's video file, once");
{ const hh = nicheOf(new URL("http://repsheet.localhost/")), bob = nicheOf(new URL("http://www.oldmoneysheet.com/"));
  assert.ok(hh.video && fs.existsSync(new URL(".." + hh.video.src, import.meta.url)) && fs.existsSync(new URL(".." + hh.video.poster, import.meta.url)), "Haul Helper's video and poster are in the repo");
  assert.ok(!bob.video, "Bob's site has no video of Haul Helper"); }
// ... and the account parts: the card's words, the tour's parts the site restyles, the calls Wishifinds' patches move
for (const k of ["gate_h", "gate_sub", "send_link", "gate_optin", "cont_guest", "magic_title", "magic_sub"]) assert.ok(html.includes(`data-i18n="${k}"`), `index.html: the ${k} line of the sign-up card`);
for (const s of ['id="gate-email-form"', 'id="gate-email-input"', 'id="gate-email-send"', 'id="gate-optin"', 'id="gate-guest"', 'class="gate-logo-img"', 'id="auth-btn"', 'id="acct-menu"',
  'class="tw-how"', 'class="tw-tix-amt"', 'class="tw-tix-code"', 'id="tw-ag"', 'id="tw-cu"', 'class="tw-sum"', 'data-go="${go}"', 'data-act="next"', 'class="tw-btn tw-ghost"', '.from("profiles")', '.from("favorites")', "signInWithOtp"])
  assert.ok(html.includes(s), `index.html still has ${s}`);
assert.equal(html.split(T_ANCHOR).length, 2, "index.html: the line the site's words go in front of, once");
// ... and a site's own patches, each on one line of the app. The general site: the count without a filter ("11,424
// finds", 2), the tour that opens on the default agent with the site's confetti (2), the photos' alt texts without "rep"
// (1, 5 Dec 2026). Bob Grisch's site, made from it: the count. (The buttons beside a find's photo were three patches
// of both until 4 Dec 2026: the app has them itself now.)
{ const own = {};
  for (const host of ["oldmoney.localhost", "repsheet.localhost", "www.oldmoneysheet.com"]) { const st = nicheOf(new URL(`http://${host}/`)); own[st.key] = 0;
    for (const [from, to] of (st.patches ? st.patches() : [])) { own[st.key]++;
      assert.equal(html.split(from).length, 2, `index.html: the line ${host}'s patch changes, once: ${from}`);
      assert.ok(to && to !== from, "a patch changes its line"); } }
  assert.deepEqual(own, { oldmoney: 0, repsheet: 5, bob: 2 }, "each site's own patches"); }
// ... and the page of the browser extension on a site with `ext`: the zip it offers is in the repo, and the main site's
// page still has the parts the site's own page takes the place of
{ const rep = nicheOf(new URL("http://repsheet.localhost/")), bob = nicheOf(new URL("http://www.oldmoneysheet.com/")), om = nicheOf(new URL("http://oldmoney.localhost/"));
  assert.ok(rep.ext && !bob.ext && !om.ext, "only the general site has the extension's page");
  assert.ok(fs.existsSync(new URL(".." + EXT.zip, import.meta.url)), `${EXT.zip} is in the repo`);
  const x = fs.readFileSync(new URL("../extension.html", import.meta.url), "utf8");
  assert.ok(x.includes(EXT.zip) && x.includes(`Version ${EXT.ver}.`), "extension.html offers the same zip and version");
  for (const part of ["<main", "</main>", "<style>\n/* /extension", '<meta property="og:url" content="', '<meta property="og:image:height" content="', '<link rel="icon" ', '<script type="application/ld+json">', '<a href="/how-to-order">How to Order</a><span class="nl-pill"', '<a class="nl-mob" href="/how-to-order">How to Order</a>'])
    assert.ok(x.includes(part), `extension.html still has ${part}`);
  for (const part of ['<a class="v9-mob" href="/how-to-order" data-i18n="how_to_order">How to Order</a>', '<a class="v9-nl" href="/how-to-order" data-i18n="how_to_order">How to Order</a>'])
    assert.ok(html.includes(part), `index.html still has ${part}`);
  assert.equal(nicheRedirect(rep, "/extension"), null, "the extension's page is the general site's own");
  assert.equal(nicheRedirect(rep, EXT.zip), null, "... and so is its zip");
  assert.equal(nicheRedirect(rep, "/extension/privacy"), MAIN + "/extension/privacy", "its privacy policy is one page, on the main site");
  for (const st of [bob, om]) assert.equal(nicheRedirect(st, "/extension"), "/", `${st.key} has no extension page`);
  assert.ok((await nicheSitemap(rep).text()).includes("/extension</loc>") && !(await nicheSitemap(om).text()).includes("/extension"), "the sitemap lists the extension's page only where it is");
  // robots.txt (SEO pass, 5 Dec 2026): Haul Helper keeps crawlers out of the same paths as the main site; the others as before
  const mainRobots = read("robots.txt");
  for (const line of mainRobots.split("\n").filter(l => /^(Allow|Disallow): \/./.test(l))) assert.ok(nicheRobots(rep).split("\n").includes(line), `Haul Helper's robots.txt: ${line}`);
  for (const st of [bob, om]) assert.equal(nicheRobots(st), `User-agent: *\nAllow: /\n\nSitemap: ${st.origin}/sitemap.xml\n`, `${st.key}: robots.txt as before`); }
{ // the count's words in every language of the app, with the total taken out
  const words = [...html.matchAll(/\bcount:"([^"]*\{n\}[^"]*\{t\}[^"]*)"/g)].map(m => m[1]);
  assert.equal(words.length, 10, "the count in ten languages");
  for (const w of words) { const short = w.replace(/\S+ \{t\} /, "").replace(/Funden$/, "Funde"); assert.ok(/^\{n\} \S+$/.test(short) && !short.includes("{t}"), `the short count of "${w}" is a number and one word: "${short}"`); }
}
for (const s of ['<meta charset="utf-8">', '<div class="masthead"', '<h1 class="hero-h v9-hero-h"', '<p class="hero-sub v9-hero-sub"', '<section id="seo" aria-label=', '<span data-i18n="footer_line">',
  '<nav class="seo-links" aria-label="Explore">', '<p class="wrap seo-disc">', '<link rel="canonical" href="https://www.puroclassico.com/">', '{"@context":"https://schema.org","@graph":'])
  assert.ok(html.includes(s), `index.html still has ${s}`);

// 3. each site: hosts, finds, words
const U = h => new URL("https://" + h + "/");
const om = nicheOf(U("oldmoney.manifest-bq9.pages.dev"));   // on its preview since 3 Dec 2026: the domain is Bob Grisch's
assert.ok(om && om.key === "oldmoney");
assert.equal(nicheOf(U("oldmoney.manifest-bq9.pages.dev")), om, "the preview host");
assert.equal(nicheOf(U("www.puroclassico.com")), null);
assert.equal(nicheOf(U("www.archive-finds.com")), null);
assert.equal(nicheOf(U("manifest-bq9.pages.dev")), null);
assert.equal(nicheBare(U("oldmoneysheet.com")), om, "the bare domain goes to www");
assert.equal(nicheBare(U("www.oldmoneysheet.com")), null);
for (const host of ["oldmoney.manifest-bq9.pages.dev", "www.puroclassico.com"]) {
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
// 3b. the general site (3 Dec 2026): every find is its own, no list of members yet, its own face on the shared look
{ const rs = nicheOf(U("www.thehaulhelper.com"));
  assert.ok(rs && rs.key === "repsheet" && rs.all === true);
  for (const h of ["thehaulhelper.com", "repsheet.manifest-bq9.pages.dev", "repsheet.localhost"]) assert.equal(nicheOf(U(h)), rs, `${h} is the general site`);
  assert.equal(nicheBare(U("thehaulhelper.com")), rs, "the bare domain goes to www");
  assert.equal(nicheBare(U("www.thehaulhelper.com")), null);
  assert.notEqual(nicheOf(U("www.oldmoneysheet.com")), rs);
  const all = P.filter(shown), c = nicheCounts(rs);
  assert.equal(all.filter(rs.keep).length, all.length, "every find the main site shows is its own");
  assert.equal(c.n, all.length); assert.match(c.plus, /^[\d,]+\+$/);
  assert.equal(nicheRows(rs, [{ brand: "Polo", title: "x" }, { brand: "Nike", title: "Dunk Low" }]).length, 2, "no find is left out of the catalogue rows");
  for (const t of [rs.name, rs.sheet, rs.title(c), rs.desc(c), rs.h1, rs.sub(c), rs.line, rs.hint, rs.about(c), ...rs.faq.flat(), ...Object.values(rs.words)]) {
    assert.ok(!/[\u2013\u2014]/.test(t), `no dashes: ${t.slice(0, 60)}`);
    assert.ok(!/replica|\bfake\b|1:1/i.test(t), `copy rules: ${t.slice(0, 60)}`);
  }
  assert.ok(rs.title(c).length <= 60, `title fits: ${rs.title(c)}`);
  assert.ok(rs.desc(c).length <= 170, `description fits (${rs.desc(c).length})`);
  assert.ok(nicheRobots(rs).includes(rs.origin + "/sitemap.xml"));
  assert.equal(JSON.parse(nicheManifest(rs)).name, rs.name);
  for (const f of Object.values(rs.icons)) assert.ok(fs.existsSync(new URL("../" + f.slice(1), import.meta.url)), `${f} exists`);
  assert.ok(rs.acct && rs.joined && rs.nudge && rs.mail && rs.mail.from === "hello@thehaulhelper.com", "its own sign-up card and list since 3 Dec 2026 (on once its key and tables exist: niche.js nicheAccounts)");
  // its pages: every brand, category and style page of the first page of a list; the long lists stay the main site's
  for (const ok of ["/", "/spreadsheet", "/product/760438413422", "/category/tops", "/category/toys", "/brand/nike", "/brand/ralph-lauren", "/kakobuy-spreadsheet", "/kakobuy-spreadsheet/nike", "/old-money", "/grisch-spreadsheet", "/guides", "/tools", "/brands", "/how-to-order"])
    assert.equal(nicheRedirect(rs, ok), null, `${ok} is a page of the general site`);
  for (const [from, to] of [["/category/tops/2", "/category/tops"], ["/brand/nike/3", "/brand/nike"], ["/old-money/2", "/old-money"], ["/best", "/spreadsheet"], ["/new", "/spreadsheet"],
    ["/partner", "/"], ["/admin.html", "/"], ["/stats", "/"], ["/reddit", "/"], ["/weidian-spreadsheet/2", "/weidian-spreadsheet"]]) assert.equal(nicheRedirect(rs, from), to, `${from} goes to ${to}`);
  assert.equal(nicheRedirect(rs, "/about"), "https://www.puroclassico.com/about");
  // a hub's count is the whole list
  const spec = hubSpec("/category/tops"), list = hubList(spec).list, ns = nicheSpec(rs, spec, list);
  assert.ok(ns.sub.includes(list.length.toLocaleString("en-US")), `the category hub says ${list.length} finds: ${ns.sub}`);
  assert.equal(ns.h, "Tops"); assert.match(ns.title, /^Tops: [\d,]+ finds \| Haul Helper$/); }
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
//    the steps that clean a server page, on small pages written the way pages.js writes them
{ const { ownLinks, dropSection, ownQcList, ownProductRows, ownGuideFinds, elEnd } = nicheParts, mine = mineOf(om);
  const own = P.filter(p => shown(p) && mine(p)), out = P.filter(p => shown(p) && !mine(p) && p.brand), U1 = new URL("https://www.oldmoneysheet.com/"), c = nicheCounts(om);
  const li = p => `<li><a href="/product/${encodeURIComponent(p.id)}#qc">${p.title}</a>: 20 QC photos on its page, $9</li>`;
  { const t = '<div class="g"><div class="c">a</div><div class="c">b</div></div><p>x</p>'; assert.equal(elEnd(t, 0), t.indexOf("<p>x</p>"), "an element ends at its own closing tag, not at a card's"); }
  // links: a list line, a group left empty, chips, the link beside a heading, a row with dots, a sentence, About, a script
  const page = '<div class="hx-group"><h3>Top brands</h3><ul class="hx-links two"><li><a href="/brand/ralph-lauren">Ralph Lauren</a></li><li><a href="/brand/nike">Nike</a></li></ul></div>' +
    '<div class="hx-group"><h3>Best reps by model</h3><ul class="hx-links"><li><a href="/best/zip-hoodie">Best Zip Hoodie reps</a></li></ul></div>' +
    '<nav class="hx-row open" aria-label="Related pages"><div class="hx-chips"><a href="/best/x"><svg class="ic sm"></svg>Best X reps</a></div></nav>' +
    '<div class="hx-new-top"><h2 id="n" class="hx-h2">New finds</h2><a href="/new">See all new finds<svg></svg></a></div>' +
    '<p><a href="/oopbuy-spreadsheet">Oopbuy spreadsheet</a> · <a href="/cnfans-spreadsheet">CNFans spreadsheet</a> · <a href="/qc-spreadsheet">QC spreadsheet</a> (finds with buyer QC photos)</p>' +
    '<p>Brands like <a href="/brand/corteiz">Corteiz</a> run big. <a class="btn" href="/qc-spreadsheet">QC photos spreadsheet</a></p><footer><a href="/about">About</a></footer>' +
    `<ul>${li(own[0])}${li(out[0])}</ul><script>var x = '<li><a href="/brand/nike">Nike</a></li>';</script>`;
  const done = ownLinks(page, om);
  assert.ok(done.includes('<li><a href="/brand/ralph-lauren">Ralph Lauren</a></li>') && !/href="\/brand\/nike">Nike<\/a><\/li><\/ul>/.test(done), "a list line to another brand goes, the site's own stays");
  assert.ok(!done.includes("Best reps by model") && !done.includes("hx-chips") && !done.includes("hx-row"), "a group, a chip row and its nav go when nothing is left");
  assert.ok(done.includes('class="hx-h2">New finds</h2></div>'), "the link beside a heading goes");
  assert.ok(done.includes('<p><a href="/oopbuy-spreadsheet">Oopbuy spreadsheet</a></p>'), "a row of links with dots loses the missing ones, dot and note with them: " + done.match(/<p><a href="\/oopbuy[^]*?<\/p>/));
  assert.ok(done.includes("Brands like Corteiz run big. </p>"), "inside a sentence the words stay, a button goes");
  assert.ok(done.includes('<a href="https://www.puroclassico.com/about">About</a>'), "About links to the main site");
  assert.ok(done.includes(li(own[0])) && !done.includes(li(out[0])), "a list line of a find from outside the group goes");
  assert.ok(done.includes(`<script>var x = '<li><a href="/brand/nike">Nike</a></li>';</script>`), "scripts are left alone");
  // a guide's section and its lines in the lists of sections
  const g = '<ul><li><a href="#a">A</a></li><li><a href="#b"><svg></svg>B</a></li></ul><span>3 sections</span><h2 id="a">A</h2><p>1</p><h2 id="b" class="h-ic">B</h2><p>2</p><h2 id="c">C</h2><p>3</p>';
  assert.equal(dropSection(g, "b"), '<ul><li><a href="#a">A</a></li></ul><span>2 sections</span><h2 id="a">A</h2><p>1</p><h2 id="c">C</h2><p>3</p>');
  // the QC tool's list: with fewer than four of the site's own it goes, with four or more only they stay
  const qc = l => `<section class="prose"><h2 class="h-ic">Finds with the most buyer QC photos</h2><p>Open one and tap QC to see them, or browse all 1,389 finds with QC photos in the <a href="/qc-spreadsheet">QC spreadsheet</a>.</p><ul>${l.map(li).join("")}</ul></section><p>after</p>`;
  assert.equal(ownQcList(qc([own[0], out[0], out[1], own[1]]), om), "<p>after</p>");
  const q5 = ownQcList(qc([own[0], out[0], own[1], own[2], out[1], own[3], own[4]]), om);
  assert.ok(!q5.includes("QC spreadsheet") && q5.includes("tap QC to see them.</p>") && own.slice(0, 5).every(p => q5.includes(li(p))) && !q5.includes(li(out[0])) && q5.endsWith("</section><p>after</p>"), "the QC tool's list keeps the site's own");
  // the rows under a find: the site's own stay and the row is filled up from the same category
  const open = own.find(p => own.filter(x => x.cat === p.cat).length > 30), same = own.filter(p => p.cat === open.cat && p.id !== open.id), card = p => `<div class="c rc"><a class="cl" href="/product/${encodeURIComponent(p.id)}">x</a></div>`;
  const row = (h, l) => `<div class="sh"><h2>${h}</h2><a class="vm" href="/category/tops">All</a></div><div class="g">${l.map(card).join("")}</div>`;
  const pp = ownProductRows(row("Similar tops", [same[0], out[0], out[1], same[1], out[2], out[3], out[4], same[2]]) + "<p>end</p>", new URL("/product/" + encodeURIComponent(open.id), U1), om, c);
  const got = [...pp.matchAll(/<a class="cl" href="\/product\/([^"]+)"/g)].map(m => decodeURIComponent(m[1]));
  assert.ok(got.length === 8 && new Set(got).size === 8 && !got.includes(String(open.id)) && got.every(id => mine(P.find(p => String(p.id) === id))) && pp.endsWith("<p>end</p>"), "the row under a find holds 8 of the site's own: " + got.length);
  assert.equal(ownProductRows(row("Similar tops", [same[0], same[1], same[2], same[3]]) + "<p>end</p>", new URL("/product/" + encodeURIComponent(open.id), U1), om, c), row("Similar tops", [same[0], same[1], same[2], same[3]]) + "<p>end</p>", "a row of the site's own is left as it is");
  // a guide's popular finds: the site's own, and the site's count in the link
  const gf = ownGuideFinds(`<section class="ga-finds" aria-labelledby="h"><div class="ga-sh"><h2 id="h">Popular 1688 finds</h2><a href="/1688-spreadsheet">Open the 1688 spreadsheet: 3,210 finds<svg></svg></a></div><p>x</p><div class="g">${[out[0], own[0]].map(card).join("")}</div></section><p>end</p>`, U1, om, c);
  const n1688 = own.filter(p => p.platform === "1688").length, gids = [...gf.matchAll(/<a class="cl" href="[^"]*\/product\/([^"]+)"/g)].map(m => decodeURIComponent(m[1]));
  if (n1688 >= 4) assert.ok(gf.includes(`Open the 1688 spreadsheet: ${n1688.toLocaleString("en-US")} finds`) && gids.length === Math.min(8, n1688) && gids.every(id => { const p = P.find(x => String(x.id) === id); return mine(p) && p.platform === "1688"; }) && gf.endsWith("</section><p>end</p>"), "a guide's finds are the site's own of that marketplace, with the site's count");
  else assert.equal(gf, "<p>end</p>"); }
//    the two counts are swapped in one pass: the site's number of finds may be the very string of the main site's QC count
{ const t = `Search ${FINDS_PLUS} finds, ${QC_PLUS} with QC photos`;
  assert.equal(swapCounts(t, QC_PLUS, "300+"), `Search ${QC_PLUS} finds, 300+ with QC photos`, "a count written in is not swapped again");
  assert.equal(swapCounts(t, FINDS_PLUS, QC_PLUS), t, "the main site's own counts stay"); }
assert.equal(nicheRedirect(om, "/category/toys"), "/spreadsheet");
assert.equal(nicheRedirect(om, "/category/tops/jerseys"), "/category/tops");
assert.equal(nicheRedirect(om, "/category/tops"), null);
assert.equal(nicheRedirect(om, "/category/tops/sweatshirts"), null);
assert.equal(nicheRedirect(om, "/brand/ralph-lauren"), null);
assert.equal(nicheRedirect(om, "/brand/ralph-lauren/2"), "/brand/ralph-lauren");
assert.equal(nicheRedirect(om, "/old-money"), "/");
assert.equal(nicheRedirect(om, "/kakobuy-spreadsheet/ralph-lauren"), null);
// Haul Helper's tablet header (4 Dec 2026): under 720px the app's .mast-tools is display:contents, so every part of it is an
// item of the row itself and needs its place there. "Sign in" had none and stood glued to the name from 561 to 719px.
{ const srcN = fs.readFileSync(new URL("../functions/_lib/niche.js", import.meta.url), "utf8");
  const at = srcN.indexOf("@media (min-width:560.02px) and (max-width:999.98px){"), rules = srcN.slice(at, srcN.indexOf("\n}\n", at));
  assert.ok(at > 0 && rules.length > 200, "the tablet header rules are there");
  for (const [sel, o] of [[".pcs-hd", 1], [":is(.v9-nav,header.h nav)", 2], ["#auth-btn", 3], ["#set-btn", 4]])
    assert.ok(rules.includes("${R} " + sel + "{order:" + o + "!important"), "tablet header: " + sel + " is place " + o + " in the row"); }
// The round buttons beside a find's photo (4 Dec 2026, the owner asked for them on Puro Classico too): the app has them
// itself, each part once (the two buttons in the photo box, the line that shows them only with more than one photo, the
// click that steps one photo on, their look); no site's patches put in a second pair; the general site and Bob Grisch's
// keep them in the skin's look (`photoNav`), a site without it hides them, and so does Archive Finds.
{ const BTN = (cls, label, icon) => `<button type="button" class="g-nav ${cls}" aria-label="${label}" hidden><svg class="ic" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false"><use href="#i-chevron-${icon}"/></svg></button>`;
  const box = BTN("g-prev", "Previous photo", "left") + BTN("g-next", "Next photo", "right") + '<button class="d-fav gallery-fav" data-fav="${p.id}"';
  for (const part of [box, '    QCIMG.idx=active; { const _n=isqc?(QCIMG.arr||[]).length:LST.arr.length; gc.querySelectorAll(".g-nav").forEach(b=>{ b.hidden=!(_n>1); }); }',
    'const nb=e.target.closest&&e.target.closest(".g-nav"); if(nb){ const d=nb.classList.contains("g-next")?1:-1, qc=mode.m==="qc", n=qc?(QCIMG.arr||[]).length:LST.arr.length; if(n>1){ gc.__dir=d>0?"next":"prev"; gal(((qc?QCIMG.idx:LST.idx)||0)+d); } return; }',
    "\n#drawer .gmain .g-nav{position:absolute;", "\n#drawer .gmain .g-nav[hidden]{display:none!important}\n", 'id="i-chevron-left"', 'id="i-chevron-right"'])
    assert.equal(html.split(part).length, 2, "index.html: the photo buttons, once: " + part.slice(0, 70));
  const srcN = fs.readFileSync(new URL("../functions/_lib/niche.js", import.meta.url), "utf8"), srcA = fs.readFileSync(new URL("../functions/_lib/archive.js", import.meta.url), "utf8");
  for (const host of ["oldmoney.localhost", "repsheet.localhost", "www.oldmoneysheet.com"]) { const st = nicheOf(new URL(`http://${host}/`)); let app = html;
    for (const [from, to] of [...APP_PATCHES, ...(st.patches ? st.patches() : [])]) app = app.split(from).join(to);
    assert.equal(app.split('class="g-nav g-prev"').length, 2, host + ": one button to the left"); assert.equal(app.split('class="g-nav g-next"').length, 2, host + ": one button to the right");
    assert.equal(app.split("b.hidden=!(_n>1)").length, 2, host + ": shown once"); assert.equal(!!st.photoNav, st.key !== "oldmoney", host + ": photoNav"); }
  assert.ok(srcN.includes('${site.photoNav ? "" : `') && srcN.includes("${FD} .gmain .g-nav{display:none!important}"), "a site without photoNav hides the buttons in its look");
  assert.ok(srcN.includes("${R} #drawer .gmain .g-nav{position:absolute;") && srcN.includes("${R} #drawer .gmain .g-nav[hidden]{display:none!important}"), "the general site's skin has the buttons' look");
  assert.ok(srcA.includes("html[data-site] #drawer .gmain .g-nav{display:none!important}"), "Archive Finds hides the buttons"); }
{ // the sign-in sheet and the sign-up card send the site's own code, never Supabase's email (5 Dec 2026: these patches had
  // named older lines since 4 Dec, matched nothing, and every sign-up on these sites got Puro Classico's confirm email)
  for (const [from] of ACCT_SEND) assert.equal(html.split(from).length, 2, "index.html: the sign-in call, once: " + from.slice(0, 60));
  const app = appAccounts(html, false);
  assert.ok(!/await otpSend\(/.test(app), "no call of otpSend is left in the app with accounts");
  assert.equal(app.split("window.afxSendCode(").length, 3, "both forms send the site's own code"); }
console.log(`niche sites ok: ${n} style checks, ${P.filter(p => om.keep(p) && shown(p)).length} old money finds, ${P.filter(shown).length} on the general site`);
