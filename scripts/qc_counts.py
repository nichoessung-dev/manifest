# -*- coding: utf-8 -*-
"""How many buyer QC photos a listing has, from repsapi.pl, for the originals check (owner, 2 Dec 2026: "qc photos is more
imporant than material"): before a find moves to its original seller, the QC photo counts of its listing now and of the
original decide first. Counts only: no photo is stored.

  data/orig_qc_todo.txt     one "platform/item id" a line (weidian, taobao, 1688)
  data/orig_qc_counts.json  {"items": {"platform/id": [total QC photos, "YYYY-MM-DD"]}}; a key looked up in the last 7 days
                            is not asked again (not data/qc_counts.json: that is the app's slim copy of the QC bank)

  python scripts/qc_counts.py [--max N]     needs REPSAPI_KEY (.github/workflows/qc-counts.yml)
"""
import argparse, datetime, json, os, sys, time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import repsapi_qc  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TODO, OUT = os.path.join(ROOT, "data", "orig_qc_todo.txt"), os.path.join(ROOT, "data", "orig_qc_counts.json")


def main():
    ap = argparse.ArgumentParser(); ap.add_argument("--max", type=int, default=0); a = ap.parse_args()
    if not repsapi_qc.ready(): sys.exit("REPSAPI_KEY is not set")
    doc = json.load(open(OUT)) if os.path.exists(OUT) else {}
    items = doc.setdefault("items", {})
    today = datetime.date.today(); week = (today - datetime.timedelta(days=7)).isoformat()
    keys = []
    for l in (open(TODO) if os.path.exists(TODO) else []):
        k = l.strip()
        if k and "/" in k and k not in keys and not (k in items and str(items[k][1]) >= week): keys.append(k)
    if a.max: keys = keys[:a.max]
    print("to look up", len(keys), flush=True)
    n = bad = 0
    for k in keys:
        plat, iid = k.split("/", 1)
        try:
            st, total, _ = repsapi_qc.photos(plat, iid, limit=1)
        except Exception as e:
            st, total = 0, None; print(k, "error", str(e)[:80], flush=True)
        if st in (200, 404):   # 404: nothing on record for this listing, 0 photos
            items[k] = [int(total or 0) if st == 200 else 0, today.isoformat()]; n += 1
        else:
            bad += 1
            if bad >= 25 and n == 0: print("no answers: stopping", flush=True); break
        if n % 100 == 0 and n:
            json.dump(doc, open(OUT, "w"), separators=(",", ":"), sort_keys=True); print(n, flush=True)
        time.sleep(repsapi_qc.PAUSE)
    doc["about"] = ("Buyer QC photo counts per listing from repsapi.pl (scripts/qc_counts.py, owner 2 Dec 2026: QC photos decide "
                    "before material when a find moves to its original seller): platform/id -> [total, date looked up].")
    json.dump(doc, open(OUT, "w"), separators=(",", ":"), sort_keys=True)
    print("looked up", n, "no answer", bad, "| in the file", len(items), flush=True)


if __name__ == "__main__":
    main()
