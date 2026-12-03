#!/usr/bin/env python3
"""A creator's own finds sheet as the catalogue of a site of his own (owner, 3 Dec 2026: the site for one TikTok creator
with "only his products", "so just copy their links and photos and use that").

    python scripts/site_sheet.py bob [--limit N] [--no-photos]

Reads every tab of the creator's public Google Sheet (the htmlview pages), takes each item's name, listing, price and
photo as the sheet has them, and writes data/sites/<key>.json: catalogue rows in index.html's format, in the order the
site shows them. No AI: the name is the sheet's, the category comes from the tab and the name, the brand is the words
before the item's type. The sheet's photos are cut-outs on a clear background at full size; each is fitted on a square
canvas like the site's own cut-outs and stored once in Supabase (products/pc2/<key>-<id>-t1.webp, which the site's
cut-out rule CUT_RX knows; a photo with its own background is <key>-<id>-p1.webp). SUPABASE_SERVICE_KEY.

These rows are NEVER added to index.html on main: Puro Classico's lists, emails, bots and partner pages must not see
them. scripts/site_build.py makes the site's own build of the engine from this file (the branch of the site's key).
Run it again whenever the sheet changes: photos already stored are kept, items that left the sheet leave the file.
"""
import argparse, concurrent.futures as cf, html, io, json, os, re, sys, time, urllib.parse, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SUPA = "https://uptpghuduqjqmrxwatbm.supabase.co"
PUB = SUPA + "/storage/v1/object/public/products/"
H = {"User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36"}
RATE = 7.0          # the sheet's prices are the listing's yuan / 7 (57.14 $ = 400 yuan)
SIDE = 900          # the stored photo's canvas
FILL = 0.80         # the item's longest side on the canvas (the site's cut-outs: about 0.75 to 0.82)

# tabs in the order their finds are shown first; cat: the category of a name without a type word
SITES = {
    "bob": {
        "sheet": "1zbkahKo884GdI13zwKiTtAwN9cRMd21oNL7HeE4iX0A",
        "tabs": [("1888186774", "Trending now", ""), ("177380389", "Latest finds", ""), ("623384649", "Shoes", "Shoes"),
                 ("852587554", "Hoodies and pants", "Tops"), ("904819645", "Coats and jackets", "Outerwear"),
                 ("764098395", "T-shirts and shorts", "Tops"), ("1695680711", "Accessories", "Accessories"),
                 ("1234283086", "Electronics", "Accessories"), ("1581275900", "Football", "Tops")],
        "football": "1581275900",
    },
}

# the item's type words, first match wins (checked on the whole name, lower case)
TYPES = [
    ("Shorts", r"\bshorts?\b|\bswim ?trunks?\b"),
    ("Headwear", r"\b(caps?|hats?|beanies?|balaclavas?|bucket hats?|headbands?)\b"),
    ("Bags", r"\b(bags?|backpacks?|totes?|duffles?|duffels?|luggage|suitcases?|pouch(es)?|clutch(es)?|purses?|handbags?|messengers?|satchels?|keepall|fanny packs?)\b"),
    ("Shoes", r"\b(sneakers?|shoes?|slides?|slippers?|boots?|loafers?|sandals?|runners?|trainers?|heels?|clogs?|mules?|flip ?flops?|dunks?|foamposites?|yeezys?|air force|air max|jordan \d+)\b"),
    ("Outerwear", r"\b(jackets?|coats?|vests?|puffers?|down|windbreakers?|parkas?|gilets?|fleeces?|blazers?|bombers?|anoraks?|shells?|overcoats?|trench|varsity)\b"),
    ("Pants", r"\b(pants?|jeans?|trousers?|sweatpants?|joggers?|leggings?|cargos?|tracksuit bottoms?|denim)\b"),
    ("Accessories", r"\b(belts?|glasses|sunglasses|watch(es)?|necklaces?|bracelets?|rings?|scarf|scarves|gloves?|socks?|ties?|keychains?|key ?rings?|phone cases?|cases?|earphones?|headphones?|earbuds?|airpods?|wallets?|card ?holders?|cardholders?|chains?|pendants?|earrings?|underwear|boxers?|briefs?|towels?|blankets?|rugs?|speakers?|chargers?|cables?|perfumes?|lighters?|umbrellas?|brooch(es)?|bandanas?|cufflinks?|lego|toys?|figures?|dolls?|plush|balls?|football$)\b"),
    ("Tops", r"\b(tees?|t-?shirts?|shirts?|hoodies?|sweaters?|sweatshirts?|polos?|jerseys?|tanks?|tank tops?|long sleeves?|tracksuits?|sets?|cardigans?|knits?|knitwear|pullovers?|crewnecks?|zip ?ups?|jumpers?|tops?|vest tops?|suits?|kits?|round neck|half zip|quarter zip)\b"),
]
TYPES = [(c, re.compile(rx, re.I)) for c, rx in TYPES]
ANY_TYPE = re.compile("|".join(rx.pattern for _, rx in TYPES), re.I)
# short names the sheet uses for a brand, and spellings to keep
ALIAS = {"lv": "Louis Vuitton", "dg": "Dolce & Gabbana", "d&g": "Dolce & Gabbana", "tnf": "The North Face", "rl": "Ralph Lauren",
         "cdg": "Comme des Garcons", "ysl": "Saint Laurent", "mcm": "MCM", "mlb": "MLB", "nba": "NBA", "nfl": "NFL", "ami": "Ami",
         "bape": "Bape", "cp company": "C.P. Company", "off white": "Off-White", "sp5der": "Sp5der", "nocta": "Nocta",
         "ea7": "EA7", "boss": "BOSS", "kenzo": "Kenzo", "ugg": "UGG", "asics": "Asics", "amiri": "Amiri", "loewe": "Loewe",
         "erd": "Enfants Riches Deprimes", "cpfm": "Cactus Plant Flea Market", "fog": "Fear of God", "nb": "New Balance",
         "aj": "Air Jordan", "jordan": "Air Jordan", "cp": "C.P. Company", "mk": "Michael Kors", "benz": "Mercedes-Benz", "af1": "Nike", "gd": "Gallery Dept", "ch": "Chrome Hearts", "mm6": "MM6 Maison Margiela",
         "ap": "Audemars Piguet", "bb": "Balenciaga", "vlone": "Vlone", "rhude": "Rhude", "psg": "Paris Saint-Germain"}
SHOE_BRANDS = [("air jordan", "Air Jordan"), ("jordan", "Air Jordan"), ("air force", "Nike"), ("nike", "Nike"), ("dunk", "Nike"),
               ("air max", "Nike"), ("yeezy", "Yeezy"), ("adidas", "Adidas"), ("new balance", "New Balance")]
TYPOS = [(r"\[[^\]]*\]", " "), (r"\bHig\b", "High"), (r"\bLsland\b", "Island"), (r"\bBalenci(ga|age)\b", "Balenciaga"), (r"\bDiro\b", "Dior"),
         (r"\bNIike\b", "Nike"), (r"\bBrikenstock\b", "Birkenstock"), (r"\bGoodspeed\b", "Godspeed"), ("\uFF06", " & "), ("\u00D7", " x "),
         (r"\bOff[ -]+White\b", "Off-White"), (r"\bMiumiu\b", "Miu Miu"), (r"(?<=[a-z])(Long|Quilted|Top)\b", r" \1"), (r"\b(AY|HK|PK|OG) Batch\b", " "),
         (r"\s+(Good|Top)\s*$", " "), (r"\bCPcompany\b|\bC\.P Company\b", "C.P. Company"), (r"\bEricEmanuel\b", "Eric Emanuel"),
         (r"\bColeBuxton\b", "Cole Buxton"), (r"\bPurple-Brand\b", "Purple Brand"), (r"\s+", " ")]
# brands of two and more words the sheet uses (a brand of the site's own catalogue is known too, see known_brands)
KNOWN = ["Louis Vuitton", "Ralph Lauren", "Chrome Hearts", "Stone Island", "The North Face", "Gallery Dept", "Maison Margiela",
         "Off-White", "Palm Angels", "Under Armour", "Canada Goose", "New Balance", "Denim Tears", "Miu Miu", "Syna World",
         "Purple Brand", "Tommy Hilfiger", "Acne Studios", "Calvin Klein", "Thom Browne", "Moon Boot", "Golden Goose",
         "Alexander McQueen", "Alexander Wang", "On Running", "Saint Michael", "Saint Laurent", "Cole Buxton", "Eric Emanuel",
         "Christian Louboutin", "Philipp Plein", "Brunello Cucinelli", "Stefano Ricci", "Maison Mihara Yasuhiro", "Tory Burch",
         "Audemars Piguet", "Dolce & Gabbana", "C.P. Company", "Air Jordan", "Fear of God", "Bottega Veneta", "Loro Piana",
         "Ih Nom Uh Nit", "Cristiano Ronaldo", "Vivienne Westwood", "Human Made", "Broken Planet", "Polo Ralph Lauren"]
# words that describe the item, never part of a brand
DESCR = set("""quilted knitted stand collar long short zipper zip casual furry martin crossbody women's men's womens mens high
low winter summer round neck wool leather leather-canvas running track speed trainer skate snow down tote brand x chain
tennis ace hair play heart boost samba gazelle campus spezial forum ultra originals superstar run retro vintage unique
mystery new classic logo print printed embroidered oversized cotton sports sport basketball football half quarter""".split())
WATCHES = {"Rolex", "Tissot", "Omega", "Longines", "Casio", "Audemars Piguet", "Cartier", "Patek Philippe", "Hublot", "Tudor", "Seiko"}
SHOE_ONLY = {"Asics", "New Balance", "Nike", "Adidas", "Air Jordan", "Yeezy", "Hoka", "Salomon", "Veja", "Autry", "Golden Goose", "Nocta", "UGG", "Birkenstock"}
BANNED = re.compile(r"\b(replica|fake|1:1|reps?)\b", re.I)   # CLAUDE.md copy rules
WOMEN = re.compile(r"\b(women'?s?|woman|ladies|dress(es)?|skirts?|bras?|bikinis?|heels?|leggings)\b", re.I)


def get(url, tries=4, timeout=60):
    for n in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=H), timeout=timeout) as r: return r.read()
        except Exception as e:  # noqa: BLE001
            err = e; time.sleep(2 + n * 4)
    raise RuntimeError("%s: %s" % (url[:90], err))


def text(cell): return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", cell))).strip()


def read_tab(page, gid, items):
    """The items of one tab's htmlview page: a row repeats groups of cells (name, LINK, price, photo, QC)."""
    for row in re.findall(r"<tr[^>]*>(.*?)</tr>", page, re.S):
        cells = re.findall(r"<td[^>]*>(.*?)</td>", row, re.S)
        for i, c in enumerate(cells):
            m = re.search(r'href="([^"]+)"', c)
            if not m: continue
            u = html.unescape(m.group(1))
            if u.startswith("https://www.google.com/url?"): u = urllib.parse.parse_qs(urllib.parse.urlsplit(u).query).get("q", [""])[0]
            m = re.match(r"https?://(?:www\.|m\.)?litbuy\.com/product/(weidian|taobao|1688)/(\d{6,15})(?:[/?#]|$)", u)
            if not m: continue
            name = text(cells[i - 1]) if i >= 1 else ""
            pm = re.search(r"(\d+(?:\.\d+)?)", text(cells[i + 1]).replace(",", "")) if i + 1 < len(cells) else None
            im = re.search(r'<img src="([^"]+)"', cells[i + 2]) if i + 2 < len(cells) else None
            rec = items.setdefault(m.group(2), {"platform": m.group(1), "id": m.group(2), "name": "", "usd": None, "src": "", "tabs": []})
            if gid not in rec["tabs"]: rec["tabs"].append(gid)
            if name and not rec["name"]: rec["name"] = name
            if pm and rec["usd"] is None: rec["usd"] = float(pm.group(1))
            if im and not rec["src"]: rec["src"] = html.unescape(im.group(1)).split("=")[0]


def clean_name(name):
    s = BANNED.sub("", name)
    for rx, to in TYPOS: s = re.sub(rx, to, s)
    s = s.replace("\u2013", "-").replace("\u2014", "-").strip(" -,./")
    return s[:90].strip()


def cap(w): return w if (w.isupper() and len(w) <= 5) or re.search(r"\d", w) or (w[:1].isupper() and not w.isupper()) else w.capitalize()


_known = []
def known_brands():
    """Brands to find at the start of a name, longest first: KNOWN, and the site's own catalogue's brands of 4+ letters."""
    if not _known:
        names = set(KNOWN)
        try:
            page = open(os.path.join(ROOT, "index.html"), encoding="utf8").read()
            tag = '<script type="application/json" id="pc-catalog">'; i = page.find(tag)
            for p in json.loads(page[i + len(tag):page.find("</script>", i)]):
                b = str(p.get("brand") or "").strip()
                if len(b) >= 4 and re.fullmatch(r"[A-Za-z][A-Za-z0-9 .&'-]+", b) and b.lower() not in DESCR: names.add(b)
        except Exception:  # noqa: BLE001 (the site's catalogue is a help, not a need)
            pass
        seen = {}
        for b in sorted(names, key=lambda b: (b not in KNOWN, b)): seen.setdefault(b.lower(), b)   # KNOWN's spelling wins
        _known.extend(sorted(seen.items(), key=lambda kv: -len(kv[0])))
    return _known


def brand_title(name, football):
    """(brand, title). A known brand at the start of the name, else the words before the first word that describes the
    item; the sheet's short names ("LV") become the brand's own, in the title too."""
    if football: return "Football", name
    low = name.lower() + " "
    w = name.split()
    if not w: return "", name
    if w[0].lower() in ALIAS:
        brand, rest = ALIAS[w[0].lower()], " ".join(w[1:])
    else:
        hit = next(((k, b) for k, b in known_brands() if low.startswith(k + " ")), None)
        if hit: brand, rest = hit[1], name[len(hit[0]):].strip()
        else:
            for k, b in SHOE_BRANDS:
                if low.startswith(k + " "): return b, name
            m = ANY_TYPE.search(name)
            head = (name[:m.start()] if m and m.start() > 0 else w[0]).split() or [w[0]]
            keep = []
            for x in head:
                if keep and (x.lower() in DESCR or re.search(r"\d", x)): break
                keep.append(x)
            brand = " ".join(cap(x) for x in keep); rest = name[len(" ".join(keep)):].strip()
    if brand == "Polo Ralph Lauren": brand = "Ralph Lauren"
    if not rest and brand in WATCHES: rest = "Watch"
    return brand[:40], (brand + " " + rest).strip()


def cat_of(name, tab_cat, brand=""):
    for c, rx in TYPES:
        if rx.search(name): return c
    if not tab_cat and brand in SHOE_ONLY: return "Shoes"
    return tab_cat or "Accessories"


def fit(data):
    """(webp bytes, is a cut-out). A photo with a clear background is trimmed and set on a square clear canvas with the
    site's margin; a photo with its own background keeps its frame."""
    from PIL import Image
    im = Image.open(io.BytesIO(data)); im.load()
    if im.mode in ("RGBA", "LA", "P"):
        im = im.convert("RGBA"); a = im.getchannel("A")
        if a.getextrema()[0] < 16:
            box = a.point(lambda v: 255 if v > 12 else 0).getbbox()
            if box and (box[2] - box[0]) >= 40 and (box[3] - box[1]) >= 40:
                im = im.crop(box); k = SIDE * FILL / max(im.size)
                im = im.resize((max(1, round(im.width * k)), max(1, round(im.height * k))), Image.LANCZOS)
                canvas = Image.new("RGBA", (SIDE, SIDE), (0, 0, 0, 0))
                canvas.paste(im, ((SIDE - im.width) // 2, (SIDE - im.height) // 2), im)
                out = io.BytesIO(); canvas.save(out, "WEBP", quality=84, method=5); return out.getvalue(), True
    im = im.convert("RGB"); im.thumbnail((SIDE, SIDE), Image.LANCZOS)
    out = io.BytesIO(); im.save(out, "WEBP", quality=82, method=5); return out.getvalue(), False


def upload(name, data):
    key = os.environ["SUPABASE_SERVICE_KEY"]
    req = urllib.request.Request(SUPA + "/storage/v1/object/products/" + name, data=data, method="POST", headers={
        **H, "Authorization": "Bearer " + key, "apikey": key, "Content-Type": "image/webp", "x-upsert": "true",
        "Cache-Control": "max-age=31536000"})
    for n in range(3):
        try:
            urllib.request.urlopen(req, timeout=60).read(); return
        except Exception as e:  # noqa: BLE001
            err = e; time.sleep(2 + n * 5)
    raise RuntimeError("upload %s: %s" % (name, err))


def photo(key, rec, dry):
    """The stored photo's address for one item (downloads the sheet's photo at full size)."""
    data, cut = fit(get(rec["src"] + "=s0"))
    name = "pc2/%s-%s-%s.webp" % (key, rec["id"], "t1" if cut else "p1")
    if not dry: upload(name, data)
    return PUB + name


def main():
    ap = argparse.ArgumentParser(); ap.add_argument("key", choices=sorted(SITES))
    ap.add_argument("--limit", type=int, default=0); ap.add_argument("--no-photos", action="store_true")
    ap.add_argument("--threads", type=int, default=12); ap.add_argument("--pages", default="", help="a folder of saved tab-<gid>.html pages (tests)")
    a = ap.parse_args(); S = SITES[a.key]
    out_path = os.path.join(ROOT, "data", "sites", a.key + ".json")
    old = {}
    if os.path.exists(out_path):
        old = {r["id"]: r for r in json.load(open(out_path, encoding="utf8")).get("items", [])}
    items = {}
    for gid, _, _ in S["tabs"]:
        if a.pages: page = open(os.path.join(a.pages, "tab-%s.html" % gid), encoding="utf8", errors="replace").read()
        else: page = get("https://docs.google.com/spreadsheets/d/%s/htmlview/sheet?headers=true&gid=%s" % (S["sheet"], gid)).decode("utf8", "replace")
        n0 = len(items); read_tab(page, gid, items)
        print("tab %s: %d new items" % (gid, len(items) - n0), flush=True)
    if len(items) < 500: sys.exit("only %d items read: the sheet's pages look different, nothing written" % len(items))
    tab_cat = {g: c for g, _, c in S["tabs"]}; order = {g: n for n, (g, _, _) in enumerate(S["tabs"])}
    rows, skipped = {}, 0
    for x, r in items.items():
        name = clean_name(r["name"])
        if not name or r["usd"] is None or not r["src"] or not 0.5 <= r["usd"] <= 3000: skipped += 1; continue
        own = [g for g in r["tabs"] if tab_cat[g]]                      # its own tab, not Trending or Latest
        football = S.get("football") in r["tabs"]
        brand, title = brand_title(name, football)
        cny = int(round(r["usd"] * RATE))
        if re.fullmatch(r"[\d\s]*", title): skipped += 1; continue
        rows[x] = {"id": x, "platform": r["platform"], "cat": cat_of(title, tab_cat[own[0]] if own else "", brand), "brand": brand,
                   "title": title, "price": cny, "usd": round(r["usd"], 2), "qc": 0, "seller": "Weidian", "rating": 0, "views": 0,
                   "variants": [["Standard", cny]], "img": "", "g": "w" if WOMEN.search(name) else "m", "itemId": x,
                   "_src": r["src"], "_tab": min(r["tabs"], key=lambda g: order[g])}
    # photos: stored once per find
    todo = []
    for x, row in rows.items():
        o = old.get(x)
        if o and o.get("img"): row["img"] = o["img"]; row["_src"] = o.get("src") or row["_src"]   # the sheet's photo addresses change between reads: a stored photo stays
        else: todo.append(x)
    if a.limit: todo = todo[:a.limit]
    print("items %d (skipped %d), photos to store %d" % (len(rows), skipped, len(todo)), flush=True)
    if not a.no_photos and todo:
        dry = not os.environ.get("SUPABASE_SERVICE_KEY")
        if dry: print("SUPABASE_SERVICE_KEY is not set: photos are made but not stored", flush=True)
        done = bad = 0; t0 = time.time()
        with cf.ThreadPoolExecutor(a.threads) as ex:
            futs = {ex.submit(photo, a.key, {"id": x, "src": rows[x]["_src"]}, dry): x for x in todo}
            for f in cf.as_completed(futs):
                x = futs[f]
                try: rows[x]["img"] = f.result(); done += 1
                except Exception as e:  # noqa: BLE001
                    bad += 1
                    if bad <= 20: print("  %s: %s" % (x, str(e)[:140]), flush=True)
                if (done + bad) % 250 == 0: print("  %d stored, %d failed, %.0f s" % (done, bad, time.time() - t0), flush=True)
        print("photos: %d stored, %d failed in %.0f s" % (done, bad, time.time() - t0), flush=True)
    # the order the site shows: his Trending and Latest picks first, then the tabs in turn, so a first screen is mixed
    by_tab = {}
    for x, row in rows.items():
        if row["img"]: by_tab.setdefault(row["_tab"], []).append(row)
    lead = [r for g, _, c in S["tabs"] if not c for r in by_tab.pop(g, [])]
    rest, queues = [], [by_tab[g] for g, _, _ in S["tabs"] if g in by_tab]
    while any(queues):
        for q in queues:
            if q: rest.append(q.pop(0))
    final = []
    for row in lead + rest:
        r = {k: v for k, v in row.items() if not k.startswith("_")}; r["src"] = row["_src"]; final.append(r)
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    json.dump({"about": "The finds of the site '%s' (scripts/site_sheet.py): catalogue rows from the creator's own sheet, plus 'src', "
                        "the sheet's photo each stored photo was made from. Never part of index.html on main." % a.key,
               "items": final}, open(out_path, "w", encoding="utf8"), ensure_ascii=False, separators=(",", ":"))
    import collections
    print("written %d rows; categories %s" % (len(final), dict(collections.Counter(r["cat"] for r in final).most_common())))
    print("brands %d: %s" % (len({r["brand"] for r in final}), collections.Counter(r["brand"] for r in final).most_common(40)))
    print("without photo %d" % (len(rows) - len(final)))


if __name__ == "__main__":
    main()
