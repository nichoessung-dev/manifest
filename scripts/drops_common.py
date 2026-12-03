# -*- coding: utf-8 -*-
"""The day's finds for the community channels (scripts/discord_drops.py and telegram_drops.py).

Owner, 1 Dec 2026 ("Better daily posts"): the best finds instead of random ones, the partner store's finds first, never
a hidden or dead find. Until then the bots posted 10 random rows of products.json, hidden and dead ones included.

  pool()       every find a visitor can see (not hidden after reports or the photo check, not a dead or closed listing,
               not a duplicate or a partner look-alike), with a clean cut-out photo, a believable price and a title,
               best first: partner finds (swapped finds and the friend's store), then by views (7 days count double),
               saves and stored QC photos.
  pick()       the day's finds from the pool: none posted before (the channel's own state file), one per model, at most
               2 per brand and 4 per category, so a day is a mix. When everything was posted once, the cycle starts over.
  card_url()   the find's photo on the site's light card (1080 px JPEG in Supabase storage products/drops/<id>.jpg, made
               once): a transparent cut-out on Discord's dark embed or Telegram's black is hard to see. Needs Pillow and
               SUPABASE_SERVICE_KEY; without them the find's own photo is used.

No network except the photo and its upload.
"""
import io, json, os, re, sys, urllib.parse, urllib.request

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from catalog_common import ROOT, load_catalog  # noqa: E402

SITE = "https://www.puroclassico.com"
SUPA = "https://uptpghuduqjqmrxwatbm.supabase.co"
KEY = os.environ.get("SUPABASE_SERVICE_KEY", "").strip()
UA = {"User-Agent": "Mozilla/5.0 (PuroClassicoDrops)"}
# a clean cut-out photo, as functions/_lib/photo_tiles.js CUT_RX and scripts/pins.py (the path of the photo link)
CUT_RX = re.compile(r"^/(?:storage/v1/object/public/products|img/m)/pc2/[\w-]+-[et]1(?:\.v[\w-]+)?\.webp$|^/img/(?:rl|fr|cut)/[\w-]+-e1\.webp$"
                    r"|^/storage/v1/object/public/products/store2/[\w.-]+-t1\.webp$|^/storage/v1/object/public/products/pc/[\w-]+\.webp$"
                    r"|^/img/p2?/[\w-]+\.webp$")
COLOURS = {"black", "white", "navy", "grey", "gray", "blue", "beige", "brown", "green", "cream", "red", "pink", "khaki", "olive"}
PER_BRAND, PER_CAT = 2, 4


def load(path, default):
    try:
        with open(os.path.join(ROOT, path), encoding="utf-8") as f:
            return json.load(f)
    except Exception:
        return default


def clean_photo(img):
    return bool(CUT_RX.match(urllib.parse.urlparse(str(img or "")).path))


def sane(p):
    """A price a shopper believes (scripts/pins.py sane)."""
    usd, t = float(p.get("usd") or 0), (p.get("title") or "").lower()
    low = 20 if "watch" in t else 10 if p.get("cat") in ("Bags", "Shoes", "Outerwear") else 4
    return low <= usd <= 600


def clean_title(t):
    """Never the words replica, fake or 1:1 (CLAUDE.md copy rules; Margiela's Replica line is the GAT)."""
    t = re.sub(r"(?i)\breplica\b", "GAT", t or "")
    return re.sub(r"\s+", " ", re.sub(r"(?i)\b(fake|1:1)\b", "", t)).strip()


def name(p):
    t, b = clean_title(p.get("title")), p.get("brand") or ""
    return t if not b or b.lower() in t.lower() else "%s %s" % (b, t)


def model(p):
    ws = re.findall(r"[a-z]{3,}", (p.get("title") or "").lower())
    return (p.get("brand") or "") + "|" + " ".join(sorted(set(w for w in ws if w not in COLOURS)))


def pool():
    items = load_catalog()[1]
    sw = load("data/link_swaps.json", {}) or {}
    gone = set(map(str, (load("data/reported.json", {}) or {}).get("hidden") or []))
    gone |= set(map(str, (load("data/link_health.json", {}) or {}).get("dead") or []))
    gone |= set(map(str, sw.get("hide") or []))
    partner = set(map(str, (sw.get("swaps") or {}).keys())) | set(map(str, (load("data/friend_finds.json", {}) or {}).get("ids") or []))
    stats = (load("data/stats.json", {}) or {}).get("p") or {}
    bank = (load("data/qc_bank.json", {}) or {}).get("items") or {}
    out = []
    for p in items:
        i = str(p.get("id"))
        if i in gone or not p.get("title") or not clean_photo(p.get("img")) or not sane(p):
            continue
        v = list(stats.get(i) or []) + [0, 0, 0, 0]
        b = bank.get(str(p["qs"])) if p.get("qs") else bank.get("%s/%s" % (p.get("platform"), p.get("itemId") or i))   # qs: moved, its old listing's photos
        stored = b[1] if isinstance(b, list) and len(b) > 1 else 0
        q = dict(p, _id=i, _qc=stored, _partner=i in partner)   # _qc: the QC photos the site stores and shows (owner, 2 Dec 2026: "only say the amount we have on the website")
        q["_score"] = 2 * v[2] + v[1] + 8 * v[3] + 0.05 * v[0] + (5 if stored else 0)
        out.append(q)
    out.sort(key=lambda q: (not q["_partner"], -q["_score"], q["_id"]))
    return out


def pick(finds, posted, n):
    """(the day's finds, the posted set to keep): a new cycle starts when fewer than n finds are left."""
    left = [p for p in finds if p["_id"] not in posted]
    if len(left) < n:
        posted, left = set(), list(finds)
    out, models, brands, cats = [], set(), {}, {}
    for p in left:
        b, c, m = p.get("brand") or "", p.get("cat") or "", model(p)
        if m in models or brands.get(b, 0) >= PER_BRAND or cats.get(c, 0) >= PER_CAT:
            continue
        out.append(p); models.add(m); brands[b] = brands.get(b, 0) + 1; cats[c] = cats.get(c, 0) + 1
        if len(out) >= n:
            break
    return out, posted


def img_url(p):
    u = p.get("img") or ""
    return SITE + u if u.startswith("/") else u


def link(p, source):
    return "%s/product/%s?utm_source=%s&utm_medium=social&utm_campaign=drop" % (SITE, urllib.parse.quote(p["_id"]), source)   # campaign tags: counted on /admin


def facts(p):
    """["Ralph Lauren", "Tops", "306 QC photos"]: the small line under a find's name."""
    return [x for x in (p.get("brand") or "", p.get("cat") or "", ("%d QC photos" % p["_qc"]) if p["_qc"] >= 2 else "") if x]


def price(p):
    usd = float(p.get("usd") or 0)
    return "$%d" % round(usd) if usd else ""


def card_image(p):
    """JPEG bytes: the find's cut-out, centred on the site's light studio card (1080 px square)."""
    from PIL import Image
    src = Image.open(io.BytesIO(urllib.request.urlopen(urllib.request.Request(img_url(p), headers=UA), timeout=40).read())).convert("RGBA")
    src = src.crop(src.getbbox() or (0, 0, src.width, src.height))
    W, pad = 1080, 130
    k = min((W - 2 * pad) / src.width, (W - 2 * pad) / src.height)
    src = src.resize((max(1, int(src.width * k)), max(1, int(src.height * k))), Image.LANCZOS)
    im = Image.new("RGB", (W, W), (237, 234, 229))
    im.paste(src, ((W - src.width) // 2, (W - src.height) // 2), src)
    buf = io.BytesIO(); im.save(buf, "JPEG", quality=88)
    return buf.getvalue()


def card_url(p):
    """The find's photo on a light card, made once and kept; the find's own photo when that is not possible."""
    public = "%s/storage/v1/object/public/products/drops/%s.jpg" % (SUPA, p["_id"])
    try:
        req = urllib.request.Request(public, headers=UA, method="HEAD")
        if urllib.request.urlopen(req, timeout=20).status == 200:
            return public
    except Exception:
        pass
    if not KEY:
        return img_url(p)
    try:
        req = urllib.request.Request("%s/storage/v1/object/products/drops/%s.jpg" % (SUPA, p["_id"]), data=card_image(p), method="POST",
                                     headers={"Authorization": "Bearer " + KEY, "apikey": KEY, "Content-Type": "image/jpeg", "x-upsert": "true"})
        urllib.request.urlopen(req, timeout=60).read()
        return public
    except Exception as e:
        print("card skipped for %s: %s" % (p["_id"], str(e)[:120]))
        return img_url(p)


def read_posted(path):
    return set(str(x) for x in load(path, []))


def write_posted(path, posted):
    with open(os.path.join(ROOT, path), "w", encoding="utf-8") as f:
        json.dump(sorted(posted), f)


if __name__ == "__main__":   # python scripts/drops_common.py [n]: what the next post would be, nothing is sent
    n = int(sys.argv[1]) if len(sys.argv) > 1 else 10
    finds = pool()
    print("finds that pass: %d (partner %d)" % (len(finds), sum(1 for p in finds if p["_partner"])))
    for f in ("discord_posted.json", "telegram_posted.json"):
        day, _ = pick(finds, read_posted(f), n)
        print("\nnext for %s:" % f)
        for p in day:
            print("  %s%s | %s | %s" % ("* " if p["_partner"] else "  ", name(p), " · ".join(facts(p)), price(p)))
