# -*- coding: utf-8 -*-
"""The partner portal's Priority list: every find that is not the partner's yet, ranked from the best to the worst to add
to his store next (owner, 29 Nov 2026: "make all finds that are not his store go into priority so the priority has all of
the finds ranked from best to worst to add next"; earlier that day: rank on "qc photos, good materials, good price
relative to the item, a unique find that we dont already have - this is important", "have the most popular and unique
finds be the highest", and "if we dont have data you gather it right now").

The candidates:
  on the site   every find the site shows (not dead, hidden, a photo duplicate or a swap look-alike) that is not his: not
                an item of his store (data/friend_finds.json), not swapped (what he swapped is his store too, owner 29 Nov
                2026), not a find whose own listing is an item he swapped to
  not on it     the two sheet lists (data/partner_priority.json, partner_priority2.json), the same listing once, minus the
                ones that are a find of the catalogue (the find decides: a candidate, his, or hidden). Their swap id is
                the original listing's id, or "q" + 11 hex for a Taobao photo match without an item id. They go on the
                site only when he swaps one (owner, 29 Nov 2026: "Add each when he swaps it"): scripts/import_sheet.py
                --set queue prepares them (title, brand, category, clean photo), import_archive.py apply --set queue adds
                each swapped one
Each is scored 0 to 100:
  unique    35  how far its photo is from everything that is already his (his store and his swaps; CLIP), how few of
                his finds are the same brand and item type (the site's types, functions/_lib/weights.js), and for one
                not on the site, how far it is from every site find and whether the site has that brand and item type
  demand    20  site views in the last 30 and 7 days, saves and all-time views (data/stats.json) against the busiest
                candidates; one not on the site gets the median of the site's finds of the same brand and category
  qc        20  buyer QC photos on record for its listing (data/qc_bank.json, else a repsapi.pl lookup here, else the
                catalogue's count): none 0, a few more, 10 or more full marks
  materials 10  a vision call (claude-haiku-5-5) on its photo and title: 1 (cheap) to 5 (premium materials)
  price     15  its price against the site's going price for the same brand and category (the median): about half or
                less is best; dearer than the site is worst; under a fifth looks like a part or a deposit
Unknown facts count half. The same item twice drops far down (times 0.3): a photo nearly the same as a higher
candidate's (CLIP 0.95+), or the same brand and name as a higher one (swapping that one hides it as a look-alike). One
not on the site whose photo cannot be made clean (import_sheet.py --set queue: no clean single-product photo) cannot go
on the site and drops far down too.

Facts are kept in data/partner_priority_facts.json by listing ("platform:item id", or "img:<sha1>"), so each stage
only does what is missing, the best ranked first:
  python scripts/rank_priority.py unique EMB_DIR   local: CLIP against his finds, the site and each other (the site's
                                                   embeddings: scripts/find_dupes.py's EMB_DIR); needs onnxruntime
  python scripts/rank_priority.py qc [--max N]     repsapi lookups for listings the QC bank has not got (REPSAPI_KEY)
  python scripts/rank_priority.py materials [--max N] [--max-usd X]   (ANTHROPIC_API_KEY)
  python scripts/rank_priority.py rank             writes data/partner_priority_ranked.json, read by /partner
  python scripts/rank_priority.py queue            writes data/partner_queue_list.json: the candidates not on the site,
                                                   best first, for scripts/import_sheet.py --set queue
  python scripts/rank_priority.py ready            writes data/partner_queue.json: the prepared ones (title, brand,
                                                   category, clean photo), read by /partner
The facts and the files hold listings, names and counts only, nothing about a person.
"""
import base64, collections, concurrent.futures as cf, hashlib, io, json, math, os, re, statistics, sys, time, urllib.request

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from catalog_common import ROOT, img_url, load_catalog  # noqa: E402
import archive_names as N  # noqa: E402

D = lambda f: os.path.join(ROOT, "data", f)
FACTS, RANKED, QLIST, QREADY = D("partner_priority_facts.json"), D("partner_priority_ranked.json"), D("partner_queue_list.json"), D("partner_queue.json")
TARGETS, TOP = D("store_photos_targets.txt"), 4000   # the top of Priority that gets store photos and a title check
UA = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36"}
VISION = os.environ.get("PRIORITY_VISION_MODEL", "claude-haiku-5-5")
# sells (owner, 30 Nov 2026, "Yes, add it"): how well the find's brand and item type sell in his store (data/partner_sells.json,
# scripts/partner_sells.py from his shop's export); unique stays the biggest
W = {"unique": 30, "sells": 15, "demand": 20, "qc": 15, "materials": 10, "price": 10}
# how sure we are that the listing is the original seller's (owner, 1 Dec 2026: "show the very best finds first that we are
# completely sure have the original link"): data/partner_orig.json codes, a 1688 listing counts as the original. The score is
# multiplied by it, and the finds that are sure AND have buyer QC photos AND a clean photo come first (rank tier 0).
CONF = {"o": 1.0, "k": 0.9, "c": 0.85, None: 0.75, "s": 0.65, "a": 0.5, "r": 0.35}
TWIN = 0.95              # CLIP: the same item
BAD_PHOTO = ("badphoto", "kept", "gone")   # prepared, but no clean photo: it cannot go on the site


def jload(path, default):
    try: return json.load(open(path, encoding="utf-8"))
    except (OSError, ValueError): return default


def save(facts):
    facts["_updated"] = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
    json.dump(facts, open(FACTS, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"), sort_keys=True)


def get(url, timeout=30):
    return urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=timeout).read()


def lkey(p):
    """A catalogue find's listing key."""
    return "%s:%s" % (p.get("platform"), p.get("itemId") or p["id"])


def dropped():
    """Listing keys the owner took off Priority for good (data/partner_priority_drop.json)."""
    return set(((jload(D("partner_priority_drop.json"), {}) or {}).get("items") or {}))


def items():
    """Both sheet lists, the same listing once (the first list's record wins, the second adds its sales count), minus the
    ones the owner took off."""
    out, seen, drop = [], {}, dropped()
    for src, f in (("p1", "partner_priority.json"), ("p2", "partner_priority2.json")):
        for x in (jload(D(f), {}) or {}).get("items") or []:
            key = "%s:%s" % (x.get("pl"), x["id"]) if x.get("id") else "img:" + hashlib.sha1((x.get("img") or x.get("n") or "").encode()).hexdigest()[:12]
            if key in drop: continue
            if key in seen:
                if x.get("sold") is not None: seen[key].setdefault("sold", x.get("sold"))
                continue
            r = dict(x, key=key, src=src); seen[key] = r; out.append(r)
    return out


# ---------------------------------------------------------------- the site and what is his
def world():
    """(by id: every catalogue find, shown: the finds the site shows, his: ids of his finds, swaps)."""
    by = {str(p["id"]): p for p in load_catalog()[1]}
    lh, rp, sw = jload(D("link_health.json"), {}) or {}, jload(D("reported.json"), {}) or {}, jload(D("link_swaps.json"), {}) or {}
    swaps = {str(k): v for k, v in (sw.get("swaps") or {}).items() if isinstance(v, list) and len(v) > 1}
    gone = set(map(str, lh.get("dead") or [])) | set(map(str, rp.get("hidden") or [])) | set(map(str, sw.get("hide") or [])) | set(map(str, sw.get("dupe_of") or {}))
    own = set(map(str, (jload(D("friend_finds.json"), {}) or {}).get("ids") or [])) | {str(v[1]) for v in swaps.values()}
    his = {i for i, p in by.items() if i in swaps or i in own or str(p.get("itemId") or i) in own}
    return by, {i: p for i, p in by.items() if i not in gone}, his, swaps


def candidates(w=None):
    by, show, his, _ = w or world()
    out, seen, drop = [], {}, dropped()
    for i, p in show.items():
        if i in his: continue
        k = lkey(p)
        if k in seen or k in drop: continue
        r = {"key": k, "pid": i, "s": 1, "pl": p.get("platform"), "id": str(p.get("itemId") or i), "n": p.get("title") or "",
             "t": p.get("title") or "", "b": p.get("brand") or "", "cat": p.get("cat") or "", "img": img_url(p), "cny": p.get("price") or 0}
        seen[k] = r; out.append(r)
    listing = {lkey(p) for p in by.values()}
    for x in items():
        k = x["key"]
        if k in seen:
            if x.get("sold") is not None: seen[k].setdefault("sold", x.get("sold"))
            continue
        if (x.get("pid") and str(x["pid"]) in by) or (x.get("id") and str(x["id"]) in by) or k in listing: continue
        r = dict(x, pid=str(x["id"]) if x.get("id") else "q" + k[4:15], s=0); seen[k] = r; out.append(r)
    return out


def by_rank(cands):
    """The candidates, the best of the last ranking first (the stages do the top first)."""
    old = {r.get("key"): r.get("rank") or 9e9 for r in (jload(RANKED, {}) or {}).get("items") or []}
    return sorted(cands, key=lambda x: old.get(x["key"], 9e9))


_WT = None


def item_type(title, brand, cat):
    """The site's item type of a find (functions/_lib/weights.js itemTypeOf, the same table): from the title's words,
    first match wins, else from the category. "Goyard Card Wallet Pink" -> "wallets and cardholders"."""
    global _WT
    if _WT is None:
        src = open(os.path.join(ROOT, "functions", "_lib", "weights.js"), encoding="utf-8").read()
        js = src[src.index("/* WT-JSON-BEGIN */"):src.index("/* WT-JSON-END */")]
        js = js[js.index("{"):js.rindex("}") + 1]
        d = json.loads(js)
        _WT = ([(lab, re.compile(rx, re.I)) for lab, rx in d["types"]], set(d["accessoryOnly"]), d["catType"])
    types, acc_only, cat_type = _WT
    t = str(title or "")
    if brand and t.lower().startswith(str(brand).lower() + " "): t = t[len(brand) + 1:]
    if cat != "Toys":
        for lab, rx in types:
            if not rx.search(t): continue
            if not lab: break
            if lab in acc_only and cat != "Accessories": continue
            return lab
    return cat_type.get(cat) or "other finds"


def brand_type(x):
    """(folded brand, item type) of a candidate; off the site: the queue's prepared row once there, else its name."""
    if x.get("s"): return N.fold(x.get("b") or ""), item_type(x.get("n"), x.get("b"), x.get("cat"))
    b, c = brand_cat(x)
    return b, item_type(x.get("n") or x.get("t"), N.find_brand(x.get("n") or "")[0], c)


def brand_cat(x):
    if x.get("s"): return N.fold(x.get("b") or ""), x.get("cat") or ""
    text = " ".join(str(x.get(k) or "") for k in ("n", "t"))
    return N.fold(N.find_brand(text)[0] or ""), N.guess_cat(x.get("n") or x.get("t") or "") or ""


def sim_score(s):
    """1 for a photo clearly different (CLIP 0.80 or less), 0 for the same item (0.95+)."""
    return 1.0 if s <= 0.80 else 0.0 if s >= TWIN else (TWIN - s) / 0.15


# ---------------------------------------------------------------- stage: unique (local)
def stage_unique(emb_dir):
    import numpy as np, onnxruntime as ort
    from PIL import Image
    import find_dupes as FD
    by, show, his, sw = world()
    E, ids = FD.embeddings(emb_dir, list(by.values()))
    row = {i: n for n, i in enumerate(ids)}
    cands = candidates((by, show, his, sw))
    print("catalogue finds with a photo embedding: %d; candidates %d (on the site %d)" % (len(ids), len(cands), sum(x["s"] for x in cands)), flush=True)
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

    def fetch(x):
        u = x["img"]; u = "https:" + u if u.startswith("//") else u
        for t in range(3):
            try: return x, prep(get(u))
            except Exception: time.sleep(1 + t)
        return x, None
    vec = {x["key"]: E[row[x["pid"]]] for x in cands if x["s"] and x["pid"] in row}
    need = [x for x in cands if x["key"] not in vec and x.get("img")]
    got = []
    with cf.ThreadPoolExecutor(12) as ex:
        for k, (x, arr) in enumerate(ex.map(fetch, need), 1):
            if arr is not None: got.append((x, arr))
            if k % 200 == 0: print("  photos %d / %d" % (k, len(need)), flush=True)
    for i in range(0, len(got), 32):
        out = sess.run(None, {IN: np.stack([a for _, a in got[i:i + 32]]).astype(np.float32)})
        e = out[OUT.index("image_embeds")] if "image_embeds" in OUT else out[0][:, 0, :]
        e = e / np.linalg.norm(e, axis=1, keepdims=True)
        for (x, _), v in zip(got[i:i + 32], e): vec[x["key"]] = v
    print("photos embedded here: %d of %d" % (len(got), len(need)), flush=True)
    C = [x for x in cands if x["key"] in vec]
    P = np.stack([vec[x["key"]] for x in C]).astype(np.float32)
    hid = [i for i in his if i in row]; H = E[[row[i] for i in hid]]
    sid = [i for i in show if i in row]; S = E[[row[i] for i in sid]]
    his_bc = collections.Counter((N.fold(by[i].get("brand") or ""), by[i].get("cat") or "") for i in his)
    facts = jload(FACTS, {}) or {}
    for a in range(0, len(C), 1000):
        blk = P[a:a + 1000]
        sh = blk @ H.T; hb, hn = sh.max(1), sh.argmax(1)
        ss = blk @ S.T; sb, sn = ss.max(1), ss.argmax(1)
        cc = blk @ P.T
        for j in range(len(blk)):
            x = C[a + j]; f = facts.setdefault(x["key"], {})
            for old in ("u", "same", "twins"): f.pop(old, None)
            f["uh"] = [round(float(hb[j]), 4), hid[int(hn[j])]]
            if not x["s"]: f["us"] = [round(float(sb[j]), 4), sid[int(sn[j])]]
            b, c = brand_cat(x)
            f["sameh"] = his_bc.get((b, c), 0) if b else None
            cc[j, a + j] = 0
            tw = [C[m]["key"] for m in np.argsort(-cc[j])[:8] if cc[j, m] >= TWIN]
            if tw: f["tw"] = tw
            else: f.pop("tw", None)
        print("  unique %d / %d" % (min(a + 1000, len(C)), len(C)), flush=True)
    save(facts)
    print("unique: %d candidates scored against %d of his finds and %d site finds" % (len(C), len(hid), len(sid)))
    write_like(by, E, row, C, vec)


LIKE = 0.88   # CLIP between two finds of the same brand and item type: "an item like that" (pairs checked by eye, 30 Nov 2026)


def write_like(by, E, row, C, vec):
    """data/partner_like.json {pid: [pids of finds like it, closest first]}: every catalogue find and every candidate not on
    the site, paired with the finds of the same brand and item type (the site's types, from the title and from the Sonnet
    title check's answer) whose photo is LIKE or closer. Owner, 30 Nov 2026: "its because we already have a item like
    that from our friends store": a candidate like one of his finds leaves Priority (here and live on /partner the moment
    he swaps one), and one like a higher candidate drops down, so the top of the list is different items."""
    import numpy as np
    pt = (jload(D("priority_titles.json"), {}) or {}).get("items") or {}
    prep = prepared()
    nodes, embs, groups = [], [], collections.defaultdict(list)
    for i, p in by.items():
        b = N.fold(p.get("brand") or "")
        if i not in row or not b: continue
        r = pt.get(i) or {}
        ts = {item_type(t, p.get("brand"), p.get("cat")) for t in (p.get("title"), r.get("new") or r.get("held")) if t}
        n = len(nodes); nodes.append(i); embs.append(E[row[i]])
        for t in ts: groups[(b, t)].append(n)
    for x in C:
        if x["s"] or x["key"] not in vec: continue
        r0 = (prep.get(x["pid"]) or {}).get("row") or {}
        b0, c0 = brand_cat(x)
        b = N.fold(r0.get("brand") or "") or b0
        if not b: continue
        t = item_type(r0.get("title") or x.get("n"), r0.get("brand") or N.find_brand(x.get("n") or "")[0], r0.get("cat") or c0)
        n = len(nodes); nodes.append(x["pid"]); embs.append(vec[x["key"]]); groups[(b, t)].append(n)
    M = np.stack(embs).astype(np.float32)
    like = collections.defaultdict(dict)
    for members in groups.values():
        if len(members) < 2: continue
        S = M[members] @ M[members].T
        np.fill_diagonal(S, 0)
        for a, b2 in zip(*np.where(S >= LIKE)):
            na, nb = nodes[members[a]], nodes[members[b2]]
            if na != nb and S[a, b2] > like[na].get(nb, 0): like[na][nb] = float(S[a, b2])
    out = {k: [n for n, _ in sorted(v.items(), key=lambda kv: -kv[1])[:12]] for k, v in like.items()}
    json.dump({"about": "Finds like each other: the same brand and item type, photos CLIP %.2f or closer (scripts/rank_priority.py "
                        "unique). /partner and the ranking leave out a Priority find like one of his, and drop one like a "
                        "higher one." % LIKE, "min": LIKE, "items": out},
              open(D("partner_like.json"), "w", encoding="utf-8"), separators=(",", ":"))
    print("like: %d finds have one like them (%d pairs)" % (len(out), sum(map(len, out.values()))))


# ---------------------------------------------------------------- stage: qc (repsapi.pl)
def stage_qc(mx):
    import repsapi_qc as R
    if not R.ready(): sys.exit("REPSAPI_KEY is not set")
    bank = (jload(D("qc_bank.json"), {}) or {}).get("items") or {}
    facts = jload(FACTS, {}) or {}
    todo = [(x["key"], x["pl"], str(x["id"])) for x in by_rank(candidates())
            if "qc" not in facts.get(x["key"], {}) and x.get("pl") in ("1688", "taobao", "weidian") and x.get("id")
            and "%s/%s" % (x["pl"], x["id"]) not in bank]
    if mx: todo = todo[:mx]
    print("QC lookups to do: %d" % len(todo), flush=True)
    done = 0
    for k, (key, pl, iid) in enumerate(todo, 1):
        st, n, _ = R.photos(pl, iid, limit=0)
        if st == 429: print("  repsapi says the limit is reached; stopping", flush=True); break
        if st in (200, 404):
            facts.setdefault(key, {})["qc"] = n if st == 200 else 0; done += 1
        if k % 100 == 0: save(facts); print("  %d / %d" % (k, len(todo)), flush=True)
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
    im = Image.open(io.BytesIO(raw)).convert("RGBA"); bg = Image.new("RGBA", im.size, (255, 255, 255, 255)); bg.alpha_composite(im)
    im = bg.convert("RGB"); im.thumbnail((512, 512)); b = io.BytesIO(); im.save(b, "JPEG", quality=85)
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
    todo = [x for x in by_rank(candidates()) if x.get("img") and "m" not in facts.get(x["key"], {})]
    if mx: todo = todo[:mx]
    print("material looks to do: %d" % len(todo), flush=True)
    spent, done, stop = [0.0], 0, [False]

    def one(x):
        if stop[0]: return x, None, "", 0.0
        u = x["img"]; u = "https:" + u if u.startswith("//") else u
        try: raw = get(u)
        except Exception: return x, None, "", 0.0
        m, what, c = look(raw, x)
        return x, m, what, c
    with cf.ThreadPoolExecutor(8) as ex:
        futs = [ex.submit(one, x) for x in todo]
        for k, fu in enumerate(cf.as_completed(futs), 1):
            x, m, what, c = fu.result(); spent[0] += c
            if m: facts.setdefault(x["key"], {})["m"] = [m, what]; done += 1
            if k % 100 == 0: save(facts); print("  %d / %d, $%.2f" % (k, len(todo), spent[0]), flush=True)
            if spent[0] >= max_usd and not stop[0]:
                print("  the spending cap ($%.2f) is reached; stopping" % max_usd, flush=True)
                stop[0] = True
                for f2 in futs: f2.cancel()
    save(facts)
    print("materials: %d judged, $%.2f" % (done, spent[0]))


# ---------------------------------------------------------------- stage: rank
def prepared():
    """{swap id: the queue's prepared record} (scripts/import_sheet.py --set queue and its photos), {} before the first run."""
    try:
        import import_archive as IA
        st, ph = IA.staged("queue", every=True), IA.photo_records("queue")
    except Exception:  # noqa: BLE001
        return {}
    out = {}
    for k, v in st.items():
        r = ph.get(k) or {}
        out[k] = {"status": v.get("status"), "row": v.get("row"), "photo": r.get("status"), "url": r.get("url")}
    return out


def stage_rank():
    facts = jload(FACTS, {}) or {}
    w = world(); by, show, his, swaps = w
    cands = candidates(w)
    bank = (jload(D("qc_bank.json"), {}) or {}).get("items") or {}
    stats = (jload(D("stats.json"), {}) or {}).get("p") or {}
    prep = prepared()
    like = (jload(D("partner_like.json"), {}) or {}).get("items") or {}
    sells = jload(D("partner_sells.json"), {}) or {}
    s_brand, s_type = sells.get("brand") or {}, sells.get("type") or {}
    orig = (jload(D("partner_orig.json"), {}) or {}).get("items") or {}
    n0 = len(cands)
    cands = [x for x in cands if not any(n in his or n in swaps for n in (like.get(x["pid"]) or []))]   # he has one like it
    like_his = n0 - len(cands)
    med, med_cat = collections.defaultdict(list), collections.defaultdict(list)
    for p in show.values():
        pr = float(p.get("price") or 0)
        if 5 <= pr < 99999:
            b, c = N.fold(p.get("brand") or ""), p.get("cat") or ""
            med[(b, c)].append(pr); med_cat[c].append(pr)
    med = {k: statistics.median(v) for k, v in med.items() if len(v) >= 3}
    med_cat = {k: statistics.median(v) for k, v in med_cat.items() if len(v) >= 3}

    def pop(i):
        v = (stats.get(i) or []) + [0, 0, 0, 0]
        return v[1] + v[2] + 3 * v[3] + 0.05 * v[0]
    sp = sorted(pop(x["pid"]) for x in cands if x["s"])
    top = max(1.0, sp[int(0.97 * (len(sp) - 1))]) if sp else 1.0
    dem_of = lambda v: min(1.0, math.log1p(v) / math.log1p(top))
    d_bc, d_c = collections.defaultdict(list), collections.defaultdict(list)
    for i, p in show.items():
        d = dem_of(pop(i)); d_bc[(N.fold(p.get("brand") or ""), p.get("cat") or "")].append(d); d_c[p.get("cat") or ""].append(d)
    d_all = statistics.median([dem_of(v) for v in sp]) if sp else 0.0
    # brand + item type (the site's own types: a Goyard card wallet is "wallets and cardholders" whatever its photo; owner,
    # 29 Nov 2026: "we definitely have the goyard wallet"): how many of his finds, and of the site's, are that already
    bt = lambda p: (N.fold(p.get("brand") or ""), item_type(p.get("title"), p.get("brand"), p.get("cat")))
    his_bt = collections.Counter(bt(by[i]) for i in his)
    site_bt = collections.Counter(bt(p) for p in show.values())
    rows = []
    for x in cands:
        f = facts.get(x["key"], {})
        b, c = brand_cat(x)
        pq = prep.get(x["pid"]) if not x["s"] else None
        if pq and pq.get("row"):   # the queue's own reading of it: brand, category and title from the photos
            r0 = pq["row"]; b, c = N.fold(r0.get("brand") or "") or b, r0.get("cat") or c
            tb = (b, item_type(r0.get("title"), r0.get("brand"), c))
        else: tb = brand_type(x)
        # unique: far from his finds, few of his of the same brand and item type; not on the site: far from every site
        # find, and no site find of the same brand and item type
        nh = his_bt.get(tb, 0) if tb[0] else None
        cov = 0.5 if nh is None else 1.0 if nh == 0 else 0.4 if nh <= 2 else 0.15 if nh <= 9 else 0.0
        uh = f.get("uh")
        if uh:
            vis = sim_score(uh[0])
            if x["s"]: new = 0.0
            else:
                ns = site_bt.get(tb, 0) if tb[0] else None
                new = sim_score(f["us"][0]) if f.get("us") else 0.5
                if ns: new = min(new, 0.3 if ns <= 2 else 0.0)
            uniq = 0.55 * vis + 0.25 * cov + 0.20 * new
        else: vis, new, uniq = None, None, 0.5
        # demand
        if x["s"]: dem = dem_of(pop(x["pid"]))
        else:
            lst = d_bc.get((b, c)) if b and len(d_bc.get((b, c)) or []) >= 3 else d_c.get(c) if len(d_c.get(c) or []) >= 3 else None
            dem = statistics.median(lst) if lst else d_all
        # qc photos: the QC bank, else this script's lookup, else the catalogue's count
        q = None
        if x.get("pl") and x.get("id"):
            bk = bank.get("%s/%s" % (x["pl"], x["id"]))
            if bk: q = int(bk[0] or 0)
        if q is None: q = f.get("qc")
        if q is None and x["s"] and (by[x["pid"]].get("qc") or 0) > 0: q = int(by[x["pid"]]["qc"])
        qcs = 0.5 if q is None else 0.0 if q <= 0 else 1.0 if q >= 10 else 0.6 + 0.4 * math.log10(q)
        # materials
        m = f.get("m"); mats = 0.5 if not m else (m[0] - 1) / 4
        # price against the site's going price
        pr = float(x.get("cny") or 0); ref = med.get((b, c)) or med_cat.get(c)
        if pr and ref:
            r = pr / ref
            prs = 0.3 if r < 0.2 else 1.0 if r <= 0.5 else 1.0 - (r - 0.5) if r <= 1.0 else max(0.0, 0.5 - (r - 1.0) / 2)
        else: r, prs = None, 0.5
        # sells: its brand's and item type's lift in his store (1 = his average; unknown = 1), 2 or more = full marks
        sl = math.sqrt(((s_brand.get(tb[0]) or [1.0])[0] if tb[0] else 1.0) * (s_type.get(tb[1]) or [1.0])[0]) if sells else 1.0
        sls = min(1.0, sl / 2)
        score = W["unique"] * uniq + W["sells"] * sls + W["demand"] * dem + W["qc"] * qcs + W["materials"] * mats + W["price"] * prs
        oc = "o" if x.get("pl") == "1688" else (orig.get(x["pid"]) if x["s"] else None)
        score *= CONF.get(oc, CONF[None])
        why = []
        if oc == "o": why.append("Original seller")
        elif oc == "r": why.append("Maybe a reseller")
        elif oc == "a": why.append("Cheaper copy found")
        if uh and uniq >= 0.7: why.append("Unique")
        if sells and sl >= 1.5: why.append("Sells well")
        if not x["s"] and new is not None and new >= 0.7: why.append("New to the site")
        if x["s"] and dem >= 0.6: why.append("Popular")
        if q: why.append("%d QC photo%s" % (q, "" if q == 1 else "s"))
        if m and m[0] >= 4: why.append("Good materials" + (": " + m[1] if m[1] else ""))
        if r is not None and 0.2 <= r <= 0.6: why.append("Good price")
        elif r is not None and r > 1.2: why.append("Dear")
        if pq and (pq.get("status") in BAD_PHOTO or pq.get("photo") in BAD_PHOTO):
            score *= 0.3; why.insert(0, "No clean photo")
        clean = not (pq and (pq.get("status") in BAD_PHOTO or pq.get("photo") in BAD_PHOTO))
        rows.append({"x": x, "score": score, "why": why, "sure": oc == "o" and (q or 0) > 0 and clean, "oc": oc,
                     "f": {"u": round(uniq, 2), "s": round(sls, 2), "d": round(dem, 2), "q": q, "m": m[0] if m else None, "r": round(r, 2) if r else None}})
    rows.sort(key=lambda r: -r["score"])
    # the same item twice: the lower one drops far down (a photo twin, or the same brand and name: swapping the higher
    # one hides it as a look-alike, scripts/bake_swaps.py)
    placed, names, placed_pid = {}, {}, set()
    for r in rows:
        x = r["x"]
        tw = [t for t in (facts.get(x["key"], {}).get("tw") or []) if t in placed]
        pr_row = (prep.get(x["pid"]) or {}).get("row") if not x["s"] else None   # the queue's title, once prepared
        nm = (N.fold(x.get("b") or ""), re.sub(r"\s+", " ", (x.get("n") or "").lower()).strip()) if x["s"] else \
            (N.fold(pr_row.get("brand") or ""), re.sub(r"\s+", " ", (pr_row.get("title") or "").lower()).strip()) if pr_row else None
        lk = [n for n in (like.get(x["pid"]) or []) if n in placed_pid]
        if tw: r["score"] *= 0.3; r["why"] = ["Same as a higher item"] + r["why"]; r["twin"] = placed[tw[0]]; r["sure"] = False
        elif nm and nm in names: r["score"] *= 0.3; r["why"] = ["Same as a higher item"] + r["why"]; r["twin"] = names[nm]; r["sure"] = False
        elif lk: r["score"] *= 0.4; r["why"] = ["Like a higher item"] + r["why"]; r["twin"] = lk[0]; r["sure"] = False
        placed[x["key"]] = x["pid"]; placed_pid.add(x["pid"])
        if nm: names.setdefault(nm, x["pid"])
    # finds of reseller shops with no original found go last of all (owner, 2 Dec 2026: "rank the reseller the lowest on
    # /partner on priority and all finds"); "rs" tells /partner's All finds the same
    rows.sort(key=lambda r: (2 if r.get("oc") == "r" else 0 if r.get("sure") else 1, -r["score"]))
    out = []
    for n, r in enumerate(rows, 1):
        x = r["x"]
        o = {"key": x["key"], "pid": x["pid"], "s": x["s"], "rank": n, "score": round(r["score"], 1), "why": r["why"][:4]}
        if r.get("sure"): o["sure"] = 1
        if r.get("oc") == "r": o["rs"] = 1
        if not x["s"]:
            o.update({"pl": x.get("pl"), "n": x.get("n") or "", "img": x.get("img") or "", "cny": x.get("cny") or 0})
            if x.get("id"): o["id"] = str(x["id"])
        if r.get("twin"): o["twin"] = r["twin"]
        out.append(o)
    have = {"unique": sum(1 for r in rows if facts.get(r["x"]["key"], {}).get("uh")), "qc": sum(1 for r in rows if r["f"]["q"] is not None),
            "materials": sum(1 for r in rows if r["f"]["m"] is not None), "demand": sum(1 for r in rows if r["x"]["s"] and r["f"]["d"] > 0)}
    doc = {"about": "The partner portal's Priority list: every find that is not his yet, ranked from the best to the worst to add "
                    "next (scripts/rank_priority.py, owner 29 Nov 2026): unique 30, sells in his store 15 (30 Nov 2026), demand 20, "
                    "QC photos 15, materials 10, price against the site 10; unknown facts count half; times how sure we are the listing is the "
                    "original seller's (data/partner_orig.json, 1 Dec 2026), and the sure ones with QC photos and a clean photo first (sure 1). "
                    "s 1: a find on the site (pid), s 0: not on the site yet "
                    "(pid = its swap id).", "updated": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
           "facts": dict(have, items=len(out), on_site=sum(1 for o in out if o["s"]), like_his_left_out=like_his), "items": out}
    json.dump(doc, open(RANKED, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    # /partner's live copy of the like pairs among the candidates: when he swaps one, the ones like it leave at once
    pids = {o["pid"] for o in out}
    live = {k: [n for n in v if n in pids] for k, v in like.items() if k in pids}
    json.dump({"about": "Priority finds like each other (data/partner_like.json, candidates only): /partner takes a find off "
                        "Priority the moment one like it is swapped.", "items": {k: v for k, v in live.items() if v}},
              open(D("partner_like_live.json"), "w", encoding="utf-8"), separators=(",", ":"))
    # the top TOP (owner, 29 Nov 2026: "good photos and titles for the next 2-4k finds on priority"): the finds on the site
    # among them, best first, for the store photo sets (scripts/store_photos_*.py with STORE_PHOTOS_TARGETS)
    open(TARGETS, "w", encoding="utf-8").write("\n".join(o["pid"] for o in out[:TOP] if o["s"]) + "\n")
    print("ranked %d candidates (%d on the site); facts: %s" % (len(out), doc["facts"]["on_site"], have))
    for r in rows[:10]:
        x = r["x"]; print("  %5.1f  %s %-44s %s" % (r["score"], "site" if x["s"] else "new ", (x.get("n") or "")[:44], ", ".join(r["why"])))


# ---------------------------------------------------------------- the queue: candidates not on the site
def stage_queue():
    """data/partner_queue_list.json for scripts/import_sheet.py --set queue: every candidate not on the site, best first,
    with its listing details (the photo, the listing's title, the price)."""
    ranked = {r["key"]: r.get("rank") for r in (jload(RANKED, {}) or {}).get("items") or []}
    cands = sorted((x for x in candidates() if not x["s"]), key=lambda x: ranked.get(x["key"]) or 9e9)
    lst, det = [], {}
    # a swapped one whose own listing has no clean photo (or no price): his listing is staged in its place (a Weidian
    # listing: its gallery and description photos too), first in the list, and goes on the site as his item
    swaps = {str(k): v for k, v in ((jload(D("link_swaps.json"), {}) or {}).get("swaps") or {}).items() if isinstance(v, list) and len(v) > 1}
    prep = prepared()
    for x in cands:
        sw, pq = swaps.get(x["pid"]), prep.get(x["pid"]) or {}
        if sw and (pq.get("status") in BAD_PHOTO + ("no price", "gone", "failed") or pq.get("photo") in BAD_PHOTO):
            lst.append({"id": str(sw[1]), "platform": str(sw[0]), "sheet_name": x.get("n") or "", "section": "", "rank": 0, "for": x["pid"]})
    for x in cands:
        pid = x["pid"]
        lst.append({"id": pid, "platform": x.get("pl") or "taobao", "sheet_name": x.get("n") or "", "section": "", "rank": ranked.get(x["key"])})
        det[pid] = {"platform": x.get("pl") or "taobao", "src": x.get("img") or "", "title_en": (x.get("t") or x.get("n") or "").strip(), "cny": x.get("cny")}
    doc = {"about": "The partner Priority list's finds that are not on the site yet, best first (scripts/rank_priority.py queue), for "
                    "scripts/import_sheet.py --set queue: id is the swap id (the original listing, or q + 11 hex for a Taobao photo "
                    "match without an item id).", "items": lst, "details": det}
    json.dump(doc, open(QLIST, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    print("queue list: %d (with an item id %d)" % (len(lst), sum(1 for x in cands if x.get("id"))))


def stage_ready():
    """data/partner_queue.json for /partner: {swap id: [title, brand, category, clean photo]} of the prepared ones; and the
    ones that cannot be prepared ([] : no clean photo)."""
    out = {}
    for k, v in prepared().items():
        row = v.get("row") or {}
        if v.get("status") == "staged" and v.get("photo") == "cut" and v.get("url"):
            out[k] = [row.get("title") or "", row.get("brand") or "", row.get("cat") or "", v["url"]]
        elif v.get("status") in BAD_PHOTO or v.get("photo") in BAD_PHOTO:
            out[k] = []
    doc = {"about": "The partner Priority list's finds not on the site yet, prepared to go on it when he swaps one (scripts/"
                    "import_sheet.py --set queue, scripts/archive_photos.py --set queue): swap id -> [title, brand, category, "
                    "clean photo]; [] = no clean photo.", "updated": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()), "items": out}
    json.dump(doc, open(QREADY, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"), sort_keys=True)
    print("queue ready: %d prepared, %d without a clean photo" % (sum(1 for v in out.values() if v), sum(1 for v in out.values() if not v)))


def main():
    a = sys.argv[1:]
    if not a: sys.exit(__doc__)
    arg = lambda k, d: type(d)(a[a.index(k) + 1]) if k in a else d
    if a[0] == "unique": stage_unique(a[1])
    elif a[0] == "qc": stage_qc(arg("--max", 0))
    elif a[0] == "materials": stage_materials(arg("--max", 0), arg("--max-usd", 5.0))
    elif a[0] == "rank": stage_rank()
    elif a[0] == "queue": stage_queue()
    elif a[0] == "ready": stage_ready()
    else: sys.exit(__doc__)


if __name__ == "__main__":
    main()
