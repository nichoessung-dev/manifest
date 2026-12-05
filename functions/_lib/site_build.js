// A site with its own build of the engine (owner, 3 Dec 2026: a site for one TikTok creator with "only his products").
// On main this is "": the deployment serves Puro Classico, Archive Finds and the niche sites from Puro Classico's
// catalogue. scripts/site_build.py makes a site's own build on the branch of its key: the same code with the site's own
// finds (data/sites/<key>.json) in place of the catalogue, its agent and code, and the site's key here. Every host that
// reaches such a build is that site (niche.js nicheOf, niche_hosts.js nicheKey). Never edit this line by hand on main.
export const SITE_BUILD = "bob";
