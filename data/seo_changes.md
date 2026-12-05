# SEO changes

Every SEO change to the site, newest first: what changed, why, which URLs, and how to undo it. The checks behind the
decisions: data/seo_ranks.json (Google positions and the index check of 22 Nov 2026, scripts/seo_ranks.py),
data/seo_ranks_markets.json (the spreadsheet searches in ten countries, 23 Nov 2026), data/seo_ranks_best.json (the
searches of the model pages added on 23 Nov 2026, checked before they existed) and data/seo_page_clicks.json (buy clicks
per page by visit source and country, buy clicks per find, site searches; scripts/seo_page_clicks.py).

## 5 Dec 2026: sitemap without pages 2+, Search Console data, weekly SEO round

- What: /sitemap-pages.xml lists page 1 of every list only: the pages 2+ of brand, category, marketplace and /new lists
  left it (542 of 1,016 addresses; 474 remain). The pages stay on the site with their own titles and are linked from
  page 1. New: scripts/gsc.py and the Search Console workflow (data/seo_gsc.json, waits for the owner's GSC_KEY secret),
  docs/SEO.md (the playbook) and a weekly SEO round.
- Why: in the 60 days before, all pages 2+ together brought 10 Buy clicks from Google (data/seo_page_clicks.json; the
  29 main pages 18,425, the brand hubs 3,915), and about a quarter of those checked were in Google's index. A sitemap is
  the list of pages we ask Google to index first; half of it was pages Google did not want.
- Undo: put back the `more()` lines in sitemapPages() (functions/_lib/pages.js, git history of 5 Dec 2026).

## 30 Nov 2026: Oopbuy coupon code guide (Oopbuy is the default agent)

- What: a new guide /guides/oopbuy-coupon-code ("Oopbuy coupon code (¥3,500 in coupons)": invite code LHQC0OS8O, how to
  claim, what the coupons cover, FAQ with structured data). /guides/agent-coupons lists Oopbuy first ("our #1 pick") and
  its FAQ names Oopbuy and MyCNBox as the biggest bundles. /oopbuy-spreadsheet has the current offer (read on Oopbuy's
  sign-up page on 30 Nov 2026: ¥3,500 bonus coupon bundle, shipping coupon up to 30% off; it said 15% on 23 Nov), the code,
  a link to the guide and a "Claim your Oopbuy new-user coupons" button (the button now shows on every agent page with a
  sign-up offer: Oopbuy, MyCNBox, KakoBuy). The guides index lists the new guide under Agents and coupons.
- Later the same day: /cnfans-spreadsheet and the agent comparison tables give Oopbuy's offer as read on 30 Nov 2026
  ("¥3,500 coupon bundle and up to 30% off shipping"); the notes "Oopbuy's offer was read again on 23 Nov 2026" are gone.
- Why: the owner's Oopbuy deal pays per active user; people search "oopbuy coupon code" and "oopbuy invite code".
- Undo: remove "oopbuy-coupon-code" from GUIDES3 in functions/_lib/content3.js and its links (COUPON_GUIDE in pages.js).

## 28 Nov 2026: best finds tables, brand sizing, shipping for ten countries (SEO report, bigger items)

- What: (1) every agent spreadsheet (/mycnbox, /kakobuy, /oopbuy, /lovegobuy, /sugargoo, /hipobuy-spreadsheet) opens
  its About block with "Best <agent> finds by category, <month>": one row per category, a top pick and a cheaper pick,
  each with price, QC photos and a direct buy link for that agent. Same bar as the homepage rows (clean cut-out, photo
  score under 0.3, sane price, QC photos, 5+ views in 30 days); the k-th agent takes the k-th of the top 6, so the six
  tables differ. (2) Every brand hub with 6+ finds opens with "Best <brand> reps by item type" (or a top 5 list for a
  one-type brand like Golden Goose), and 13 brands (Arc'teryx, Golden Goose, Essentials, Rick Owens, Ralph Lauren,
  Moncler, Maison Margiela, Acne Studios, Stone Island, Chrome Hearts, Lululemon, CP Company, The North Face) get a
  "Sizing <brand> reps" section (BRAND_SIZING in content3.js). (3) KakoBuy, Sugargoo and Oopbuy shipping estimators
  read again for ten countries (US, UK, Germany, Sweden, Denmark, Poland, Netherlands, Czechia, Canada, Australia), one
  row per country with the cheapest and fastest line; the best shopping agent guide's table follows. (4)
  CollectionPage dateModified is the later of the link check and the catalogue update. (5) Counts 11,500+ everywhere
  (bake_counts.py; the Reports cron had not run since the Murphy import).
- Why: the SEO report of 28 Nov 2026: "kakobuy spreadsheet" 32,000 impressions at position 8.3, "best <brand> reps"
  searches at 6 to 8, Europe outside the UK brings more clicks than the US.
- Check: Search Console in 2 to 3 weeks, same queries ("kakobuy spreadsheet", "sugargoo spreadsheet", "oopbuy
  spreadsheet", "best golden goose reps", "best ralph lauren reps", "arcteryx reps").
- IndexNow: data/indexnow_2026-11-28.txt (124 URLs, answered 200).
- Undo: pages.js agentBestHtml / brandBestHtml (the first entries of the agent and brand hubSpec about lists), BRAND_SIZING,
  shipping_lines.js (git history has the 23 Nov 2026 rows). Commits 4bc11725, 21ed53ff, d695e9e9.

## 26 Nov 2026: /hipobuy-spreadsheet

- What: a sixth agent spreadsheet, /hipobuy-spreadsheet, built like /sugargoo-spreadsheet: the app with the Buy buttons
  locked to Hipobuy, title "Hipobuy Spreadsheet 2026: 10,600+ Finds | Puro Classico", its own description, about
  sections, FAQ (and FAQPage data) from Hipobuy's help pages read on 26 Nov 2026 (sources in content.js AGENT_INTRO),
  canonical to itself, in sitemap-pages.xml and llms.txt. Hipobuy also joined the agents side by side on
  /guides/best-shopping-agent (no shipping column: its estimator was not read), the QC finder's agent table, the CNFans
  page's agent table, the footer's Spreadsheets column, the "Other agents" row of the other agent spreadsheets and the
  agent lists in /guides/how-to-buy-from-weidian and /guides/what-is-a-rep-spreadsheet. No Hipobuy brand or style pages (AGENT_BRAND_AGENTS is
  unchanged); /hipobuy-spreadsheet/<brand> gets the usual 301 to the brand hub.
- Why: the r/mulebuyfinds community moved to Hipobuy after Mulebuy shut down, and "hipobuy spreadsheet" had no page of ours.
- Undo: content.js AGENT_INTRO.hipobuy and the best-shopping-agent compare list; pages.js AGENT_URL, AGENT_QC,
  AGENT_FACTS, the CNFans ALT rows and the agent hub pattern in hubSpec; _middleware.js agent pages 2+ pattern; site.js
  footer; content.js and content3.js agent lists; llms.txt. PRODUCT_TPL w128.

## 25 Nov 2026: QC photos back on 78 product pages, and the QC bank's order and pace

- What: 78 finds whose QC photos were already in our storage (products/qc/, stored 27 Oct to 3 Nov 2026) but missing from
  data/qc_bank.json are back in the bank (found with read-only checks of the public files; no qualit.ly lookup), so their
  product pages show the photos in the HTML again and signals.js marks them (QC_BANKED 100 to 178). 73 of them are
  indexable. The bank had lost them when the repository was started again on 18 Nov from an older copy.
- The bank job (scripts/qc_bank.py) now looks up, after the swapped finds' old listings, the finds whose product page is in
  the live product sitemap and not hidden, most viewed first (942 of the next 1,000 lookups; 1,086 such finds have no
  banked photos yet, 629 of them viewed in the last 30 days), then the rest. On the free plan a run makes at most 120
  lookups (--per-run), and the share kept for visitors is the part of --reserve (150) for the days left until the quota
  resets, so the month's quota is spread over the daily runs and the end of the month leaves little unused. qualit.ly
  showed 20 lookups left for November on 25 Nov: none are spent before the reset.
- Undo: data/qc_bank.json (the 78 entries checked 2026-10-27 to 2026-11-03 that came back today), functions/_lib/signals.js
  (scripts/gen_signals.py rewrites it from the bank), scripts/qc_bank.py (indexable_ids, hidden_ids, the sort key, keep
  and cap). PRODUCT_TPL w118.

## 25 Nov 2026: brand pages count the finds a visitor can see

- What: brand hubs, their pages 2 and up, the agent x brand pages, the /brands index, the "All N <brand> reps" links on
  product and model pages and the brand chips on the agent spreadsheets count and list only visible finds (not hidden
  after reports or the photo check, listing not gone), as the app's listing does. brandFacts() in pages.js filters with
  shown() and is worked out again when the hidden set changes; product pages now read the hidden set too.
- Why: the owner's call on the open point of 23 Nov. Titles said "Arc'teryx Reps Spreadsheet 2026: 47 Finds" over a
  listing of 9; 104 of 110 brands counted hidden finds (Corteiz 611 for 435 shown, Adidas 748 for 617).
- Sitemap: brand pages 2 and up follow the visible count, so pages past the new last page left sitemap-pages.xml (47
  brands have fewer pages); those URLs now 301 to the brand page (rescue() in the middleware). Lastmod of a brand page
  comes from its visible finds. Canonicals are unchanged (pages 2 and up point at themselves).
- Undo: brandFacts back to `ix.byBrand.get(b) || []` (and the hidden-set check), the hubSpec brand and agent x brand
  counts, the sitemap's `more("/brand/" ...)` and listFor, renderBrands, the product and model page links,
  functions/product/[id].js setHidden. PRODUCT_TPL w117.

## 25 Nov 2026: guide layout v12, guide titles, agents compared, agent FAQs, hub boilerplate

The audit behind it (crawl of all 1,028 sitemap pages and 150 product pages, Search Console 6 months to 22 Nov 2026, mobile
Core Web Vitals in the lab, the top results for the head terms): the scratchpad file seo_audit.md of that session.

- Guide layout (all 18 guides, renderGuide in pages.js, "guide layout v12" in ds.css): a hero with the lead, reading time,
  "Open the spreadsheet" plus one tool or page that fits the guide, and three catalogue facts; from 1024px a side column
  that stays in view ("On this page" with the section being read marked, and a spreadsheet card); below 1024px "On this
  page" folds into one row and the product page's bar carries the spreadsheet button once the hero button is off screen
  (gone again at the closing panel); the guide's 8 finds moved from the end of the page into the text (a swipeable row on
  phones); "How we check this guide"; a closing panel with the spreadsheet button; related guides as cards. Wide tables
  scroll in their own box with the first column held. Article data gains image, mainEntityOfPage and inLanguage, and
  og:type is "article" on guides. The guides index got the same buttons and facts.
- Titles and descriptions where Search Console showed impressions but few clicks: how-to-qc (7,900 impressions, 0.3%),
  how-to-buy-from-weidian (6,000, 0.6%), best-shopping-agent (5,000, 1.0%), kakobuy-vs-mycnbox (711, 1.8%), sizing (494,
  1.6%), rep-glossary (338, 0.6%).
- QC guide: "Real QC photos, and what to check in them", three sets of banked buyer QC photos (sneakers, a polo, a belt)
  with what to check in each (content.js qcEx, pages.js qcExamples). People searching "qc photos", "qc pics" and "qc
  pictures" land on this guide and want to see QC photos.
- Best shopping agent and KakoBuy vs MyCNBox: the agents side by side (fee, per-parcel charge, warehouse check, free storage,
  new-user offer) and the cheapest 1 kg line per country from shipping_lines.js (pages.js AGENT_FACTS, agentCompare). Same
  facts and dates as the agent spreadsheets; nothing ranked. The KakoBuy vs MyCNBox table had no facts and an unsourced
  "community" row.
- Agent spreadsheets (MyCNBox, KakoBuy, Oopbuy, LoveGoBuy, Sugargoo): up to five more questions each, the ones the pages
  above ours answer (what it is, free, official, how often updated, shipping prices from the agent's estimator), and an
  "<agent> guides" link list (coupon code, KakoBuy vs MyCNBox, best agent, QC guide). Titles unchanged.
- Hubs: the homepage's "agent-neutral rep finds spreadsheet" block (about 290 words and 4 questions) is no longer repeated
  on every hub (hubApp in the middleware); each hub keeps its own About block.
- Counts: a page is only kept in the edge cache when the hidden finds were read (reported.js reportedOk), and a failed read
  is tried again on the next request. The crawl found /mycnbox-spreadsheet saying 1,938 finds with QC photos while the
  other agents said 1,267.
- Descriptions over 160 characters shortened: /tools/size-estimator, /tools/parcel-tracker, /cnfans-spreadsheet,
  /how-to-order, /about. The product pages and the rep spreadsheet guide said "1:47 video"; the video is 56 seconds.
- PRODUCT_TPL w112, DS_VER 39 (the static pages were on ?v=23).
- Later the same day: /spreadsheet gets its own CollectionPage (it carried the homepage's, with the FAQ of a block it hides)
  and is in sitemap-pages.xml (1aee8576); the agent spreadsheets say "Updated <day>" in the subtitle and open their About
  block with the agent and MyCNBox side by side (0c1553f0); the sizing, shipping lines and glossary guides show finds of
  their own kind instead of the same 8 (b86ad639); the MyCNBox review shows the day it was revised (24 Nov) and the MyCNBox
  spreadsheet description fits in 160 characters. All changed URLs went to IndexNow (data/indexnow_2026-11-25.txt).
- Measured after (lab, mobile, slow 4G, 4x CPU): guides LCP 1.3 to 2.0 s (text), CLS 0 to 0.005; a same-machine A/B of the
  old and new guide templates gave +60 to +130 ms LCP, the larger HTML and stylesheet (about 4 KB more once compressed).
  JSON-LD of 1,090 live pages: all parse, every FAQ question is visible on its page, breadcrumbs run 1..n.
- Undo: the renderGuide block and the "guide layout v12" CSS block; the title, desc, updated, qcEx and compare fields in
  content.js, content2.js and content3.js; agentFaqMore and agentGuides in hubSpec; the section#seo rule in hubApp;
  reportedOk in reported.js and keep() in the middleware.

## 23 Nov 2026: the Chrome Hearts "jewellery" page is named for what it lists

- What: /best/chrome-hearts-jewelry is now "Best Chrome Hearts Cross Reps" (title, h1, intro and QC checklist). The URL stays.
- Why: its pattern matches "cross", so 62 of its 75 listings are cross-print clothing, not jewellery, while the page ranks
  for "chrome hearts reps" (5th UK, 9th US on 23 Nov). The owner chose to rename it to match rather than cut it to about 10
  jewellery finds.
- Undo: functions/_lib/content3.js, the "chrome-hearts-jewelry" entries in MODELS3 and MODEL_TERM.

## 23 Nov 2026: the spreadsheet searches, 34 model pages, agent shipping lines

The baseline, taken before these changes (Serper, 467 credits): data/seo_ranks_markets.json has the 16 spreadsheet searches
in the US, UK, Germany, Sweden, Poland, Canada, Norway, the Netherlands, Denmark and Australia (the ten countries with the
most buy clicks), looked up to the top 30; data/seo_ranks_best.json has one search per new model page in the US and UK.
What it showed: the rep spreadsheet guide is 2nd to 6th for "rep spreadsheet" in all ten countries and 2nd to 6th for "reps
spreadsheet" in five, and the homepage is in none; the guide (not /taobao-spreadsheet) is 8th to 14th for "taobao
spreadsheet"; /mycnbox-spreadsheet is 4th for "mycnbox spreadsheet" in eight countries but not in the US or UK top 30; page 8
of the 1688 list (which no longer exists) is 7th to 11th for "1688 spreadsheet"; we are in no top 30 for "weidian
spreadsheet", "finds spreadsheet", "oopbuy spreadsheet", "lovegobuy spreadsheet", "cnfans spreadsheet" or "qc spreadsheet".
Google buy clicks come from many countries (data/seo_page_clicks.json "google_countries_by_page"): /kakobuy-spreadsheet
most from Denmark, the US, the UK, Poland and the Netherlands, /sugargoo-spreadsheet from Czechia, Sweden and the UK. What
ranks above us: Reddit threads, sites named after the search (kakobuyspreadsheet.gg, sugargoo.net, taobao-spreadsheet.net,
cnfan-sheet.com, 1688links.net), finders with an FAQ and live QC data (rep.tools, finderqc.com, goodsqc.com) and, for
"weidian spreadsheet", weidian.com shops. Most say "updated daily" and "2026" and hold far fewer finds than we do; what they
have that we lack is links from elsewhere (the link drafts for the owner are a separate file, not on the site).

- Real counts: the Weidian, Taobao, 1688, QC, agent and agent x QC/budget spreadsheets count only the finds a visitor can
  see (not hidden after reports or the photo check, listing not gone): "Weidian Spreadsheet 2026: 10,280 Rep Finds" where it
  said 13,770, Taobao 229 (was 460), 1688 179 (was 370), QC 1,273 (was 1,969). Their pages 2 and up and the sitemap list
  the same finds, so /weidian-spreadsheet/173 to /229, /1688-spreadsheet/4 to /7 and some Taobao pages now 301 to page 1
  (rescue() in the middleware). The site-wide QC count (homepage tile, guides) comes from the same bake as the finds count:
  "1,300+" where server pages said "1,900+". Code: shown() and setHidden() in site.js (the middleware hands over the hidden
  set from data/reported.json), findShown in pages.js, QC_PLUS in site.js.
- Rep spreadsheet, reps spreadsheet, fashion reps spreadsheet, finds spreadsheet: one page, /guides/what-is-a-rep-spreadsheet,
  the page Google already shows. Title "Rep Spreadsheet 2026: 10,600+ Finds and How to Use One", h1 "Rep spreadsheet: 10,600+
  finds and how to use one", a description with the finds and QC counts. It now opens with the spreadsheet itself: its 8 most
  popular finds with buy buttons, the counts by category (visible finds), the finds added in the last 7 days, and links to
  every spreadsheet by agent, marketplace and style with those words as the link text. Its lead says "rep spreadsheet (or
  finds spreadsheet)" and where spreadsheets started (FashionReps, Discord). The homepage title is left as it is
  (it carries the brand searches); its footer link "Rep spreadsheet" still goes to the homepage.
- Taobao, 1688 and Weidian spreadsheets: the rep spreadsheet guide links each with its name as the link text, and the
  how-to-buy guides' button says "Open the Weidian spreadsheet: N finds" (was "See all N Weidian finds"). Each marketplace
  spreadsheet gets "New <marketplace> finds this week" (how many were added in 7 days, the 8 newest).
- Agent spreadsheets (KakoBuy, Sugargoo, Oopbuy): "<agent> shipping lines and prices", a table of the three cheapest lines
  and the fastest one to the US, UK, Germany and Sweden for a 1 kg parcel (branded clothing where the estimator asks for a
  goods type; KakoBuy's was given none), read from each agent's own estimator on 23 Nov 2026 (functions/_lib/shipping_lines.js says how; read them again before relying on the prices for more
  than a few weeks). MyCNBox's estimator needs an account, so its page shows the figures MyCNBox publishes on its homepage
  (12.5 days dispatch to delivery, 99.5% delivered, real parcel samples with their lines, warehouse times for 16 to 22 Nov).
  LoveGoBuy's site sits behind a browser check, so its page has no table. All five get "New finds this week" with a link that
  opens each new find on that agent. The titles of the agent pages are unchanged (they bring most of the Google buy clicks).
- Oopbuy's new-user offer corrected to what Oopbuy showed on 23 Nov 2026: a ¥3,500 bundle plus 15% off shipping (the
  copy of 9 Nov said a 30% off coupon). Code: content.js AGENT_INTRO.oopbuy and agentBrandCopy.
- QC spreadsheet: the page for "qc spreadsheet". Title "QC Spreadsheet 2026: N Finds With Buyer QC Photos", h1 "QC
  Spreadsheet: Finds With Buyer QC Photos", breadcrumb and footer link "QC spreadsheet", and an About block with its finds by
  category and the QC checklist for each item type.
- QC finder (/tools/qc-checker, for "qc finder" and "qc photos reps"): two sections under How It Works: what each agent's
  warehouse check covers (from the agents' help centres, the same facts as their spreadsheets) and the 12 finds with the
  most buyer QC photos on record, linked to their QC photos. toolShell (site.js) takes the new `extra`.
- CNFans spreadsheet: says what happened, with dates (the daily site check found a maintenance page until 16 Nov 2026 and
  cnfans.com has not loaded since 18 Nov 2026), compares the five agents that open every find (QC check, free storage,
  new-user offer, from their spreadsheets' sources) and explains old links. The footer links it. scripts/health_check.py now
  reports OK while cnfans.com does not load and warns when it loads again. The Pandabuy alternatives guide got one sentence
  on the same dates.
- 34 new model pages, /best/<model> (functions/_lib/content5.js): puffer-jacket, gilet, windbreaker, bomber-jacket,
  ralph-lauren-jacket, moncler-windbreaker, louis-vuitton-clothing, chrome-hearts-jacket, zip-hoodie, quarter-zip, cardigan,
  lacoste-sweatshirt, cp-company-hoodie, essentials-crewneck-tracksuit, dior-oblique, tracksuit, rick-owens-pants,
  chrome-hearts-jeans, carhartt-pants, jorts, ralph-lauren-shorts, swim-shorts, designer-loafers, hermes-shoes,
  balenciaga-boots, bape-bapesta, travis-scott, nike-nocta, beanie, cap, scarf, wallet-cardholder, designer-belts,
  designer-socks. Chosen from the site searches made 5+ times in 3+ hours in 30 days (puffer 80 searches, belt 117, beanie 49,
  cap 40, quarter zip 18, nocta 30 ...), the views and buy clicks of the finds each would list (puffer jackets 2,182 buy
  clicks in 60 days, zip hoodies 1,287) and Google results with rep threads and spreadsheets in the top 9 (Serper, 23 Nov).
  Built only with 12+ visible finds and 2+ marked as having buyer QC photos; they list only visible finds. Left out: Gucci GG
  clothing and Balenciaga jeans (one find with QC photos each), Margiela numbers and Hermès ties (hardly any rep results), a
  second Golden Goose page (mostly Super-Stars). The Moncler page is named for windbreakers because "moncler jacket rep"
  already finds /best/moncler-puffer. Google's own suggestions leave out rep searches, so they could not be used.
- Linking the model pages: product pages of their finds (the earlier pages keep first claim), brand pages (a cross-brand
  page only on the brands with the most finds on it), category hubs ("Best reps by model", new), the /best index, the
  homepage's "Best reps by model" row (puffer jackets, zip hoodies, tracksuits, quarter-zips) and sitemap-pages.xml. Every
  model page's "More models" list now shows related models (same category or brand) instead of the same first 14.
- Speed: the marketplace facts are kept per hidden set (platFacts), so sitemap-pages.xml builds in about 1 s instead of 3.
- PRODUCT_TPL w97 and w98. URLs: /guides/what-is-a-rep-spreadsheet, /weidian-spreadsheet, /taobao-spreadsheet, /1688-spreadsheet,
  /qc-spreadsheet, /cnfans-spreadsheet, /mycnbox-spreadsheet, /kakobuy-spreadsheet, /oopbuy-spreadsheet,
  /sugargoo-spreadsheet, /lovegobuy-spreadsheet, /tools/qc-checker, /best, the 34 /best pages, /category/*, /brand/* (model
  links), the guides how-to-buy-from-weidian, -taobao and -1688 and pandabuy-alternatives. All of them, and the 66 list
  pages that now redirect, were sent to IndexNow (data/indexnow_2026-11-23.txt, scripts/indexnow.py list).
- Undo: functions/_lib/content5.js out of MODELS in pages.js (the pages go, their URLs 301 to their brand by rescue());
  shipping_lines.js and the shipAbout/freshAbout calls in hubSpec; findShown back to plain lists in platFacts, hubList,
  the agent and QC counts; QC_PLUS back to plusOf(P...); the guide's title, h1, desc and body in content3.js and the stats
  block in renderGuide; CNFANS and the CNFans spec; the QC spec and qcFinderExtra; the footer links in site.js and index.html.
- Left as it is, for the owner: /best/chrome-hearts-jewelry matches "cross" in clothing titles, so 62 of its 75 listings are
  jeans, hoodies and tees. Fixing the pattern leaves about 10 jewellery finds, and the page ranks for "chrome hearts reps"
  (5th UK, 9th US), so it needs a decision. Brand pages still count hidden finds in their titles ("Moncler Reps Spreadsheet
  2026: 367 Finds" where the app shows fewer); the same shown() would fix them, but that changes about 200 ranking titles.

## 23 Nov 2026: the sign-up card waits for the second page view

- What: the sign-up card (the gate in index.html) no longer opens over the first page a visitor sees. It opens on the
  second page view: a later page load (counted in localStorage "pc.views") or a move inside the app on the first page (a
  find opened, another section, a search, the back button). Everything else about it is unchanged (once per browser).
- Why: the owner's call on the open point below. Google counts a card that covers the page on a phone visitor's first view
  as an intrusive pop-up. The first page now stays clean, and the Google sign-in files load later on first visits too.
- Undo: index.html, the end of the "entry auth gate" block: put back `setTimeout(check,700);` in place of the pc.views lines.

## 22 Nov 2026: owner pages for the big searches, product pages, About page

- QC finder: /tools/qc-checker is now the page for "qc finder" searches (title "QC Finder: Real Buyer QC Photos for Any Rep
  Link", h1, description, the name in the tools lists and footers) with a 5-question FAQ and FAQPage data. The pages that
  rank for "qc finder" are tools that find QC photos for a link, which is what this page does. /qc-spreadsheet became the
  "QC Photos Spreadsheet" (title, h1, breadcrumb, links to it) so the two stop competing; neither ranked in the top 30 for
  either search (data/seo_ranks.json). The link converter got a 4-question FAQ for "link converter" searches.
- Rep spreadsheet: the footers on every page now link the homepage as "Rep spreadsheet" (it had only "Finds" and "Home"),
  and the QC photos spreadsheet joined the footer list.
- Product pages: a "What to check in the QC photos" list for each find (the model's own checklist when the find is on a
  best model page, otherwise its category's), a link to its marketplace spreadsheet ("Weidian spreadsheet") in Details,
  and alt text on the extra photo thumbnails. PRODUCT_TPL w86.
- About page: /about (who runs the site under the brand name, how finds are checked, how the site is paid for, contact),
  with AboutPage data, in the sitemap and both footers. The homepage Organization data lists the Discord as well as TikTok.
- Undo: functions/_lib/pages.js (TOOL_SEO, TOOL_FAQ, TOOL_H1, the /qc-spreadsheet spec, CAT_QC and qcCheck, renderAbout,
  the Marketplace line, storeThumbs alt), functions/_lib/site.js (footer, TOOL_LINKS), functions/_middleware.js (the /about
  route), index.html (footer links, sameAs). Commit 18d65837.

## 22 Nov 2026: 86 agent copies of brand pages point at the brand page

- What: 86 of the 170 agent x brand pages (for example /lovegobuy-spreadsheet/adidas, /mycnbox-spreadsheet/moncler) now
  have a canonical to /brand/<brand> and left sitemap-pages.xml. The other 84, which Google visitors buy from, keep their
  own canonical. The 25 agent x style pages (old money, grisch, shoes, QC, budget) are unchanged. List and rule:
  functions/_lib/seo_canon.js.
- Why: each lists the same finds as its brand page with 65 to 67% of the same text. None of the 86 had a buy click from a
  Google visitor in 60 days (data/seo_page_clicks.json) or a Google position in data/seo_ranks.json, while the kept 84 had
  3,250 Google buy clicks between them. The canonical gathers their signals on the brand page.
- URLs: the 86 paths in functions/_lib/seo_canon.js.
- Undo: empty AGENT_BRAND_CANON in functions/_lib/seo_canon.js (pages, canonicals and sitemap go back as they were).
  Commit e6852ce3.

## 22 Nov 2026: pages 2 and up of every list get their own title and description

- What: page N of a brand, category, Weidian/Taobao/1688, old money, new finds or best model list now has a title like
  "Weidian Spreadsheet, Page 124: Nike, Adidas, New Balance" and a description made from its own finds (their brands or
  item types, prices, QC photos). Page 1 and every canonical are unchanged (pages 2+ were already canonical to themselves).
- Why: page N had page 1's title plus ": Page N" and a near copy of its description. Google showed some of them in place of
  page 1 (page 8 of the 1688 spreadsheet for "1688 spreadsheet", page 2 of Acne Studios for "acne studios reps"). The list's
  own words stay first in the title, so the page 2 that ranks for "acne studios reps" keeps them.
- URLs: /brand/<brand>/<n>, /category/<cat>/<n>, /weidian-spreadsheet/<n>, /taobao-spreadsheet/<n>, /1688-spreadsheet/<n>,
  /old-money/<n>, /new/<n>, /best/<model>/<n> (n of 2 and up).
- Undo: functions/_lib/pages.js, hub(): put back `fitTitle(n > 1 ? title.replace(...": Page N") : title)` and the old
  `Page ${n}: ${desc}` description, and drop pageNMeta() and the `key` arguments. Commit a2ac4199.

## 22 Nov 2026: the rep spreadsheet guide says what it is

- What: /guides/what-is-a-rep-spreadsheet is titled "Rep Spreadsheet 2026: What It Is and How to Use One" (was "Rep
  Spreadsheet 2026: 9,000+ Finds, 2,000+ With QC Photos") with a description to match.
- Why: the old title read like the homepage, so the two pages competed for "rep spreadsheet". The guide ranks 3rd for
  "what is a rep spreadsheet" and 4th for "reps spreadsheet 2026", so "Rep Spreadsheet 2026" stays first in the title.
- Undo: functions/_lib/content3.js, GUIDES3["what-is-a-rep-spreadsheet"].title and .desc. Commit a2ac4199.

## 22 Nov 2026: hubs and the homepage load two heavy files later

- What: /data/also.json (related finds, about 500 KB over the wire) loads on the visitor's first tap, key press or scroll,
  when For you is picked, or when a find opens, instead of on every page view once the page is idle (also.js, now
  /also.js?v=2). Google's sign-in script, button and font (about 210 KB) load once the page has finished loading and the
  browser is idle, or at once when the visitor touches the sign-up card, instead of the moment the card opens (index.html).
  The similar finds row is drawn again when the related finds arrive after a find has opened.
- Why: both loaded on every phone visit while the page itself was still loading. Measured with Playwright (Pixel 5
  profile, 150 ms round trip, 1.6 Mbps, 4x CPU slowdown, empty cache, median of 3): the Weidian hub fully loaded in
  10.9 s instead of 11.9 s and moved 2,135 KB instead of 2,637 KB; the homepage 7.3 s instead of 11.0 s and 1,801 KB
  instead of 2,386 KB. The main content showed at about 2.4 s before and after (both files already came after it).
  The first version still started Google's script when the card opened under a resting mouse pointer (pointerover);
  the second commit listens to real touches, clicks, keys and mouse moves only. Commits cdfa2555 and 2d9eabb0.
- Undo: also.js: put back the idle loader at the end of the file (requestIdleCallback after "load") and /also.js?v=1;
  index.html: in the sign-in block call load() in go() for the gate again and drop whenLoaded().

## Decided and left as it is (22 Nov 2026)

- Pages 2 and up stay in sitemap-pages.xml: they now have titles and descriptions of their own, and one of them ranks
  (/brand/acne-studios/2, 5th for "acne studios reps" in the US). Their canonicals point at themselves.
- Product pages keep ItemPage data, not Product with Offer: Google's shopping policies exclude these listings.
- IndexNow: every sitemap URL was sent on 22 Nov 2026 (workflow run "IndexNow", mode all) and the 86 agent pages that now
  point at their brand page were sent separately.
- The sign-up card: decided 23 Nov 2026 (owner), it waits for the second page view (see above).

## 4 Dec 2026: QC guide and QC checker stop competing; agent titles name QC photos

- What: /guides/how-to-qc opens with a QC finder box (a link or a product, sent to /tools/qc-checker?u=). The QC checker is
  titled "QC Checker: Free QC Photo Finder for Weidian, Taobao, 1688" (was "QC Photos: Free QC Finder for Weidian, Taobao
  and 1688"). Agent spreadsheets are titled "<Agent> Spreadsheet 2026: N Finds and QC Photos" (was "N Finds | Puro Classico").
- Why: Search Console, 28 Sep to 2 Dec 2026: the guide had 11,840 impressions at 0.29% clicks, mostly "qc photos", "qc
  checker", "qc check" (about 9,000 a quarter), while the tool had 5 impressions: both titles began "QC Photos", so Google
  showed the guide to people who want the tool. Now the tool's title leads with "QC Checker" and the guide hands them the
  finder at once. The KakoBuy spreadsheet (41,749 impressions, position 7.7, 5.8%) already had the date, FAQ, finds on top
  and sitewide links; the title is the one on-page lever left (the brand name added nothing: 7% of clicks are brand searches).
- Undo: functions/_lib/pages.js: the `path === "/guides/how-to-qc"` branch of heroCta, TOOL_SEO["qc-checker"].title and the
  agent hub `title:` line (comments there give the old text).
