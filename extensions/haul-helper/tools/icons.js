// Renders the Haul Helper icons and the 440x280 promo tile. The mark (owner, 1 Dec 2026, picked from four: "A Viewfinder",
// blue): camera corners around a check, white on a blue rounded square. It says "QC photos, checked".
// Usage: node tools/icons.js   (Playwright with Chromium)
const { chromium } = require("playwright");
const path = require("path");
const ROOT = path.join(__dirname, "..");

const TOP = "#4AA3FF", BOTTOM = "#0A66F0";
// The mark on a 64 grid (the same drawing as the inline marks in popup.html and options.html). sw: stroke scale for small sizes.
function mark({ size, pad = 0, sw = 1 }) {
  const k = (size - 2 * pad) / 64;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  <defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${TOP}"/><stop offset="1" stop-color="${BOTTOM}"/></linearGradient></defs>
  <g transform="translate(${pad} ${pad}) scale(${k})">
    <rect width="64" height="64" rx="14.5" fill="url(#g)"/>
    <g fill="none" stroke="#fff" stroke-linecap="round" stroke-linejoin="round" stroke-width="${4.6 * sw}">
      <path d="M15 25v-5.5a4.5 4.5 0 0 1 4.5-4.5H25"/><path d="M39 15h5.5a4.5 4.5 0 0 1 4.5 4.5V25"/>
      <path d="M49 39v5.5a4.5 4.5 0 0 1-4.5 4.5H39"/><path d="M25 49h-5.5a4.5 4.5 0 0 1-4.5-4.5V39"/>
      <path d="M24.5 32.5l5.2 5.2L40 26.8" stroke-width="${5 * sw}"/>
    </g>
  </g></svg>`;
}

// 16 px is drawn on its own pixel grid, with heavier lines, so the corners and the check stay sharp in the toolbar.
const MARK16 = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 16 16">
  <defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${TOP}"/><stop offset="1" stop-color="${BOTTOM}"/></linearGradient></defs>
  <rect width="16" height="16" rx="3.7" fill="url(#g)"/>
  <g fill="none" stroke="#fff" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5">
    <path d="M3.5 6.1V4.9a1.4 1.4 0 0 1 1.4-1.4h1.2"/><path d="M9.9 3.5h1.2a1.4 1.4 0 0 1 1.4 1.4v1.2"/>
    <path d="M12.5 9.9v1.2a1.4 1.4 0 0 1-1.4 1.4H9.9"/><path d="M6.1 12.5H4.9a1.4 1.4 0 0 1-1.4-1.4V9.9"/>
    <path d="M6 8.2l1.45 1.45L10.1 6.8" stroke-width="1.6"/>
  </g>
</svg>`;
const ICONS = [
  { file: "src/icons/icon16.png", size: 16, svg: MARK16 },
  { file: "src/icons/icon32.png", size: 32, pad: 1, sw: 1.12 },
  { file: "src/icons/icon48.png", size: 48, pad: 2, sw: 1.05 },
  { file: "src/icons/icon128.png", size: 128, pad: 16 },   // store rule: 96x96 artwork, 16 px transparent padding
  { file: "store/icon128.png", size: 128, pad: 16 },
];

// The 440x280 promo tile: name, one line, three chips, and the dock as it shows on an item page (work/raw-dock.png from
// tools/store-raw.js; without it the tile is text only).
const fs = require("fs");
const DOCK = path.join(ROOT, "work/raw-dock.png");
const dockImg = fs.existsSync(DOCK) ? "data:image/png;base64," + fs.readFileSync(DOCK).toString("base64") : "";
const TILE = `<!doctype html><html><head><meta charset="utf-8"><style>
html,body{margin:0}
body{width:440px;height:280px;overflow:hidden;font-family:-apple-system,BlinkMacSystemFont,"SF Pro Text","Segoe UI",system-ui,Roboto,Arial,sans-serif;
  background:#F5F5F7;color:#1D1D1F;-webkit-font-smoothing:antialiased}
.w{position:relative;height:100%;padding:40px 0 0 30px;box-sizing:border-box}
.top{display:flex;flex-direction:column;align-items:flex-start;gap:16px}
h1{margin:0;font-size:27px;font-weight:700;letter-spacing:-.03em;white-space:nowrap}
p{margin:10px 0 0;font-size:15px;line-height:1.4;color:#6E6E73;width:${dockImg ? 180 : 360}px}
.chips{display:none}
.dock{position:absolute;right:-4px;bottom:2px;width:214px}
</style></head><body><div class="w">
<div class="top">${mark({ size: 48 })}<h1>Haul Helper</h1></div>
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
