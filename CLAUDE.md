# Working on puroclassico.com

Read this first. It is the memory of how this site is built and of the owner's standing rules. The full architecture
and the guide to launching more sites from this engine are in `docs/PLAYBOOK.md`; the design system is in `DESIGN.md`.

## What this is
- A rep finds spreadsheet: about 10,600 fashion finds from Weidian, Taobao and 1688. Every find opens on 17 shopping
  agents through the site's invite links. Revenue: agent referral commissions and a partner store's sales.
- Static app `index.html` (one large file) on Cloudflare Pages, project `manifest`, live at https://www.puroclassico.com.
- `functions/`: Pages Functions. `functions/_middleware.js` renders and edge-caches the server pages (product pages,
  brand and category hubs, agent spreadsheets, guides, tools, sitemaps) with HTMLRewriter. `functions/api/*` are the
  APIs, `functions/go/*` the counted agent redirects.
- Supabase: auth and data. GitHub Actions (`.github/workflows/`) run the Python jobs in `scripts/`.

## How the owner wants answers
- Short. Most important thing first. Steps, not essays. Plain English (English is the owner's second language).
- Never use em dashes or en dashes, anywhere: chat, site copy, emails, code comments, commit messages.
- If you can do it, do it. Ask with clickable questions (AskUserQuestion) when a choice is the owner's.
- Any English text that goes to outside people (DMs, partner emails) is a draft the owner reviews before sending.
- Never put the owner's personal details in requests to outside services or in this public repository.

## Shipping a change
1. Work on `main` and deploy directly (this project does not use pull requests).
2. Push with the retry loop:
   `ok=0; for i in 1 2 3 4 5; do if git pull -q --rebase origin main && git push -q origin HEAD:main; then ok=1; break; fi; sleep $((i*3)); done`
3. Wait for the deploy: `bash scripts/wait_live.sh <commit>` (prints `live in <hash>`).
4. Check the live site with Playwright (Chromium is preinstalled; `require('playwright')`). Look at a screenshot
   before saying something is fixed.
5. Version bumps, every time they apply:
   - `PRODUCT_TPL` in `functions/_lib/pages.js` after any change to `index.html` or server-rendered HTML. It keys the
     edge cache. Add a short dated entry at the front of its comment.
   - `DS_VER` in `functions/_lib/site.js` after a `ds.css` change, plus the `?v=` in `how-to-order.html`,
     `privacy.html` and `terms.html`.
   - The `?v=` on `size.js`, `chat.js`, `track.js`, the `pcs.js` hash and `favicon.png` when those files change.
6. Never hand-edit the generated catalogue. Change the scripts and regenerate (`scripts/gen_catalog.py`,
   `scripts/sync_catalog.py`).

## Session limits to know
- GitHub: REST only (GraphQL is blocked). Run a workflow with
  `gh api -X POST repos/nichoessung-dev/manifest/actions/workflows/<file>/dispatches -f ref=main`.
  Secrets cannot be read or set from a session: the owner sets them in GitHub, Settings, Secrets and variables, Actions.
- Supabase: no management API from sessions. Database changes go in a `.sql` file in `scripts/`; the owner runs it in
  the Supabase SQL editor.
- Helper agents cannot push. They prepare a patch (`git format-patch -1 --stdout > file.patch`); the main session
  applies it with `git apply --3way`, bumps versions, pushes and verifies. Never commit another agent's unfinished
  work. `.claude/` is local only.
- Cloudflare builds (2 Dec 2026): a deployment can fail on Cloudflare's side while its Workers are degraded
  (cloudflarestatus.com): "Failed to publish your Function. Got error: Unknown internal error occurred", or a build stuck
  in "initialize". The site keeps serving the last good deployment. Look at
  `accounts/<id>/pages/projects/manifest/deployments` (the Cloudflare API works from a session), try again with
  `POST .../deployments/<deployment id>/retry` a few minutes apart, and do not push other commits just to trigger a
  build while it lasts.

## Copy rules
- Avoid the words "replica", "fake" and "1:1" in site copy, emails and subjects.
- Sentence case. Short, calm copy.
- English is the default language and USD the default currency. Each changes only when the visitor picks one.

## Owner decisions (do not change unless the owner asks)
- HARD RULE (owner, 2 Dec 2026: "never touch my friends finds this is a hard rule"): his store's finds
  (data/friend_finds.json) and every swapped find are never moved, hidden, retitled or re-photographed by our checks and
  passes; only his own actions on /partner change them. `scripts/apply_originals.py` refuses them in code.
  What it covers (owner, 4 Dec 2026, asked about bad photos of his finds: "the hard rules only aplies to his links,
  replace them"): his LINKS (the listing a find opens) are never moved, hidden or swapped by our passes; their photos,
  titles, brands and categories may be fixed by our checks like any find's. The 161
  swapped finds in data/originals.json were moved while they were ordinary finds and swapped by him later (checked commit by
  commit on 2 Dec 2026: none was his or swapped at the time of a move).
  One photo with the owner's yes (2 Dec 2026): the navy Loro Piana coat (4454131329, a swapped find) showed two coats; the
  owner asked for one ("make it show 1 instead of 2") and said yes when asked about the rule. Its photo is
  `img/p2/4454131329-v2.webp`, logged in data/seller_photos_applied.json. A changed photo needs a new file name
  (`/img/` is kept 30 days) with a hyphen, never a dot (CUT_RX takes no dot). Any other photo of his: ask first.
  Cut-outs with the owner's yes (4 Dec 2026, "Yes, all 182"): his finds on a light tile in dark mode (a Chrome Hearts ring,
  7720203508, a swapped find) may get a clean cut-out of the same photo, each checked by eye; one that looks worse stays.
  Done 4 Dec 2026: of the 1,812 finds on a light tile only 120 are shown (the rest are hidden finds); 72 got an edge-cleaned
  cut-out (photo_edge.py, now also for `store` photos; an id uploaded before gets `pc2/<id>-r2-e1.webp`, as uploads never
  overwrite), 4 a new re-cut (img/cut), 16 looked worse and stay light (data/photo_edge/0-of-1.json `review`).
- His 4 Dec 2026 item export (owner: "replace the links we on the spreadsheet with his corresponding link", "keep the qc
  photos, keep the link for comparising of price", "remember what links are resller", "all of the links should have a
  match"): 2,299 new listings in data/friend_finds.json, also listed as `match_only`. Each is a copy of a find on the site:
  `scripts/friend_clip.py` (CLIP photo search, data/friend_cands.json) gives match_friend.py the closest finds, the vision
  check confirms, friend_swaps.py swaps that find to his listing. import_friend.py never adds a match_only listing as a new
  find. Listings already on the site (a swap target) are skipped as "already". A swapped find keeps its QC photos
  (`qs`), its old link for the price difference (swap_diff.py) and its reseller flag (reseller_flags.json).
  Colour pass (owner, 4 Dec 2026: "are you sure the site doesnt have them?"): his main photo is often every colour in one
  picture, so a listing without a match is checked again per colour photo (friend_clip.py "v", match_friend.py
  `colour_one`); one listing can take one find per colour ("finds"), and friend_swaps.py swaps each. A photo 0.97+ like a
  find that the first vision check turns down gets a second opinion from the stronger model on the two photos (owner: "the
  ones that are 99-97% are usally the corrrect ones", then "you can still do a AI check since getting the rigth item is
  very imporant"; all 31 such main photos checked on 4 Dec 2026 were that product, the first check had said no to 3):
  `SURE_SIM`. Every match passes an AI check.
  Deep pass (owner, 4 Dec 2026: "are you sure we dont have the items?"): a listing still without a match is searched with
  each of his photos against every photo the site has of a find (store photos too; friend_cands.json "d", only finds the
  site shows without a swap) and the finds 0.88 or closer get the same AI check (match_friend.py `deep_one`).
  Source pass (owner, 4 Dec 2026: "Is there any other way we can connect them? Remember the file I sendt him yesterday"):
  he made his listings from the marketplace links in "rest of finds.xlsx" (scratchpad file of 3 Dec: every find not his or
  swapped), photos included, so a leftover listing whose photo is the exact photo (difference hash) of the 1688 or Taobao
  listing a find opens is that find's copy: friend_cands.json "s", checked by the stronger model (`source_one`,
  `source_check`). 195 of the 556 leftovers had such a photo on 4 Dec 2026 (81 matched), and 32 more the photo of a Weidian listing in the
  file (any of its photos). The 1688 and Taobao photos came from the
  earlier image searches (kept outside the repo).
  The left-out ones too (owner, 4 Dec 2026: "put them all on the site, alot them are very good find good photos with the API
  key"): `scripts/friend_rescue.py` (Import friend's finds, rescue = yes) looks at every photo of each listing (colour
  options, description photos, the repsapi.pl gallery), then its buyer QC photos, then Google Images through Serper (only a
  photo the vision check sees as the same product), else the clearest listing photo as it is; state "ok" with `rescue`
  (listing, qc, web, as_is) in data/friend_import.json, then friend_swaps.py.
  The rest go on the site as his new finds (owner, 4 Dec 2026, asked about the 467 no pass connected: "Add as new finds"):
  friend_finds.json "add_new" (449; left out the 18 that are 0.97+ like a find already swapped to another of his
  listings), imported by import_friend.py like his earlier finds but with the photo in Supabase storage (products/pc2
  <id>-t1.webp clean cut-out, else <id>-p1.webp the photo itself; the site is near the 20,000 file limit). friend_swaps.py
  then gives each a swap to itself. Done 4 Dec 2026: 373 live (279 with a clean cut-out, 54 without a brand the vision
  call could name), all swapped; 76 left out with "no clean single-product photo in the listing" (data/friend_import.json).
- Database size (owner, 4 Dec 2026, chose "Medium for good" after the database ran out of memory on Nano, 0.5 GB against
  a 1.69 GB peak): Supabase compute Medium (4 GB). The scorecard of other backends (Neon + Hyperdrive + R2 first if a
  right-sized Supabase fails again) is the local report "Backend options scorecard". `scripts/db_health.sql` (read only)
  shows what uses the database most.
- The round (owner, 4 Dec 2026: "make a round on the products and make sure its good photos, good title, rigth brand and
  rigth catogory", after a Hermes Bouncing sneaker showed as Essentials and a plain quarter zip as Hermes in Recommended
  finds): `scripts/find_round.py` (Find round workflow, chains itself, ROUND_CAP_USD 78 in all: owner raised it from 60 to 75, then 78 to finish, on 4 Dec 2026) checks every find the site
  shows with the photo it shows, its brand, title and category and the Weidian listing title the Buy button opens: his and
  swapped finds with Sonnet, the others with Haiku and Sonnet for what Haiku flags. `apply` writes only confident brand,
  title and category fixes (rules in `apply_one`; his finds included, his own request), logs them in
  data/find_round_applied.json and in data/catalog_ai_review.json so no title job undoes them. Bad photos (his finds too,
  owner: "replace them") get a clean photo of the same product: `scripts/find_photos.py` (Find photos workflow, started
  after each round run, chains itself): the listing the Buy button opens and the find's own listing (Weidian, repsapi.pl
  gallery, description photos), checked store photos, buyer QC photos, else Google Images (same product only); Sonnet
  picks, a cheap look checks the cut-out; stored as products/pc2/<id>-f<n>-t1.webp (-p1 without a cut-out), logged in
  data/find_round_photos.json (old photo kept for a revert). apply_store_photos.py keeps such a photo as the main
  (`round_pins`). Links are never changed. Only top quality (owner, 4 Dec 2026, about the 76 left-out finds: "find photos
  on the internett or rank them really low, only the top quality is accpepted"): every pick must be a catalogue photo (no
  watermark anywhere, plain light background, no hanger, person or hand: `TOP`); `--strict --rescued` (Find photos, strict
  and rescued = yes) looks at the listing's photos and Google Images together, and a find with none ranks last everywhere
  (status "low" -> "low" in data/photo_quality.json for the app's `PQ_LOW`/`lowLast()`, functions/_lib/photo_low.js for
  the server's `score()`; out of the homepage rows, top picks, test places and the "New finds" rows), his finds too.
  Every pick also passes a second look (`verify`, claude-opus-5-5, a checklist: same product, one product, whole, no
  person, no text, clean background, no blur patch, sharp) before it goes live: of the first 12 picks 5 failed by eye.
  Since then (4 Dec 2026, after picks undone by eye): `same_as_find` (the find's own item and colour, from its title and
  the site's photo S: a listing often sells several), `whole` means seen from the front (shoes from the side), the
  cut-out check compares with the photo it came from (a print alone left of a white tee fails), a photo with see-through
  parts is stored on white (they turned black), and a find judged bad with no better photo is "low" and is not looked at
  again while it shows the same photo (else the chain paid for the same finds every run). Every new photo is still
  checked by eye on before/after sheets: Opus passed a light blue Nike for a white one; 8 undone so far ("undone").
  Rescue pass (owner, 5 Dec 2026, about the finds ranked last: "keep them last, but first lets do everything to fix
  it"): Find photos with rescue = yes (`--rescue`, `rescue_one`): each "low" find once more, with each item of a photo
  of several cut out on its own (`pieces()`: parts of the background mask; items that touch stay one part, the vision
  call may give a rectangle instead), Google Lens of its photo and of the listing's main photo (serper.dev /lens), up to
  24 listing photos, QC photos and Google Images; each try is cut out first and the second look judges the photo as it
  will be stored. "rescue" in the record marks a find it has looked at.
  Edge pass (5 Dec 2026, Find photos with edge = yes, no AI call: `find_photos.py edge`): the round's cut-outs already live
  get their edges cleaned (`clean_edge`: photo_edge's edge_fix, then a light glow outside the item is cut away; a cut-out
  with see-through haze is stored on white), under a new -f<n>-t1 name, the old one in the record's `edge.from`. Of 144
  cut-outs, 68 changed and 76 stayed ("no clear gain"); all 68 were checked by eye on #262626 before and after: none worse.
  Done 4 Dec 2026 for the 76: 26 already top quality, 7 new photos (5 from the web), 43 ranked last.
- Photo marks (owner, 4 Dec 2026, shown the numbers and three picture sheets, chose "Update all", "Only move his up" and
  "Bring them back"): `scripts/photo_quality.py` makes "bad" in data/photo_quality.json (the app's `p.pq`) and
  functions/_lib/photo_quality.js (`PQ`) from the vision labels of 5 to 12 Nov (data/catalog_ai.json); the file's "low"
  (above) is kept as it is. A mark ranks a find lower (x (1 - 0.6 x mark)); 0.3 or more keeps it out of the homepage rows,
  the brand "best" tables and the test places. A label is about the picture the find showed then, so the photo it shows
  now decides: another picture (img/p2/, a store photo as its main: SG_MAIN, a photo from the round: -f<n>-;
  `new_picture()` in catalog_common.py) has no mark; the same picture cut out again (img/white/, img/cut/, pc2/<id>-t1)
  loses busy_background, cut_out_damage and item_cropped; an edge cleaned copy (-e1) keeps every problem (all three
  checked by eye on picture sheets). His finds only move up from these old labels: never a new mark, never a higher one
  (the round above is what checks his photos now). The files had not been made since 9 Nov: 4,616 marks became 4,161
  (1,032 lifted, 190 of them his; 12 lower; 577 new from the 12 Nov labels; 135 finds of his got no new mark). The
  Reports workflow runs the script before photo_hide.py since then; it writes only when a mark changed and never when an
  input cannot be read. photo_hide.py takes a store main photo and a round photo for a new picture too (it knew img/p2/
  only), so the finds whose checked store photo was made their main on 1 and 2 Dec to bring them back are shown again:
  803 that day, none his (62 others then hide as the dearer copy of the same item). Test:
  `python3 scripts/test_photo_quality.py`. If finds are labelled again, the label must store the photo address it saw.
- Keep the current homepage layout. Under the rows, the tools are one slim strip of links.
- Sign-up checkbox and affiliate or partner wording: unchanged.
- Welcome tour: the agent step shows the default agent (Oopbuy) full width, thick border, "Recommended" and its coupons, preselected,
  with six agents under it (no empty slot); then a "Make your <agent> account" step for the chosen agent (owner, 30 Nov 2026):
  a gift ticket in the colours of the agent's logo (`SU_TIX` in index.html, dark text on yellow and orange), the invite code
  with Copy, the sign-up button and three short steps (owner: "make this page look way nicer"); skipped on Wishifinds and for an agent
  without a sign-up offer (buy1.js `pcSignup`). The style and agent steps show every option without scrolling (owner,
  30 Nov 2026): the `#tw-sty` and `#tw-ag` rules in index.html (the style photo strip follows the window height; an ID is
  needed to outrank the `:is(#sty-pop,...)` picker rules). Step numbers: how 0, style 1, size 2, agent 3, signup 4, cur 5, end 6.
  On our own agent hubs (LOCK_AGENT) the account step is for the hub's agent and the agent step is skipped; "Show my finds"
  keeps an open find or a hub instead of loading /spreadsheet (money audit, 30 Nov 2026).
- The chat assistant shows on desktop only.
- In-app browsers (owner, 4 Dec 2026, chose "Small hint at Buy" over a blocking popup: TikTok was 0.3% of Buy clicks): in
  TikTok, Instagram and Facebook's own browsers one quiet line under Buy says to open the page in the browser (`inAppHint()`
  and `inapp_hint` in index.html, `.buy-inapp` on product pages). Nothing blurs or blocks the page.
- QC numbers (owner, 2 Dec 2026: "why does it say 161 qc photos make it only say the amount we have on the website"): every QC
  photo number a visitor sees is the number of photos the site stores and shows: the app's `p.qcN` (stat row, QC tab), the
  server's `p.qcN` (site.js `loadQcN()` reads data/qc_counts.json with the view numbers; product stat row, brand picks and
  facts, top picks, QC finder list), the chat's qc_photos and the emails' `qc_site()`. `p.qc` stays the count at the source
  (has QC photos, ranking, indexing).
- Photo viewer (owner, 2 Dec 2026): a full-size photo steps left and right through the view's photos (QC or listing) with
  round arrows, the arrow keys and a swipe, and a "3 / 12" count (`__pcLB(url, {list, idx, step})` in index.html).
- Photo arrows (owner, 4 Dec 2026, picked "Arrows on Puro Classico"): in the app's find view a round white button on each
  side of the photo steps through the photos of the view on show (listing or QC), like a swipe; hidden with one photo
  (`.g-nav` in index.html: the photo box, `gal()`, the box's click). They were patches of Haul Helper (GAL_PATCHES); now
  the app has them and a niche site shows them only with `photoNav` (Haul Helper and Bob, in the skin's look; Old Money
  Sheet's findCss and archive.js hide them: not asked for there). Server /product pages have none.
- Photo shadows (owner, 2 Dec 2026: shadows crossing the photo's border "looks really wierd"): the soft drop shadow only
  under cut-outs (`.pc-cut`), never along a photo with its own background, and cut-outs keep a margin for it in the
  Similar finds tiles, the product view's main photo and the server tiles (index.html, ds.css).
- One find per model (owner, 2 Dec 2026: "way too many similar / dupliaces"): `pcModelKey()` (index.html) and `mkey()`
  (pages.js) take the title's words in any order without colours and words that name no model (sneakers, shoes,
  trainers, retro); Similar finds and the rows under a product page show each model once, never the open find's own.
- Sign-up card only for Oopbuy visitors (owner, 1 Dec 2026: "dont make the popup apear for people that choose something else
  than oopbuy"): never on another agent's hub (LOCK_AGENT) nor after a visitor picked another agent (`otherAgent()` in the gate
  block); Wishifinds keeps his card.
- Focus rings (owner, 1 Dec 2026: "i dont like this outline ... make it way more subtle"): none after a click or tap
  (html[data-input=ptr]), a soft one for keyboard users (`#pc-focus-css` at the top of index.html).
- Sign-up card timing (owner chose "After first Buy", 1 Dec 2026): never over the first page a visitor sees and never over
  a find: with a find open it waits until the visitor tapped Buy and is back on the tab, or closed the find; a later page
  load opens it at once only without a find open (the gate block's `fire()` in index.html). The tour follows the card.
- Fair turns, then the most popular first (owner, 4 Dec 2026: "Soon every find is going to be his item, therefore we need
  to show every item and make sure we actually show the most popular item first ... give every product a chance so we can
  give it a score"). In the popular order of every list (browsing, categories, brands; not a text search, a price sort or
  the saved list) every 4th of the first 200 places is a test place (`fairMix` in index.html, in place of swFreshMix): the
  list's least-shown finds pass along those places like a conveyor (16 test places up every 30 minutes, the queue walked
  from midnight UTC, made anew each day), so each gets the same chance. Least shown = times shown once counted 5 days
  (`p.seen`), else opens plus Buy clicks; among equals the day's draw leans on the brands that sell in his store
  (`swDailyW`, `SW_SELLS`, weight 0.4 to 4), so a brand that never sold there gets turns too, later. No test place for a
  find without a photo or real price, sold out or with a bad photo (pq 0.3+); a find shown 50 times has had its chance.
  The other places: `rkPrep`'s score, which counts Buy clicks (1.5 an open, also in `popScore`) and, once times shown are
  counted, is interest per time shown, leaning on 40 showings at 0.6 of its brand's rate (an unproven find sits under the
  proven ones and over the ones that were shown and not wanted). Times shown: `pcSeen` (a card half on screen 0.6 s, once a
  visit, www.puroclassico.com only) -> /api/seen (functions/api/seen.js) -> Supabase `find_seen` per find and day
  (scripts/find_seen.sql, the owner runs it once) -> bake_stats.py (`find_seen_30`) -> data/stats.json p[id] =
  [all, 30d, 7d, favourites, Buy clicks 30d, times shown 30d] (the last two only when not 0) and totals `seen_days`. Until
  the SQL has run everything works without times shown. The Stats job runs every 3 hours (it rides on the Finds carousel
  and goes on when the live stats are 3 hours old). Partner finds still come first; the Recommended finds row no longer has
  `swFresh` places (4 Dec 2026). Test: `node scripts/test_fair_rank.mjs`.
  Before (owner chose "Show more of his finds", 1 Dec 2026, then "Brands that sell", 2 Dec 2026: an Onitsuka Tiger shoe
  with 1 view, a brand he never sold, held 4th place): every 4th place of the partner block went to his finds with under
  10 views, a clean cut-out and a brand that sold (`swFresh`, `swFreshMix`); that rule filled 4 of the 16 in
  Recommended finds until 4 Dec 2026. `SW_SELLS` (brand -> lift) is written by `python scripts/partner_sells.py sync` and by every new
  export run.
- Oopbuy (owner, 1 Dec 2026): a coupon box under the subtitle of the default agent's hub (`promo` in the pages.js agent
  spec, placed by the middleware after p.hero-sub; Wishifinds strips it), and the best shopping agent guide recommends Oopbuy.
- Every list shows all its finds with partner finds first. Plain browsing (no filters) starts with the partner mix
  (about 3% other finds) and then continues with every other find, so the count is the whole sheet.
- One find per item (owner, 3 Dec 2026: "on the whole site, i want no duplicates or extremly similar items at all", "i only
  want the best item"; colours stay): data/same_items.json (CLIP 0.94+, same brand, no clashing colour words, every pair
  checked by eye) is applied by bake_swaps.py: `copy_of` joins dupes_of, `his_copy_of` joins his_dupe_of. His find always
  stays over another's; between his own, or between others, the best stays by photo, QC photos, views, favourites and Buy
  clicks, with material and quality as a smaller weight (owner: "its not as important but a factor"). A find hides only
  behind one it was matched with directly. 141 others' copies and 54 of his weaker copies on 3 Dec 2026.
  The kept find also shows the hidden copies' QC photos (owner, 3 Dec 2026: "Yes, merge them"): `scripts/qc_merge.py`
  (every hide map; after the nightly QC bank run, or QC photo bank with merge_only = yes) adds them after its own, up to 20,
  each photo once; qc_bank.json "merged" remembers what was taken.
  And the other link's (owner: "as many qc photos as possible ... from its product, its very similar and its reseller
  link"): a moved find also gets the photos of the original listing it opens now, a swapped find those of his listing
  (from the bank, else repsapi.pl once a month: checked "oth:<key>").
- Reseller flags are kept for good (owner, 3 Dec 2026: "even tho we are swapping the links to his store can you remember
  always who were flagged as resller links"): data/reseller_flags.json (find id -> [code, first day]; r, s, a, k, o of
  partner_orig.json, originals.json, reseller copies), append only, `scripts/reseller_flags.py` in rank-priority.yml.
  Never remove or change a flag, also after a swap, a move or a hide. 6,813 on 3 Dec 2026 (1,098 of them swapped).
- Duplicates are hidden (owner, 29 Nov 2026: "remove duplicate finds, finds that are identical / extremely close ... dont
  touch what my friend store / what he has swapped"): `scripts/find_dupes.py` (CLIP photo match, rules in its header) writes
  `data/dupes.json`; `scripts/bake_swaps.py` applies it as `dupe_of` with the swaps in force (merged into `hide` and
  SWAP_HIDE), so they leave every list, count, sitemap, email and /partner's All finds; their pages point at the kept find.
  Swapped and friend-store finds are never hidden, except his own extra copies of one item (owner, 30 Nov 2026, "Keep
  one of each"): two of his listings with the same photo and prices within 15% keep the most viewed ("his_dupe_of"). Run it again after big imports (it needs local CLIP embeddings).
  Repeats show up way less (owner, 1 Dec 2026, chose "Both"): exact copies of other finds were already hidden (photo_hide.py
  dupes: same brand and title, keep the cheapest), almost every repeat left is his own (never hidden), so the app spreads them:
  the same model (brand and name, colours left out: `pcModelKey()`) never shows twice within `SPREAD_GAP` (48) places of a
  list (`spreadModels()` in `swapFirst()`, index.html); not in a text search, a price sort or the saved list.
  Finds that open the same listing count as one product (owner, 1 Dec 2026: "the exact same sweater 3 times in the same
  frame": three finds swapped to one of his listings, one listing in several colours): never in the open find's Similar
  finds or the rows under a product page, at most once per row, and spread like a model (`pcListKey()` in index.html,
  `newL` in pages.js). Model names are too generic for this ("Moncler down jacket" is 66 listings).
- Agent order starts: oopbuy, mycnbox, kakobuy, litbuy, boonbuy, hipobuy, joyagoo (`AGENT_ORDER` in `index.html` and
  `functions/_lib/site.js`). Oopbuy is the default agent (owner, 30 Nov 2026, "lets do this": Oopbuy offered $35 per active
  user, plus $200 over 30 active users, if it is the site's default and promoted on TikTok @qualityfinds13; $25 otherwise).
  `DEFAULT_AGENT` (= AGENT_ORDER[0]) and `DEFAULT_OFFER` in both files: every Buy button opens it unless the visitor picked
  an agent, with its new-user coupon badge (up to 3,500 yuan, read on its sign-up page). A saved "mycnbox" without
  `pc.agent.picked` was the old default, so it counts as no pick (app state load, product page and card scripts, chat.js).
  Wishifinds stays KakoBuy-only: archive.js rewrites the default agent's button too. Oopbuy invite code: LHQC0OS8O.
  The sign-up card offers Oopbuy's coupons ("Get up to ¥3,500 in coupons", gate_h and gate_sub in 10 languages; owner chose
  "Switch to Oopbuy"), and the welcome series (mailer.py `agent_key`) gives members who never picked an agent Oopbuy and its
  code when they joined from `DEFAULT_SINCE` (30 Nov 2026 17:10 UTC); earlier members keep MyCNBox for their series. W2 shows
  Oopbuy and MyCNBox. The /how-to-order video still shows MyCNBox (W1 says the steps are the same).
  Oopbuy sign-up boosters (owner chose them, 30 Nov 2026): `buy1.js` (app and server pages, ?v= in index.html and site.js)
  holds `window.pcSignup`, the sign-up links and offers. Its first-Buy sign-up sheet was removed the same day (owner: "this
  can be a bit annoying ... i dont like this", chose "Remove it"): Buy opens the find straight away. The coupon line under
  Buy is back (app couponHint(agent), product pages SIGNUP in site.js; gone once clicked, pc.hint.done; only on the FIRST find a visitor opens, pc.hint.ids, as small muted text without a box: owner 1 Dec 2026, "Softer coupon line" and "make it apear way less"), without the invite
  code chip beside it (removed by the owner, 1 Dec 2026: "remove this under the purchase button"; Wishifinds strips the line, archive.js). W1 of the welcome
  series is "Your ¥3,500 Oopbuy coupons are waiting" plus the first order in 5 steps for members on Oopbuy, on day 2
  (ONBOARD_DAYS 2/4/7). TikTok captions on the second account (Qualityfinds) carry "New to Oopbuy? Use code LHQC0OS8O ..."
  (post_short.py TIKTOK_PROMO); never on the main account puroclassico.com (owner, 1 Dec 2026, `is_main()`).
  /guides/oopbuy-coupon-code and /oopbuy-spreadsheet name the offer as read on Oopbuy's sign-up page (30 Nov 2026: ¥3,500
  bonus coupon bundle, shipping coupon up to 30% off); read it again when Oopbuy changes its banner.
- Litbuy spreadsheet (owner chose it, 1 Dec 2026): /litbuy-spreadsheet, built like the other agent pages from Litbuy's own
  pages read 1 Dec 2026 (sources in content.js). Both fee statements are shown: a free agent service on its Service & Fees
  page and an 8% platform fee in its registration agreement ("check the payment page"). Its shipping table has its own read
  date (`read` in shipping_lines.js). Read its pages again when Litbuy changes its banner.
- Buy button in the agent's own colours (owner chose it from 5 options, 1 Dec 2026): `[data-ag]` colour tokens in index.html
  (.buy-dd, the sticky .d-buybar) and ds.css (.buy-split, .bb-buy), dark text on yellow and orange; Wishifinds keeps his look.
  The agent menu is a round 40px button at the end of the pill, tinted with the text colour (owner, 1 Dec 2026: "the current
  button just with this at the end"), not a divided end segment. The gradient is a ::before layer under the whole pill, so a
  hover brightens the pill as one, circle included (owner: "hover the stuff around the circe aswell"); the circle presses on its
  own, its chevron turns and the menu glides in and out (owner: "make it smoother").
  His site has no theme switch: its palette is the same in light and dark (archive.js hides .pref-theme and the globe's .hseg).
- Product pages (owner, 1 Dec 2026, picked from before/after pictures): on phones the name, price and Buy come right under
  the photo and thumbnails, before the QC photos; the breadcrumb is one sliding line; the chosen thumbnail has a soft ring
  (the end of ds.css). That phone column needs `align-items:stretch` on `.pd`: it keeps align-items:start from the
  desktop grid, and with `.pd-media` as display:contents every item then took the width of its content, so a QC row grew
  as wide as all its photos (a 1300px page on a 390px phone) and could not slide (2 Dec 2026). QC photos reach a page two
  ways: in the HTML, or inside `.qc-load` after "Show buyer QC photos" (when the cached lookup fails at render). Check both
  after a layout change: a first fix that stretched only `.qcs` and `.thumbs` missed the second.
  No Variants / Options chips on any product (owner, 1 Dec 2026: "remove variants from all products";
  the app's product view and the product pages; the About text still names the listed options). Not picked: a tighter desktop photo, a "Price checked" badge, a QC count heading (only with more
  QC photos stored).
- Niche sites look nothing like puroclassico.com and stay extremely clean (owner, 1 Dec 2026, on the first Old Money Sheet,
  which was this site in other colours: "this website looks way to much like our current switch it up alot"; on three
  busier concepts, a gazette, a ledger table and a lookbook: "wayyy to much is happening eveything is competing for
  attention. make it extremly clean and simple"; "switch it up alot for the womens too", its look: "Decide later").
  Old Money Sheet: the name in the middle of a row of plain words, one serif line, one search line, the categories as a
  row of words, then photo tiles without frames, in two colours (`nicheCss` in functions/_lib/niche.js). No rows of
  cards, pills, badges, agent logos or boxes on its pages, and its Buy button is ink, not the agent's colours. The
  women's site gets a different look of its own: show him pictures before building it.
- Old Money Sheet has its own sign-up, email and product pages (owner, 1 Dec 2026: "we need a custom signup process, custom
  mail system and custom product pages"; he chose "Coupons and weekly edit", "All steps like Puro", "Own list and sender",
  "I buy oldmoneysheet.com"). The card offers Oopbuy's coupons and the weekly old money edit; sign-in is a 6-digit code from
  its own domain; the tour has every step but "What's your style?", in the site's look (no agent logos, no video, "How
  ordering works" as four numbered lines); a find's page is a photo tile, the name in the serif, the facts as words, one
  ink Buy button with square corners and a sheet of labelled rows under it. Its email texts are drafts he reads first.
- KakoBuy item links (1 Dec 2026): `https://kakobuy.com/item/details?url=...&affcode=...` without www. www.kakobuy.com/item/details
  answers 451 "Unavailable For Legal Reasons" to everyone; the bare domain forwards to its new item host and keeps the code.
- Size advice without a size chart: the member's usual size; one up only when the listing says Asian sizing.
- "View more" on homepage rows stays on the page: it picks that category and glides down to All Finds.
- Homepage rows show only top finds (clean cut-out photo, sane price, QC photos, real views), at most once per model.
- "Recommended finds" (the first homepage row, data-row "store"): only the partner store's finds, led by those closest to what
  the visitor starred (owner, 30 Nov 2026: "highly influenced on what they have saved / stared", the title stays): `favPicks()`
  in index.html scores brand 3, item type 2, category 1 per starred find, plus 4 for a related find (also.json when loaded).
  Best of the best and your saved finds (owner, 4 Dec 2026: "the recomended finds should be the best of the best and finds
  you have saved", after two of his finds there had the wrong brand): the visitor's starred finds of his store open the row
  (`FAV_OWN` 6, newest star first), related finds come only from the rows' strict bar (railOk), then his best; the looser
  bar only fills a short row, and the 4 swFresh test places are gone from it (fairMix gives those finds their turns).
- Favicon and app icons: the real logo (`logo-mark.png`, the script name in a ring), navy on a white disc.
- "Your style" picker: photo tiles (two per row, three finds fanned); Streetwear's middle photo is the Air Jordan 4 Black.
- Email: saved-find alerts only for partner finds (`ALERTS_PARTNER_ONLY` stays 1). Members who signed up while email
  was down get one "sorry this is late" welcome (`mailer.py backfill`, last 14 days). Weekly picks use partner finds.
- Email: Plunk on pay as you go ($0.001 per email) with a $25 monthly spend cap (owner, 28 Nov 2026; the free plan's
  1,000 a month ran out within days). At the cap Plunk answers 429 and the mailer stops cleanly until the cap resets.
- No Discord invites in emails (owner, 2 Dec 2026: "Stop sending out discord invites from now on"): `DISCORD = ""` in
  mailer.py, so the footer's community line and the welcome emails' "Ask in our Discord" lines are left out. Wishifinds'
  emails (archive_mailer.py) carry his own Discord as before.
  The site too (owner, 2 Dec 2026: "temporary remove it, im making a new one and i dont want anybody to have the old server
  link, leave wishifinds out completly"): `DISCORD_INVITE = ""` in site.js; /discord goes to the homepage; on Puro Classico
  and the niche sites `noDiscord()` in the middleware takes out every Discord link (menus, footers, the header button,
  pills, `[data-dc]`), unlinks one inside a sentence and swaps `[data-dc-alt]` sentences for their words ("reply to any
  email from us"); structured data, the about page, the chat's prompt and the unsubscribe pages follow the same
  constant. Wishifinds is never rewritten: his Discord stays everywhere on his site and in his emails. When the new
  server exists: its never-expiring invite in DISCORD_INVITE (site.js) and DISCORD (mailer.py) brings it all back.
  Back on since 3 Dec 2026 (owner: "https://discord.gg/YrM3JD3Ge this link"): DISCORD_INVITE is that invite and DISCORD
  in mailer.py is https://www.puroclassico.com/discord, so emails never carry an invite. That invite expires 19 Dec 2026:
  a never-expiring one goes in DISCORD_INVITE before then.
- Email: no email settings page. The footer has Unsubscribe only; the unsubscribe page has a "Turn emails back on" undo.
  Logo watches, monogram bags and the luxury brands may go in emails, and alert and weekly-picks subjects name the
  brand. `EMAIL_LOGOS=0` takes out both.

## Owner plans
- 28 Nov 2026: make the categories much better first. Then 3 new domains, each its own spreadsheet site built from this
  engine (`docs/PLAYBOOK.md`), with finds from only one group each. Started 1 Dec 2026 (owner: "one for oldmoney, then
  one for one for women"; domains: he chose "Suggest names" and buys the one he picks): see "Niche sites" below. Old Money
  Sheet is first and live on its own domain since 2 Dec 2026: https://www.oldmoneysheet.com (he bought it at Cloudflare;
  it is on the Pages project with and without www). Its preview https://oldmoney.manifest-bq9.pages.dev stays, for
  looking at a change before it goes live. /reddit's kit links the domain. hersheet.com was free on 1 Dec 2026 for the
  women's site, which comes next and needs more finds first (540 core finds on 1 Dec 2026, 2% of the views).
  Ask him for the third group.
- 3 Dec 2026 (owner: "i also want a general rep site that has no niche but has a good like "repspreadsheet.com" or like a
  good general name and a simple design eveybody can like ... based on simplisity and make it feel effortless"): Rep
  Spreadsheet, key `repsheet`, every find (see "The general site" under Niche sites). It is on its preview
  https://repsheet.manifest-bq9.pages.dev (branch `repsheet`). Its working address is therepspreadsheet.com: free on
  3 Dec 2026, not bought (repspreadsheet.com, repsheet.com and therepsheet.com were taken). When he buys a name: the
  one line in niche_hosts.js, then the steps of "To put a site on its domain".
  It is Haul Helper since the evening of 3 Dec 2026 (owner: "we can make a new spreadsheet that is kind of neutral and
  has the same voice of tone as the tool and where we can build a whole comunity around it"; asked whether to rebrand
  the general site or build a second one: "yes do that, remember it still runs on puroclassicos engine on the products
  and the backend"). The browser extension's name, blue (`--fill` #0071E3) and mark (camera corners around a check, in
  the header and the icons img/niche/haulhelper-*), and its calm, short words; its own words say "finds", never "rep"
  (the same name is a Chrome Web Store listing). The key, the preview branch and `data-niche` stay `repsheet`. Working
  address thehaulhelper.com: free on 3 Dec 2026, not bought (haulhelper.com is taken since 2020; haul-helper.com is a
  trucking company). Still to do when he says so: its own /extension page (it goes home on niche sites today), the
  extension's links moving to the domain, and the community (he is making a new Discord).

- 3 Dec 2026, late: www.oldmoneysheet.com is Bob Grisch's site (owner: a site for one TikTok creator, @bobgrisch,
  beacons.ai/chinasideoffical, with "only his products": "so just copy their links and photos and use that", "also just
  add qc photos and make them say puroclassico.com in the corner"; he chose "Only on his site", "Rename it for him",
  "Litbuy only, his code BOB", and "Yes, move it now"). See "A site with its own build" below. Old Money Sheet lives on
  its preview only (https://oldmoney.manifest-bq9.pages.dev), its email timer is paused (it had no members), and the
  /reddit kit still names the old domain: ask before using it. Asked about the domain's emails he said "keep sending we
  have no subsribers, but make them like tailored for his finds": Bob's own sign-up card and emails are built (below)
  and wait for one step of his: scripts/bob_accounts.sql in the Supabase SQL editor. His page of the drafts: "Bob
  Grisch emails" (Artifact list).
- 3 Dec 2026, late: he bought thehaulhelper.com for Haul Helper and asked for "the same qc photos and products as
  puroclassico" and "a full email system". Both domains are on the Pages project (added through the API); they turn
  Active once he adds the two CNAME records (@ and www to manifest-bq9.pages.dev). The list is built and waits for his
  part (he got a prompt for Claude in Chrome): the DNS records, `https://www.thehaulhelper.com/**` in Supabase's
  Redirect URLs, scripts/repsheet_accounts.sql, a Plunk project for the domain, `REPSHEET_PLUNK_API_KEY` in Cloudflare
  Pages and GitHub, and the three Plunk workflows. His page of its email drafts: "Haul Helper emails" (Artifact list).

## Systems worth knowing
- Niche sites (1 Dec 2026): the owner's own sites for one group of finds each, on this deployment (docs/PLAYBOOK.md 3.1,
  strategy C, like Wishifinds but lighter). `functions/_lib/niche.js`: `SITES` (name, `keep`: the app's "Your style" rules
  as `styleMatch`, the words, colours and icons), `nicheRewrite` (the name, domain and counts in pages and scripts, the
  look as one style block, the homepage's own title, h1, about block and structured data, no chat) and `nicheRedirect`
  (pages a site does not have: other brands, pages 2 and up, /best, /new, the owner's pages). Every page but the homepage
  has its canonical on www.puroclassico.com, so the sites do not compete. Hosts in `functions/_lib/niche_hosts.js` (the
  visit, click, search, report and feedback APIs read it too): the domain, the preview `<key>.manifest-bq9.pages.dev`
  (the branch of that name: `git push -f origin HEAD:oldmoney`) and `<key>.localhost` for a local server
  (`npx wrangler pages dev . --port 8788`, then http://oldmoney.localhost:8788). The middleware's hooks sit next to the
  Wishifinds ones (catalogue rows, server cards, cache keys, a hub's own count through `nicheSpec`). Pages are kept 30
  minutes at the edge: change `NICHE_VER` after editing niche.js. A site's visits and Buy clicks go into Puro Classico's
  tables with the site in front of the path (`@oldmoney/...` in site_visits.entry and buy_clicks.page). Agents, codes,
  accounts and emails are Puro Classico's. Icons and share image: `node scripts/niche_icons.mjs` (img/niche/). Test:
  `node scripts/test_niche.mjs` (the style rules against index.html's, and every line of the app the rewrite patches:
  the photo copies' host test in `cdnOf` and pcs.js, the tour's skip rule, the line the site's words go in front of).
  To put a site on its domain: the owner buys it and adds it, with and without www, to the Pages project `manifest`; in
  Supabase, Authentication, URL configuration he adds `https://www.<domain>/**` to the Redirect URLs (or sign-in links
  land on puroclassico.com); Google's own button shows only once the origin is in the OAuth client and in `HOSTS` in
  index.html (until then Google sign-in goes through the redirect). A new site: one entry in SITES and NICHE_HOSTS, its
  icons, a test run, a preview branch.
  Accounts and email of their own (2 Dec 2026): a site with `mail` in niche_hosts.js keeps its own list, like Wishifinds.
  Tables `<key>_members`, `<key>_saves`, `<key>_email_sends`, `<key>_email_events`, `<key>_email_state`
  (`scripts/oldmoney_accounts.sql`; `python scripts/niche_mailer.py <key> sql` prints them for a new site). Sign-in codes:
  `functions/api/niche-auth.js` through the site's own Plunk project (`<KEY>_PLUNK_API_KEY` in Cloudflare Pages and as a
  GitHub secret, sender `<KEY>_FROM` or `mail.from`). Emails: `scripts/niche_mailer.py <key> run` (mailer.py's engine with
  the site's tables, look and templates; `.github/workflows/niche-email.yml` every 15 minutes; W0 the coupons, W1 to W3,
  saved-find alerts for partner finds, the weekly edit on Sundays, win-back; Puro Classico's one-off emails never go to
  it; `preview DIR` writes every email as a file). Unsubscribe, the /e/ tracker and the Plunk webhook pick the list by
  host (`dbFor()` in `_lib/email.js`; the unsubscribe key is HMAC of "<key>:" + id). niche.js `nicheAccounts()`: the
  account parts switch themselves on when the key and the tables exist. Before that the real domain shows no sign-in,
  stars or tour (nobody joins Puro Classico's list from it), and a preview or local host, or `?acct=1`, shows them for
  looking (asking for a code then answers "not set up yet"). The app with accounts is `/app.js?...&a=1` (`appAcct`:
  Wishifinds' `appAccounts` and `acctJs` from archive.js on the site's tables; the card's words are `acct` in SITES).
  The looks live in niche.js: `acctCss` (card, code form), `tourCss` (the tour; its video and the four steps are patched
  in APP_PATCHES) and `findCss` (the app's find view and the /product/ pages; `data-pg` on <html> names the page, the
  Details list gets `open`, server cards `.g>.c` are the sheet's tiles). Tests: `node scripts/test_niche_mail.mjs`
  (stand-ins for Supabase and Plunk). To switch a site's email on: the steps in the workflow's header.
  Old Money Sheet's is on since 3 Dec 2026 (the key is in Cloudflare Pages and GitHub, the tables exist):
  /api/niche-auth answers {"email":true}, the site shows Sign in, stars and the card. His part a session cannot see:
  `k=` in the three workflow addresses of its Plunk project (and Enable), and `https://www.oldmoneysheet.com/**` in
  Supabase's Redirect URLs.
  The owner reads a site's email drafts on a private page, not as files (2 Dec 2026): `python scripts/niche_mail_review.py
  <key> DIR` builds it (every email in the order a member gets it, when and to whom, sender, subject and preview line, a
  phone picture in light and dark, the text to copy, a "read" mark per email); a session publishes DIR/emails.html with
  the Artifact tool as his page "Old Money Sheet emails". After a change to an email, build it again and publish to that
  same page (the Artifact list finds it), never into this public repository.
  Every other page too (2 Dec 2026, owner: "continue making everything perfect", "dont ask me anything"): `baseCss` in
  niche.js gives the design system's parts the site's look on niche hosts (square ink buttons, labels in place of pill
  badges, no icon tiles, hairline boxes, chips and filters as words, search and menus as paper with a hairline), so
  guides, tools, the brand index and the legal pages match. Hubs carry the plain name (`hubName`: "Tops", "Ralph
  Lauren"; the search titles stay on the main site). /how-to-order is the site's own page (`howToMain`: the default
  agent's five steps, its offer with our link, four questions; no video). A light-mode tile rule must name a box, never
  `.pimg` alone: in the app `img.pimg` is the photo, and a photo with the tile's colour multiplies with the tile under
  it (the tiles turned darker for a day). To check a change: pictures of every page type, phone and desktop, light and
  dark, then the same pages of Puro Classico and Wishifinds from a clean copy of main must come out byte for byte the same.
  `?acct=0` shows a site as it is before its email is set up (no sign-in, stars, size prompt or tour). The look stays
  inline in each page on purpose (about 13 KB compressed): one request less on a first visit, and a stylesheet that
  failed to load would leave the site in Puro Classico's look.
  The general site (3 Dec 2026): `repsheet` in SITES is a site with every find (`all: true`: `keep` and `brandOk` say
  yes to all, the steps that keep a page to a site's own finds are skipped, the style pages /old-money,
  /grisch-spreadsheet and /stockholm-spreadsheet stay without pages 2 and up, the real top searches show). Its look is
  the shared niche look with another face: `display` (Inter in place of the serif) and `skin` (`REP_SKIN`, written
  after the shared rules). `faced()` turns the shared rules for it: the serif 400 to the sans 600, capital labels to
  plain words, and the square corners to the variables `--rs-r` (0), `--rs-b` (2px) and `--rs-c` (4px), which the skin
  sets (12px, 14px, 24px; Buy and page buttons 999px); a rule with a bottom hairline keeps its straight ends. A custom
  property is inherited: set one on the part it is for, never on every button (thumbnails inside one turned round).
  White and ink (#FFFFFF, #111113; dark #0B0B0C), the search as a filled pill, categories as soft pills, tiles with
  20px corners, one ink Buy pill. No `acct`: no sign-in, stars, card or tour (`nicheAccounts` is off without it) and no
  list of its own; to add them, give it `acct`, `joined`, `nudge` and `mail` like Old Money Sheet (the tour's "no style
  step" patch is Old Money's). Icons: `node scripts/niche_icons.mjs repsheet` (a key makes one site only; `sans` draws
  the mark and the share image in Inter). The crawl and the test know a site with every find.
  Its fixes to shared parts are in `REP_SKIN`, scoped to `html[data-niche="repsheet"]`, so the other sites' pages stay
  byte for byte the same (3 Dec 2026). The header is one row of 72px on every page and width (the app's row was 56px
  from 720px, a server page's 72px): the name, then search, Menu and the globe on the right up to 999px, the menu's
  words from 1000px, and the Menu list opens from its right edge. "Sign in" has its own place in that row (`#auth-btn`
  order 3, 4 Dec 2026): under 720px the app's `.mast-tools` is display:contents, so without one it stood glued to the
  name from 561 to 719px (accounts came after the header was made; check a header change with accounts on).
  From 561px the filters are one row of words (the phone's Filters button and its deck stayed above them up to
  760px), with the count from 720px; the row then sticks
  at the top of the screen (`.subdeck{top:0}`, it hung 64px down under where the deck was). The categories are one
  row under 1100px: in the middle when they fit, sliding to the screen's edges when not (Spanish needs 886px). The photo
  viewer is a dark sheet over a blurred page and a cut-out sits on a light tile; server cards are the app's tile;
  cut-outs in dark mode sit on #27272A; the offer on /how-to-order is a soft card with a Copy pill (`faced()` turns
  only corners written with !important, so a shared rule without it stays square; a scan of every page type for
  framed or filled boxes with corners under 3px found this one). On tool pages a step's number stands before its
  words (it sat on the icon tile's corner and, without the tile, on the words), the phone title starts at the page's
  left edge (it stood 52px in, beside the hidden icon's place), and parts with a hairline on one side have straight
  ends (FAQ rows, the side list of a guide, the four steps on /tools: rounded corners bent the line's ends). The closing
  section of a tool page and of /brands ends in its "Browse all finds" button (the shared look hides that section's
  whole right side, so the title and one sentence stood alone with nothing to tap). With no filter chosen the count is "11,424 finds", not "11,424 of 11,424
  finds": `patches` in SITES (`COUNT_PATCHES`, two lines of the app; the test tries it in ten languages). Old Money
  Sheet still has the tablet gaps (two filter controls from 561 to 760px, categories wrapping, header icons packed
  left from 561 to 719px, no menu words and no Menu from 1000 to 1099px) and the 56px against 72px header: the same
  fixes when the owner asks. Headless Chromium measures app pages 15px narrower than server pages
  (`scrollbar-gutter:stable` with hidden scrollbars): not a jump a visitor sees.
  Haul Helper's own parts since 4 Dec 2026 (owner, one batch of requests on the preview). All in niche.js. Bob
  Grisch's site, made from this entry, follows what is in the skin (five finds a row, the header search field, the
  card's and the tour's look, the photo buttons, in his ink) and takes the count (`BOB_PATCHES`); it does not take
  the tour's Oopbuy patches, the category cards or the extension. Checked on a local build of his site that day.
  The sign-up card ("make this way smaller": the opt-in row is 10px; "make the signup steps look even nicer"): the
  site's mark over the name, filled fields with a blue ring, a blue progress bar, numbered icon tiles joined by a line
  on "How ordering works", a segmented fit control, the agents' own logos, the offer as a soft blue card, the choices
  as one grouped card. The tour always opens on Oopbuy with a blue frame and a check ("why does it auto selected this,
  make it autoselected oopbuy and make oopbuy highlited": his browser had an older pick; `TOUR_PATCHES`), and its end
  has a drawn check, blue confetti and a glowing "Show my finds" ("some kind of checkmark animation or something
  satisfying"). Five finds a row from 1240px, four from 900px ("more products per row"). Round buttons beside a
  find's photo step through its photos ("make bottons on the side of the photos": the app's own since 4 Dec, `photoNav`,
  the look is `.g-nav` in the skin; the app's find view only, a server /product page has none). The header has a search field from 1000px, as on Puro Classico
  ("make search here work the same"). The categories are soft cards with the app's category photos ("make these look
  better and more highlited and show more what they actually are": `REP_CATS`; Bob's keeps the words, `WORD_CATS`,
  since those photos show finds that are not his). The extension has its page here ("add a section for the google
  extension itself on the site"): `ext: true`, `extPage` (/extension in the site's look, its own canonical and
  sitemap line, the zip served here; the privacy policy stays on the main site, since it names the address the
  extension asks), a word in both menus, a line over the home page's title (not on phones, where it cannot be
  installed), a line in the about block, the footer and the home page's questions. `EXT` holds the version and the
  zip: keep it in step with extension.html (the test checks), and put the Chrome Web Store address in `EXT.store`
  when the listing is live. A site's own patches of the app are `patches` in SITES (the test counts them per site).
  The phone header is one row (2 Dec 2026): at 360px the globe wrapped under the name, in Norwegian from 375px, in French
  from 390px, and on a first visit the header jumped when the serif arrived (layout shift 0.35). The name keeps its width
  whatever font shows it, the search takes the free room, and "Sign in" (or a member's name) becomes a figure when its
  words do not fit: `FIT_JS` after the header measures it (html.nx-tight or .nx-roomy; under 358px the figure before the
  script runs); under 340px Menu is three lines. Check a header change at 320, 340, 360, 375, 390 and 430px and in all
  ten languages of the app, on an app page and a server page, with accounts on and off: one size alone hid this for a day.
  A hub before the app has started keeps the height of its row of chosen filters (28.2px here, 32px on the main site)
  and its filters wait unseen until they are built, so nothing moves when the app starts.
  Only the site's own finds, numbers and pages (2 Dec 2026, the owner's rule for these sites: finds from one group):
  the catalogue rows and the app's lists were filtered from the start, the server pages were not. Now a guide's Popular
  finds are the site's own most viewed under the same rule (`ownGuideFinds`, with the site's count in its link), the
  explainer guide loses its two sections of the main site's numbers (`dropSection`), an agent page's best finds by
  category are made from the site's finds (`agentBestHtml(key, keep)` in pages.js, called from `nicheSpec`, which also
  drops "New finds this week" and a marketplace's or type's "in numbers"), the QC tool's example row keeps the site's
  own (`ownExamples`), a category or type with under 4 of the site's finds is not a page here (`MIN_HUB` in
  `nicheRedirect`: toys, jerseys), and `ownLinks` takes out every link to a page the site does not have (a list line,
  a chip or a group goes; inside a sentence the words stay; About goes to the main site directly), and the rows under a
  find's page keep the site's own and are filled up from them (`ownProductRows`: "Similar <category>", the also-liked
  tiles, and "More <brand> finds" of a brand the site keeps only some finds of). A new section of finds or links on a
  server page needs the same care: `node scripts/niche_crawl.mjs <key> <address>` reads every page type of a running
  site (a local server or the live one) and must end with no find from outside the group and no link to a page the
  site does not have.
  Reading and tapping (2 Dec 2026, an axe-core check of pages and of what opens over them, phone and desktop, light and
  dark: 0 left): quiet words are ink at .68 (5.4 to 1 on the paper; .6 was 4.2, under the 4.5 small text needs), the
  sign-up card's small words and the type counts are the muted colour at full strength, the card's error is
  `--om-err` (a lighter red on the navy), the small Buy of a server card and the links of a best-finds table are
  targets of 24px and more. The same check found that a guide's finds, one sliding row on phones, had its first cards
  squeezed to nothing by the tile columns: a rule for `main .g` must leave `.ga-finds .g` its own columns up to 760px.
  Counts and first photos (2 Dec 2026): a site writes its own two counts in place of the main site's (finds, and finds
  with QC photos) in one pass (`swapCounts` in site.js, also for Wishifinds): done one after the other, the main site's
  QC count, which had reached "2,400+", was the very string of this site's number of finds, and the search line said
  "Search 300+ finds". The crawl checks that the home page's search line and the line under its title agree. A niche
  home page has its grid right under the hero, so its first 8 photos are eager and the first 4 high, like a hub's
  (`serverCards(..., nsite ? 0 : 8)` in the middleware): largest paint on a slow phone 5.3 s to 2.8 s.
- A site with its own build (3 Dec 2026, Bob Grisch, key `bob`): a site whose finds are NOT Puro Classico's. His finds
  never enter index.html on main, so no list, email, bot or partner page of ours can see them.
  `scripts/site_sheet.py bob` reads his Google Sheet's tabs (names, Litbuy links, prices, photos; no AI), stores each
  photo once as `products/pc2/bob-<id>-t1.webp` (cut-out) or `-p1.webp`, and writes data/sites/bob.json (4,875 finds;
  a stored photo stays, the sheet's photo addresses change between reads). `scripts/site_build.py bob --push` makes a
  worktree of HEAD, puts his finds in place of the catalogue, Litbuy first and locked (`LOCK_AGENT`), our Litbuy code
  swapped for BOB, `SITE_BUILD = "bob"` in functions/_lib/site_build.js (always "" on main, never edit it by hand),
  makes catalog.js, products.json and the sitemap again and force-pushes the branch `bob` (Cloudflare deploys it at
  bob.manifest-bq9.pages.dev). Every line it patches must match exactly or it stops. His sign-up link is
  https://m.litbuy.com/pages/register/index?inviteCode=BOB (owner, 4 Dec 2026; `reg` in site_build.py), and the build
  asks for `/buy1.js?v=N&s=bob-bob`: the domain's cache keeps a script 30 days by its address, so the buy1.js of the
  site that had the domain before (our Litbuy code) answered there for two days. A file with links that a build
  changes needs its own address. On that build every host is the
  site. On main, a niche host entry with `build` (niche_hosts.js) makes the middleware hand page requests to the build
  with `x-site-host` (`siteProxy`, `siteCtx`); /api/, /e/, /go/, /r/, /c/ and /unsubscribe stay on main, where the keys
  are. The build is a preview deployment, and Cloudflare marks every answer of one `x-robots-tag: noindex`: handed on,
  that mark kept his whole site out of Google on its own domain for its first day. `siteProxy` takes it off a page that
  is found (4 Dec 2026; a longer rule and a missing page keep theirs). Test: `node scripts/test_site_proxy.mjs`. After
  a change to the proxy look at the live headers: `curl -sI https://www.oldmoneysheet.com/ | grep -i robots` prints nothing.
  His sitemap lists his own pages (4 Dec 2026; it listed the homepage only, like the sites whose other pages point at
  www.puroclassico.com): `ownSitemap` in the middleware, for a site with `own`, takes the engine's list of pages made
  from his finds, keeps the kinds of page his site has (`OWN_PAGES`, and `nicheRedirect` says the page is there) and adds
  the finds whose page may be indexed: 81 pages and 526 finds that day. niche_crawl.mjs checks every site's sitemap
  (an `own` site: each address found, indexable and its own canonical; any other site: the homepage only).
  Run site_build.py after EVERY change to the engine that his site should get (a push to main alone does not
  change his pages), deploy the build before a main change that depends on it, and bump `NICHE_VER` after editing
  niche.js. Workflows: Site sheet (site-sheet.yml, nightly: the sheet, then the build) and Site QC photos
  (site-qc.yml: `scripts/site_qc.py`, repsapi.pl per find in 4 shards, photos with the puroclassico.com pill in
  products/qc/, the list in data/sites/bob_qc.json, then the build). Only 27 of his 4,875 finds had QC photos at the
  source on 3 Dec 2026 (126 photos). /api/qc answers his list first on his host (`fromSiteBank`).
  The site is the `bob` entry in niche.js, made from Haul Helper's entry (`own: true`: its own canonicals and notice;
  `agent: "litbuy"`: no guides, tools or other agents' pages, no links to them, no menu of other agents on a find's
  page). Crawl it from a local build, not from main (main's catalogue has other brands):
  `python3 scripts/site_build.py bob --out DIR`, then in DIR `node scripts/niche_crawl.mjs bob https://www.oldmoneysheet.com`.
- Preview deployments have no secrets (Cloudflare gives them none), so a site that lives on a preview has no sign-in
  and no lookups at the source. Stored QC photos answer without keys since 3 Dec 2026 (qc.js: Haul Helper showed none
  on its preview, every answer was "server not configured"). The preview branches do not follow main: push them
  (`git push -f origin HEAD:repsheet`, `HEAD:oldmoney`) after a change they should show.
- Bob Grisch's list (3 Dec 2026): `mail` on his entry in niche_hosts.js with `env: "OLDMONEY"` (the keys' prefix: the
  Plunk project of oldmoneysheet.com that Old Money Sheet set up, so OLDMONEY_PLUNK_API_KEY and OLDMONEY_FROM serve his
  list; `nicheVar`), tables bob_* (scripts/bob_accounts.sql), `acct` words on his entry in niche.js (40% off shipping
  on Litbuy with his code). His pages are made on the build, which has no keys: main checks the key and the tables
  and hands `x-site-acct: 1` over with the page request (`siteProxy`, `nicheAccounts(env, url, site, fwd)`). His
  emails: the `bob` entry of SITES in niche_mailer.py (`data: "site"`: only data/sites/bob.json and bob_qc.json, never
  Puro Classico's catalogue; `agent`: Litbuy with BOB for every member; Fridays; alerts for every saved find) and the
  `bob` job in niche-email.yml. Old Money Sheet's own job runs by hand only. The sign-in code email has a look per
  site (`LOOKS` in functions/api/niche-auth.js): add one with a new site, or it goes out in Old Money Sheet's.
- Haul Helper's list (3 Dec 2026): `mail` in niche_hosts.js, `acct`, `joined` and `nudge` in niche.js, the `repsheet`
  entry of SITES in niche_mailer.py (every find: `style: None`; Inter headings, round corners and the blue button
  through `head_weight`, `radius`, `btn_radius`, `btn`; the weekly email on Saturdays) and its job in niche-email.yml.
  Its Plunk project is in another Plunk account (5 Dec 2026), so its three Plunk workflows send its own secret:
  `REPSHEET_HOOK_SECRET` in Cloudflare Pages (email-hook.js takes a niche site's own `<KEY>_HOOK_SECRET` on its host, the
  shared EMAIL_HOOK_SECRET everywhere).
- Their own /stats (owner, 5 Dec 2026: "make a /stats for all of the pages"; he chose "Own /stats per site" and "Public"):
  www.thehaulhelper.com/stats and www.oldmoneysheet.com/stats, like www.archive-finds.com/stats. One page for every
  niche site, site-stats.html, served by the middleware (`siteStatsPage`, `STATS_LOOK`: the site's name, icon and colour)
  before a site with a build is handed over; numbers from /api/site-stats (functions/api/site-stats.js: the Stats job's
  data/sites/<key>_stats.json from `scripts/site_stats.py`, plus live viewers from site_visits "@<key>/" rows and the
  member board from <key>_members, 20 s at the edge). Counted like his site's (3+ seconds of use, a repeat Buy within
  30 minutes left out). Puro Classico's /stats leaves those sites out: Buy clicks and devices at once (bake_stats.py),
  visit timing once the owner has run scripts/site_visits_main.sql (visit_summary_main, visit_daily_main). A new niche
  site: a line in SITES of site_stats.py and in STATS_LOOK.
- Haul Helper's tutorial video (owner, 5 Dec 2026: "use this tutorial video for thehaulhelper"): media/hh-tutorial.mp4
  (25 s, 1080x1920, made from his 2K file) and media/hh-tutorial-poster.jpg; `video` on its entry in niche.js (Bob's
  entry sets `video: null`, it is made from this one). The tour's first step shows it as a phone shaped card beside the
  four steps (over them on phones: `tourVideo`, `VID_LINE`, the APP_PATCHES loop), and /how-to-order has it beside the
  title with a VideoObject for Google (`howToMain`, `videoLd`). A new video needs a new file name (/media/ is kept 7 days).
- Haul Helper's Google Ads tag (owner, 5 Dec 2026: "Haul Helper only ... Gate it on the Haul Helper domain"): `ADS` in
  niche.js puts the Google tag (AW-18453883052) in the head of every page of thehaulhelper.com only (not its preview, Bob's
  or any other site) and the middleware widens that host's CSP for Google's hosts (`adsCsp`). A sign-up conversion fires
  when a new member row is made (acctJs `onNew`: the upsert returns a row only when it added one): `ADS.signup` is the
  label of the "HH Signup" conversion (since 5 Dec 2026; bump NICHE_VER when it changes). Puro Classico has no Google tag. No consent banner (owner, 5 Dec 2026, told that ad cookies
  need consent under Norwegian and EU rules and that Google counts fewer EU conversions without a consent signal: "Leave
  it as is").
- SEO round (5 Dec 2026, owner chose a weekly round, Search Console data, trimming weak pages and a playbook):
  docs/SEO.md is the playbook (the sites and their canonicals, the data, the weekly round, the rules). The round is the
  scheduled task "Weekly SEO round" (trig_017VrMJ6C6VTWiuPy48mFa3g, Mondays 11:23 Oslo time, a fresh session each time). scripts/gsc.py
  (Search Console workflow, gsc.yml, Mondays) writes data/seo_gsc.json once the owner has added the GSC_KEY secret
  (docs/SEO.md section 5). /sitemap-pages.xml lists page 1 of every list only (pages 2+ left it: 542 of 1,016
  addresses, 10 Google Buy clicks in 60 days).
- SEO pass of the three sites (5 Dec 2026, owner: "make the SEO perfect on oldmoneysheet, archivefinds and haulhelper"):
  Haul Helper: its own share image on every page (pages that shared /og.png showed Puro Classico's), photo alt texts
  without " rep" (server cards in `page()`, the app's `altOf` through `ALT_PATCHES`), robots.txt with the main site's
  Disallow lines (`nicheRobots`), /favicon.ico to its own mark, the Google check file passed as it is (`VERIFY`, so the
  owner can add the domain in Search Console), fuller /extension tags; its privacy page names the Google Ads tag
  (`adsPrivacy`: it said "no advertising cookies" while the tag ran). Bob Grisch: `oneAgent()` and `ownHead()` in
  niche.js (a site with `own` and `agent`): Litbuy with code BOB in every description, FAQ and structured data (they
  listed MyCNBox, KakoBuy and Oopbuy), his own publisher (homeLd), share image and /spreadsheet title, no claims from
  Puro Classico's weekly link check. Archive Finds: `ARCH_AGENT` (above). Puro Classico's share image is /og-2.png
  (the old /og.png said "Luxury replica finds"; /*.png is kept 30 days, so a changed image needs a new name). Bob's
  photos get small copies too (resize_photos.py `site_imgs()`, after ours). `python scripts/indexnow.py site HOST` pings
  a site's own sitemap. Left for the owner: Search Console for thehaulhelper.com and oldmoneysheet.com, the Google tag
  after page load (0.45 s faster on phones), Bob's find titles ("Rep: Price & Where to Buy") and footer (Discord, About).
- Tests (2 Dec 2026): `for t in scripts/test_*.mjs scripts/test_*.js scripts/qc_live_test.mjs; do node "$t"; done` and
  `for t in scripts/test_*.py; do python3 "$t"; done`: all 16 pass, without network or keys. Six had gone stale that day
  and none was a fault of the site: a test that fails is usually behind an owner decision or a refactor (the sitemap
  leaving out hubs with a /best twin, machine clicks as a warning only, `swapFirst` calling `swapFirst0`, the import's
  `--set`), so read the rule before changing code. Run them before a push that touches what they cover.
- Security pass (4 Dec 2026, owner: "better security"; a read-only review of functions/, each finding tried before it was
  changed). `functions/_lib/guard.js`: `netKey` (an IPv6 address counts by its /64: one line can use every address of
  its block), `fromOurPages` (Origin, else the Referer's origin), `budget` (a ceiling per day and data centre in the
  edge cache: a brake, not exact), `isOwner` (the x-admin-token header equal to ADMIN_TOKEN). What changed:
  the 404 rescue in the middleware forwarded `//example.com/1` to another site on every host (now this site's origin
  plus a path with single slashes); /api/hio-check answered anyone with ?beta=1 (the HioBuy account and its trial
  units: now the owner's header only); /api/qc-check, the AI QC check that is paused in the app, made a paid Sonnet
  call for anyone and `fresh=1` skipped its cache (a new check and fresh are the owner's while `OPEN` is false: set it
  there when the feature launches); the chat, the photo search, the sign-in codes (niche-auth, archive-auth) and the
  sign-up backup count an IPv6 line once and have a ceiling (chat 3,000 a day, photo search 1,000, codes 3,000 a
  site, backup 150 an hour and 3 a day per address); /api/click takes clicks only from our pages, 30 a minute per
  line (a creator's numbers still come from the browser: pay on the agent's own numbers); an email link with a wrong
  signature no longer reaches a social host (/e/, `OPEN_HOSTS`: any Discord invite could ride on our address), our
  pages and the agents as before; /api/img passes photos only (no SVG) and says they are never a document; Bob's
  pages get the accounts flag with every request (a page asked for without "html" in Accept was kept 30 minutes
  without sign-in). Test: `node scripts/test_guard.mjs`. The owner's part: `scripts/profiles_signup_fix2.sql` (a
  sign-up on a niche site got a Puro Classico profile and with it Puro Classico's welcome emails: the guard of
  29 Nov knew Archive Finds only), `scripts/security_check.sql` (read only: tables without RLS, every policy, the
  functions a visitor may call) and a monthly spend limit on the Anthropic key's workspace. Left as it is:
  signup_backup.py keeps trying while Supabase says healthy but refuses the sign-in (that is what an outage looks
  like), and the security headers (CSP, HSTS, no framing) were in place already.
- Speed pass (4 Dec 2026, owner: "make everything go faster"; measured on a slow phone profile: 4x CPU, slow 4G).
  /app.js and /app.css have their own addresses: they were named by index.html's ETag, which changes with every
  catalogue update (59 times in two days, while the script changed 7 times and the styles once), so every visitor
  fetched both again (about 250 KB) some 30 times a day. A page now names each by a hash of the file's own text
  (`appVers`, `appParts`, `sha16` in the middleware). `appFile` answers a year, immutable, only when the hash asked
  for is the hash of the text it sends; a host that rewrites the files after it (Archive Finds, the niche sites, Bob's
  build, fb.*) one day; a wrong hash `no-store`; no hash 5 minutes. So on those hosts the address must change with
  the rewrite: Archive Finds adds `&av=ARCH_VER` to its app.js, the preload and app.css (archive.js `page()`), a niche
  site `&nv=<key>-NICHE_VER` to app.js (it does not rewrite app.css). Bump the version after changing a rewrite: a
  forgotten bump now shows for a day, where the next catalogue update used to hide it.
  Why no-store: Cloudflare's own cache answers for these files on our domains (cf-cache-status HIT), and the zone's
  Browser Cache TTL (4 hours) lifts a shorter max-age in the browser, so "5 minutes" was 4 hours there. An old
  deployment that answers for a new address while a deploy spreads would leave its text under that address; the
  Archive's and the niche sites' own caches keep no answer that says no-store either. Test: `node
  scripts/test_app_files.mjs` (the middleware in Node with stand-ins: every rule, a catalogue update, a new script).
  The catalogue (`/catalog.js?v=<ETag>&p=0..2`, 548 KB) is still fetched again after each catalogue update.
  In the app: the boot call of `render()` under calm loading no longer ranks every find (`filtered0("held")`: it only
  asks whether anything matches, `_calmEnd()` ranks for the first real draw; "For you" ranks as before), and `pcCut()`
  keeps its answer per find with the photo address it was worked out for (`_cutI`, `_cutV`; `pcCut0` is the test).
  To measure: a CPU profile of the start (Playwright, CDP `Profiler`, `Emulation.setCPUThrottlingRate` 4) and, before
  shipping a change to ranking or lists, the same pages before and after with `Math.random` seeded and `Date.now`
  pinned (the grid order follows a 5 minute bucket and the day): the ranked ids, the grid, the home rows and `pcCut` of
  every find must come out the same. Result on that profile, local, three runs each: the start blocks the page 3.7 s in
  place of 4.7 s on the home page and 3.2 s in place of 3.9 s on Haul Helper (ranking 1.0 s in place of 1.5 s, the
  cut-out test 0.14 s in place of 0.35 s). Left as it is: the finds are still ranked twice at the start (about 0.5 s
  each), `spreadModels` and `pcSmartPop` cost about 0.4 s each, and the first request after each deploy takes 1.6 to
  2.6 s (a new deployment every 15 minutes or so while the Swaps job commits). Cloudflare's visitor speed numbers
  (RUM) cannot be read with the session's token.
  The main site's header logo (/img/wordmark.webp) is preloaded at high priority by every page (a tag in the head and
  the Link header, which Cloudflare also sends ahead as Early Hints). The other sites never draw it, so there it was
  7 KB fetched first thing for nothing (Chrome: "preloaded but not used"): `noWordmark` and `noWordmarkLink` in
  archive.js take the tag and the header's part out on the niche sites, Bob's build, Archive Finds and fb.*; the font
  stays (every site sets its text in Inter). Cloudflare keeps the Early Hints of an address for a while, so the old hint
  fades by itself. test_app_files.mjs runs both rewrites on a small page.
- Brand spellings (2 Dec 2026): the checked titles of swapped Priority finds write a brand the way the brand does ("AMI",
  "LOEWE", "ASICS", "adidas"), which made a second brand of it: 43 finds, 41 of them his, stood outside their brand's hub
  and filter. The 13 letter-case variants are in `BRAND_ALIAS`, which is the same map in four files (site.js, index.html
  `loadProducts`, scripts/clean_catalog.py, scripts/bake_swaps.py); titles are not changed and the swaps job's group keys
  are lower case. A new variant needs a line in all four (to find them: the same brand name, lower-cased, under two
  spellings in `P`).
- Community channels (1 Dec 2026, owner chose all four: better daily posts, Telegram on, a rebuilt Discord, more members).
  Daily posts: `scripts/drops_common.py` picks the day's 10 finds for `discord_drops.py` and `telegram_drops.py` (only
  finds the site shows, partner finds first, then views, saves and stored QC photos; one per model, at most 2 a brand and
  4 a category) and makes each photo a light card once (Supabase products/drops/<id>.jpg); it was 10 random rows of
  products.json, hidden and dead finds included. Each workflow has a dry run (Run workflow, dry = yes). Telegram posts
  nothing until the owner adds `TELEGRAM_BOT_TOKEN` and `TELEGRAM_CHAT_ID` (the run then shows a yellow warning). The
  Discord had 11 members on 1 Dec 2026 and its invite opened in a moderator channel.
- Reddit (1 Dec 2026): the owner posts by hand from his own account, never a bot. /reddit (reddit.html) has the day's post
  (`scripts/reddit_post.py`, the Reddit post workflow: today's and tomorrow's, as GitHub starts schedules hours late) and
  the "Set up the subreddit" kit: the name r/OldMoneyFinds, description, six rules, flairs, welcome post, icon and banner
  (`scripts/niche_icons.mjs`). All of it is draft text he reads first. Posts are text posts without links that end with a
  question; the one link is a first comment. Why (research of 1 Dec 2026 from Reddit's own pages and the Arctic Shift
  archive): Reddit bans rep communities under its Trademark Policy ("selling or promoting the sale of counterfeit
  goods": r/RepladiesDesigner with 265,000 members in January 2026) and removes lists of links (about a fifth of the
  posts in the spreadsheet subreddits, 12 of 14 link posts in one of them); a new community cannot use AutoModerator to
  remove or filter; a moderator may not act for a third party's pay, but may run a community for his own site when he
  says so (the kit's sidebar and rule 3 say it). Names that looked free that day (not checked live, Reddit blocks cloud
  sessions): OldMoneyFinds, QuietLuxuryFinds, OldMoneyOnABudget, GrischFinds. Never a second community after a ban and
  never a second account for votes (both are ban evasion or manipulation in Reddit's rules). `SUBREDDIT` in mailer.py
  stays empty until the community exists and the owner says to add it.
- Pinterest (28 Nov 2026): `scripts/pins.py` (Pinterest pins workflow) queues 6 product pins a day through Postiz, all on
  the board "Fashion FInds" (the six category boards in BOARD_NAMES were never made; `--boards` sorts them once they exist).
  After 8 days (5 Dec 2026): 41 pins live, 1 product view, 0 Buy clicks, 0 saves by others. The owner chose "Fix it and
  keep": the buyers' evening times (2 for Europe, 4 for the US), Oopbuy and its coupons first in the pin text, and no
  watches, logo or monogram pieces, luxury houses' bags and accessories, monogram houses (Louis Vuitton, Gucci, Dior ...)
  in any category, or electronics (`risky()`: Pinterest bans counterfeit goods).
  `--requeue` (the workflow's requeue input) deletes the pins waiting in Postiz and queues them again. Check the numbers
  again late December.
- Prices (since 23 Nov 2026): the Prices workflow (`scripts/prices.py`, twice a day, chains itself) looks every visible
  Weidian find up again (a swapped find: his item) and sets the shown price to the cheapest real variant
  (`price_rule.py`): the 300 most viewed daily, the next 1,700 every 3 days, the rest every 10 days, a find never checked
  at once. A new swap gets its Weidian price within 15 minutes (bake_swaps.py). 1688 and Taobao finds keep their price:
  repsapi.pl gave a price for 1 in 4 1688 listings and no Taobao one (swap-diff log, 4 Dec 2026), too few to trust.
  Until 5 Dec 2026 the writer found only catalogue objects that start with "id", so the checked prices of 431 finds of
  the later imports (his store's among them) were never written; `object_span` now finds any key order (test_price_rule.py).
  A product page is kept per price (site.js `CNY_KEY` in the key of functions/product/[id].js), so a fixed price shows at
  once; before, the page kept the old price until the next catalogue day.
  1688 and Taobao finds stay as they are (owner, 5 Dec 2026: "leave them, all of the finds are going to be wedian only").
- Dark-mode photo tiles: cut-outs sit on #262626. Rules in `functions/_lib/photo_tiles.js` (`CUT_RX`, `TILE_CUT_IDS`,
  `TILE_LIGHT`), mirrored in `index.html` (`pcCut()`).
- QC photos: banked once per find in Supabase storage `products/qc/` by `scripts/qc_bank.py` (nightly). Up to 20 per find
  (owner, 1 Dec 2026: "yes do 20 but make it so that you have to click in on them for all of them to show"; it was 5):
  `MAX_THUMBS` 20, and finds banked from repsapi.pl with fewer while the listing has more are topped up (photos after the
  stored ones, `--repsapi-topup-max` a run). Repeats (2 Dec 2026): the first top-up placed photos by their place in
  repsapi.pl's list, a newer QC run shifted it, so some finds got photos twice (64 in 80 finds) and it stopped at 12
  (`repsapi_qc.photos` limit, now 40). Photos are now told apart by what they show (`qhash()`, a corner-blind 16x16
  difference hash, `NEAR` 20); each find the first top-up touched is read once ("dd:") and stored again from its first
  repeat; a find whose photos were replaced in place gets a higher `ver` in qc_bank.json, carried as `?b=` by
  functions/api/qc.js and chat.js (3 without), and qc_best.py picks its best photo again. Product pages show the first 5 (`QC_SHOW` in pages.js) and a "+N more" tile (`qcThumbs()` keeps 20, it kept 8
  until 2 Dec 2026; `.qcs a[hidden]{display:none}` in ds.css, as `.qcs a{display:block}` beat the hidden attribute);
  the heading then says "Real QC photos (N)". The corner
  badge on QC photos is swapped for our QR code by `scripts/qc_badge.py`. Photo links carry `?b=3` (b=2 until 30 Nov 2026,
  when the bank was tidied). Small photos never show (owner, 30 Nov 2026: "the quality here is terrible"): repsapi.pl has some
  finds only at 256x144, so `qc_bank.py` skips photos with a long side under `MIN_SIDE` (480) and `scripts/qc_tidy.py`
  (QC photo tidy workflow) dropped the 1,502 stored before (427 finds; 274 left with none wait for qualit.ly or Oopbuy).
  Wishifinds shows the bank's photos with the puroclassico.com pill too (owner: "puroclassico.com on both spreadsheets";
  `QC_OWN_BADGE = false` in archive.js, his badge copies in products/qc-wishifinds stay unused). Sources:
  the Oopbuy QC API (`scripts/oopbuy_qc.py`, keys `OOPBUY_APP_ID`, `OOPBUY_AES_KEY`, `OOPBUY_SIGN_SECRET`, waiting for
  Oopbuy), then repsapi.pl (`scripts/repsapi_qc.py`, key `REPSAPI_KEY`, 2,000 a day free; owner's choice 28 Nov 2026;
  its free-plan photos keep their repsapi.pl badge: never painted over, the clean photo is what their Pro plan sells;
  on Pro ($4.99 per 30 days; the owner bought it on 29 Nov 2026, it does not renew by itself: buy again by
  29 Dec 2026; 50,000 lookups a day, 240 a minute, so the workflows run with REPSAPI_PAUSE=0.3 and the nightly QC bank asks
  up to 20,000 finds with an 80-minute budget) the links carry ?c=... and come clean, and `qc_bank.py` stamps our
  "puroclassico.com" pill there, `qc_badge.py` stamp, and stores the earlier repsapi finds again, 400 a run), then qualit.ly (key `QUALITLY_KEY`, 1,000 a month). Options and risks: the report
  "QC photo source options".
- Email (v2, 26 Nov 2026): `scripts/mailer.py` run by `.github/workflows/email.yml` every 15 minutes (welcome series
  W0 to W3, saved-find alerts, weekly picks, win-back, sunset; warm-up caps and stop lines built in). Provider per
  stream: Plunk by default, AhaSend as the switchable backup (`PROVIDER_AUTOMATED`, `PROVIDER_NEWS`). Clicks go through
  our own tracker `functions/e/[[path]].js` and are counted per email and link, not per person (Norwegian and EU rules);
  Plunk's own open and click tracking is ON (owner, 28 Nov 2026, told that per-person tracking needs consent
  under Norwegian and EU rules and chose to turn it on anyway); AhaSend (backup) stays off.
  Webhooks for bounces and complaints: `functions/api/email-hook.js`. Unsubscribe:
  `functions/unsubscribe.js` (GET shows a page, POST unsubscribes, via=undo turns emails back on). Numbers: `scripts/email_stats.py` into the Email
  section of `/stats`. Database: `scripts/email_v2.sql` then `scripts/email_v2_engine.sql`. Research behind it:
  the report "Email lifecycle deliverability and tracking". `newsletter.py`, `welcome.yml` and `newsletter.yml` are
  the old system, kept only for manual test runs.
- Archive import (26 Nov 2026): a reseller's sheet matched by image search to the ORIGINAL 1688 / Taobao listings.
  `scripts/import_archive.py stage <scored.csv>` (local, inputs outside the repo) writes `data/archive_import.json`
  (original listings only; the reseller map stays outside the repo); `.github/workflows/import-archive.yml` makes the
  cut-outs (`scripts/archive_photos.py`, Supabase `products/pc2/<id>-t1.webp`) and adds the finds with `"ar": 1`.
  `ar` = Archive style whatever the brand (`pcStyleMatch`) and ranks right after partner finds (`swapFirst`, `score()`).
  Never put a reseller id or link in the repo.
- Sheet import (27 Nov 2026): the Da Murphy finds sheet (`data/sheet_murphy_list.json`) as NORMAL finds (no `ar`, no
  swap; rugs and room decor under Accessories). `.github/workflows/import-sheet.yml`: `scripts/import_sheet.py stage`
  (Weidian via getItemSkuInfo, Taobao / 1688 from `data/sheet_murphy_details.json`, else "needs details"; one vision
  call names each find), then the Archive's photos and apply with `--set murphy`. Run until the report says `left 0`.
  Photo rule 2 (owner): a photo with a blurred-out logo never goes live; the vision call also sees the listing's gallery
  and description photos to find a clean one (`RULE` in `import_sheet.py`; older staged records are staged again).
- Photo copies (28 Nov 2026): never use Cloudflare image resizing (`/cdn-cgi/image/`): it billed $59.50 in November. Cards,
  rails, search and product pages ask for `/img/r/<400|720>/<key>.webp` (`rsKey()` in index.html, site.js, pcs.js);
  `functions/_middleware.js` (`photoCopy`) fetches them from the Pages projects `pc-photos-400` and `pc-photos-720`
  (branches `photos-400` and `photos-720`, made nightly by `.github/workflows/resize-photos.yml` and
  `scripts/resize_photos.py`) and falls back to the original. Since 1 Dec 2026 each size has a second site,
  `pc-photos-400b` and `pc-photos-720b` (branches `photos-400b`, `photos-720b`), split by key (`half()` in
  resize_photos.py = `rsHalf()` in the middleware, which also tries the first site for a copy that has not moved yet):
  room for 39,000 copies per size. Since 1 Dec 2026 the job also copies the store photos under
  a find (store-gallery.json, mostly his finds), the finds' photos first, at most `CAP` (19,500) files per photo site; a copy
  not made yet is asked again after 10 minutes (`cacheTtlByStatus` in photoCopy). This site may hold only 20,000 files (the account is not on
  a paid zone plan), so the copies must never go on `main`.
- Reseller originals (29 Nov 2026, owner chose "Find the originals"): finds from five Weidian shops that resell other
  sellers' items at a markup were image-searched on Oopbuy (1688) and compared by CLIP. Sure matches moved to the
  original listing: `data/originals.json` (find id: platform, item id, price, similarity) applied by
  `scripts/apply_originals.py` (only the row's platform, itemId, price, usd, seller and variants; the find keeps its id,
  photo, title and stars). Sure = near-identical photo, every pair also checked by eye, the original not dearer and at
  least a fifth of the old price. Partner swaps and finds with stored QC photos stay on their listing (the QC bank goes
  by listing). The shop ids stay out of the repo. Second pass (30 Nov 2026, owner: "Search again on Taobao"): the 661 still
  on a reseller link searched again (Taobao and 1688 tabs), 90 sure matches by the same rules and by eye: 67 on 1688 moved
  (667 in all); 23 on Taobao wait, because the image search gives Taobao's coded item ids, not the numeric ones a link needs.
  Rest of the catalogue (owner, 1 Dec 2026: "yes check them, but remember there are more factors that a product can be good like
  qc photos and material, so cheaper doesnt always mean better"): a find keeps its listing when that listing has more buyer QC
  photos than the original or names a better material, or when the original looks like a lower quality copy; when unsure, keep.
  Third pass (1 Dec 2026, owner: "Move all 160 now"): 160 more moved (827 in all), 14 kept by that rule; the review files and
  shop judgements stay outside the repo.
  QC photos before material (owner, 2 Dec 2026: "qc photos is more imporant than material"): more QC photos on the listing
  now keeps it, more on the original moves it whatever the materials say, and the materials decide only when both have as
  many. The counts come from repsapi.pl: `scripts/qc_counts.py` (QC photo counts workflow) reads data/orig_qc_todo.txt
  and writes data/orig_qc_counts.json (counts only; data/qc_counts.json is the app's slim copy of the QC bank, never write it). Fourth pass (2 Dec 2026, owner: "lets fix this huge issue"): every find
  coded s or r is photo-searched on 1688 and Taobao (4,061 not searched on both before); the rest of r stays last on /partner.
  QC photos move with the find (owner, 2 Dec 2026: "we can use the original link with the qc photos from the reseller link
  since its the same product"): QC photos no longer keep a find on a reseller listing, and stored QC photos no longer
  block a move. apply_originals.py writes the old listing as the row's "qs" ("weidian/<id>"), gen_catalog.py puts it
  in ROWS r[16], and every QC reader takes it first: the app (`p._qcSrc`), site.js (`p.qcSrc`, also for loadQcN), the
  chat's qcPhotos, qc_bank.py (banks the old listing for that find), apply_qc_counts.py, gen_signals.py, qc_best.py,
  drops_common.py, mailer.py, products.json and the example photos of the QC checker and the QC guide (`qcFile()` in
  pages.js, 3 Dec 2026: asked under the listing a find opens now, 5 of the 12 examples had left the row). Only the material rule of 1 Dec 2026 still keeps a find on its listing. Result (2 Dec 2026): 1,545 pairs checked by eye by
  helper agents (one sheet a page: site photo, Weidian listing, 1688 candidate), 736 moved (1,563 in data/originals.json),
  median price now half of before; 450 stay unsure (our photo shows another colour or item than the listing, or two finds
  on one original), 57 kept for the material rule; Taobao matches still wait (coded ids).
- Partner portal `/partner` feel (owner, 1 Dec 2026: "make /partner just a nicer place to be, animation like we have on the
  site, nice skeletons, fast loading times"): tiles use the photo copies (`small()`: /img/r/400, the sheet /img/r/720, the
  original as fallback), every data file and the database pages load at once (`pre()`, `pages()`), skeleton tiles while a
  list loads, keyed rendering (`put()`: unchanged tiles keep their node), new tiles rise in, a pill glides between the tabs,
  the swap sheet rises (a bottom sheet on phones), tiles glide into place after a delete or a swap (`flip()`), more finds
  load on scroll, each tab keeps its scroll place. First tiles in about 1.1 s (was 2.7 to 3.8 s), first-screen photos about
  0.5 MB (was 5.8 MB).
- Partner portal never stuck (owner, 4 Dec 2026: "This page always becomes stuck ... The seller is in China"): the page
  calls the database only through `functions/api/partner-rpc.js` on our domain (supabase.co is slow or blocked in China;
  supabase.co direct is only the fallback when our function itself does not answer). Reads get 3.5 s (6 s without a
  saved copy), then the last good copy at the edge, else approved_swaps from data/link_swaps.json and an empty own list;
  after a failure the database is skipped 45 s. Sign-in falls back to the device's last good answer or its saved code.
  The catalogue loads as its 3 parts (`/catalog.js?p=0..2`, keep in step with CATALOG_PARTS), data files have time
  limits and a second try, the Deleted list is not waited for, and a failed catalogue shows Try again. Test:
  `node scripts/test_partner_rpc.mjs`; live: Playwright with `*.supabase.co` aborted. The same day Supabase itself was
  down for everyone (PostgREST PGRST002, then time-outs).
- Sign-ups while Supabase is down (owner, 4 Dec 2026: "build it"): `otpSend()` in index.html gives Supabase 12 s from
  the browser (the gate card and the sign-in form); on a time-out, network error, 5xx or a Supabase script that did
  not load, `functions/api/signup-backup.js` tries Supabase once more from Cloudflare, else encrypts the sign-up (AES-GCM,
  key from UNSUB_SECRET, in Cloudflare Pages and GitHub alike) and starts the Signup backup workflow
  (signup-backup.yml through GH_DISPATCH_TOKEN), whose `scripts/signup_backup.py` waits for Supabase (5 h a run, starts
  itself again, up to 10 runs) and then sends the same sign-in email. The visitor reads `saved_signup` (10 languages).
  The session's Cloudflare token cannot use KV, R2 or D1, so nothing is stored on Cloudflare; the address is never logged.
- Partner portal `/partner`: All finds hides repeats of the same item (`data/partner_hide.json`: same brand and category,
  CLIP photo similarity 0.97+; swapped and friend-store finds always stay, else the cheapest with a clean photo) and the
  site-wide photo duplicates (data/dupes.json); swapped finds sit at the bottom of its lists. "Your store" = his store's
  items (data/friend_finds.json) plus every swapped find (owner, 29 Nov 2026: "what he swapped is also his store").
  Priority (owner, 29 Nov 2026: "make all finds that are not his store go into priority ... ranked from best to worst to
  add next"): every find the site shows that is not his, plus the niche sheets' finds not on the site
  (data/partner_priority.json and partner_priority2.json), about 9,500. `scripts/rank_priority.py` scores unique 30 (CLIP
  against his finds; for one not on the site also against the site; made locally with find_dupes.py's embeddings),
  sells 15 (owner, 30 Nov 2026, "Yes, add it": how well the find's brand and item type sell in HIS store, from his shop's
  sales export: `python scripts/partner_sells.py <export.xls>` writes data/partner_sells.json, totals only, the export stays
  out of this public repo; run it again when he sends a new export; tiles say "Sells well" at 1.5x his average), demand 20
  (data/stats.json), QC photos 15 (data/qc_bank.json, else repsapi.pl), materials 10 (a Haiku vision call), price against
  the site's going price 10; the same item twice drops down. Sure originals first (owner, 1 Dec 2026: "show the very best
  finds first that we are completely sure have the original link"): the score is multiplied by how sure we are the listing
  is the original seller's (`CONF` in rank_priority.py, codes in data/partner_orig.json: o moved to the original or a 1688
  listing, k kept for more QC photos, c shop checked clean, s some signs, a cheaper copy found, r reseller shop; unknown
  0.75), and finds that are original seller AND have QC photos AND a clean photo come first ("sure": 1; 358 on 1 Dec 2026).
  Finds of reseller shops with no original found (code r) come last of all, in Priority and in All finds (above the
  swapped ones there; owner, 2 Dec 2026: "rank the reseller the lowest on /partner on priority and all finds"; "rs": 1).
  Tiles say "Original seller", "Maybe a reseller" or "Cheaper copy found". His sales (30 Nov 2026): our site's views predict them (items
  with 200+ views sold 53% of the time, items with none 0.5%). Facts in data/partner_priority_facts.json, the
  list in data/partner_priority_ranked.json; `.github/workflows/rank-priority.yml` (nightly 06:41 UTC) fills the missing
  QC and material facts and ranks again. A swap takes a find off Priority at once. Every tile says Swap; a find not on the
  site goes on it only when he swaps it (owner: "Add each when he swaps it"): `.github/workflows/import-queue.yml`
  prepares them (import_sheet.py --set queue: English title, brand, category; archive_photos.py --set queue: clean
  cut-out; /partner shows them from data/partner_queue.json), and the Swaps workflow adds each swapped one
  (import_archive.py apply --set queue; a Taobao photo match without an item id, swap id "q" + 11 hex, becomes his item
  itself). Dead links and every find the site hides (reported.json) leave /partner's lists too, except his store and
  swapped finds. The owner's removals: `data/partner_priority_drop.json` (listing key -> why). Difference (owner, 1 Dec 2026: "a diffrence
  filter in your store ... lowest diffrence, highest diffrence ... and see the diffrence on the product"): Your store tiles of a
  swapped find show the price with a small tag "+Z%" (amber when his price is above the old link's, green below, grey the
  same; owner, 1 Dec 2026: "this looks very bad and is very messy make it look clean") and "Old link ¥X" quietly under
  it; the sort menu (Your store only) has "Smallest difference first" and "Biggest difference first" (the size of the
  difference, up or down; owner: "from smallest to biggest"); a huge difference (an old link under a quarter of his price,
  often a case or a deposit option) shows as it is (owner chose "Show as now"); the old prices come from `scripts/swap_diff.py` (`.github/workflows/swap-diff.yml`, nightly:
  Weidian item API, 1688 and Taobao through repsapi.pl) into data/swap_diff.json. His own finds that never had another link
  have no difference and sort last. Delete (owner, 30 Nov 2026): a trash button on
  every find in All finds and Priority (not his own or swapped finds) takes it off /partner only (the site keeps it); Undo in the
  toast, and the Deleted tab (newest first) has Restore. One shared list: Supabase storage, private bucket `partner`, an object
  `deleted/<find id>` per find (its updated_at = when), through `functions/api/partner-deleted.js` (code checked by partner_whoami). Uniqueness also counts
  his finds of the same brand and item type (weights.js types; owner: "we definitely have the goyard wallet").
  The queue's photos (rule 3): the listing's whole photo set from repsapi.pl Item Lookup (/v1/lookup, Pro), then clean
  buyer QC photos (owner OK, 29 Nov 2026) when no listing photo is clean.
- Priority top 4,000 (owner, 29 Nov 2026: "good photos and titles for the next 2-4k finds on priority ... automatically go
  live on the site once they are swapped"): `data/store_photos_targets.txt` (rank_priority.py rank) drives the store
  photo pipeline (store-photos.yml with ids_file=data/store_photos_targets.txt: name, Serper search, pick; then
  store-photos-audit.yml, which starts from the latest main and saves by merging its checks by find, 2 Dec 2026; budget
  STORE_PHOTOS_TOTAL_USD); `scripts/priority_titles.py` (priority-titles.yml,
  claude-sonnet-5-5, cap 40 USD in all) writes checked titles to data/priority_titles.json. A title goes live when he
  swaps the find; photo sets go live for EVERY find the site shows once the AI check passed them (owner chose "All finds
  right away", 1 Dec 2026): the Swaps workflow (every 15 min: GitHub ran its schedule twice in 24 hours, so since 2 Dec
  2026 it also starts with the Finds carousel, which is started every 15 minutes from outside, like the email jobs; a
  tracked file it changes but does not commit stops its push, so apply_on_swap.py writes apply_catalog_ai.py's report to
  a temp file) runs `scripts/apply_on_swap.py` (title via
  catalog_ai_review.json + apply_catalog_ai.py; photos via `apply_store_photos.py --ids --merge`, additive, only sets
  picked from 29 Nov 2026 on, only sets that change something). All finds (1 Dec 2026, owner: "gather perfect images for
  all finds"): `data/store_photos_all_ids.txt` (his finds first, then the Priority ones not done, then by views) with
  store-photos.yml ids_file=data/store_photos_all_ids.txt in 6 shards; measured 5 Serper credits and about $0.003 of AI
  per find (name, pick, audit). A store photo without cleaned edges never replaces a cleaned cut-out main (homepage rows,
  his fresh mix and the dark tile need one; `clean_cut()` in apply_store_photos.py = photo_tiles.js CUT_RX): it leads the
  angles instead, until an edge-cleaned (-t1) copy of it exists (1 Dec 2026: 918 finds put back that way), except for a
  find hidden for a bad photo (data/photo_hidden.json, not duplicates: `bad_photos()`), whose checked store photo becomes
  the main and brings it back (owner, 1 Dec 2026: "make every single item have extremly good photos"; its 2,425 such finds
  were added to the end of data/store_photos_all_ids.txt). Never run
  apply_store_photos.py without --merge again: the partner's 20-23 Nov sets have later cut-outs (-t1/-e1) it would undo.
  Serper credits: the Serper balance workflow (serper-balance.yml) prints what is left. They ran out on 30 Nov 2026
  (231 targets searched empty, marked "no usable candidates"; they are searched again after a top-up): Serper then answers
  HTTP 400 "Not enough credits", which stops the collector, and a batch that finishes no find stops the chain. Each shard's
  sets are in data/store_photos/<k>-of-6/ (the audit and apply_on_swap read every shard); the chain starts the audit itself.
- Subcategories (28 Nov 2026): `functions/_lib/subcats.js` maps each category's item types (`weights.js itemTypeOf`) to
  subcategories (12+ finds); chips on the category hubs and in the app (`?sub=`), hubs at `/category/<cat>/<sub>`.
  `index.html` gets a copy through `scripts/sync_weights.py` (run it after editing the table). Nothing is stored per find.
- SEO tables (28 Nov 2026): agent spreadsheets open with "Best <agent> finds by category" and brand hubs with "Best <brand>
  reps by item type" (`agentBestHtml`, `brandBestHtml` in `functions/_lib/pages.js`, homepage-row quality bar), plus
  "Sizing <brand> reps" for 13 brands (`BRAND_SIZING` in `content3.js`). Shipping tables (`shipping_lines.js`) were read
  from the KakoBuy, Sugargoo and Oopbuy estimators for ten countries on 28 Nov 2026; read them again every few weeks.
  Change log: `data/seo_changes.md`.
- Archive Finds is Lu1s_10 since 3 Dec 2026, later that day (owner: "Rebrand archive finds ... make it customized for this
  guy": Luis, TikTok @luis9_k; he chose "USFans only, his code", the name "Lu1s_10", his sunset TikTok photo, "Keep the
  green look"; not picked: his TikToks on the homepage, style-first changes). archive.js: `CREATOR` (site
  "Lu1s_10", icons img/archive/luis-*, og-luis.jpg), `ONLY_AGENT = "usfans"`, `ARCHIVE_CODES = { VKZFJG: "RUTSSN" }` (his
  code from his Beacons link), `LINKS_PAGE = true` (/links, his link in bio: owner asked "make a /links" the same day; his follower and like counts come from
  archive-tiktok.yml, every 4 hours, @luis9_k). The one-agent texts follow `ONE`/`ONE_NAME` and
  `ONE_REG` (sign-up link and offer per agent; USFans: "40% off shipping 3 times and new-user coupons", no coupon amount
  because his Beacons and his TikTok bio name different ones). archive_mailer.py follows ONLY_AGENT and ARCHIVE_CODES
  (`AGENT_INFO`); its email copy is a draft the owner reads. No USFans spreadsheet page exists, so other agents' pages go
  home. Where the lines below differ, this one wins.
- History, before Lu1s_10 the same evening (the line above is the current state): Archive Finds was NEUTRAL from 11:11 UTC on 3 Dec 2026 (owner: "rebrand archivefinds to a neutral archive finds website that has nothing
  to do with wishifinds or any tiktoks"; he chose "Ours, Oopbuy default", "Remove Discord and /links", "Keep the green look"):
  `CREATOR = null` (name Archive Finds, its monogram icons), `ARCHIVE_CODES = {}` and `ONLY_AGENT = null` (every agent, Oopbuy
  first, our codes), `COUPONS = []`, no Discord (`noDiscord()` runs on it, unsubscribe pages say "reply to any email"),
  /links goes to the homepage, the "From the videos" group is "Seasonal edits", the SEO copy says Oopbuy and ¥3,500, the
  emails (archive_mailer.py) open finds on Oopbuy with LHQC0OS8O, the TikTok job runs by hand only. Members keep their
  accounts. The notes below on Wishifinds are its history; where they differ, this line won until Lu1s_10. Its SEO words follow the site's agent and offer since 5 Dec 2026 (`ARCH_AGENT` in archive.js, `{agent}`, `{a}` and `{offer}` in archive_seo_copy.js): on Lu1s_10 they had said a USFans sign-up gets Oopbuy's ¥3,500.
- Archive Finds (28 Nov 2026): a second site on the same deployment, for the owner's friend (his main TikTok @wishifinds;
  until 29 Nov 2026 it was built around his second account, @archivefinds10).
  Name Wishifinds (owner, 29 Nov 2026: "make the site go more with his main account ... use its profile picture"; chose the
  name Wishifinds everywhere, keep the green look, no video row, his profile photo as the icon): `CREATOR.site` and
  `SITE_NAME` in archive.js name the header, titles, footer, app manifest, his SEO pages and structured data, the sign-in
  email, his list emails (archive_mailer.py reads it) and his QC badges; `ICONS` are img/archive/wishi-*.png and og-wishi.jpg
  (new file names, as /img/* is cached 30 days). The domain stays archive-finds.com. Sentences on his pages that point at
  Puro's tools and guides go out in `deTools()` (sweep of 29 Nov 2026).
  Everything is in `functions/_lib/archive.js`; the middleware switches it on by host (www.archive-finds.com, and
  archive.manifest-bq9.pages.dev, the preview of the `archive` branch: `git push -f origin HEAD:archive` to update it).
  Every find, his style first (owner 28 Nov 2026; `ARCH_ALL`, `archiveKeep`: old money and 2000s brands get the `ar` mark on his
  host; the friend's store finds still lead), his own look, not ours (bottle green #052419, cream #F1DFC1, Playfair Display, last
  words of titles in italic like his covers, film grain, square corners, arch category frames, open cards), his TikTok profile and video tiles on his homepage, no chat, and none of the
  owner's own pages (guides, how to order, tools, about redirect to his homepage). Accounts and email of his own: see below.
  `CREATOR = null` makes it a general Archive Finds site. KakoBuy only (`ONLY_AGENT`), with his code `wishi`
  (`ARCHIVE_CODES`, his sign-up link ikako.vip/r/wishi). His real TikToks, follower and like counts:
  `scripts/archive_tiktok.py` (@wishifinds; the site ignores a tiktok.json of another handle) every 4 hours (`.github/workflows/archive-tiktok.yml`, TikTok's public creator embed),
  covers copied to Supabase `products/archive/tt/`, the list in `products/archive/tiktok.json` (no deploy needed). Every page but his homepage has a canonical to
  www.puroclassico.com. Change `ARCH_VER` after editing (it keys his cached scripts). Images in `img/archive/`.
  His /stats (28 Nov 2026): `archive-stats.html` at www.archive-finds.com/stats, numbers from `data/archive_stats.json`
  (`scripts/archive_stats.py` in the stats workflow); the "Sign-ups and members" board at its top is live
  (`functions/api/archive-signups.js`: counts only, never an address, 60 s at the edge, owner 29 Nov 2026). His visits and clicks (Buy, sign-up button, Discord button, copied codes)
  go to their own tables `archive_visits` and `archive_clicks` (`scripts/archive_stats.sql`), never into Puro Classico's.
  Counted strictly (owner, 3 Dec 2026, chose "Real use only", "One Buy per find", "Live now", "Recount where possible";
  nothing about it in the site's words): his track.js (`trackPatch` in archive.js, test_archive_track.mjs) sends a visit
  only after real input (a tap, a wheel turn or a key) and 3 seconds on screen, with `u: 1` (visit.js drops his beacons
  without it), counts a Buy on the same find once a visit, and checks in for Live now every 30 s only within a minute of
  real input (/api/archive-live counts 2 minutes); archive_stats.py counts visits with 3+ active seconds and drops a Buy
  click on the same find, country and source within 30 minutes of the last one (`strict_clicks`, old rows too).
  His SEO pages (29 Nov 2026, owner chose "his own pages"): about 48 pages only his site has, with their OWN canonical
  (every other page of his points at Puro): style hubs (/old-money-outfits, /quiet-luxury, /2000s-fashion ...), old money
  and 2000s pieces, brand edits, his video series (/autumn-wishlist, /winter-fits ...), budget edits (the /edits page and its header link were removed, owner 29 Nov 2026: /edits redirects home). Filters in
  `functions/_lib/archive_seo.js` (PAGES), words in `archive_seo_copy.js`, rendered with pages.js `hub()`. His
  /sitemap.xml lists them; his homepage has his own about block, FAQ and structured data (his TikTok, Discord); his footer lists
  the style and video edits; his /llms.txt is his own. IndexNow: `scripts/indexnow.py archive` (Mondays in indexnow.yml).
  They target searches Puro's pages do not ("old money outfits", not "old money reps"), so the sites do not compete.
  Links to pages his site has not got (Puro's guides, tools, about, the other agents' spreadsheets) are taken out of his
  HTML (`dropDeadLinks` in archive.js, 29 Nov 2026); keep the hidden `#foot-count` (the app's render() writes it). The
  daily Site health check covers his site too.
- Archive Finds accounts and email (29 Nov 2026, owner: "a complete email system and account system"): his OWN list,
  never Puro's. The app's sign-up card, account menu, stars and saved finds on his host write `archive_members` and
  `archive_saves` (`appAccounts()` in archive.js rewrites his /app.js; `scripts/archive_accounts.sql`). Sign-in: a 6-digit
  code from his domain (`functions/api/archive-auth.js`: Supabase admin generate_link, sent with his Plunk project), Google
  only with `ARCHIVE_GOOGLE=1`. It switches itself on once `ARCHIVE_PLUNK_API_KEY` (Cloudflare Pages) and his tables exist
  (`archAccounts()`); `?afxacct=1` previews it. Email: `scripts/archive_mailer.py` runs Puro's engine (`mailer.py`, table
  map `T`) on his tables with his templates (W0 his codes, W1 how to order on KakoBuy, W2 old money edit, W3 picked for
  you, weekly edit on Thursdays, saved-find alerts, win-back), `.github/workflows/archive-email.yml` every 15 minutes,
  secret `ARCHIVE_PLUNK_API_KEY`. Unsubscribe, /e/ tracker and the Plunk webhook pick the list by host (`dbFor()` in
  `_lib/email.js`; his unsubscribe key is HMAC of "archive:" + id). Suppression is shared. Puro Classico's one-off
  emails never go to his list (`M.stream_best` is switched off in archive_mailer.py, 2 Dec 2026: the best sellers email of
  1 to 22 Dec would have gone out with Puro Classico's header and codes). His /stats shows members
  and email. Email copy to his members is a draft the owner reviews (`archive_mailer.py preview DIR`).
  Sign-up flow (owner, 29 Nov 2026: "the same as on puroclassico.com ... tailored to this store"): with his accounts on, the
  sign-up card opens like Puro's (after a find is opened, or on the next page) and then the same tour, patched by
  `tourPatch()` in archive.js: KakoBuy in "how ordering works" and no video, his KakoBuy sign-up with his codes in place
  of the agent chooser. His /app.js address carries `&av=ARCH_VER` (Cloudflare keeps /app.js a day by its address), and a
  missing page (404) gets his rewrite too.
  His link in bio (owner, 29 Nov 2026, in place of beacons.ai/wishifinds): www.archive-finds.com/links (`archLinksPage` in
  archive.js: photo, TikTok numbers, spreadsheet, Discord and KakoBuy buttons, codes with copy; noindex; counts on his /stats).
  Test link (owner, 29 Nov 2026): www.archive-finds.com/?preview=visitor starts this browser over as a new visitor (onboarding
  marks cleared, not saved finds or the account); the card then opens on the first find opened, even when signed in. Until
  29 Nov 2026 the card never opened on his site: archHead's pattern did not match, so the head marked it as seen.
- Year in titles (1 Dec 2026): templates keep saying 2026; `yearRoll()` in site.js moves that year in our own titles,
  descriptions, h1, breadcrumbs and page structured data to the coming year from 26 December, every year. A find's own
  title (product pages pass `roll: false`, e.g. "World Cup 2026" jerseys) and dates ("9 November 2026") stay.
- Closed Weidian shops (1 Dec 2026, owner chose "Hide them"): Weidian's item API still answers for a closed shop's listings,
  but buyers can't order them; the item page redirects to h5.weidian.com/decoration/chain/close.html. The weekly Link check
  (`scripts/check_links.py` `shop_state()`, two answers must agree) puts them in `closed` and `dead` of data/link_health.json,
  so everything that hides dead finds hides them; they come back when the shop opens again. His store's and swapped finds
  never go into `closed`. 257 were found by the original sellers check of 1 Dec 2026.
- Stats: `/stats` (`stats.html`, data from the stats workflow), visits through `/api/visit`. Public (owner, 2 Dec 2026:
  "puroclassico.com/stats public"; it was behind a code for a few hours that day). The numbers files (data/dashboard.json,
  data/email_stats.json) are public in this repo and under /data/ too.
  Automated browsers (navigator.webdriver: our Playwright checks) are not counted (track.js v8, 29 Nov 2026).
- Creator links (29 Nov 2026, paying TikTok creators per result): `functions/_lib/creators.js` (code, name, landing page,
  start day). `/r/<code>` opens the landing page (Grishism: the homepage) with `src=<code>` and the 30-day `pc_ref` cookie
  (owner kept 30 days), so visits (site_visits.source), Buy clicks (buy_clicks.ref) and sign-ups (profiles.referred_by)
  count for them. Live numbers, counts only, shareable: `/c/<code>` (`functions/c/[code].js`, `/api/creator`).
  Short links (2 Dec 2026): puroclassico.com/<code> goes to /r/<code> for every code in creators.js (the middleware, Puro
  Classico only), so puroclassico.com/waldo counts too (Waldo added that day; no TikTok handle yet).
- Wishifinds speed (29 Nov 2026): his pages and data are kept 30 minutes at the edge (`archCachedPage` before route(),
  key ARCH_VER + PRODUCT_TPL; never /api/, /e/, /go/, /r/ or /unsubscribe), the photo copies (/img/r/) work on his host
  (`cdnOf` in index.html, `prod` in pcs.js), and his app script preload carries the same address as the script.
- Preview the sign-up flow as a new visitor: `/?preview=signup`.
- Haul Helper, the browser extension (v1.4, 1 Dec 2026): source in `extensions/haul-helper/` (README there), install page
  /extension (extension.html), privacy /extension/privacy (extension/privacy.html), zip /extension/haul-helper-v1.4.zip, all
  in STATIC_HTML. Its agents and codes copy the site's (AGENTS, AGENT_REFS). Owner, 1 Dec 2026 ("dont make it branded on
  puroclassico ... a way more apple like design ... simple and premium"): a neutral look of its own (not the site's design
  system), the site's name nowhere in the extension, no new-user offer and no invite code on show ("dont mention our agent
  links": the codes are only inside the links), short settings with the rest under Advanced. One small grey line about
  invite codes stays in the popup and settings: the Chrome Web Store demands it. The owner publishes it in the
  Chrome Web Store (publisher name and email are public: keep them non-personal); then the store button goes back.
  QC photos of a swapped find (owner, 1 Dec 2026: "use the sites old links for qc pictures ... its the same products"): the
  extension asks /api/qc by the listing of the page it is on, which for a swapped find is the partner's item, while the
  photos are banked under the find's own listing. qc.js `findsFor()` answers such a listing with the find's own photos
  and adds `find_id`, which the extension uses for its link to the find's page (no link on the site changed).
  Live lookups (owner, 1 Dec 2026: QC photos for items not on the site, every result saved, "3k cap and measures for it
  not to be abused"): the extension's lookups carry `&live=1`; for an item nothing is stored for, qc.js `live()` asks
  repsapi.pl once, copies up to 5 photos (1080 px, 480+ on the long side) to Supabase `products/qc-x/` with a record
  `<storefront>-<id>.json`, and answers from there ever after (an item without photos is asked again after 14 days).
  3,000 lookups a day in all (`QC_LIVE_CAP` in Cloudflare Pages overrides, 0 = off), 50 a day and 8 a minute per network
  address (a scrambled value, an IPv6 /64 counts as one), extension only (its `x-haul-helper` header, no web page, no
  bots); the counter is Supabase `qc_lookup_take` (scripts/qc_live.sql, table qc_lookup_use: the 'all' rows are the
  lookups used per day). Needs `REPSAPI_KEY` in Cloudflare Pages (owner adds it) and the SQL; until then it answers as
  before. Storage: about 0.4 MB per item with photos. The site's pages and the nightly QC bank never use qc-x.
  Test: `node scripts/qc_live_test.mjs`. Both are in place and it is on (1 Dec 2026).
  Their mark (owner, 1 Dec 2026: the photos that show up should carry our mark in the corner; 3 Dec 2026, asked whether
  the QR badge or the text: "i want 'puroclassico.com' only"): the small "puroclassico.com" pill (`qc_badge.py stamp()`,
  as on the site's clean QC photos), never the QR badge. The lookup stores the photos clean (a Cloudflare function cannot
  draw on a photo) and leaves a note `qc-x/todo/<storefront>-<id>`; `scripts/qc_x_badge.py` (qc-x-badge.yml, riding on
  the Finds carousel every 15 minutes, as GitHub runs this repo's schedules about once a day) puts the pill on, marks
  the record (`mark: "pill"`, `b`), and the photo links then carry `?b=<b>`. `--redo` fetched the items that had got the
  QR badge on 1 to 3 Dec clean again.
  Logo (owner picked "A Viewfinder", blue): camera corners around a check (tools/icons.js). Welcome page (owner: "make it
  look way nicer"): a hero, a small drawn picture of an item page, three step cards. The link to the item's page shows
  only when the site has one (`find_id`, or photos from the site's bank).
- Audit of 30 Nov 2026 (speed, SEO, design, money; reports were given in chat): product pages ask /api/qc by the find's own
  listing (`p.qcSrc`, set in site.js for swapped finds) with &cached=1; chat.js loads only on desktop through the
  `pc-chat-boot` loader (index.html, site.js, static pages; archive.js strips it); also.json loads only on demand; first-time
  visitors get USD at once (head script); Oopbuy first in copy, footers and agent lists (AGENT_ORDER, `byAgentOrder`).
- Claude API calls: Claude Haiku 5.5 and Sonnet 5.5 think by default and the thinking counts toward max_tokens, so a
  short answer can come back empty (stop_reason max_tokens). For short JSON answers use `think_off()` (Haiku: thinking
  disabled; Sonnet 5.5: `between_tools`, it rejects disabled), as in `scripts/archive_photos.py` (29 Nov 2026).
