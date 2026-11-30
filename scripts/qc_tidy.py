# -*- coding: utf-8 -*-
"""Drop the small QC photos from the bank (owner, 30 Nov 2026: "the quality here is terrible fix it").

repsapi.pl has the QC photos of some finds only at 256x144 (asking for a bigger size gives the same), and the product view
blew them up into a blur. This reads every stored photo of the banked finds (products/qc/<key>-<k>.webp, k = 0..n-1):
a photo whose long side is under MIN_SIDE, or that is missing, leaves; the rest are stored again as 0..m-1 in their order
and the bank says m. A find left with none counts as not banked (its QC badge and tab go) until a better source has
photos for it: its "checked" day is cleared so qualit.ly and Oopbuy are asked on the next run, while repsapi.pl, which
only has the small ones, is not asked again for 90 days ("rep:" day). "small:<key>" records the day it was tidied.
scripts/qc_bank.py store() leaves small photos out from now on (MIN_SIDE there too).

  python scripts/qc_tidy.py [--dry] [--all]     SUPABASE_SERVICE_KEY; default: the finds banked from repsapi.pl
"""
import hashlib, io, json, os, sys, time, urllib.error, urllib.request
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import qc_bank as Q  # noqa: E402

MIN_SIDE = Q.MIN_SIDE
PUB = Q.SUPA + "/storage/v1/object/public/products/qc/"


def fetch(name):
    """The stored photo's bytes and size, or (None, None) when it is missing; a fresh copy, not a cached one."""
    for t in range(4):
        try:
            b = Q.get(PUB + name + "?tidy=%d" % int(time.time()), timeout=30)
            return b, Image.open(io.BytesIO(b)).size
        except urllib.error.HTTPError as e:
            if e.code in (400, 404): return None, None
        except Exception:
            pass
        time.sleep(1 + t)
    return None, None


def retry(fn, *a):
    """Supabase answers 429 when asked too fast (30 Nov 2026: the first run stopped on it): wait and try again."""
    for t in range(6):
        try: return fn(*a)
        except urllib.error.HTTPError as e:
            if e.code not in (429, 500, 502, 503, 504) or t == 5: raise
        except Exception:
            if t == 5: raise
        time.sleep(2 * (t + 1))


def remove(names):
    key = os.environ["SUPABASE_SERVICE_KEY"]
    req = urllib.request.Request(Q.SUPA + "/storage/v1/object/products", method="DELETE",
                                 data=json.dumps({"prefixes": ["qc/" + n for n in names]}).encode(),
                                 headers={**Q.UA, "Authorization": "Bearer " + key, "apikey": key, "Content-Type": "application/json"})
    urllib.request.urlopen(req, timeout=60).read()


def tidy(key, n, dry):
    base = key.replace("/", "-")
    got = [fetch("%s-%d.webp" % (base, k)) for k in range(n)]
    # the same photo twice (a run that stopped half way had moved it down already) is kept once
    keep, seen = [], set()
    for k, (b, s) in enumerate(got):
        if not b or max(s) < MIN_SIDE: continue
        h = hashlib.sha1(b).hexdigest()
        if h in seen: continue
        seen.add(h); keep.append((k, b))
    if len(keep) == n: return key, n, n, 0
    try:
        if not dry:
            for i, (k, b) in enumerate(keep):
                if i != k: retry(Q.upload, "%s-%d.webp" % (base, i), b)
            extra = ["%s-%d.webp" % (base, k) for k in range(len(keep), n)]
            if extra:
                try: retry(remove, extra)
                except Exception as e: print("   %s: could not delete the extra files (%s)" % (key, str(e)[:60]))
    except Exception as e:   # this find stays as the bank has it; the next run tries again
        print("   %s: not stored again (%s)" % (key, str(e)[:80])); return key, n, n, 0
    return key, n, len(keep), sum(1 for b, _ in got if not b)


def main():
    dry, every = "--dry" in sys.argv, "--all" in sys.argv
    bank = json.load(open(Q.BANK, encoding="utf-8")); items, checked = bank["items"], bank["checked"]
    keys = [k for k, v in items.items() if isinstance(v, list) and int(v[1]) > 0 and (every or checked.get("rep:" + k))]
    print("%d banked finds to read (%s)" % (len(keys), "all sources" if every else "from repsapi.pl"), flush=True)
    now = datetime.now(timezone.utc); today = now.date().isoformat()
    changed = emptied = photos_out = 0
    with ThreadPoolExecutor(4) as ex:
        for key, n, m, missing in ex.map(lambda k: tidy(k, int(items[k][1]), dry), keys):
            if m == n: continue
            changed += 1; photos_out += n - m
            print("%-28s %d stored, %d kept%s" % (key, n, m, " (%d missing)" % missing if missing else ""), flush=True)
            if dry: continue
            items[key] = [max(int(items[key][0] or 0), m) if m else int(items[key][0] or 0), m]
            checked["small:" + key] = today
            if not m:
                emptied += 1; checked.pop(key, None)   # qualit.ly and Oopbuy try it on the next run
    if not dry: Q.save(bank, now)
    print("summary: %d finds changed, %d photos left out, %d finds have no QC photos now%s" % (changed, photos_out, emptied, " (dry run)" if dry else ""))


if __name__ == "__main__":
    main()
