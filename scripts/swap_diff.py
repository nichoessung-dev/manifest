# -*- coding: utf-8 -*-
"""The old link against his link (owner, 1 Dec 2026: a "difference" sort in Your store on /partner, "lowest difference,
highest difference ... and see the difference on the product").

For every swapped find whose own listing (the old link, its catalogue row) is not his item, this reads the old link's
price now, so /partner can show it next to his item's price (data/link_swaps.json "price", the price the site shows):
  Weidian        Weidian's public item API, the cheapest real variant (scripts/price_rule.py, as the Prices workflow)
  1688, Taobao   repsapi.pl Item Lookup (REPSAPI_KEY, the low price) when the key is set, else the original's price on
                 record (data/originals.json)
An old link that does not answer keeps the price read last time ("at" says when). His own finds that were never on
another link have no old link and are left out.

Writes data/swap_diff.json {"updated", "about", "items": {find id: [old platform, old item id, old cny, his cny, at]}}

  python scripts/swap_diff.py [--limit N] [--only weidian|other]
"""
import argparse, collections, json, os, sys, time
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from catalog_common import ROOT, load_catalog, load_json, save_json  # noqa: E402
import bake_swaps  # noqa: E402  (weidian_price: the same rule the site's prices follow)

OUT = os.path.join(ROOT, "data", "swap_diff.json")
PAUSE = 0.35


SEEN = collections.Counter()   # what repsapi.pl answered, per platform (counts only: Actions logs are public)
SHAPE = {}


def shape(v, depth=0):
    """The layout of an answer: keys and types, numbers as they are, never text (it can hold links)."""
    if depth > 3: return "..."
    if isinstance(v, dict): return "{" + ", ".join("%s: %s" % (k, shape(x, depth + 1)) for k, x in list(v.items())[:14]) + "}"
    if isinstance(v, list): return "[%d x %s]" % (len(v), shape(v[0], depth + 1) if v else "-")
    if isinstance(v, bool) or v is None: return str(v)
    if isinstance(v, (int, float)): return repr(v)
    return "text"


def other_price(pl, item_id):
    """The low price of a 1688 or Taobao listing from repsapi.pl Item Lookup, or None (no key, no answer, no price)."""
    if not os.environ.get("REPSAPI_KEY"): return None
    import repsapi_qc
    for wait in (0, 5, 15):
        if wait: time.sleep(wait)
        st, d = repsapi_qc.lookup(pl, item_id)
        if st != 429: break
    pr = (d or {}).get("price")
    if not isinstance(pr, dict): pr = {"low": pr}   # a plain number or text
    try:
        v = float(str(pr.get("low") or pr.get("min") or pr.get("high") or pr.get("max") or 0).replace(",", ""))
    except Exception:
        v = 0
    if st != 200: SEEN[pl + " http %s" % st] += 1
    elif v > 0: SEEN[pl + " price"] += 1
    else:
        SEEN[pl + " no price"] += 1
        if pl not in SHAPE: SHAPE[pl] = shape(d)   # the answer's layout, types only (no links, no values but numbers)
    return round(v, 2) if st == 200 and v > 0 else None


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--limit", type=int, default=0)
    ap.add_argument("--only", choices=["weidian", "other"], default=None)
    a = ap.parse_args()
    _, items, _, _ = load_catalog()
    by = {str(p["id"]): p for p in items}
    sw = load_json(os.path.join(ROOT, "data", "link_swaps.json"), {}) or {}
    swaps, his_price = sw.get("swaps") or {}, sw.get("price") or {}
    orig = (load_json(os.path.join(ROOT, "data", "originals.json"), {}) or {}).get("finds") or {}
    old = (load_json(OUT, {}) or {}).get("items") or {}
    todo = []
    for fid, (hpl, hid) in swaps.items():
        p = by.get(fid)
        if not p: continue
        pl, iid = p.get("platform"), str(p.get("itemId") or fid)
        if pl == hpl and iid == str(hid): continue        # his own item: no old link
        if a.only == "weidian" and pl != "weidian": continue
        if a.only == "other" and pl == "weidian": continue
        todo.append((fid, pl, iid))
    if a.limit: todo = todo[:a.limit]
    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")

    def one(t):
        fid, pl, iid = t
        time.sleep(PAUSE)
        v = bake_swaps.weidian_price(iid) if pl == "weidian" else other_price(pl, iid)
        if v is None and pl != "weidian" and fid in orig and str(orig[fid][1]) == iid:
            v = float(orig[fid][2])   # the original's price on record (scripts/apply_originals.py)
        return fid, pl, iid, v

    got = miss = 0
    # Weidian with 3 at a time; 1688 and Taobao one at a time (repsapi.pl Pro allows 240 a minute: REPSAPI_PAUSE 0.3,
    # three at a time got most of them refused on 1 Dec 2026)
    wd, other = [t for t in todo if t[1] == "weidian"], [t for t in todo if t[1] != "weidian"]
    with ThreadPoolExecutor(3) as ex: res = list(ex.map(one, wd))
    with ThreadPoolExecutor(1) as ex: res += list(ex.map(one, other))
    if True:
        for fid, pl, iid, v in res:
            hp = his_price.get(fid)
            his = float(hp[1]) if isinstance(hp, list) and len(hp) > 1 and hp[1] else None
            if v:
                old[fid] = [pl, iid, round(float(v), 2), his, today]; got += 1
            else:
                miss += 1
                if fid in old and old[fid][1] == iid: old[fid][3] = his   # keep the last price read, his price now
    live = set(swaps)
    items_out = {k: v for k, v in sorted(old.items()) if k in live}
    save_json(OUT, {"updated": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
                    "about": "Swapped finds: the old link's price (the find's own listing before his item) next to his "
                             "item's price, both in yuan (scripts/swap_diff.py, owner 1 Dec 2026, the difference sort in "
                             "Your store on /partner). [old platform, old item id, old price, his price, day read]",
                    "items": items_out})
    print("old links: %d to read, %d priced now, %d not answering (last price kept); %d on file" % (len(todo), got, miss, len(items_out)))
    for k, n in sorted(SEEN.items()): print("  repsapi.pl %s: %d" % (k, n))
    for k, v in sorted(SHAPE.items()): print("  repsapi.pl %s answer without a price: %s" % (k, v))


if __name__ == "__main__":
    main()
