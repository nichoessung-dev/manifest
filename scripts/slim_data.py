# -*- coding: utf-8 -*-
"""Slim copies of two data files for the app (speed audit, 30 Nov 2026).

Every app page used to load data/reported.json (about 600 KB, of which the app reads only "hidden" and "removed") and
data/qc_bank.json (about 650 KB, of which it reads only "items"). The app now loads these copies instead:
  data/reported_ids.json   {"updated", "hidden", "removed"}
  data/qc_counts.json      {"updated", "items"}
The full files stay for admin.html, partner.html, the server (functions/_lib/reported.js) and the scripts.

  python scripts/slim_data.py [reported] [qc]     no argument: both. The Reports and QC workflows run it before committing.
"""
import json, os, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D = os.path.join(ROOT, "data")


def write(path, obj):
    tmp = path + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f: json.dump(obj, f, separators=(",", ":"), ensure_ascii=False)
    os.replace(tmp, path)


def main():
    want = set(sys.argv[1:]) or {"reported", "qc"}
    if "reported" in want:
        r = json.load(open(os.path.join(D, "reported.json"), encoding="utf-8"))
        write(os.path.join(D, "reported_ids.json"), {"updated": r.get("updated"), "hidden": r.get("hidden") or [], "removed": r.get("removed") or []})
        print("reported_ids.json:", len(r.get("hidden") or []), "hidden")
    if "qc" in want:
        q = json.load(open(os.path.join(D, "qc_bank.json"), encoding="utf-8"))
        write(os.path.join(D, "qc_counts.json"), {"updated": q.get("updated"), "items": q.get("items") or {}})
        print("qc_counts.json:", len(q.get("items") or {}), "items")


if __name__ == "__main__":
    main()
