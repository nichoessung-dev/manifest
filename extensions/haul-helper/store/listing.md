# Haul Helper: store listing (Chrome Web Store and Edge Add-ons)

Draft for the owner to review before submitting. Version 1.1.1 (haul-helper-v1.1.1.zip). Every block below is ready to paste
into the matching field of the developer dashboard.

## Name

Haul Helper: QC Photos and Agent Links

## Short description (128 of 132 characters, same as the manifest description)

See buyer QC photos and open Taobao, Weidian, 1688 and Tmall items on your shopping agent in one click. Prices in your currency.

## Category and language

Category: Shopping (Lifestyle). Language: English.

## Long description

Haul Helper is a shopping companion for Taobao, Weidian, 1688 and Tmall when you buy through a shopping agent.

QC PHOTOS ON THE ITEM PAGE
Open an item on Taobao, Weidian, 1688 or Tmall, or the same item on a supported agent site, and a small panel shows buyer QC photos of it from connected spreadsheet sites (Puro Classico first). Click a photo to see it large. When nothing is on record yet, the panel says "No QC photos yet" and links to the item on the site.

OPEN THE ITEM ON YOUR AGENT IN ONE CLICK
A small "Open in Oopbuy" button sits in the corner of marketplace item pages and opens the item on your agent. Oopbuy is the default agent; pick another in the settings. The arrow next to the button lists all 17 supported agents: Oopbuy, MyCNBox, KakoBuy, Litbuy, Boonbuy, Hipobuy, Joyagoo, USFans, GTBuy, LoveGoBuy, iTaoBuy, CSSBuy, Hubbuy, BBDBuy, Sugargoo, Superbuy and Fishgoo.

NEW TO YOUR AGENT?
Under the button, one short line shows your agent's new-user offer, for example "New to Oopbuy? Up to ¥3,500 in coupons", with a link to its sign-up page. Hide it with one click, and it goes away once you use it.

LINK CONVERTER
Paste a Taobao, Weidian, 1688 or Tmall link, an agent link or an item ID into the toolbar popup and get a button for every agent. Share text copied from the shopping apps works too. When you open the popup on an item page, the item is already filled in.

PRICES IN YOUR CURRENCY
Your currency shows next to CNY prices on marketplace and agent pages: USD, EUR, GBP, NOK, SEK, DKK, PLN, CHF, CAD or AUD. Rates update once a day.

FEWER POP-UPS ON AGENT SITES
Sign-up and promo pop-ups on agent sites are closed for you, with a switch for each site. Login, checkout and security check pages are never touched.

PRIVATE BY DESIGN
No account, no analytics, no browsing history. Haul Helper makes two kinds of network requests only: a QC photo lookup with the marketplace name and item ID, and one exchange-rates file a day.

DISCLOSURE
Agent links include our invite codes. We may earn a commission at no cost to you. A code is only used when you click a Haul Helper button or link. Haul Helper never changes links on the pages you visit and never redirects you on its own.

Haul Helper is independent. It is not affiliated with Taobao, Tmall, Weidian, 1688 or any shopping agent.

## Single purpose

Haul Helper helps people who buy items from Taobao, Weidian, 1688 and Tmall through shopping agents with the item they are looking at: it shows QC photos of the item, opens it on their chosen agent, shows its price in their currency and closes promo pop-ups on agent sites.

## Permission justifications

**storage**
Saves the person's settings (their agent, currency, feature switches, the pop-up switch for each site and whether they used or hid the offer line) and keeps the daily exchange-rates file so it is downloaded at most once a day.

**Host permission: https://www.puroclassico.com/\***
QC photo lookup. The service worker sends the marketplace name and item ID to the connected site's QC endpoint and reads the photo list it returns. The endpoint sends no CORS headers, so the request needs host access. No cookies are sent, and the lookup only reads photos the site already has on record.

**Host permission: https://open.er-api.com/\***
Downloads one public CNY exchange-rates file (JSON data) at most once a day, to show prices in the person's currency.

**Content scripts on weidian.com, taobao.com, tmall.com, tmall.hk and 1688.com**
Reads the item ID from the address of item pages to show the "Open in" button and the QC photos panel, and adds the person's currency next to CNY prices. Nothing else on the page is changed, and links on the page are never rewritten.

**Content scripts on the agent sites (oopbuy.com, mycnbox.com, kakobuy.com, litbuy.com, boonbuy.com, hipobuy.com, joyagoo.com, usfans.com, gtbuy.com, lovegobuy.com, itaobuy.com, cssbuy.com, hubbuy.com, bbdbuyeu.com, sugargoo.com, superbuy.com, fishgoo.com)**
Shows the QC photos panel on agent product pages, adds the person's currency next to CNY prices, and hides sign-up and promo pop-ups (a switch per site). Login, checkout and security check pages and forms are never touched.

**Remote code**
No. All code ships in the package. The extension only fetches data: the QC photo list (JSON with image links) and the exchange rates (JSON).

## Privacy practices tab (suggested answers)

- Data collected: tick "Web history" only, and describe it as "the marketplace name and item ID of the item page being viewed, sent to the connected site to look up QC photos; not stored with any identifier". This is the careful choice: the item ID comes from the address of a page the person visits. Nothing else leaves the browser (prices on the page are read locally).
- Certify all three: not sold to third parties; not used or transferred for purposes unrelated to the single purpose; not used or transferred to determine creditworthiness or for lending.
- Privacy policy URL: https://www.puroclassico.com/extension/privacy

## Affiliate links (Chrome Web Store policy)

The store requires affiliate programs to be disclosed in the listing, in the user interface and before install, and codes to be used only after a user action. Haul Helper: the disclosure is in this listing, at the bottom of the popup, in the agent menu and on the settings page; codes are only in links the person clicks or copies; it never rewrites or redirects links on its own.

## Images

- Store icon: icon128.png (96 px artwork with 16 px transparent padding)
- Screenshots (1280x800, in this order): screenshot-1-qc-photos.png, screenshot-2-agents.png, screenshot-3-link-converter.png, screenshot-4-currency.png, screenshot-5-settings.png
- Small promo tile (440x280): promo-tile-440x280.png
- The item in the screenshots is an unbranded find (grey sweatpants, Weidian 7852809979), so no brand shows.
