# -*- coding: utf-8 -*-
"""Hide finds whose main photo is bad (owner, 12 Nov 2026: "NO bad image from now on").

A find is hidden when the vision labels (data/catalog_ai.json "items", written by catalog_ai.py) say its photo shows
one of the problems below, which a cut-out can't fix:
  worn_by_person, hand_in_photo, packaging_or_box, collage_or_grid, text_or_watermark, blurry_or_low_res
(or the older flags has_text_or_watermark / is_collage).
A find comes back by itself as soon as it shows another picture than the one that was labelled: a seller photo
(img/p2/, scripts/seller_photos.py + apply_seller_photos.py, switched in automatically) or a checked store photo as its
main (SG_MAIN in functions/_lib/store_gallery.js, scripts/apply_store_photos.py; catalog_common.new_picture). Until
4 Dec 2026 only img/p2/ was known here, so the finds whose store photo was made their main to bring them back (owner,
1 Dec 2026: "make every single item have extremly good photos") stayed hidden: 961 that day.
The owner can always put a find back with "keep" in data/report_overrides.json.

Writes data/photo_hidden.json {"updated", "rule", "hidden": [ids], "why": {id: [issues]}}. bake_reports.py merges it
into data/reported.json "hidden" (by: "photo"), which the app, the server cards and the product pages already honour.

Also hides duplicates: the same item listed more than once (same brand and title, any price) keeps only the cheapest
listing (see dupes()).

Also hides finds whose photo still shows its background (data/photo_background.json), and broken cut-outs found by eye
(data/photo_broken.json).

  python scripts/photo_hide.py [--dry-run]
"""
import argparse, json, os, re, sys
from datetime import datetime, timezone

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from catalog_common import ROOT, load_catalog, new_picture, store_mains  # noqa: E402

OUT = os.path.join(ROOT, "data", "photo_hidden.json")
AI = os.path.join(ROOT, "data", "catalog_ai.json")
BAD = ["worn_by_person", "hand_in_photo", "packaging_or_box", "collage_or_grid", "text_or_watermark", "blurry_or_low_res"]


def load(path, default):
    try:
        with open(path, encoding="utf-8") as f: return json.load(f)
    except Exception:
        return default


def decide(items, labels, mains=()):
    """Pure: items = catalogue finds, labels = catalog_ai.json "items", mains = the finds with a store main photo
    (catalog_common.store_mains). Returns {id: [issues]} for the finds to hide."""
    why = {}
    for p in items:
        pid = str(p.get("id"))
        lab = labels.get(pid)
        if not isinstance(lab, dict): continue
        if new_picture(p, mains): continue                    # a seller photo or a store photo replaced the labelled one
        issues = [i for i in (lab.get("photo_issues") or []) if i in BAD]
        if lab.get("has_text_or_watermark") and "text_or_watermark" not in issues: issues.append("text_or_watermark")
        if lab.get("is_collage") and "collage_or_grid" not in issues: issues.append("collage_or_grid")
        if issues: why[pid] = issues
    return why


def _norm(s):
    return " ".join(re.sub(r"[^\w]+", " ", (s or "").lower()).split())


def _price(p):
    try: return float(p.get("price") or 0) or float("inf")
    except Exception: return float("inf")


def dupes(items, gone, swapped, pq, views):
    """Pure: the same item listed more than once keeps only ONE listing, the cheapest (owner, 15 Nov 2026: "once it's
    2 times the same item ... hide every item that is the same and keep the cheapest one"). Same item = same brand and
    same title (case, spaces and punctuation ignored); price no longer has to match (12 Nov rule needed equal prices).
    A partner swap in the group always wins (swapped finds are never hidden). Ties on price: the cleaner photo
    (data/photo_quality.json, lower is better), then more views in 30 days, then the lowest id. Finds already gone
    (dead, hidden, bad photo) don't compete. Returns {id: ["duplicate"]} for the others."""
    by = {}
    groups = {}
    for p in items:
        pid = str(p.get("id"))
        if pid in gone: continue
        key = (_norm(p.get("brand")), _norm(p.get("title")))
        if not key[1]: continue
        by[pid] = p
        groups.setdefault(key, []).append(pid)
    out = {}
    for ids in groups.values():
        if len(ids) < 2: continue
        ids.sort(key=lambda i: (0 if i in swapped else 1, _price(by[i]), pq.get(i, 0), -views.get(i, 0), i))
        for i in ids[1:]:
            if i not in swapped: out[i] = ["duplicate"]
    return out


def main():
    ap = argparse.ArgumentParser(); ap.add_argument("--dry-run", action="store_true"); a = ap.parse_args()
    _, items, _, _ = load_catalog()
    labels = (load(AI, {}) or {}).get("items") or {}
    if not labels:
        print("no labels, nothing written"); return 0
    mains = store_mains()
    if mains is None:   # without it every find with a store main photo would be hidden again
        print("::warning::functions/_lib/store_gallery.js could not be read: data/photo_hidden.json stays as it is"); return 0
    why = decide(items, labels, mains)
    lh = load(os.path.join(ROOT, "data", "link_health.json"), {}) or {}
    ov = load(os.path.join(ROOT, "data", "report_overrides.json"), {}) or {}
    rp = load(os.path.join(ROOT, "data", "reported.json"), {}) or {}
    gone = set(map(str, lh.get("dead") or [])) | set(map(str, ov.get("hide") or [])) | set(why)
    gone |= {str(x.get("id")) for x in (rp.get("items") or []) if isinstance(x, dict) and x.get("by") == "reports"}
    swapped = set(map(str, ((load(os.path.join(ROOT, "data", "link_swaps.json"), {}) or {}).get("swaps") or {})))
    pq = {str(k): v for k, v in ((load(os.path.join(ROOT, "data", "photo_quality.json"), {}) or {}).get("bad") or {}).items()}
    views = {str(k): (v[1] if isinstance(v, list) and len(v) > 1 else 0) for k, v in ((load(os.path.join(ROOT, "data", "stats.json"), {}) or {}).get("p") or {}).items()}
    # photos that still show their background (data/photo_background.json, a header scan of the photo files): hidden while
    # the find still shows that same file; a seller photo or a new cut-out changes the file and brings the find back
    bg = ((load(os.path.join(ROOT, "data", "photo_background.json"), {}) or {}).get("photos") or {})
    for p in items:
        pid = str(p.get("id")); f = bg.get(pid)
        same = bool(f) and (p.get("img") or "").split("?")[0].endswith(f.split("?")[0])
        if same and pid not in why: why[pid] = ["background"]
        if same: gone.add(pid)            # a find whose photo changed is back, and competes for duplicates again
    # broken cut-outs (data/photo_broken.json: parts cut away, stray fragments, a collage or a person, found by the outline
    # scan and checked by eye, 27 Nov 2026): hidden the same way, while the find still shows that same file
    br = ((load(os.path.join(ROOT, "data", "photo_broken.json"), {}) or {}).get("photos") or {})
    for p in items:
        pid = str(p.get("id")); f = br.get(pid)
        same = bool(f) and (p.get("img") or "").split("?")[0].endswith(f.split("?")[0])
        if same and pid not in why: why[pid] = ["broken_cutout"]
        if same: gone.add(pid)
    why.update(dupes(items, gone, swapped, pq, views))
    for pid in swapped: why.pop(pid, None)            # a partner-swapped find is never hidden (owner: the ones we want people to buy)
    counts = {}
    for v in why.values():
        for i in v: counts[i] = counts.get(i, 0) + 1
    print("hide %d of %d finds (%d labelled): %s" % (len(why), len(items), len(labels), json.dumps(counts, sort_keys=True)))
    if a.dry_run: return 0
    out = {"updated": datetime.now(timezone.utc).replace(microsecond=0).isoformat(), "rule": BAD,
           "hidden": sorted(why), "why": {k: why[k] for k in sorted(why)}}
    old = load(OUT, {})
    if isinstance(old, dict) and old.get("hidden") == out["hidden"] and old.get("why") == out["why"]:
        print("unchanged"); return 0
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, "w", encoding="utf-8") as f: json.dump(out, f, separators=(",", ":"))
    return 0


if __name__ == "__main__":
    sys.exit(main())
