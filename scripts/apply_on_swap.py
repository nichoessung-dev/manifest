# -*- coding: utf-8 -*-
"""Put a Priority find's prepared title live when the partner swaps it, and every find's checked store photos (owner, 29 Nov 2026: "can you
make good photos and titles for the next 2-4k finds on priority? and make them automatically go live on the site once
they are swapped"). Run by the Swaps workflow after scripts/bake_swaps.py (data/link_swaps.json has the swaps in force):

  titles   a swapped find with a checked title (data/priority_titles.json "new", scripts/priority_titles.py) whose
           catalogue title is still the one the check saw: the new title goes into data/catalog_ai_review.json "title"
           and scripts/apply_catalog_ai.py --titles --write writes it (the same surgical edit, logged in
           data/catalog_ai_applied.json, so it can be reverted)
  photos   every find the site shows (not only a swapped one: owner chose "All finds right away", 1 Dec 2026, for the
           sets of the all-finds run, data/store_photos_all_ids.txt) with an audited store photo set
           (data/store_photos_audit.json) that is not live yet and changes something (a store main photo or angles):
           scripts/apply_store_photos.py --ids <them> --merge --write (its main photo and angles; every other find's
           photos untouched). Titles still wait for a swap.
The last line says what changed: "apply on swap: N titles, M photo sets" (the workflow makes the catalogue files again
when N + M > 0). Without --write it only reports.

  python scripts/apply_on_swap.py [--write]
"""
import argparse, json, os, subprocess, sys, tempfile

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from catalog_common import ROOT, load_catalog, load_json, save_json  # noqa: E402

D = lambda f: os.path.join(ROOT, "data", f)
NEW_PASS = "2026-11-29"   # store photo sets picked from this day on: the Priority pass


def main():
    ap = argparse.ArgumentParser(); ap.add_argument("--write", action="store_true"); a = ap.parse_args()
    swaps = {str(k) for k in ((load_json(D("link_swaps.json"), {}) or {}).get("swaps") or {})}
    by = {str(p["id"]): p for p in load_catalog()[1]}
    # titles
    checked = (load_json(D("priority_titles.json"), {}) or {}).get("items") or {}
    review = load_json(D("catalog_ai_review.json"), {}) or {}
    rt = review.setdefault("title", {})
    titles = {i: r["new"] for i, r in checked.items()
              if r.get("new") and i in swaps and i in by and by[i].get("title") == r.get("old") and rt.get(i) != r["new"]}
    # store photos: an audited set (the second AI check) of the Priority pass or later (picked from NEW_PASS on: the
    # partner's own sets of 20-23 Nov are live already, many of them with later cut-outs that must stay) of a find the
    # site shows whose photos are not live yet (every find since 1 Dec 2026, owner: "All finds right away"); only the
    # ones whose set changes something, so a set that keeps the site photo and has no angles is not offered every run
    import apply_store_photos as A
    import store_photos_shards as S
    audit = (load_json(D("store_photos_audit.json"), {}) or {}).get("items") or {}
    log = S.merged("log")["items"]
    gal, mains = A.read_gallery()
    hidden = set(map(str, (load_json(D("report_overrides.json"), {}) or {}).get("hide") or []))
    cand = {i for i in audit if i in by and i not in hidden and str((log.get(i) or {}).get("at") or "") >= NEW_PASS
            and i not in mains and i not in gal}
    photos = []
    if cand:
        owner = {k: v for k, v in (load_json(D("store_photos_owner.json"), {}) or {}).items() if not k.startswith("_")}
        fixes = {k: v for k, v in (load_json(D("store_photos_fixes.json"), {}) or {}).items() if not k.startswith("_")}
        pol = A.polished()
        pol.update({n: u for n, u in A.white().items() if n not in pol})
        ch, g2, m2, _ = A.plan(load_catalog()[1], audit, owner, hidden, cand, fixes, pol)
        photos = sorted({c[0] for c in ch} | set(g2) | (set(m2) - mains))
    print("swapped finds: %d; titles to put live %d, store photo sets %d (of %d audited sets not live)"
          % (len(swaps), len(titles), len(photos), len(cand)))
    for i, t in sorted(titles.items())[:30]: print("  title %s: %s -> %s" % (i, by[i].get("title"), t))
    if not a.write: return print("apply on swap: %d titles, %d photo sets (report only)" % (len(titles), len(photos)))
    n_t = n_p = 0
    if titles:
        rt.update(titles); save_json(D("catalog_ai_review.json"), review)
        # its report goes to a temp file: data/catalog_ai_apply.md is tracked, and a changed file the Swaps job does not
        # commit stopped its push (1 Dec 2026, 21:37: 4 swapped finds and 56 titles never went live)
        rep = os.path.join(tempfile.gettempdir(), "catalog_ai_apply_onswap.md")
        r = subprocess.run([sys.executable, os.path.join(ROOT, "scripts", "apply_catalog_ai.py"), "--titles", "--ids",
                            ",".join(sorted(titles)), "--write", "--report", rep], capture_output=True, text=True)
        print(r.stdout[-600:], r.stderr[-300:])
        by = {str(p["id"]): p for p in load_catalog()[1]}
        n_t = sum(1 for i, t in titles.items() if by.get(i, {}).get("title") == t)
    if photos:
        r = subprocess.run([sys.executable, os.path.join(ROOT, "scripts", "apply_store_photos.py"), "--ids", ",".join(photos),
                            "--merge", "--write"], capture_output=True, text=True)
        print(r.stdout[-600:], r.stderr[-300:])
        gal2, mains2 = A.read_gallery()
        n_p = sum(1 for i in photos if i in gal2 or i in mains2)
    print("apply on swap: %d titles, %d photo sets" % (n_t, n_p))


if __name__ == "__main__":
    main()
