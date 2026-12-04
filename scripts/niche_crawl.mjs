// A niche site shows the finds of one group and links only to pages it has (CLAUDE.md, "Only the site's own finds").
// This crawls a running site and counts what breaks that: finds from outside the group on a page, and links to pages
// functions/_lib/niche.js nicheRedirect would turn away (other brands, /best, /new, a category without the site's finds).
//   node scripts/niche_crawl.mjs oldmoney https://oldmoney.manifest-bq9.pages.dev   the preview, or the site's domain
//   node scripts/niche_crawl.mjs oldmoney http://127.0.0.1:8788                     a local server (npx wrangler pages dev . --port 8788)
// Exit 1 when it finds one. Run it after a change to a server page's lists of finds or links (pages.js, site.js), and
// for a new site before the owner sees it. Needs no keys: it reads pages and tests them against this checkout's rules.
import http from "node:http";
import { idx, CATS, FINDS_PLUS } from "../functions/_lib/site.js";
import { nicheOf, nicheRedirect, mineOf } from "../functions/_lib/niche.js";

const [key, base = "http://127.0.0.1:8788"] = process.argv.slice(2);
const site = key && nicheOf(new URL(`https://${key}.localhost/`));
if (!site) { console.error("usage: node scripts/niche_crawl.mjs <site key> [address]"); process.exit(2); }
const u0 = new URL(base), local = /^(127\.0\.0\.1|localhost)$/.test(u0.hostname);
// a local server knows the site by its Host; fetch may not set that header, so the local read goes through http
const get = p => local
  ? new Promise((res, rej) => { const q = http.request({ host: u0.hostname, port: u0.port, path: p, headers: { Host: `${key}.localhost` } }, r => { let t = ""; r.setEncoding("utf8"); r.on("data", d => t += d); r.on("end", () => res({ status: r.statusCode, text: r.statusCode === 200 ? t : "" })); }); q.on("error", rej); q.setTimeout(120000, () => q.destroy(new Error("no answer in 120 s"))); q.end(); })
  : fetch(u0.origin + p, { redirect: "manual", headers: { "user-agent": "niche-crawl" } }).then(async r => ({ status: r.status, text: r.status === 200 ? await r.text() : "" }));

const { byId } = idx(), mine = mineOf(site);
const outside = id => { let p = null; try { p = byId.get(decodeURIComponent(id)); } catch (e) {} return !!p && !mine(p); };
const turned = h => !/^\/(product|img|api|go|e|r|c|fonts)\//.test(h) && nicheRedirect(site, h) !== null;
const cats = Object.values(CATS).map(c => "/category/" + c.slug).filter(p => nicheRedirect(site, p) === null);
const queue = ["/", "/spreadsheet", "/brands", "/guides", "/tools", "/how-to-order", "/privacy", "/terms", "/nope-404",
  "/oopbuy-spreadsheet", "/kakobuy-spreadsheet", "/mycnbox-spreadsheet", "/litbuy-spreadsheet", "/hipobuy-spreadsheet", "/weidian-spreadsheet", "/taobao-spreadsheet", "/1688-spreadsheet", ...cats];
const seen = new Set(), more = { brand: 0, sub: 0, ab: 0, product: 0 }, CAP = { brand: 6, sub: 6, ab: 3, product: 3 };
let pages = 0, finds = 0, links = 0, bad = 0;
while (queue.length && pages < 140) {
  const p = queue.shift(); if (seen.has(p)) continue; seen.add(p);
  let r; try { r = await get(p); } catch (e) { console.log(`no answer: ${p} (${e.message})`); bad++; continue; }
  pages++;
  if (!r.text) { if (r.status !== 404 || p !== "/nope-404") { console.log(`${r.status} ${p}`); if (r.status >= 500) bad++; } if (r.status !== 404) continue; }
  const body = r.text.replace(/<script\b[\s\S]*?<\/script>/g, "");
  const ids = [...new Set([...body.matchAll(/href="\/product\/([^"#?]+)/g)].map(m => m[1]))], out = ids.filter(outside);
  const hrefs = [...new Set([...body.matchAll(/<a\b[^>]*\bhref="(\/[^"#?]*)[^"]*"/g)].map(m => m[1]))], gone = hrefs.filter(turned);
  finds += ids.length; links += hrefs.length;
  if (out.length) { bad++; console.log(`${p}: ${out.length} of ${ids.length} finds are not the site's: ${out.slice(0, 4).map(id => { const q = byId.get(decodeURIComponent(id)); return `${q.brand} ${String(q.title).slice(0, 24)}`; }).join("; ")}`); }
  if (gone.length) { bad++; console.log(`${p}: ${gone.length} links to pages the site does not have: ${gone.slice(0, 8).join(" ")}`); }
  // the home page names one number of finds: its search line and the line under its title agree, and neither is the main site's
  if (p === "/") {
    const ph = (body.match(/placeholder="Search ([\d,]+\+?) finds"/) || [])[1], sub = (body.match(/<p class="hero-sub[^>]*>([\d,]+\+?) /) || [])[1];
    if (ph && sub && ph !== sub) { bad++; console.log(`/: the search line says ${ph} finds, the line under the title ${sub}`); }
    if (!site.all && body.includes(`Search ${FINDS_PLUS} finds`)) { bad++; console.log(`/: the main site's count (${FINDS_PLUS}) is on the page`); }   // a site with every find has the main site's count
  }
  // more pages to read: every guide and tool, and a few brands, types, agent and brand pages and finds
  const add = (kind, rx) => { for (const m of body.matchAll(rx)) { if (more[kind] >= CAP[kind]) break; if (!seen.has(m[1]) && !queue.includes(m[1]) && !turned(m[1])) { queue.push(m[1]); more[kind]++; } } };
  if (/^\/(guides|tools)$/.test(p)) for (const m of body.matchAll(/href="(\/(?:guides|tools)\/[a-z0-9-]+)"/g)) if (!seen.has(m[1]) && !turned(m[1])) queue.push(m[1]);
  if (p === "/brands") add("brand", /href="(\/brand\/[a-z0-9-]+)"/g);
  if (p.startsWith("/category/")) add("sub", /href="(\/category\/[a-z0-9-]+\/[a-z0-9-]+)"/g);
  if (/-spreadsheet$/.test(p)) add("ab", /href="(\/[a-z0-9]+-spreadsheet\/[a-z0-9-]+)"/g);
  if (p === "/" || p.startsWith("/brand/")) add("product", /href="(\/product\/[^"#?]+)"/g);
}
// The sitemap (4 Dec 2026). A site with its own canonicals (`own`) lists its own pages and finds: each must be found,
// may be indexed and names itself as canonical (every page, and the first 30 finds). Every other site lists its
// homepage only (and /extension where it has that page), since its other pages point Google at the main site.
let smNote = "";
{ let sm = ""; try { sm = (await get("/sitemap.xml")).text; } catch (e) {}
  const o = site.origin, locs = [...sm.matchAll(/<url><loc>([^<]+)<\/loc>/g)].map(m => m[1]), foreign = locs.filter(l => !l.startsWith(o + "/"));
  if (!locs.length || foreign.length) { bad++; console.log(`/sitemap.xml: ${locs.length ? `${foreign.length} addresses are not on ${o}: ${foreign.slice(0, 3).join(" ")}` : "no addresses"}`); }
  const paths = locs.filter(l => l.startsWith(o + "/")).map(l => l.slice(o.length));
  if (site.own) {
    const fp = paths.filter(p => p.startsWith("/product/")), rest = paths.filter(p => !p.startsWith("/product/"));
    if (rest.length < 10) { bad++; console.log(`/sitemap.xml: only ${rest.length} pages`); }
    let wrong = 0;
    for (const p of [...rest, ...fp.slice(0, 30)]) {
      let r; try { r = await get(p); } catch (e) { r = { status: 0, text: "" }; }
      const meta = (r.text.match(/<meta name="robots" content="([^"]*)"/) || [])[1] || "", canon = (r.text.match(/<link rel="canonical" href="([^"]*)"/) || [])[1] || "";
      const why = r.status !== 200 ? `answers ${r.status}` : /noindex/i.test(meta) ? `says ${meta}` : canon !== o + p ? `names ${canon || "no canonical"}` : "";
      if (why && wrong++ < 8) console.log(`/sitemap.xml lists ${p}, which ${why}`);
    }
    if (wrong) bad++;
    smNote = ` Its sitemap: ${rest.length} pages and ${fp.length} finds.`;
  } else {
    const extra = paths.filter(p => p !== "/" && !(site.ext && p === "/extension"));
    if (extra.length) { bad++; console.log(`/sitemap.xml lists more than the homepage: ${extra.slice(0, 4).join(" ")}`); }
  }
}
console.log(`${site.name}, ${u0.host}: ${pages} pages, ${finds} links to finds, ${links} other links. ${bad ? bad + " pages to fix" : "No find from outside the group and no link to a page the site does not have"}.${smNote}`);
process.exit(bad ? 1 : 0);
