#!/usr/bin/env python3
"""QC photos for the finds of a site with its own finds (owner, 3 Dec 2026, on the site for one creator: "also just add
qc photos and make them say "puroclassico.com" in the corner").

    python scripts/site_qc.py bob run --shard 0/4 [--minutes 40] [--limit N]
    python scripts/site_qc.py bob merge

run: each find of data/sites/<key>.json is looked up once at repsapi.pl (REPSAPI_KEY, the Pro plan's clean photos); up to
20 photos go to the site's photo store (products/qc/<storefront>-<id>-<k>.webp, the same place and shape as
scripts/qc_bank.py, with its "puroclassico.com" pill; SUPABASE_SERVICE_KEY). A shard writes
data/sites/qc/<key>-<k>-of-<n>.json. A find without photos is asked again after RECHECK_DAYS.
merge: every shard file as data/sites/<key>_qc.json, in data/qc_bank.json's format ({"items": {"weidian/123": [photos
on record, stored]}}). functions/api/qc.js reads it for the site's host, and scripts/site_build.py puts it into the
site's build as its QC bank. Puro Classico's own bank (data/qc_bank.json) is never touched.
"""
import argparse, glob, json, os, sys, time
from datetime import datetime, timezone, timedelta

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
RECHECK_DAYS = 30


def load(path, default):
    try: return json.load(open(path, encoding="utf8"))
    except Exception: return default


def save(path, obj):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    tmp = path + ".tmp"
    with open(tmp, "w", encoding="utf8") as f: json.dump(obj, f, separators=(",", ":"))
    os.replace(tmp, path)


def shard_files(key): return sorted(glob.glob(os.path.join(ROOT, "data", "sites", "qc", key + "-*-of-*.json")))


def merged(key):
    items, checked = {}, {}
    for f in shard_files(key):
        d = load(f, {})
        for k, v in (d.get("items") or {}).items():
            if k not in items or v[1] > items[k][1]: items[k] = v
        for k, v in (d.get("checked") or {}).items(): checked[k] = max(v, checked.get(k, ""))
    return items, checked


def run(a):
    import qc_bank as B, repsapi_qc as R
    k, n = (int(x) for x in a.shard.split("/"))
    if not R.ready(): sys.exit("REPSAPI_KEY is not set")
    rows = load(os.path.join(ROOT, "data", "sites", a.key + ".json"), {}).get("items") or []
    mine = [r for r in rows if int(r["id"]) % n == k]
    path = os.path.join(ROOT, "data", "sites", "qc", "%s-%d-of-%d.json" % (a.key, k, n))
    d = load(path, {}); items, checked = d.setdefault("items", {}), d.setdefault("checked", {})
    all_items, all_checked = merged(a.key)   # a find another shard count looked up before is not asked again
    for kk, v in all_items.items(): items.setdefault(kk, v)
    for kk, v in all_checked.items(): checked.setdefault(kk, v)
    now = datetime.now(timezone.utc); today = now.date().isoformat(); old = (now - timedelta(days=RECHECK_DAYS)).date().isoformat()
    todo = [r for r in mine if (r["platform"] + "/" + r["id"]) not in items or (items[r["platform"] + "/" + r["id"]][1] == 0 and checked.get(r["platform"] + "/" + r["id"], "") < old)]
    print("%s shard %d/%d: %d finds, to look up %d" % (a.key, k, n, len(mine), len(todo)), flush=True)
    t0, asked, found = time.time(), 0, 0
    for r in todo:
        if (a.minutes and time.time() - t0 > a.minutes * 60) or (a.limit and asked >= a.limit): break
        key = r["platform"] + "/" + r["id"]
        st, total, ph = R.photos(r["platform"], r["id"]); asked += 1
        if st == 429:
            print("repsapi.pl: rate limited, waiting a minute", flush=True); time.sleep(62)
            st, total, ph = R.photos(r["platform"], r["id"])
        if st in (401, 403): print("repsapi.pl refused the key (%s)" % st); break
        if st == 429: print("repsapi.pl: the day's allowance is used, the next run goes on"); break
        if st not in (200, 404):
            if asked <= 3 and not found: print("repsapi.pl not answering (%s): stopped" % st); break
            continue
        checked[key] = today
        if ph:
            m = B.store(key, ph, badge=False, pill=True)
            items[key] = [max(total, m), m]; found += 1 if m else 0
        else: items[key] = [0, 0]
        if asked % 25 == 0:
            save(path, {"updated": now.isoformat(), "items": items, "checked": checked})
            print("  asked %d, with photos %d, %.0f s" % (asked, found, time.time() - t0), flush=True)
        time.sleep(R.PAUSE)
    save(path, {"updated": now.isoformat(), "items": items, "checked": checked})
    left = sum(1 for r in mine if (r["platform"] + "/" + r["id"]) not in items)
    print("asked %d, finds with photos stored %d, %.0f s" % (asked, found, time.time() - t0))
    print("left %d" % left)


def merge(a):
    items, checked = merged(a.key)
    rows = {r["platform"] + "/" + r["id"] for r in load(os.path.join(ROOT, "data", "sites", a.key + ".json"), {}).get("items") or []}
    items = {k: v for k, v in items.items() if k in rows}   # a find that left the sheet leaves the bank's list (its photos stay)
    save(os.path.join(ROOT, "data", "sites", a.key + "_qc.json"), {"updated": datetime.now(timezone.utc).isoformat(), "items": dict(sorted(items.items()))})
    print("%s: %d finds looked up, %d with photos (%d photos); left %d" % (a.key, len(items), sum(1 for v in items.values() if v[1]),
          sum(v[1] for v in items.values()), len(rows) - len(items)))
    print("left %d" % (len(rows) - len(items)))


def main():
    ap = argparse.ArgumentParser(); ap.add_argument("key"); ap.add_argument("step", choices=["run", "merge"])
    ap.add_argument("--shard", default="0/1"); ap.add_argument("--minutes", type=float, default=0); ap.add_argument("--limit", type=int, default=0)
    a = ap.parse_args()
    return run(a) if a.step == "run" else merge(a)


if __name__ == "__main__":
    main()
