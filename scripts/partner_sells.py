# -*- coding: utf-8 -*-
"""What sells in his store (owner, 30 Nov 2026: "here is what my friends store actually sold, can this data help us
determine more what actually sells?"; then "Yes, add it" to the Priority ranking).

The shop's item export (.xls from Weidian: "sales quantity" and "weidian link" per item) becomes data/partner_sells.json:
how well each brand and each item type sells in his store, for the "sells" score of scripts/rank_priority.py. Only these
totals go in the repository (it is public); the export itself, each item's sales, stays outside it.

A group's rate is its units sold per listed item, pulled toward the store's average by PRIOR items, so a brand with 4
items is not trusted like one with 60; lift = rate / average (1 = average, 2 = twice the average). An item is read
through the site's find for it: his own listing, or a find swapped to it (data/link_swaps.json).

  python scripts/partner_sells.py <export.xls>
"""
import collections, json, os, re, sys, time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from catalog_common import ROOT, load_catalog  # noqa: E402
import rank_priority as R  # noqa: E402

PRIOR = 25
OUT = os.path.join(ROOT, "data", "partner_sells.json")


def export_rows(path):
    import xlrd
    sh = xlrd.open_workbook(path).sheets()[0]
    head = [str(sh.cell_value(0, c)).strip().lower() for c in range(sh.ncols)]
    qi = next(i for i, h in enumerate(head) if "sales" in h or "quantity" in h)
    li = next(i for i, h in enumerate(head) if "link" in h or "weidian" in h)
    for r in range(1, sh.nrows):
        m = re.search(r"itemI[dD]=(\d{5,20})", str(sh.cell_value(r, li)))
        try: q = int(float(sh.cell_value(r, qi)))
        except (TypeError, ValueError): continue
        if m: yield m.group(1).lstrip("0"), max(0, q)


def main():
    if len(sys.argv) < 2: sys.exit(__doc__)
    sales = dict(export_rows(sys.argv[1]))
    cat = load_catalog(os.path.join(ROOT, "index.html"))[1]
    by_item = collections.defaultdict(list)
    for p in cat:
        if p.get("platform") == "weidian": by_item[str(p.get("itemId") or p["id"]).lstrip("0")].append(p)
    byid = {p["id"]: p for p in cat}
    swaps = (json.load(open(os.path.join(ROOT, "data", "link_swaps.json"), encoding="utf-8")).get("swaps") or {})
    for pid, v in swaps.items():
        if isinstance(v, list) and len(v) > 1 and v[0] == "weidian" and str(pid) in byid:
            by_item[str(v[1]).lstrip("0")].append(byid[str(pid)])
    g = {"brand": collections.defaultdict(lambda: [0, 0]), "type": collections.defaultdict(lambda: [0, 0])}
    items = units = 0
    for it, q in sales.items():
        ps = by_item.get(it)
        if not ps: continue
        p = ps[0]; b = R.N.fold(p.get("brand") or ""); t = R.item_type(p.get("title"), p.get("brand"), p.get("cat"))
        items += 1; units += q
        if b: g["brand"][b][0] += 1; g["brand"][b][1] += q
        g["type"][t][0] += 1; g["type"][t][1] += q
    base = units / items if items else 0
    lift = lambda n, u: round(((u + PRIOR * base) / (n + PRIOR)) / base, 2) if base else 1.0
    doc = {"about": "How well each brand and item type sells in his store (scripts/partner_sells.py from his shop's export, "
                    "owner 30 Nov 2026): [lift, items listed, units sold]; lift 1 = his average, pulled toward it by %d items. "
                    "Used by scripts/rank_priority.py (the sells score)." % PRIOR,
           "updated": time.strftime("%Y-%m-%d"), "items": items, "units": units, "base": round(base, 4),
           "brand": {k: [lift(n, u), n, u] for k, (n, u) in sorted(g["brand"].items())},
           "type": {k: [lift(n, u), n, u] for k, (n, u) in sorted(g["type"].items())}}
    json.dump(doc, open(OUT, "w", encoding="utf-8"), ensure_ascii=False, indent=1); open(OUT, "a").write("\n")
    top = lambda k: ", ".join("%s %.2f" % (n, v[0]) for n, v in sorted(doc[k].items(), key=lambda kv: -kv[1][0])[:8])
    print("%d of his items on the site, %d units, %.3f a item | brands: %s | types: %s" % (items, units, base, top("brand"), top("type")))


if __name__ == "__main__":
    main()
