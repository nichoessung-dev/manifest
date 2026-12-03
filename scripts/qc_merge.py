# -*- coding: utf-8 -*-
"""
QC photos of hidden copies go to the find that stays (owner, 3 Dec 2026: "Yes, merge them"). A hidden copy is the same
item as the find kept in its place (data/same_items.json, data/dupes.json, data/reseller_copies.json), so its stored QC
photos are added after the kept find's own, up to MAX_THUMBS (20), each photo once (qc_bank.store(): the same corner-blind
hash as the bank). The copies' photos are already badged, so they are stored as they are. Only new numbers (k) are
written, never a stored photo in place, so no "ver" change is needed.
data/qc_bank.json "merged": {kept key: {copy key: copy's stored count when merged}}: a pair is done again only when the
copy got more photos. Run by .github/workflows/qc-bank.yml after the nightly lookups, and by qc-merge.yml on demand.

  python scripts/qc_merge.py [--dry]
"""
import json, os, sys
from datetime import datetime, timezone

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import qc_bank as Q

MAPS = (("same_items.json", ("copy_of", "his_copy_of")), ("dupes.json", ("dupe_of", "his_dupe_of")),
        ("reseller_copies.json", ("copy_of",)))


def pairs():
    """copy find id -> the find that stays (a chain of copies is followed to its end)."""
    m = {}
    for f, ks in MAPS:
        try: d = json.load(open(os.path.join(Q.ROOT, "data", f), encoding="utf-8"))
        except (OSError, ValueError): continue
        for k in ks: m.update({str(a): str(b) for a, b in (d.get(k) or {}).items()})
    out = {}
    for a, b in m.items():
        seen = {a}
        while b in m and b not in seen: seen.add(b); b = m[b]
        if b != a: out[a] = b
    return out


def main():
    dry = "--dry" in sys.argv
    bank = json.load(open(Q.BANK, encoding="utf-8"))
    items, merged, ver = bank["items"], bank.setdefault("merged", {}), bank.get("ver") or {}
    key = {str(i): k for i, k, _ in Q.catalogue(everything=True)}
    todo = {}
    for a, b in pairs().items():
        ka, kb = key.get(a), key.get(b)
        if not ka or not kb or ka == kb: continue
        na = (items.get(ka) or [0, 0])[1]
        if na and (merged.get(kb) or {}).get(ka, -1) < na: todo.setdefault(kb, []).append(ka)
    print("kept finds with copies to take QC photos from:", len(todo))
    added = 0
    for kb, kas in sorted(todo.items()):
        nb = (items.get(kb) or [0, 0])[1]
        if nb >= Q.MAX_THUMBS:
            for ka in kas: merged.setdefault(kb, {})[ka] = items[ka][1]
            continue
        urls = []
        for ka in kas:
            b = ver.get(ka, 3)
            urls += ["%s/storage/v1/object/public/products/qc/%s-%d.webp?b=%s" % (Q.SUPA, ka.replace("/", "-"), k, b) for k in range(items[ka][1])]
        if dry: print("  %s: %d stored, %d from %d copies" % (kb, nb, len(urls), len(kas))); continue
        n = Q.store(kb, urls, badge=False, pill=False, start=nb)
        if n < nb: continue
        if n > nb:
            print("  %s: %d -> %d photos" % (kb, nb, n)); added += n - nb
            old = items.get(kb) or [0, 0]
            items[kb] = [max(old[0], n), n]
        for ka in kas: merged.setdefault(kb, {})[ka] = items[ka][1]
    print("photos added:", added)
    if not dry:
        bank["merged"] = dict(sorted(merged.items()))
        Q.save(bank, datetime.now(timezone.utc))


if __name__ == "__main__":
    main()
