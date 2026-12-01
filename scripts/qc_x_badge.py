# -*- coding: utf-8 -*-
"""
Our QR badge on the QC photos Haul Helper's lookups bring in (owner, 1 Dec 2026: "make the qc photos that show up be
like this in the corner", with a picture of the badge the site's QC photos carry).

functions/api/qc.js (&live=1) stores the photos of a looked-up item clean, in Supabase products/qc-x/, and leaves a
note products/qc-x/todo/<storefront>-<id>. This job (qc-x-badge.yml, every 15 minutes) takes those notes: it puts the
badge in the top-right corner of each photo (scripts/qc_badge.py corner), stores it under the same name, marks the
item's record "badged" and removes the note. The site then hands out the photo links with ?b=1, so nobody keeps seeing
an old copy. A function on Cloudflare cannot draw on a photo, which is why this is a job and not part of the lookup;
until it has run (a few minutes) a new item's photos show without the badge.

  python scripts/qc_x_badge.py                 the items with a note
  python scripts/qc_x_badge.py --all           every stored item that is not badged yet (a slow full pass)
  python scripts/qc_x_badge.py weidian-123     these items

Needs SUPABASE_SERVICE_KEY.
"""
import io, json, os, re, sys, urllib.error, urllib.request

from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from qc_badge import corner

SUPA = "https://uptpghuduqjqmrxwatbm.supabase.co"
OBJ = SUPA + "/storage/v1/object/products/qc-x/"
NAME = re.compile(r"^(weidian|taobao|1688)-[1-9][0-9]{5,19}$")
MAX_ITEMS = 400   # a run


def _h(extra=None):
    k = os.environ["SUPABASE_SERVICE_KEY"]
    return {"Authorization": "Bearer " + k, "apikey": k, "User-Agent": "PuroClassicoQC/1.0", **(extra or {})}


def get(name):
    """An object's bytes, read with the key (not through the public CDN, which may hold an old copy)."""
    return urllib.request.urlopen(urllib.request.Request(OBJ + name, headers=_h()), timeout=40).read()


def put(name, data, ctype, cache):
    req = urllib.request.Request(OBJ + name, data=data, method="POST", headers=_h({"Content-Type": ctype, "x-upsert": "true", "Cache-Control": cache}))
    urllib.request.urlopen(req, timeout=60).read()


def drop(name):
    req = urllib.request.Request(SUPA + "/storage/v1/object/products", method="DELETE", headers=_h({"Content-Type": "application/json"}),
                                 data=json.dumps({"prefixes": ["qc-x/" + name]}).encode())
    try: urllib.request.urlopen(req, timeout=40).read()
    except Exception as e: print("   note not removed (%s): %s" % (name, str(e)[:80]))


def listing(prefix):
    out, off = [], 0
    while True:
        req = urllib.request.Request(SUPA + "/storage/v1/object/list/products", method="POST", headers=_h({"Content-Type": "application/json"}),
                                     data=json.dumps({"prefix": prefix, "limit": 1000, "offset": off}).encode())
        pg = json.loads(urllib.request.urlopen(req, timeout=60).read())
        out += [x["name"] for x in pg if x.get("name")]
        if len(pg) < 1000: return out
        off += 1000


def badge_item(item):
    """True when the item's photos carry the badge now (or nothing was left to do)."""
    try:
        meta = json.loads(get(item + ".json"))
    except urllib.error.HTTPError as e:
        print("  %s: no record (%s)" % (item, e.code)); return e.code in (400, 404)
    if meta.get("badged") or not meta.get("files"): return True
    done = 0
    for f in meta["files"]:
        if not re.match(r"^%s-\d\.webp$" % re.escape(item), str(f)): continue
        im = corner(Image.open(io.BytesIO(get(f))))
        buf = io.BytesIO(); im.save(buf, "WEBP", quality=76, method=6)   # about the size the photo came in
        put(f, buf.getvalue(), "image/webp", "max-age=31536000"); done += 1
    meta["badged"] = True
    put(item + ".json", json.dumps(meta).encode(), "application/json", "max-age=60")
    print("  %s: badge on %d photos" % (item, done))
    return True


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    notes = []
    if args:
        items = [a for a in args if NAME.match(a)]
    elif "--all" in sys.argv:
        items = [n[:-5] for n in listing("qc-x/") if n.endswith(".json") and NAME.match(n[:-5])]
    else:
        notes = [n for n in listing("qc-x/todo/") if NAME.match(n)]
        items = list(notes)
    print("items to look at: %d" % len(items))
    ok = bad = 0
    for item in items[:MAX_ITEMS]:
        try:
            if badge_item(item):
                ok += 1
                if item in notes or args or "--all" in sys.argv: drop("todo/" + item)
            else: bad += 1
        except Exception as e:
            bad += 1; print("  %s: failed, it stays for the next run (%s)" % (item, str(e)[:120]))
    print("done: %d, failed: %d, left for the next run: %d" % (ok, bad, max(0, len(items) - MAX_ITEMS)))
    if bad and not ok: sys.exit(1)


if __name__ == "__main__":
    main()
