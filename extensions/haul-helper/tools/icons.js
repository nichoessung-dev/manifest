// Renders the Haul Helper icons (white shopping bag with a check on near-black) and the 440x280 promo tile.
// Usage: node tools/icons.js   (Playwright with Chromium)
const { chromium } = require("playwright");
const path = require("path");
const ROOT = path.join(__dirname, "..");

const INK = "#0E0F12";
// The mark on a 32 grid: rounded square, bag, handle, check.
function mark({ size, pad, rx, sw = 1, grad = true }) {
  const k = (size - 2 * pad) / 32;
  const hs = 2 * sw, cs = 2.3 * sw;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  <defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1C1E23"/><stop offset="1" stop-color="#0B0C0F"/></linearGradient></defs>
  <g transform="translate(${pad} ${pad}) scale(${k})">
    <rect x="0" y="0" width="32" height="32" rx="${rx}" fill="${grad ? "url(#g)" : INK}"/>
    <path d="M9.4 12.4h13.2l-.95 12.5a1.5 1.5 0 0 1-1.5 1.4h-8.3a1.5 1.5 0 0 1-1.5-1.4z" fill="#fff"/>
    <path d="M12.6 12.4v-1.4a3.4 3.4 0 0 1 6.8 0v1.4" fill="none" stroke="#fff" stroke-width="${hs}" stroke-linecap="round"/>
    <path d="M12.8 18.9l2.3 2.3 4.1-4.3" fill="none" stroke="${INK}" stroke-width="${cs}" stroke-linecap="round" stroke-linejoin="round"/>
  </g></svg>`;
}

// 16 px is drawn on its own pixel grid so the bag and check stay sharp in the toolbar.
const MARK16 = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 16 16">
  <rect width="16" height="16" rx="3.5" fill="${INK}"/>
  <path d="M3 6h10l-.6 7.2a.9.9 0 0 1-.9.8H4.5a.9.9 0 0 1-.9-.8z" fill="#fff"/>
  <path d="M5.75 6V5a2.25 2.25 0 0 1 4.5 0v1" fill="none" stroke="#fff" stroke-width="1.5" stroke-linecap="round"/>
  <path d="M5.4 9.9l1.75 1.75L10.6 8.2" fill="none" stroke="${INK}" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;
const ICONS = [
  { file: "src/icons/icon16.png", size: 16, svg: MARK16 },
  { file: "src/icons/icon32.png", size: 32, pad: 1, rx: 7.5, sw: 1.1 },
  { file: "src/icons/icon48.png", size: 48, pad: 2, rx: 7.5 },
  { file: "src/icons/icon128.png", size: 128, pad: 16, rx: 7.5 },   // store rule: 96x96 artwork, 16 px transparent padding
  { file: "store/icon128.png", size: 128, pad: 16, rx: 7.5 },
];

// The 440x280 promo tile: name, one line, three chips, and the dock as it shows on an item page (work/raw-dock.png from
// tools/store-raw.js; without it the tile is text only).
const fs = require("fs");
const DOCK = path.join(ROOT, "work/raw-dock.png");
const dockImg = fs.existsSync(DOCK) ? "data:image/png;base64," + fs.readFileSync(DOCK).toString("base64") : "";
const TILE = `<!doctype html><html><head><meta charset="utf-8"><style>
html,body{margin:0}
body{width:440px;height:280px;overflow:hidden;font-family:ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif;
  background:radial-gradient(120% 90% at 85% 0%,#262A31 0%,#0E0F12 55%,#08090B 100%);color:#fff;-webkit-font-smoothing:antialiased}
.w{position:relative;height:100%;padding:30px 0 0 28px;box-sizing:border-box}
.top{display:flex;align-items:center;gap:12px}
h1{margin:0;font-size:27px;font-weight:700;letter-spacing:-.03em;white-space:nowrap}
p{margin:16px 0 0;font-size:15px;line-height:1.4;color:#C9CDD3;width:${dockImg ? 215 : 360}px}
.chips{position:absolute;left:28px;bottom:26px;display:flex;flex-direction:${dockImg ? "column" : "row"};align-items:flex-start;gap:7px}
.chips span{font-size:12.5px;font-weight:600;padding:7px 11px;border-radius:999px;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.12);color:#F1F2F4}
.chips span:first-child{background:#fff;color:#0E0F12;border-color:#fff}
.dock{position:absolute;right:-8px;bottom:2px;width:240px;filter:drop-shadow(0 18px 30px rgba(0,0,0,.5))}
</style></head><body><div class="w">
<div class="top">${mark({ size: 48, pad: 0, rx: 7.5 }).replace("<svg ", '<svg style="border-radius:12px;box-shadow:0 0 0 1px rgba(255,255,255,.14)" ')}<h1>Haul Helper</h1></div>
<p>QC photos and agent links, right on the item page.</p>
<div class="chips"><span>QC photos</span><span>17 agents</span><span>Your currency</span></div>
${dockImg ? `<img class="dock" src="${dockImg}" alt="">` : ""}
</div></body></html>`;

(async () => {
  const b = await chromium.launch({ args: ["--headless=new"] });
  for (const ic of ICONS) {
    const p = await b.newPage({ viewport: { width: ic.size, height: ic.size }, deviceScaleFactor: 1 });
    await p.setContent(`<!doctype html><html><head><style>html,body{margin:0;background:transparent}svg{display:block}</style></head><body>${ic.svg || mark(ic)}</body></html>`);
    await p.screenshot({ path: path.join(ROOT, ic.file), omitBackground: true, clip: { x: 0, y: 0, width: ic.size, height: ic.size } });
    await p.close();
    console.log("icon", ic.file);
  }
  const p = await b.newPage({ viewport: { width: 440, height: 280 }, deviceScaleFactor: 1 });
  await p.setContent(TILE);
  await p.screenshot({ path: path.join(ROOT, "store/promo-tile-440x280.png") });
  console.log("tile store/promo-tile-440x280.png");
  // a big preview sheet to check the mark by eye
  const s = await b.newPage({ viewport: { width: 560, height: 200 } });
  const uri = z => "data:image/png;base64," + fs.readFileSync(path.join(ROOT, ICONS.find(i => i.size === z).file)).toString("base64");
  await s.setContent(`<body style="margin:0;display:flex;gap:28px;align-items:center;padding:24px;background:#fff">
    ${[16, 32, 48, 128].map(z => `<img src="${uri(z)}" width="${z}" height="${z}">`).join("")}
    <div style="background:#202124;padding:16px;display:flex;gap:20px;align-items:center">${[16, 32].map(z => `<img src="${uri(z)}" width="${z}" height="${z}">`).join("")}</div></body>`);
  await s.screenshot({ path: path.join(ROOT, "work/icon-preview.png") });
  await b.close();
})();
