# -*- coding: utf-8 -*-
"""
QC photos of hidden copies go to the find that stays (owner, 3 Dec 2026: "Yes, merge them"). A hidden copy is the same
item as the find kept in its place (data/same_items.json, data/dupes.json, data/reseller_copies.json), so its stored QC
photos are added after the kept find's own, up to MAX_THUMBS (20), each photo once (qc_bank.store(): the same corner-blind
hash as the bank). The copies' photos are already badged, so they are stored as they are. Only new numbers (k) are
written, never a stored photo in place, so no "ver" change is needed.
data/qc_bank.json "merged": {kept key: {copy key: copy's stored count when merged}}: a pair is done again only when the
copy got more photos. Run by .github/workflows/qc-bank.yml after the nightly lookups (merge_only = yes: this alone).
Its other link too (owner, 3 Dec 2026: "as many qc photos as possible ... from its product, its very similar and its
reseller link"): a find moved to its original seller shows the photos of its old listing (r[16]) and now also those of the
listing it opens (r[4] / r[13]); a swapped find also those of his store's listing. Taken from the bank when that listing is
stored, else asked once from repsapi.pl (again after 30 days: checked "oth:<key>"), at most --ask-max a run.

  python scripts/qc_merge.py [--dry] [--ask-max 3000] [--minutes 120]
A time budget (3 Dec 2026: the first full run took more than the job's 170 minutes and was cancelled before the bank was
saved): the work stops after --minutes, the bank is saved, and "more left" in the log makes the workflow start the next run.
"""
import json, os, sys, time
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


def other_links():
    """[(QC key a find's photos are stored under, its other listing's key)]: moved finds and swapped finds."""
    src = open(os.path.join(Q.ROOT, "functions", "_lib", "catalog.js"), encoding="utf-8").read()
    rows = json.loads(src[src.index("export const ROWS = ") + 20:].rstrip().rstrip(";"))
    key = {str(i): k for i, k, _ in Q.catalogue(everything=True)}
    try: sw = json.load(open(os.path.join(Q.ROOT, "data", "link_swaps.json"), encoding="utf-8")).get("swaps") or {}
    except (OSError, ValueError): sw = {}
    out = []
    for r in rows:
        kb = key.get(str(r[0]))
        if not kb: continue
        cur = "%s/%s" % (r[4], str(r[13] if len(r) > 13 and r[13] else r[0]).lstrip("0"))
        if cur != kb: out.append((kb, cur))
        s = sw.get(str(r[0]))
        if s and "%s/%s" % (s[0], str(s[1]).lstrip("0")) not in (kb, cur): out.append((kb, "%s/%s" % (s[0], str(s[1]).lstrip("0"))))
    return [(a, b) for a, b in out if b.split("/")[0] in ("weidian", "taobao", "1688")]


def main():
    dry = "--dry" in sys.argv
    ask_max = int(Q.arg("--ask-max", 3000))
    t0, mins = time.time(), float(Q.arg("--minutes", 120))
    late = lambda: mins and time.time() - t0 > mins * 60
    left = False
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
        if late(): left = True; break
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
    print("photos added from hidden copies:", added)
    # the other link of moved and swapped finds
    from datetime import timedelta
    import repsapi_qc
    checked = bank.setdefault("checked", {}); now = datetime.now(timezone.utc)
    old = (now - timedelta(days=30)).date().isoformat()
    links = other_links(); asked = got = added2 = 0
    print("finds with another link:", len(links))
    for kb, ko in links:
        if left or late(): left = True; break
        nb = (items.get(kb) or [0, 0])[1]
        if nb >= Q.MAX_THUMBS: continue
        no = (items.get(ko) or [0, 0])[1]
        if no:
            if (merged.get(kb) or {}).get(ko, -1) >= no: continue
            ph = ["%s/storage/v1/object/public/products/qc/%s-%d.webp?b=%s" % (Q.SUPA, ko.replace("/", "-"), k, ver.get(ko, 3)) for k in range(no)]
            pill = False
        else:
            if checked.get("oth:" + ko, "") >= old: continue
            if dry or not repsapi_qc.ready() or asked >= ask_max: continue
            rst, total, ph = repsapi_qc.photos(*ko.split("/")); asked += 1
            if rst == 429: time.sleep(62); rst, total, ph = repsapi_qc.photos(*ko.split("/"))
            if rst in (401, 403, 429): print("repsapi.pl stopped answering (%s): the next run goes on" % rst); break
            if rst not in (200, 404): continue
            checked["oth:" + ko] = now.date().isoformat()   # its own "rep:" mark is the bank's (another find may use ko)
            time.sleep(repsapi_qc.PAUSE)
            if not ph: continue
            got += 1; pill = True
        if dry: continue
        n = Q.store(kb, ph, badge=False, pill=pill, start=nb)
        if n > nb:
            print("  %s: %d -> %d photos (its other link %s)" % (kb, nb, n, ko.split("/")[0])); added2 += n - nb
            old_e = items.get(kb) or [0, 0]; items[kb] = [max(old_e[0], n), n]
        if n >= nb: merged.setdefault(kb, {})[ko] = no or len(ph)
        if asked and asked % 100 == 0: Q.save(bank, now)
    if left: print("qc_merge: the time budget is used (%d min); more left" % mins)
    print("other links asked at repsapi.pl: %d, with photos: %d; photos added from other links: %d" % (asked, got, added2))
    if not dry:
        bank["merged"] = dict(sorted(merged.items()))
        Q.save(bank, datetime.now(timezone.utc))


if __name__ == "__main__":
    main()
