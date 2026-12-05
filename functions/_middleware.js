// Routes the server-rendered SEO pages (hubs, guides, sitemaps) and turns the SPA's catch-all
// "200 + homepage" for unknown paths into a real 404, so Google doesn't see soft-404 duplicates.
import { creatorOf } from "./_lib/creators.js";
import { notFound, ensureStats, statsLoaded, BRAND_ALIAS, slug, idx, DISCORD_INVITE, BUILT, liveCopy, newest, FINDS_PLUS, QC_PLUS, AGENT_NAMES_ALL } from "./_lib/site.js";
import { renderBrand, renderCategory, renderAgent, renderAgentBrand, renderOldMoney, renderBrands, renderAbout, renderGuides, renderGuide, renderModels, renderModel, renderTools, renderTool,
  sitemapIndex, sitemapPages, sitemapProducts, mergedBest, hubSpec, hubParts, hubList, appCards, appPager, APP_CARDS, PRODUCT_TPL, renderPlat, fitTitle, renderNew, newFindsHtml, NEW_LINKS, HX_CSS } from "./_lib/pages.js";
import { imgSrc, navKey, SWAP_VER, setHidden, AGENT_ORDER, RS_SB, yearRoll } from "./_lib/site.js";
import { spHero, trendItems, SP_CSS, SP_JS } from "./_lib/sp_hero.js";
import { reportedIds, reportedOk } from "./_lib/reported.js";
import { TILE_LIGHT_JS } from "./_lib/photo_tiles.js";
import { OLD_MONEY } from "./_lib/content.js";
import { isArchive, archiveRewrite, archiveShow, archiveRows, archiveOrder, archiveRedirect, ARCH_ROBOTS, ARCH_BLOCK, ARCH_MANIFEST, archLinksPage, archCachedPage, CREATOR, LINKS_PAGE, noWordmark, noWordmarkLink } from "./_lib/archive.js";
import { adsOn, adsCsp, nicheOf, nicheBare, nicheRows, nicheList, nicheSpec, nicheRedirect, nicheRewrite, nicheCachedPage, nicheRobots, nicheSitemap, nicheManifest, nicheAccounts } from "./_lib/niche.js";   // the owner's niche sites (1 Dec 2026)
import { SITE_BUILD } from "./_lib/site_build.js";   // a site with its own build (3 Dec 2026)
import { NICHE_HOSTS } from "./_lib/niche_hosts.js";
import { giveawayShow, giveawayRewrite, renderGiveaway } from "./_lib/giveaway.js";   // the Christmas giveaway (3 Dec 2026)
import { archSeoPath, renderArchPage, renderArchEdits, archSitemap, archLlms } from "./_lib/archive_seo.js";   // his own SEO pages (29 Nov 2026)   // Archive Finds (28 Nov 2026)
// The welcome tour's "Old money / Grisch" style (26 Nov 2026) is the /old-money page's brand list: sent to every app page
// with TILE_LIGHT_JS, so the app reads the same list (window.PC_OLD_MONEY, pcStyleScore in index.html).
const STYLE_JS = `<script>window.PC_OLD_MONEY=${JSON.stringify(OLD_MONEY.brands).replace(/</g, "\\u003c")}</script>`;

// Real static HTML pages (everything else that comes back as HTML is the SPA fallback -> 404).
const STATIC_HTML = new Set(["/", "/index.html", "/privacy", "/privacy.html", "/terms", "/terms.html", "/stats", "/stats.html",
  "/how-to-order", "/how-to-order.html", "/admin", "/admin.html", "/links", "/links.html", "/partner", "/partner.html", "/reddit", "/reddit.html",
  "/extension", "/extension.html", "/extension/privacy", "/extension/privacy.html"]);   // Haul Helper, the browser extension (30 Nov 2026)   // /reddit: the daily Reddit post (28 Nov 2026)
const VERIFY = { "/googleaea131de20fbf72e.html": "google-site-verification: googleaea131de20fbf72e.html" };
// Paths answered by real Functions (exact shapes only, so /api/nope, /product/ or /product/<id>/x still 404).
const PASS = /^\/api\/(qc|qc-check|hio-check|img|geo|chat|link|feedback|email-hook|archive-auth|niche-auth|archive-signups|archive-live|site-stats|creator|swap-ping|swaps|partner-deleted|partner-rpc|signup-backup)$|^\/r\/[^/]+$|^\/c\/[^/]+$|^\/product\/[^/]+$|^\/unsubscribe$|^\/go\/[^/]+$|^\/e\/[A-Za-z0-9_-]{22}\/[a-z0-9-]+\/[a-z0-9-]+$|^\/e\/o\/[A-Za-z0-9_-]{22}\/[a-z0-9-]+\.gif$/;   // /e/: email click tracker and open pixel; /email-settings and /api/email-hook (Plunk webhooks): Email v2
// Repo-internal files that Pages would otherwise serve from the repo root (scripts, workflows, the bots' state files).
// Tested on the path as sent and on its percent-decoded form: Pages decodes the path to find the file, so
// /%73cripts/x.py used to slip past a rule that only saw the encoded spelling.
const PRIVATE = /^\/+(scripts|\.github|functions|docs|\.claude)(\/|$)|^\/+(readme\.md|claude\.md|design\.md|discord_posted\.json|discord_sent\.json|finds_used\.json|shorts_log\.json|nonsb\.txt)$/i;
const decoded = p => { try { return decodeURIComponent(p); } catch (e) { return p; } };
// The project's own *.pages.dev address. Its subdomains are preview deployments (<commit>.… and <branch>.…).
const PAGES_DEV = "manifest-bq9.pages.dev";
const json404 = () => new Response(JSON.stringify({ error: "not found" }), { status: 404, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });

// Old hub URLs of merged brand spellings (/brand/essential -> /brand/essentials)
const BRAND_MOVED = {};
for (const [from, to] of Object.entries(BRAND_ALIAS)) if (slug(from) !== slug(to)) BRAND_MOVED[slug(from)] = slug(to);

function paged(fn, arg, nStr, base) {
  if (!nStr) return fn(arg, 1);
  const n = parseInt(nStr, 10);
  if (!(n >= 1)) return null;                                      // /x/0 -> 404
  if (n === 1 || String(n) !== nStr) return Response.redirect(n === 1 ? base : base + "/" + n, 301);  // /x/1, /x/01 duplicate /x, /x/02 -> /x/2
  return fn(arg, n);
}
// Like paged(), for a hub whose pages 2+ are retired: page 1 renders, /1 goes to the hub, and a page N that exists
// (rendered once to check) gets a single 301 to `to(n)`, also when spelled /02. Anything else is a 404 (null).
function retired(render, nStr, base, to) {
  if (!nStr) return render(1);
  const n = parseInt(nStr, 10);
  if (!(n >= 1)) return null;
  if (n === 1) return Response.redirect(base, 301);
  return render(n) ? Response.redirect(to(n), 301) : null;
}

// Preview deployments are served as they are, so a change can be tried on Cloudflare before it goes live, but never
// indexed: every answer from one carries "x-robots-tag: noindex" (canonical tags point at www.puroclassico.com anyway).
// Pages applies _headers only to files it serves itself. Everything a Function builds (hubs, guides, product pages, the
// 404 page, redirects) came back without them (checked 28 Oct 2026), so they are added here. Keep in step with _headers.
const SECURITY_HEADERS = {
  "strict-transport-security": "max-age=63072000; includeSubDomains; preload",
  "x-content-type-options": "nosniff",
  "x-frame-options": "DENY",
  "referrer-policy": "strict-origin-when-cross-origin",
  "permissions-policy": "geolocation=(), microphone=(), camera=(), payment=(), usb=()",
  "cross-origin-opener-policy": "same-origin-allow-popups",
  "content-security-policy": "default-src 'self'; script-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net https://static.cloudflareinsights.com https://accounts.google.com/gsi/client; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://accounts.google.com/gsi/style; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: https:; connect-src 'self' https://*.supabase.co wss://*.supabase.co https://cloudflareinsights.com https://accounts.google.com/gsi/; frame-src https://*.supabase.co https://accounts.google.com https://appleid.apple.com; object-src 'none'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'; upgrade-insecure-requests",
};
// fb.puroclassico.com (14 Nov 2026): the same site, with a partner's MyCNBox invite code in place of ours, on sign-up links,
// the shown code and the Buy buttons. Only pages and scripts are rewritten, and only on hosts starting "fb.", so www is untouched.
// The /go redirect does its own swap (go/[agent].js). Item links carry the partner's inviteCode instead of our referId.
const FB_INVITE = "AADAXV";
const FB_SIGNUP = "https://m.mycnbox.com/pages/login/index?inviteCode=" + FB_INVITE;
const FB_RE = /https:\/\/mycnbox\.com\/login\/main-login\?inviteCode=AACPYA|AACPYA|referId=" \+ AGENT_REFS\.mycnbox|referId="\+R\.mycnbox|referId=\$\{AGENT_REFS\.mycnbox\}|referId=\$\{REFS\.mycnbox\}|referId=LHYDVW/g;
const fbSwap = m => m === "AACPYA" ? FB_INVITE : m.startsWith("https:") ? FB_SIGNUP : m.includes('"') ? `inviteCode=${FB_INVITE}"` : `inviteCode=${FB_INVITE}`;
// 21 Nov 2026 (owner): the header logo on fb.* (.brand-img in index.html, header.h .logo on the ds.css pages) is the "FB × puro classico" lockup (logo-fb-wordmark.png, an alpha mask like
// logo-wordmark.png, so it takes the ink colour in light and dark). The sizes beat the !important ones in index.html; 130px on
// phones keeps the header row as it was.
const FB_LOGO_CSS = '<style>html .brand-img,html header.h .logo{-webkit-mask-image:url(/logo-fb-wordmark.png);mask-image:url(/logo-fb-wordmark.png);' +
  'height:30px!important;width:178px!important}@media(max-width:560px){html .brand-img,html header.h .logo{height:22px!important;width:130px!important}}</style>';
async function fbRewrite(res) {
  const type = res.headers.get("content-type") || "";
  if (res.status !== 200 || !/html|javascript/i.test(type)) return res;
  let body = (await res.text()).replace(FB_RE, fbSwap);
  if (/html/i.test(type)) body = noWordmark(body).replace(/<\/head>|<a class="brand"/, m => FB_LOGO_CSS + m);   // index.html leaves out </head>: then just before the logo; the lockup is another file, so the main logo's preload goes
  const out = new Response(body, res);
  for (const h of ["content-length", "content-encoding", "etag"]) out.headers.delete(h);
  if (/html/i.test(type)) noWordmarkLink(out.headers);
  return out;
}
// 15 Nov 2026 (Search Console check): pages that once had Google traffic must not end in a 404 when the catalogue moves.
// A hub that no longer exists sends the visitor (and Google) to the closest live page with a 301:
//   /<agent>-spreadsheet/<brand>  -> /brand/<brand> when that brand has a hub, else /<agent>-spreadsheet
//   /best/<brand>-<thing>         -> /brand/<brand> (longest brand slug that prefixes it), else /brands
//   /<hub>/<page number>          -> /<hub> (a page past the end after the catalogue shrank)
function rescue(path) {
  let m;
  const brands = () => new Set(idx().brandSlug.values());
  if (!path.startsWith("/product/") && (m = path.match(/^\/(.+)\/\d{1,3}\/?$/))) return "/" + m[1];   // page numbers only, never a product id
  if ((m = path.match(/^\/([a-z0-9]+)-spreadsheet\/([a-z0-9-]+)\/?$/))) return brands().has(m[2]) ? "/brand/" + m[2] : "/" + m[1] + "-spreadsheet";
  if ((m = path.match(/^\/best\/([a-z0-9-]+)\/?$/))) {
    const b = [...brands()].filter(x => m[1] === x || m[1].startsWith(x + "-")).sort((a, z) => z.length - a.length)[0];
    return b ? "/brand/" + b : "/brands";
  }
  return null;
}
// A site with its own build (functions/_lib/site_build.js). On main its domain's pages come from that build's
// deployment: siteProxy hands the request over with the domain in x-site-host (the APIs stay here, where the keys are).
// On the build, siteCtx gives the request its domain back, so links, canonicals and kept pages carry the real address.
const SITE_API = /^\/(api|e|go|r|c)\/|^\/unsubscribe\/?$/;
// A niche site's /stats page (site-stats.html): its name, icon and colour, light and dark (5 Dec 2026).
const STATS_LOOK = {
  repsheet: { icon: "/img/niche/haulhelper-192.png", acc: "#0071E3", dark: "#4DA3FF" },
  bob: { icon: "/img/niche/bob-192.png", acc: "#111113", dark: "#F5F5F7" },
  oldmoney: { icon: "/img/niche/oldmoney-192.png", acc: "#14213D", dark: "#F3EBDB" },
};
async function siteStatsPage(ctx, url, site) {
  const look = STATS_LOOK[site.key] || STATS_LOOK.repsheet;
  const r = await ctx.env.ASSETS.fetch(new Request(url.origin + "/site-stats", { method: "GET" }));
  if (!r.ok) return r;
  const name = String(site.name || "Stats").replace(/[<>&"]/g, "");
  const html = (await r.text()).split("__SITE_NAME__").join(name).split("__SITE_ICON__").join(look.icon)
    .split("__ACCENT_DARK__").join(look.dark).split("__ACCENT__").join(look.acc);
  return new Response(html, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "x-robots-tag": "noindex, nofollow" } });
}

async function siteProxy(ctx, url, site) {
  const h = new Headers();
  for (const k of ["accept", "accept-language", "if-none-match", "if-modified-since", "user-agent", "range"]) { const v = ctx.request.headers.get(k); if (v) h.set(k, v); }
  h.set("x-site-host", url.hostname);
  // the build has no keys: main tells it whether the site's own list is on (sign-in, stars, the card)
  // (with every request, 4 Dec 2026: it was sent only when the Accept header named html, so a page asked for by a
  // monitor or curl was made without sign-in and then kept 30 minutes for every visitor of that data centre)
  if (site.acct) { try { if ((await nicheAccounts(ctx.env, url, site)).live) h.set("x-site-acct", "1"); } catch (e) {} }
  const r = await fetch(site.build + url.pathname + url.search, { method: ctx.request.method, headers: h, redirect: "manual" });
  const out = new Response(r.body, r), loc = out.headers.get("location");
  if (loc && loc.startsWith(site.build)) out.headers.set("location", url.origin + loc.slice(site.build.length));
  // The build is a preview deployment, and Cloudflare marks every answer of one "x-robots-tag: noindex". Passed on, that
  // mark kept the whole site out of Google on its own domain (found 4 Dec 2026, a day after the site moved there). A
  // page that is found goes by its own rule again (its robots meta tag); a longer rule ("noindex, nofollow") and a
  // missing page keep the header.
  if (r.status === 200 && !url.hostname.endsWith("." + PAGES_DEV) && (out.headers.get("x-robots-tag") || "").trim().toLowerCase() === "noindex") out.headers.delete("x-robots-tag");
  return out;
}
// The sitemap of a site with its own canonicals (niche.js `own`: Bob Grisch, whose pages are made from his finds on his
// build). It listed the homepage only, like the sites whose other pages point Google at www.puroclassico.com, so nothing
// told Google about his brands, categories and finds (4 Dec 2026). Now: the engine's list of pages, made from this
// build's finds, kept to the kinds of page this site has (OWN_PAGES, and nicheRedirect says the page is here), then the
// finds whose own page may be indexed. Each address is the site's own, as its canonical tags say.
const OWN_PAGES = /^\/($|(spreadsheet|brands|how-to-order|privacy|terms)$|[a-z0-9]+-spreadsheet(\/[a-z0-9-]+)?$|category\/[a-z0-9-]+(\/[a-z0-9-]+)?$|brand\/[a-z0-9-]+$)/;
async function ownSitemap(ctx, url, site) {
  await ensureStats(url.origin);
  const rep = await reportedIds(ctx.env, url.origin); setHidden(rep);
  const MAIN_RE = /https:\/\/www\.puroclassico\.com(?=\/)/g;
  const rows = async res => [...(await res.text()).matchAll(/<url><loc>https:\/\/www\.puroclassico\.com(\/[^<]*)<\/loc>(.*?)<\/url>/g)];
  const pages = (await rows(sitemapPages())).filter(m => OWN_PAGES.test(m[1]) && !/\/\d+$/.test(m[1]) && nicheRedirect(site, m[1]) === null);
  const finds = await rows(sitemapProducts(rep));
  const body = [...pages, ...finds].map(m => `<url><loc>${site.origin}${m[1]}</loc>${m[2].replace(MAIN_RE, site.origin)}</url>`).join("\n");
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n${body}\n</urlset>\n`,
    { headers: { "content-type": "application/xml; charset=utf-8", "cache-control": "public, max-age=3600" } });
}
function siteCtx(ctx) {
  const h = SITE_BUILD && ctx.request.headers.get("x-site-host"), s = h && NICHE_HOSTS.find(x => x.key === SITE_BUILD);
  if (!s || !s.host.test(h) || !/^[a-z0-9.-]{4,80}$/i.test(h)) return ctx;
  const u = new URL(ctx.request.url); u.protocol = "https:"; u.hostname = h; u.port = "";
  const request = new Request(u.toString(), ctx.request);
  return { request, env: ctx.env, params: ctx.params, data: ctx.data, functionPath: ctx.functionPath, waitUntil: p => ctx.waitUntil(p),
    passThroughOnException: () => ctx.passThroughOnException && ctx.passThroughOnException(), next: (a, b) => a === undefined ? ctx.next() : ctx.next(a, b) };
}
export async function onRequest(ctx0) {
  const ctx = siteCtx(ctx0);
  // owner, 15 Nov 2026: "remove the swipe function entirely": Swipe Finds is gone, old links land on the homepage
  if (/^\/feed(\.html)?\/?$/.test(new URL(ctx.request.url).pathname)) return Response.redirect(new URL("/", ctx.request.url).toString(), 301);
  // Archive Finds (functions/_lib/archive.js): his host gets his finds, look, copy and codes; owner-only pages and the
  // sitemaps are not his (every page but his homepage points Google at www.puroclassico.com)
  const u0 = new URL(ctx.request.url), arch = isArchive(u0);
  if (u0.hostname === "archive-finds.com") return Response.redirect("https://www.archive-finds.com" + u0.pathname + u0.search, 301);   // one address for his site
  if (arch && /^\/links(\.html)?\/?$/.test(u0.pathname)) return CREATOR && LINKS_PAGE ? archLinksPage(ctx, u0) : new Response(null, { status: 302, headers: { location: "/", "cache-control": "no-store" } });   // his link in bio (29 Nov 2026); the neutral site has none (owner, 3 Dec 2026)
  if (arch && ARCH_BLOCK.test(u0.pathname)) return Response.redirect(u0.origin + "/", 302);
  // his own /stats (owner, 28 Nov 2026): archive-stats.html with data/archive_stats.json (scripts/archive_stats.py)
  if (arch && /^\/stats(\.html)?\/?$/.test(u0.pathname)) {
    const r = await ctx.env.ASSETS.fetch(new Request(u0.origin + "/archive-stats", { method: "GET" }));
    return new Response(r.body, { status: r.status, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "x-robots-tag": "noindex, nofollow" } });
  }
  const ar = arch ? archiveRedirect(u0.pathname) : null;
  if (ar) return Response.redirect(/^https?:\/\//.test(ar) ? ar : u0.origin + ar, 302);
  if (arch && u0.pathname === "/robots.txt") return new Response(ARCH_ROBOTS, { headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "public, max-age=3600" } });
  if (arch && u0.pathname === "/sitemap.xml") return archSitemap();   // his own pages only (archive_seo.js)
  if (arch && u0.pathname === "/llms.txt") return archLlms();
  if (arch && u0.pathname === "/manifest.webmanifest") return new Response(ARCH_MANIFEST, { headers: { "content-type": "application/manifest+json; charset=utf-8", "cache-control": "public, max-age=86400" } });
  if (arch && /^\/sitemap[\w-]*\.xml$/.test(u0.pathname)) return new Response("not found", { status: 404, headers: { "cache-control": "public, max-age=3600" } });
  // Niche sites (functions/_lib/niche.js, 1 Dec 2026): the owner's own sites for one group of finds each (Old Money Sheet).
  // Their host gets only that group's finds, the site's name and look; pages they do not have go to the closest one.
  const nb = nicheBare(u0);
  if (nb) return Response.redirect(nb.origin + u0.pathname + u0.search, 301);   // one address per site
  const niche = arch ? null : nicheOf(u0);
  // Their own /stats (owner, 5 Dec 2026: "make a /stats for all of the pages", chose "Own /stats per site" and "Public"):
  // site-stats.html in the site's name, icon and colour, numbers from /api/site-stats. Served here, before a site with a
  // build of its own is handed over (the build has no keys and an older copy of the numbers).
  if (/^\/site-stats(\.html)?\/?$/.test(u0.pathname)) return Response.redirect(u0.origin + "/stats", 302);
  if (niche && /^\/stats(\.html)?\/?$/.test(u0.pathname)) return siteStatsPage(ctx, u0, niche);
  if (!SITE_BUILD && niche && niche.build && !SITE_API.test(u0.pathname) && (ctx.request.method === "GET" || ctx.request.method === "HEAD")) return siteProxy(ctx, u0, niche);
  // A creator's short link (2 Dec 2026, owner: "Check puroclassico.com/waldo clicks"): puroclassico.com/<code> counts like
  // /r/<code> (functions/r/[code].js: the visit's source, the 30-day referral cookie, the click), for codes in creators.js.
  { const sc = !arch && !niche && /^\/([A-Za-z0-9_-]{3,24})\/?$/.exec(u0.pathname);
    if (sc && creatorOf(sc[1].toLowerCase())) return new Response(null, { status: 302, headers: { location: "/r/" + sc[1].toLowerCase() + u0.search, "cache-control": "no-store" } }); }
  if (niche) {
    const to = nicheRedirect(niche, u0.pathname);
    if (to) return Response.redirect(/^https?:\/\//.test(to) ? to : u0.origin + to, 302);
    if (u0.pathname === "/robots.txt") return new Response(nicheRobots(niche), { headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "public, max-age=3600" } });
    if (u0.pathname === "/sitemap.xml") return niche.own ? ownSitemap(ctx, u0, niche) : nicheSitemap(niche);   // its homepage: every other page points at www.puroclassico.com; a site with its own canonicals lists its pages
    if (u0.pathname === "/manifest.webmanifest") return new Response(nicheManifest(niche), { headers: { "content-type": "application/manifest+json; charset=utf-8", "cache-control": "public, max-age=86400" } });
    if (/^\/sitemap[\w-]*\.xml$/.test(u0.pathname) || u0.pathname === "/llms.txt") return new Response("not found", { status: 404, headers: { "cache-control": "public, max-age=3600" } });
    if (niche.key === "repsheet" && u0.pathname === "/favicon.ico") return Response.redirect(u0.origin + niche.icons.fav, 301);   // Haul Helper's own mark, not Puro Classico's (SEO pass, 5 Dec 2026)
  }
  // (Haul Helper, SEO pass 5 Dec 2026: a search engine's ownership file passes as it is. The page rewrite added the
  // account script to it, and a verification file must hold its one line.)
  const asIs = !!niche && niche.key === "repsheet" && !!VERIFY[u0.pathname];
  let res = (arch && await archCachedPage(ctx, u0)) || (niche && !asIs && await nicheCachedPage(ctx, u0, niche)) || await route(ctx);   // kept pages answer before they are made again (29 Nov 2026)
  // (4 Dec 2026: the address is built from this site's origin and a path with single slashes. "//example.com/1" used to
  // come back from rescue() as "//example.com", which a browser reads as another site: an open redirect on every host.)
  if (res.status === 404) { const u = new URL(ctx.request.url), to = rescue(u.pathname.replace(/[\/\\]{2,}/g, "/")); if (to) return Response.redirect(u.origin + to, 301); }
  if (res.status === 404 && (res.headers.get("content-type") || "").includes("text/html")) { const m = await missApp(ctx); if (m) res = m; }
  if (arch) res = await archiveRewrite(ctx, res, u0);
  if (niche && !asIs) res = await nicheRewrite(ctx, res, u0, niche);
  if ((!arch || !CREATOR) && !DISCORD_INVITE) res = noDiscord(res);   // no Discord links while the new server is made (2 Dec 2026); Archive Finds without a creator has none either (3 Dec 2026)
  if (!arch && !niche && giveawayShow(u0)) res = giveawayRewrite(res, u0);   // the Christmas giveaway bar and homepage card, Puro Classico only (3 Dec 2026)
  if (/^fb\./i.test(new URL(ctx.request.url).hostname)) res = await fbRewrite(res);
  const preview = new URL(ctx.request.url).hostname.endsWith("." + PAGES_DEV);
  const bare = !res.headers.has("x-content-type-options");   // built by a Function, so _headers never reached it
  const ads = adsOn(new URL(ctx.request.url).hostname) && /text\/html/i.test(res.headers.get("content-type") || "");   // Haul Helper's Google tag (5 Dec 2026)
  if (!preview && !bare && !ads) return res;
  const out = new Response(res.body, res);   // a copy, because the headers of a redirect or a static asset cannot be changed
  if (bare) for (const [k, v] of Object.entries(SECURITY_HEADERS)) out.headers.set(k, v);
  if (ads) out.headers.set("content-security-policy", adsCsp(out.headers.get("content-security-policy") || SECURITY_HEADERS["content-security-policy"]));
  if (preview) out.headers.set("x-robots-tag", "noindex");
  return out;
}

// No Discord on Puro Classico and the niche sites while DISCORD_INVITE is empty (owner, 2 Dec 2026: "temporary remove it, im
// making a new one and i dont want anybody to have the old server link"). Links on their own (menus, footers, the header
// button, pills) and anything marked data-dc go; a Discord link inside a sentence keeps its words without the link.
// Wishifinds is never rewritten here: his pages keep his own Discord.
const DC_OUT = ['.flinks a[href="/discord"]', 'footer a[href="/discord"]', 'a.icon-btn[href="/discord"]', 'a.pill[href="/discord"]', "[data-dc]"];
function noDiscord(res) {
  if (!(res.headers.get("content-type") || "").includes("text/html") || !res.body) return res;
  let rw = new HTMLRewriter();
  for (const s of DC_OUT) rw = rw.on(s, { element(el) { el.remove(); } });
  rw = rw.on('a[href="/discord"]', { element(el) { if (!el.removed) el.removeAndKeepContent(); } });
  rw = rw.on("[data-dc-alt]", { element(el) { if (el.removed) return; el.setInnerContent(el.getAttribute("data-dc-alt") || ""); el.removeAttribute("data-dc-alt"); } });   // a sentence with words for the time without Discord
  return rw.transform(res);
}

// 404 = the spreadsheet (owner, 26 Nov 2026: "why not just make this site a spreadsheet in itself"). Every page that does not
// exist (an old link, a removed find, a typo) answers with the /spreadsheet document itself, still as a 404 with noindex
// and no canonical, plus one calm line over the search. The address bar shows /spreadsheet, so the app behaves exactly as
// there (search, filters, refresh, sharing). It comes from the same edge copy as /spreadsheet (route() below with a
// /spreadsheet request); if that fails for any reason, the plain server 404 (notFound in site.js) stays.
const MISS_HEAD = `<meta name="robots" content="noindex,follow"><script>try{history.replaceState(history.state,"","/spreadsheet")}catch(e){}</script>` +
  `<style>.pc-miss{display:table;margin:0 auto 20px;padding:8px 16px;border-radius:999px;background:color-mix(in srgb,var(--ink) 6%,transparent);color:var(--ink);font-size:14px;line-height:1.4;text-align:center;text-wrap:balance}` +
  `@media (max-width:560px){.pc-miss{display:block;margin:0 0 16px;border-radius:14px;font-size:13.5px}}</style>`;
async function missApp(ctx) {
  try {
    const u = new URL(ctx.request.url);
    if (ctx.request.method !== "GET" && ctx.request.method !== "HEAD") return null;
    const h = new Headers(ctx.request.headers); h.delete("if-none-match"); h.delete("if-modified-since"); h.delete("range");
    const sp = await route({ ...ctx, request: new Request(u.origin + "/spreadsheet", { method: "GET", headers: h }) });
    if (sp.status !== 200 || !sp.headers.get("x-pc-sheet")) return null;
    const out = new HTMLRewriter()
      .on("title", { element(e) { e.setInnerContent("Page not found | Puro Classico"); e.after(MISS_HEAD, { html: true }); } })
      .on('meta[name="robots"]', { element(e) { e.remove(); } })
      .on('link[rel="canonical"]', { element(e) { e.remove(); } })
      .on('script[type="application/ld+json"]', { element(e) { e.remove(); } })
      .on("div.spx", { element(e) { e.prepend(`<p class="pc-miss" role="status">That page doesn't exist. Here are all ${FINDS_PLUS} finds instead.</p>`, { html: true }); } })
      .transform(sp);
    const hd = new Headers(out.headers);
    for (const k of ["etag", "x-pc-sheet", "x-ssr-cache", "content-length"]) hd.delete(k);
    hd.set("cache-control", "public, max-age=60"); hd.set("x-robots-tag", "noindex");
    return new Response(ctx.request.method === "HEAD" ? null : out.body, { status: 404, headers: hd });
  } catch (e) { return null; }
}

// Googlebot reads only the first 2 MB of each file, counted uncompressed (developers.google.com/search/docs/crawling-indexing/googlebot).
// index.html carries the whole catalogue inline (about 3 MB), so the app code after it was never seen. The repo keeps the
// inline catalogue (the catalogue scripts read and write it there), but visitors and crawlers get the page without it and
// load it as CATALOG_PARTS scripts of about 1 MB each, so no file passes the limit (21 Oct 2026). The version is index.html's ETag, so a new catalogue gets new URLs and browsers can
// cache the old ones for a year. PC_CATALOG_WANT lets the app notice a part that failed and fetch the whole file instead.
const CATALOG_TAG = '<script type="application/json" id="pc-catalog">';
const CATALOG_PARTS = 3;
const etagOf = r => (r.headers.get("etag") || "x").replace(/[^A-Za-z0-9]/g, "").slice(0, 32);
const catalogTags = ver => `<script>window.PC_CATALOG_WANT=${CATALOG_PARTS}</script>` +
  Array.from({ length: CATALOG_PARTS }, (_, i) => `<script src="/catalog.js?v=${ver}&amp;p=${i}"></script>`).join("");
// The same parts preloaded (perf, 5 Nov 2026): the browser starts them with the page instead of when its parser reaches
// the tags, about 1 s into a slow phone's load. Low priority keeps the page and its first photos ahead of them.
// 25 Nov 2026 (speed check): they were preloaded by a Link header until now. Cloudflare Pages keeps the Link header it saw
// for a URL and sends it again as a 103 Early Hints answer ahead of the page (always on for Pages, it cannot be turned off),
// and that copy is not renewed on every answer: on 25 Nov the 103 of /, /spreadsheet, /brand/moncler, /category/sneakers,
// /kakobuy-spreadsheet and /weidian-spreadsheet still named an older ?v= than their 200 (curl -sI), so a phone on HTTP/2 or
// 3 fetched the previous deploy's catalogue parts, app.css and app.js (about 650 KB) next to the current ones after every
// index.html change. The header now names only files whose address never changes (EARLY_LINK, also preloaded by the page);
// the versioned files are <link rel="preload"> tags at the top of the head (appSplit), in the order the header had them.
const catalogPreload = ver => Array.from({ length: CATALOG_PARTS }, (_, i) => `<link rel="preload" href="/catalog.js?v=${ver}&amp;p=${i}" as="script" fetchpriority="low">`).join("");
const EARLY_LINK = '</fonts/inter-latin.woff2>; rel=preload; as=font; type="font/woff2"; crossorigin, </img/wordmark.webp?v=1>; rel=preload; as=image; type="image/webp"; crossorigin; fetchpriority=high';
const withEarlyLink = res => { const r = new Response(res.body, res); r.headers.set("link", EARLY_LINK); return r; };

// Lighter pages (10 Nov 2026, SEO report: hub pages were ~870 KB of HTML, two thirds of it the same app code and styles on
// every page). index.html keeps them inline (the repo's single source); visitors get them as /app.js and /app.css, cached
// for a year under index.html's ETag, so every page after the first loads only its own HTML. Same order as inline: the
// stylesheet takes the first marked <style>'s place (the marked blocks sit next to each other in the head) and the script
// stays a parser-blocking classic script where the inline one was.
const appTags = {
  css: v => `<link rel="stylesheet" href="/app.css?v=${v}">`,
  js: v => `<script src="/app.js?v=${v}"></script>`,
};
// Their own addresses (4 Dec 2026). Both files were named by index.html's ETag, like the catalogue. But index.html changes
// with every catalogue update: 59 times in the two days before this, while the script changed 7 times and the styles
// once. So every update made every visitor fetch both again (about 250 KB), 30 times a day. Now a page names each file
// by a hash of the file's own text (appVers), and the address only changes when that text does. The file is kept for a
// year when the hash asked for is the hash of the text sent: such a copy can never be the wrong one, whichever
// deployment answers while a new one spreads (the 12 Nov worry behind "one day, not a year"). A wrong hash is not
// kept at all (ccOf in appFile), and a host that rewrites these files after this (Archive Finds, the niche sites,
// fb.*) keeps one day, since its copy also depends on that rewrite: bump ARCH_VER or NICHE_VER after changing one.
const appParts = (html, kind) => {
  const tag = kind === "css" ? "style" : "script", parts = [], re = new RegExp(`<${tag} data-split="${kind}"[^>]*>`, "g");
  for (let m; (m = re.exec(html)); ) { const end = html.indexOf(`</${tag}>`, re.lastIndex); if (end < 0) break; parts.push(html.slice(re.lastIndex, end)); re.lastIndex = end; }
  return parts.length ? parts.join("\n") : null;
};
const sha16 = async s => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)))].slice(0, 8).map(b => b.toString(16).padStart(2, "0")).join("");
// { ver, js, css }: the two hashes of this deployment's index.html (ver, its ETag). Worked out once per data centre
// and deployment, then read from the edge cache or this instance's memory. If that fails the pages name the files by
// the ETag as before, which the files answer with the 5 minute rule.
let _appVers = null;
async function appVers(ctx, origin, ver) {
  if (_appVers && _appVers.ver === ver) return _appVers;
  const key = new Request(`https://ssr-cache.internal/appver/${ver}`, { method: "GET" });
  try {
    const hit = await caches.default.match(key), j = hit ? await hit.json() : null;
    if (j && j.js && j.css) return (_appVers = { ver, js: String(j.js), css: String(j.css) });
  } catch (e) {}
  try {
    const asset = await ctx.env.ASSETS.fetch(new Request(origin + "/", { method: "GET" }));
    if (asset.ok && etagOf(asset) === ver) {
      const html = await asset.text(), js = appParts(html, "js"), css = appParts(html, "css");
      if (js !== null && css !== null) {
        const v = { ver, js: await sha16(js), css: await sha16(css) };
        ctx.waitUntil(caches.default.put(key, new Response(JSON.stringify({ js: v.js, css: v.css }), { headers: { "content-type": "application/json", "cache-control": "public, max-age=31536000" } })).catch(() => {}));
        return (_appVers = v);
      }
    }
  } catch (e) {}
  return { ver, js: ver, css: ver };
}
function appSplit(rw, ver, av) {
  let first = true;
  return rw
    .on("meta[charset]", { element(e) { e.after(catalogPreload(ver) + `<link rel="preload" href="/app.js?v=${av.js}" as="script">`, { html: true }); } })   // see catalogPreload
    .on('style[data-split="css"]', { element(e) { if (first) { first = false; e.replace(appTags.css(av.css), { html: true }); } else e.remove(); } })
    .on('script[data-split="js"]', { element(e) { e.replace(appTags.js(av.js), { html: true }); } });
}
async function appFile(ctx, url, kind) {
  const type = { "content-type": kind === "css" ? "text/css; charset=utf-8" : "application/javascript; charset=utf-8" };
  const asset = await ctx.env.ASSETS.fetch(new Request(url.origin + "/", { method: "GET" }));
  if (!asset.ok) return new Response("/* unavailable */", { status: 502, headers: { ...type, "cache-control": "no-store" } });
  const ver = etagOf(asset), v = url.searchParams.get("v");
  const rewritten = isArchive(url) || !!nicheOf(url) || /^fb\./i.test(url.hostname);
  // A wrong hash is never kept (no-store). Cloudflare's own cache answers for these files on our domains (cf-cache-status
  // HIT) and the zone turns a 5 minute rule into 4 hours in the browser. So when an old deployment answered for a new
  // address while a deploy spread, its text stayed under that address: 5 minutes for every visitor of that data centre,
  // 4 hours in their browsers. That healed with the next catalogue update while the address changed every 15 minutes;
  // under an address that stays it would not. An address without a hash (no page has one) keeps 5 minutes.
  const ccOf = h => !v ? "public, max-age=300" : v !== h ? "no-store" : rewritten ? "public, max-age=86400" : "public, max-age=31536000, immutable";
  const key = new Request(`https://ssr-cache.internal/app2/${ver}/${kind}`, { method: "GET" });   // app2: the copy carries its hash (x-app-v)
  const hit = await caches.default.match(key);
  if (hit && hit.headers.get("x-app-v")) { const r = new Response(hit.body, hit); r.headers.set("cache-control", ccOf(hit.headers.get("x-app-v"))); r.headers.delete("x-app-v"); return r; }
  const body = appParts(await asset.text(), kind);
  if (body === null) return new Response("/* not found */", { status: 404, headers: { ...type, "cache-control": "no-store" } });
  const h = await sha16(body);
  ctx.waitUntil(caches.default.put(key, new Response(body, { headers: { ...type, "cache-control": "public, max-age=31536000", "x-app-v": h } })).catch(() => {}));
  return new Response(body, { headers: { ...type, "cache-control": ccOf(h) } });
}
// The homepage's "New finds" block (12 Nov 2026, SEO check) goes before the footer, with the hub styles (HX_CSS) it uses.
// TILE_LIGHT_JS (every app page, here and in hubApp): the finds whose photo keeps the light tile in dark mode, for the app's
// pcCut() (photo_tiles.js).
const slimHtml = (res, ver, av, cards = "", fresh = "") => withEarlyLink(appSplit(new HTMLRewriter(), ver, av)
  .on("script#pc-catalog", { element(e) { e.replace(catalogTags(ver), { html: true }); } })
  .on("#grid", { element(e) { if (cards) e.setInnerContent(cards, { html: true }); } })
  .on("meta[charset]", { element(e) { e.after(TILE_LIGHT_JS + STYLE_JS + (fresh ? HX_CSS : ""), { html: true }); } })
  .on("footer", { element(e) { if (fresh) e.before(`<div class="hx hx-app hx-home">${fresh}</div>`, { html: true }); } })
  .transform(res));
// Live numbers (12 Nov 2026, SEO check): index.html's fixed "9,000+" and five-agent phrases (title, meta description, og
// and twitter tags, JSON-LD, the SEO text, the search placeholder) are rewritten here with liveCopy() (site.js LIVE_RULES),
// so index.html itself is not edited. Applied to the finished homepage and app hub HTML: outside <script> elements and inside
// JSON-LD only, never in the app's code. Also fills the agent stack's tooltip and the homepage number tiles. The response is
// read whole for this (about 250 KB), which only happens on an edge cache miss (keep() in route()).
function liveText(html) {
  return html.split(/(<script\b[^>]*>[\s\S]*?<\/script>)/).map((part, i) => i % 2 ? (/^<script[^>]*application\/ld\+json/.test(part) ? liveCopy(part) : part) : liveCopy(part)).join("")
    .replace(/(<div class="v9-ag" title=")[^"]*"/, `$1${AGENT_NAMES_ALL}"`)
    .replace(/(<dd data-num="finds">)[^<]*(<\/dd>)/, `$1${FINDS_PLUS}$2`)
    .replace(/(<dd data-num="qc">)[^<]*(<\/dd>)/, `$1${QC_PLUS}$2`);
}
const liveHtml = async res => { const h = new Headers(res.headers); h.delete("content-length"); return new Response(liveText(await res.text()), { status: res.status, headers: h }); };

// data/link_health.json (the weekly link check): when it last ran and which Weidian listings are dead. Kept for 10 minutes.
let _lh = null, _lhAt = 0;
async function linkHealth(ctx, origin) {
  if (_lh && Date.now() - _lhAt < 600000) return _lh;
  try {
    const h = await (await ctx.env.ASSETS.fetch(new Request(origin + "/data/link_health.json"))).json();
    _lh = { checked: h.checked, dead: new Set((h.dead || []).map(String)) }; _lhAt = Date.now();
  } catch (e) { if (!_lh) _lh = { checked: null, dead: new Set() }; }
  return _lh;
}
// The week's top searches (data/dashboard.json, written by the stats job): the /spreadsheet hero's Trending chips, the same
// list and filter as the search panel's Popular chips (pcs.js loadPop). Kept for 10 minutes.
let _ts = null, _tsAt = 0;
async function topSearches(ctx, origin) {
  if (_ts && Date.now() - _tsAt < 600000) return _ts;
  try {
    const dash = await (await ctx.env.ASSETS.fetch(new Request(origin + "/data/dashboard.json"))).json();
    _ts = (((dash && dash.search) || {}).top || []).filter(r => (r[3] || 0) > 0).map(r => String(r[0] || "").trim())
      .filter(q => q.length >= 2 && q.length <= 40 && !/^\d+$/.test(q) && !/https?:|www\.|\.[a-z]{2,3}\//i.test(q));
    _tsAt = Date.now();
  } catch (e) { if (!_ts) _ts = []; }
  return _ts;
}
// The app's first cards as HTML (see appCards in pages.js), dead listings and finds removed after reports
// (data/reported.json) left out like the app does. Only once the view
// stats are read, so the order is the app's; without them the grid stays empty and the app fills it as before.
// off (25 Nov 2026, speed check): the photos above the grid that take the first eager/high slots (appCards). 8 on the
// homepage, whose grid sits under the v9 sections; 0 on the hubs and on /spreadsheet, where the grid comes right under a
// short hero and its first photo is the largest paint. /spreadsheet had the homepage's 8: every card photo lazy and low,
// so on a phone (fast 3G, 4x CPU) the first photo painted at 8.9 s, against 4.5 s on /brand/moncler.
async function serverCards(ctx, origin, spec, off = spec ? 0 : 8) {
  if (!statsLoaded()) return { cards: "", more: "" };
  const { list, base } = hubList(spec), { dead } = await linkHealth(ctx, origin), rep = await reportedIds(ctx.env, origin);
  const live = [], u = new URL(ctx.request.url), arch = isArchive(u), niche = arch ? null : nicheOf(u);   // Archive Finds: his style first (or only his style, ARCH_ALL); a niche site: its group only
  for (const p of (arch ? archiveOrder(list) : niche ? nicheList(niche, list) : list)) { if (!dead.has(String(p.id)) && !rep.has(String(p.id))) live.push(p); if (live.length >= APP_CARDS) break; }
  return { cards: appCards(live, 1, spec && spec.preset.agent, off), more: spec && !niche ? appPager(base, list.length) : "", top: live[0] || null };   // a niche site has no pages 2 and up (nicheRedirect)
}

async function catalogJs(ctx, url) {
  const asset = await ctx.env.ASSETS.fetch(new Request(url.origin + "/", { method: "GET" }));
  if (!asset.ok) return new Response("/* catalogue unavailable */", { status: 502, headers: { "content-type": "application/javascript; charset=utf-8", "cache-control": "no-store" } });
  const type = { "content-type": "application/javascript; charset=utf-8" };
  // ?p=0..CATALOG_PARTS-1 is one part; no p is the whole catalogue (the app's fallback and pages cached before the split).
  const p = url.searchParams.get("p"), part = p === null ? -1 : Number(p);
  if (p !== null && !(Number.isInteger(part) && part >= 0 && part < CATALOG_PARTS)) return new Response("/* no such part */", { status: 404, headers: { ...type, "cache-control": "no-store" } });
  const ver = etagOf(asset);
  const cc = url.searchParams.get("v") === ver ? "public, max-age=31536000, immutable" : "public, max-age=300";
  const arch = isArchive(url), niche = arch ? null : nicheOf(url);   // Archive Finds: every find with his style marked to rank first (archiveRows); a niche site: its group only (nicheRows)
  const key = new Request(`https://ssr-cache.internal/catalog2${arch ? "b" : niche ? "n-" + niche.key : ""}/${ver}/${part < 0 ? "all" : part}`, { method: "GET" });   // catalog2: lean JSON.parse parts
  const hit = await caches.default.match(key);
  if (hit) { const r = new Response(hit.body, hit); r.headers.set("cache-control", cc); return r; }
  const html = await asset.text();
  const a = html.indexOf(CATALOG_TAG), b = a < 0 ? -1 : html.indexOf("</script>", a);
  if (a < 0 || b < 0) return new Response("/* catalogue not found */", { status: 500, headers: { ...type, "cache-control": "no-store" } });
  let json = html.slice(a + CATALOG_TAG.length, b);
  if (arch) json = JSON.stringify(archiveRows(JSON.parse(json)));
  if (niche) json = JSON.stringify(nicheRows(niche, JSON.parse(json)));
  let body = "window.PC_CATALOG=" + json + ";";
  if (part >= 0) {
    const all = JSON.parse(json), n = Math.ceil(all.length / CATALOG_PARTS);
    // Leaner, faster parts (28 Oct 2026): the app never reads usd, and rating and views are 0 on every row (the app takes views from
    // stats.json), so they are left out (-10% bytes). The rows are sent as one JSON string for JSON.parse, which V8 reads about twice as
    // fast as the same data written as a JavaScript literal (80-92 ms -> 43-48 ms per part on a 4x slowed phone CPU).
    // In the single-quoted string only backslashes and apostrophes need escaping; U+2028/U+2029 are escaped as well, since
    // browsers older than ES2019 reject them raw in a string literal (and the whole part with them).
    const rows = all.slice(part * n, (part + 1) * n).map(p => { const q = { ...p }; delete q.usd; if (!q.rating) delete q.rating; if (!q.views) delete q.views; return q; });
    body = "window.PC_CATALOG=(window.PC_CATALOG||[]).concat(JSON.parse('" +
      JSON.stringify(rows).replace(/\\/g, "\\\\").replace(/'/g, "\\'").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029") +
      "'));window.PC_CATALOG_GOT=(window.PC_CATALOG_GOT||0)+1;";
  }
  ctx.waitUntil(caches.default.put(key, new Response(body, { headers: { ...type, "cache-control": "public, max-age=31536000" } })).catch(() => {}));
  return new Response(body, { headers: { ...type, "cache-control": cc } });
}

// /search-index.json (round 6, item 10): the catalogue the header search on server pages loads on first use, and the
// QC checker / link converter read for a find's marketplace. Built by functions/_lib/search_index.js once per isolate
// (and per stats version), shared between isolates through caches.default. ?v=<BUILT> makes it immutable; ETag + 304.
async function searchIndexJson(ctx, url) {
  const SI = await import("./_lib/search_index.js");
  await ensureStats(url.origin);
  let ix = SI.cachedIndex(), body = ix && ix.body, etag = ix && ix.etag;
  const ver = ix ? ix.ver : SI.statsVersion();
  const key = new Request(`https://ssr-cache.internal/search-index/${BUILT}-${SWAP_VER}/${ver}`, { method: "GET" });   // SWAP_VER: partner swaps (prices, look-alikes left out)
  if (!body) {
    const hit = await caches.default.match(key).catch(() => null);
    if (hit) { body = await hit.text(); etag = hit.headers.get("etag") || `"${BUILT}-${SI.fnv8(body)}"`; }
  }
  if (!body) {
    ix = SI.buildSearchIndex(); body = ix.body; etag = ix.etag;
    ctx.waitUntil(caches.default.put(key, new Response(body, { headers: { "content-type": "application/json; charset=utf-8", "cache-control": "public, max-age=31536000", etag } })).catch(() => {}));
  }
  const headers = { "content-type": "application/json; charset=utf-8", etag,
    "cache-control": url.searchParams.get("v") === BUILT ? "public, max-age=31536000, immutable" : "public, max-age=3600, stale-while-revalidate=86400" };
  const inm = ctx.request.headers.get("if-none-match") || "";
  if (inm && inm.split(",").some(t => t.trim().replace(/^W\//, "") === etag || t.trim() === "*")) return new Response(null, { status: 304, headers });
  return new Response(ctx.request.method === "HEAD" ? null : body, { headers });
}

// Which photo site of a size holds a copy (1 Dec 2026): pc-photos-<w> or pc-photos-<w>b, as a site may hold 20,000
// files. The same function as half() in scripts/resize_photos.py: h = h * 31 + character code, 32 bits, then h % 2.
function rsHalf(k) { let h = 0; for (let i = 0; i < k.length; i++) h = (Math.imul(h, 31) + k.charCodeAt(i)) >>> 0; return h % 2; }

async function photoCopy(ctx, path) {
  const m = /^\/img\/r\/(400|720)\/((s\/)?([\w.\/-]+?)(?:\.v([\w-]{1,20}))?)\.webp$/.exec(path);
  if (!m) return new Response("not found", { status: 404, headers: { "cache-control": "no-store" } });
  // only a copy is kept 30 days at the edge; a copy not made yet (404) is asked again after 10 minutes, so a copy the
  // nightly job adds shows the same day (1 Dec 2026). Its own site first, then the other one (a copy that has not moved yet).
  const hf = rsHalf(m[2]);
  for (const site of hf ? ["b", ""] : [""]) {
    try {
      const r = await fetch("https://pc-photos-" + m[1] + site + ".pages.dev/" + m[2] + ".webp", { cf: { cacheEverything: true, cacheTtlByStatus: { "200-299": 2592000, "404": 600, "500-599": 0 } } });
      if (r.ok && (r.headers.get("content-type") || "").startsWith("image/")) {
        return new Response(r.body, { status: 200, headers: { "content-type": "image/webp", "cache-control": "public, max-age=2592000, stale-while-revalidate=604800", "x-content-type-options": "nosniff" } });
      }
    } catch (e) { /* the next site, then the original below */ }
  }
  m.splice(1, 1);   // [all, key, "s/", sub, version]
  const to = m[2] ? "/api/img?u=" + encodeURIComponent(RS_SB + m[3] + ".webp" + (m[4] ? "?v=" + m[4] : ""))
    : "/img/" + m[3] + (m[4] ? ".v" + m[4] : "") + ".webp";
  return new Response(null, { status: 302, headers: { location: to, "cache-control": "public, max-age=900" } });
}

async function route(ctx) {
  const { request } = ctx;
  if (request.method !== "GET" && request.method !== "HEAD") return ctx.next();
  const url = new URL(request.url);
  const path = url.pathname;
  // The old pages.dev address still resolves: send everything to the real domain so traffic and ranking are not split.
  if (url.hostname === PAGES_DEV) return Response.redirect("https://www.puroclassico.com" + path + url.search, 301);
  if (path === "/catalog.js") return catalogJs(ctx, url);
  if (path === "/app.js") return appFile(ctx, url, "js");
  if (path === "/app.css") return appFile(ctx, url, "css");
  if (path === "/search-index.json") return searchIndexJson(ctx, url);   // r6 GROUP C: header search index for server pages
  // Search-engine ownership files, answered here so Pages' ".html -> pretty URL" redirect can't get in the way.
  if (VERIFY[path]) return new Response(VERIFY[path], { headers: { "content-type": "text/html; charset=utf-8" } });
  // /discord (any case, with or without a trailing slash) is the one address the site, static pages and emails link to.
  // 302 + no-store, so a new invite in DISCORD_INVITE takes effect at once and is never cached as permanent.
  if (/^\/discord\/?$/i.test(path)) return new Response(null, { status: 302, headers: { location: DISCORD_INVITE || "/", "cache-control": "no-store" } });
  // Browsers, Bing and feed readers ask for /favicon.ico whatever the page declares; without a file each request rendered the full 404 page.
  if (path === "/favicon.ico") return Response.redirect(url.origin + "/favicon.png", 301);
  if (PRIVATE.test(path) || PRIVATE.test(decoded(path))) return notFound(path);
  // 28 Nov 2026: our own photo copies (/img/r/<400|720>/<key>.webp, scripts/resize_photos.py). They live in photo
  // sites of their own (Pages projects pc-photos-400 and pc-photos-720, branches photos-400 and photos-720, plus
  // pc-photos-400b and pc-photos-720b since 1 Dec 2026, split by rsHalf(): a site may hold 20,000 files and this one has
  // about 18,700), fetched and kept at the edge. A copy not made yet (a find added since the
  // last nightly run) goes to its original photo, cached briefly, so the copy is used as soon as it exists.
  if (path.startsWith("/img/r/")) return photoCopy(ctx, path);
  if (PASS.test(path)) {
    if (path.startsWith("/api/")) {
      if (request.method === "HEAD" && path === "/api/qc") return new Response(null, { status: 405, headers: { allow: "GET" } }); // don't spend QC quota
      const r = await ctx.next();
      return r.status === 200 && (r.headers.get("content-type") || "").includes("text/html") ? json404() : r;
    }
    return ctx.next();
  }
  if (/^\/api(\/|$)/.test(path)) return json404();
  // /lab/* (25 Nov 2026) is a private static area of folders with an index.html. Pages adds the folder slash itself
  // (/lab -> /lab/), so stripping it below made a redirect loop: serve these files as they are.
  // Only the concept pages are pages: any other /lab address got the app (the SPA fallback) with a 200, so it is a 404 now.
  if (/^\/lab(\/|$)/.test(path)) {
    const r = await ctx.next();
    return r.status === 200 && (r.headers.get("content-type") || "").includes("text/html") && !/^\/lab\/(home-[abc]\/)?$/.test(path) ? notFound(path) : r;
  }
  // One 301 hop: strip the trailing slash and, for hub URLs (/brand/Fendi, /Best/X ...), lowercase.
  let to = path.length > 1 ? path.replace(/\/+$/, "") || "/" : path;
  // 25 Nov 2026: /spreadsheet, /about and the static pages too (/Spreadsheet and /About answered 404)
  if (/^\/(brand|category|brands|old-money|guides|best|tools|new|spreadsheet|about|how-to-order|terms|privacy|giveaway)\b|^\/[a-z0-9]+-spreadsheet/i.test(to)) to = to.toLowerCase();
  // v9: the weight estimator moved into the shipping calculator; one hop even from /tools/weight-estimator/.
  if (to === "/tools/weight-estimator") return Response.redirect(url.origin + "/tools/shipping-calculator", 301);
  if (to !== path) return Response.redirect(url.origin + to + url.search, 301);
  let m, res = undefined;
  // Edge cache for the hub and list pages (20 Oct 2026): building one takes 0.3-0.6 s (catalogue index + view stats), a
  // cached copy ~0.05 s. The key holds the catalogue build, the page template version and the homepage's ETag, so a
  // new deploy or a new catalogue never serves an old copy. The query string (utm tags) doesn't change the page.
  // Archive Finds (29 Nov 2026): his own SEO pages (functions/_lib/archive_seo.js), on his host only
  const archSeo = isArchive(url) ? archSeoPath(path) : null;
  const pageCache = request.method === "GET" && (path === "/" || path === "/spreadsheet" || !!archSeo || /^\/(brand|category|brands|old-money|guides|best|tools|new)(\/|$)|^\/[a-z0-9]+-spreadsheet(\/|$)/.test(path));
  let ckey = null;
  if (pageCache) {
    try {
      const a = await ctx.env.ASSETS.fetch(new Request(url.origin + "/", { method: "HEAD" }));
      const ver = (a.headers.get("etag") || "x").replace(/[^A-Za-z0-9]/g, "").slice(0, 32);
      // SWAP_VER (site.js): a new partner swap, partner price or set of hidden look-alikes changes the order and prices on these pages
      ckey = new Request(`https://ssr-cache.internal/page/${BUILT}/${PRODUCT_TPL}/${SWAP_VER}/${ver}${isArchive(url) ? "/arch" : nicheOf(url) ? "/n-" + nicheOf(url).key : ""}${path}`, { method: "GET" });   // his host: his finds in the cards; a niche site: its own
      const hit = await caches.default.match(ckey);
      if (hit) {
        const r = new Response(hit.body, hit), cc = r.headers.get("x-browser-cc");
        if (cc) { r.headers.set("cache-control", cc); r.headers.delete("x-browser-cc"); }   // what the browser got on the first build
        r.headers.set("x-ssr-cache", "HIT"); return r;
      }
    } catch (e) { ckey = null; }
  }
  // Store a good copy (only when the view stats were read, so the order is right). "max-age=3600" is the edge copy's
  // lifetime; a HIT goes out with the page's own cache-control again (kept in x-browser-cc), so a browser does not hold
  // the homepage (normally max-age=0, must-revalidate) or a hub (max-age=300) for an hour after a deploy.
  const keep = r => {
    // reportedOk (25 Nov 2026): and only when the hidden finds were read, so the counts are the ones a visitor sees
    if (ckey && r && r.status === 200 && statsLoaded() && reportedOk()) {
      const c = new Response(r.clone().body, r);
      c.headers.set("x-browser-cc", r.headers.get("cache-control") || "public, max-age=0, must-revalidate");
      c.headers.set("cache-control", "public, max-age=3600");
      ctx.waitUntil(caches.default.put(ckey, c).catch(() => {}));
    }
    return r;
  };
  const usesStats = !!archSeo || /^\/(brand|category|brands|old-money|guides|best|new(\/|$))|^\/[a-z0-9]+-spreadsheet/.test(path);
  if (usesStats) await ensureStats(url.origin);
  // 23 Nov 2026 (SEO pass): the finds hidden after reports or the photo check, so the spreadsheet, QC and model pages count
  // and list only what a visitor can see (shown() in site.js). Read once per 10 minutes per instance (reported.js).
  if (usesStats || path === "/sitemap-pages.xml" || path.startsWith("/tools")) setHidden(await reportedIds(ctx.env, url.origin));
  else if (pageCache) await reportedIds(ctx.env, url.origin);   // the homepage and /spreadsheet: so keep() knows the list was read
  if (path === "/sitemap.xml") return sitemapIndex();
  if (path === "/sitemap-pages.xml") return sitemapPages();
  // 25 Nov 2026 (SEO check): with the view stats, as the product pages are rendered. Which listing of a name group is
  // indexable (idx().groupPick in site.js) goes by views; without the stats this sitemap listed 132 finds whose pages say
  // noindex (25 of a sample of 600 live URLs) and left out 60 indexable ones.
  if (path === "/sitemap-products.xml") { await ensureStats(url.origin); return sitemapProducts(await reportedIds(ctx.env, url.origin)); }   // removed finds are noindex
  if (archSeo) {
    const r = archSeo.edits ? paged((_, n) => renderArchEdits(n), null, archSeo.nStr, url.origin + "/edits")
      : paged((s, n) => renderArchPage(s, n), archSeo.slug, archSeo.nStr, url.origin + "/" + archSeo.slug);
    if (!r) return notFound(path);
    if (!statsLoaded() && r.status === 200) r.headers.set("cache-control", "public, max-age=60");
    return keep(r);
  }
  const spec = hubSpec(path);
  if (spec) return keep(await hubApp(ctx, url, spec));
  // the Christmas giveaway (3 Dec 2026, giveaway.js): Puro Classico's page; the niche sites and Archive Finds have none
  if (path === "/giveaway") return isArchive(url) || nicheOf(url) ? new Response(null, { status: 302, headers: { location: "/", "cache-control": "no-store" } }) : renderGiveaway(url);
  if (path === "/brands") res = renderBrands();
  else if (path === "/about") res = renderAbout();   // 22 Nov 2026 (SEO check): who runs the site and how finds are checked
  else if (path === "/guides") res = renderGuides();
  else if ((m = path.match(/^\/guides\/([a-z0-9-]+)$/))) res = renderGuide(m[1]);
  else if (path === "/best") res = renderModels();
  else if ((m = path.match(/^\/best\/([a-z0-9-]+)(?:\/(\d+))?$/))) {
    // A "best" page that was merged into its brand hub (BEST_MERGED in pages.js): one 301 to the hub, page number dropped.
    const hubUrl = mergedBest(m[1]);
    if (hubUrl) return Response.redirect(url.origin + hubUrl, 301);
    res = paged(renderModel, m[1], m[2], url.origin + "/best/" + m[1]);
  }
  // v9: the weight estimator lives on inside the shipping calculator ("add items").
  else if (path === "/tools/weight-estimator") return Response.redirect(url.origin + "/tools/shipping-calculator", 301);
  else if (path === "/tools") res = renderTools();
  else if ((m = path.match(/^\/tools\/([a-z0-9-]+)$/))) res = renderTool(m[1]);
  // An old spelling redirects only when the brand it was merged into has a hub; otherwise it is a plain 404, not a 301 to a 404.
  else if ((m = path.match(/^\/brand\/([a-z0-9-]+)(?:\/(\d+))?$/)) && BRAND_MOVED[m[1]] && idx().slugBrand.has(BRAND_MOVED[m[1]])) return Response.redirect(url.origin + "/brand/" + BRAND_MOVED[m[1]], 301);
  else if (m) res = paged(renderBrand, m[1], m[2], url.origin + "/brand/" + m[1]);
  else if ((m = path.match(/^\/category\/([a-z0-9-]+)(?:\/(\d+))?$/))) res = paged(renderCategory, m[1], m[2], url.origin + "/category/" + m[1]);
  // Pages 2+ of the agent and agent x brand hubs (28 Oct 2026): linked from nowhere since page 1 became the app, and the
  // same finds as every other agent's page N, or as /brand/<x>/N (the same brand list, so the same number of 60-find
  // pages; brand pages 2+ put indexable finds first, so the order differs). A valid page N, however it is spelled (/2,
  // /02), gets one 301: to the agent hub, or to the same page of the brand hub. An invalid one stays a 404, so nothing
  // redirects to a missing page.
  else if ((m = path.match(/^\/(mycnbox|kakobuy|oopbuy|lovegobuy|sugargoo|hipobuy|litbuy)-spreadsheet(?:\/(\d+))?$/))) { const k = m[1], base = url.origin + `/${k}-spreadsheet`;
    res = retired(n => renderAgent(k, n), m[2], base, () => base); }
  else if ((m = path.match(/^\/(mycnbox|kakobuy|oopbuy|lovegobuy|sugargoo)-spreadsheet\/([a-z][a-z0-9-]*)(?:\/(\d+))?$/))) { const k = m[1], b = m[2];
    res = retired(n => renderAgentBrand(k, b, n), m[3], url.origin + `/${k}-spreadsheet/${b}`, n => url.origin + `/brand/${b}/${n}`); }
  else if ((m = path.match(/^\/old-money(?:\/(\d+))?$/))) res = paged((_, n) => renderOldMoney(n), null, m[1], url.origin + "/old-money");
  // /new (12 Nov 2026): the newest finds, newest first (renderNew in pages.js).
  else if ((m = path.match(/^\/new(?:\/(\d+))?$/))) res = paged((_, n) => renderNew(n), null, m[1], url.origin + "/new");
  // Pages 2+ of the marketplace spreadsheets (9 Nov 2026); page 1 is the app (hubSpec above), /1 and /02 get one 301.
  else if ((m = path.match(/^\/(weidian|taobao|1688)-spreadsheet(?:\/(\d+))?$/))) res = paged(renderPlat, m[1], m[2], url.origin + `/${m[1]}-spreadsheet`);
  if (res !== undefined) {
    if (!res) return notFound(path);
    // Rendered before any view stats could be read (a failed read on a fresh server instance): the finds are in a
    // different order and the view-based picks are missing. Correct, but not a copy to keep for an hour.
    if (usesStats && !statsLoaded() && res.status === 200) res.headers.set("cache-control", "public, max-age=60");
    return keep(res);
  }

  const out = await ctx.next();
  const ct = out.headers.get("content-type") || "";
  if ((path === "/" || path === "/index.html") && out.status === 200 && ct.includes("text/html")) {
    await ensureStats(url.origin);
    const nsite = nicheOf(url);
    const fresh = isArchive(url) ? newFindsHtml(newest(400, null, await reportedIds(ctx.env, url.origin)).filter(archiveShow).slice(0, NEW_LINKS), "New finds")
      : nsite ? newFindsHtml(newest(1500, null, await reportedIds(ctx.env, url.origin)).filter(nsite.keep).slice(0, NEW_LINKS), "New finds")
      : newFindsHtml(newest(NEW_LINKS, null, await reportedIds(ctx.env, url.origin)), "New finds");
    // a niche site's home has its grid right under a short hero, like a hub: its first photos are the largest paint, so
    // they load first (off 0); the main site's home keeps them behind the rows above its grid (off 8)
    const ver = etagOf(out);
    const home = await liveHtml(slimHtml(out, ver, await appVers(ctx, url.origin, ver), (await serverCards(ctx, url.origin, null, nsite ? 0 : 8)).cards, fresh));
    return path === "/" ? keep(home) : home;   // homepage from the same edge cache as the hubs (~0.22 s -> ~0.11 s TTFB)
  }
  // /spreadsheet (owner, 24 Nov 2026): the spreadsheet alone, for the guides and hubs to send visitors to. The homepage
  // app with its own title and h1, and only the hero and the full grid shown (html[data-sp] hides the rest; the app rewrites the html class, so not a class).
  // 25 Nov 2026 (owner): its hero is lab concept A's search-first hero (_lib/sp_hero.js), server-rendered in place of the
  // homepage hero's content; the title, meta description, og:title and canonical stay as they were.
  // HEAD as well (25 Nov 2026): HEAD /spreadsheet fell through to the SPA catch-all below and answered 404 while GET was 200.
  if (path === "/spreadsheet") {
    const base = await ctx.env.ASSETS.fetch(new Request(url.origin + "/", { headers: request.headers }));
    if (base.status === 200) {
      await ensureStats(url.origin);
      const T = "The Easiest Spreadsheet to Use for China", TT = T + " | Puro Classico";
      const D = `Search ${FINDS_PLUS} Weidian, Taobao and 1688 finds with buyer QC photos and one-tap buy links for Oopbuy, KakoBuy, MyCNBox and every other agent. Free.`;
      const ver = etagOf(base);
      const app = await liveHtml(slimHtml(base, ver, await appVers(ctx, url.origin, ver), (await serverCards(ctx, url.origin, null, 0)).cards, ""));
      const brandNames = [...idx().byBrand].sort((a, b) => b[1].length - a[1].length).map(e => e[0]);
      const hero = spHero({ finds: FINDS_PLUS, qc: QC_PLUS, agents: AGENT_ORDER.length, built: BUILT, trend: trendItems(await topSearches(ctx, url.origin), brandNames) });
      let ldDone = false, cssDone = false;
      const sp = new HTMLRewriter()
        .on("html", { element(e) { e.setAttribute("data-sp", "1"); } })
        .on("title", { element(e) { e.setInnerContent(TT); e.after(`<script>window.__pcBaseTitle=${JSON.stringify(TT)}</script><style>html[data-sp] :is(.v9-cats,.v9-row,.v9-qc,.v9-teasers,.v9-tools,.v9-steps,.v9-nums,.v9-mini,.hx-home,#seo){display:none!important}</style>`, { html: true }); } })   // no <head> tag in index.html
        .on('meta[name="description"]', { element(e) { e.setAttribute("content", D); } })
        .on('meta[property="og:title"]', { element(e) { e.setAttribute("content", TT); } })
        .on('meta[property="og:description"]', { element(e) { e.setAttribute("content", D); } })
        .on('meta[property="og:url"]', { element(e) { e.setAttribute("content", "https://www.puroclassico.com/spreadsheet"); } })
        .on('link[rel="canonical"]', { element(e) { e.setAttribute("href", "https://www.puroclassico.com/spreadsheet"); } })
        // the hero's styles right after the app's stylesheet (so they win ties), its markup in the hero, its script after the search's
        .on('link[rel="stylesheet"][href^="/app.css"]', { element(e) { if (!cssDone) { cssDone = true; e.after(SP_CSS, { html: true }); } } })
        .on("section.hero", { element(e) { if (!cssDone) { cssDone = true; e.before(SP_CSS, { html: true }); } e.setInnerContent(hero, { html: true }); } })
        .on("script#pc-search", { element(e) { e.after(SP_JS, { html: true }); } })
        // 25 Nov 2026 (speed check): the homepage sections this page hides (html[data-sp] above) are left out of it, as the hubs
        // leave out #v9-home: their category photos (loading="eager") were fetched for nothing and home.js built the four hidden
        // rows (64 cards). The "All Finds" heading (div.v9-all-head) stays. The home scripts check for each element first.
        .on("div#v9-home > section.v9-sec", { element(e) { e.remove(); } })
        .on("section#seo", { element(e) { e.remove(); } })
        // 25 Nov 2026 (SEO pass): the homepage's structured data said this page was "/" and carried the FAQ of the #seo block,
        // which this page hides. Its own CollectionPage instead, in the same graph as the homepage's Organization and WebSite.
        .on('script[type="application/ld+json"]', { element(e) { if (ldDone) { e.remove(); return; } ldDone = true; e.replace('<script type="application/ld+json">' + JSON.stringify({ "@context": "https://schema.org", "@type": "CollectionPage",
          "@id": "https://www.puroclassico.com/spreadsheet#page", name: T, url: "https://www.puroclassico.com/spreadsheet", description: D,
          isPartOf: { "@type": "WebSite", "@id": "https://www.puroclassico.com/#website", name: "Puro Classico", url: "https://www.puroclassico.com/" },
          publisher: { "@type": "Organization", "@id": "https://www.puroclassico.com/#org", name: "Puro Classico" } }).replace(/</g, "\\u003c") + "</script>", { html: true }); } })
        .transform(app);
      sp.headers.set("x-pc-sheet", "1");   // marks the real /spreadsheet document for missApp() below (kept in the edge copy too)
      return request.method === "HEAD" ? new Response(null, { status: sp.status, headers: sp.headers }) : keep(sp);
    }
  }
  // Swipe Finds (/feed, 4 Nov 2026): loads the same catalogue parts as the homepage (same ?v=, so a visitor who came
  // from the homepage already has them cached).
  if (path === "/feed" && out.status === 200 && ct.includes("text/html")) {
    let ver = "x";
    try { ver = etagOf(await ctx.env.ASSETS.fetch(new Request(url.origin + "/", { method: "HEAD" }))); } catch (e) {}
    return withEarlyLink(new HTMLRewriter().on("script#pc-catalog-load", { element(e) { e.replace(catalogPreload(ver) + catalogTags(ver), { html: true }); } }).transform(out));
  }
  if (out.status === 200 && ct.includes("text/html") && !STATIC_HTML.has(path) && !/^\/google[0-9a-f]+\.html$/.test(path)) return notFound(path);
  return out;
}

// A hub page served as the catalogue app: index.html with this page's title, meta, canonical, heading and filter preset
// (window.PC_PAGE), the homepage's own structured data swapped for this page's, and a compact FAQ/links block before the footer.
// Its hero is only the breadcrumb, the h1 and the subtitle: the homepage's other hero parts are removed below.
async function hubApp(ctx, url, spec) {
  const asset = await ctx.env.ASSETS.fetch(new Request(url.origin + "/", { method: "GET", headers: ctx.request.headers }));
  if (!asset.ok) return asset;
  // the hub's own title, description and h1 name the coming year from 26 December (yearRoll in site.js)
  spec = { ...spec, title: yearRoll(spec.title), desc: yearRoll(spec.desc), h: yearRoll(spec.h) };
  const nsite = nicheOf(url);
  if (nsite) spec = nicheSpec(nsite, spec, hubList(spec).list);   // a niche site: the hub's count is its own
  const canon = "https://www.puroclassico.com" + (spec.canonical || spec.path);   // spec.canonical: an agent x brand page that points at its brand page (seo_canon.js)
  const { cards, more, top } = await serverCards(ctx, url.origin, spec);
  // The page's own first find (the first card shown, dead listings skipped) as its preview image (28 Oct 2026): Google
  // reads og:image and primaryImageOfPage as the preferred thumbnail, and the site banner says nothing about a KakoBuy or
  // brand spreadsheet. The alt text names that find. Without the view stats there are no server cards, and the banner stays.
  const img = top ? imgSrc(top) : "", alt = top ? ((top.brand && !String(top.title || "").toLowerCase().startsWith(top.brand.toLowerCase()) ? top.brand + " " : "") + (top.title || "")).trim() : "";
  // Freshness (21 Oct 2026): the weekly dead-link check is real, so say when it last ran and give Google the same date.
  // The date goes into spec.sub, so the server-rendered subtitle and the app's copy (window.PC_PAGE.sub) match.
  let fresh = "";
  try {
    const lh = await linkHealth(ctx, url.origin);
    const d = new Date(lh.checked);
    // The link check covers Weidian listings only, so a hub of Taobao or 1688 finds (spec.linkCheck === false) says nothing about it.
    const checks = spec.linkCheck !== false;
    if (lh.checked && !isNaN(d)) {
      if (checks) spec = { ...spec, sub: `${spec.sub} Links checked ${d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" })}.` };
      // 28 Nov 2026 (SEO report): dateModified is the later of the link check and the catalogue update (BUILT), the day
      // the subtitle's "Updated" names; it was the link check alone, so Google saw 23 Nov on pages updated on the 28th.
      const built = new Date(BUILT + "T00:00:00Z"), mod = !isNaN(built) && built > d ? built : d;
      fresh = '<script type="application/ld+json">' + JSON.stringify({ "@context": "https://schema.org", "@type": "CollectionPage", name: spec.h, url: canon, dateModified: checks ? mod.toISOString() : undefined, primaryImageOfPage: img ? { "@type": "ImageObject", contentUrl: img } : undefined }).replace(/</g, "\\u003c") + "</script>";
    }
  } catch (e) {}
  const { crumbHtml, seo, head, after, subRow } = hubParts(spec, more, await reportedIds(ctx.env, url.origin));
  const content = v => ({ element(e) { e.setAttribute("content", v); } });
  // Same rule as page() in site.js: Google shows about 60 characters of a title, so a longer one drops the site name
  // (Google prints the site name above every result anyway), then "Compared" and the year (fitTitle in pages.js).
  const title = fitTitle(spec.title);
  // Header (round 4): index.html marks Finds as the current section; a hub in another section (/brand/x -> Brands) gets
  // the mark moved here, before the first paint, so the active pill never jumps. Same map as the server pages (navKey).
  const navHref = { finds: "/", brands: "/brands", tools: "/tools", guides: "/guides", how: "/how-to-order" }[navKey(spec.path)] || "";
  const ver = etagOf(asset), av = await appVers(ctx, url.origin, ver);
  const out = appSplit(new HTMLRewriter(), ver, av)
    .on("nav.v9-nav a.v9-nl", { element(e) { if (e.getAttribute("href") === navHref) e.setAttribute("aria-current", "page"); else e.removeAttribute("aria-current"); } })
    .on("title", { element(e) { e.setInnerContent(title); } })
    .on('meta[name="description"]', content(spec.desc))
    .on('meta[property="og:title"]', content(title)).on('meta[name="twitter:title"]', content(title))
    .on('meta[property="og:description"]', content(spec.desc)).on('meta[name="twitter:description"]', content(spec.desc))
    .on('meta[property="og:url"]', content(canon))
    .on('meta[property="og:image"]', { element(e) { if (img) e.setAttribute("content", img); } })
    .on('meta[name="twitter:image"]', { element(e) { if (img) e.setAttribute("content", img); } })
    .on('meta[property="og:image:width"]', { element(e) { if (img) e.remove(); } })
    .on('meta[property="og:image:height"]', { element(e) { if (img) e.remove(); } })
    .on('meta[property="og:image:alt"]', { element(e) { if (img) e.setAttribute("content", alt || spec.h); } })
    .on('meta[name="twitter:image:alt"]', { element(e) { if (img) e.setAttribute("content", alt || spec.h); } })
    .on('link[rel="canonical"]', { element(e) { e.setAttribute("href", canon); } })
    .on('script[type="application/ld+json"]', { element(e) { e.remove(); } })
    .on("script#pc-catalog", { element(e) { e.replace(catalogTags(ver), { html: true }); } })
    .on("#grid", { element(e) { if (cards) e.setInnerContent(cards, { html: true }); } })
    // 28 Nov 2026: the category and subcategory hubs' subcategory chips (hubParts subRow), shown from the first paint
    .on("div#sub-row", { element(e) { if (subRow) { e.removeAttribute("hidden"); e.setInnerContent(subRow, { html: true }); } } })
    .on("meta[charset]", { element(e) { e.after(TILE_LIGHT_JS + STYLE_JS + head + fresh, { html: true }); } })   // index.html has no <head> tag, so this is the first thing in it
    // v8 hero parts (eyebrow, CTA row, stats, Trustpilot badge, agents strip, favourites strip) are no longer in the v9
    // index.html, so their removal rules are gone. The app code still checks for each element before using it.
    // v9 (29 Oct 2026): the homepage sections between the hero and the toolbar, the hero search, the hero buttons and the hero trust row
    // are homepage only. Removed here like the v8 hero parts; home.js no-ops when they are missing.
    .on("div#v9-home", { element(e) { e.remove(); } })
    // 10 Nov 2026: the app's hidden tool and guide sections (#tutorials, #qc-checker, ...) are homepage only: about 1,200 words
    // that made every hub page read alike. The app sends those links to the homepage when the section is missing.
    .on("section.page[hidden]", { element(e) { e.remove(); } })
    // 25 Nov 2026 (SEO pass): the homepage's "agent-neutral rep finds spreadsheet" block (about 290 words and 4 questions)
    // repeated on every hub, above the hub's own About block. Homepage only now; the app's scripts check for it first.
    .on("section#seo", { element(e) { e.remove(); } })
    .on("form#v9-hero-search", { element(e) { e.remove(); } })
    .on("div.v9-hero-actions", { element(e) { e.remove(); } })
    .on("div.v9-trust", { element(e) { e.remove(); } })
    .on("h1.hero-h", { element(e) { e.setInnerContent(spec.h); e.before(crumbHtml, { html: true }); } })
    // v10 (12 Nov 2026): the related-links row and the agent logo row go right under the subtitle (hubParts `after`).
    .on("p.hero-sub", { element(e) { e.setInnerContent(spec.sub); const tail = (spec.promo || "") + (after || ""); if (tail) e.after(tail, { html: true }); } })   // promo: the default agent's coupon box (1 Dec 2026)
    .on("footer", { element(e) { e.before(seo, { html: true }); } })
    .transform(asset);
  const res = new Response(liveText(await new Response(out.body).text()), { status: 200, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "public, max-age=300, s-maxage=3600", link: EARLY_LINK } });
  return res;
}
