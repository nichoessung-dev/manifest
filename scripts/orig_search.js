// Originals photo search (owner, 2 Dec 2026: the fourth originals pass, "can we speed this up somehow"): a find's Weidian
// main photo through Oopbuy's public photo search (the 1688 tab, and the Taobao tab with "taobao"); every answer is one
// JSON line (resumable; an error is tried again on the next run; exit 4 after 12 empty answers in a row).
// Run by .github/workflows/orig-search.yml on data/orig_search_items.json; the answers are scored and checked by eye
// outside this repository, and only sure moves come back as data/originals.json (scripts/apply_originals.py).
// Usage: node scripts/orig_search.js <items.json [[id, "wd" | "site", cnyPrice], ...]> <out.jsonl> <worker i> <workers n> [taobao]
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const [, , LIST, OUT, WI, WN, TB] = process.argv;
const SITE = 'https://www.oopbuy.com';
const items = JSON.parse(fs.readFileSync(LIST, 'utf8')).filter((_, i) => i % +WN === +WI);
// The list holds no photo addresses: a Weidian photo address names the shop, and shop ids stay out of this public
// repository. "wd" reads the listing's main photo from Weidian at run time, "site" takes the find's photo on our site.
const SITE_PHOTO = (() => { try {
  const src = fs.readFileSync(path.join(__dirname, '..', 'functions', '_lib', 'catalog.js'), 'utf8');
  const i = src.indexOf('export const PREFIX = '), pre = JSON.parse(src.slice(i + 22, src.indexOf(';\n', i)));
  const rows = JSON.parse(src.slice(src.indexOf('export const ROWS = ') + 20).trim().replace(/;$/, ''));
  const m = {};
  for (const r of rows) { let u = String(r[11] || ''); for (const [k, v] of Object.entries(pre)) if (u.startsWith(k) && !/^(https?:)?\//.test(u)) { u = v + u.slice(k.length); break; }
    if (u.startsWith('/')) u = 'https://www.puroclassico.com' + u; m[String(r[0])] = u; }
  return m; } catch (e) { return {}; } })();
// "g1", "g2" (3 Dec 2026, owner: "Search with more photos"): another photo of the listing, read at run time like "wd":
// the item page's gallery after its main photo, then its description photos. Never written out (it names the shop).
const GAL = {};
async function gallery(id, n) {
  if (!GAL[id]) {
    const H = { 'User-Agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148', Referer: 'https://weidian.com/' };
    const list = [];
    try {
      const t = (await (await fetch('https://weidian.com/item.html?itemID=' + id, { headers: H })).text()).replace(/&quot;/g, '"');
      const m = /"imgs":\[(.*?)\]/.exec(t);
      if (m) list.push(...(m[1].match(/https?:\/\/[^"]+/g) || []).slice(1));
    } catch (e) {}
    try {
      const d = await (await fetch('https://thor.weidian.com/detail/getDetailDesc/1.0?param=' + encodeURIComponent(JSON.stringify({ vItemId: String(id) })), { headers: H })).json();
      for (const c of ((((d || {}).result || {}).item_detail || {}).desc_content || [])) if (c.type === 2 && c.url) list.push(c.url);
    } catch (e) {}
    GAL[id] = [...new Set(list.map(u => u.replace(/^\/\//, 'https://').replace(/\?.*$/, '')))];
  }
  return GAL[id][n - 1] || '';
}
async function photoOf(id, img) {
  if (img === 'site') return SITE_PHOTO[id] || '';
  const g = /^g(\d)$/.exec(img);
  if (g) return gallery(id, +g[1]);
  if (img !== 'wd') return img;
  const u = 'https://thor.weidian.com/detail/getItemSkuInfo/1.0?param=' + encodeURIComponent(JSON.stringify({ itemId: String(id) }));
  const r = await fetch(u, { headers: { 'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36', Referer: 'https://weidian.com/' } });
  const p = (((await r.json()) || {}).result || {}).itemMainPic || '';
  return p.startsWith('//') ? 'https:' + p : p;
}
// searched already (answers without an error); an error is tried again on the next run
const done = new Set(fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8').split('\n').filter(Boolean).map(l => { try { const r = JSON.parse(l); return r.err ? null : r.id; } catch (e) { return null; } }) : []);
const TMP = path.join(path.dirname(OUT), 'q_w' + WI + (TB ? 't' : '') + '.jpg');
const slim = a => (a || []).slice(0, 14).map(x => ({ spu: x.spuNo, t: x.subject, tc: x.subjectCn, cny: x.cnyprice, img: x.mainImg, sold: x.monthSold,
  qc: (x.qcShowUrls && x.qcShowUrls.length) || (x.qcShowUrl ? 1 : 0) }));
(async () => {
  let b, c, p, got = {};
  const fresh = async () => {
    try { if (b) await b.close(); } catch (e) {}
    b = await chromium.launch({ args: ['--disable-dev-shm-usage', '--disable-gpu'] });
    c = await b.newContext({ viewport: { width: 1366, height: 900 }, userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36' });
    p = await c.newPage();
    // result thumbnails, fonts and video are not needed (the answers come as JSON): less CPU per search
    await p.route(/\.(png|jpe?g|webp|gif|svg|woff2?|ttf|mp4)(\?|$)/i, r => r.abort());
    p.on('response', async r => { const m = /search\/image\?channel=(\w+)/.exec(r.url()); if (m) { try { const j = await r.json(); got[m[1]] = (j.result && j.result.records) || []; } catch (e) {} } });
    await p.goto(SITE, { waitUntil: 'domcontentloaded', timeout: 45000 }); await p.waitForTimeout(5000);
  };
  await fresh();
  let n = 0, empty = 0;
  for (const [id, img, cny] of items) {
    if (done.has(id)) continue;
    if (++n % 40 === 0) { try { await fresh(); } catch (e) {} }     // the page grows until the renderer crashes
    let rec = null;
    for (let tryN = 0; tryN < 2 && !rec; tryN++) {
      const r0 = { id, cny };
      try {
        const src = await photoOf(id, img);
        if (!src) throw new Error('no photo');
        if (img === 'site') r0.img = src;   // our own photo; a Weidian address is never written out (it names the shop)
        const u = /geilicdn\.com/.test(src) && !src.includes('?') ? src + '?w=800' : src;
        if (u.startsWith('file://')) fs.copyFileSync(u.slice(7), TMP);
        else { const r = await fetch(u, { headers: { 'User-Agent': 'Mozilla/5.0' } }); if (!r.ok) throw new Error('photo ' + r.status); fs.writeFileSync(TMP, Buffer.from(await r.arrayBuffer())); }
        got = {};
        let inp = await p.$('input[type=file]');
        for (let k = 0; k < 3 && !inp; k++) { await p.goto(SITE, { waitUntil: 'domcontentloaded', timeout: 45000 }); await p.waitForTimeout(4000 + 4000 * k); inp = await p.$('input[type=file]'); }
        if (!inp) throw new Error('no photo upload box on the page');
        await inp.setInputFiles(TMP);
        for (let k = 0; k < 60 && !got['1688']; k++) await p.waitForTimeout(250);
        if (TB) {
          const tb = await p.$('text=/^\\s*Taobao\\s*$/');
          if (tb) { try { await tb.click({ timeout: 3000 }); } catch (e) {} for (let k = 0; k < 24 && !got.TAOBAO; k++) await p.waitForTimeout(500); }
        }
        r0.c1688 = slim(got['1688']); if (TB) r0.taobao = slim(got.TAOBAO);
        rec = r0;
      } catch (e) {
        const msg = String(e);
        if (/crash|closed|Target|detached/i.test(msg) && tryN === 0) { try { await fresh(); } catch (e2) {} continue; }
        r0.err = msg.slice(0, 120); rec = r0;
      }
    }
    if (rec.err && /crash|closed|Target|detached/i.test(rec.err)) { console.log(id, 'skip', rec.err); continue; }
    empty = (rec.c1688 && rec.c1688.length) ? 0 : empty + 1;
    if (empty >= 12) { console.log('12 empty answers in a row: stopping (blocked or broken?)'); process.exit(4); }
    fs.appendFileSync(OUT, JSON.stringify(rec) + '\n');
    console.log(id, rec.err || ((rec.c1688 || []).length + '+' + (rec.taobao || []).length));
  }
  try { await b.close(); } catch (e) {}
})();
