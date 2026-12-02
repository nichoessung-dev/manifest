// Second batch of "best X rep" model pages and guides (2026-09-30). Merged into MODELS / GUIDES in pages.js.

export const MODELS3 = [
  { slug: "corteiz-tracksuits", name: "Corteiz tracksuits & hoodies", rx: "corteiz.*(tracksuit|track|hoodie|jogger)", intro: "Corteiz tracksuits, hoodies and joggers, the Alcatraz logo pieces are the most-wanted drops from the London label.", qc: ["Alcatraz logo size, print or embroidery quality", "fabric weight (it should feel heavy, not thin)", "cuffs, drawcords and the neck tag"] },
  { slug: "trapstar-jacket", name: "Trapstar jackets", rx: "trapstar.*(jacket|puffer|irongate|windbreaker|shooters)", intro: "Trapstar Irongate puffers, Shooters windbreakers and jackets, the London streetwear staple.", qc: ["Irongate T logo shape and badge placement", "puffer fill and loft", "zips, poppers and inner tags"] },
  { slug: "trapstar-tracksuit", name: "Trapstar tracksuits & hoodies", rx: "trapstar.*(tracksuit|track|hoodie)", intro: "Trapstar tracksuits and hoodies with chenille, embroidered or printed logos.", qc: ["chenille or embroidery density", "logo spelling and spacing", "fabric weight and the fit of the joggers"] },
  { slug: "stone-island-hoodie", name: "Stone Island hoodies & sweatshirts", rx: "stone island.*(hoodie|sweat|crewneck)", intro: "Stone Island hoodies and crewnecks with the compass badge on the left sleeve.", qc: ["compass badge stitching and the two buttons", "badge colours and the back of the badge", "garment-dye colour evenness"] },
  { slug: "hellstar-hoodie", name: "Hellstar hoodies", rx: "hellstar.*(hoodie|sweat|zip)", intro: "Hellstar hoodies and zips with bold puff and screen prints.", qc: ["print sharpness and puff height", "colour accuracy against retail photos", "fabric weight and the cropped boxy fit"] },
  { slug: "broken-planet-hoodie", name: "Broken Planet hoodies & pants", rx: "broken planet.*(hoodie|sweat|zip|pant)", intro: "Broken Planet Market hoodies and sweatpants with puff-print graphics.", qc: ["puff print height and texture", "wash or dye colour", "graphic spelling and placement"] },
  { slug: "syna-world-tracksuit", name: "Syna World tracksuits", rx: "syna.*(tracksuit|track|hoodie|jogger|short)", intro: "Syna World tracksuits, hoodies and shorts from Central Cee's label.", qc: ["Syna logo embroidery or print", "colour accuracy", "fabric weight and the jogger fit"] },
  { slug: "stussy-hoodie", name: "Stüssy hoodies", rx: "st[uü]ssy.*(hoodie|sweat|zip)", intro: "Stüssy hoodies and zips with the signature script logo.", qc: ["script logo shape (compare letter by letter)", "print or embroidery quality", "neck tag and fabric weight"] },
  { slug: "gallery-dept-jeans", name: "Gallery Dept. jeans", rx: "gallery dept.*(jean|flare|denim|pant)", intro: "Gallery Dept. flared and painted jeans, each designed to look hand-finished.", qc: ["paint splatter placement and colour", "the flare shape and length", "back patch and hardware"] },
  { slug: "amiri-jeans", name: "Amiri jeans", rx: "amiri.*(jean|denim)", intro: "Amiri MX1 and distressed jeans with leather or bandana panels.", qc: ["distressing and panel placement", "hardware engraving", "the slim, stacked fit"] },
  { slug: "purple-brand-jeans", name: "Purple Brand jeans", rx: "purple brand.*(jean|denim)", intro: "Purple Brand skinny jeans with waxed, painted or distressed finishes.", qc: ["wash and coating finish", "the back patch and tags", "fit through the thigh and leg opening"] },
  // 23 Nov 2026 (owner): renamed to what it lists. The pattern matches "cross", so most of its finds are cross-print
  // clothing, not jewellery; the slug stays (the page ranks for "chrome hearts reps").
  { slug: "chrome-hearts-jewelry", name: "Chrome Hearts cross pieces and jewellery", rx: "chrome hearts.*(ring|necklace|bracelet|chain|cross|pendant|earring)", intro: "Chrome Hearts cross pieces: cross-print tees, hoodies and long sleeves, plus rings, chains and bracelets in the gothic sterling-silver style.", qc: ["the cross print or embroidery: shape, size and placement", "depth and sharpness of the engraving on silver pieces", "clasps, stamped markings and the neck tag"] },
  { slug: "cartier-bracelet", name: "Cartier bracelets & rings", rx: "cartier.*(love|juste|bracelet|ring)", intro: "Cartier Love and Juste un Clou style bracelets and rings.", qc: ["screw motif spacing and depth", "colour of the gold or rose-gold finish", "engraving on the inside"] },
  { slug: "rolex-watches", name: "Rolex watches", rx: "rolex(?!.*clock)", intro: "Submariner, Datejust, Daytona and GMT-Master styles. Watches have the widest quality range of anything on the spreadsheet, so read QC photos closely.", qc: ["dial printing, date magnification and indices alignment", "bezel alignment and insert colour", "bracelet finish and the clasp engraving"] },
  { slug: "goyard-wallet-bag", name: "Goyard wallets & bags", rx: "goyard", intro: "Goyard card holders, wallets, totes and the Saint Louis bag with the chevron canvas.", qc: ["chevron pattern alignment across seams", "painted canvas colour", "edge paint and stitching"] },
  { slug: "louis-vuitton-bags", name: "Louis Vuitton bags & wallets", rx: "louis vuitton.*(bag|keepall|wallet|pouch|backpack|tote|duffle|messenger)", intro: "Keepalls, pouches, wallets and messengers in monogram and Damier canvas.", qc: ["monogram alignment and symmetry at the seams", "heat stamp font and spacing", "stitch count and edge paint on the handles"] },
  { slug: "lv-gucci-hermes-belts", name: "Designer belts (LV, Gucci, Hermès)", rx: "(louis vuitton|gucci|herm[eè]s).*belt", intro: "Designer belts: the LV Initiales, Gucci GG and Hermès H buckle.", qc: ["buckle shape, weight and plating", "leather or canvas quality", "the stamping on the back of the strap"] },
  { slug: "designer-sunglasses", name: "Designer sunglasses", rx: "sunglass", intro: "Sunglasses from Cartier, Tom Ford, Saint Laurent, Balenciaga and more.", qc: ["logo engraving on the temples", "hinge quality and frame symmetry", "lens tint and any lens etching"] },
  { slug: "football-shirts", name: "Football shirts", rx: "football jersey|(manchester|real madrid|barcelona|psg|paris saint|chelsea|arsenal|liverpool|juventus|ac milan|inter milan|bayern|dortmund|brazil|argentina|portugal|england|france|germany|italy|spain|netherlands).*(jersey|kit|shirt)", intro: "Club and national-team football shirts, home and away.", qc: ["crest and sponsor logo quality (heat-pressed or stitched)", "fabric texture (fan vs player version)", "name and number printing if customised"] },
  { slug: "asics-sneakers", name: "Asics sneakers", rx: "asics.*(sneaker|shoe|gel|kayano|running|trainer)", intro: "Asics Gel runners, the retro-tech trainers that became an everyday favourite.", qc: ["the stripe shape and placement", "mesh and overlay quality", "sole shape and the size tag"] },
  { slug: "gucci-ace", name: "Gucci Ace sneakers", rx: "gucci.*(ace|sneaker|trainer)", intro: "The Gucci Ace leather sneaker with the web stripe, plus other Gucci trainers.", qc: ["web stripe colours and stitching", "embroidered bee or motif", "leather quality and toe shape"] },
  { slug: "yeezy-slide", name: "Yeezy Slides & Foam Runners", rx: "yeezy.*(slide|foam)", intro: "Yeezy Slides and Foam Runners in every colourway.", qc: ["foam colour and texture", "the sole pattern and the footbed text", "sizing (Slides run small)"] },
  { slug: "ugg-boots", name: "UGG boots", rx: "\\bugg\\b", intro: "UGG Classic and Tasman styles in suede with a sheepskin-style lining.", qc: ["lining thickness", "suede colour and texture", "heel label and the sole logo"] },
  { slug: "hermes-oran-sandals", name: "Hermès Oran sandals", rx: "herm[eè]s.*(oran|sandal|chypre|slipper|slide)", intro: "The Hermès Oran sandal with the H cut-out, plus Chypre and other Hermès sandals.", qc: ["the H cut-out shape and edge finish", "leather colour and grain", "footbed stamping"] },
  { slug: "lacoste-polo", name: "Lacoste polo shirts", rx: "lacoste.*polo", intro: "The classic Lacoste piqué polo with the crocodile patch, an old-money staple.", qc: ["crocodile patch detail and placement", "piqué texture", "collar shape and the placket buttons"] },
  { slug: "ralph-lauren-quarter-zip", name: "Ralph Lauren quarter-zips", rx: "ralph lauren.*(quarter|1/4|half.?zip)", intro: "Ralph Lauren quarter-zip and half-zip knits, the easiest old-money layer.", qc: ["pony embroidery detail", "knit texture and weight", "zip pull and collar shape"] },
  { slug: "moncler-gilet", name: "Moncler gilets", rx: "moncler.*(gilet|vest)", intro: "Moncler down gilets, the lighter alternative to the puffer.", qc: ["fill and loft", "logo patch on the chest", "zip, snaps and inner tags"] },
  { slug: "essentials-tee", name: "Fear of God Essentials tees", rx: "essentials.*(tee|t-shirt)", intro: "Essentials tees with the rubber or printed ESSENTIALS logo.", qc: ["logo font and spacing", "fabric weight and the boxy fit", "neck tag and seams"] },
  { slug: "essentials-sweatpants", name: "Fear of God Essentials sweatpants & shorts", rx: "essentials.*(sweatpant|jogger|pant|short)", intro: "Essentials sweatpants and shorts, the matching half of the hoodie set.", qc: ["logo placement on the leg", "fleece weight", "cuffs and drawcord tips"] },
  { slug: "represent-hoodie", name: "Represent hoodies", rx: "represent.*(hoodie|sweat|tee)", intro: "Represent hoodies and tees from the Manchester label.", qc: ["print or embroidery quality", "the heavyweight fabric", "fit and neck tag"] },
  { slug: "palm-angels-tracksuit", name: "Palm Angels tracksuits", rx: "palm angels.*(track|hoodie|pant)", intro: "Palm Angels track jackets and pants with the side stripes.", qc: ["side stripe width and placement", "logo text and font", "zip and cuff quality"] },
  { slug: "off-white-hoodie", name: "Off-White hoodies & tees", rx: "off.?white.*(hoodie|tee|t-shirt|sweat)", intro: "Off-White hoodies and tees with the diagonal arrows and quoted text.", qc: ["arrow print alignment", "text font and spacing", "fabric weight"] },
  { slug: "supreme-box-logo", name: "Supreme Box Logo", rx: "supreme.*(box logo|bogo)", intro: "The Supreme Box Logo tee and hoodie, the most recognisable streetwear logo.", qc: ["box logo letter spacing and the 'e' shape", "embroidery or print quality", "neck tag"] },
  { slug: "cp-company-jacket", name: "C.P. Company jackets", rx: "c\\.?p\\.? company.*(jacket|overshirt|coat|shell)", intro: "C.P. Company goggle jackets and overshirts with the lens detail.", qc: ["goggle lens placement and clarity", "fabric texture", "badge and inner tags"] },
  { slug: "rick-owens-sneakers", name: "Rick Owens sneakers", rx: "rick owens.*(ramones|geobasket|sneaker|boot|shoe|dunk)", intro: "Rick Owens Ramones, Geobaskets and boots.", qc: ["sole shape and thickness", "leather or canvas quality", "the pentagram and tongue details"] },
  { slug: "celine-bag", name: "Celine bags", rx: "celine.*(bag|triomphe|wallet)", intro: "Celine Triomphe bags and wallets.", qc: ["Triomphe hardware shape and finish", "canvas or leather quality", "stitching and edge paint"] },
];

export const GUIDES3 = {
  "what-is-a-rep-spreadsheet": {
    // 22 Nov 2026 (SEO check): the title read like the homepage ("9,000+ Finds, 2,000+ With QC Photos"), so Google showed this
    // guide for "rep spreadsheet" in place of the spreadsheet itself. It keeps "Rep Spreadsheet 2026" first (it ranks for
    // "reps spreadsheet 2026" and "what is a rep spreadsheet") and now says what the page is: the explainer.
    // 23 Nov 2026 (SEO pass): Google picked this page for "rep spreadsheet" and "reps spreadsheet" anyway, 2nd to 6th in all
    // ten countries checked (data/seo_ranks_markets.json), while the homepage is in none. So it is the page for those searches:
    // the explainer plus the spreadsheet itself, with its most viewed finds, new finds, counts and every spreadsheet linked
    // (renderGuide in pages.js). Its title says both. The numbers follow the catalogue (liveCopy in site.js).
    // 26 Nov 2026 (Search Console, 6 months: 14,946 impressions at 4.1%; "rep spreadsheet" 3,724 at 5.4%, position 7.3): "Best"
    // and "checked weekly" answer why to click this result over an old Google Sheet; the description leads with what you can do.
    // 28 Nov 2026 (Search Console, 3 months: the "rep spreadsheet" searches, about 9,100 impressions at positions 7 to 10,
    // split between this guide and the homepage): one page per search. The homepage is the page for "rep spreadsheet"; this
    // guide answers "what is a rep spreadsheet" and how to use one (title, h1, description), and its first paragraph links
    // to the homepage as "rep spreadsheet". Links elsewhere that say "rep spreadsheet" go to the homepage; links to this
    // guide say "What is a rep spreadsheet?" or "How to use one".
    title: "What Is a Rep Spreadsheet? How to Use One in 2026",
    desc: "What a rep spreadsheet is and how to use one: browse the finds, check QC photos and buy through a shopping agent. Plus what makes a good one.",
    h1: "What is a rep spreadsheet? How to use one",
    updated: "2026-11-28",   // the day this text was revised; change it only when it is revised again
    body: `<p class="lead">A <strong>rep spreadsheet</strong> (or finds spreadsheet) is a curated list of product links from Chinese marketplaces (Weidian, Taobao and 1688), usually with photos, prices and links that open each item in a shopping agent. Most started as Google Sheets shared on Reddit's FashionReps and Discord servers. Puro Classico is a free, searchable <a href="/">rep spreadsheet</a> with 9,000+ finds.</p>
<h2>How to use a rep spreadsheet</h2><ol class="steps">
<li><strong>Browse or search.</strong> Filter by brand, category or price, or sort by most viewed.</li>
<li><strong>Check the QC photos.</strong> Finds marked "QC" have real warehouse photos from earlier buyers (<a href="/guides/how-to-qc">how to read them</a>); the <a href="/qc-spreadsheet">QC photos spreadsheet</a> lists only finds with buyer QC photos.</li>
<li><strong>Open it in your agent.</strong> Tap Buy to open the listing in MyCNBox, KakoBuy, Oopbuy, LoveGoBuy or Sugargoo, or convert any link with the <a href="/tools/link-converter">link converter</a>.</li>
<li><strong>Order, inspect and ship.</strong> The agent buys the item, photographs it at the warehouse and ships your parcel. Watch the <a href="/how-to-order">56-second how-to-order video</a>.</li></ol>
<h2>What makes a good spreadsheet</h2><ul><li><strong>Working links</strong>: listings get deleted, so links in old Google Sheets often stop working.</li><li><strong>QC photos</strong> so you can judge quality before buying.</li><li><strong>Search and filters</strong> instead of scrolling thousands of rows.</li><li><strong>Agent-neutral links</strong> so you can use the agent you prefer.</li></ul>
<p>On Puro Classico, about nine in ten finds are Weidian listings, and we check every one of them each week: deleted listings are hidden from the spreadsheet and sold-out ones are marked on their pages.</p>
<h2>Rep spreadsheets for every agent</h2><p><a href="/mycnbox-spreadsheet">MyCNBox spreadsheet</a> · <a href="/kakobuy-spreadsheet">KakoBuy spreadsheet</a> · <a href="/oopbuy-spreadsheet">Oopbuy spreadsheet</a> · <a href="/lovegobuy-spreadsheet">LoveGoBuy spreadsheet</a> · <a href="/sugargoo-spreadsheet">Sugargoo spreadsheet</a> · <a href="/hipobuy-spreadsheet">Hipobuy spreadsheet</a> · <a href="/litbuy-spreadsheet">Litbuy spreadsheet</a> · <a href="/cnfans-spreadsheet">CNFans spreadsheet</a></p>
<h2>Rep spreadsheets by marketplace and style</h2><p><a href="/weidian-spreadsheet">Weidian spreadsheet</a> · <a href="/taobao-spreadsheet">Taobao spreadsheet</a> · <a href="/1688-spreadsheet">1688 spreadsheet</a> · <a href="/qc-spreadsheet">QC spreadsheet</a> (finds with buyer QC photos) · <a href="/old-money">old money spreadsheet</a> · <a href="/best">best reps by model</a></p>`,
    faq: [["Is a rep spreadsheet free?", "Yes. Puro Classico is free to browse; you only pay the seller, the agent's fees and shipping when you order."], ["Which agent should I use with a spreadsheet?", "Any agent that accepts Weidian, Taobao and 1688 links works. See our best shopping agent guide for a comparison."], ["How often is the spreadsheet updated?", "New finds are added regularly, and every Weidian listing is checked each week: deleted listings are hidden and sold-out ones are marked. The most-viewed finds rise to the top automatically."]],
  },
  "pandabuy-alternatives": {
    // 26 Nov 2026 (Search Console, 6 months: 12,867 impressions at 2.4%; "pandabuy alternative" 2,961 at 2.6%, position 5.8):
    // the exact search first, then the question people ask ("what replaced Pandabuy").
    // 28 Nov 2026 (Search Console, 3 months: "pandabuy alternative" 3,087 impressions at position 5.8 and 2.7% clicks; the
    // page 13,492 at 2.5%): the title answers at once ("best", the year, "the 5 agents"), and a table of the five agents
    // (glance: agentGlance in pages.js, facts from AGENT_FACTS) sits right after the intro.
    title: "Best Pandabuy Alternative 2026: The 5 Agents to Use Now",
    // 24 Nov 2026 (Search Console): 12,200 impressions at 2.5% clicks; the title now answers the search ("best ... that still work").
    desc: "Pandabuy is gone. The 5 agents that replaced it, compared: QC photos, free storage and new-user coupons up to $500. Convert old Pandabuy links free.",
    h1: "Pandabuy alternatives in 2026: 5 agents that still work",
    // the day this text was last revised (28 Nov 2026: the title and the table). Each agent status check keeps its own date
    // in the text (10 Oct 2026 for the five agents, later dates for CNFans), so re-date those only when they are re-checked.
    updated: "2026-11-28",
    glance: ["mycnbox", "kakobuy", "oopbuy", "lovegobuy", "sugargoo"], glanceTitle: "Pandabuy alternatives compared",
    body: `<p class="lead">Pandabuy no longer works, but you can buy the same items through agents that do: MyCNBox, KakoBuy, Oopbuy, LoveGoBuy and Sugargoo were all operating on 10 October 2026, and our link converter turns an old Pandabuy product link into a link for any of them. Pandabuy has been out of business since 2024: its warehouses in China were reported raided in April of that year, and pandabuy.com did not load when we checked on 10 October 2026.</p><p>Every item behind an old Pandabuy link was an ordinary Weidian, Taobao or 1688 listing, which is why it can still be bought elsewhere.</p>
<p><a class="btn light" href="/tools/link-converter">Convert an old Pandabuy link →</a></p>
<h2>Agents that still work</h2><p>All five had a working site, a sign-up page and Trustpilot reviews dated within the previous four weeks when we checked on 10 October 2026. Recent reviews show that people are still ordering, not that an agent is good: Trustpilot shows no score for Oopbuy and a notice that it took reviews off that page. They work the way Pandabuy did: paste a link, pay for the item, check the QC photos, then ship.</p><ul>
<li><strong>MyCNBox</strong>, no service fee on purchases and 4 QC photos as standard, according to its help centre; new-user coupons. <a href="/guides/mycnbox-review">Review</a> · <a href="/mycnbox-spreadsheet">spreadsheet</a>.</li>
<li><strong>KakoBuy</strong>, popular with the rep community. <a href="/guides/kakobuy-vs-mycnbox">KakoBuy vs MyCNBox</a> · <a href="/kakobuy-spreadsheet">spreadsheet</a>.</li>
<li><strong>Oopbuy</strong>, <strong>LoveGoBuy</strong> and <strong>Sugargoo</strong>, all accept the same marketplace links. <a href="/guides/best-shopping-agent">Compare agents</a>.</li></ul>
<h2>Agents that have closed or paused since</h2><p>Three other agents that old spreadsheets link to are closed or paused. CNFans' site has shown a maintenance notice since 8 October 2026; the notice, which says the site has been under persistent cyberattacks, was still there when we checked on 28 October 2026. It was there until 16 November 2026; since 18 November 2026 cnfans.com has not loaded at all in our daily checks. Our <a href="/cnfans-spreadsheet">CNFans spreadsheet</a> page shows how to move old CNFans links to a working agent. ACBuy stopped accepting new orders from 11 June 2026 (Beijing time), according to the notice on its own site, which said its other services would keep running; it had not announced a restart by 10 October 2026. Mulebuy's website did not load when we checked on 28 October 2026. Their links can be converted in the same way as Pandabuy's.</p>
<h2>How to move an old Pandabuy link to a new agent</h2><ol class="steps"><li>Copy the old Pandabuy link. It has to be the long link that contains the original item link or ID; a short share link (pandabuy.page.link/…) does not contain the item ID, so the converter cannot read it.</li><li>Paste it into the <a href="/tools/link-converter">link converter</a>; it extracts the Weidian, Taobao or 1688 item ID.</li><li>Open the item in the agent of your choice.</li></ol>
<p>Or skip the old sheets: <a href="/">browse 9,000+ finds</a>, sorted by what people view most.</p>`,
    faq: [["Is Pandabuy still working?", "No. Pandabuy has been out of business since 2024, after its warehouses were reported raided in April of that year, and its website did not load on 10 October 2026. Its links and spreadsheets no longer work."], ["Can I still buy items from old Pandabuy spreadsheets?", "Usually yes. The items were ordinary Weidian, Taobao or 1688 listings; convert the link and open it in another agent. Some listings will have been removed by the seller."], ["What is the closest Pandabuy alternative?", "MyCNBox and KakoBuy work the same way: paste a link, pay, get QC photos, then ship."]],
  },
  "how-we-check": {
    title: "How We Check the Spreadsheet: Data, Link Checks & Affiliate Links",
    desc: "How the Puro Classico rep spreadsheet is kept accurate: where finds and prices come from, the weekly Weidian link check, QC photo data and affiliate links.",
    h1: "How we check the spreadsheet",
    updated: "2026-10-28",   // the day this text was revised; change it only when it is revised again
    body: `<p class="lead">Puro Classico is an independent spreadsheet of 9,000+ Weidian, Taobao and 1688 listings. We don't sell, stock or ship anything. This page explains where our data comes from and how we keep it accurate.</p>
<h2>Finds and prices</h2><p>Every find is a public listing on Weidian, Taobao or 1688. Prices are the sellers' listed prices from the last catalogue update; the agent spreadsheet pages give its date. Sellers change prices, so check the price in your agent before you pay.</p>
<h2>The weekly link check</h2><p>About nine in ten finds are Weidian listings, and every week we look each one up on Weidian. A listing is only treated as deleted when two lookups a few seconds apart both come back empty, so one bad answer never hides a find. Deleted listings are hidden from the spreadsheet and sold-out ones are marked on their pages. Taobao and 1688 do not allow this kind of check, so for those finds we rely on the Report broken link button in the catalogue.</p>
<h2>QC photos</h2><p>Our catalogue marks the listings that have buyer QC photos from earlier orders, and for some it stores how many. The photos are loaded when you open a find, so a find marked QC can sometimes show none. Your agent photographs your own item at its warehouse before it ships (<a href="/guides/how-to-qc">how to read QC photos</a>).</p>
<h2>Popularity and top picks</h2><p>The "Most popular" order comes from views counted on Puro Classico in the last 30 days (the last 7 days count double), then saves. When a brand page names its most viewed, most saved or most photographed finds, it gives the number behind each one. We have not handled the items ourselves, so check the QC photos of your own order.</p>
<h2>Facts about agents</h2><p>Facts our guides give about shopping agents, such as fees, QC photos, whether a site is working and Trustpilot scores, come from the agents' own sites and help centres, from Trustpilot and from news reports. Our agent review and our pages on which agents still work say when we made each check. Agents change fees and offers often, so check the agent's own pages before you order.</p>
<h2>Affiliate links</h2><p>Links to shopping agents are affiliate links: we may earn a commission when you sign up or order, at no extra cost to you. Every find has links for MyCNBox, KakoBuy, Oopbuy, LoveGoBuy and Sugargoo, so you can use any of them.</p>
<h2>Corrections</h2><p>Found a dead link or a wrong fact? Use the Report broken link button on a find in the catalogue<span data-dc>, or tell us in our <a href="/discord">Discord</a></span>.</p>`,
  },
  "rep-glossary": {
    title: "Rep Glossary 2026: What QC, GL/RL, W2C and Batch Mean",   // 25 Nov 2026 (SEO pass): 338 impressions at 0.6% clicks
    desc: "What rep and shopping-agent slang means, one line each: QC, GL/RL, W2C, batch, haul, LC, retail, rehearsal packaging and more, with links to go deeper.",
    h1: "Rep terms glossary",
    finds: { qc: 2 },   // 25 Nov 2026: QC and GL/RL are the terms it explains first
    body: `<p class="lead">New to reps? These are the terms you'll see on spreadsheets, Reddit and Discord.</p>
<style>.gloss dt{font-weight:700;margin-top:14px}.gloss dd{margin:4px 0 0;color:var(--muted)}</style><dl class="gloss">
<dt>QC (quality check)</dt><dd>Photos your agent takes of the item at its warehouse before you ship. <a href="/guides/how-to-qc">How to read QC photos</a>.</dd>
<dt>GL / RL</dt><dd>Green light (happy, ship it) / red light (a flaw, exchange or return it while it's still at the warehouse).</dd>
<dt>W2C</dt><dd>"Where to cop", someone asking for the link to an item.</dd>
<dt>Batch</dt><dd>A production run from a particular factory. Different batches of the same model can vary a lot in quality.</dd>
<dt>Haul</dt><dd>A parcel of several items shipped together, or a post showing everything someone bought.</dd>
<dt>Agent</dt><dd>A service that buys from Chinese marketplaces for you, inspects items and ships internationally. <a href="/guides/best-shopping-agent">Best agents</a>.</dd>
<dt>Weidian / Taobao / 1688</dt><dd>The Chinese marketplaces where most finds are listed. Guides: <a href="/guides/how-to-buy-from-weidian">Weidian</a>, <a href="/guides/how-to-buy-from-taobao">Taobao</a>, <a href="/guides/how-to-buy-from-1688">1688</a>.</dd>
<dt>Shipping line</dt><dd>The courier route your agent uses; each has its own price, speed and weight limits. <a href="/guides/shipping-lines">Shipping lines explained</a>.</dd>
<dt>Volumetric weight</dt><dd>Shipping is charged on size as well as weight, which is why people remove shoe boxes. Try the <a href="/tools/shipping-calculator">shipping calculator</a>.</dd>
<dt>Rehearsal (rehearsal packaging)</dt><dd>Your agent packs the parcel and shows you its final weight and size before you pay for shipping.</dd>
<dt>Retail</dt><dd>The authentic product from the brand, used as the reference when comparing QC photos.</dd>
<dt>Top batch / budget</dt><dd>Seller shorthand for how close an item aims to be to retail; budget versions are cheaper and less accurate. Always judge from QC photos, not the label.</dd>
<dt>LC</dt><dd>"Legit check", asking others to compare an item with retail.</dd>
<dt>Spreadsheet</dt><dd>A curated list of finds with links. <a href="/guides/what-is-a-rep-spreadsheet">What is a rep spreadsheet?</a></dd>
</dl>`,
    faq: [["What does GL and RL mean?", "GL means green light (the item looks right, ship it) and RL means red light (there's a flaw, so exchange or return it before shipping)."], ["What does W2C mean?", "W2C means 'where to cop', a request for the link to an item."], ["What is a batch?", "A production run from one factory. The same model can come in several batches of different quality."]],
  },
  "how-to-find-reps": {
    title: "W2C: How to Find Any Rep on Weidian, Taobao & 1688 (2026)",
    desc: "W2C means \"where to cop\". Four ways to find any rep from China: rep spreadsheets, reverse image search, your agent's own search and good seller stores.",
    h1: "W2C: how to find any rep",
    body: `<p class="lead">Looking for a specific item? These are the four methods experienced buyers use, from quickest to most thorough.</p>
<h2>1. Search a spreadsheet</h2><p>Search <a href="/">Puro Classico</a> by brand or item name. Results show photos, prices and whether real QC photos exist. Start with <a href="/best">best reps by model</a> for the most-wanted items, or go straight to a brand's own page from the <a href="/brands">brand list</a>, for example <a href="/brand/ralph-lauren">Ralph Lauren</a>, <a href="/brand/arcteryx">Arc'teryx</a> or <a href="/brand/golden-goose">Golden Goose</a>.</p>
<h2>2. Reverse image search</h2><p>Many agents have an image-search box: upload a photo of the item and it finds matching Taobao and 1688 listings. Pick listings with many sales and good ratings.</p>
<h2>3. Search inside your agent</h2><p>Agents translate searches into Chinese. Search the brand and item name, then sort by sales. Check the <a href="/tools/qc-checker">QC checker</a> for photos of any listing you find.</p>
<h2>4. Follow good seller stores</h2><p>When you find a seller whose QC photos look right, look at their other listings, good sellers are usually good across their range.</p>
<h2>Before you buy</h2><ul><li>Look for real QC photos rather than seller photos (<a href="/guides/how-to-qc">how</a>).</li><li>Check sizing in centimetres (<a href="/guides/sizing">sizing guide</a>).</li><li>Estimate shipping first with the <a href="/tools/shipping-calculator">shipping calculator</a>.</li></ul>`,
    faq: [["What is the fastest way to find a rep?", "Search a spreadsheet like Puro Classico first; if it's not there, use your agent's image search."], ["How do I know if a seller is good?", "Look at real QC photos from other buyers, the listing's sales count and the seller's ratings inside your agent."]],
  },
  "mycnbox-coupon-code": {
    title: "MyCNBox Coupon Code & Invite Code 2026: Up to $500 in New-Member Coupons",
    desc: "Use MyCNBox invite code AACPYA to get up to $500 in new-member coupons. How to claim them, what they cover and how to use them on your first order.",
    h1: "MyCNBox coupon code (up to $500)",
    body: `<p class="lead">New MyCNBox members get a <strong>coupon bundle worth up to $500</strong>. Sign up with invite code <strong>AACPYA</strong> (or <a href="https://mycnbox.com/login/main-login?inviteCode=AACPYA" rel="sponsored nofollow noopener" target="_blank">this sign-up link</a>, which fills it in for you) and the coupons appear in your account.</p>
<h2>How to claim it</h2><ol class="steps">
<li>Open <a href="https://mycnbox.com/login/main-login?inviteCode=AACPYA" rel="sponsored nofollow noopener" target="_blank">MyCNBox sign-up</a>, the invite code <strong>AACPYA</strong> is added automatically.</li>
<li>Create your free account.</li>
<li>Find the coupons under your account's coupon section; they apply at checkout on your first orders.</li></ol>
<h2>What the coupons cover</h2><p>The bundle is made up of several coupons with different minimum spends, mostly for international shipping. The exact split and expiry dates are shown in your account, check them before you order so you use the biggest ones on your first parcel.</p>
<h2>Using them well</h2><ul><li>Combine several items into one parcel so the shipping coupons cover more.</li><li>Remove shoe boxes to cut volumetric weight (add your items in the <a href="/tools/shipping-calculator">shipping calculator</a>).</li><li>Compare lines with the <a href="/tools/shipping-calculator">shipping calculator</a>.</li></ul>
<p>Ready to shop? Browse the <a href="/mycnbox-spreadsheet">MyCNBox spreadsheet</a>, every find opens straight in MyCNBox. New to agents? Watch the <a href="/how-to-order">how-to-order video</a> or read our <a href="/guides/mycnbox-review">MyCNBox review</a>.</p>
<p style="font-size:13px">Offer details are set by MyCNBox and can change; this link is an affiliate link.</p>`,
    faq: [["What is the MyCNBox invite code?", "AACPYA. Signing up with it unlocks MyCNBox's new-member coupon bundle, worth up to $500."], ["Is the $500 a cash discount?", "No, it's a bundle of coupons with minimum spends, mostly for shipping. The exact coupons and expiry dates show in your account after sign-up."], ["Can existing users get the coupons?", "The bundle is for new members; existing accounts may get other promotions inside the app."]],
  },
  "oopbuy-coupon-code": {
    title: "Oopbuy Coupon Code 2026: LHQC0OS8O for ¥3,500 in Coupons",
    desc: "Oopbuy invite code LHQC0OS8O: a ¥3,500 new-user coupon bundle and up to 30% off shipping, checked 30 Nov 2026. How to claim it in 3 steps and use it well.",
    updated: "2026-11-30",   // the day this text was revised; change it only when it is revised again
    h1: "Oopbuy coupon code (¥3,500 in coupons)",
    body: `<p class="lead">New Oopbuy members get a <strong>¥3,500 bonus coupon bundle</strong> (about $490) and a <strong>shipping coupon of up to 30% off</strong>, as Oopbuy's sign-up page showed on 30 Nov 2026. Sign up with invite code <strong>LHQC0OS8O</strong>, or through <a href="https://oopbuy.com/register?inviteCode=LHQC0OS8O" rel="sponsored nofollow noopener" target="_blank">this sign-up link</a>, which fills the code in for you.</p>
<h2>How to claim it</h2><ol class="steps">
<li>Open the <a href="https://oopbuy.com/register?inviteCode=LHQC0OS8O" rel="sponsored nofollow noopener" target="_blank">Oopbuy sign-up page</a>. The invitation code field already says <strong>LHQC0OS8O</strong>.</li>
<li>Make your free account with your email, or with Google or Discord.</li>
<li>Find the coupons in your account's coupon section. They apply at checkout on your first orders.</li></ol>
<h2>What the coupons cover</h2><p>The ¥3,500 is a bundle of several coupons with different minimum spends, not cash. The shipping coupon takes a share off your first international parcel. The exact coupons, minimum spends and expiry dates show in your account, so check them before your first order and use the biggest ones on your first parcel.</p>
<h2>Using them well</h2><ul><li>Put several items in one parcel, so the shipping coupon covers more.</li><li>Leave out shoe boxes to cut the volumetric weight (try it in the <a href="/tools/shipping-calculator">shipping calculator</a>).</li><li>Check the real QC photos of a find before you order (<a href="/guides/how-to-qc">how to check QC photos</a>).</li></ul>
<h2>Ordering on Oopbuy</h2><p>Every find on the <a href="/oopbuy-spreadsheet">Oopbuy spreadsheet</a> opens straight on Oopbuy with the item already set, so you can claim the coupons and place your first order in the same visit. Oopbuy keeps your items free for 90 days and ships them together. New to agents? Watch the <a href="/how-to-order">how-to-order video</a>; the steps are the same on Oopbuy.</p>
<p style="font-size:13px">Offer details are set by Oopbuy and can change. This link is an affiliate link.</p>`,
    faq: [["What is the Oopbuy invite code?", "LHQC0OS8O. Signing up with it unlocks Oopbuy's new-user coupons: a ¥3,500 bonus coupon bundle and a shipping coupon of up to 30% off."],
      ["How much is the Oopbuy sign-up bonus?", "A ¥3,500 bonus coupon bundle, about $490, plus a shipping coupon of up to 30% off, as Oopbuy's sign-up page showed on 30 Nov 2026. The coupons have minimum spends."],
      ["Is the ¥3,500 a cash discount?", "No. It's a bundle of coupons, each with a minimum spend. The exact coupons and their expiry dates show in your Oopbuy account after you sign up."]],
  },
  "kakobuy-coupon-code": {
    title: "KakoBuy Coupon Code 2026: Up to $410 in Welcome Coupons",
    desc: "Get up to $410 in KakoBuy welcome coupons with invite code w5war. How to claim them and how to use them on your first haul.",
    h1: "KakoBuy coupon code (up to $410)",
    body: `<p class="lead">New KakoBuy members get a <strong>welcome coupon bundle worth up to $410</strong>. Sign up through <a href="https://ikako.vip/r/w5war" rel="sponsored nofollow noopener" target="_blank">this invite link</a> (code <strong>w5war</strong>) and the coupons are added to your account.</p>
<h2>How to claim it</h2><ol class="steps"><li>Open the <a href="https://ikako.vip/r/w5war" rel="sponsored nofollow noopener" target="_blank">KakoBuy invite link</a>.</li><li>Register a free account.</li><li>Use the coupons at checkout, they're split into several coupons with minimum spends, mostly for shipping.</li></ol>
<h2>Tips</h2><ul><li>Plan one bigger parcel rather than several small ones to use the larger shipping coupons.</li><li>Check coupon expiry dates in your account.</li></ul>
<p>Browse the <a href="/kakobuy-spreadsheet">KakoBuy spreadsheet</a>, or compare agents in <a href="/guides/kakobuy-vs-mycnbox">KakoBuy vs MyCNBox</a>. Oopbuy (<a href="/guides/oopbuy-coupon-code">¥3,500 bundle</a>) and MyCNBox (<a href="/guides/mycnbox-coupon-code">up to $500</a>) have bigger bundles.</p>
<p style="font-size:13px">Offer details are set by KakoBuy and can change; this link is an affiliate link.</p>`,
    faq: [["What is the KakoBuy invite code?", "w5war. Signing up through the invite link applies it automatically and unlocks the welcome coupons."], ["How much is the KakoBuy welcome bonus?", "Up to $410 in coupons, split across several coupons with minimum spends."]],
  },
  "agent-coupons": {
    title: "Shopping Agent Coupons & Sign-Up Bonuses 2026 (Oopbuy, MyCNBox, KakoBuy…)",
    desc: "Every current new-member coupon for rep shopping agents in one place: Oopbuy ¥3,500, MyCNBox up to $500, KakoBuy up to $410, plus LoveGoBuy and Sugargoo.",
    h1: "Shopping agent coupons & sign-up bonuses",
    body: `<p class="lead">Every major agent gives new members coupons, mostly for international shipping. Here's what each offers, sign up with the one you'll actually use, since coupons can't be moved between agents.</p>
<table style="width:100%;border-collapse:collapse;margin:10px 0 18px"><tr><th style="text-align:left;padding:8px;border-bottom:1px solid var(--line)">Agent</th><th style="text-align:left;padding:8px;border-bottom:1px solid var(--line)">New-member bonus</th><th style="padding:8px;border-bottom:1px solid var(--line)"></th></tr>
<tr><td style="padding:8px"><strong>Oopbuy</strong> (our #1 pick)</td><td style="padding:8px">¥3,500 bonus coupon bundle and up to 30% off shipping · code LHQC0OS8O</td><td style="padding:8px"><a href="https://oopbuy.com/register?inviteCode=LHQC0OS8O" rel="sponsored nofollow noopener" target="_blank">Claim</a> · <a href="/guides/oopbuy-coupon-code">details</a></td></tr>
<tr><td style="padding:8px"><strong>MyCNBox</strong></td><td style="padding:8px">Up to $500 coupon bundle · code AACPYA</td><td style="padding:8px"><a href="https://mycnbox.com/login/main-login?inviteCode=AACPYA" rel="sponsored nofollow noopener" target="_blank">Claim</a> · <a href="/guides/mycnbox-coupon-code">details</a></td></tr>
<tr><td style="padding:8px"><strong>KakoBuy</strong></td><td style="padding:8px">Up to $410 welcome coupons · code w5war</td><td style="padding:8px"><a href="https://ikako.vip/r/w5war" rel="sponsored nofollow noopener" target="_blank">Claim</a> · <a href="/guides/kakobuy-coupon-code">details</a></td></tr>
<tr><td style="padding:8px"><strong>LoveGoBuy</strong></td><td style="padding:8px">Welcome coupons for new members</td><td style="padding:8px"><a href="https://www.lovegobuy.com/?invite_code=9WJ54Y" rel="sponsored nofollow noopener" target="_blank">Claim</a></td></tr>
<tr><td style="padding:8px"><strong>Sugargoo</strong></td><td style="padding:8px">New-member coupon pack</td><td style="padding:8px"><a href="https://www.sugargoo.com/register?memberId=3751749728009774836" rel="sponsored nofollow noopener" target="_blank">Claim</a></td></tr></table>
<h2>How agent coupons work</h2><ul><li>They're a <strong>bundle of smaller coupons</strong>, each with a minimum spend, not cash.</li><li>Most apply to <strong>international shipping</strong>, so they're worth most on your first bigger parcel.</li><li>They <strong>expire</strong>; check the dates in your account.</li></ul>
<p>Not sure which agent to pick? Read <a href="/guides/best-shopping-agent">best shopping agent</a>, then browse <a href="/">9,000+ finds</a>.</p>
<p style="font-size:13px">Offers are set by each agent and can change. Links on this page are affiliate links.</p>`,
    faq: [["Which shopping agent has the biggest sign-up bonus?", "Oopbuy and MyCNBox have the largest bundles: Oopbuy a ¥3,500 bonus coupon bundle (about $490) plus up to 30% off shipping, MyCNBox up to $500. KakoBuy follows at up to $410."], ["Can I use coupons from one agent on another?", "No. Coupons only work on the agent that issued them."]],
  },
};

// Short search term per model for titles/H1 ("Best Rolex Reps"); defaults to the model name.
export const MODEL_TERM = {
  "maison-margiela-gat": "Margiela GAT", "moncler-puffer": "Moncler Puffer", "stone-island-overshirt": "Stone Island Overshirt",
  "corteiz-cargos": "Corteiz Cargo", "corteiz-alcatraz": "Corteiz Alcatraz", "essentials-hoodie": "Essentials Hoodie",
  "ralph-lauren-cable-knit": "Ralph Lauren Cable Knit", "ralph-lauren-polo": "Ralph Lauren Polo", "loro-piana-summer-walk": "Loro Piana Summer Walk",
  "arcteryx-jacket": "Arc'teryx Jacket", "canada-goose-parka": "Canada Goose", "chrome-hearts-hoodie": "Chrome Hearts Hoodie", "sp5der-hoodie": "Sp5der Hoodie",
  "denim-tears-hoodie": "Denim Tears Hoodie", "bape-shark-hoodie": "Bape Shark Hoodie", "burberry-scarf": "Burberry Scarf", "dior-b23": "Dior B23",
  "corteiz-tracksuits": "Corteiz Tracksuit", "trapstar-jacket": "Trapstar Jacket", "trapstar-tracksuit": "Trapstar Tracksuit", "stone-island-hoodie": "Stone Island Hoodie",
  "hellstar-hoodie": "Hellstar Hoodie", "broken-planet-hoodie": "Broken Planet", "syna-world-tracksuit": "Syna World Tracksuit", "stussy-hoodie": "Stüssy Hoodie",
  "gallery-dept-jeans": "Gallery Dept Jeans", "amiri-jeans": "Amiri Jeans", "purple-brand-jeans": "Purple Brand Jeans", "chrome-hearts-jewelry": "Chrome Hearts Cross",
  "cartier-bracelet": "Cartier Love Bracelet", "rolex-watches": "Rolex", "goyard-wallet-bag": "Goyard", "louis-vuitton-bags": "Louis Vuitton Bag",
  "lv-gucci-hermes-belts": "LV, Gucci & Hermès Belt", "designer-sunglasses": "Designer Sunglasses", "football-shirts": "Football Shirt", "asics-sneakers": "Asics",
  "gucci-ace": "Gucci Ace", "yeezy-slide": "Yeezy Slide", "ugg-boots": "UGG", "hermes-oran-sandals": "Hermès Oran", "lacoste-polo": "Lacoste Polo",
  "ralph-lauren-quarter-zip": "Ralph Lauren Quarter Zip", "moncler-gilet": "Moncler Gilet", "essentials-tee": "Essentials Tee", "essentials-sweatpants": "Essentials Sweatpants",
  "represent-hoodie": "Represent Hoodie", "palm-angels-tracksuit": "Palm Angels Tracksuit", "off-white-hoodie": "Off-White Hoodie", "supreme-box-logo": "Supreme Box Logo",
  "cp-company-jacket": "C.P. Company Jacket", "rick-owens-sneakers": "Rick Owens", "celine-bag": "Celine Bag",
};

// How the most searched brands size (28 Nov 2026, SEO report: Arc'teryx, Golden Goose, Essentials, Rick Owens, Ralph Lauren,
// Moncler, Margiela, Acne Studios, Stone Island, Chrome Hearts, Lululemon, CP Company and The North Face bring most of the
// brand clicks). Shown as "Sizing <brand> reps" on the brand hub (pages.js). Only the brands' own size systems and cuts,
// as their retail size guides describe them, plus the site's one size rule (owner, also the chat assistant's): start from
// your usual size, one up only when the listing says Asian sizing. No promises about a seller's batch. No em or en dashes.
const SIZE_RULE = `Start from your usual size and go one size up only when the listing says Asian sizing. Then compare the seller's size chart with a piece you own, measured flat, or use the <a href="/tools/size-estimator">size estimator</a>.`;
export const BRAND_SIZING = {
  "Arc'teryx": `<p>Arc'teryx uses letter sizes (XS to XXL). Its shells, such as the Beta and the Alpha, are cut to fit over a fleece or a light mid layer, so leave room if you wear a thick hoodie under one. ${SIZE_RULE}</p>`,
  "Golden Goose": `<p>Golden Goose sneakers use EU sizes. Take your usual EU size; when you are between two sizes, compare your foot length in centimetres with the seller's chart rather than going by the number. ${SIZE_RULE}</p>`,
  "Essentials": `<p>Essentials hoodies, sweatpants and T-shirts are cut oversized on purpose, with dropped shoulders. Your usual size gives the intended loose fit; one size down sits closer to the body. Compare the chest width in the seller's chart with a hoodie you own. ${SIZE_RULE}</p>`,
  "Rick Owens": `<p>Rick Owens sneakers, such as the Geobasket and the Ramones, use EU or Italian shoe sizes and are often said to run large. Compare your foot length in centimetres with the seller's chart instead of going by the number alone. Clothing is cut long and slim. ${SIZE_RULE}</p>`,
  "Ralph Lauren": `<p>Ralph Lauren polos and Oxford shirts come in different cuts: Classic Fit is roomy and Custom Slim Fit sits closer to the body, and the listing or the label usually says which. Cable knits and quarter-zips follow normal letter sizes. ${SIZE_RULE}</p>`,
  "Moncler": `<p>Moncler puffers are sized in numbers: 0 is about XS, 1 is S, 2 is M, 3 is L, 4 is XL and 5 is XXL. The jackets are cut slim, so if you want a hoodie underneath, take the next number up. ${SIZE_RULE}</p>`,
  "Maison Margiela": `<p>The Margiela GAT (German Army Trainer) and the Tabi use EU sizes. Take your usual EU size and compare your foot length in centimetres with the seller's chart when you are between sizes. ${SIZE_RULE}</p>`,
  "Acne Studios": `<p>Acne Studios jeans are sized by waist and leg length in inches (for example 32/32), and each fit has its own name and cut, so check the fit named in the listing and its measurements before you pick a size. ${SIZE_RULE}</p>`,
  "Stone Island": `<p>Stone Island uses letter sizes with a regular fit on most overshirts, sweatshirts and jackets. Some listings give Italian sizes instead, where 48 is about M, 50 about L and 52 about XL. ${SIZE_RULE}</p>`,
  "Chrome Hearts": `<p>Chrome Hearts hoodies and T-shirts follow letter sizes with a relaxed fit. Rings use US ring sizes: measure the inside diameter of a ring you already wear and match it with the seller's chart. ${SIZE_RULE}</p>`,
  "Lululemon": `<p>Lululemon's women's leggings and tops are sized in numbers (0 to 20) rather than letters, and its men's pants come in waist sizes, so use the seller's chart in centimetres instead of guessing from a letter. ${SIZE_RULE}</p>`,
  "CP Company": `<p>CP Company jackets, including the Goggle jackets, are often labelled in Italian sizes, where 48 is about M, 50 about L and 52 about XL; sweatshirts and overshirts mostly use letter sizes. ${SIZE_RULE}</p>`,
  "The North Face": `<p>The North Face Nuptse is cut short and boxy, and most jackets use letter sizes, so your usual size gives the intended roomy fit. ${SIZE_RULE}</p>`,
};
