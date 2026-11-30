# -*- coding: utf-8 -*-
"""Photo duplicates: the same item listed more than once (owner, 29 Nov 2026: "for the whole site and for /partner we need
to remove duplicate finds, finds that are identical / extremely close to each other ... dont touch what my friend store /
what he has swapped").

Two finds are the same item when they have the same brand and:
  - near-identical main photos (CLIP similarity >= SAME_ANY), or
  - extremely close photos (>= SAME_CAT) and the same category, or
  - very close photos (>= SAME_TITLE), the same category and nearly the same name (TITLE_J);
  never two finds whose names give different colours (two colourways of one model). One listing link is not enough:
  some listings sell several items or colours under one link. (Checked by eye on 29 Nov 2026: at 0.97 different models
  that look alike, an UGG Mary Jane and an UGG Classic Micro, a Samba and a Superstar, still matched.)
Pairs join into groups; in each group the finds that stay are chosen first (every swapped or friend-store find, then a
live listing, stored QC photos, a clean cut-out photo, a believable price, the lowest price, the most views), and a find
is hidden only when it matches one of them directly (no chains). The others go in data/dupes.json {"dupe_of": {id: kept id}}; scripts/bake_swaps.py applies them with the swaps
in force, as hidden look-alikes: off every list, count, sitemap, search, email and /partner's All finds, while their own
pages still answer and point at the find that stays.

  python scripts/find_dupes.py EMB_DIR [--dry]
  EMB_DIR holds emb_<i>.npy, ids_<i>.json and imgs_<i>.json: CLIP image embeddings (Xenova/clip-vit-base-patch32, ONNX) of
  each find's main photo, made locally (not in the repository); a find whose photo changed since is left out.
"""
import collections, datetime, glob, json, os, re, sys

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from catalog_common import ROOT, COLOURS, load_catalog  # noqa: E402
import archive_names as N  # noqa: E402

SAME_CAT = 0.98      # extremely close photos: the same brand and category
SAME_TITLE = 0.975   # very close photos: the same brand and category and nearly the same name (TITLE_J)
TITLE_J = 0.6        # word overlap of the two names, brand and colour words left out
SAME_ANY = 0.985     # near-identical photos: the same brand, whatever the category says
HIS_PRICE = 0.15     # his own copies of one item: prices this close (share of the higher) count as the same listing
OUT = os.path.join(ROOT, "data", "dupes.json")
# a clean cut-out photo (functions/_lib/photo_tiles.js CUT_RX, by path)
CUT_RX = re.compile(r"^/(?:storage/v1/object/public/products|img/m)/pc2/[\w-]+-[et]1(?:\.v[\w-]+)?\.webp$|^/img/(?:rl|fr|cut)/[\w-]+-e1\.webp$|"
                    r"^/storage/v1/object/public/products/store2/[\w.-]+-t1\.webp$|^/storage/v1/object/public/products/pc/[\w-]+\.webp$|^/img/p2?/[\w-]+\.webp$")


def jload(path, default):
    try: return json.load(open(os.path.join(ROOT, path), encoding="utf-8"))
    except (OSError, ValueError): return default


COL_RX = re.compile(r"\b(%s)\b" % "|".join(sorted((re.escape(c) for c in COLOURS), key=len, reverse=True)), re.I)


def colours(p):
    """The colour words of a find's title ("Black", "Light Blue"); two finds named in different colours are two finds."""
    return {c.lower().replace("gray", "grey") for c in COL_RX.findall(p.get("title") or "")}


STOP = {"rep", "reps", "the", "and", "with", "for", "of", "x", "new", "men", "mens", "women", "womens", "unisex"}


def name_words(p):
    brand = set(N.fold(p.get("brand") or "").split())
    cols = {w for c in colours(p) for w in c.split()}
    return {w for w in N.fold(p.get("title") or "").split() if w not in brand and w not in cols and w not in STOP and len(w) > 1}


def name_overlap(a, b):
    wa, wb = name_words(a), name_words(b)
    return len(wa & wb) / len(wa | wb) if wa and wb else 0.0


def path_of(img):
    m = re.match(r"^https?://[^/]+(/[^?#]*)", img or "")
    return m.group(1) if m else (img or "").split("?")[0]


def embeddings(d, items):
    cur = {str(p["id"]): p.get("img") or "" for p in items}
    E, ids = [], []
    for f in sorted(glob.glob(os.path.join(d, "emb_*.npy"))):
        k = f.rsplit("_", 1)[1].split(".")[0]
        e = np.load(f); i = json.load(open(os.path.join(d, "ids_%s.json" % k))); im = json.load(open(os.path.join(d, "imgs_%s.json" % k)))
        keep = [n for n, (a, b) in enumerate(zip(i, im)) if cur.get(a) == b]
        E.append(e[keep]); ids += [i[n] for n in keep]
    return (np.concatenate(E) if E else np.zeros((0, 512), np.float32)), ids


def main():
    a = sys.argv[1:]
    if not a: sys.exit(__doc__)
    dry = "--dry" in a
    items = load_catalog()[1]
    by = {str(p["id"]): p for p in items}
    E, ids = embeddings(a[0], items)
    print("finds %d, with a current photo embedding %d" % (len(items), len(ids)))
    row = {i: n for n, i in enumerate(ids)}

    parent = {}
    def find(x):
        while parent.get(x, x) != x:
            parent[x] = parent.get(parent[x], parent[x]); x = parent[x]
        return x
    def join(x, y, why):
        parent.setdefault(x, x); parent.setdefault(y, y)
        rx, ry = find(x), find(y)
        if rx != ry: parent[rx] = ry
        reasons[why] += 1
    reasons = collections.Counter()

    # the same photo, by brand
    brands = collections.defaultdict(list)
    for p in items:
        b = N.fold(p.get("brand") or "")
        if b and str(p["id"]) in row: brands[b].append(row[str(p["id"])])
    pairs, direct = [], set()
    for b, rs in brands.items():
        if len(rs) < 2: continue
        M = E[rs] @ E[rs].T
        x, y = np.where(np.triu(M, 1) >= SAME_TITLE)
        for i, j in zip(x, y):
            s = float(M[i, j]); pa, pb = ids[rs[i]], ids[rs[j]]
            same_cat = (by[pa].get("cat") or "") == (by[pb].get("cat") or "")
            ca, cb = colours(by[pa]), colours(by[pb])
            if ca and cb and not (ca & cb):   # named in different colours: two colourways of one model, both stay
                reasons["other colour, kept apart"] += 1; continue
            if s >= SAME_ANY: why = "near-identical photo"
            elif s >= SAME_CAT and same_cat: why = "extremely close photo, same category"
            elif same_cat and name_overlap(by[pa], by[pb]) >= TITLE_J: why = "very close photo, same category and name"
            else: continue
            join(pa, pb, why); pairs.append([round(s, 4), pa, pb]); direct.add((pa, pb)); direct.add((pb, pa))
    groups = collections.defaultdict(list)
    for i in parent: groups[find(i)].append(i)
    groups = [sorted(set(g)) for g in groups.values() if len(set(g)) > 1]

    swaps = set(map(str, (jload("data/link_swaps.json", {}) or {}).get("swaps") or {}))
    friend = set(map(str, (jload("data/friend_finds.json", {}) or {}).get("ids") or []))
    lh = jload("data/link_health.json", {}) or {}
    dead = set(map(str, lh.get("dead") or [])) | set(map(str, lh.get("sold_out") or []))
    bank = (jload("data/qc_bank.json", {}) or {}).get("items") or {}
    stats = (jload("data/stats.json", {}) or {}).get("p") or {}
    def qc(p):
        v = bank.get("%s/%s" % (p.get("platform"), str(p.get("itemId") or p["id"]).lstrip("0")))
        return 1 if isinstance(v, list) and len(v) > 1 and v[1] else 0
    his = swaps | friend
    def rank(i, med):
        p = by[i]; pr = float(p.get("price") or 0)
        believable = 1 if (5 <= pr < 99999 and (not med or pr >= 0.2 * med)) else 0   # a price far under the group's is a deposit or a part
        views = (stats.get(i) or [0])[0]
        return (1 if i in his else 0, 0 if i in dead else 1, qc(p), 1 if CUT_RX.match(path_of(p.get("img"))) else 0,
                believable, views if i in his else 0, -pr, views)   # his own copies: the most viewed stays
    # his own store's copies of one item (owner, 30 Nov 2026, "Keep one of each"): the same photo at about the same price
    # (within HIS_PRICE): the most viewed stays, the others are hidden ("his_dupe_of"); clearly different prices (a better
    # batch, maybe) both stay
    def close_price(a, b):
        pa, pb = float(by[a].get("price") or 0), float(by[b].get("price") or 0)
        return pa > 0 and pb > 0 and abs(pa - pb) <= HIS_PRICE * max(pa, pb)
    dupe_of, his_dupe_of, kept_protected = {}, {}, 0
    for g in groups:
        prices = sorted(float(by[i].get("price") or 0) for i in g); med = prices[len(prices) // 2]
        order = sorted(g, key=lambda i: rank(i, med), reverse=True)
        kept_protected += 1 if any(i in swaps or i in friend for i in g) else 0
        keepers, left = [], list(order)
        while left:
            k = left.pop(0); keepers.append(k)
            for m in list(left):
                if (k, m) not in direct: continue
                if m not in his:
                    dupe_of[m] = k; left.remove(m)
                elif k in his and close_price(k, m):
                    his_dupe_of[m] = k; left.remove(m)
        # (a find that matches none of the keepers directly stays)
    print("pairs by reason:", dict(reasons))
    print("groups %d (%d with a swapped or friend-store find), finds hidden %d, his own extra copies hidden %d" % (
        len(groups), kept_protected, len(dupe_of), len(his_dupe_of)))
    if dry: return pairs, groups, dupe_of
    doc = {"about": "Photo duplicates (scripts/find_dupes.py, owner 29 Nov 2026): the same item listed more than once, hidden "
                    "like look-alikes by scripts/bake_swaps.py. Same listing, or CLIP photo similarity >= %.3f with the same brand, "
                    "or >= %.2f with the same brand and category. Swapped and friend-store finds always stay; otherwise a live "
                    "listing, stored QC photos, a clean cut-out photo, the lowest price, then the most views." % (SAME_ANY, SAME_CAT),
           "made": datetime.date.today().isoformat(), "groups": len(groups), "dupe_of": dict(sorted(dupe_of.items())),
           "his_dupe_of": dict(sorted(his_dupe_of.items()))}
    json.dump(doc, open(OUT, "w", encoding="utf-8"), separators=(",", ":"))
    print("wrote", OUT)
    return pairs, groups, dupe_of


if __name__ == "__main__":
    main()
