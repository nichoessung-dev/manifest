// The hosts of the owner's niche sites (functions/_lib/niche.js has everything else about them). Kept in a file of its
// own so the small API functions (visit, click, search, report, feedback) can ask "is this one of our sites?" without
// loading the catalogue.
//   host: the site's own domain, its preview (the branch of that name: `git push -f origin HEAD:<branch>`) and a local
//         name for `wrangler pages dev`; bare: the domain without www (redirected to origin); origin: the one address.
export const NICHE_HOSTS = [
  { key: "oldmoney", host: /^(www\.)?oldmoneysheet\.com$|^oldmoney\.manifest-bq9\.pages\.dev$|^oldmoney\.localhost$/i, bare: "oldmoneysheet.com", origin: "https://www.oldmoneysheet.com" },
];
export const nicheKey = hostname => { const s = NICHE_HOSTS.find(x => x.host.test(hostname)); return s ? s.key : ""; };
// Counting (functions/api/visit.js and click.js): a niche site's visits and Buy clicks go into Puro Classico's tables with
// the site in front of the page path ("@oldmoney/category/tops"), so each site's numbers can be told apart without a new
// column.
export const nicheTag = hostname => { const k = nicheKey(hostname); return k ? "@" + k : ""; };
// The APIs take requests from a niche site's own pages (their ORIGIN lists name Puro Classico's hosts).
export const nicheOrigin = o => { try { return !!nicheKey(new URL(o).hostname); } catch (e) { return false; } };
