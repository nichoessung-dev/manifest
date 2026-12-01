# Haul Helper (browser extension)

The Chrome and Edge extension for Puro Classico: QC photos, one-click agent links (Oopbuy by default), prices in your
currency and a pop-up closer on agent sites. Version 1.2.1 (1 Dec 2026).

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
  (extension/privacy.html) and the zip at /extension/haul-helper-v1.2.1.zip.
- Agent links and invite codes are copies of the site's (index.html AGENTS / AGENT_REFS, site.js): change them together.
- The install page and its pictures: `node tools/store-raw.js`, `tools/store-shots.js`, `tools/site-pages.js` (into `site/`,
  then copied to the repo root by hand). Pictures get a new file name with every new look (`IMG_V`): /img/* is kept 30 days.
- QC photos: the site's /api/qc answers by listing, and for a listing a swapped find sells on now it answers with the
  photos banked for that find's own listing, plus `find_id` (the find's page). background.js links `find_id` when given.
- Once the store listing is live, put its "Add to Chrome" button back in extension.html (the STORE_URL comment).
