# Haul Helper privacy policy

Last updated: 1 December 2026

Haul Helper is a browser extension for Chrome and Edge. It shows QC photos and agent links for items on Taobao, Weidian, 1688 and Tmall, shows prices in your currency and closes promo pop-ups on shopping agent sites. It is made by the team behind Puro Classico (www.puroclassico.com).

## The short version

- Haul Helper has no account, no analytics, no ads and no tracking.
- It does not keep or send your browsing history.
- It makes only two kinds of network requests: a QC photo lookup (marketplace name and item ID only) and one exchange-rates file a day.
- Invite codes are only used when you click a Haul Helper button or link.

## What Haul Helper reads in your browser

On Taobao, Weidian, 1688 and Tmall item pages, and on the supported shopping agent sites, Haul Helper reads:

- the page address, to find the item ID;
- the text on the page, to find prices in CNY.

This happens in your browser. It is not stored and not sent anywhere, except the marketplace name and item ID for the QC photo lookup below.

## The two network requests

1. **QC photo lookup.** When you open an item page, or paste a link into the Haul Helper popup, the extension asks the connected spreadsheet site (www.puroclassico.com) for QC photos of that item. The request contains only the marketplace name (weidian, taobao or 1688), the item ID and the extension's version number. It does not contain cookies, the address of the page you are on, or anything about you. The photos then load from that site. When the site has no photos of the item yet, it may ask a QC photo service (repsapi.pl) for them, with the marketplace name and item ID only, and it keeps the photos it gets so the next lookup is answered from the site.
2. **Exchange rates.** At most once a day, the extension downloads one public file of exchange rates from open.er-api.com. Nothing about you is sent with it.

Like any web request, these requests reach the server from your IP address and with your browser's name and version. Haul Helper adds no ID of its own, so the requests cannot be linked to you by the extension. Puro Classico keeps the photos of an item, not who looked at it. To stop abuse of the photo service, it counts new lookups per network address for one day. The address itself is not stored: only a scrambled value that changes every day and is deleted after two days. Its hosting provider (Cloudflare) handles standard server and security data, as for any website.

## Settings

Your choices (your agent, your currency, the feature switches and the pop-up switch for each site) are saved in your browser's extension storage. If you use your browser's sync, the browser syncs them to your other devices. The daily rates file is saved on your device only. Removing the extension deletes all of this.

## Agent links

Agent links include invite codes. We may earn a commission at no cost to you.

A code is only used when you click one of Haul Helper's buttons or links, or copy a link from its popup. Haul Helper never changes links on the pages you visit and never redirects you on its own. When you open a shopping agent's site, that site's own privacy policy applies.

## What Haul Helper does not do

- It does not sell, share or rent data. There is no data to sell.
- It does not run code from the internet. All of its code is inside the extension.
- It does not read, fill in or change login, payment or checkout forms. On login, sign-up, cart, checkout, payment and order pages it adds nothing at all.

## Changes

If this policy changes, the new version will be posted at the same address with a new date.

## Contact

Questions about privacy: reach us on the Puro Classico Discord (www.puroclassico.com/discord).
