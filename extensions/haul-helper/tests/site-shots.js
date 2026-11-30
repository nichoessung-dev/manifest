// Previews of the two site pages at their real addresses: the pages and their pictures come from site/, everything else
// (the stylesheet, fonts, header and footer scripts) from the live site. Light and dark, desktop and phone width.
// Usage: node tests/site-shots.js -> shots/site-*.png (and a check for sideways scroll and script errors)
const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");
const SITE = path.join(__dirname, "..", "site"), OUT = path.join(__dirname, "..", "shots");
(async () => {
  const b = await chromium.launch({ args: ["--headless=new"] });
  let bad = 0;
  for (const [theme, w, h] of [["light", 1280, 900], ["dark", 1280, 900], ["light", 390, 844], ["dark", 390, 844]]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, colorScheme: theme });
    await ctx.addInitScript(t => { try { localStorage.setItem("manifest.theme", t); } catch (e) {} }, theme);
    await ctx.route("https://www.puroclassico.com/extension", r => r.fulfill({ contentType: "text/html; charset=utf-8", body: fs.readFileSync(path.join(SITE, "extension.html")) }));
    await ctx.route("https://www.puroclassico.com/extension/privacy", r => r.fulfill({ contentType: "text/html; charset=utf-8", body: fs.readFileSync(path.join(SITE, "extension-privacy.html")) }));
    await ctx.route("https://www.puroclassico.com/img/extension/**", r => { const f = path.join(SITE, new URL(r.request().url()).pathname); r.fulfill({ contentType: f.endsWith(".jpg") ? "image/jpeg" : "image/webp", body: fs.readFileSync(f) }); });
    const p = await ctx.newPage();
    const errs = [];
    p.on("pageerror", e => errs.push(e.message));
    for (const [u, n] of [["https://www.puroclassico.com/extension", "extension"], ["https://www.puroclassico.com/extension/privacy", "privacy"]]) {
      await p.goto(u, { waitUntil: "networkidle", timeout: 45000 }).catch(e => console.log("goto", e.message));
      // scroll through once so the lazy pictures load
      const H = await p.evaluate(() => document.documentElement.scrollHeight);
      for (let y = 0; y < H; y += h * 0.8) { await p.evaluate(v => scrollTo(0, v), y); await p.waitForTimeout(150); }
      await p.evaluate(() => scrollTo(0, 0));
      await p.waitForTimeout(600);
      const r = await p.evaluate(() => ({ sw: document.documentElement.scrollWidth, imgs: [...document.images].filter(i => /\/img\/extension\//.test(i.src)).map(i => i.naturalWidth) }));
      const ok = r.sw <= w && r.imgs.every(x => x > 0) && !errs.length;
      if (!ok) bad++;
      await p.screenshot({ path: path.join(OUT, `site-${n}-${w < 500 ? "phone" : "desktop"}-${theme}.png`), fullPage: true });
      console.log(`${ok ? "OK  " : "BAD "} ${n} ${theme} ${w}px: width ${r.sw}, pictures ${JSON.stringify(r.imgs)}, errors ${JSON.stringify(errs)}`);
    }
    await ctx.close();
  }
  await b.close();
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
