// The pictures for a niche site's email review page (scripts/niche_mail_review.py runs this).
//   node scripts/niche_mail_review.mjs <key> <dir>
// <dir>/preview holds the emails as HTML files (python scripts/niche_mailer.py <key> preview <dir>/preview). This adds
// the sign-in code email to them (the template of functions/api/niche-auth.js, with a sample code), then takes one
// picture of every email at phone width, light and dark (<dir>/img/<name>-l.jpg and -d.jpg), and writes <dir>/meta.json
// (each picture's height, and the code email's subject and preview line). Needs Playwright (preinstalled in Claude Code
// cloud sessions). Nothing is sent.
import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";
import fs from "node:fs";
import path from "node:path";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const [key, dir] = process.argv.slice(2);
if (!key || !dir) { console.error("usage: node scripts/niche_mail_review.mjs <key> <dir>"); process.exit(2); }
const lib = f => import(pathToFileURL(path.join(ROOT, f)).href);
const { codeEmail } = await lib("functions/api/niche-auth.js");
const { NICHE_HOSTS } = await lib("functions/_lib/niche_hosts.js");
const site = NICHE_HOSTS.find(s => s.key === key);
if (!site || !site.mail) { console.error(`no niche site with a list of its own is called ${key}`); process.exit(2); }

const prev = path.join(dir, "preview"), img = path.join(dir, "img");
fs.mkdirSync(img, { recursive: true });
const CODE = "418205";
fs.writeFileSync(path.join(prev, "sign-in-code.html"), codeEmail(site, CODE, `${site.origin}/#afx-otp=${CODE}`, site.bare));
const meta = { _code: { subject: `Your ${site.mail.name} code: ${CODE}`, pre: `Your code is ${CODE}. It expires soon.` } };

const names = fs.readdirSync(prev).filter(f => f.endsWith(".html") && f !== "index.html").map(f => f.slice(0, -5)).sort();
const browser = await chromium.launch();
let bad = 0;
for (const theme of ["light", "dark"]) {
  // a low window, so a short email's picture ends where the email ends
  const ctx = await browser.newContext({ viewport: { width: 375, height: 300 }, deviceScaleFactor: 2, colorScheme: theme });
  const page = await ctx.newPage();
  for (const n of names) {
    await page.goto(pathToFileURL(path.join(prev, n + ".html")).href, { waitUntil: "networkidle", timeout: 90000 });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(300);
    const info = await page.evaluate(() => ({ h: Math.ceil(document.documentElement.scrollHeight), w: document.documentElement.scrollWidth,
      broken: [...document.images].filter(i => !i.complete || !i.naturalWidth).length }));
    await page.screenshot({ path: path.join(img, `${n}-${theme[0]}.jpg`), fullPage: true, type: "jpeg", quality: 82 });
    (meta[n] = meta[n] || {})[theme] = { h: info.h };
    if (info.broken || info.w > 375) { bad++; console.log(`::warning::${n} (${theme}): ${info.broken} photos did not load, ${info.w}px wide`); }
  }
  await ctx.close();
}
await browser.close();
fs.writeFileSync(path.join(dir, "meta.json"), JSON.stringify(meta));
console.log(`pictures: ${names.length} emails, light and dark, in ${img}${bad ? ` (${bad} to look at)` : ""}`);
