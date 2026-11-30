// Quick check: the extension loads, the worker answers, the popup and options pages open without errors.
const { launch } = require("./harness");
(async () => {
  const t = await launch();
  const { ctx, sw, id, errors } = t;
  console.log("extension id", id);
  const pe = [];
  for (const u of ["popup/popup.html", "options/options.html"]) {
    const p = await ctx.newPage();
    p.on("pageerror", e => pe.push(u + ": " + e.message));
    p.on("console", m => { if (m.type() === "error") pe.push(u + " console: " + m.text()); });
    await p.goto(`chrome-extension://${id}/${u}`);
    await p.waitForTimeout(1500);
    console.log(u, "title:", await p.title());
    await p.close();
  }
  const rates = await sw.evaluate(async () => (await chrome.storage.local.get("hhRates")).hhRates);
  console.log("rates stored:", JSON.stringify(rates).slice(0, 300));
  console.log("errors:", JSON.stringify(errors.concat(pe)));
  await t.close();
})().catch(e => { console.error("FAIL", e); process.exit(1); });
