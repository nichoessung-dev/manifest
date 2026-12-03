// The icons and share image of a niche site (functions/_lib/niche.js SITES), drawn from its name and colours with the
// site's serif (fonts/instrument-serif-latin.woff2). Needs Playwright (preinstalled in Claude Code cloud sessions).
//   node scripts/niche_icons.mjs            every site below
//   node scripts/niche_icons.mjs <key>      one site (so another site's pictures are not written again)
// Writes img/niche/<key>-favicon.png (64), -180.png, -192.png, -512.png and -og.png (1200 x 630), and for the site's
// subreddit (the page /reddit links them) -reddit-icon.png (512, shown in a circle) and -reddit-banner.png (1920 x 384). New pictures get new
// file names (or a ?v=) when they change: /img/* is kept 30 days by browsers and the CDN.
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const FONT = readFileSync(path.join(ROOT, "fonts/instrument-serif-latin.woff2")).toString("base64");
const INTER = readFileSync(path.join(ROOT, "fonts/inter-latin.woff2")).toString("base64");
// sans: the general site's look (functions/_lib/niche.js REP_SKIN): bold Inter, white and near black, no frame.
const SITES = [
  { key: "oldmoney", mark: "OM", name: "Old Money Sheet", eye: "Quiet luxury, for less", h1: "The old money spreadsheet", ink: "#14213D", paper: "#FAF7F0", gold: "#9A7B3F",
    reddit: "Old Money Finds", redditLine: "The old money look on a budget" },
  { key: "repsheet", sans: true, mark: "RS", name: "Rep Spreadsheet", eye: "Every find in one simple sheet", h1: "The rep spreadsheet", ink: "#111113", paper: "#FFFFFF", gold: "#6B6B70" },
].filter(s => !process.argv[2] || process.argv[2] === s.key);   // node scripts/niche_icons.mjs <key>: one site only
const face = `@font-face{font-family:"IS";src:url(data:font/woff2;base64,${FONT}) format("woff2")}@font-face{font-family:"IN";font-weight:100 900;src:url(data:font/woff2;base64,${INTER}) format("woff2")}`;
const sansIcon = (s, px) => `<!doctype html><style>${face}html,body{margin:0;background:transparent}
.i{width:${px}px;height:${px}px;display:grid;place-items:center;background:${s.ink};color:${s.paper};font:800 ${Math.round(px * 0.47)}px/1 "IN",sans-serif;letter-spacing:-.07em}
.i span{transform:translateX(-${(px * 0.012).toFixed(1)}px)}</style><div class="i"><span>${s.mark}</span></div>`;
const sansOg = s => `<!doctype html><style>${face}html,body{margin:0}
.o{width:1200px;height:630px;background:${s.paper};color:${s.ink};display:grid;place-items:center;font-family:"IN",sans-serif}
.c{display:grid;justify-items:center;gap:30px;text-align:center}
.n{font:700 30px/1 "IN",sans-serif;letter-spacing:-.035em}
h1{margin:0;font:700 112px/1 "IN",sans-serif;letter-spacing:-.045em}
.s{width:640px;height:76px;border-radius:999px;background:#F5F5F7;display:flex;align-items:center;gap:16px;padding:0 30px;box-sizing:border-box;font:400 26px/1 "IN",sans-serif;color:${s.gold};margin-top:14px}
.s svg{flex:none}</style>
<div class="o"><div class="c"><div class="n">${s.name}</div><h1>${s.h1}</h1><div class="s"><svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="${s.gold}" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>${s.eye}</div></div></div>`;
const icon = (s, px) => `<!doctype html><style>${face}html,body{margin:0;background:transparent}
.i{width:${px}px;height:${px}px;display:grid;place-items:center;background:${s.ink};color:${s.paper};font:400 ${Math.round(px * 0.56)}px/1 "IS",serif;letter-spacing:-.045em;position:relative}
.i::after{content:"";position:absolute;inset:${Math.max(2, Math.round(px * 0.055))}px;border:${Math.max(1, Math.round(px * 0.012))}px solid ${s.gold};opacity:${px >= 128 ? 0.9 : 0}}
.i span{transform:translateY(-${Math.round(px * 0.035)}px)}</style><div class="i"><span>${s.mark}</span></div>`;
const og = s => `<!doctype html><style>${face}html,body{margin:0}
.o{width:1200px;height:630px;background:${s.paper};color:${s.ink};display:grid;place-items:center;position:relative;font-family:"IS",serif}
.o::after{content:"";position:absolute;inset:26px;border:1.5px solid ${s.gold};opacity:.55}
.c{display:grid;justify-items:center;gap:26px;text-align:center}
.e{display:flex;align-items:center;gap:18px;font:600 19px/1 Inter,Helvetica,Arial,sans-serif;letter-spacing:.24em;text-transform:uppercase;color:${s.gold}}
.e::before,.e::after{content:"";width:46px;height:1.5px;background:currentColor;opacity:.7}
h1{margin:0;font:400 118px/0.98 "IS",serif;letter-spacing:-.014em;max-width:900px}
.n{font:400 34px/1 "IS",serif;opacity:.82;margin-top:18px}</style>
<div class="o"><div class="c"><div class="e">${s.eye}</div><h1>${s.h1}</h1><div class="n">${s.name}</div></div></div>`;
const round = s => `<!doctype html><style>${face}html,body{margin:0}
.i{width:512px;height:512px;display:grid;place-items:center;background:${s.ink};color:${s.paper};font:400 232px/1 "IS",serif;letter-spacing:-.045em}
.i span{transform:translateY(-14px)}</style><div class="i"><span>${s.mark}</span></div>`;
const banner = s => `<!doctype html><style>${face}html,body{margin:0}
.b{width:1920px;height:384px;background:${s.paper};color:${s.ink};display:grid;place-items:center;text-align:center}
h1{margin:0;font:400 132px/1 "IS",serif;letter-spacing:-.014em}
p{margin:14px 0 0;font:500 22px/1 Inter,Helvetica,Arial,sans-serif;letter-spacing:.22em;text-transform:uppercase;color:${s.gold}}</style>
<div class="b"><div><h1>${s.reddit}</h1><p>${s.redditLine}</p></div></div>`;
const browser = await chromium.launch();
for (const s of SITES) {
  for (const [file, px] of [["favicon", 64], ["180", 180], ["192", 192], ["512", 512]]) {
    const page = await browser.newPage({ viewport: { width: px, height: px }, deviceScaleFactor: 1 });
    await page.setContent(s.sans ? sansIcon(s, px) : icon(s, px)); await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: path.join(ROOT, `img/niche/${s.key}-${file}.png`), omitBackground: true });
    await page.close();
  }
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
  await page.setContent(s.sans ? sansOg(s) : og(s)); await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: path.join(ROOT, `img/niche/${s.key}-og.png`) });
  await page.close();
  if (s.reddit) for (const [file, html, w, h] of [["reddit-icon", round(s), 512, 512], ["reddit-banner", banner(s), 1920, 384]]) {
    const pg = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
    await pg.setContent(html); await pg.evaluate(() => document.fonts.ready);
    await pg.screenshot({ path: path.join(ROOT, `img/niche/${s.key}-${file}.png`) });
    await pg.close();
  }
  console.log("made", s.key);
}
await browser.close();
