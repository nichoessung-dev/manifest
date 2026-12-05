# -*- coding: utf-8 -*-
"""Match the friend's Weidian listings (data/friend_finds.json) to the finds already on the site (18 Nov 2026).

The friend is the partner of the approved partner swaps. His listings are items the site already lists from other
sellers, so each one should take over the matching find: a match becomes an approved partner swap (scripts/friend_swaps.py),
and the find keeps its views and popularity while its Buy link goes to his listing.

Per listing, one at a time with a pause (resumable, data/friend_match.json keeps every listing's state):
  1. Weidian getItemSkuInfo: Chinese title, main photo, price. Gone or sold-out listings are skipped.
  2. A vision call names it: brand, category, item type, colour, an English title (claude-haiku-5-5).
  3. Candidates: finds already on the site, scored on brand, category, item type (data/catalog_ai.json "item"), colour
     and title words; the best 8 (score threshold) go on. Since 4 Dec 2026 the photo search of scripts/friend_clip.py
     (data/friend_cands.json: the 3 closest finds, then up to 3 more with CLIP similarity CLIP_MIN or more) comes first, then the title candidates fill up to 8;
     a listing of the 4 Dec export ("match_only") that the title candidates did not match is looked at again with it.
  4. A second vision call sees his photo and the candidates' photos and picks the one that is the SAME product (same
     design, logos, prints and colour) or none. Accepted at confidence 0.85 or more.
  5. Colour pass (4 Dec 2026, owner: "are you sure the site doesnt have them?"): his main photo is often every colour in one
     picture, so a listing of the 4 Dec export without a match is checked again one colour photo at a time (friend_clip.py's
     "v": the finds closest to each colour photo). Each colour can match its own find, so one listing can take several
     finds: "finds": [{find, colour, conf, reason}] (friend_swaps.py swaps each). Colours whose closest find is under
     COLOUR_MIN are skipped, at most COLOUR_MAX colours a listing. A photo (main or colour) SURE_SIM or closer to a find
     that the first check turns down gets a second opinion from the stronger model on the two photos alone.
  6. Deep pass (4 Dec 2026, owner: "are you sure we dont have the items?"): a listing still without a match after the colour
     pass whose photos came 0.88 or closer to a find in the deep photo search (every photo the site has of a find, its store
     photos too; friend_cands.json "d": [{name, img, c: [[find, sim, the find's photo that matched]]}], only finds the site
     shows without a swap) gets the same vision check on the photos that matched, at most DEEP_MAX of his photos.
  7. Source pass (4 Dec 2026, owner: "Is there any other way we can connect them? Remember the file I sendt him yesterday
     those finds I got now were to replace them"): the file ("rest of finds.xlsx") gave him each find's marketplace link,
     and he copied those listings, photos included. So a listing still without a match whose photo (main or colour) is the
     very photo (16x16 difference hash, distance 10 or less) of the 1688 or Taobao listing a find opens is that find's
     copy: friend_cands.json "s": [{name, img, c: [[find, distance]]}] (the listings' photos come from the earlier 1688 and
     Taobao image searches, kept outside the repo). Every such find still passes a vision check, by the stronger model, on
     his photo and the find's photo (`source_check`); a listing can take several.
Writes data/friend_match.json {"items": {item_id: {status, cls, cands, find, conf, reason, price}}} and
out/friend-match/report.html (his photo next to the chosen find) for spot checks. Nothing on the site changes here.

  python scripts/match_friend.py [--max-minutes 50] [--limit N] [--max-usd 15] [--redo-errors]
"""
import argparse, base64, concurrent.futures as cf, io, json, os, re, sys, threading, time, urllib.error, urllib.parse, urllib.request
from html import escape
from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from catalog_common import ROOT, load_catalog  # noqa: E402
from resize_photos import key_of  # noqa: E402

LIST = os.path.join(ROOT, "data", "friend_finds.json")
STATE = os.path.join(ROOT, "data", "friend_match.json")
OUT = os.path.join(ROOT, "out", "friend-match")
SITE = "https://www.puroclassico.com"
UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36"
H = {"User-Agent": UA, "Referer": "https://weidian.com/"}
CATS = ["Tops", "Outerwear", "Shoes", "Pants", "Shorts", "Bags", "Accessories", "Headwear", "Toys"]
MODEL = os.environ.get("FRIEND_MODEL", "claude-haiku-5-5")
CLIP_MIN = 0.75     # the 3 closest finds of the photo search, and the next ones at least this close (CLIP cosine), go to the vision check
COLOUR_MIN, COLOUR_CAND, COLOUR_MAX = 0.88, 0.85, 8   # colour pass: a colour photo's closest find, the candidates shown, colours a listing
# owner, 4 Dec 2026: "the ones that are 99-97% are usally the corrrect ones" and "you can still do a AI check since getting the
# rigth item is very imporant". Checked that day: all 31 listings whose main photo was 0.97+ like a find were that product,
# and the first vision check had said no to 3 of them. So a photo (main or colour) this close to a find still goes to the
# vision check, and when that says no, the stronger model looks at the two photos alone (confirm) and decides
SURE_SIM = 0.97
DEEP_MAX = 4        # deep pass: his photos checked a listing
ALIAS = {"essential": "essentials", "arcteryx": "arc'teryx", "cp": "cp company", "polo": "ralph lauren", "polo ralph lauren": "ralph lauren",
         "comme des garçons": "comme des garcons", "cdg": "comme des garcons", "ami paris": "ami", "carhart": "carhartt", "fear of god essentials": "essentials"}
spent = 0.0
LOCK = threading.Lock()   # several listings are checked at once (--workers): the spend counter is shared


def wd_page(item_id):
    """The listing's own shop page, read into the getItemSkuInfo shape (5 Dec 2026: thor.weidian.com closed every
    connection from our address while the shop pages still answered). {} for a deleted or off-shelf listing, None when the
    page gives nothing."""
    import html as _h
    u = "https://weidian.com/item.html?itemID=" + str(item_id)
    with urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": UA}), timeout=25) as r:
        t = r.read().decode("utf-8", "replace")
    m = re.search(r'id="__rocker-render-inject__" data-obj="([^"]*)"', t)
    if not m: return None
    d = json.loads(_h.unescape(m.group(1)))
    if (d.get("status") or {}).get("code") != 0: return None
    dm = (d.get("result") or {}).get("default_model") or {}
    it = dm.get("item_info") or {}
    fl = it.get("flag") or {}
    if fl.get("is_status_deleted") or fl.get("is_status_off_shelve") or fl.get("is_valid_item") is False: return {}
    sp = dm.get("sku_properties") or {}
    fen = lambda y: int(round(float(y) * 100)) if y not in (None, "") else 0
    skus = [{"skuInfo": {"discountPrice": fen(s.get("price")), "originalPrice": fen(s.get("origin_price")), "stock": s.get("stock"),
                         "title": s.get("title") or ""}} for s in (sp.get("sku") or {}).values()]
    return {"itemTitle": it.get("item_name") or "", "itemMainPic": it.get("item_head") or ((it.get("imgs") or [""])[0]),
            "itemStock": it.get("stock"), "itemDiscountLowPrice": it.get("itemLowPrice"), "itemOriginalLowPrice": fen(it.get("origin_price")),
            "attrList": [{"attrTitle": a.get("attr_title") or "", "attrValues": [{"attrValue": v.get("attr_value") or "", "img": v.get("img") or ""}
                                                                               for v in a.get("attr_values") or []]} for a in sp.get("attr_list") or []],
            "skuInfos": skus, "imgs": it.get("imgs") or [], "_from": "page"}


def wd(item_id):
    url = "https://thor.weidian.com/detail/getItemSkuInfo/1.0?param=" + urllib.parse.quote(json.dumps({"itemId": str(item_id)}))
    for k, wait in enumerate((0, 5, 15, 40)):
        if wait: time.sleep(wait)
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=H), timeout=25) as r: d = json.load(r)
            if (d.get("status") or {}).get("code") == 0: return d.get("result") or {}
        except Exception: pass
        try:   # the shop page when the API does not answer
            p = wd_page(item_id)
            if p is not None: return p
        except Exception: pass
    return None


def get_img(u, headers=H):
    with urllib.request.urlopen(urllib.request.Request(u, headers=headers), timeout=40) as r:
        im = Image.open(io.BytesIO(r.read())); im.load(); return im


def jpg64(im, side=448):
    im = im.convert("RGBA"); im.thumbnail((side, side))
    bg = Image.new("RGB", im.size, (255, 255, 255)); bg.paste(im, (0, 0), im)
    b = io.BytesIO(); bg.save(b, "JPEG", quality=84); return base64.b64encode(b.getvalue()).decode()



def think_off(model):
    """29 Nov 2026: Claude Haiku 5.5 and Sonnet 5.5 think by default, and the thinking counts toward max_tokens: on short
    answers it used the whole budget and the reply came back empty (stop_reason max_tokens). Haiku: thinking off (allowed at
    its default effort); Sonnet 5.5: thinking only between tool calls (its way to turn thinking off); other models: low effort.
    Used for the second opinion (Sonnet, 400 tokens: 139 of 422 came back empty); the first pick keeps its thinking."""
    m = str(model or "")
    if "haiku" in m: return {"thinking": {"type": "disabled"}}
    if m.startswith("claude-sonnet-5-5"): return {"thinking": {"type": "between_tools"}}
    return {"output_config": {"effort": "low"}}

def claude(content, max_tokens=2000, model=None):
    global spent
    body = json.dumps({"model": model or MODEL, "max_tokens": max_tokens, "messages": [{"role": "user", "content": content}], **(think_off(model) if model else {})}).encode()
    req = urllib.request.Request("https://api.anthropic.com/v1/messages", data=body, headers={
        "x-api-key": os.environ["ANTHROPIC_API_KEY"], "anthropic-version": "2023-06-01", "content-type": "application/json"})
    for wait in (0, 10, 30, 60):   # rate limits and overloads with several workers: wait and try again
        if wait: time.sleep(wait)
        try:
            with urllib.request.urlopen(req, timeout=120) as r: d = json.load(r)
            break
        except urllib.error.HTTPError as ex:
            if ex.code not in (429, 500, 502, 503, 529) or wait == 60: raise
    u = d.get("usage") or {}; mult = 3.0 if model and "sonnet" in model else 1.0
    with LOCK: spent += mult * (u.get("input_tokens", 0) * 1.0 + u.get("output_tokens", 0) * 5.0) / 1e6
    txt = "".join(c.get("text", "") for c in d.get("content", []))
    m = re.search(r"\{.*\}", txt, re.S)
    try: return json.loads(m.group(0)) if m else {"_raw": "[" + str(d.get("stop_reason")) + "] " + txt[:220], "_stop": d.get("stop_reason")}
    except Exception: return {"_raw": "[" + str(d.get("stop_reason")) + "] " + txt[:220], "_stop": d.get("stop_reason")}


def pic(im): return {"type": "image", "source": {"type": "base64", "media_type": "image/jpeg", "data": jpg64(im)}}


def classify(im, zh):
    return claude([pic(im), {"type": "text", "text":
        "A product listing from a Chinese Weidian store. Chinese title: " + json.dumps(zh, ensure_ascii=False) + ". Name the item in "
        "English. brand: the brand whose design it is (from logos or the title; football kits: the kit maker, e.g. Nike or Adidas), '' "
        "if none. cat: exactly one of " + json.dumps(CATS) + ". item: the item type (T-Shirt, Hoodie, Jersey, Belt, Sneakers ...). colour: "
        "main colour. title: 'Brand Item Colour' style, 2-7 words, football kits as 'Argentina 2026 Home Jersey'. "
        'Answer only JSON: {"brand":"","cat":"","item":"","colour":"","title":""}'}])


def words(s): return set(w for w in re.findall(r"[a-z0-9]+", str(s).lower()) if len(w) > 1)


def nb(b): b = str(b or "").strip().lower(); return ALIAS.get(b, b)


def candidates(cls, finds, ai, n=8):
    b, cat, item, col, tw = nb(cls.get("brand")), cls.get("cat"), str(cls.get("item") or "").lower(), str(cls.get("colour") or "").lower(), words(cls.get("title"))
    out = []
    for p in finds:
        if p.get("cat") != cat: continue
        pb = nb(p.get("brand")); a = ai.get(str(p["id"])) or {}
        sc = 0.0
        if b and pb == b: sc += 3
        elif b and pb and pb != b: continue           # a different brand is never the same product
        pi = str(a.get("item") or "").lower()
        if item and pi and (item in pi or pi in item): sc += 2
        pc = str(a.get("colour") or "").lower()
        if col and pc and (col in pc or pc in col): sc += 1
        pw = words(p.get("title")); sc += 3 * len(tw & pw) / max(1, len(tw | pw))
        if sc >= 3.5: out.append((sc, p))
    out.sort(key=lambda x: -x[0])
    return [p for _, p in out[:n]]


def pick(im, cands, cls):
    content = [{"type": "text", "text": f"Image 0 is a product from a partner store ({cls.get('title')}). Images 1-{len(cands)} are products "
                "already on our site."}, pic(im)]
    for i, (p, cim) in enumerate(cands, 1):
        content += [{"type": "text", "text": f"Image {i}: {p.get('title')}"}, pic(cim)]
    content.append({"type": "text", "text": "Which candidate is the SAME product as image 0: the same design (same logos and their placement, "
        "same prints, same cut and details) in the same colour? Photos can differ (angle, model, background); the product must not. "
        "A similar item of the same brand is NOT the same product. Keep the reason under 25 words. Answer only JSON, no code fence: "
        '{"choice": <number, 0 for none>, "same_design": true/false, "same_colour": true/false, "confidence": 0-1, "reason": "short"}'})
    return claude(content, 2000)


CONFIRM_MODEL = os.environ.get("FRIEND_CONFIRM_MODEL", "claude-sonnet-5-5")


def confirm(im, cim, p):
    """Second opinion on a pick the first model was not sure of: only the two photos, a stronger model."""
    return claude([{"type": "text", "text": "Image A is a product from a partner store. Image B is a product already on our site: "
                    + json.dumps(p.get("title")) + "."}, pic(im), pic(cim),
                   {"type": "text", "text": "Are A and B the SAME product: same design, same logos and placement, same prints and details, "
                    "same colour? Photos may differ (angle, background, model, a multi-colour set showing it among others). A similar item "
                    'is not the same. Answer only JSON: {"same": true/false, "confidence": 0-1, "reason": "short"}'}], 400, CONFIRM_MODEL)


def source_check(im, cim, p):
    """The source pass's vision check: his photo is the photo of the marketplace listing find p opens. Is p a product of it?"""
    return claude([{"type": "text", "text": "Image A is a photo from a partner store's listing. It is the very same picture as a photo "
                    "of the marketplace listing that our product B links to, so the partner copied that listing. Image B is "
                    "our product: " + json.dumps(p.get("title")) + "."}, pic(im), pic(cim),
                   {"type": "text", "text": "Is B one of the products sold in A's listing: the same design (same logos and placement, "
                    "same prints, same cut and details), in a colour A shows or that such a listing would sell? Photos may differ "
                    "(angle, background, cut-out, A showing several colours at once). A different design or model is NOT the same. "
                    'Answer only JSON: {"same": true/false, "confidence": 0-1, "reason": "short"}'}], 400, CONFIRM_MODEL)


def decide(im, loaded, cls):
    """The vision check of a photo against loaded candidates [(find, photo)]: (accepted, choice, verdict, second opinion).
    Accepted at confidence 0.85, or a less sure pick (0.4 or more) that the stronger model confirms at 0.8."""
    v = pick(im, loaded, cls); k = int(v.get("choice") or 0); c2 = None
    good = k and 1 <= k <= len(loaded) and v.get("same_design") and v.get("same_colour")
    ok = bool(good and float(v.get("confidence") or 0) >= 0.85)
    if not ok and good and float(v.get("confidence") or 0) >= 0.4:
        c2 = confirm(im, loaded[k - 1][1], loaded[k - 1][0])
        if c2.get("same") is True and float(c2.get("confidence") or 0) >= 0.8:
            ok = True; v = dict(v, confidence=c2.get("confidence"), reason="confirmed: " + str(c2.get("reason") or ""))
    return ok, k, v, c2


def report(rows):
    h = ["<!doctype html><meta charset=utf-8><title>Friend matches</title><style>body{font:14px system-ui,sans-serif;background:#111;color:#eee;margin:20px}"
         ".r{display:flex;gap:14px;align-items:center;border-bottom:1px solid #333;padding:10px 0}img{width:150px;height:150px;object-fit:contain;background:#ddd;border-radius:8px}"
         ".m{color:#999;font-size:12px}</style>"]
    for i, r in rows:
        f = r.get("find_p") or {}
        h.append(f"<div class=r><img src='{escape(r.get('pic') or '')}' referrerpolicy=no-referrer><img src='{escape(SITE + (f.get('img') or ''))}'>"
                 f"<div><b>{escape(r['cls'].get('title',''))}</b> -> {escape(f.get('title',''))}<div class=m>{i} -> {escape(str(r.get('find')))} | conf {r.get('conf')} | {escape(r.get('reason',''))}</div></div></div>")
    os.makedirs(OUT, exist_ok=True); open(os.path.join(OUT, "report.html"), "w", encoding="utf-8").write("".join(h))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--max-minutes", type=float, default=50); ap.add_argument("--limit", type=int, default=0)
    ap.add_argument("--max-usd", type=float, default=15); ap.add_argument("--pause", type=float, default=0.6)
    ap.add_argument("--workers", type=int, default=8, help="listings checked at once")
    ap.add_argument("--redo-errors", action="store_true")
    ap.add_argument("--ids", default="", help="only these listings, done again")
    a = ap.parse_args()
    ff = json.load(open(LIST, encoding="utf-8")); ids = ff["ids"]
    match_only = set(map(str, ff.get("match_only") or []))
    # photo search (scripts/friend_clip.py): the finds whose main photo is closest to the listing's, put before the title candidates
    cpath = os.path.join(ROOT, "data", "friend_cands.json")
    clip = ((json.load(open(cpath, encoding="utf-8")) if os.path.exists(cpath) else {}) or {}).get("items") or {}
    st = json.load(open(STATE, encoding="utf-8")) if os.path.exists(STATE) else {"items": {}}
    items = st.setdefault("items", {})
    _, cat_items, _, _ = load_catalog()
    ai = (json.load(open(os.path.join(ROOT, "data", "catalog_ai.json"), encoding="utf-8")) or {}).get("items") or {}
    swaps = json.load(open(os.path.join(ROOT, "data", "link_swaps.json"), encoding="utf-8"))
    taken_items = {v[1] for v in (swaps.get("swaps") or {}).values()}
    finds = [p for p in cat_items if p.get("img") and str(p["id"]) not in set(ids)]   # never his own finds (added by import_friend.py)
    done_states = ("matched", "nomatch", "gone", "already")
    by_id = {str(p["id"]): p for p in finds}

    taken_pids = set(map(str, (swaps.get("swaps") or {})))   # finds with a live swap stay as they are

    def clip_redo(x):
        """A listing of the 4 Dec export that the title candidates did not match is looked at again with the photo search."""
        r = items.get(x) or {}
        return x in match_only and r.get("status") == "nomatch" and not r.get("clip") and bool((clip.get(x) or {}).get("c"))

    def colour_redo(x):
        """A listing of the 4 Dec export still without a match, whose colour photos were searched: the colour pass."""
        r = items.get(x) or {}
        c = clip.get(x) or {}
        return (x in match_only and r.get("status") == "nomatch" and r.get("clip") and int(r.get("colour_pass") or 0) < 2
                and x not in taken_items and int(r.get("colour_tries") or 0) < 3
                and (any(v.get("c") and v["c"][0][1] >= COLOUR_MIN for v in c.get("v") or [])
                     or bool(c.get("c") and c["c"][0][1] >= SURE_SIM)))
    def deep_redo(x):
        """A listing of the 4 Dec export still without a match after the colour pass, with finds close in the deep search."""
        r = items.get(x) or {}
        return (x in match_only and r.get("status") == "nomatch" and not colour_redo(x) and not int(r.get("deep_pass") or 0)
                and x not in taken_items and int(r.get("deep_tries") or 0) < 3 and bool((clip.get(x) or {}).get("d")))
    def source_redo(x):
        """A listing still without a match after the deep pass whose photo is the photo of the listing a find opens."""
        r = items.get(x) or {}
        return (x in match_only and r.get("status") == "nomatch" and not colour_redo(x) and not deep_redo(x)
                and not int(r.get("source_pass") or 0) and x not in taken_items and int(r.get("source_tries") or 0) < 3
                and bool((clip.get(x) or {}).get("s")))
    todo = [x for x in ids if clip_redo(x) or colour_redo(x) or deep_redo(x) or source_redo(x) or ((items.get(x) or {}).get("status") not in done_states and (a.redo_errors or (items.get(x) or {}).get("status") != "error"))]
    if a.ids: todo = [x for x in a.ids.replace(" ", "").split(",") if x in ids]
    print(f"friend listings {len(ids)}, to do {len(todo)}, finds on the site {len(finds)}")
    t0, n, rows, img_cache = time.time(), 0, [], {}

    def photo(p):
        """A find's photo: our own 400 px copy, never Cloudflare resizing (it bills) nor Supabase directly."""
        k = key_of(p["img"])
        u = SITE + "/img/r/400/" + k + ".webp" if k else (p["img"] if p["img"].startswith("http") else SITE + p["img"])
        im2 = img_cache.get(u)
        if im2 is None: im2 = img_cache[u] = get_img(u, {"User-Agent": UA})
        return im2

    def colour_one(x):
        """The colour pass: each colour photo of the listing against the finds closest to it; a listing can take several.
        Every match passes a vision check; a photo SURE_SIM or closer to a find that the first check turned down (now, or
        in the first colour pass) gets the stronger model's second opinion on the two photos alone."""
        rec = dict(items.get(x) or {}); rec["date"] = time.strftime("%Y-%m-%d")
        ai_done = rec.get("colour_pass") == 1   # the first colour pass checked these: only the second opinion is new
        found = [f for f in rec.get("finds") or []]
        tried, errs, row, ai = [t for t in rec.get("colour_tried") or [] if ai_done], 0, None, 0
        cls = rec.get("cls") or {}
        vs = [v for v in ((clip.get(x) or {}).get("v") or []) if v.get("c") and v["c"][0][1] >= COLOUR_MIN]
        main = clip.get(x) or {}
        if main.get("c") and main["c"][0][1] >= SURE_SIM: vs.append({"name": "main", "img": main.get("pic"), "c": main["c"], "main": 1})
        vs.sort(key=lambda v: -v["c"][0][1])
        used = {f["find"] for f in found}
        for v in vs:
            free = [(f, sim) for f, sim in v["c"] if f in by_id and f not in used and f not in taken_pids]
            sure = bool(free) and free[0][1] >= SURE_SIM
            first = not (v.get("main") or ai_done)   # main photos and the first colour pass had their first check already
            if not (sure or first) or (first and ai >= COLOUR_MAX and not sure): continue
            try:
                cs = [by_id[f] for f, sim in free if sim >= COLOUR_CAND][:5]
                if not cs: continue
                ai += 1
                vim = get_img(v["img"])
                ok, k, f = False, 0, None
                if first:
                    loaded = []
                    for p in cs:
                        try: loaded.append((p, photo(p)))
                        except Exception: pass
                    if not loaded: raise RuntimeError("candidate photos failed")
                    ccls = dict(cls, title=f"{cls.get('title') or ''} (colour: {v.get('name')})".strip())
                    ok, k, vv, c2 = decide(vim, loaded, ccls)
                    if "_raw" in vv: raise RuntimeError("vision check failed: " + str(vv.get("_raw"))[:80])
                    t = {"colour": v.get("name"), "choice": k, "conf": vv.get("confidence"), "ok": bool(ok)}
                    if ok: f, conf, why = loaded[k - 1][0], vv.get("confidence"), str(vv.get("reason") or "")
                if not ok and sure:   # the photo is 0.97+ like the find: the stronger model decides on the two photos
                    top = by_id[free[0][0]]
                    c2 = confirm(vim, photo(top), top)
                    if "_raw" in c2: raise RuntimeError("second opinion failed: " + str(c2.get("_raw"))[:80])
                    t = dict(t if first else {"colour": v.get("name")}, sim=free[0][1], second={kk: c2.get(kk) for kk in ("same", "confidence")})
                    if c2.get("same") is True and float(c2.get("confidence") or 0) >= 0.8:
                        ok, f, conf, why = True, top, c2.get("confidence"), "photo %.3f, confirmed: %s" % (free[0][1], c2.get("reason") or "")
                    t["ok"] = ok
                tried.append(t)
                if ok:
                    used.add(str(f["id"]))
                    found.append({"find": str(f["id"]), "colour": v.get("name"), "img": v["img"], "conf": conf, "reason": why[:160]})
            except Exception as ex:   # noqa: BLE001
                errs += 1; tried.append({"colour": v.get("name"), "err": str(ex)[:120]})
        rec["colour_tried"] = tried
        if errs and not found and errs == ai:
            rec["colour_tries"] = int(rec.get("colour_tries") or 0) + 1   # nothing got checked: the next run tries again, at most 3 times
            return rec, None
        rec["colour_pass"] = 2
        if found:
            rec.update(status="matched", find=found[0]["find"], conf=found[0]["conf"], reason="colour: " + found[0]["reason"], finds=found)
            row = (x, dict(rec, pic=found[0]["img"], find_p=by_id[found[0]["find"]]))
        return rec, row

    def shot(u):
        """A photo of a find as the deep search saw it (its main photo or a store photo, our own copies), cached."""
        u = u if u.startswith("http") else SITE + u
        im2 = img_cache.get(u)
        if im2 is None: im2 = img_cache[u] = get_img(u, {"User-Agent": UA})
        return im2

    def deep_one(x):
        """The deep pass: each of his photos against the finds whose photos came closest, shown as the photo that matched.
        Every match passes the vision check; a photo SURE_SIM or closer that the check turns down gets the second opinion."""
        rec = dict(items.get(x) or {}); rec["date"] = time.strftime("%Y-%m-%d")
        found, tried, errs, ai, used = [], [], 0, 0, set()
        cls = rec.get("cls") or {}
        for v in ((clip.get(x) or {}).get("d") or [])[:DEEP_MAX]:
            free = [(f, sim, u) for f, sim, u in v["c"] if f in by_id and f not in used and f not in taken_pids]
            if not free: continue
            try:
                ai += 1
                vim = get_img(v["img"])
                loaded = []
                for f, sim, u in free[:5]:
                    try: loaded.append((by_id[f], shot(u)))
                    except Exception: pass
                if not loaded: raise RuntimeError("candidate photos failed")
                ccls = dict(cls, title=f"{cls.get('title') or ''} (photo: {v.get('name')})".strip())
                ok, k, vv, c2 = decide(vim, loaded, ccls)
                if "_raw" in vv: raise RuntimeError("vision check failed: " + str(vv.get("_raw"))[:80])
                t = {"photo": v.get("name"), "choice": k, "conf": vv.get("confidence"), "ok": bool(ok)}
                if ok: f, conf, why = loaded[k - 1][0], vv.get("confidence"), str(vv.get("reason") or "")
                if not ok and free[0][1] >= SURE_SIM:
                    top = by_id[free[0][0]]
                    c2 = confirm(vim, shot(free[0][2]), top)
                    if "_raw" in c2: raise RuntimeError("second opinion failed: " + str(c2.get("_raw"))[:80])
                    t.update(sim=free[0][1], second={kk: c2.get(kk) for kk in ("same", "confidence")})
                    if c2.get("same") is True and float(c2.get("confidence") or 0) >= 0.8:
                        ok, f, conf, why = True, top, c2.get("confidence"), "photo %.3f, confirmed: %s" % (free[0][1], c2.get("reason") or "")
                    t["ok"] = ok
                tried.append(t)
                if ok:
                    used.add(str(f["id"]))
                    found.append({"find": str(f["id"]), "colour": v.get("name"), "img": v["img"], "conf": conf, "reason": why[:160]})
            except Exception as ex:   # noqa: BLE001
                errs += 1; tried.append({"photo": v.get("name"), "err": str(ex)[:120]})
        rec["deep_tried"] = tried
        if errs and not found and errs == ai:
            rec["deep_tries"] = int(rec.get("deep_tries") or 0) + 1   # nothing got checked: the next run tries again, at most 3 times
            return rec, None
        rec["deep_pass"] = 1
        row = None
        if found:
            rec.update(status="matched", find=found[0]["find"], conf=found[0]["conf"], reason="deep: " + found[0]["reason"], finds=found)
            row = (x, dict(rec, pic=found[0]["img"], find_p=by_id[found[0]["find"]]))
        return rec, row

    def source_one(x):
        """The source pass: each of his photos that is the photo of the listing a find opens, against that find."""
        rec = dict(items.get(x) or {}); rec["date"] = time.strftime("%Y-%m-%d")
        found, tried, errs, ai, used = [], [], 0, 0, set()
        for v in (clip.get(x) or {}).get("s") or []:
            try: vim = get_img(v["img"])
            except Exception as ex:   # noqa: BLE001
                errs += 1; ai += 1; tried.append({"photo": v.get("name"), "err": "his photo: " + str(ex)[:100]}); continue
            for f, dist in v["c"]:
                if f not in by_id or f in used or f in taken_pids: continue
                ai += 1
                try:
                    c2 = source_check(vim, photo(by_id[f]), by_id[f])
                    if "_raw" in c2: raise RuntimeError("source check failed: " + str(c2.get("_raw"))[:80])
                    ok = c2.get("same") is True and float(c2.get("confidence") or 0) >= 0.8
                    tried.append({"photo": v.get("name"), "find": f, "dist": dist, "same": c2.get("same"), "conf": c2.get("confidence"), "ok": ok})
                    if ok:
                        used.add(f)
                        found.append({"find": f, "colour": v.get("name"), "img": v["img"], "conf": c2.get("confidence"),
                                      "reason": ("same photo as its listing (%d), confirmed: %s" % (dist, c2.get("reason") or ""))[:160]})
                except Exception as ex:   # noqa: BLE001
                    errs += 1; tried.append({"photo": v.get("name"), "find": f, "err": str(ex)[:120]})
        rec["source_tried"] = tried
        if errs and not found and errs == ai:
            rec["source_tries"] = int(rec.get("source_tries") or 0) + 1
            return rec, None
        rec["source_pass"] = 1
        row = None
        if found:
            rec.update(status="matched", find=found[0]["find"], conf=found[0]["conf"], reason="source: " + found[0]["reason"], finds=found)
            row = (x, dict(rec, pic=found[0]["img"], find_p=by_id[found[0]["find"]]))
        return rec, row

    def one(x):
        """Checks one listing; returns its record and, for a match, the report row."""
        if colour_redo(x): return colour_one(x)
        if deep_redo(x): return deep_one(x)
        if source_redo(x): return source_one(x)
        rec = {"date": time.strftime("%Y-%m-%d")}; row = None
        try:
            if x in taken_items: rec.update(status="already", reason="already a partner swap"); return rec, None
            res = wd(x); time.sleep(a.pause)
            if res is None: raise RuntimeError("weidian did not answer")
            stock = res.get("itemStock")
            if not (res.get("itemTitle") or res.get("itemMainPic")) or (isinstance(stock, (int, float)) and stock <= 0):
                rec.update(status="gone", reason="listing gone or sold out"); return rec, None
            im = get_img(res["itemMainPic"]); rec["pic"] = res["itemMainPic"]
            cls = classify(im, res.get("itemTitle") or ""); rec["cls"] = cls
            if "_raw" in cls: raise RuntimeError("naming failed: " + str(cls.get("_raw")))
            cs = candidates(cls, finds, ai)
            cc = [by_id[f] for i, (f, sim) in enumerate((clip.get(x) or {}).get("c") or []) if (i < 3 or sim >= CLIP_MIN) and f in by_id][:6]
            if (clip.get(x) or {}).get("c"): rec["clip"] = 1
            cs = (cc + [p for p in cs if p not in cc])[:8]
            rec["cands"] = [str(p["id"]) for p in cs]
            if not cs: rec.update(status="nomatch", reason="no candidate"); return rec, None
            loaded = []
            for p in cs:
                try: loaded.append((p, photo(p)))
                except Exception: pass
            if not loaded: raise RuntimeError("candidate photos failed")
            ok, k, v, c2 = decide(im, loaded, cls)
            if c2: rec["confirm"] = {kk: c2.get(kk) for kk in ("same", "confidence", "reason")}
            if ok:
                f = loaded[k - 1][0]
                rec.update(status="matched", find=str(f["id"]), conf=v.get("confidence"), reason=str(v.get("reason") or "")[:160])
                row = (x, dict(rec, find_p=f))
            else:
                rec.update(status="nomatch" if "_raw" not in v else "error", conf=v.get("confidence"), reason=str(v.get("reason") or v.get("_raw") or "")[:240])
                rec["verdict"] = {k: v.get(k) for k in ("choice", "same_design", "same_colour", "confidence")}
        except Exception as ex:   # noqa: BLE001
            rec.update(status="error", reason=str(ex)[:160])
        return rec, row

    # 4 Dec 2026 (owner: "is there anything we can do to speed up the process"): one listing took about 13 s, nearly all of
    # it waiting on Weidian and the vision calls, so --workers listings are checked at once (8: about 8 times as many a run)
    def limit():
        return time.time() - t0 > a.max_minutes * 60 or (a.limit and n >= a.limit) or spent >= a.max_usd
    with cf.ThreadPoolExecutor(a.workers) as ex:
        live, it, stop = {}, iter(todo), False
        while True:
            while not stop and len(live) < a.workers * 2:
                if limit(): stop = True; print("time, count or budget limit reached; the next run goes on"); break
                x = next(it, None)
                if x is None: stop = True; break
                n += 1; live[ex.submit(one, x)] = x
            if not live: break
            done, _ = cf.wait(live, return_when=cf.FIRST_COMPLETED)
            for fu in done:
                x = live.pop(fu); rec, row = fu.result()
                if row: rows.append(row)
                if rec.get("status") == "error":
                    # a listing that keeps failing (its photo 404s, say) would keep the chained runs restarting forever
                    tries = int((items.get(x) or {}).get("tries") or 0) + 1
                    rec["tries"] = tries
                    if "404" in str(rec.get("reason")) or tries >= 3:
                        rec.update(status="gone", reason="gave up after %d tries: %s" % (tries, rec.get("reason")))
                items[x] = rec
                if (n - len(live)) % 25 == 0:
                    print(f"  {n - len(live)} done, ${spent:.2f}, {time.time() - t0:.0f} s")
                    json.dump(st, open(STATE, "w", encoding="utf-8"), ensure_ascii=False)
            if len(img_cache) > 400: img_cache.clear()
    json.dump(st, open(STATE, "w", encoding="utf-8"), ensure_ascii=False)
    report(rows)
    from collections import Counter
    cnt = Counter(r.get("status") for r in items.values())
    left = sum(1 for x in ids if clip_redo(x) or colour_redo(x) or deep_redo(x) or source_redo(x) or (items.get(x) or {}).get("status") not in done_states)
    print(f"done: {n} this run; states {dict(cnt)}; left {left} (${spent:.2f}, {time.time() - t0:.0f} s)")


if __name__ == "__main__":
    main()
