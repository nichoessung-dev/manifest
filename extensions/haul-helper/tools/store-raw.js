// Raw captures for the store screenshots: real pages with the extension running (2x for crisp downscaling).
// The item is an unbranded find (grey sweatpants, weidian 7852809979) with banked QC photos, so no brand shows.
// Usage: node tools/store-raw.js   -> work/raw-*.png
const path = require("path");
const { launch } = require("../tests/harness");
const OUT = path.join(__dirname, "..", "work");
const ITEM = process.env.HH_ITEM || "7852809979";
const sleep = ms => new Promise(r => setTimeout(r, ms));
const NO_BARS = "::-webkit-scrollbar{width:0!important;height:0!important;display:none!important}html{scrollbar-width:none!important}";

async function skipTour(p) {   // Weidian's own first-visit tour covers the page in a new browser profile: step past it
  for (let i = 0; i < 4; i++) { const s = p.getByText("Skip", { exact: true }); if (await s.count()) { await s.first().click().catch(() => {}); await sleep(600); } }
}
(async () => {
  const t = await launch({ scale: 2 });
  const { ctx, sw, id } = t;
  const set = p => sw.evaluate(x => chrome.storage.sync.set(x), p);

  // 1. Weidian item page: QC panel, the Oopbuy button and its new-user offer
  const w = await ctx.newPage();
  await w.goto(`https://weidian.com/item.html?itemID=${ITEM}`, { waitUntil: "domcontentloaded", timeout: 45000 });
  await sleep(9000);
  await skipTour(w);
  await w.mouse.move(10, 10);
  await sleep(1500);
  await w.screenshot({ path: path.join(OUT, "raw-weidian.png") });
  // with the agent menu open
  await w.evaluate(() => document.querySelector("haul-helper").shadowRoot.querySelector(".go .more").click());
  await sleep(500);
  await w.evaluate(() => { const a = document.activeElement; if (a && a.blur) a.blur(); const r = document.querySelector("haul-helper").shadowRoot; if (r.activeElement) r.activeElement.blur(); });
  await w.screenshot({ path: path.join(OUT, "raw-weidian-menu.png") });
  await w.evaluate(() => document.querySelector("haul-helper").shadowRoot.querySelector(".go .more").click());
  // scrolled to the price: CNY with the person's currency next to it
  await w.mouse.wheel(0, 520);
  await sleep(1500);
  await w.screenshot({ path: path.join(OUT, "raw-weidian-price.png") });
  await w.mouse.wheel(0, -520);
  await sleep(600);

  // 2. the popup over the Weidian tab
  await w.bringToFront();
  const tabId = await sw.evaluate(async () => (await chrome.tabs.query({ active: true, lastFocusedWindow: true }))[0].id);
  const p = await ctx.newPage();
  await p.setViewportSize({ width: 368, height: 600 });
  await p.addInitScript(i => { chrome.tabs.query = async () => [{ id: i }]; }, tabId);
  await p.goto(`chrome-extension://${id}/popup/popup.html`);
  await sleep(3500);
  await p.evaluate(() => { document.getElementById("q").blur(); getSelection().removeAllRanges(); });
  const hgt = await p.evaluate(() => Math.ceil(document.querySelector("footer").getBoundingClientRect().bottom));
  await p.screenshot({ path: path.join(OUT, "raw-popup.png"), clip: { x: 0, y: 0, width: 368, height: hgt } });
  await p.close();

  // 3. Litbuy product page in EUR: CNY price with euros next to it, QC panel
  await set({ currency: "EUR" });
  const l = await ctx.newPage();
  await l.goto(`https://www.litbuy.com/product/weidian/${ITEM}?inviteCode=N3GYNRNL7`, { waitUntil: "domcontentloaded", timeout: 45000 });
  await sleep(11000);
  await l.addStyleTag({ content: NO_BARS }).catch(() => {});
  await l.mouse.move(10, 10);
  await l.screenshot({ path: path.join(OUT, "raw-litbuy.png") });
  await set({ currency: "USD" });

  // 4. the settings page: agent, currency and the default agent's new-user ticket; and the welcome page after install
  const o = await ctx.newPage();
  await o.setViewportSize({ width: 856, height: 800 });
  await o.goto(`chrome-extension://${id}/options/options.html`);
  await sleep(1500);
  await o.addStyleTag({ content: NO_BARS });
  await o.screenshot({ path: path.join(OUT, "raw-options.png") });
  await o.goto(`chrome-extension://${id}/options/options.html#welcome`);
  await sleep(1200);
  await o.addStyleTag({ content: NO_BARS });
  await o.screenshot({ path: path.join(OUT, "raw-welcome.png") });

  // 5. the dock alone on a clear page (for the promo tile): the item page address, an empty page with no background
  await ctx.route(`https://weidian.com/item.html?itemID=${ITEM}&hh=tile`, r => r.fulfill({ contentType: "text/html",
    body: '<!doctype html><html style="background:transparent"><head><meta charset="utf-8"></head><body style="margin:0;background:transparent"></body></html>' }));
  const d = await ctx.newPage();
  await d.setViewportSize({ width: 520, height: 640 });
  await d.goto(`https://weidian.com/item.html?itemID=${ITEM}&hh=tile`);
  await sleep(4000);
  const box = await d.evaluate(() => { const r = document.querySelector("haul-helper").shadowRoot.querySelector(".wrap").getBoundingClientRect(); return { x: r.left, y: r.top, width: r.width, height: r.height }; });
  await d.screenshot({ path: path.join(OUT, "raw-dock.png"), omitBackground: true, clip: { x: box.x - 16, y: box.y - 16, width: box.width + 32, height: box.height + 32 } });
  await t.close();
  console.log("done");
})().catch(e => { console.error(e); process.exit(1); });
