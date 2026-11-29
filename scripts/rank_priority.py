# -*- coding: utf-8 -*-
"""The partner portal's Priority list, one list ranked from the most to the least urgent to swap (owner, 29 Nov 2026:
"make priority 1 and 2 go together and rank the priority between most at least hurry to swap", based on "qc photos, good
materials, good price relative to the item, a unique find that we dont already have - this is important"; "if we dont
have data you gather it right now").

The items: data/partner_priority.json and data/partner_priority2.json together, the same listing once. Each is scored
0 to 100:
  unique     40  how far its photo is from every find the site shows (CLIP), and how few site finds share its brand and
                 type. An item nearly the same as another Priority item counts once: the lower one drops far down.
  qc         25  buyer QC photos on record for its listing (repsapi.pl): none 0, a few more, 10 or more full marks.
  materials  15  a vision call (claude-haiku-5-5) on its photo and title: 1 (cheap) to 5 (premium materials).
  price      20  its price against the site's going price for the same brand and category (the median): about half or
                 less is best; dearer than the site is worst; under a fifth looks like a part or a deposit.
Unknown facts count half (a listing without an item id has no QC lookup).

Facts are kept in data/partner_priority_facts.json, so each stage only does what is missing:
  python scripts/rank_priority.py unique EMB_DIR   local: CLIP of every Priority photo against the site's CLIP embeddings
                                                   (scripts/find_dupes.py's EMB_DIR, made locally); needs onnxruntime
  python scripts/rank_priority.py qc [--max N]     repsapi lookups, 30 a minute (REPSAPI_KEY)
  python scripts/rank_priority.py materials [--max N] [--max-usd X]   (ANTHROPIC_API_KEY)
  python scripts/rank_priority.py rank             writes data/partner_priority_ranked.json, read by /partner
The facts and the ranking hold listings and names only, nothing about a person.
"""
import base64, collections, concurrent.futures as cf, hashlib, io, json, math, os, re, statistics, sys, time, urllib.request

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from catalog_common import ROOT, load_catalog  # noqa: E402
import archive_names as N  # noqa: E402

FACTS = os.path.join(ROOT, "data", "partner_priority_facts.json")
RANKED = os.path.join(ROOT, "data", "partner_priority_ranked.json")
UA = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36"}
VISION = os.environ.get("PRIORITY_VISION_MODEL", "claude-haiku-5-5")
W = {"unique": 40, "qc": 25, "materials": 15, "price": 20}


def jload(path, default):
    try: return json.load(open(path, encoding="utf-8"))
    except (OSError, ValueError): return default


def items():
    """Both lists, the same listing once (the first list's record wins, the second adds its sales count)."""
    out, seen = [], {}
    for src, f in (("p1", "partner_priority.json"), ("p2", "partner_priority2.json")):
        for x in (jload(os.path.join(ROOT, "data", f), {}) or {}).get("items") or []:
            key = "%s:%s" % (x.get("pl"), x["id"]) if x.get("id") else "img:" + hashlib.sha1((x.get("img") or x.get("n") or "").encode()).hexdigest()[:12]
            if key in seen:
                if x.get("sold") is not None: seen[key].setdefault("sold", x.get("sold"))
                continue
            r = dict(x, key=key, src=src); seen[key] = r; out.append(r)
    return out


def save(facts):
    facts["_updated"] = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
    json.dump(facts, open(FACTS, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"), sort_keys=True)


def get(url, timeout=30):
    return urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=timeout).read()


# ---------------------------------------------------------------- the site, as visitors see it
def site():
    """The finds the site shows (not dead, not hidden, not a duplicate or a swap look-alike), by id."""
    cat = load_catalog()[1]
    lh = jload(os.path.join(ROOT, "data", "link_health.json"), {}) or {}
    rp = jload(os.path.join(ROOT, "data", "reported.json"), {}) or {}
    sw = jload(os.path.join(ROOT, "data", "link_swaps.json"), {}) or {}
    gone = set(map(str, lh.get("dead") or [])) | set(map(str, rp.get("hidden") or [])) | set(map(str, sw.get("hide") or [])) | set(map(str, sw.get("dupe_of") or {}))
    return {str(p["id"]): p for p in cat if str(p["id"]) not in gone}


def brand_cat(x):
    text = " ".join(str(x.get(k) or "") for k in ("n", "t"))
    b = N.find_brand(text) or ""
    return N.fold(b), N.guess_cat(x.get("n") or x.get("t") or "") or ""


# ---------------------------------------------------------------- stage: unique (local)
def stage_unique(emb_dir):
    import numpy as np, onnxruntime as ort
    from PIL import Image
    import find_dupes as FD
    show = site()
    E, ids = FD.embeddings(emb_dir, list(show.values()))
    keep = [n for n, i in enumerate(ids) if i in show]
    E, ids = E[keep], [ids[n] for n in keep]
    print("site finds with a photo embedding: %d" % len(ids), flush=True)
    model = os.environ.get("CLIP_ONNX") or next(iter(sorted(
        __import__("glob").glob(os.path.expanduser("~/.cache/huggingface/hub/models--Xenova--clip-vit-base-patch32/snapshots/*/onnx/vision_model_quantized.onnx")))), "")
    so = ort.SessionOptions(); so.intra_op_num_threads = 4
    sess = ort.InferenceSession(model, so, providers=["CPUExecutionProvider"])
    IN, OUT = sess.get_inputs()[0].name, [o.name for o in sess.get_outputs()]
    MEAN = np.array([0.48145466, 0.4578275, 0.40821073], np.float32); STD = np.array([0.26862954, 0.26130258, 0.27577711], np.float32)

    def prep(raw):
        im = Image.open(io.BytesIO(raw)); im.draft("RGB", (448, 448)); im = im.convert("RGBA")
        bg = Image.new("RGBA", im.size, (255, 255, 255, 255)); bg.alpha_composite(im); im = bg.convert("RGB")
        w, h = im.size; s = 224 / min(w, h); im = im.resize((max(224, round(w * s)), max(224, round(h * s))), Image.BICUBIC)
        w, h = im.size; l, t = (w - 224) // 2, (h - 224) // 2
        return ((np.asarray(im.crop((l, t, l + 224, t + 224)), np.float32) / 255.0 - MEAN) / STD).transpose(2, 0, 1)

    its = [x for x in items() if x.get("img")]
    facts = jload(FACTS, {}) or {}

    def fetch(x):
        u = x["img"]; u = "https:" + u if u.startswith("//") else u
        for t in range(3):
            try: return x, prep(get(u))
            except Exception: time.sleep(1 + t)
        return x, None
    got = []
    with cf.ThreadPoolExecutor(12) as ex:
        for k, (x, arr) in enumerate(ex.map(fetch, its), 1):
            if arr is not None: got.append((x, arr))
            if k % 200 == 0: print("  photos %d / %d" % (k, len(its)), flush=True)
    print("Priority photos read: %d of %d" % (len(got), len(its)), flush=True)
    vecs = []
    for i in range(0, len(got), 32):
        out = sess.run(None, {IN: np.stack([a for _, a in got[i:i + 32]]).astype(np.float32)})
        e = out[OUT.index("image_embeds")] if "image_embeds" in OUT else out[0][:, 0, :]
        vecs.append(e / np.linalg.norm(e, axis=1, keepdims=True))
    P = np.concatenate(vecs) if vecs else np.zeros((0, 512), np.float32)
    S = P @ E.T                                   # Priority x site
    near = S.argmax(1); best = S.max(1)
    PP = P @ P.T; np.fill_diagonal(PP, 0)           # Priority x Priority
    by_brand = collections.Counter(brand_cat(p) for p in show.values())
    for n, (x, _) in enumerate(got):
        b, c = brand_cat(x)
        f = facts.setdefault(x["key"], {})
        f["u"] = [round(float(best[n]), 4), ids[int(near[n])]]
        f["same"] = by_brand.get((b, c), 0) if b else None
        twins = [got[m][0]["key"] for m in np.where(PP[n] >= 0.95)[0]]
        if twins: f["twins"] = twins
        else: f.pop("twins", None)
    save(facts)
    print("unique: %d Priority items scored against %d site finds" % (len(got), len(ids)))


# ---------------------------------------------------------------- stage: qc (repsapi.pl)
def stage_qc(mx):
    import repsapi_qc as R
    if not R.ready(): sys.exit("REPSAPI_KEY is not set")
    show_all = {str(p["id"]): p for p in load_catalog()[1]}
    facts = jload(FACTS, {}) or {}
    todo = []
    for x in items():
        if "qc" in facts.get(x["key"], {}): continue
        pl, iid = x.get("pl"), x.get("id")
        if x.get("pid") and str(x["pid"]) in show_all:   # on the site already: its listing
            p = show_all[str(x["pid"])]; pl, iid = p.get("platform"), str(p.get("itemId") or p["id"])
        if pl in ("1688", "taobao", "weidian") and iid: todo.append((x["key"], pl, str(iid)))
    if mx: todo = todo[:mx]
    print("QC lookups to do: %d" % len(todo), flush=True)
    done = 0
    for k, (key, pl, iid) in enumerate(todo, 1):
        st, n, _ = R.photos(pl, iid, limit=0)
        if st == 429: print("  repsapi says the day's limit is reached; stopping", flush=True); break
        if st in (200, 404):
            facts.setdefault(key, {})["qc"] = n if st == 200 else 0; done += 1
        if k % 50 == 0: save(facts); print("  %d / %d" % (k, len(todo)), flush=True)
        time.sleep(R.PAUSE)
    save(facts)
    print("qc: %d looked up" % done)


# ---------------------------------------------------------------- stage: materials (vision)
def think_off(model):
    m = str(model or "")
    if "haiku" in m: return {"thinking": {"type": "disabled"}}
    if m.startswith("claude-sonnet-5-5"): return {"thinking": {"type": "between_tools"}}
    return {"output_config": {"effort": "low"}}


def look(raw, x):
    from PIL import Image
    im = Image.open(io.BytesIO(raw)).convert("RGB"); im.thumbnail((512, 512)); b = io.BytesIO(); im.save(b, "JPEG", quality=85)
    content = [{"type": "image", "source": {"type": "base64", "media_type": "image/jpeg", "data": base64.b64encode(b.getvalue()).decode()}},
               {"type": "text", "text":
                "This is a clothing or accessory listing from a Chinese marketplace. Name: " + json.dumps(x.get("n") or "") +
                ". Listing title: " + json.dumps((x.get("t") or "")[:300]) + ". Judge the MATERIALS only, from the photo (fabric, "
                "knit, leather, hardware, stitching, weight as it looks) and any material words in the title (cotton, wool, "
                "cashmere, leather, suede, silk, linen, down, heavyweight, GSM; or polyester, acrylic, PU, imitation, thin). "
                "materials: 1 = cheap and thin, 3 = ordinary, 5 = premium. what: the materials in at most 6 words, or '' when unclear. "
                'Answer only JSON, no code fence: {"materials":3,"what":""}'}]
    body = json.dumps({"model": VISION, "max_tokens": 300, **think_off(VISION), "messages": [{"role": "user", "content": content}]}).encode()
    for attempt in range(3):
        if attempt: time.sleep(4 * attempt)
        req = urllib.request.Request("https://api.anthropic.com/v1/messages", data=body, headers={
            "x-api-key": os.environ["ANTHROPIC_API_KEY"], "anthropic-version": "2023-06-01", "content-type": "application/json"})
        try:
            with urllib.request.urlopen(req, timeout=90) as r: d = json.load(r)
        except Exception as e:  # noqa: BLE001
            print("  vision call failed (try %d of 3): %s" % (attempt + 1, str(e)[:80]), flush=True); continue
        u = d.get("usage") or {}
        cost = (u.get("input_tokens", 0) * 1.0 + u.get("output_tokens", 0) * 5.0) / 1e6
        m = re.search(r"\{.*\}", "".join(c.get("text", "") for c in d.get("content", [])), re.S)
        try:
            j = json.loads(m.group(0)) if m else None
            if j and 1 <= int(j.get("materials") or 0) <= 5: return int(j["materials"]), str(j.get("what") or "")[:60], cost
        except (ValueError, TypeError): pass
    return None, "", 0.0


def stage_materials(mx, max_usd):
    if not os.environ.get("ANTHROPIC_API_KEY"): sys.exit("ANTHROPIC_API_KEY is not set")
    facts = jload(FACTS, {}) or {}
    todo = [x for x in items() if x.get("img") and "m" not in facts.get(x["key"], {})]
    if mx: todo = todo[:mx]
    print("material looks to do: %d" % len(todo), flush=True)
    spent, done = [0.0], 0

    def one(x):
        u = x["img"]; u = "https:" + u if u.startswith("//") else u
        try: raw = get(u)
        except Exception: return x, None, "", 0.0
        m, what, c = look(raw, x)
        return x, m, what, c
    with cf.ThreadPoolExecutor(6) as ex:
        futs = []
        for x in todo:
            futs.append(ex.submit(one, x))
        for k, fu in enumerate(cf.as_completed(futs), 1):
            x, m, what, c = fu.result(); spent[0] += c
            if m: facts.setdefault(x["key"], {})["m"] = [m, what]; done += 1
            if k % 50 == 0: save(facts); print("  %d / %d, $%.2f" % (k, len(todo), spent[0]), flush=True)
            if spent[0] >= max_usd:
                print("  the spending cap ($%.2f) is reached; stopping" % max_usd, flush=True)
                for f2 in futs: f2.cancel()
                break
    save(facts)
    print("materials: %d judged, $%.2f" % (done, spent[0]))


# ---------------------------------------------------------------- stage: rank
def stage_rank():
    facts = jload(FACTS, {}) or {}
    show = site()
    med, med_cat = collections.defaultdict(list), collections.defaultdict(list)
    for p in show.values():
        pr = float(p.get("price") or 0)
        if 5 <= pr < 99999:
            b, c = N.fold(p.get("brand") or ""), p.get("cat") or ""
            med[(b, c)].append(pr); med_cat[c].append(pr)
    med = {k: statistics.median(v) for k, v in med.items() if len(v) >= 3}
    med_cat = {k: statistics.median(v) for k, v in med_cat.items() if len(v) >= 3}
    rows = []
    for x in items():
        f = facts.get(x["key"], {})
        b, c = brand_cat(x)
        # unique: the photo's distance from the nearest site find, and how few site finds share brand and category
        u = f.get("u")
        if u:
            sim = u[0]; vis = 1.0 if sim <= 0.80 else 0.0 if sim >= 0.95 else (0.95 - sim) / 0.15
            same = f.get("same"); cov = 0.5 if same is None else 1.0 if same == 0 else 0.6 if same < 5 else 0.3 if same < 20 else 0.0
            uniq = 0.8 * vis + 0.2 * cov
        else: uniq = 0.5
        # qc photos
        q = f.get("qc"); qcs = 0.5 if q is None else 0.0 if q <= 0 else min(1.0, 0.6 + 0.4 * math.log10(q) / math.log10(10)) if q < 10 else 1.0
        # materials
        m = f.get("m"); mats = 0.5 if not m else (m[0] - 1) / 4
        # price against the site's going price
        pr = float(x.get("cny") or 0); ref = med.get((b, c)) or med_cat.get(c)
        if pr and ref:
            r = pr / ref
            prs = 0.3 if r < 0.2 else 1.0 if r <= 0.5 else 1.0 - (r - 0.5) if r <= 1.0 else max(0.0, 0.5 - (r - 1.0) / 2)
        else: r, prs = None, 0.5
        score = W["unique"] * uniq + W["qc"] * qcs + W["materials"] * mats + W["price"] * prs
        why = []
        if u and uniq >= 0.7: why.append("Unique")
        elif u and uniq < 0.3: why.append("Similar to a site find")
        if q: why.append("%d QC photo%s" % (q, "" if q == 1 else "s"))
        if m and m[0] >= 4: why.append("Good materials" + (": " + m[1] if m[1] else ""))
        if r is not None and r <= 0.6 and r >= 0.2: why.append("Good price")
        elif r is not None and r > 1.2: why.append("Dear")
        rows.append(dict(x, score=round(score, 1), why=why, f={"uniq": round(uniq, 2), "qc": q, "m": m[0] if m else None, "ratio": round(r, 2) if r else None, "near": u[1] if u else None}))
    rows.sort(key=lambda r: -r["score"])
    # the same item twice in the list: the lower one drops far down
    placed = {}
    for r in rows:
        tw = [t for t in (facts.get(r["key"], {}).get("twins") or []) if t in placed]
        if tw: r["score"] = round(r["score"] * 0.3, 1); r["why"] = ["Same as a higher item"] + r["why"]; r["twin"] = tw[0]
        placed[r["key"]] = 1
    rows.sort(key=lambda r: -r["score"])
    for n, r in enumerate(rows, 1): r["rank"] = n
    have = {"unique": sum(1 for r in rows if facts.get(r["key"], {}).get("u")), "qc": sum(1 for r in rows if r["f"]["qc"] is not None),
            "materials": sum(1 for r in rows if r["f"]["m"] is not None)}
    doc = {"about": "The partner portal's Priority list, both lists together, ranked from the most to the least urgent to swap "
                    "(scripts/rank_priority.py, owner 29 Nov 2026): unique 40, QC photos 25, materials 15, price against the "
                    "site 20; unknown facts count half.", "updated": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
           "facts": dict(have, items=len(rows)), "items": rows}
    json.dump(doc, open(RANKED, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    print("ranked %d items; facts: %s" % (len(rows), dict(have)))
    for r in rows[:8]: print("  %5.1f  %-40s %s" % (r["score"], (r.get("n") or "")[:40], ", ".join(r["why"])))


def main():
    a = sys.argv[1:]
    if not a: sys.exit(__doc__)
    arg = lambda k, d: type(d)(a[a.index(k) + 1]) if k in a else d
    if a[0] == "unique": stage_unique(a[1])
    elif a[0] == "qc": stage_qc(arg("--max", 0))
    elif a[0] == "materials": stage_materials(arg("--max", 0), arg("--max-usd", 5.0))
    elif a[0] == "rank": stage_rank()
    else: sys.exit(__doc__)


if __name__ == "__main__":
    main()
