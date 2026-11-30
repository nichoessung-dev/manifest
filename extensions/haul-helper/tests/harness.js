// Loads the unpacked extension in Playwright's Chromium (new headless) and hands back the context and extension id.
const { chromium } = require("playwright");
const path = require("path");
const fs = require("fs");
const os = require("os");

const EXT = process.env.HH_EXT || path.join(__dirname, "..", "src");

async function launch(opts = {}) {
  const dir = fs.mkdtempSync(path.join(process.env.HH_TMP || os.tmpdir(), "hh-profile-"));
  const ctx = await chromium.launchPersistentContext(dir, {
    headless: false,
    viewport: opts.viewport || { width: 1280, height: 800 },
    deviceScaleFactor: opts.scale || 1,
    colorScheme: opts.colorScheme || "light",
    userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36",
    args: ["--headless=new", `--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`, "--no-first-run", "--lang=en-US"],
  });
  let [sw] = ctx.serviceWorkers();
  if (!sw) sw = await ctx.waitForEvent("serviceworker", { timeout: 20000 });
  const id = sw.url().split("/")[2];
  const errors = [];
  sw.on("console", m => { if (m.type() === "error") errors.push("sw: " + m.text()); });
  // the welcome page (options.html#welcome) opens on install: note its address, then close it so tests start clean
  let welcome = null;
  for (let i = 0; i < 20 && !welcome; i++) {
    await new Promise(r => setTimeout(r, 150));
    const p = ctx.pages().find(x => x.url().startsWith(`chrome-extension://${id}/options`));
    if (p) { welcome = p.url(); await p.close(); }
  }
  return { ctx, sw, id, errors, dir, welcome, close: async () => { await ctx.close(); fs.rmSync(dir, { recursive: true, force: true }); } };
}

// Reads the open shadow root of <haul-helper>.
async function dock(page) {
  return page.evaluate(() => {
    const host = document.querySelector("haul-helper");
    if (!host || !host.shadowRoot) return null;
    const r = host.shadowRoot, q = s => r.querySelector(s);
    const main = q(".go a.main");
    return {
      goHidden: q(".go") ? q(".go").hidden : true,
      goHref: main ? main.href : null,
      goText: main ? main.textContent.trim() : null,
      qcHidden: q(".qc") ? q(".qc").hidden : true,
      qcSub: q(".qc-t span") ? q(".qc-t span").textContent : null,
      thumbs: [...r.querySelectorAll(".grid .th img")].map(i => ({ src: i.src, w: i.naturalWidth, done: i.complete })),
      msg: q(".msg") ? q(".msg").textContent : null,
      site: q(".site") ? { text: q(".site").textContent.trim(), href: q(".site").href } : null,
      offer: q(".offer") && !q(".offer").hidden && q(".offer a") ? { text: q(".offer a").textContent.replace(/\s+/g, " ").trim(), href: q(".offer a").href } : null,
    };
  });
}

module.exports = { launch, dock, EXT };
