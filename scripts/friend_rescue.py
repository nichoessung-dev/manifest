# -*- coding: utf-8 -*-
"""Put the friend's left-out listings on the site after all, each with the best photo we can find (4 Dec 2026).

Owner, 4 Dec 2026, about the add_new listings scripts/import_friend.py left out ("no clean single-product photo in the
listing"): "put them all on the site, alot them are very good find good photos with the API key". Per listing, until a
stage gives a clean photo of one product:
  1. every photo of the listing: the main photo, all colour options, the description photos (Weidian) and the gallery of
     repsapi.pl Item Lookup (REPSAPI_KEY), one vision call (claude-sonnet-5-5) that picks a clean photo and names the find;
  2. the listing's buyer QC photos (repsapi.pl, Pro links without a badge);
  3. Google Images through serper.dev (SERPER_API_KEY) for the name stage 1 gave it: a photo only counts when the vision
     call sees the SAME product as the listing's own photos (design, colour, logo placement);
  4. else the clearest photo of the listing as it is (cut out when the cut-out passes): every listing goes on.
The photo goes to Supabase storage like import_friend.py's add_new (products/pc2/<id>-t1.webp clean cut-out, else
<id>-p1.webp; a name taken by another photo gets -r2-). The row is appended to index.html and the listing's state in
data/friend_import.json becomes "ok" with "rescue": the stage that gave the photo. scripts/friend_swaps.py then gives each
a swap to itself (the Import friend's finds workflow runs it after this).

  python scripts/friend_rescue.py [--ids a,b | (default) every add_new listing in state badphoto] [--max-usd 15] [--dry-run]
Env: ANTHROPIC_API_KEY, SUPABASE_SERVICE_KEY, REPSAPI_KEY (stages 1 and 2), SERPER_API_KEY (stage 3).
"""
import argparse, json, os, re, sys, time, urllib.parse, urllib.request

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import import_friend as IF   # noqa: E402

MODEL = os.environ.get("RESCUE_MODEL", "claude-sonnet-5-5")
PRICE = {"claude-sonnet-5-5": (2.0, 10.0), "claude-haiku-5-5": (0.10, 0.50), "claude-opus-5-5": (4.0, 20.0)}
MAX_PHOTOS = 22
spent = 0.0


def think_off(model):
    if "haiku" in model: return {"thinking": {"type": "disabled"}}
    if model.startswith("claude-sonnet-5-5"): return {"thinking": {"type": "between_tools"}}
    return {"output_config": {"effort": "low"}}


def ask(content):
    """One vision call; the JSON object of the answer ({} when there is none)."""
    global spent
    body = {"model": MODEL, "max_tokens": 1500, "messages": [{"role": "user", "content": content}], **think_off(MODEL)}
    req = urllib.request.Request("https://api.anthropic.com/v1/messages", data=json.dumps(body).encode(), headers={
        "x-api-key": os.environ["ANTHROPIC_API_KEY"], "anthropic-version": "2023-06-01", "content-type": "application/json"})
    for k in range(3):
        try:
            with urllib.request.urlopen(req, timeout=180) as r: d = json.load(r); break
        except urllib.error.HTTPError as e:
            if e.code in (429, 500, 502, 503, 529) and k < 2: time.sleep(10 * (k + 1)); continue
            raise
    u = d.get("usage") or {}; pi, po = PRICE.get(MODEL, (2.0, 10.0))
    spent += (u.get("input_tokens", 0) * pi + u.get("output_tokens", 0) * po) / 1e6
    m = re.search(r"\{.*\}", "".join(c.get("text", "") for c in d.get("content", [])), re.S)
    try: return json.loads(m.group(0)) if m else {}
    except Exception: return {}


def imgs(photos, tag="Photo"):
    out = []
    for k, (lab, im) in enumerate(photos):
        out += [{"type": "text", "text": f"{tag} {k}: {lab}"},
                {"type": "image", "source": {"type": "base64", "media_type": "image/jpeg", "data": IF.jpg64(im)}}]
    return out


NAME = ("Name the product in English: title 'Brand Item Colour' (2-7 words, Title Case, no seller codes, never the words "
        "replica, fake, rep, 1:1, custom). brand: the designer brand of the design, read from logos, monograms, signature "
        "designs and the title (Yeezy, Louis Vuitton, Off-White, Chrome Hearts, Ralph Lauren, Bape ...); '' only when there "
        "is truly no brand, never a guess. cat: exactly one of " + json.dumps(IF.CATS) + " (bottles, cups, home items, "
        "phone cases, jewellery and the like are Accessories; figures and toys are Toys). item: the item type. colour: its "
        "main colour. g: 'm', 'w' or 'u'. q: 2 to 5 English words to find photos of this exact product on Google Images "
        "(brand, model, item, colour).")
CLEAN = ("ONE single product only, fully visible: no collage or grid of several products, no text or watermark over the "
         "photo, no packaging or box as the subject, no person wearing it, no hand, and NO blurred or painted-over patch "
         "hiding a logo (a real painted or distressed design on the product is fine). A pair of shoes counts as one product.")


def stage_listing(photos, zh, hint):
    c = ask(imgs(photos) + [{"type": "text", "text":
        "These are the photos of one Chinese Weidian listing (photo 0 is its main photo, the others are labelled). Chinese "
        "title: " + json.dumps(zh, ensure_ascii=False) + ". An earlier look named it: " + json.dumps(hint, ensure_ascii=False) + ".\n"
        "1) photo: the number of the best photo for a shop catalogue that shows " + CLEAN + " -1 if no photo qualifies.\n"
        "2) " + NAME + '\nAnswer only JSON: {"photo":0,"title":"","brand":"","cat":"","item":"","colour":"","g":"m","q":""}'}])
    return c


def stage_qc(qc, c0):
    c = ask(imgs(qc, "QC photo") + [{"type": "text", "text":
        "These are buyer QC photos of one product (" + json.dumps(c0.get("title") or "", ensure_ascii=False) + "), taken at a "
        "shopping agent's warehouse. Things around the item that do not touch it (a ruler, paper, the table, a watermark in a "
        "corner) are fine, they are cut away; anything on the item (a tag on a string, a hand) is not.\n"
        "photo: the number of the QC photo that shows the whole product best, alone, straight on, sharp: " + CLEAN +
        ' -1 if none.\nAnswer only JSON: {"photo":0}'}])
    return c.get("photo")


def stage_web(ref, web, c0):
    c = ask(imgs(ref[:4], "Listing photo") + imgs(web, "Web photo") + [{"type": "text", "text":
        "The listing photos show a product sold as " + json.dumps(c0.get("title") or "", ensure_ascii=False) + ". The web "
        "photos come from a Google Images search for it.\nphoto: the number of the web photo that shows the SAME product as "
        "the listing (the same design, shape, colour, logo and its placement; a slightly different shade from the light is "
        "fine, another colourway or another model is not) AND shows " + CLEAN + " Prefer a plain white or light background. "
        '-1 when no web photo is surely the same product.\nAnswer only JSON: {"photo":0,"why":""}'}])
    return c.get("photo"), c.get("why") or ""


def stage_any(photos, c0):
    c = ask(imgs(photos) + [{"type": "text", "text":
        "These are the photos of one listing (" + json.dumps(c0.get("title") or "", ensure_ascii=False) + "). None is a "
        "perfect catalogue photo. photo: the number of the photo that shows the product most clearly and most on its own, "
        "best to cut out of its background (a plain background, the whole product, no other products). A model wearing it or "
        "a small text in a corner is acceptable when nothing is better; a grid of several different products is not. -1 only "
        'when no photo shows the product.\nAnswer only JSON: {"photo":0}'}])
    return c.get("photo")


def desc_photos(x):
    try:
        u = "https://thor.weidian.com/detail/getDetailDesc/1.0?param=" + urllib.parse.quote(json.dumps({"vItemId": x}))
        with urllib.request.urlopen(urllib.request.Request(u, headers=IF.H), timeout=40) as r: d = json.load(r)
        return [c["url"] for c in (((d.get("result") or {}).get("item_detail") or {}).get("desc_content") or [])
                if c.get("type") == 2 and c.get("url")]
    except Exception:  # noqa: BLE001
        return []


def key(u):
    return re.sub(r"[?#].*$", "", re.sub(r"^https?:", "", str(u or "")))


def load(lab_urls, cap):
    out, seen = [], set()
    for lab, u in lab_urls:
        if len(out) >= cap: break
        if not u or key(u) in seen: continue
        seen.add(key(u))
        if u.startswith("//"): u = "https:" + u
        try:
            im = IF.get_img(u)
            if min(im.size) < 200: continue
            out.append((lab, im, u))
        except Exception:  # noqa: BLE001
            pass
    return out


def web_photos(q):
    if not q or not os.environ.get("SERPER_API_KEY"): return []
    import store_photos_collect as SC
    try: res = SC.search_images(q)
    except SystemExit as e: print("  serper:", e); return []
    out = []
    for im_u, page, w, h in res[:24]:
        if w and h and min(w, h) < 400: continue
        try:
            req = urllib.request.Request(im_u, headers={"User-Agent": IF.UA})
            with urllib.request.urlopen(req, timeout=20) as r: data = r.read()
            from PIL import Image
            import io
            im = Image.open(io.BytesIO(data)); im.load()
            if min(im.size) < 400: continue
            out.append(("from " + urllib.parse.urlsplit(page).netloc, im, im_u))
        except Exception:  # noqa: BLE001
            pass
        if len(out) >= 10: break
    return out


def rescue(x, mt):
    res = IF.wd(x)
    if res is None: return {"status": "error", "note": "weidian did not answer"}
    if not (res.get("itemTitle") or res.get("itemMainPic")): return {"status": "gone", "note": "listing gone"}
    stock = res.get("itemStock")
    if isinstance(stock, (int, float)) and stock <= 0: return {"status": "gone", "note": "sold out"}
    zh = res.get("itemTitle") or ""
    urls = [("main photo", res.get("itemMainPic"))]
    urls += [("colour option " + str(v.get("attrValue") or ""), v["img"]) for at in (res.get("attrList") or [])
             for v in (at.get("attrValues") or []) if v.get("img")][:12]
    import repsapi_qc as R
    if R.ready():
        st, d = R.lookup("weidian", x)
        if st == 200 and d:
            urls += [("gallery photo %d" % (n + 1), u) for n, u in enumerate(d.get("images") or []) if isinstance(u, str)]
    urls += [("description photo %d" % (n + 1), u) for n, u in enumerate(desc_photos(x)[:10])]
    L = load(urls, MAX_PHOTOS)
    if not L: return {"status": "error", "note": "no photo of the listing loaded"}
    hint = {k: ((mt.get(x) or {}).get("cls") or {}).get(k) for k in ("brand", "title", "cat")}
    c = stage_listing([(lab, im) for lab, im, _ in L], zh, hint)
    if c.get("cat") not in IF.CATS or not c.get("title"): return {"status": "error", "note": "naming failed " + json.dumps(c)[:100]}
    k, im, how, src = c.get("photo"), None, "", ""
    if isinstance(k, int) and 0 <= k < len(L): im, how, src = L[k][1], "listing", L[k][2]
    if im is None and R.ready():
        st, _, qurls = R.photos("weidian", x, limit=16)
        Q = load([("buyer QC photo %d" % (n + 1), u) for n, u in enumerate(qurls if st == 200 else [])], 10)
        if Q:
            k = stage_qc([(lab, q) for lab, q, _ in Q], c)
            if isinstance(k, int) and 0 <= k < len(Q): im, how, src = Q[k][1], "qc", Q[k][2]
    if im is None:
        q = " ".join(str(c.get("q") or "").split()[:6]) or str(c.get("title") or "")
        W = web_photos(q)
        if W:
            k, why = stage_web([(lab, i) for lab, i, _ in L], [(lab, i) for lab, i, _ in W], c)
            if isinstance(k, int) and 0 <= k < len(W): im, how, src = W[k][1], "web", W[k][2]
    if im is None:
        k = stage_any([(lab, i) for lab, i, _ in L], c)
        k = k if isinstance(k, int) and 0 <= k < len(L) else 0
        im, how, src = L[k][1], "as_is", L[k][2]
    brand = IF.BRAND_FIX.get(str(c.get("brand") or "").strip().lower(), str(c.get("brand") or "").strip())
    img, cut = IF.to_storage(x, im, c["cat"])
    price = IF.price_of(res)
    title = re.sub(r"\s+", " ", str(c["title"]).replace("—", " ").replace("–", " ")).strip()
    row = {"id": x, "platform": "weidian", "itemId": x, "cat": c["cat"], "brand": brand, "title": title, "price": price,
           "usd": round(price / IF.RATE, 2), "qc": 0, "seller": "Weidian", "rating": 0, "views": 0,
           "variants": [[c.get("colour") or "Standard", price]], "img": img, "g": c.get("g") if c.get("g") in ("m", "w") else "m"}
    return {"status": "ok", "row": row, "zh": zh, "item": c.get("item"), "cutout": bool(cut), "rescue": how, "rescue_src": src[:300]}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--ids", default=""); ap.add_argument("--max-usd", type=float, default=15)
    ap.add_argument("--max-minutes", type=float, default=60); ap.add_argument("--dry-run", action="store_true")
    a = ap.parse_args()
    st = json.load(open(IF.STATE, encoding="utf-8")); items = st["items"]
    ffl = json.load(open(IF.LIST, encoding="utf-8")); add_new = set(map(str, ffl.get("add_new") or []))
    ids = [x for x in a.ids.replace(" ", "").split(",") if x] or \
          [x for x in (ffl.get("add_new") or []) if (items.get(str(x)) or {}).get("status") == "badphoto"]
    ids = [str(x) for x in ids]
    mt = (json.load(open(os.path.join(IF.ROOT, "data", "friend_match.json"), encoding="utf-8")) or {}).get("items") or {}
    path = os.path.join(IF.ROOT, "index.html"); html = open(path, encoding="utf-8").read()
    i = html.find(IF.TAG); s = i + len(IF.TAG); e = html.find("</script>", s); raw = html[s:e]
    have = {str(p["id"]) for p in json.loads(raw)}
    todo = [x for x in ids if x not in have and x in add_new]
    print(f"left-out listings {len(ids)}, to do {len(todo)} (model {MODEL})")
    if a.dry_run: return
    t0, n = time.time(), 0
    for x in todo:
        if spent >= a.max_usd or time.time() - t0 > a.max_minutes * 60: print("budget or time limit reached"); break
        try: rec = rescue(x, mt)
        except Exception as ex:  # noqa: BLE001
            rec = {"status": "error", "note": str(ex)[:160]}
        if rec.get("status") == "error" and (items.get(x) or {}).get("status") == "badphoto":
            items[x]["rescue_error"] = rec["note"]
        else:
            items[x] = dict(rec, date=time.strftime("%Y-%m-%d"))
        n += 1
        print(f"  {x}: {rec.get('status')} {rec.get('rescue', '')} {(rec.get('row') or {}).get('title', rec.get('note', ''))} (${spent:.2f})", flush=True)
        json.dump(st, open(IF.STATE, "w", encoding="utf-8"), ensure_ascii=False)
    add = [items[x]["row"] for x in todo if (items.get(x) or {}).get("status") == "ok" and x not in have]
    if add:
        body = raw.rstrip()
        extra = json.dumps(add, ensure_ascii=False, separators=(",", ":"))[1:-1].replace("</", "<\\/")
        new_raw = body[:-1] + "," + extra + "]"
        json.loads(new_raw)
        open(path, "w", encoding="utf-8").write(html[:s] + new_raw + html[e:])
    from collections import Counter
    print(f"done: {n} looked at, {len(add)} added; photos from {dict(Counter(items[x].get('rescue') for x in todo if items[x].get('status') == 'ok'))} (${spent:.2f})")


if __name__ == "__main__":
    main()
