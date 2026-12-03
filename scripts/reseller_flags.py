# -*- coding: utf-8 -*-
"""
Reseller flags, kept for good (owner, 3 Dec 2026: "even tho we are swapping the links to his store can you remember always
who were flagged as resller links"). data/reseller_flags.json "flags": find id -> [code, first day seen], from the codes in
data/partner_orig.json (r, s, a, k, o; c = checked clean is not a flag), the finds moved off a reseller listing
(data/originals.json) and the hidden reseller copies (data/reseller_copies.json, code "copy"). Append only: a flag is
never removed or changed, also when the find is swapped to his store, moved, or hidden. Run by rank-priority.yml nightly.

  python scripts/reseller_flags.py
"""
import json, os
from datetime import date

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D = lambda f: os.path.join(ROOT, "data", f)
OUT = D("reseller_flags.json")


def load(f, k):
    try: return json.load(open(D(f), encoding="utf-8")).get(k) or {}
    except (OSError, ValueError): return {}


def main():
    try: db = json.load(open(OUT, encoding="utf-8"))
    except (OSError, ValueError): db = {}
    flags = db.get("flags") or {}
    today = date.today().isoformat(); new = 0
    def add(fid, code):
        nonlocal new
        if str(fid) not in flags: flags[str(fid)] = [code, today]; new += 1
    for fid, c in load("partner_orig.json", "items").items():
        if c != "c": add(fid, c)
    for fid in load("originals.json", "finds"): add(fid, "o")
    for fid in load("reseller_copies.json", "copy_of"): add(fid, "copy")
    db = {"about": __doc__.strip().split("\n\n")[0], "codes": {
        "r": "the shop resells other sellers' items at a markup, no original found", "s": "some signs of reselling",
        "a": "a cheaper look-alike was found, not proven the same", "k": "an original was found, this listing kept (more QC photos or a better material)",
        "o": "was on a reseller listing, moved to the original seller", "copy": "a reseller's copy of another find, hidden"},
        "flags": dict(sorted(flags.items()))}
    json.dump(db, open(OUT, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    print("reseller flags: %d (%d new)" % (len(flags), new))


if __name__ == "__main__":
    main()
