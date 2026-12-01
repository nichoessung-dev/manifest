/* Connected spreadsheet sites, one line per site, in the order QC photos are looked up.
   id:     short key (letters and digits)
   name:   shown to people ("See it on <name>")
   origin: the site's address, https only
   qc:     QC lookup path. {storefront} is weidian, taobao or 1688 and {id} the item id. Keep &cached=1: it answers from
           the site's cache and photo bank only, so a lookup never spends the site's paid QC quota. &live=1 lets the site
           look an item up once at its QC photo service when it has nothing stored (capped a day; the site keeps the photos).
   find:   the site's page for one find
   After adding a line, run `node tools/build.mjs` (it adds the site to host_permissions in manifest.json). */
self.HH_SITES = [
  { id: "puroclassico", name: "Puro Classico", origin: "https://www.puroclassico.com", qc: "/api/qc?storefront={storefront}&id={id}&cached=1&live=1", find: "/product/{id}" },
];
