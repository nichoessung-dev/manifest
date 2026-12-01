// End-to-end checks with the unpacked extension in Chromium. Real pages where they load headless, local stubs (served
// at the real addresses through Playwright routing) where a marketplace blocks headless browsers.
// Usage: node tests/e2e.js [only-these-groups...]   groups: install popup options weidian stubs agents closer rates
const path = require("path");
const fs = require("fs");
const { launch, dock } = require("./harness");
const { siteAgents, qcPicks, swapPick, fxLabel } = require("./expected");

const SHOTS = path.join(__dirname, "..", "shots");
const only = process.argv.slice(2);
const want = g => !only.length || only.includes(g);
const results = [];
function check(name, ok, detail) { results.push({ name, ok: !!ok, detail }); console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? "  | " + detail : ""}`); }
// a live site that did not show what a check needs this time (not counted as passed or failed)
function skip(name, why) { results.push({ name, skipped: true, detail: why }); console.log(`SKIP  ${name}  | ${why}`); }
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function until(fn, ms = 15000, step = 300) { const end = Date.now() + ms; let v; while (Date.now() < end) { try { v = await fn(); if (v) return v; } catch (e) {} await sleep(step); } return v; }

const SITE = siteAgents();
const DEF = SITE.DEFAULT_AGENT;                         // "oopbuy" since 30 Nov 2026
const DEF_NAME = SITE.AGENTS[DEF].name;
const expectedLinks = (platform, id) => SITE.AGENT_ORDER.map(k => [k, SITE.AGENTS[k].build({ platform, id })]);
// QC test items: finds with banked photos in data/qc_bank.json (the ones v1 used, while they still have photos)
const PICK = qcPicks({ weidian: "7663734281", taobao: "1001850548644", "1688": "943758051124" });

(async () => {
  const t = await launch();
  const { ctx, sw, id: EXT_ID } = t;
  const setSettings = patch => sw.evaluate(p => chrome.storage.sync.set(p), patch);
  const getSettings = () => sw.evaluate(() => chrome.storage.sync.get(null));
  const RATES = await sw.evaluate(() => getRates());      // the rates the pages use (the daily file, else the built-in table)
  console.log(`rates: ${RATES.source}, USD ${RATES.rates.USD}, EUR ${RATES.rates.EUR}; QC picks ${JSON.stringify(PICK)}`);

  // ------------------------------------------------------------------ install: the welcome page opens
  if (want("install")) {
    check("install: the welcome page opens", t.welcome === `chrome-extension://${EXT_ID}/options/options.html#welcome`, t.welcome);
  }

  // ------------------------------------------------------------------ popup: every agent, many kinds of input
  if (want("popup")) {
    const p = await ctx.newPage();
    const errs = [];
    p.on("pageerror", e => errs.push(e.message));
    await p.goto(`chrome-extension://${EXT_ID}/popup/popup.html`);
    await p.waitForTimeout(400);
    const intro = await p.evaluate(() => ({ shown: !document.getElementById("intro").hidden, tips: [...document.querySelectorAll("#intro .tip b")].map(b => b.textContent),
      offer: /New to |coupon|sign up/i.test(document.body.innerText) }));
    check(`popup empty state: three tips naming ${DEF_NAME}, no sign-up offer`, intro.shown && intro.tips.length === 3 && intro.tips[1] === `Open it on ${DEF_NAME}` && !intro.offer, JSON.stringify(intro));
    const cases = [
      ["Weidian link", "https://weidian.com/item.html?itemID=7663734281", "weidian", "7663734281"],
      ["Taobao link", "https://item.taobao.com/item.htm?spm=a1z10.1-c.w4004.2&id=760438413422&ns=1", "taobao", "760438413422"],
      ["Tmall link", "https://detail.tmall.com/item.htm?id=760438413422&skuId=5133", "taobao", "760438413422"],
      ["1688 link", "https://detail.1688.com/offer/943758051124.html?spm=a2615", "1688", "943758051124"],
      ["share text", "【淘宝】https://item.taobao.com/item.htm?id=760438413422 「Ralph Lauren」", "taobao", "760438413422"],
      ["bare Weidian id", "7663734281", "weidian", "7663734281"],
      ["Oopbuy link", "https://oopbuy.com/product/taobao/760438413422?inviteCode=x", "taobao", "760438413422"],
      ["KakoBuy link", "https://www.kakobuy.com/item/details?url=https%3A%2F%2Fweidian.com%2Fitem.html%3FitemID%3D7663734281&affcode=x", "weidian", "7663734281"],
      ["USFans 1688 link", "https://www.usfans.com/product/1/943758051124", "1688", "943758051124"],
      ["Hubbuy link", "https://www.hubbuy.com/en/product/2/7663734281?inviteCode=x", "weidian", "7663734281"],
      ["CSSBuy link", "https://www.cssbuy.com/shop/goodsDetail?type=micro&id=7663734281", "weidian", "7663734281"],
      ["Sugargoo link", "https://www.sugargoo.com/#/home/productDetail?productLink=https%3A%2F%2Fdetail.1688.com%2Foffer%2F943758051124.html", "1688", "943758051124"],
      ["Joyagoo link", "https://joyagoo.com/product?id=1001850548644&platform=TAOBAO", "taobao", "1001850548644"],
      ["MyCNBox link", "https://mycnbox.com/goodsDetail?mallType=1688&itemId=943758051124&referId=x", "1688", "943758051124"],
      ["site find link", "https://www.puroclassico.com/product/7663734281", "weidian", "7663734281"],
    ];
    for (const [name, text, pl, id] of cases) {
      await p.fill("#q", text);
      await p.waitForTimeout(150);
      const got = await p.evaluate(() => ({
        primary: document.getElementById("primary").href,
        primaryText: document.getElementById("primary").textContent.trim(),
        others: [...document.querySelectorAll("#agents a")].map(a => [a.dataset.agent, a.href]),
        checked: (document.querySelector('.chips [aria-checked="true"]') || {}).textContent,
        hidden: document.getElementById("result").hidden,
      }));
      const exp = expectedLinks(pl, id);
      const all = [[DEF, got.primary]].concat(got.others);
      const sameOrder = all.map(x => x[0]).join() === exp.map(x => x[0]).join();
      const bad = exp.filter(([k, u], i) => !all[i] || all[i][0] !== k || all[i][1] !== u);
      check(`popup: ${name} -> ${pl} ${id}, all ${exp.length} agents in the site's order`, !got.hidden && got.checked && got.checked.trim().toLowerCase() === pl && sameOrder && !bad.length && got.primaryText === `Open on ${DEF_NAME}`,
        bad.length ? "mismatch: " + bad.map(b => b[0]).join(",") : `primary ${got.primaryText}`);
    }
    for (const [name, text, expectHint] of [["share short link", "https://m.tb.cn/h.5Xyz", /share link/], ["shop link", "https://shop1234567.v.weidian.com/?userid=1234567", /shop link/], ["junk", "hello", /No item ID/]]) {
      await p.fill("#q", text);
      await p.waitForTimeout(120);
      const r = await p.evaluate(() => ({ hint: document.getElementById("hint").textContent, hidden: document.getElementById("result").hidden }));
      check(`popup: ${name} shows a hint`, r.hidden && expectHint.test(r.hint), r.hint);
    }
    // the platform chips correct a guessed marketplace
    await p.fill("#q", "760438413422");
    await p.waitForTimeout(150);
    await p.click('.chips [data-pl="1688"]');
    const chip = await p.evaluate(() => document.getElementById("primary").href);
    check("popup: picking 1688 for a bare id rebuilds the links", chip === SITE.AGENTS[DEF].build({ platform: "1688", id: "760438413422" }), chip);
    // other agents: the first seven, then "9 more"
    await p.fill("#q", "https://weidian.com/item.html?itemID=7663734281");
    await p.waitForTimeout(150);
    const ag1 = await p.evaluate(() => ({ shown: [...document.querySelectorAll("#agents a:not([hidden])")].length, more: (document.querySelector("#agents button.more") || {}).textContent }));
    await p.click("#agents button.more");
    const ag2 = await p.evaluate(() => [...document.querySelectorAll("#agents a:not([hidden])")].length);
    check("popup: 7 other agents, then '9 more' shows the rest", ag1.shown === 7 && ag1.more === "9 more" && ag2 === 16, JSON.stringify([ag1, ag2]));
    // no new-user offer and no invite code on show: the code is only inside the links
    const off = await p.evaluate(c => { const t = document.body.innerText; return { offer: /New to |coupon|sign up/i.test(t), code: t.includes(c) }; }, SITE.REFS[DEF]);
    check("popup: no sign-up offer and no invite code on show", !off.offer && !off.code, JSON.stringify(off));
    // QC strip for an item that has banked photos
    const W = PICK.weidian;
    const qc = await until(() => p.evaluate(() => { const imgs = [...document.querySelectorAll("#qc-row img")]; return imgs.length && imgs.every(i => i.complete) ? { n: imgs.length, w: imgs.map(i => i.naturalWidth), src: imgs[0].src, sub: document.getElementById("qc-sub").textContent, link: document.getElementById("qc-link").href, text: document.getElementById("qc-link").textContent.trim() } : null; }));
    check(`popup: QC strip shows the banked photos of weidian/${W.id} (photo links carry b=3) and the find link`, qc && qc.n === Math.min(W.stored, 5) && qc.w.every(x => x > 0) && /b%3D3/.test(qc.src) && qc.link === `https://www.puroclassico.com/product/${W.id}` && qc.text === "See all", JSON.stringify(qc && { n: qc.n, sub: qc.sub, link: qc.link, text: qc.text }));
    // a find that sells on another listing now (a partner swap): on that listing, the find's own QC photos and the find's page
    const SWP = swapPick("953406678555");
    if (SWP) {
      await p.fill("#q", `https://weidian.com/item.html?itemID=${SWP.target}`);
      const sq = await until(() => p.evaluate(f => { const imgs = [...document.querySelectorAll("#qc-row img")]; return imgs.length && imgs.every(i => i.complete) && document.getElementById("qc-link").href.endsWith("/product/" + f) ? { n: imgs.length, w: imgs.map(i => i.naturalWidth), src: decodeURIComponent(imgs[0].src), link: document.getElementById("qc-link").href } : null; }, SWP.find), 12000);
      check(`popup: swapped find ${SWP.find} on weidian/${SWP.target} shows the photos banked for ${SWP.own}, and links the find`, sq && sq.n === Math.min(SWP.stored, 5) && sq.w.every(x => x > 0)
        && sq.src.includes(`/qc/${SWP.own.replace("/", "-")}-0.webp`) && sq.link === `https://www.puroclassico.com/product/${SWP.find}`, JSON.stringify(sq && { n: sq.n, src: sq.src.slice(-60), link: sq.link }));
      await p.fill("#q", "https://weidian.com/item.html?itemID=7663734281");
      await p.waitForTimeout(600);
    } else skip("popup: swapped find shows its own QC photos", "no swapped find with banked photos in the site data");
    // an item the site does not list, with photos it looked up and kept: the photos, and no link to a page that is not there
    await p.fill("#q", "https://weidian.com/item.html?itemID=7779617259");
    const nx = await until(() => p.evaluate(() => { const s = document.getElementById("qc-sub").textContent, im = [...document.querySelectorAll("#qc-row img")]; const mine = im.length && im.every(i => i.complete) && decodeURIComponent(im[0].src).includes("7779617259"); return !mine && s !== "No QC photos yet" ? null : { sub: s, n: im.length, w: im.map(i => i.naturalWidth), src: im[0] ? decodeURIComponent(im[0].src) : "", link: !document.getElementById("qc-link").hidden, a: im[0] ? im[0].parentElement.href : "" }; }), 30000);
    if (nx && nx.n) check("popup: an item the site does not list shows the photos kept from its lookup, without a link to the site", nx.n >= 3 && nx.w.every(x => x >= 480) && nx.src.includes("/products/qc-x/weidian-7779617259-0.webp") && !nx.link && nx.a.includes("/api/img?u="), JSON.stringify({ sub: nx.sub, n: nx.n, link: nx.link }));
    else skip("popup: an item the site does not list shows the photos kept from its lookup", "the site has no photos of the test item (live lookups off?)");
    await p.fill("#q", "https://weidian.com/item.html?itemID=7663734281");
    await p.waitForTimeout(600);
    // copy
    await ctx.grantPermissions(["clipboard-read", "clipboard-write"], { origin: `chrome-extension://${EXT_ID}` }).catch(() => {});
    await p.click("#copy");
    await p.waitForTimeout(200);
    const copied = await p.evaluate(async () => ({ label: document.getElementById("copy-t").textContent, clip: await navigator.clipboard.readText().catch(() => null) }));
    check("popup: Copy puts the agent link on the clipboard", copied.label === "Copied" && (copied.clip === null || copied.clip === SITE.AGENTS[DEF].build({ platform: "weidian", id: "7663734281" })), JSON.stringify(copied));
    // QC lookup that fails: a message and "Try again", which asks again (not a remembered failure)
    await sw.evaluate(() => { self.__realFetch = self.__realFetch || self.fetch; self.fetch = () => Promise.reject(new TypeError("offline")); });
    await p.fill("#q", "https://weidian.com/item.html?itemID=5550001234");
    const er = await until(() => p.evaluate(() => { const b = document.querySelector("#qc-row button"); return b ? { sub: document.getElementById("qc-sub").textContent, btn: b.textContent } : null; }), 8000);
    await sw.evaluate(() => { self.fetch = self.__realFetch; });
    await p.click("#qc-row button");
    const er2 = await until(() => p.evaluate(() => { const s = document.getElementById("qc-sub").textContent; return /^(?:No QC photos yet|\d+ photos?|\d+ on record)$/.test(s) ? s : null; }), 10000);
    check("popup: a failed QC lookup says so, and Try again asks again", er && er.sub === "Could not load photos" && er.btn === "Try again" && er2, JSON.stringify([er, er2]));
    check("popup: carries the commission note", await p.evaluate(() => /Agent links include invite codes\. We may earn a commission at no cost to you\./.test(document.body.innerText)));
    check("popup: no script errors", !errs.length, errs.join(" | "));
    await p.close();
  }

  // ------------------------------------------------------------------ settings and welcome page
  if (want("options")) {
    const p = await ctx.newPage();
    const errs = [];
    p.on("pageerror", e => errs.push(e.message));
    await p.goto(`chrome-extension://${EXT_ID}/options/options.html#welcome`);
    await p.waitForTimeout(700);
    const w = await p.evaluate(() => ({
      welcome: !document.getElementById("welcome").hidden, step2: document.getElementById("w-agent").textContent,
      agent: document.getElementById("agent").value, label: document.getElementById("agent").selectedOptions[0].textContent,
      text: document.body.innerText, feats: [...document.querySelectorAll("#features input")].map(i => i.id),
      folded: !document.getElementById("adv").open && !document.getElementById("privacy").open,
    }));
    check(`welcome page: steps, ${DEF_NAME} as the agent`, w.welcome && w.step2 === `Click "Open in ${DEF_NAME}"` && w.agent === DEF && w.label === DEF_NAME, JSON.stringify({ step2: w.step2, agent: w.agent, label: w.label }));
    check("settings: no sign-up offer, no invite code, no site name on show", !/New to |coupon|Puro Classico|puroclassico/i.test(w.text) && !w.text.includes(SITE.REFS[DEF]));
    check("settings: four feature switches, Advanced and Privacy start folded", JSON.stringify(w.feats) === JSON.stringify(["f-button", "f-qc", "f-prices", "f-popups"]) && w.folded, JSON.stringify([w.feats, w.folded]));
    check("settings: carries the commission note", /Agent links include invite codes\. We may earn a commission at no cost to you\./.test(w.text));
    await p.selectOption("#agent", "mycnbox");
    await p.waitForTimeout(300);
    const saved = (await getSettings()).agent;
    const step2 = await p.evaluate(() => document.getElementById("w-agent").textContent);
    check("settings: picking MyCNBox saves it", saved === "mycnbox" && step2 === 'Click "Open in MyCNBox"', JSON.stringify([saved, step2]));
    // Advanced: the pop-up sites, the panel corner and the photo source
    await p.click("#adv summary");
    await p.click("#p-kakobuy", { force: true });
    await p.click('.seg button[data-dock="left"]');
    await p.waitForTimeout(300);
    const s2 = await getSettings();
    const adv = await p.evaluate(() => ({ sites: document.querySelectorAll("#sites-popups input").length, src: document.querySelector("#connected label").textContent }));
    check("settings: Advanced holds the 17 pop-up sites, the corner and the photo source", adv.sites === 17 && adv.src === "www.puroclassico.com" && s2.popupSites.kakobuy === false && s2.dock === "left", JSON.stringify([adv, s2.popupSites, s2.dock]));
    await setSettings({ agent: DEF, popupSites: {}, dock: "right" });
    await p.setViewportSize({ width: 360, height: 800 });
    await p.waitForTimeout(200);
    const narrow = await p.evaluate(() => document.documentElement.scrollWidth <= 360);
    check("settings: no sideways scroll at 360 px", narrow);
    check("settings: no script errors", !errs.length, errs.join(" | "));
    await p.close();
  }

  // ------------------------------------------------------------------ real Weidian item page
  if (want("weidian")) {
    const W = PICK.weidian;
    const p = await ctx.newPage();
    await p.goto(`https://weidian.com/item.html?itemID=${W.id}`, { waitUntil: "domcontentloaded", timeout: 45000 });
    const d = await until(async () => { const x = await dock(p); return x && x.goHref && x.thumbs.length && x.thumbs.every(i => i.done) ? x : null; }, 25000);
    const exp = SITE.AGENTS[DEF].build({ platform: "weidian", id: W.id });
    check(`weidian: floating button opens the ${DEF_NAME} link`, d && d.goHref === exp && d.goText === `Open in ${DEF_NAME}`, d && `${d.goText} -> ${d.goHref}`);
    check(`weidian: QC panel shows the ${W.stored} banked photos, all loaded`, d && d.thumbs.length === Math.min(W.stored, 8) && d.thumbs.every(i => i.w > 0), d && JSON.stringify(d.thumbs.map(i => i.w)));
    check("weidian: 'See all photos' link to the find", d && d.site && d.site.text === "See all photos" && d.site.href === `https://www.puroclassico.com/product/${W.id}`, d && JSON.stringify(d.site));
    const shown = await p.evaluate(c => { const t = document.querySelector("haul-helper").shadowRoot.textContent; return { offer: /New to |coupon|sign up/i.test(t), code: t.includes(c), name: /Puro Classico/i.test(t) }; }, SITE.REFS[DEF]);
    check("weidian: no sign-up offer, invite code or site name on show", d && !d.offer && !shown.offer && !shown.code && !shown.name, JSON.stringify(shown));
    const usd = fxLabel(1200, RATES.rates.USD, "USD");
    const fx = await until(() => p.evaluate(l => { const a = [...document.querySelectorAll("hh-fx")].map(e => e.parentElement.textContent.replace(/\s+/g, " ").trim()); return a.some(s => s.includes(l)) ? a : null; }, usd), 8000);
    check(`weidian: CNY price ¥1200 shows "${usd}" next to it`, fx && fx.some(s => /1200/.test(s) && s.includes(usd)), JSON.stringify(fx));
    // .price-wrap > .cur-price both have "price" in their class: the price gets one label, not one each (fixed in 1.1.1)
    const twice = fx && fx.filter(s => s.split(usd).length > 2);
    check("weidian: no price is labelled twice", fx && !twice.length, JSON.stringify(fx));
    await p.screenshot({ path: path.join(SHOTS, "test-weidian-usd.png") });
    await setSettings({ currency: "EUR" });
    const eur = fxLabel(1200, RATES.rates.EUR, "EUR");
    const fx2 = await until(() => p.evaluate(l => { const a = [...document.querySelectorAll("hh-fx")].map(e => e.textContent); return a.includes(l) ? a : null; }, eur), 6000);
    check(`weidian: switching to EUR updates the price live ("${eur}")`, !!fx2, JSON.stringify(fx2));
    // the agent menu lists all 17 agents, own agent first
    const menu = await p.evaluate(() => { const r = document.querySelector("haul-helper").shadowRoot; r.querySelector(".go .more").click(); return [...r.querySelectorAll(".menu a")].map(a => a.href); });
    const exp2 = expectedLinks("weidian", W.id).map(x => x[1]);
    check(`weidian: agent menu has all ${exp2.length} agent links in the site's order`, JSON.stringify(menu) === JSON.stringify(exp2), `${menu.length} links`);
    // photo viewer: opens on a thumbnail, arrows move, Escape closes
    await p.evaluate(() => { const r = document.querySelector("haul-helper").shadowRoot; r.querySelector(".go .more").click(); });   // close the menu
    const host = p.locator("haul-helper");
    await host.locator(".grid .th").nth(1).click();
    const lb1 = await p.evaluate(() => { const r = document.querySelector("haul-helper").shadowRoot, lb = r.querySelector(".lb"); return lb ? { src: lb.querySelector("img").src, cap: lb.querySelector(".cap span").textContent } : null; });
    await p.keyboard.press("ArrowRight");
    const lb2 = await p.evaluate(() => { const r = document.querySelector("haul-helper").shadowRoot; return r.querySelector(".lb .cap span").textContent; });
    await p.keyboard.press("Escape");
    const lb3 = await p.evaluate(() => !!document.querySelector("haul-helper").shadowRoot.querySelector(".lb"));
    const nTh = Math.min(W.stored, 8);
    check("weidian: photo viewer opens, steps with arrows, closes with Escape", lb1 && lb1.cap === `2 / ${nTh}` && lb2 === `3 / ${nTh}` && !lb3, JSON.stringify([lb1 && lb1.cap, lb2, lb3]));
    await p.screenshot({ path: path.join(SHOTS, "test-weidian-eur.png") });
    // left corner setting
    await setSettings({ dock: "left" });
    const left = await until(() => p.evaluate(() => { const d = document.querySelector("haul-helper").shadowRoot.querySelector(".dock"); const r = d.getBoundingClientRect(); return d.classList.contains("left") && r.left < 40 ? Math.round(r.left) : null; }), 4000);
    check("weidian: dock moves to the left corner from settings", left != null, "left=" + left);
    await setSettings({ dock: "right" });
    // a small window: the QC panel starts folded, the dock clears the page's bottom bar, nothing runs off screen
    await p.setViewportSize({ width: 400, height: 740 });
    const sm = await until(() => p.evaluate(() => { const r = document.querySelector("haul-helper").shadowRoot, b = r.querySelector(".qc-body"), d = r.querySelector(".dock").getBoundingClientRect(); return b && b.hidden ? { folded: true, left: Math.round(d.left), bottom: Math.round(innerHeight - d.bottom) } : null; }), 4000);
    check("weidian: in a phone-sized window the QC panel folds and the dock fits", sm && sm.folded && sm.left >= 0 && sm.bottom >= 60, JSON.stringify(sm));
    await p.screenshot({ path: path.join(SHOTS, "test-weidian-small.png") });
    await p.setViewportSize({ width: 1280, height: 800 });
    // the toolbar popup on this tab: knows the item on the page
    await p.bringToFront();
    const tabId = await sw.evaluate(async () => (await chrome.tabs.query({ active: true, lastFocusedWindow: true }))[0].id);
    const pop = await ctx.newPage();
    await pop.addInitScript(id => { chrome.tabs.query = async () => [{ id }]; }, tabId);
    await pop.goto(`chrome-extension://${EXT_ID}/popup/popup.html`);
    const pv = await until(() => pop.evaluate(() => { const v = document.getElementById("q").value; return v ? { v, label: document.getElementById("q-label").textContent, primary: document.getElementById("primary").href } : null; }), 5000);
    check("popup on the Weidian tab: prefilled with the page's item", pv && pv.v === `https://weidian.com/item.html?itemID=${W.id}` && pv.label === "Item on this page" && pv.primary === exp, JSON.stringify(pv));
    await pop.close();
    await setSettings({ currency: "USD" });
    // hide for this page
    await p.evaluate(() => document.querySelector("haul-helper").shadowRoot.querySelector(".hide").click());
    const gone = await p.evaluate(() => !document.querySelector("haul-helper"));
    check("weidian: the hide button removes the dock from this page", gone);
    await p.close();
  }

  // ------------------------------------------------------------------ stubs for Taobao, Tmall and 1688 (they need a login headless)
  if (want("stubs")) {
    const stub = (title, priceHtml) => `<!doctype html><html><head><meta charset="utf-8"><title>${title}</title></head>
      <body style="font:16px sans-serif;padding:40px"><h1>${title}</h1>${priceHtml}</body></html>`;
    await ctx.route("https://item.taobao.com/**", r => r.fulfill({ contentType: "text/html", body: stub("Taobao stub",
      '<div class="price" id="p1"><span>¥</span><span>240</span><span>.00</span></div><p id="p2">Range ¥128 - 256</p><p id="p3">Shipping ￥10.00</p><p id="p4"><span>CN¥</span><em>1,288</em></p>') }));
    await ctx.route("https://detail.tmall.com/**", r => r.fulfill({ contentType: "text/html", body: stub("Tmall stub", '<p id="p1">¥ 99.50</p>'
      + '<style>.cur-price::before{content:"¥"}</style><div class="price-wrap" id="p5"><span class="cur-price"> 54 </span></div>') }));
    await ctx.route("https://detail.1688.com/**", r => r.fulfill({ contentType: "text/html", body: stub("1688 stub", '<p id="p1">45.00元</p><p id="p2">CNY 30</p>') }));
    const T = PICK.taobao, O = PICK["1688"];
    const S = [
      ["Taobao", `https://item.taobao.com/item.htm?id=${T.id}`, "taobao", T],
      ["Tmall", `https://detail.tmall.com/item.htm?id=${T.id}`, "taobao", T],
      ["1688", `https://detail.1688.com/offer/${O.id}.html`, "1688", O],
    ];
    for (const [name, url, pl, it] of S) {
      const p = await ctx.newPage();
      await p.goto(url);
      const d = await until(async () => { const x = await dock(p); return x && x.goHref && x.thumbs.length && x.thumbs.every(i => i.done) ? x : null; }, 20000);
      const exp = SITE.AGENTS[DEF].build({ platform: pl, id: it.id });
      check(`stub ${name}: button opens ${exp}`, d && d.goHref === exp, d && d.goHref);
      check(`stub ${name}: QC panel shows the banked photos of ${pl}/${it.id}`, d && d.thumbs.length === Math.min(it.stored, 8) && d.thumbs.every(i => i.w > 0), d && `${d.thumbs.length} photos, ${d.qcSub}`);
      const fx = await p.evaluate(() => Object.fromEntries([...document.querySelectorAll("[id^=p]")].map(e => [e.id, (e.querySelector("hh-fx") || (e.nextElementSibling && e.nextElementSibling.tagName === "HH-FX" ? e.nextElementSibling : null) || {}).textContent || null])));
      check(`stub ${name}: prices converted`, Object.values(fx).every(Boolean), JSON.stringify(fx));
      if (name === "Tmall") {
        const l54 = fxLabel(54, RATES.rates.USD, "USD");
        const css = await p.evaluate(() => [...document.querySelectorAll("#p5 hh-fx")].map(e => e.parentElement.className + " " + e.textContent));
        check(`stub Tmall: a yen sign drawn by CSS inside a price wrapper gets one label (${l54})`, css.length === 1 && css[0] === "cur-price " + l54, JSON.stringify(css));
        // the price changes (SKU picked): still one label, with the new amount
        const l60 = fxLabel(60, RATES.rates.USD, "USD");
        await p.evaluate(() => { document.querySelector("#p5 .cur-price").firstChild.data = " 60 "; });
        const css2 = await until(() => p.evaluate(l => { const a = [...document.querySelectorAll("#p5 hh-fx")].map(e => e.textContent); return a.length === 1 && a[0] === l ? a : null; }, l60), 4000);
        check(`stub Tmall: it follows a price change (${l60}), still one label`, !!css2, JSON.stringify(css2));
      }
      if (name === "Taobao") {
        check("stub Taobao: ¥240.00 split over three elements reads as one price", fx.p1 === fxLabel(240, RATES.rates.USD, "USD"), fx.p1);
        // a price that changes after load (SKU picked) updates its conversion
        const l300 = fxLabel(300, RATES.rates.USD, "USD");
        await p.evaluate(() => { document.querySelector("#p1 span:nth-child(2)").textContent = "300"; });
        const upd = await until(() => p.evaluate(l => { const t = document.querySelector("#p1 hh-fx").textContent; return t === l ? t : null; }, l300), 4000);
        check(`stub Taobao: conversion follows a price change (${l300})`, !!upd, upd);
        await p.screenshot({ path: path.join(SHOTS, "test-taobao-stub.png") });
      }
      if (name === "1688") check(`stub 1688: "${Math.min(O.stored, 8)} of ${O.count}"`, d && d.qcSub === (O.count > Math.min(O.stored, 8) ? `${Math.min(O.stored, 8)} of ${O.count}` : `${O.count} photos`), d && d.qcSub);
      await p.close();
    }
    // an item with nothing banked
    const p = await ctx.newPage();
    await p.goto("https://item.taobao.com/item.htm?id=123456789012");
    const d = await until(async () => { const x = await dock(p); return x && x.qcSub === "No QC photos yet" ? x : null; }, 15000);
    const opened = d && await p.evaluate(() => { const r = document.querySelector("haul-helper").shadowRoot; return r.querySelector(".msg") ? r.querySelector(".msg").textContent : null; });
    check("stub: an item the site does not have, without photos: 'No QC photos yet' and no link to a page that is not there", d && opened === "No QC photos yet" && !d.site, JSON.stringify(d && d.site));
    await p.close();
    await ctx.unrouteAll({ behavior: "ignoreErrors" });
  }

  // ------------------------------------------------------------------ agent product pages
  if (want("agents")) {
    const W = PICK.weidian;
    const p = await ctx.newPage();
    await p.goto(`https://www.litbuy.com/product/weidian/${W.id}?inviteCode=N3GYNRNL7`, { waitUntil: "domcontentloaded", timeout: 45000 });
    const d = await until(async () => { const x = await dock(p); return x && x.thumbs.length && x.thumbs.every(i => i.done) ? x : null; }, 25000);
    check("agent page (Litbuy): QC panel shows photos, no agent button and no offer", d && d.thumbs.length === Math.min(W.stored, 8) && d.goHidden && !d.offer, d && `${d.thumbs.length} photos, button hidden ${d.goHidden}`);
    await p.waitForTimeout(3000);
    const usd = await p.evaluate(() => [...document.querySelectorAll("hh-fx")].map(e => e.parentElement.textContent.replace(/\s+/g, " ").trim()));
    await setSettings({ currency: "EUR" });
    const eurL = fxLabel(1200, RATES.rates.EUR, "EUR");
    const eur = await until(() => p.evaluate(l => { const a = [...document.querySelectorAll("hh-fx")].map(e => e.textContent); return a.includes(l) ? a : null; }, eurL), 8000);
    check(`agent page (Litbuy): no USD added where the agent shows USD; "${eurL}" added when EUR is picked`, !usd.some(s => /CNY 1200/.test(s)) && !!eur, `usd: ${JSON.stringify(usd).slice(0, 160)} eur: ${JSON.stringify(eur).slice(0, 200)}`);
    await p.screenshot({ path: path.join(SHOTS, "test-litbuy-eur.png") });
    await setSettings({ currency: "USD" });
    await p.close();
    // a single-page agent site: the item changes with history.pushState, the panel follows
    const O = PICK["1688"];
    const spa = `<!doctype html><html><head><meta charset="utf-8"><title>SPA stub</title></head><body style="font:16px sans-serif;padding:40px">
      <h1 id="t">Weidian item</h1><p>CNY 1200</p><button id="go" onclick="history.pushState({},'','/product/1688/${O.id}');document.getElementById('t').textContent='1688 item'">Next item</button>
      <button id="home" onclick="history.pushState({},'','/');document.getElementById('t').textContent='Home'">Home</button></body></html>`;
    await ctx.route("https://oopbuy.com/**", r => r.fulfill({ contentType: "text/html", body: spa }));
    const q = await ctx.newPage();
    await q.goto(`https://oopbuy.com/product/weidian/${W.id}`);
    const a1 = await until(async () => { const x = await dock(q); return x && x.thumbs.length === Math.min(W.stored, 8) ? x : null; }, 15000);
    await q.click("#go");
    const a2 = await until(async () => { const x = await dock(q); return x && x.thumbs.length === Math.min(O.stored, 8) && new RegExp(`(?:^| )${O.count}(?: |$)`).test(x.qcSub || "") ? x : null; }, 15000);
    await q.click("#home");
    const a3 = await until(() => q.evaluate(() => !document.querySelector("haul-helper")), 5000);
    check("agent SPA (Oopbuy stub): panel follows pushState to the next item and leaves on a non-item page", a1 && a2 && a3, `${a1 && a1.qcSub} -> ${a2 && a2.qcSub} -> gone ${a3}`);
    await q.close();
    await ctx.unrouteAll({ behavior: "ignoreErrors" });
  }

  // ------------------------------------------------------------------ pop-up closer
  if (want("closer")) {
    // real Boonbuy and Hipobuy pages: promo pop-ups go, security checks stay
    for (const [name, url, gone, stay] of [
      ["Boonbuy", "https://boonbuy.com/product/weidian/7663734281?inviteCode=NA6R4R4EC", [".modal-overlay:has(.coupon-area)", ".popup-overlay:has(.popup-image)"], ["#cf-turnstile-overlay"]],
      ["Hipobuy", "https://hipobuy.com/product/weidian/7663734281?inviteCode=6DJ8GVKLE", [".coupon-popup-overlay"], [".machine-verification-modal", ".ivu-modal-mask"]],
    ]) {
      const p = await ctx.newPage();
      await p.goto(url, { waitUntil: "domcontentloaded", timeout: 45000 }).catch(() => {});
      await p.waitForTimeout(14000);
      const st = await p.evaluate(([g, s]) => {
        const vis = sel => [...document.querySelectorAll(sel)].map(e => getComputedStyle(e).display !== "none");
        const ours = sel => [...document.querySelectorAll(sel)].filter(e => e.closest("[data-haul-helper]")).length;
        return { gone: g.map(x => [x, vis(x)]), stay: s.map(x => [x, vis(x).some(Boolean), ours(x)]) };
      }, [gone, stay]);
      const shown = st.gone.some(([, v]) => v.length), goneOk = st.gone.every(([, v]) => v.every(x => !x));
      const stayOk = st.stay.every(([, , ours]) => !ours);   // never touched by us (shown when the site put one up)
      check(`closer (${name}, live site): security check never touched`, stayOk, JSON.stringify(st.stay));
      if (shown) check(`closer (${name}, live site): promo pop-ups hidden`, goneOk, JSON.stringify(st.gone));
      else skip(`closer (${name}, live site): promo pop-ups hidden`, `the site showed no promo pop-up this run${st.stay.some(([, vis]) => vis) ? " (its security check held the headless browser)" : ""}`);
      await p.screenshot({ path: path.join(SHOTS, `test-${name.toLowerCase()}-closer.png`) });
      await p.close();
    }
    // stub agent pages: what must go and what must stay
    const page1 = `<!doctype html><html><head><meta charset="utf-8"><title>Agent stub</title><style>
      .ov{position:fixed;inset:0;background:rgba(0,0,0,.5);z-index:999;display:flex;align-items:center;justify-content:center}
      .box{background:#fff;padding:30px;border-radius:12px}</style></head>
      <body style="font:16px sans-serif;padding:40px"><h1>Product</h1><p>Price ¥199</p>
      <script>setTimeout(function(){
        var o=document.createElement('div');o.className='ov';o.id='promo';o.innerHTML='<div class="box"><h2>New user coupon</h2><p>Get $20 off your first haul</p><button>Claim</button></div>';document.body.appendChild(o);
        var i=document.createElement('div');i.className='ov activity-dialog';i.id='imgpromo';i.innerHTML='<div class="box"><img alt="" src="data:image/gif;base64,R0lGODlhAQABAAAAACw="></div>';document.body.appendChild(i);
        document.body.style.overflow='hidden';
      },600);</script></body></html>`;
    const page2 = `<!doctype html><html><head><meta charset="utf-8"><title>Agent stub 2</title><style>
      .ov{position:fixed;inset:0;background:rgba(0,0,0,.5);z-index:999;display:flex;align-items:center;justify-content:center}
      .box{background:#fff;padding:30px;border-radius:12px}</style></head>
      <body style="font:16px sans-serif;padding:40px"><h1>Product</h1><button id="open">Size guide</button>
      <div class="ov" id="login"><form class="box"><h2>Welcome back</h2><p>Sign up bonus waiting</p><input type="email"><input type="password"><button>Go</button></form></div>
      <div class="ov" id="notice" style="z-index:998"><div class="box"><h2>Risk reminder</h2><p>Brand items may be held at customs. Claim your coupon later.</p></div></div>
      <script>document.getElementById('open').onclick=function(){var o=document.createElement('div');o.className='ov';o.id='user';o.style.zIndex=1000;o.innerHTML='<div class="box">Big sale size guide: S M L</div>';document.body.appendChild(o);};</script>
      </body></html>`;
    await ctx.route("https://www.kakobuy.com/hh-stub-1", r => r.fulfill({ contentType: "text/html", body: page1 }));
    await ctx.route("https://www.kakobuy.com/hh-stub-2", r => r.fulfill({ contentType: "text/html", body: page2 }));
    await ctx.route("https://www.kakobuy.com/login", r => r.fulfill({ contentType: "text/html", body: page1 }));
    const vis = (p, ids) => p.evaluate(ids => Object.fromEntries(ids.map(i => { const e = document.getElementById(i); return [i, e ? getComputedStyle(e).display !== "none" : null]; })), ids);

    let p = await ctx.newPage();
    await p.goto("https://www.kakobuy.com/hh-stub-1");
    await p.waitForTimeout(4000);
    let v = await vis(p, ["promo", "imgpromo"]);
    const scroll = await p.evaluate(() => document.body.style.overflow);
    check("closer stub: text promo and image promo hidden, scrolling given back", v.promo === false && v.imgpromo === false && scroll === "", JSON.stringify(v) + " overflow=" + JSON.stringify(scroll));
    // in-app navigation to a checkout page: stop there, but keep closed what was closed
    await p.evaluate(() => history.pushState({}, "", "/checkout"));
    await p.waitForTimeout(1500);
    const kept = await vis(p, ["promo", "imgpromo"]);
    check("closer stub: in-app move to /checkout keeps the closed pop-ups closed", kept.promo === false && kept.imgpromo === false, JSON.stringify(kept));
    await p.evaluate(() => history.pushState({}, "", "/hh-stub-1"));
    await setSettings({ popupSites: { kakobuy: false } });
    await p.waitForTimeout(800);
    v = await vis(p, ["promo", "imgpromo"]);
    check("closer stub: turning KakoBuy off puts them back", v.promo === true && v.imgpromo === true, JSON.stringify(v));
    await setSettings({ popupSites: {} });
    await p.close();

    p = await ctx.newPage();
    await p.goto("https://www.kakobuy.com/hh-stub-2");
    await p.waitForTimeout(1500);
    await p.evaluate(() => document.getElementById("login").remove());   // so the button can be clicked
    await p.evaluate(() => { document.getElementById("notice").style.pointerEvents = "none"; });
    await p.click("#open");
    await p.waitForTimeout(4000);
    v = await vis(p, ["notice", "user"]);
    check("closer stub: notice and a dialog the person opened stay", v.notice === true && v.user === true, JSON.stringify(v));
    await p.close();
    p = await ctx.newPage();
    await p.goto("https://www.kakobuy.com/hh-stub-2");
    await p.waitForTimeout(4000);
    v = await vis(p, ["login"]);
    check("closer stub: login form overlay stays", v.login === true, JSON.stringify(v));
    await p.close();
    p = await ctx.newPage();
    await p.goto("https://www.kakobuy.com/login");
    await p.waitForTimeout(4000);
    v = await vis(p, ["promo"]);
    const fxOnLogin = await p.evaluate(() => document.querySelectorAll("hh-fx").length);
    check("closer stub: nothing is touched on a login page (no pop-up closing, no price labels)", v.promo === true && fxOnLogin === 0, JSON.stringify(v) + " fx=" + fxOnLogin);
    await p.close();
    await ctx.unrouteAll({ behavior: "ignoreErrors" });
  }

  // ------------------------------------------------------------------ rates: at most one fetch a day
  if (want("rates")) {
    const a = await sw.evaluate(async () => (await chrome.storage.local.get("hhRates")).hhRates);
    const p = await ctx.newPage();
    await p.goto(`chrome-extension://${EXT_ID}/options/options.html`);
    await p.waitForTimeout(1200);
    const note = await p.evaluate(() => document.getElementById("rates-note").textContent);
    await p.close();
    const b = await sw.evaluate(async () => (await chrome.storage.local.get("hhRates")).hhRates);
    check("rates: live file stored, not fetched again within the day", a && b && a.tried === b.tried && b.live && b.live.rates.USD > 0, `tried ${a && new Date(a.tried).toISOString()}; ${note}`);
    // no daily file at all (offline): the built-in table answers
    const fb = await sw.evaluate(() => { const x = builtIn(); return { source: x.source, usd: x.rates.USD, all: HH.CURRENCIES.every(c => x.rates[c] > 0) }; });
    check("rates: the built-in table covers every currency", fb.source === "built-in" && fb.all && fb.usd > 0, JSON.stringify(fb));
  }

  check("service worker: no errors", !t.errors.length, t.errors.join(" | "));
  await t.close();
  const ran = results.filter(r => !r.skipped), failed = ran.filter(r => !r.ok), skipped = results.length - ran.length;
  console.log(`\n${ran.length - failed.length}/${ran.length} passed${skipped ? `, ${skipped} skipped` : ""}`);
  fs.mkdirSync(path.join(__dirname, "..", "work"), { recursive: true });
  fs.writeFileSync(path.join(__dirname, "..", "work", "e2e-results.json"), JSON.stringify(results, null, 2));
  process.exit(failed.length ? 1 : 0);
})().catch(e => { console.error("CRASH", e); process.exit(2); });
