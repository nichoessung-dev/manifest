// Screenshots of the extension's own pages for a visual check: the popup (empty, and on a Weidian item tab), the settings
// page (wide and phone width) and the welcome page, in light and dark. Usage: node tests/ui-shots.js -> shots/ui-*.png
const path = require("path");
const { launch } = require("./harness");
const OUT = path.join(__dirname, "..", "shots");
const ITEM = process.env.HH_ITEM || "7852809979";
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  for (const scheme of ["light", "dark"]) {
    const t = await launch({ colorScheme: scheme, scale: 2 });
    const { ctx, sw, id } = t;
    const shot = async (p, name, full) => { await p.screenshot({ path: path.join(OUT, `ui-${name}-${scheme}.png`), fullPage: !!full }); console.log(`ui-${name}-${scheme}.png`); };
    // the popup with nothing in it
    const e = await ctx.newPage();
    await e.setViewportSize({ width: 368, height: 600 });
    await e.goto(`chrome-extension://${id}/popup/popup.html`);
    await sleep(800);
    const he = await e.evaluate(() => Math.ceil(document.querySelector("footer").getBoundingClientRect().bottom));
    await e.setViewportSize({ width: 368, height: he });
    await shot(e, "popup-empty");
    await e.close();
    // the popup over a Weidian item tab: the item is filled in
    const w = await ctx.newPage();
    await w.goto(`https://weidian.com/item.html?itemID=${ITEM}`, { waitUntil: "domcontentloaded", timeout: 45000 }).catch(() => {});
    await sleep(7000);
    await w.bringToFront();
    const tabId = await sw.evaluate(async () => (await chrome.tabs.query({ active: true, lastFocusedWindow: true }))[0].id);
    const p = await ctx.newPage();
    await p.setViewportSize({ width: 368, height: 600 });
    await p.addInitScript(i => { chrome.tabs.query = async () => [{ id: i }]; }, tabId);
    await p.goto(`chrome-extension://${id}/popup/popup.html`);
    await sleep(3500);
    await p.evaluate(() => { document.getElementById("q").blur(); getSelection().removeAllRanges(); });
    const hi = await p.evaluate(() => Math.ceil(document.querySelector("footer").getBoundingClientRect().bottom));
    await p.setViewportSize({ width: 368, height: hi });
    await shot(p, "popup-item");
    await p.close();
    await w.close();
    // settings and the welcome page
    const o = await ctx.newPage();
    await o.setViewportSize({ width: 900, height: 900 });
    await o.goto(`chrome-extension://${id}/options/options.html#welcome`);
    await sleep(1500);
    await shot(o, "welcome");
    await o.goto(`chrome-extension://${id}/options/options.html`);
    await sleep(1200);
    await shot(o, "options", true);
    await o.setViewportSize({ width: 360, height: 800 });
    await sleep(300);
    await shot(o, "options-narrow", true);
    await t.close();
  }
})().catch(e => { console.error(e); process.exit(1); });
