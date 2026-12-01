# -*- coding: utf-8 -*-
"""One ready-to-paste Reddit post a day for the old money subreddit (owner, 28 Nov 2026: "how can we make subreddits and
gain traction"; old money niche, a daily post generator, posted by hand from the owner's own account, never by a bot).

Each day has its own kind of post (Oslo date), built from the catalogue, the view counts and the QC photo bank:
  Mon  top10   the 10 most viewed old money finds of the last 7 days
  Tue  qc      one find with its stored buyer QC photos and what to check
  Wed  budget  one piece per category at a low price
  Thu  brand   one old money brand, its best pieces (brands take turns)
  Fri  fit     an outfit: knit or shirt, jacket, trousers, shoes, accessory
  Sat  qc      another QC check
  Sun  saved   the most saved old money finds
Only finds a visitor can see (not hidden, not gone, not a partner look-alike), with a clean cut-out photo, a believable
price and real interest; partner finds first where they pass; a find is used at most once in 30 days
(data/reddit_used.json). Titles never use the words replica, fake or 1:1 (pins.pin_title).

Writes data/reddit_posts.json (the newest 14 posts: date, kind, title, body in Reddit markdown, comment, image link),
the page /reddit (reddit.html) shows them with copy buttons. The collage images go to Supabase storage products/reddit/.

No links in the post itself (1 Dec 2026): Reddit removes most posts that are lists of links to one site (in the
spreadsheet subreddits it removed about a fifth of all posts, and 12 of 14 link posts in one of them), and its spam rule
names accounts that mostly post links to their own business. The post is the content (names, prices, what to check) and
ends with a question; the one link goes in a first comment ("comment"), which the owner posts or leaves out.
A run without --date makes today's post and tomorrow's, so a late GitHub schedule never leaves the page without one.

  python scripts/reddit_post.py [--date 2026-11-29] [--kind qc] [--dry]   (needs SUPABASE_SERVICE_KEY unless --dry)
"""
import argparse, io, json, os, random, re, sys, urllib.request
from datetime import datetime, timedelta
from zoneinfo import ZoneInfo
from PIL import Image, ImageDraw, ImageFont

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from catalog_common import ROOT, load_catalog  # noqa: E402
from pins import clean_photo, sane, pin_title  # noqa: E402
import mailer as M  # noqa: E402  (style_match: the welcome tour's old money brands and words)

SITE = "https://www.puroclassico.com"
SUPA = "https://uptpghuduqjqmrxwatbm.supabase.co"
KEY = os.environ.get("SUPABASE_SERVICE_KEY", "")
TZ = ZoneInfo("Europe/Oslo")
POSTS = os.path.join(ROOT, "data", "reddit_posts.json")
USED = os.path.join(ROOT, "data", "reddit_used.json")
FONT = os.path.join(ROOT, "scripts", "fonts", "Montserrat.ttf")
UA = {"User-Agent": "Mozilla/5.0 (PuroClassicoReddit)"}
WEEK = ["top10", "qc", "budget", "brand", "fit", "qc", "saved"]
BRANDS = ["Ralph Lauren", "Loro Piana", "Lacoste", "Brunello Cucinelli", "Burberry", "Moncler", "Barbour", "Zegna", "Max Mara", "Hermes", "Tom Ford", "Prada"]
CAT_WORD = {"Tops": "Tops", "Outerwear": "Jackets", "Shoes": "Shoes", "Pants": "Trousers", "Shorts": "Shorts", "Bags": "Bags", "Accessories": "Accessories", "Headwear": "Caps and hats"}
QC_CHECK = {  # what to look at in QC photos, per category (the same points as the site's QC guide)
    "Tops": ["logo or embroidery: shape, size and placement", "the neck label and the wash tag", "stitching along the hem and cuffs"],
    "Outerwear": ["zips and snaps: branded pulls, smooth teeth", "fill and loft on puffers", "badge or patch placement", "the inner labels"],
    "Shoes": ["the shape from the side (toe box and heel)", "stitching around the toe and heel", "logo size and placement", "glue marks along the sole"],
    "Pants": ["the wash and colour against the listing", "stitching on pockets and belt loops", "buttons, rivets and zips", "the waistband label"],
    "Bags": ["hardware engraving", "stitching along edges and handles", "the lining", "pattern alignment at the seams"],
    "Accessories": ["engraving depth", "clasp and buckle finish", "colour against the listing"],
}
SHEET = SITE + "/old-money?utm_source=reddit&utm_medium=social"   # the one link, for the first comment
ASK = {"top10": "Which one would you pick first?", "saved": "Anything here you already own? How is it holding up?",
       "budget": "What is the best cheap piece you have found for this look?", "brand": "Which piece of theirs is worth it, and which would you skip?",
       "fit": "What would you swap out?", "qc": "Would you ship it? What else would you check?"}


def load(p, d):
    try: return json.load(open(os.path.join(ROOT, p), encoding="utf-8"))
    except Exception: return d


def font(size):
    f = ImageFont.truetype(FONT, size)
    try: f.set_variation_by_axes([600])
    except Exception: pass
    return f


def finds():
    """The old money finds a visitor can see, with what each needs for a post."""
    items = load_catalog()[1]
    gone = set(map(str, (load("data/reported.json", {}) or {}).get("hidden") or []))
    gone |= set(map(str, (load("data/link_health.json", {}) or {}).get("dead") or []))
    gone |= set(map(str, (load("data/link_swaps.json", {}) or {}).get("hide") or []))
    sw = load("data/link_swaps.json", {}) or {}
    swapped = set(map(str, (sw.get("swaps") or {}).keys())) if isinstance(sw.get("swaps"), dict) else set()
    stats = (load("data/stats.json", {}) or {}).get("p") or {}
    bank = (load("data/qc_bank.json", {}) or {}).get("items") or {}
    out = []
    for p in items:
        i = str(p.get("id"))
        if i in gone or not p.get("title") or not clean_photo(p.get("img")) or not sane(p): continue
        if M.style_match(p, "old") < 2: continue
        v = list(stats.get(i) or []) + [0, 0, 0, 0]
        key = "%s/%s" % (p.get("platform"), p.get("itemId") or i)
        stored = (bank.get(key) or [0, 0])[1] if isinstance(bank.get(key), list) else 0
        q = dict(p, _id=i, _all=v[0], _30=v[1], _7=v[2], _fav=v[3], _qc=stored, _qkey=key, _sw=i in swapped)
        q["_score"] = (1e6 if q["_sw"] else 0) + 2 * v[2] + v[1] + 8 * v[3] + 0.5 * min(int(p.get("qc") or 0), 30) + (5 if stored else 0)
        out.append(q)
    return sorted(out, key=lambda q: -q["_score"])


def name(p):
    t = pin_title(p.get("title") or "")
    b = p.get("brand") or ""
    return t if not b or b.lower() in t.lower() else "%s %s" % (b, t)


def line(p, extra=""):
    qc = int(p.get("qc") or 0)
    bits = ["$%d" % round(float(p.get("usd") or 0))] + (["%d QC photos" % qc] if qc >= 2 else ["QC photos"] if qc else []) + ([extra] if extra else [])
    return "**%s**, %s" % (name(p), ", ".join(bits))


def model(p):
    ws = re.findall(r"[a-z]{3,}", (p.get("title") or "").lower())
    return (p.get("brand") or "") + "|" + " ".join(sorted(set(w for w in ws if w not in ("black", "white", "navy", "grey", "gray", "blue", "beige", "brown", "green", "cream"))))


def pick(pool, n, used, cats=None, per_brand=2):
    """n finds from pool, best first: none used in the last 30 days, one per model, at most per_brand per brand."""
    out, models, brands = [], set(), {}
    for p in pool:
        if p["_id"] in used or model(p) in models or brands.get(p.get("brand"), 0) >= per_brand: continue
        if cats is not None and p.get("cat") not in cats: continue
        out.append(p); models.add(model(p)); brands[p.get("brand")] = brands.get(p.get("brand"), 0) + 1
        if len(out) >= n: break
    return out


def photo(url):
    if url.startswith("/"): url = SITE + url
    req = urllib.request.Request(url, headers=UA)
    return Image.open(io.BytesIO(urllib.request.urlopen(req, timeout=40).read())).convert("RGBA")


def collage(ps, qc=None):
    """A square image: the finds on the site's light card, two or three per row, brand and price under each. qc: QC photo
    links shown next to the one find."""
    W = 1600
    if qc:
        im = Image.new("RGB", (W, W), (237, 234, 229)); d = ImageDraw.Draw(im)
        tile(im, d, ps[0], 0, 0, W // 2, W, label=True)
        for k, u in enumerate(qc[:3]):
            try:
                q = photo(u).convert("RGB"); h = W // 3
                q = q.resize((W // 2, int(q.height * (W // 2) / q.width)))
                y0 = max(0, (q.height - h) // 2); im.paste(q.crop((0, y0, W // 2, y0 + h)), (W // 2, k * h))
            except Exception as e:
                print("qc photo skipped:", e)
        return im
    cols = 2 if len(ps) <= 4 else 3
    rows = (len(ps) + cols - 1) // cols
    cw = W // cols; ch = cw if cols == 3 else W // rows
    im = Image.new("RGB", (W, ch * rows), (237, 234, 229)); d = ImageDraw.Draw(im)
    for k, p in enumerate(ps): tile(im, d, p, (k % cols) * cw, (k // cols) * ch, cw, ch, label=True)
    return im


def tile(im, d, p, x, y, w, h, label=True):
    pad = int(w * 0.08); lab = int(h * 0.18) if label else 0
    try:
        src = photo(p["img"]); box = src.getbbox() or (0, 0, src.width, src.height); src = src.crop(box)
        k = min((w - 2 * pad) / src.width, (h - 2 * pad - lab) / src.height)
        src = src.resize((max(1, int(src.width * k)), max(1, int(src.height * k))), Image.LANCZOS)
        im.paste(src, (x + (w - src.width) // 2, y + pad + (h - 2 * pad - lab - src.height) // 2), src)
    except Exception as e:
        print("photo skipped:", p["_id"], e)
    if label:
        fs = max(22, int(w * 0.055))
        d.text((x + w / 2, y + h - lab), (p.get("brand") or "").upper(), font=font(int(fs * 0.7)), fill=(120, 116, 108), anchor="ma")
        d.text((x + w / 2, y + h - lab + fs * 1.1), "$%d" % round(float(p.get("usd") or 0)), font=font(fs), fill=(16, 18, 26), anchor="ma")


def qc_links(p):
    pl, i = p["_qkey"].split("/", 1)
    return ["%s/storage/v1/object/public/products/qc/%s-%s-%d.webp?b=3" % (SUPA, pl, i, k) for k in range(min(p["_qc"], 3))]


def build(kind, day, pool, used):
    rnd = random.Random(day.toordinal())
    if kind == "top10":
        ps = pick(sorted(pool, key=lambda q: -(q["_sw"] * 1e6 + 2 * q["_7"] + q["_30"])), 10, used)
        body = "The 10 old money finds people looked at most this week, with prices and QC photos where buyers shared them:\n\n" + "\n".join("%d. %s" % (k + 1, line(p)) for k, p in enumerate(ps))
        return "Top 10 old money finds this week (%s)" % day.strftime("%-d %b"), body, ps, collage(ps[:4])
    if kind == "qc":
        ps = pick([p for p in pool if p["_qc"] >= 3 and p.get("cat") in QC_CHECK], 1, used)
        if not ps: return build("budget", day, pool, used)
        p = ps[0]; checks = QC_CHECK.get(p.get("cat"), []) + (["knit texture up close (fuzz or uneven ribbing)"] if re.search(r"(?i)knit|sweater|cardigan|crewneck|jumper", p.get("title") or "") else [])
        body = ("Buyer QC photos of the %s (%s). What to check before it ships:\n\n" % (name(p), "$%d" % round(float(p.get("usd") or 0)))
                + "\n".join("- %s" % c for c in checks))
        return "QC check: %s, $%d" % (name(p), round(float(p.get("usd") or 0))), body, ps, collage(ps, qc=qc_links(p))
    if kind == "budget":
        ps = []
        for c in ["Tops", "Outerwear", "Pants", "Shoes", "Accessories", "Headwear"]:
            cheap = [p for p in pool if p.get("cat") == c and float(p.get("usd") or 0) <= (60 if c in ("Outerwear", "Shoes") else 30)]
            ps += pick(cheap, 1, used | {q["_id"] for q in ps})
        body = "Old money on a budget: one piece per category, all with real interest from buyers on the sheet.\n\n" + "\n".join("- %s: %s" % (CAT_WORD.get(p.get("cat"), p.get("cat")), line(p)) for p in ps)
        return "Old money on a budget: %d pieces, shoes and jackets under $60, the rest under $30" % len(ps), body, ps, collage(ps)
    if kind == "brand":
        order = BRANDS[day.isocalendar()[1] % len(BRANDS):] + BRANDS[:day.isocalendar()[1] % len(BRANDS)]
        for b in order:
            ps = pick([p for p in pool if M.sty_norm(p.get("brand")) == M.sty_norm(b)], 6, used, per_brand=6)
            if len(ps) >= 4: break
        b = ps[0].get("brand")
        body = "%s week: the best %s pieces on the sheet right now, by views and QC photos.\n\n" % (b, b) + "\n".join("- %s" % line(p) for p in ps) + \
            "\n\nSizing: start from your usual size and go one up only when the listing says Asian sizing. Compare the seller's chart with a piece you own."
        return "%s week: the %d best %s pieces on the sheet" % (b, len(ps), b), body, ps, collage(ps)
    if kind == "fit":
        ps, taken = [], set(used)
        for cats in (["Tops"], ["Outerwear"], ["Pants"], ["Shoes"], ["Accessories", "Bags"]):
            got = pick([p for p in pool[:400]] if rnd.random() < 0.5 else pool, 1, taken, cats)
            if got: ps += got; taken.add(got[0]["_id"])
        total = sum(round(float(p.get("usd") or 0)) for p in ps)
        body = "Fit of the week, about $%d for the whole look before shipping:\n\n" % total + "\n".join("- %s: %s" % (CAT_WORD.get(p.get("cat"), p.get("cat")), line(p)) for p in ps)
        return "Fit of the week: %s, about $%d for the whole look" % (", ".join(CAT_WORD.get(p.get("cat"), "").lower() for p in ps[:3]), total), body, ps, collage(ps[:4])
    # saved
    ps = pick(sorted(pool, key=lambda q: -(q["_sw"] * 1e6 + q["_fav"] * 10 + q["_30"])), 8, used)
    body = "The old money finds members saved most:\n\n" + "\n".join("%d. %s" % (k + 1, line(p)) for k, p in enumerate(ps))
    return "Most saved old money finds right now", body, ps, collage(ps[:4])


def upload(path, im):
    buf = io.BytesIO(); im.save(buf, "JPEG", quality=88)
    req = urllib.request.Request(SUPA + "/storage/v1/object/products/" + path, data=buf.getvalue(), method="POST",
                                 headers={"Authorization": "Bearer " + KEY, "apikey": KEY, "Content-Type": "image/jpeg", "x-upsert": "true"})
    urllib.request.urlopen(req, timeout=60).read()
    return SUPA + "/storage/v1/object/public/products/" + path


def comment(kind, ps):
    """The first comment under the post: the one link (a QC post links its find, the others the old money sheet)."""
    if kind == "qc" and ps:
        return "All its buyer QC photos and the buy links for your agent are on its page: %s/product/%s?utm_source=reddit&utm_medium=social#qc" % (SITE, ps[0]["_id"])
    return "Every find here, with QC photos and buy links for your agent, is on the old money sheet: " + SHEET


def make(day, kind, pool, used_map, a):
    """One day's post: build it, store the image, add it to the posts file. Returns the find ids it used."""
    cutoff = (day - timedelta(days=30)).isoformat()
    used = {i for i, d in used_map.items() if d >= cutoff}
    title, body, ps, im = build(kind, day, pool, used)
    kind = "budget" if kind == "qc" and title.startswith("Old money on a budget") else kind   # the qc post fell back
    title = pin_title(title); body = body + "\n\n" + ASK.get(kind, "")
    if a.dry:
        out = os.path.join(a.out, "reddit_%s_%s.jpg" % (day.isoformat(), kind)); im.convert("RGB").save(out, quality=88)
        print("==", day.isoformat(), kind); print(title); print(body); print("comment:", comment(kind, ps)); print("image:", out); return [p["_id"] for p in ps]
    img = upload("reddit/%s-%s.jpg" % (day.isoformat(), kind), im.convert("RGB"))
    posts = [x for x in (load("data/reddit_posts.json", []) or []) if x.get("date") != day.isoformat()]
    posts.append({"date": day.isoformat(), "kind": kind, "title": title, "body": body, "comment": comment(kind, ps), "image": img, "finds": [p["_id"] for p in ps]})
    posts.sort(key=lambda x: x.get("date") or "", reverse=True)
    json.dump(posts[:14], open(POSTS, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(day.isoformat(), kind, "|", title, "| image:", img, "| finds:", len(ps))
    return [p["_id"] for p in ps]


def main():
    ap = argparse.ArgumentParser(); ap.add_argument("--date"); ap.add_argument("--kind"); ap.add_argument("--dry", action="store_true"); ap.add_argument("--out", default=".")
    a = ap.parse_args()
    today = datetime.now(TZ).date()
    days = [datetime.strptime(a.date, "%Y-%m-%d").date()] if a.date else [today, today + timedelta(days=1)]
    if not a.dry and not KEY: sys.exit("SUPABASE_SERVICE_KEY is not set")
    used_map = load("data/reddit_used.json", {}) or {}
    have = {x.get("date") for x in (load("data/reddit_posts.json", []) or []) if x.get("comment")}   # posts made in the new shape
    pool = finds()
    print("old money finds that pass: %d" % len(pool))
    for day in days:
        if not a.date and not a.dry and day.isoformat() in have: continue   # made on an earlier run
        for i in make(day, a.kind or WEEK[day.weekday()], pool, used_map, a): used_map[i] = day.isoformat()
    if a.dry: return
    cutoff = (min(days) - timedelta(days=30)).isoformat()
    json.dump({i: d for i, d in used_map.items() if d >= cutoff}, open(USED, "w"), indent=0, sort_keys=True)


if __name__ == "__main__":
    main()
