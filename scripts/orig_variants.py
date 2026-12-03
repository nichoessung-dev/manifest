"""Colour check for finds with a known 1688 original (owner, 3 Dec 2026, chose "Finish the known originals"). After the fourth
originals pass some finds stayed on a reseller's listing although the same photo is on a cheaper 1688 listing: our photo
shows another colour than the listing photo, two of our finds point at one original, or our find is another colour of a
listing another find already uses. This reads each original's colour options (repsapi.pl Item Lookup: the options with a
photo each, the price range) and scores our find's own photo against every option photo with CLIP, so a find moves only
to an original that sells its colour (every match is then checked by eye). Run by .github/workflows/orig-variants.yml;
the answers are its artifact, nothing is committed.

  python scripts/orig_variants.py ITEMS OUT.jsonl
  ITEMS  data/orig_variant_items.txt: "<find id>\t<platform>/<item id of the original>\t<find price in yuan>"
  OUT    per find: the original's price range, its option photos with names and CLIP similarity, best first
  ORIG_QC=N (3 Dec 2026): also saves up to N buyer QC photos of the original and of the find's own Weidian listing as files
         in qc/ ("<find id>_o<n>.jpg", "<find id>_w<n>.jpg"), and their totals as "qc_o" and "qc_w". A 1688 listing often
         blurs the logo in its own photos; its buyers' QC photos show what ships. Files only, never a photo link (Actions
         logs and artifacts of this public repository are public, and a Pro link carries the key's ?c=).

The find's photo is read from the catalogue (functions/_lib/catalog.js) at run time. His finds and swapped finds are
never in ITEMS (hard rule, owner 2 Dec 2026). Needs REPSAPI_KEY (repsapi.pl Pro)."""
import json, os, re, sys, time, urllib.request
from concurrent.futures import ThreadPoolExecutor

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import repsapi_qc  # noqa: E402
from orig_lens import emb  # noqa: E402  (the same CLIP model and steps)

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = "https://www.puroclassico.com"


def photos():
    """find id -> its main photo as an absolute address (catalog.js ROWS r[11] with PREFIX expanded)."""
    src = open(os.path.join(ROOT, "functions", "_lib", "catalog.js"), encoding="utf-8").read()
    pre = json.loads(src[src.index("export const PREFIX = ") + 22:src.index(";\n", src.index("export const PREFIX = "))])
    rows = json.loads(src[src.index("export const ROWS = ") + 20:].rstrip().rstrip(";"))
    out = {}
    for r in rows:
        img = str(r[11] or "")
        for k, p in pre.items():
            if img.startswith(k) and not img.startswith("http") and not img.startswith("/"):
                img = p + img[len(k):]; break
        if img.startswith("/"): img = SITE + img
        out[str(r[0])] = img
    return out


def options(d):
    """[(name, photo, lowest price of that option in yuan or None)] of the listing's colour options, then its main photo.
    The price is the cheapest SKU with that option (an original can sell a tee and a hoodie in one listing)."""
    out = []
    skus = [s for s in ((d.get("variants") or {}).get("skus") or []) if isinstance(s, dict) and isinstance(s.get("price"), (int, float))]
    by_val, by_img = {}, {}
    for s in skus:
        for a in (s.get("attrs") or {}).values(): by_val[str(a)] = min(by_val.get(str(a), s["price"]), s["price"])
        if s.get("image"): by_img[s["image"]] = min(by_img.get(s["image"], s["price"]), s["price"])
    for o in ((d.get("variants") or {}).get("options") or []):
        vals = [str(x) for x in (o.get("values") or [])]
        alts = [[str(x) for x in (o.get(k) or [])] for k in ("values_cn", "values_en", "values_pl")]
        for v, u in ((o.get("images") or {}).items()):
            if not (isinstance(u, str) and u): continue
            p = by_val.get(str(v)) or by_img.get(u)
            for al in alts:   # an image keyed by the Chinese name while the SKUs carry the English one (or the other way)
                if p is None and str(v) in al and al.index(str(v)) < len(vals): p = by_val.get(vals[al.index(str(v))])
                if p is None and str(v) in vals and vals.index(str(v)) < len(al): p = by_val.get(al[vals.index(str(v))])
            out.append((str(v)[:60], u, p))
    if d.get("main_image"): out.append(("main photo", d["main_image"], None))
    return out


def main():
    items_p, out_p = sys.argv[1], sys.argv[2]
    if not repsapi_qc.ready(): sys.exit("REPSAPI_KEY is not set")
    lines = [l.rstrip("\n").split("\t") for l in open(items_p, encoding="utf-8") if l.strip() and not l.startswith("#")]
    ph = photos()
    origs = sorted({x[1] for x in lines})
    print("finds", len(lines), "originals", len(origs), flush=True)
    look, ans = {}, {}
    todo, shown = list(origs), 0
    for rnd in range(4):   # a slow marketplace source nulls only its own fields: ask the empty ones again, a little later
        if rnd: print("asking again:", len(todo), "empty", flush=True); time.sleep(60)
        left = []
        for k in todo:
            plat, iid = k.split("/", 1)
            st, d = repsapi_qc.lookup(plat, iid)
            ans[k] = (st, d)
            if not (st == 200 and d and (d.get("title") or d.get("main_image"))): left.append(k)
            time.sleep(repsapi_qc.PAUSE)
        todo = left
        if not todo: break
    for k in origs:
        st, d = ans[k]
        if st == 200 and not (d.get("title") or d.get("main_image")) and shown < 6:
            shown += 1
            note = re.sub(r"https?://\S+", "<link>", str(d.get("note") or ""))[:200]   # never print a link
            print("empty answer: note:", note, "| availability:", json.dumps(d.get("availability"))[:120], flush=True)
        pr = (d.get("price") or {}) if st == 200 and d else {}
        raw = [s for s in (((d or {}).get("variants") or {}).get("skus") or []) if isinstance(s, dict)] if st == 200 else []
        if raw and shown < 9:   # the shape of one SKU, without its links: which field carries the price
            shown += 1
            print("sku shape:", json.dumps({a: (type(b).__name__ if a != "price" else b) for a, b in raw[0].items()}, ensure_ascii=False)[:300], flush=True)
        look[k] = {"status": st, "low": pr.get("low") if isinstance(pr, dict) else pr, "high": pr.get("high") if isinstance(pr, dict) else pr,
                   "title": (d.get("title_en") or d.get("title") or "")[:120] if d else "", "opts": options(d) if st == 200 and d else [],
                   "skus": [{"attrs": s.get("attrs"), "price": s.get("price")} for s in raw[:80]],
                   "pid": (d or {}).get("product_id"), "canon": (d or {}).get("canonical")}   # the listing's own id as the source names it
    print("looked up", len(look), "with options", sum(1 for v in look.values() if v["opts"]), flush=True)
    cache, qn = {}, {}

    def e(u):
        if u not in cache: cache[u] = emb(u)
        return cache[u]

    def one(x):
        fid, orig, price = x[0], x[1], float(x[2] or 0)
        L = look.get(orig) or {}
        rec = {"id": fid, "orig": orig, "price": price, "low": L.get("low"), "high": L.get("high"), "title": L.get("title"), "status": L.get("status"), "opts": [],
               "skus": L.get("skus") or [], "pid": L.get("pid"), "canon": L.get("canon")}
        me = e(ph.get(fid, ""))
        if me is None: rec["err"] = "no find photo"; return rec
        for name, u, cny in L.get("opts") or []:
            ce = e(u)
            if ce is not None: rec["opts"].append({"name": name, "img": u, "cny": cny, "sim": round(float(ce @ me), 4)})
        rec["opts"].sort(key=lambda o: -o["sim"]); rec["opts"] = rec["opts"][:4]
        if fid in qn: rec["qc_o"], rec["qc_w"] = qn[fid]
        return rec

    QN = int(os.environ.get("ORIG_QC") or 0)

    def qc(plat, iid, stem):
        st, total, links = repsapi_qc.photos(plat, iid, limit=QN)
        os.makedirs("qc", exist_ok=True)
        for i, u in enumerate(links[:QN]):
            try:
                req = urllib.request.Request(repsapi_qc.sized(u, 480), headers={"User-Agent": "Mozilla/5.0"})
                with urllib.request.urlopen(req, timeout=40) as r, open("qc/%s%d.jpg" % (stem, i), "wb") as f: f.write(r.read())
            except Exception:
                pass
        time.sleep(repsapi_qc.PAUSE)
        return total if st == 200 else None

    if QN:
        for x in lines:
            fid, orig = x[0], x[1]
            plat, iid = orig.split("/", 1)
            qn[fid] = (qc(plat, iid, fid + "_o"), qc("weidian", fid, fid + "_w"))
        print("QC photos read for", len(qn), "finds", flush=True)

    n = 0
    with open(out_p, "w", encoding="utf-8") as fo, ThreadPoolExecutor(6) as ex:
        for rec in ex.map(one, lines):
            fo.write(json.dumps(rec, ensure_ascii=False) + "\n"); n += 1
            if n % 50 == 0: print(n, flush=True)
    print("done", n, flush=True)


if __name__ == "__main__":
    main()
