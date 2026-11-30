// Builds the two pages for the connected site, as standalone files in site/ (the site's own static pages are the
// template: head, header, footer and scripts are copied from privacy.html in the site repo, which is only read):
//   site/extension.html          -> https://www.puroclassico.com/extension          (what it does, install, FAQ, disclosure)
//   site/extension-privacy.html  -> https://www.puroclassico.com/extension/privacy  (store/privacy.md as a page)
// The screenshots come from tools/store-shots.js (site/img/extension/*.webp). Usage: node tools/site-pages.js
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "..");
const REPO = process.env.HH_REPO || "/home/user/manifest";
const OUT = path.join(ROOT, "site");
const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, "src/manifest.json"), "utf8"));
const VER = manifest.version.replace(/\.0$/, "");                 // "1.1"
const ZIP = `/extension/haul-helper-v${VER}.zip`;
const STORE_URL = "STORE_URL";                                     // the Chrome Web Store address, once the listing is live
const AGENTS = (() => { const box = { encodeURIComponent }; box.self = box; require("vm").runInNewContext(fs.readFileSync(path.join(ROOT, "src/config/agents.js"), "utf8"), box); return box.HH_AGENTS; })();
const DEF = AGENTS.offer(AGENTS.DEFAULT), AGENT_NAMES = AGENTS.ORDER.map(k => AGENTS.AGENTS[k].name);

// ----- the template: privacy.html
const T = fs.readFileSync(path.join(REPO, "privacy.html"), "utf8");
const cut = (a, b, from = 0) => { const i = T.indexOf(a, from), j = T.indexOf(b, i); if (i < 0 || j < 0) throw new Error("template: " + a); return T.slice(i, j + b.length); };
const HEAD_TOP = T.slice(0, T.indexOf("<title>"));                 // doctype, charset, viewport, icon, theme-color
const PRELOAD = cut('<link rel="preload"', ">");
const DS = cut('<link rel="stylesheet" href="/ds.css', ">");
const THEME = cut("<script>(function(){var d=document.documentElement,t;", "</script>");
const LEGAL_CSS = cut("<style>", "</style>");
// the header, without the old "Make an account with MyCNBox" pill (the server pages dropped it; Oopbuy is the default agent)
let HEADER = cut('<a class="skip-link"', "</header>");
HEADER = HEADER.replace(/<a class="hcta"[^>]*>[\s\S]*?<\/a><script>[\s\S]*?<\/script>/, "");
if (/hcta|mycnbox/i.test(HEADER)) throw new Error("header still has the MyCNBox pill");
const FOOT = T.slice(T.indexOf('<footer class="f">'));             // footer, page scripts, search boot, chat
const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const ic = (d, cls = "ic sm", size = 16) => `<svg class="${cls}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${[].concat(d).map(p => `<path d="${p}"/>`).join("")}</svg>`;
const I = {
  chrome: ["M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z", "M12 15.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z", "M12 8.5h8.2", "M8.97 13.75 4.9 6.7", "M15.03 13.75 10.9 20.9"],
  down: "m6 9 6 6 6-6", zip: ["M12 4v11", "m7 10 5 5 5-5", "M5 20h14"], out: ["M7 17 17 7", "M9 7h8v8"], right: "m9 18 6-6-6-6",
  camera: ["M4 8h2.5L8 5.5h8L17.5 8H20a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z", "M12 16.2a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4z"],
  bag: ["M5 8h14l-1.2 12H6.2L5 8z", "M9 8V6.5a3 3 0 0 1 6 0V8"], link: ["M10 13.5a4.5 4.5 0 0 0 6.4.4l3-3a4.5 4.5 0 0 0-6.4-6.4l-1.2 1.2", "M14 10.5a4.5 4.5 0 0 0-6.4-.4l-3 3a4.5 4.5 0 0 0 6.4 6.4l1.2-1.2"],
  coins: ["M9 14.5a5.5 5.5 0 1 0 0-11 5.5 5.5 0 0 0 0 11z", "M15.4 9.6a5.5 5.5 0 1 1-5.8 5.8"], shield: ["M12 3l7 3v5c0 4.5-3 8.5-7 10-4-1.5-7-5.5-7-10V6z", "m9 12 2 2 4-4"],
  xpop: ["M4 5h16v14H4z", "m9.5 9.5 5 5", "m14.5 9.5-5 5"], help: ["M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z", "M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6v.6", "M12 17h.01"],
  tool: ["M14.7 6.3a4 4 0 0 0-5.4 5.4L4 17l3 3 5.3-5.3a4 4 0 0 0 5.4-5.4l-2.4 2.4-2.6-.4-.4-2.6z"], gift: ["M4 11h16v9a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1z", "M3 7h18v4H3z", "M12 7v14", "M12 7c-1.5-3.5-6-3.8-6-1.2C6 7 8 7 12 7z", "M12 7c1.5-3.5 6-3.8 6-1.2C18 7 16 7 12 7z"],
  info: ["M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z", "M12 11v5.5", "M12 7.5h.01"],
};
function page({ title, desc, path: p, css, main, jsonld }) {
  return `${HEAD_TOP}<title>${esc(title)}</title>
<link rel="canonical" href="https://www.puroclassico.com${p}">
<meta name="description" content="${esc(desc)}">
<meta name="robots" content="index,follow">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Puro Classico">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="https://www.puroclassico.com${p}">
<meta property="og:image" content="https://www.puroclassico.com/img/extension/og.jpg">
<meta property="og:image:width" content="1280">
<meta property="og:image:height" content="800">
${PRELOAD}
${DS}
${THEME}
${css}
${jsonld ? `<script type="application/ld+json">${JSON.stringify(jsonld).replace(/</g, "\\u003c")}</script>\n` : ""}</head>
<body>
${HEADER}
${main}
${FOOT}`;
}

// ----- /extension
const FEATURES = [
  ["agents", I.bag, `Open it on ${DEF.name} in one click`, `The "Open in ${DEF.name}" button opens the item on your agent. ${DEF.name} is the default; the arrow lists all ${AGENT_NAMES.length} agents.`],
  ["link-converter", I.link, "Paste any link", "The toolbar popup turns Taobao, Weidian, 1688 and Tmall links, agent links, share text and item IDs into a link for every agent."],
  ["currency", I.coins, "Prices in your currency, fewer pop-ups", "Your currency shows next to CNY prices. Sign-up and promo pop-ups on agent sites are closed for you, with a switch per site."],
  ["settings", I.tool, "Set it once", "Pick your agent and currency, and switch each feature on or off. Settings sync with your browser."],
];
const ALT = {
  "qc-photos": "A Weidian item page with the Haul Helper panel in the corner: four buyer QC photos, an Open in Oopbuy button and the Oopbuy new-user offer.",
  agents: "The Haul Helper agent menu on an item page, listing all 17 shopping agents with Oopbuy ticked.",
  "link-converter": "The Haul Helper popup over an item page: the item link, Open on Oopbuy, QC photos and the other agents.",
  currency: "A Litbuy product page where Haul Helper adds the price in euros next to the CNY price, with the QC photos panel.",
  settings: "The Haul Helper settings: Oopbuy as the agent with its new-user coupons, the currency and the feature switches.",
};
const shot = (k, lazy) => `<img src="/img/extension/${k}.webp" width="1200" height="750" alt="${esc(ALT[k])}"${lazy ? ' loading="lazy" decoding="async"' : ' fetchpriority="high"'}>`;
const STEPS = [
  [I.zip, "Download the zip", `<a href="${ZIP}" download>haul-helper-v${VER}.zip</a>, then unzip it. You get a folder with manifest.json inside.`],
  [I.tool, "Open the extensions page", 'Type <code>chrome://extensions</code> in the address bar (in Edge: <code>edge://extensions</code>).'],
  [I.shield, "Turn on Developer mode", "The switch is at the top right in Chrome, and on the left in Edge."],
  [I.right, "Click Load unpacked", "Choose the unzipped folder. Keep the folder: the browser loads Haul Helper from it."],
  [I.bag, "Pin it", "Click the puzzle piece in the toolbar, then the pin next to Haul Helper. A welcome page shows what to do next."],
];
const FAQ = [
  ["Is Haul Helper free?", "Yes. No account, no ads and nothing to pay. It works in Chrome and Edge."],
  ["Which agents does it work with?", `${AGENT_NAMES.length} shopping agents: ${AGENT_NAMES.slice(0, -1).join(", ")} and ${AGENT_NAMES[AGENT_NAMES.length - 1]}. ${DEF.name} is the default. Pick another one in the settings, or open the item on any agent from the menu.`],
  ["Where do the QC photos come from?", 'From connected spreadsheet sites, Puro Classico first: real photos from buyers, stored for finds on the spreadsheet. When there are none yet, the panel says "No QC photos yet" and links to the item on the site.'],
  [`What is "New to ${DEF.name}?"`, `A short line under the Open button with ${DEF.name}'s new-user offer: ${DEF.line.replace(/^Up/, "up")}, ${DEF.more.charAt(0).toLowerCase() + DEF.more.slice(1)}. It opens ${DEF.name}'s sign-up page with our invite code ${DEF.code}. Hide it with the x, or turn offers off in the settings.`],
  ["Does it change links or track me?", 'No. It never rewrites links on the pages you visit and never redirects you. Invite codes are only in the links you click. There is no analytics and no browsing history: it only looks up QC photos by marketplace and item ID, and loads one exchange-rates file a day. Read the <a href="/extension/privacy">privacy policy</a>.'],
  ["What does the pop-up closer close?", "Sign-up and promo pop-ups on agent sites. It never touches login, checkout, payment or security check pages, and you can switch it off for each site."],
  ["How do I update or remove it?", "The Chrome Web Store version updates itself. A copy loaded from the zip does not: remove it on the extensions page and add the store version once it is out. Removing it deletes its settings."],
];
const EXT_CSS = `<style>
/* /extension (Haul Helper): ds.css gives tokens, header, footer, buttons and type; this lays out the page */
.xw{max-width:1120px;margin:0 auto;padding:32px 32px 80px}
@media(max-width:640px){.xw{padding:24px 16px 64px}}
.x-hero{display:grid;grid-template-columns:minmax(0,5fr) minmax(0,7fr);gap:48px;align-items:center}
@media(max-width:900px){.x-hero{grid-template-columns:1fr;gap:28px}}
.x-hero h1{margin:14px 0 10px}
.x-hero .lead{margin:0 0 24px;color:var(--ink-2)}
.x-cta{display:flex;flex-wrap:wrap;gap:10px}
.x-cta .btn{min-height:48px;padding:0 22px;font-size:15px}
.x-cta .btn .ic{width:18px;height:18px}
.x-fine{margin:14px 0 0;font-size:13.5px;color:var(--muted)}
.x-shot{margin:0;border-radius:var(--r-xl);overflow:hidden;border:1px solid var(--line);box-shadow:var(--sh-lg);background:var(--surface-2);aspect-ratio:16/10}
.x-shot img{display:block;width:100%;height:100%;object-fit:cover}
.x-sec{margin-top:72px}
.x-sec > h2{margin:0 0 8px}
.x-sec > .sub{margin:0 0 24px;color:var(--muted);max-width:44rem}
.x-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:20px}
@media(max-width:760px){.x-grid{grid-template-columns:1fr}}
.x-card{margin:0;background:var(--surface);border:1px solid var(--line);border-radius:var(--r-xl);overflow:hidden;box-shadow:var(--sh-sm)}
.x-card .x-shot{border:0;border-bottom:1px solid var(--line);border-radius:0;box-shadow:none}
.x-card figcaption{padding:18px 20px 20px}
.x-card b{display:flex;align-items:center;gap:10px;font-size:16.5px;letter-spacing:-.01em}
.x-card b .ic{width:18px;height:18px;flex:none;color:var(--ink-2)}
.x-card span{display:block;margin-top:6px;color:var(--muted);font-size:14.5px;line-height:1.55}
.x-steps{list-style:none;padding:0;margin:0;display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:12px;counter-reset:st}
@media(max-width:1000px){.x-steps{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media(max-width:560px){.x-steps{grid-template-columns:1fr}}
.x-steps li{position:relative;counter-increment:st;background:var(--surface);border:1px solid var(--line);border-radius:var(--r-xl);padding:18px 18px 20px}
.x-steps li::before{content:"Step " counter(st);position:absolute;top:24px;right:18px;font-size:12.5px;font-weight:500;color:var(--muted);font-variant-numeric:tabular-nums}
.x-steps i{display:grid;place-items:center;width:40px;height:40px;margin-bottom:14px;border-radius:50%;background:var(--surface-2);color:var(--ink-2);font-style:normal}
.x-steps i .ic{width:20px;height:20px}
.x-steps b{display:block;font-size:16px;letter-spacing:-.01em}
.x-steps span{display:block;margin-top:6px;color:var(--muted);font-size:14.5px;line-height:1.5}
.x-steps a{color:var(--ink)}
.x-steps code{font:500 13px/1.4 var(--mono);background:var(--surface-2);border-radius:6px;padding:1px 5px;color:var(--ink)}
.x-note{margin-top:16px}
.x-offer{display:flex;align-items:center;gap:14px;margin-top:20px;padding:16px 18px;background:var(--surface);border:1px solid var(--line);border-radius:var(--r-xl)}
.x-offer > .ic{width:22px;height:22px;flex:none;color:var(--ink-2)}
.x-offer p{margin:0;color:var(--ink-2);font-size:15px}
.x-offer b{color:var(--ink)}
.x-offer .btn{margin-left:auto;flex:none}
@media(max-width:640px){.x-offer{flex-wrap:wrap}.x-offer .btn{margin-left:0}}
.x-faq{max-width:780px}
.faq-d{border-bottom:1px solid var(--line)}
.faq-d > summary{display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:52px;padding:6px 0;cursor:pointer;list-style:none}
.faq-d > summary::-webkit-details-marker{display:none}
.faq-d > summary h3{margin:0;font-size:17px}
.faq-d > summary .ic{color:var(--muted);transition:transform .15s}
.faq-d[open] > summary .ic{transform:rotate(180deg)}
.faq-d > p{margin:0 0 18px;color:var(--ink-2);line-height:1.6;max-width:68ch}
.faq-d > p a{color:var(--ink)}
.x-disc{max-width:780px}
.xw a.next{display:inline-block;padding:12px 0;font-size:14px;color:var(--muted);text-decoration:none;transition:color .15s}
@media(hover:hover){.xw a.next:hover{color:var(--ink)}}
</style>`;
const extMain = `<main class="xw" id="main">
<section class="x-hero">
<div>
<span class="eyebrow pill">Browser extension for Chrome and Edge</span>
<h1>Haul Helper</h1>
<p class="lead">Buyer QC photos and one-click agent links on Taobao, Weidian, 1688 and Tmall item pages, with prices in your currency. Free, no account.</p>
<div class="x-cta">
<a class="btn primary" href="${STORE_URL}" target="_blank" rel="noopener" data-store>${ic(I.chrome, "ic", 18)}Add to Chrome</a>
<a class="btn" href="#install">${ic(I.zip, "ic", 18)}Install from the zip</a>
</div>
<p class="x-fine">Version ${esc(manifest.version)}. Works with ${AGENT_NAMES.length} shopping agents, ${esc(DEF.name)} by default.</p>
</div>
<figure class="x-shot">${shot("qc-photos", false)}</figure>
</section>

<section class="x-sec" aria-labelledby="x-what">
<h2 id="x-what">What it does</h2>
<p class="sub">Open an item on Taobao, Weidian, 1688 or Tmall and buyer QC photos show in the corner, from connected spreadsheet sites. Click one to see it large. Haul Helper never changes the page's own links.</p>
<div class="x-grid">
${FEATURES.map(([k, icon, t, d]) => `<figure class="x-card"><div class="x-shot">${shot(k, true)}</div><figcaption><b>${ic(icon, "ic", 18)}${esc(t)}</b><span>${esc(d)}</span></figcaption></figure>`).join("\n")}
</div>
<div class="x-offer">${ic(I.gift, "ic", 22)}<p><b>New to ${esc(DEF.name)}?</b> ${esc(DEF.line)}, ${esc(DEF.more.charAt(0).toLowerCase() + DEF.more.slice(1))}. Haul Helper shows the offer under its button; the code is only used if you click.</p><a class="btn" href="${esc(DEF.url)}" target="_blank" rel="sponsored noopener">Sign up${ic(I.out)}</a></div>
</section>

<section class="x-sec" id="install" aria-labelledby="x-install">
<h2 id="x-install">Install it now, from the zip</h2>
<p class="sub">Until Haul Helper is in the Chrome Web Store, you can add it by hand in a minute. The same steps work in Edge.</p>
<ol class="x-steps">
${STEPS.map(([icon, t, d]) => `<li><i aria-hidden="true">${ic(icon, "ic", 20)}</i><b>${t}</b><span>${d}</span></li>`).join("\n")}
</ol>
<p class="note x-note">A copy loaded from the zip does not update itself. When Haul Helper is in the store, remove this copy and add it from the store.</p>
</section>

<section class="x-sec x-faq" aria-labelledby="x-faq">
<h2 id="x-faq">FAQ</h2>
${FAQ.map(([q, a]) => `<details class="faq-d"><summary><h3>${esc(q)}</h3>${ic(I.down)}</summary><p>${a}</p></details>`).join("\n")}
</section>

<section class="x-sec x-disc" aria-labelledby="x-disc">
<h2 id="x-disc">Affiliate disclosure</h2>
<p class="note">Agent links in Haul Helper include our invite codes. We may earn a commission at no cost to you. A code is only used when you click a Haul Helper button or link; Haul Helper never changes links on the pages you visit and never redirects you on its own. Haul Helper is independent and not affiliated with Taobao, Tmall, Weidian, 1688 or any shopping agent.</p>
</section>
<hr>
<a class="next" href="/extension/privacy">Haul Helper privacy policy →</a>
</main>`;
const jsonld = { "@context": "https://schema.org", "@type": "SoftwareApplication", name: "Haul Helper", applicationCategory: "BrowserApplication",
  operatingSystem: "Chrome, Edge", softwareVersion: manifest.version, url: "https://www.puroclassico.com/extension", description: manifest.description,
  offers: { "@type": "Offer", price: "0", priceCurrency: "USD" }, publisher: { "@type": "Organization", "@id": "https://www.puroclassico.com/#org", name: "Puro Classico" } };
fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(path.join(OUT, "extension.html"), page({ title: "Haul Helper: QC photos and agent links for Chrome | Puro Classico", path: "/extension",
  desc: "Haul Helper, a free Chrome and Edge extension: buyer QC photos and one-click agent links on Taobao, Weidian, 1688 and Tmall item pages, prices in your currency.",
  css: EXT_CSS, main: extMain, jsonld }));

// ----- /extension/privacy, from store/privacy.md
const md = fs.readFileSync(path.join(ROOT, "store/privacy.md"), "utf8").split("\n");
const inline = s => esc(s).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>")
  .replace(/the Puro Classico Discord \(www\.puroclassico\.com\/discord\)/g, 'the <a href="/discord">Puro Classico Discord</a>')
  .replace(/Puro Classico \(www\.puroclassico\.com\)/g, '<a href="/">Puro Classico</a>');
let updated = "", body = [], list = null;
const flush = () => { if (list) { body.push(`<${list.t}>${list.items.map(i => `<li>${i}</li>`).join("")}</${list.t}>`); list = null; } };
for (const line of md) {
  if (/^# /.test(line)) continue;
  if (/^Last updated:/.test(line)) { updated = line; continue; }
  let m;
  if ((m = line.match(/^## (.+)/))) { flush(); body.push(`<h2>${inline(m[1])}</h2>`); continue; }
  if ((m = line.match(/^- (.+)/))) { if (!list || list.t !== "ul") { flush(); list = { t: "ul", items: [] }; } list.items.push(inline(m[1])); continue; }
  if ((m = line.match(/^\d+\. (.+)/))) { if (!list || list.t !== "ol") { flush(); list = { t: "ol", items: [] }; } list.items.push(inline(m[1])); continue; }
  if (!line.trim()) { flush(); continue; }
  flush(); body.push(`<p>${inline(line)}</p>`);
}
flush();
const privMain = `<main class="wrap" id="main">
<p class="eyebrow pill">Legal</p>
<h1>Haul Helper privacy policy</h1>
<div class="updated">${esc(updated)}</div>

<div class="card">
${body.join("\n")}
</div>

<hr>
<a class="next" href="/extension">About Haul Helper →</a>
</main>`;
fs.writeFileSync(path.join(OUT, "extension-privacy.html"), page({ title: "Haul Helper privacy policy | Puro Classico", path: "/extension/privacy",
  desc: "Privacy policy for Haul Helper, the Chrome and Edge extension by Puro Classico: no account, no analytics, no browsing history.",
  css: LEGAL_CSS.replace("/* legal pages (v9): ds.css gives the header, footer, type and tokens; this only lays out the text */", "/* Haul Helper privacy policy: the legal pages' layout (privacy.html) */"), main: privMain }));
console.log("site/extension.html, site/extension-privacy.html");
