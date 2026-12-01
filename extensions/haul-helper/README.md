# Haul Helper (browser extension)

The Chrome and Edge extension for Puro Classico: QC photos, one-click agent links (Oopbuy by default), prices in your
currency and a pop-up closer on agent sites. Version 1.4.0 (1 Dec 2026).

Look and wording (owner, 1 Dec 2026: "dont make it branded on puroclassico ... a way more apple like design ... simple and
premium"): a neutral look of its own (system font, soft grey ground, plain white groups, one blue accent, green switches,
light and dark by the system; tokens in `src/shared/base.css`, the page panel's in `content.js`). The site's name shows
nowhere in the extension (links say "See all photos"; only the address of the QC photo source is under Advanced). No
new-user offer and no invite code on show (owner: "dont mention our agent links", chose "Remove the offer block"): the
codes are only inside the links. One small grey line stays in the popup and on the settings page, because the Chrome Web
Store demands that invite codes are disclosed: never remove it. Settings are short: agent, currency, four switches;
the rest is folded under Advanced and Privacy.

- `src/` is the extension root (manifest.json). `tools/build.mjs` builds the zip; `tests/` holds the unit and end-to-end
  tests (Playwright with the extension loaded unpacked).
- `store/` holds the Chrome Web Store listing text, privacy text, icon, promo tile and screenshots.
- The site serves the install page at /extension (extension.html), the privacy policy at /extension/privacy
  (extension/privacy.html) and the zip at /extension/haul-helper-v1.4.zip.
- Agent links and invite codes are copies of the site's (index.html AGENTS / AGENT_REFS, site.js): change them together.
- The install page and its pictures: `node tools/store-raw.js`, `tools/store-shots.js`, `tools/site-pages.js` (into `site/`,
  then copied to the repo root by hand). Pictures get a new file name with every new look (`IMG_V`): /img/* is kept 30 days.
- QC photos: the site's /api/qc answers by listing, and for a listing a swapped find sells on now it answers with the
  photos banked for that find's own listing, plus `find_id` (the find's page). background.js links `find_id` when given.
- Live lookups (v1.3): the qc path carries `&live=1` and the lookups send `x-haul-helper: <version>`. For an item the
  site has nothing stored for, functions/api/qc.js asks repsapi.pl once, stores the photos (Supabase products/qc-x/) and
  answers from there ever after: 3,000 lookups a day in all, 50 a day and 8 a minute per network address, only for the
  extension (rules and switches in qc.js; `node scripts/qc_live_test.mjs`). It needs `REPSAPI_KEY` in Cloudflare Pages
  and scripts/qc_live.sql in Supabase; without them the extension shows stored photos only.
- The logo (v1.4; owner picked "A Viewfinder", blue, from four): camera corners around a check, white on a blue rounded
  square. Drawn in tools/icons.js (the PNG icons and the promo tile) and inline in popup.html and options.html.
- The welcome page (options.html#welcome, v1.4; owner: "make it look way nicer"): a hero with the logo and a "Try it on
  an example item" button, a small drawn picture of an item page with the panel (it follows the person's agent and
  currency), three step cards, then the settings.
- The link to the item's page on the site shows only when the site has one: the QC answer's `find_id`, or photos from
  the site's own bank. Photos the site looked up for an item it does not list have no link.
- Once the store listing is live, put its "Add to Chrome" button back in extension.html (the STORE_URL comment).
