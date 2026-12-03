// The hosts of the owner's niche sites (functions/_lib/niche.js has everything else about them). Kept in a file of its
// own so the small API functions (visit, click, search, report, feedback) can ask "is this one of our sites?" without
// loading the catalogue.
//   host: the site's own domain, its preview (the branch of that name: `git push -f origin HEAD:<branch>`) and a local
//         name for `wrangler pages dev`; bare: the domain without www (redirected to origin); origin: the one address.
//   mail: the site has its own member list and sender (see "Their own accounts and email" below): the name its emails
//         carry and the address they come from. scripts/niche_mailer.py reads bare, origin, mail.name and mail.from from
//         this file, so keep them plain strings on the entry's own lines.
import { SITE_BUILD } from "./site_build.js";
//   build: the site has finds of its own and so a build of its own (site_build.js, scripts/site_build.py): the address of
//         that build's deployment (the branch of the site's key). On main the middleware hands the site's page requests
//         to it; the APIs (/api/, /go/, /e/) stay on main, where the keys are.
export const NICHE_HOSTS = [
  // Old Money Sheet: on its preview only since 3 Dec 2026, when its domain became Bob Grisch's (the last entry).
  // Its list (no members on that day) keeps the domain as its address until Bob's own emails replace it.
  { key: "oldmoney", host: /^oldmoney\.manifest-bq9\.pages\.dev$|^oldmoney\.localhost$/i, bare: "oldmoneysheet.com", origin: "https://www.oldmoneysheet.com",
    mail: { name: "Old Money Sheet", from: "hello@oldmoneysheet.com" } },
  // The general site (3 Dec 2026): every find. Haul Helper since that evening (the name of the browser extension; the key
  // stays "repsheet"). Its own list and sender since the owner bought thehaulhelper.com that night ("make it have a full
  // email system"): REPSHEET_PLUNK_API_KEY and scripts/repsheet_accounts.sql switch it on.
  { key: "repsheet", host: /^(www\.)?thehaulhelper\.com$|^repsheet\.manifest-bq9\.pages\.dev$|^repsheet\.localhost$/i, bare: "thehaulhelper.com", origin: "https://www.thehaulhelper.com",
    mail: { name: "Haul Helper", from: "hello@thehaulhelper.com" } },
  // Bob Grisch (owner, 3 Dec 2026: the site for one TikTok creator, @bobgrisch, with "only his products": the finds of
  // his own sheet, Litbuy only, his code BOB). A build of its own. On www.oldmoneysheet.com since the owner's go that
  // evening ("Yes, move it now"); the preview of the branch stays for looking at a build.
  { key: "bob", host: /^(www\.)?oldmoneysheet\.com$|^bob\.manifest-bq9\.pages\.dev$|^bob\.localhost$/i, bare: "oldmoneysheet.com", origin: "https://www.oldmoneysheet.com", build: "https://bob.manifest-bq9.pages.dev",
    // His own list (owner, 3 Dec 2026, on the domain's emails: "make them like tailored for his finds"): tables bob_*
    // (scripts/bob_accounts.sql). `env`: the keys' prefix, the Plunk project of the domain that Old Money Sheet set up
    // (OLDMONEY_PLUNK_API_KEY, OLDMONEY_FROM), so no key has to be copied.
    mail: { name: "Bob Grisch", from: "hello@oldmoneysheet.com", env: "OLDMONEY" } },
];
// On a site's own build every host is that site.
export const nicheKey = hostname => { if (SITE_BUILD) return SITE_BUILD; const s = NICHE_HOSTS.find(x => x.host.test(hostname)); return s ? s.key : ""; };
// Counting (functions/api/visit.js and click.js): a niche site's visits and Buy clicks go into Puro Classico's tables with
// the site in front of the page path ("@oldmoney/category/tops"), so each site's numbers can be told apart without a new
// column.
export const nicheTag = hostname => { const k = nicheKey(hostname); return k ? "@" + k : ""; };
// The APIs take requests from a niche site's own pages (their ORIGIN lists name Puro Classico's hosts).
export const nicheOrigin = o => { try { return !!nicheKey(new URL(o).hostname); } catch (e) { return false; } };

// Their own accounts and email (owner, 1 Dec 2026: "its own list and sender", like Wishifinds'). A site with `mail` keeps
// its members, saved finds and email log in tables named after its key (scripts/<key>_accounts.sql: <key>_members,
// <key>_saves, <key>_email_sends, <key>_email_events, <key>_email_state), signs members in with a code sent through its
// own Plunk project (functions/api/niche-auth.js; the project's key is <KEY>_PLUNK_API_KEY in Cloudflare Pages, the
// sender <KEY>_FROM or mail.from) and has its own unsubscribe key ("<key>:" + member id), so a link from one site never
// works on another's list. Its emails: scripts/niche_mailer.py <key> (.github/workflows/niche-email.yml).
// A site without `mail` has no list of its own.
export const nicheMail = hostname => NICHE_HOSTS.find(s => s.mail && s.host.test(hostname)) || null;
export const nicheDb = s => ({ key: s.key, members: s.key + "_members", saves: s.key + "_saves", sends: s.key + "_email_sends",
  events: s.key + "_email_events", state: s.key + "_email_state", salt: s.key + ":", name: s.mail.name });
// A site's own setting in Cloudflare Pages: nicheVar(env, site, "PLUNK_API_KEY") reads OLDMONEY_PLUNK_API_KEY.
export const nicheVar = (env, s, name) => String((env && env[((s.mail && s.mail.env) || s.key).toUpperCase() + "_" + name]) || "").trim();
// The address a site's own links use: the request's own on a preview or local host (the domain may not be live), else
// the site's one address.
export const nicheHome = (s, url) => /\.pages\.dev$|\.localhost$/i.test(url.hostname) ? url.origin : s.origin;
