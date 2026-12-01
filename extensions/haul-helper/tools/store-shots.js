// Composes the 1280x800 store screenshots from the raw captures (node tools/store-raw.js first), and the pictures for the
// site's /extension page: the same captures without the text column (1200x750 WebP), and the share image (og.jpg).
// Usage: node tools/store-shots.js   -> store/screenshot-1..5.png, site/img/extension/*.webp, og.jpg
const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");
const ROOT = path.join(__dirname, ".."), WORK = path.join(ROOT, "work"), STORE = path.join(ROOT, "store");
const SITE_IMG = path.join(ROOT, "site", "img", "extension");
const IMG_V = "-3";   // new file names with every new look: the site keeps /img/* for 30 days (tools/site-pages.js has the same)

const MARK = `<svg width="30" height="30" viewBox="0 0 64 64" aria-hidden="true"><defs><linearGradient id="hh-g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4AA3FF"/><stop offset="1" stop-color="#0A66F0"/></linearGradient></defs><rect width="64" height="64" rx="14.5" fill="url(#hh-g)"/><g fill="none" stroke="#fff" stroke-linecap="round" stroke-linejoin="round" stroke-width="4.6"><path d="M15 25v-5.5a4.5 4.5 0 0 1 4.5-4.5H25"/><path d="M39 15h5.5a4.5 4.5 0 0 1 4.5 4.5V25"/><path d="M49 39v5.5a4.5 4.5 0 0 1-4.5 4.5H39"/><path d="M25 49h-5.5a4.5 4.5 0 0 1-4.5-4.5V39"/><path d="M24.5 32.5l5.2 5.2L40 26.8" stroke-width="5"/></g></svg>`;
const LOCK = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#5F6368" stroke-width="2.4" stroke-linecap="round"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>`;
const PUZZLE = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#5F6368" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 4a2 2 0 1 1 4 0v2h4v4h-2a2 2 0 1 0 0 4h2v4h-4v-2a2 2 0 1 0-4 0v2H6v-4H4a2 2 0 1 1 0-4h2V6h4z"/></svg>`;
const S = 0.8, CROP_W = 855, FW = Math.round(CROP_W * S), FH = Math.round(800 * S);

// raw: a 2x capture whose CSS width is rawW; x0: the CSS x where the frame's view starts
function page({ title, text, chips, url, ext, raw, rawW = 1280, x0, popup }) {
  const addr = ext ? `${PUZZLE}<span><b>Haul Helper</b>&nbsp;&nbsp;${url}</span>` : `${LOCK}<span><b>${url.split("/")[0]}</b>/${url.split("/").slice(1).join("/")}</span>`;
  return `<!doctype html><html><head><meta charset="utf-8"><style>
html,body{margin:0}
body{width:1280px;height:800px;overflow:hidden;font-family:-apple-system,BlinkMacSystemFont,"SF Pro Text","Segoe UI",system-ui,Roboto,Arial,sans-serif;-webkit-font-smoothing:antialiased;
  background:#F5F5F7;color:#1D1D1F;position:relative}
.col{position:absolute;left:64px;top:0;bottom:0;width:410px;display:flex;flex-direction:column;justify-content:center}
.brand{display:flex;align-items:center;gap:10px;font-weight:600;font-size:16px;color:#1D1D1F;margin-bottom:28px}
h1{margin:0;font-size:42px;line-height:1.1;letter-spacing:-.03em;font-weight:700;text-wrap:balance}
p{margin:18px 0 0;font-size:18px;line-height:1.5;color:#6E6E73}
.chips{display:none}
.frame{position:absolute;right:64px;top:${(800 - FH - 40) / 2}px;width:${FW}px;border-radius:14px;overflow:hidden;background:#fff;
  box-shadow:0 30px 70px rgba(0,0,0,.16),0 0 0 1px rgba(0,0,0,.08)}
.bar{height:40px;background:#ECECEE;display:flex;align-items:center;gap:12px;padding:0 12px;border-bottom:1px solid #DCDCE0}
.dots{display:flex;gap:7px}.dots i{width:11px;height:11px;border-radius:50%;background:#C9CBD1;display:block}
.addr{flex:1;height:26px;border-radius:999px;background:#fff;display:flex;align-items:center;padding:0 12px;font-size:12.5px;color:#5F6368;gap:7px;white-space:nowrap;overflow:hidden}
.addr b{font-weight:500;color:#202124}
.ext{width:28px;height:28px;border-radius:7px;display:grid;place-items:center;${popup ? "background:#D3D6DC;" : ""}}
.shot{position:relative;width:${FW}px;height:${FH}px;overflow:hidden;background:#F5F5F7}
.shot img.pg{position:absolute;top:0;left:${-Math.round(x0 * S)}px;width:${Math.round(rawW * S)}px;height:${FH}px}
.dim{position:absolute;inset:0;background:rgba(10,11,13,.28)}
.pop{position:absolute;top:6px;right:8px;width:360px;border-radius:12px;overflow:hidden;box-shadow:0 18px 50px rgba(0,0,0,.35),0 0 0 1px rgba(0,0,0,.1)}
.pop img{display:block;width:360px}
</style></head><body>
<div class="col">
  <div class="brand">${MARK}<span>Haul Helper</span></div>
  <h1>${title}</h1>
  <p>${text}</p>
  <div class="chips">${chips.map(c => `<span>${c}</span>`).join("")}</div>
</div>
<div class="frame">
  <div class="bar"><div class="dots"><i></i><i></i><i></i></div>
    <div class="addr">${addr}</div>
    <div class="ext"><img src="../src/icons/icon32.png" width="18" height="18" alt=""></div></div>
  <div class="shot"><img class="pg" src="${raw}" alt="">${popup ? `<div class="dim"></div><div class="pop"><img src="${popup}" alt=""></div>` : ""}</div>
</div>
</body></html>`;
}

// the site's pictures: the capture itself (a narrower one centred on the page colour), with the popup over it when there is one
function sitePage({ raw, rawW = 1280, popup }) {
  return `<!doctype html><html><head><meta charset="utf-8"><style>
html,body{margin:0}body{width:1280px;height:800px;overflow:hidden;background:#F5F5F7;position:relative}
img.pg{position:absolute;top:0;left:${(1280 - rawW) / 2}px;width:${rawW}px;height:800px}
.dim{position:absolute;inset:0;background:rgba(10,11,13,.38)}
.pop{position:absolute;top:10px;right:14px;width:360px;border-radius:12px;overflow:hidden;box-shadow:0 18px 50px rgba(0,0,0,.35),0 0 0 1px rgba(0,0,0,.1)}
.pop img{display:block;width:360px}
</style></head><body><img class="pg" src="${raw}" alt="">${popup ? `<div class="dim"></div><div class="pop"><img src="${popup}" alt=""></div>` : ""}</body></html>`;
}

const ITEM = process.env.HH_ITEM || "7852809979";
const SHOTS = [
  { out: "screenshot-1-qc-photos.png", raw: "raw-weidian.png", x0: 1280 - CROP_W, url: `weidian.com/item.html?itemID=${ITEM}`,
    title: "See buyer QC photos on the item page",
    text: "On Taobao, Weidian, 1688 and Tmall item pages, Haul Helper shows buyer QC photos. One click opens the item on your agent.",
    chips: ["QC photos", "Open in Oopbuy", "Taobao, Weidian, 1688, Tmall"] },
  { out: "screenshot-2-agents.png", raw: "raw-weidian-menu.png", x0: 1280 - CROP_W, url: `weidian.com/item.html?itemID=${ITEM}`,
    title: "Your agent first. 16 more a click away.",
    text: "Oopbuy is the default agent. Pick any of 17 in the settings, or open the item on another agent from the menu.",
    chips: ["17 agents", "Oopbuy by default"] },
  { out: "screenshot-3-link-converter.png", raw: "raw-weidian.png", x0: 1280 - CROP_W, url: `weidian.com/item.html?itemID=${ITEM}`, popup: "raw-popup.png",
    title: "Paste any link. Open it on any agent.",
    text: "Taobao, Weidian, 1688 and Tmall links, agent links, share text or item IDs. On an item page, the item is already filled in.",
    chips: ["Link converter", "Item IDs", "Agent links"] },
  { out: "screenshot-4-currency.png", raw: "raw-litbuy.png", x0: 1280 - CROP_W, url: `litbuy.com/product/weidian/${ITEM}`,
    title: "Prices in your currency. Fewer <span style=\"white-space:nowrap\">pop-ups</span>.",
    text: "Your currency shows next to CNY prices, and sign-up and promo pop-ups on agent sites are closed for you. Login and checkout are never touched.",
    chips: ["USD, EUR, GBP and more", "Pop-up closer", "Per-site switch"] },
  { out: "screenshot-5-settings.png", raw: "raw-options.png", rawW: 856, x0: 0, ext: true, url: "Settings",
    title: "Set it once. It follows you.",
    text: "Choose your agent and currency and switch each feature on or off. Settings sync with your browser. No account, no tracking.",
    chips: ["Your agent", "10 currencies", "Private by design"] },
];

(async () => {
  fs.mkdirSync(SITE_IMG, { recursive: true });
  const b = await chromium.launch({ args: ["--headless=new"] });
  const p = await b.newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
  for (const s of SHOTS) {
    if (!fs.existsSync(path.join(WORK, s.raw))) { console.log("missing", s.raw); continue; }
    const file = path.join(WORK, "compose-" + s.out.replace(".png", ".html"));
    fs.writeFileSync(file, page(s));
    await p.goto("file://" + file);
    await p.waitForTimeout(400);
    const out = path.join(STORE, s.out);
    await p.screenshot({ path: out });
    if (s.out.startsWith("screenshot-1-")) execFileSync("convert", [out, "-quality", "84", "-strip", path.join(SITE_IMG, `og${IMG_V}.jpg`)]);   // the share image
    console.log("store/" + s.out);
  }
  // the site's pictures, rendered at 2x and saved at 1200x750
  const q = await b.newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2 });
  for (const s of SHOTS) {
    if (!fs.existsSync(path.join(WORK, s.raw))) continue;
    const file = path.join(WORK, "site-" + s.out.replace(".png", ".html"));
    fs.writeFileSync(file, sitePage(s));
    await q.goto("file://" + file);
    await q.waitForTimeout(300);
    const tmp = path.join(WORK, "site-" + s.out);
    await q.screenshot({ path: tmp });
    const name = s.out.replace(/^screenshot-\d-/, "").replace(".png", IMG_V + ".webp");
    execFileSync("convert", [tmp, "-resize", "1200x750", "-quality", "82", "-define", "webp:method=6", path.join(SITE_IMG, name)]);
    fs.rmSync(tmp);
    console.log("site/img/extension/" + name);
  }
  await b.close();
})().catch(e => { console.error(e); process.exit(1); });
