# Haul Helper (browser extension)

The Chrome and Edge extension for Puro Classico: QC photos, one-click agent links (Oopbuy by default), prices in your
currency and a pop-up closer on agent sites. Version 1.1.1 (1 Dec 2026: one price label per price on Weidian).

- `src/` is the extension root (manifest.json). `tools/build.mjs` builds the zip; `tests/` holds the unit and end-to-end
  tests (Playwright with the extension loaded unpacked).
- `store/` holds the Chrome Web Store listing text, privacy text, icon, promo tile and screenshots.
- The site serves the install page at /extension (extension.html), the privacy policy at /extension/privacy
  (extension/privacy.html) and the zip at /extension/haul-helper-v1.1.1.zip.
- Agent links, invite codes and new-user offers are copies of the site's (index.html AGENTS / AGENT_REFS, site.js,
  buy1.js): change them together.
- Once the store listing is live, put its "Add to Chrome" button back in extension.html (the STORE_URL comment).
