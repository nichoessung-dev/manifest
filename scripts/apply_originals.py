# -*- coding: utf-8 -*-
"""Move finds from a reseller's Weidian listing to the ORIGINAL seller's listing (owner, 29 Nov 2026: "Find the originals").

Some finds were imported from Weidian shops that resell other sellers' items at a markup (five shops, 1,626 finds, found
by the whole-sheet reseller check). Each one's main photo went through an agent's image search (1688), and a CLIP
model compared the photos. data/originals.json holds the sure matches:

  {"finds": {"<find id>": ["1688", "<original item id>", <price in yuan>, <photo similarity>]}}

For each find this rewrites only its own catalogue row in index.html (the pc-catalog block): platform, itemId, price,
usd, seller and variants. Its id, photo, title, category and the members' saved stars stay as they are, so its product
page keeps its address and the Buy buttons open the original listing at the original price.
Rows that are not Weidian any more (switched before) are left alone, so it is safe to run again.
Also takes the switched finds off the Weidian link check's dead and sold-out lists (data/link_health.json): that check
only looks at Weidian listings, so an old "dead" would otherwise hide a find that now has a live listing.

  python scripts/apply_originals.py [--dry]      then gen_catalog.py and sync_catalog.py (the catalog-sync workflow
                                                 does both on a push of index.html)
"""
import argparse, json, os, re, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from catalog_common import ROOT, load_catalog  # noqa: E402

RATE = 7.142857                      # CNY per USD, the catalogue's own rate (import_friend.py, import_archive.py)
SELLER = {"1688": "1688 Marketplace", "taobao": "Taobao Marketplace"}
DATA = os.path.join(ROOT, "data", "originals.json")
HEALTH = os.path.join(ROOT, "data", "link_health.json")


def dump(o):
    """A row exactly as the catalogue writes it (compact, UTF-8, "</" escaped): every untouched row round-trips."""
    return json.dumps(o, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")


def span(raw, pid):
    """(start, end) of the one row with this id (rows have no nested {}); None when it is missing or not unique."""
    key = '"id":%s' % json.dumps(str(pid))
    k = raw.find(key)
    if k < 0 or raw.find(key, k + 1) >= 0:
        return None
    return raw.rfind("{", 0, k), raw.find("}", k) + 1


def price_of(cny):
    """Whole yuan from 10 up, one decimal below (as import_archive.py)."""
    return int(round(cny)) if cny >= 10 else round(cny, 1)


def switched(row, plat, item, cny):
    """The row moved to the original listing, keys in the catalogue's order (itemId right after platform)."""
    price = price_of(float(cny))
    out = {}
    for k, v in row.items():
        if k == "itemId":
            continue
        out[k] = v
        if k == "platform":
            out[k] = plat
            out["itemId"] = str(item)
    out["price"] = price
    out["usd"] = round(price / RATE, 2)
    out["seller"] = SELLER[plat]
    out["variants"] = [["Standard", price]]     # the reseller's variant names and prices are not the original's
    # its QC photos stay those of the listing it had (owner, 2 Dec 2026: "use the original link with the qc photos from the
    # reseller link since its the same product"): "qs" names that listing for the QC bank, the app and the pages
    if not row.get("qs"):
        out["qs"] = "%s/%s" % (row.get("platform") or "weidian", str(row.get("itemId") or row["id"]).lstrip("0"))
    return out


def his_finds():
    """The partner's finds: his store's (data/friend_finds.json) and every swapped one (data/link_swaps.json). A hard rule
    (owner, 2 Dec 2026: "never touch my friends finds this is a hard rule"): this script never changes their rows."""
    out = set()
    try:
        d = json.load(open(os.path.join(ROOT, "data", "friend_finds.json"), encoding="utf-8"))
        out |= set(map(str, (d.get("ids") or d.get("items") or d) if isinstance(d, dict) else d))
    except (OSError, ValueError):
        sys.exit("data/friend_finds.json could not be read: nothing switched (his finds must be known)")
    try:
        out |= set(map(str, (json.load(open(os.path.join(ROOT, "data", "link_swaps.json"), encoding="utf-8")).get("swaps") or {})))
    except (OSError, ValueError):
        sys.exit("data/link_swaps.json could not be read: nothing switched (his swaps must be known)")
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--dry", action="store_true")
    a = ap.parse_args()
    finds = (json.load(open(DATA, encoding="utf-8")).get("finds") or {})
    html, items, s, e = load_catalog()
    raw = html[s:e]
    by_id = {p["id"]: p for p in items}
    done, skip = [], {}
    his = his_finds()
    for pid, (plat, item, cny, sim) in sorted(finds.items()):
        p = by_id.get(pid)
        why = ("not in the catalogue" if not p else "his find or swapped (never touched)" if str(pid) in his else
               "already switched" if p.get("platform") != "weidian" else
               "unknown platform" if plat not in SELLER else "bad item id" if not re.fullmatch(r"\d{6,20}", str(item)) else
               "price out of range" if not 5 <= float(cny) < 99999 else None)
        if why:
            skip[why] = skip.get(why, 0) + 1
            continue
        sp = span(raw, pid)
        if not sp or raw[sp[0]:sp[1]] != dump(p):
            skip["row not found exactly"] = skip.get("row not found exactly", 0) + 1
            continue
        raw = raw[:sp[0]] + dump(switched(p, plat, item, cny)) + raw[sp[1]:]
        done.append(pid)
    json.loads(raw)                                   # still valid JSON
    print("switched %d, left %s" % (len(done), skip or "none"))
    if a.dry or not done:
        return
    open(os.path.join(ROOT, "index.html"), "w", encoding="utf-8").write(html[:s] + raw + html[e:])
    try:
        h = json.load(open(HEALTH, encoding="utf-8"))
        gone = set(done)
        n = sum(1 for k in ("dead", "sold_out") for i in h.get(k) or [] if i in gone)
        for k in ("dead", "sold_out"):
            h[k] = [i for i in h.get(k) or [] if i not in gone]
        if n:
            json.dump(h, open(HEALTH, "w"), separators=(",", ":"))
            print("off the dead and sold-out lists: %d" % n)
    except FileNotFoundError:
        pass


if __name__ == "__main__":
    main()
