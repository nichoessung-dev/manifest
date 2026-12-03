# -*- coding: utf-8 -*-
"""
"puroclassico.com" on the QC photos Haul Helper's lookups bring in (owner, 1 Dec 2026: the photos that show up should
carry our mark in the corner; 3 Dec 2026, asked which mark: "i want 'puroclassico.com' only", so the small text pill
the site's clean QC photos carry, not the QR badge).

functions/api/qc.js (&live=1) stores the photos of a looked-up item clean, in Supabase products/qc-x/, and leaves a
note products/qc-x/todo/<storefront>-<id>. This job takes those notes: it puts the pill in the top-right corner of each
photo (scripts/qc_badge.py stamp), stores it under the same name, marks the item's record ("badged", "mark": "pill",
"b": the number the photo links carry as ?b=, so nobody keeps seeing an older copy) and removes the note. A function on
Cloudflare cannot draw on a photo, which is why this is a job and not part of the lookup; until it has run a new item's
photos show without the pill. The workflow (qc-x-badge.yml) rides on the Finds carousel, every 15 minutes.

  python scripts/qc_x_badge.py                 the items with a note
  python scripts/qc_x_badge.py --all           every stored item that carries no mark yet (a slow full pass)
  python scripts/qc_x_badge.py --redo          the items that got the QR badge on 1 to 3 Dec 2026: their photos are
                                               fetched clean again from repsapi.pl (one lookup each) and get the pill
  python scripts/qc_x_badge.py weidian-123     these items

Needs SUPABASE_SERVICE_KEY; --redo also REPSAPI_KEY.
"""
import io, json, os, re, sys, urllib.error, urllib.request

from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from qc_badge import stamp

SUPA = "https://uptpghuduqjqmrxwatbm.supabase.co"
OBJ = SUPA + "/storage/v1/object/products/qc-x/"
NAME = re.compile(r"^(weidian|taobao|1688)-[1-9][0-9]{5,19}$")
MAX_ITEMS = 400   # a run
MIN_SIDE = 480    # as the lookup and the QC bank: smaller photos are never kept
B = 2             # ?b= on the photo links of an item marked by this version (1 was the QR badge)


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


def fetch(url):
    return urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 PuroClassicoQC/1.0"}), timeout=40).read()


def clean_again(item, n):
    """The item's first n QC photos, clean, from repsapi.pl (the order the lookup kept them in), or None."""
    from repsapi_qc import photos, ready
    if not ready(): print("  %s: REPSAPI_KEY is not set" % item); return None
    sf, iid = item.split("-", 1)
    st, _, links = photos(sf, iid, limit=n + 4)
    if st != 200: print("  %s: repsapi.pl answered %s" % (item, st)); return None
    out = []
    for u in links:
        if len(out) >= n: break
        try:
            im = Image.open(io.BytesIO(fetch(u))).convert("RGB")
            if max(im.size) >= MIN_SIDE: out.append(im)
        except Exception as e: print("   photo not fetched: %s" % str(e)[:80])
    return out if len(out) == n else None


def save(name, im):
    buf = io.BytesIO(); im.save(buf, "WEBP", quality=76, method=6)   # about the size the photo came in
    put(name, buf.getvalue(), "image/webp", "max-age=31536000")


def badge_item(item, redo=False):
    """True when the item's photos carry the pill now (or nothing was left to do)."""
    try:
        meta = json.loads(get(item + ".json"))
    except urllib.error.HTTPError as e:
        print("  %s: no record (%s)" % (item, e.code)); return e.code in (400, 404)
    files = [f for f in (meta.get("files") or []) if re.match(r"^%s-\d\.webp$" % re.escape(item), str(f))]
    if not files or meta.get("mark") == "pill": return True
    again = bool(meta.get("badged"))            # the QR badge is on these photos: only a clean copy can take the pill
    if again:
        if not redo: return True
        ims = clean_again(item, len(files))
        if ims is None: return False
    else:
        ims = [Image.open(io.BytesIO(get(f))) for f in files]
    for f, im in zip(files, ims): save(f, stamp(im))
    meta.update({"badged": True, "mark": "pill", "b": B})
    put(item + ".json", json.dumps(meta).encode(), "application/json", "max-age=60")
    print("  %s: puroclassico.com on %d photos%s" % (item, len(files), " (fetched clean again)" if again else ""))
    return True


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    redo = "--redo" in sys.argv
    every = redo or "--all" in sys.argv
    notes = []
    if args:
        items = [a for a in args if NAME.match(a)]
    elif every:
        items = [n[:-5] for n in listing("qc-x/") if n.endswith(".json") and NAME.match(n[:-5])]
    else:
        notes = [n for n in listing("qc-x/todo/") if NAME.match(n)]
        items = list(notes)
    print("items to look at: %d" % len(items))
    ok = bad = 0
    for item in items[:MAX_ITEMS]:
        try:
            if badge_item(item, redo):
                ok += 1
                if item in notes or args or every: drop("todo/" + item)
            else: bad += 1
        except Exception as e:
            bad += 1; print("  %s: failed, it stays for the next run (%s)" % (item, str(e)[:120]))
    print("done: %d, failed: %d, left for the next run: %d" % (ok, bad, max(0, len(items) - MAX_ITEMS)))
    if bad and not ok: sys.exit(1)


if __name__ == "__main__":
    main()
