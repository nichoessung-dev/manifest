# SEO playbook

How our sites get found on Google, what we measure, and the weekly SEO round. Written 5 Dec 2026 (owner chose a weekly
round, Search Console data, trimming weak pages and this playbook). Read CLAUDE.md first; its owner decisions win over
anything here. Every change goes in `data/seo_changes.md` (newest first: what, why, which URLs, how to undo).

## 1. The sites and what each wants from Google

| Site | Pages it wants indexed | Canonicals |
|---|---|---|
| www.puroclassico.com | everything in /sitemap.xml: page 1 of every hub, guides, tools, /best, agent and marketplace spreadsheets, finds (`indexable()`) | its own |
| www.thehaulhelper.com (Haul Helper, key `repsheet`) | its homepage and /extension | every other page points at www.puroclassico.com |
| www.oldmoneysheet.com (Bob Grisch, key `bob`, own build) | his own pages and finds (`ownSitemap`) | its own (`own: true`) |
| www.archive-finds.com (Lu1s_10) | his homepage and about 48 style, piece and edit pages (archive_seo.js) | those pages their own, the rest www.puroclassico.com |

The sites must not compete for the same search. A niche site targets searches Puro Classico's pages do not ("old money
outfits", not "old money reps"). Giving Haul Helper pages of its own (now canonical to Puro) is the owner's decision:
ask, with the numbers, before changing canonicals.

## 2. Data (all public in this repo, aggregates only)

| File | What | Refresh |
|---|---|---|
| data/seo_gsc.json | Search Console per property: 28 days vs the 28 before, by page, query, page+query, country, device; index state of a rotating sample of sitemap addresses (`index` per page kind) | Search Console workflow (gsc.yml), Mondays and by hand. Needs the GSC_KEY secret (section 5) |
| data/seo_page_clicks.json | Buy clicks per page by visit source (google, ai, direct ...), Google product page views per find, 60 days | SEO page clicks workflow, by hand |
| data/seo_ranks.json and _best, _markets | Google positions via Serper for data/seo_keywords*.json, US and UK, plus an index estimate | SEO ranks workflow, by hand. Costs Serper credits (shared with the photo jobs): budget 300 or less, ask before more |
| /stats on each site | visits, first pages, sources, Buy clicks | every 3 hours |

Search Console is the truth for clicks, impressions and positions. Serper positions are one look from one place.
Buy clicks per page (seo_page_clicks.json) say which pages earn money, which matters more than clicks.

## 3. The weekly SEO round

A scheduled task starts a fresh session every Monday (see "Owner plans" in CLAUDE.md for its id). One round:

1. Refresh: run the Search Console and SEO page clicks workflows
   (`gh api -X POST repos/nichoessung-dev/manifest/actions/workflows/<file>/dispatches -f ref=main`), wait for both,
   `git pull`. Without GSC_KEY, work from seo_page_clicks.json and say the key is still missing.
2. Read the numbers per site: clicks, impressions and position against the 28 days before. Name the 3 biggest moves
   (pages and queries that gained or lost the most clicks) before changing anything.
3. Pick at most 5 changes, the ones with the most evidence and money behind them:
   - Page 2 chances: a page with 100+ impressions at position 5 to 20. Make the page the best answer for its top
     queries: title and h1 with the query's words, a first paragraph that answers it, an FAQ answering the real
     questions, internal links from the hubs with the query's words.
   - Low click rate: position 1 to 6 and a click rate under half of what that position usually gets (about 1: 25%,
     2: 15%, 3: 10%, 4 to 6: 5%). Rewrite the title and description; never a title Google would cut (`fitTitle`).
   - Missing page: a query with 200+ impressions a month where Google shows a page that does not match it (a brand
     query landing on the homepage). Add the page only if we have the finds for it (8+), and link it from the hubs.
   - Two of our pages for one query (both in page+query): pick the one that earns more Buy clicks, point the other's
     links and words elsewhere (or a canonical when they are the same list).
   - Not indexed: a page kind under half indexed in `index`. Look at a few with URL Inspection's states: "Crawled,
     currently not indexed" means too thin or too alike (improve or leave it out of the sitemap); "Discovered" means
     links (link it from page 1 hubs); "Duplicate, Google chose different canonical" means fix the canonical or merge.
   - Weak pages: a sitemap kind with almost no impressions and no Buy clicks for 8 weeks leaves the sitemap first (5 Dec
     2026: pages 2+, 542 addresses, 10 Google Buy clicks in 60 days). Deleting or noindexing pages is the owner's call.
4. Change one thing per page per round and do not touch it again for 4 weeks, so its effect can be read. Log the date.
5. Ship as CLAUDE.md says: tests, version bumps (PRODUCT_TPL, NICHE_VER, ARCH_VER), push, wait_live, look at the live
   page; for Bob's site `scripts/site_build.py bob --push` too. Ping IndexNow for changed addresses
   (`python scripts/indexnow.py` on main, `python scripts/indexnow.py site HOST` for a niche site).
6. Check the crawl of the niche sites when their pages changed: `node scripts/niche_crawl.mjs <key> <address>`.
7. Report to the owner in a few lines: the numbers (clicks and Buy clicks from Google, this period against the last),
   what changed and why, what is waiting for him. A choice that is his goes in the report as a question.

## 4. Rules

- Honest pages only: no cloaking (Google and visitors see the same page), no doorway pages, no fake reviews or ratings,
  no hidden text, no bought links, no auto-written pages without finds behind them. Structured data only for what the
  page shows.
- Copy rules of CLAUDE.md: no "replica", "fake" or "1:1"; sentence case; no em or en dashes; short, calm words.
- Titles name the year through `yearRoll()`, never by hand. Counts come from the catalogue, never typed.
- A site's own pages show only that site's finds (niche_crawl.mjs must end clean).
- The homepage layout and the other owner decisions in CLAUDE.md stay.
- Outreach (Reddit, partner sites, emails to other people) is drafted for the owner to read and send; never sent by us.

## 5. Search Console key (owner, once)

1. console.cloud.google.com: a project (any name), APIs and services, enable "Google Search Console API".
2. IAM and admin, Service accounts, create one (no roles), Keys, Add key, JSON. A file downloads.
3. Search Console, each property (www.puroclassico.com, www.thehaulhelper.com, www.oldmoneysheet.com,
   www.archive-finds.com), Settings, Users and permissions, Add user: the service account's email, Restricted is enough.
4. GitHub, the manifest repo, Settings, Secrets and variables, Actions, New secret: name GSC_KEY, value the whole JSON
   file. Never paste the key in a chat.
5. Run the Search Console workflow once; its log lists the properties it can see.
