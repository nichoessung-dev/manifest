# -*- coding: utf-8 -*-
"""The round's photo step: a find whose photo the round flagged gets a better photo of the same product (4 Dec 2026).

Owner, 4 Dec 2026: "make a round on the products and make sure its good photos"; asked about his own finds' photos:
"the hard rules only aplies to his links, replace them". So his finds and swapped finds are included; their LINKS (the
listing the Buy button opens) are never touched here, only the photo.

  python scripts/find_photos.py pick [--ids a,b] [--max-usd 15] [--max-minutes 60] [--workers 6] [--no-web]
  python scripts/find_photos.py apply [--dry-run]
  python scripts/find_photos.py report
  python scripts/find_photos.py edge [--ids a,b] [--dry-run]   (clean_edge() on the round's live cut-outs, no AI call)

pick: every find of data/find_round.json whose answer says photo_ok false (his and swapped finds first, then by interest),
not done before for the same photo. Candidates, until one is clean:
  1. the photos of the listing the Buy button opens (his listing for a swapped find) and of the find's own listing:
     Weidian's main photo and colour options, repsapi.pl Item Lookup's gallery (also 1688 and Taobao), the description
     photos; the checked store photos of data/store_photos_audit.json;
  2. its buyer QC photos (repsapi.pl, Pro links without a badge);
  3. Google Images through serper.dev for its name (a photo only counts as the SAME product).
One vision call (claude-sonnet-5-5) sees the site's photo and the candidates: is the site's photo really bad, and which
candidate shows the same product, alone and clean. The chosen photo is cut out (archive_photos.py, checked by a cheap
look: nothing missing, no background left) and stored as products/pc2/<id>-f<n>-t1.webp (else -f<n>-p1.webp, the photo
itself); an object is never replaced, so each new photo has a new name. State in data/find_round_photos.json.
apply: "img" of every find with a ready photo (status "ready" -> "fixed"), surgical row by row, on the latest catalogue;
only when the find still shows the photo the round looked at. scripts/apply_store_photos.py keeps a fixed find's photo as
its main (the store photos then lead the angles). Revert: the "old" of each record.
--rescue (owner, 5 Dec 2026, about the finds ranked last: "keep them last, but first lets do everything to fix it"): each
find with status "low" once more, with more to choose from: each item of photo S or of the listing's main photo cut out on
its own (pieces()), Google Lens matches of both photos (serper.dev /lens), up to 24 listing photos, QC photos and a Google
Images search; the vision call may give a rectangle for one item of several that touch. Each try is cut out first and the
second look judges the photo as it will be stored (a grey studio background or shop text beside the item is gone then).
"rescue" in the record: looked at once for the photo it shows.
Env: ANTHROPIC_API_KEY, SUPABASE_SERVICE_KEY, REPSAPI_KEY, SERPER_API_KEY (stage 3; SEARCH_PROVIDER=serper).
"""
import argparse, base64, collections, concurrent.futures as cf, io, json, os, re, sys, threading, time, urllib.parse, urllib.request
from datetime import datetime, timezone

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from catalog_common import ROOT, CATS, load_catalog, fetch, img_url, load_json, save_json  # noqa: E402

OUT = os.path.join(ROOT, "data", "find_round_photos.json")
ROUND = os.path.join(ROOT, "data", "find_round.json")
MODEL = os.environ.get("PHOTO_MODEL", "claude-sonnet-5-5")
CHECK_MODEL = "claude-haiku-5-5"
PRICES = {"claude-haiku-5-5": (0.10, 0.50), "claude-sonnet-5-5": (2.00, 10.0), "claude-opus-5-5": (4.00, 20.0)}
MAX_CANDS = 18
_claude, lock, spent = None, threading.Lock(), [0.0]

TOP = ("TOP QUALITY, catalogue grade: the product alone and whole, sharp, well lit, straight on, on a plain white or light "
       "background (a clean studio or official product photo), high resolution; NO text, price, shop name, stamp or "
       "watermark anywhere on the photo, no collage or grid, no person or mannequin, no hand, no hanger, no box or packaging, "
       "no clutter around it, no blurred or painted-over patch, not a screenshot. A pair of shoes or a set sold together "
       "counts as one product.")

CLEAN = ("ONE product alone and whole (a pair of shoes, a set sold together, one bag or one watch count as one), sharp, "
         "nothing added on top of the photo (no text, price, shop stamp or watermark anywhere on it), not a collage, grid or several different products, no person wearing it, "
         "no hand, no box or packaging as the subject, NO blurred or painted-over patch hiding a logo (a real printed or "
         "distressed design is fine). A plain light background is best.")

STRICT = """You choose the main photo of one find on a fashion finds website. The owner: "only the top quality is accepted".
The find: {title} (brand: {brand}; category: {cat}).
Photo S is the photo the site shows now. The listing photos show what the shopper gets (they are the reference for the
product). The web photos come from a Google Images search for it.

Return JSON:
- now_ok: true only when photo S is """ + TOP + """
- photo: the number of the candidate (listing or web) that shows the SAME product as the listing photos (same item, design,
  shape, colour, logo and its placement; another colourway or another model is not the same; the colour the title names,
  else the colour photo S shows) AND is """ + TOP + """
  Prefer an official or studio photo on white. -1 when no candidate is surely the same product and top quality.
- backups: up to 2 more candidate numbers that also qualify, best first ([] when none).
- same_product_as_s: true when photo S shows the same product as the listing photos.
- q: 2 to 6 English words to find this exact product on Google Images (brand, model, item, colour).
- why: at most 15 words.
"""

PICK = """You fix the main photo of one find on a fashion finds website.
The find: {title} (brand: {brand}; category: {cat}). The round said its photo has this problem: {problem}.
Photo S is the photo the site shows now. The other photos are candidates, labelled with where they come from: the
listing the Buy button opens, the find's own listing, checked store photos and buyer QC photos (taken at an agent's
warehouse; a ruler, paper or the table around the item is fine, it gets cut away; a tag on a string or a hand is not).

Return JSON:
- now_ok: true only when photo S is in fact fine for a shop catalogue (the round was wrong): """ + CLEAN + """
- photo: the number of the candidate that shows the SAME product as the find (same item, design, colour, logo and its
  placement; the listing photos show what the shopper gets; the colour the title names, else the colour photo S shows: a
  listing often sells several colours or models, pick the find's own) and is """ + TOP + """ -1 when none qualifies or none is
  clearly better than photo S.
- backups: up to 2 more candidate numbers that also qualify, best first ([] when none).
- same_product_as_s: true when photo S shows the same product as the listing photos (false when photo S shows another item).
- q: 2 to 6 English words to find this exact product on Google Images (brand, model, item, colour).
- why: at most 15 words.
"""
PICK_SCHEMA = {"type": "object", "additionalProperties": False, "properties": {
    "now_ok": {"type": "boolean"}, "photo": {"type": "integer"}, "backups": {"type": "array", "items": {"type": "integer"}},
    "same_product_as_s": {"type": "boolean"}, "q": {"type": "string"}, "why": {"type": "string"}},
    "required": ["now_ok", "photo", "backups", "same_product_as_s", "q", "why"]}

# A second look at every picked photo before it goes live (4 Dec 2026: of 12 first picks 5 were not good enough by eye: a
# model wearing it, a small pouch for a bag, two cardigans in one photo, a frame and watermark left, an unsure match).
VERIFY_MODEL = os.environ.get("PHOTO_VERIFY_MODEL", "claude-opus-5-5")
VERIFY = """The first photos show a product a shopper buys (photos of the seller's listing). The LAST photo is a candidate
for its main photo on a shop website, where only top quality is accepted. Check the LAST photo strictly; every answer
must be true for it to pass. Answer JSON:
- same_product: it is surely the same product as the listing photos: the same kind of item, design, shape, colour,
  print, logo and its placement (another colourway, size of bag, model or a similar item is false; unsure is false).
- same_as_find: it is the find's own item and colour. The find is sold as {title}; photo S is the photo the site showed
  (it may be bad: a watermark, a person wearing it, a box; look past that). The colour and print must be the colour the
  title names, else the one photo S shows (when photo S shows several items or colours, one of them); the design must be
  the item photo S shows (the same model, details, stones, print). A listing often sells many colours or models: another
  one of those is false. Unsure is false.
- one_product: exactly one product (a pair of shoes or a set sold together counts as one), not two or more items.
- whole: the whole product is in the photo, seen from the front (shoes from the side), not a back view, not cropped,
  not a close-up of a detail or of the print alone.
- no_person: no person, model, body part or mannequin.
- no_text: no text, watermark, shop name, stamp, price, frame or border added to the photo (print on the product is fine).
- clean_background: a plain white or light background with nothing else (no hanger, rack, floor, props, other objects).
- no_blur_patch: no blurred, pixelated or painted-over patch.
- sharp: sharp, well lit, not tiny.
- why: at most 12 words."""
VERIFY_SCHEMA = {"type": "object", "additionalProperties": False, "properties": {
    **{k: {"type": "boolean"} for k in ("same_product", "same_as_find", "one_product", "whole", "no_person", "no_text", "clean_background",
                                         "no_blur_patch", "sharp")}, "why": {"type": "string"}},
    "required": ["same_product", "same_as_find", "one_product", "whole", "no_person", "no_text", "clean_background", "no_blur_patch",
                 "sharp", "why"]}


def verify(ref, im, find):
    """(passed, answer) of the second look: ref = [(label, PIL image)] of the listing, im the picked photo, find = (title,
    the site's photo S). Same colour and design as the find (4 Dec 2026: a purple Ami sweater got a black one, a Chrome Hearts
    ring another ring of the same listing; the listing sold both)."""
    title, S = find
    try:
        v = ask(VERIFY_MODEL, blocks(ref[:3], "Listing photo") + [{"type": "text", "text": "Photo S (the site's photo):"},
                {"type": "image", "source": {"type": "base64", "media_type": "image/jpeg", "data": jpg(S)}},
                {"type": "text", "text": "LAST photo (the candidate):"},
                {"type": "image", "source": {"type": "base64", "media_type": "image/jpeg", "data": jpg(im)}},
                {"type": "text", "text": VERIFY.replace("{title}", json.dumps(title or ""))}], VERIFY_SCHEMA, 3000)
    except Exception as e:  # noqa: BLE001
        return False, {"error": str(e)[:120]}
    return all(v.get(k) is True for k in VERIFY_SCHEMA["required"] if k != "why"), v


def first_passing(c, cands, ref, find):
    """The first of the pick and its backups that passes the second look: (index or None, [answers])."""
    order = [c.get("photo")] + list(c.get("backups") or [])
    seen, looks = set(), []
    for k in order[:3]:
        if not (isinstance(k, int) and 0 <= k < len(cands)) or k in seen: continue
        seen.add(k)
        ok, v = verify(ref, cands[k][1], find); looks.append(dict(v, k=k))
        if ok: return k, looks
    return None, looks

WEB = """The listing photos show a product sold as {title}; when the title names a colour, that colour is the product's
(a listing often sells several). The web photos come from a Google Images search for it.
photo: the number of the web photo that shows the SAME product as the listing (the same design, shape, colour, logo and
its placement; a slightly different shade from the light is fine, another colourway or another model is not) AND shows
""" + CLEAN + """ -1 when no web photo is surely the same product.
"""
WEB_SCHEMA = {"type": "object", "additionalProperties": False, "properties": {
    "photo": {"type": "integer"}, "why": {"type": "string"}}, "required": ["photo", "why"]}

CUT = """The first photo is a product photo; the second is the same photo cut out of its background by a program and put
on white. ok: true when the cut-out shows the WHOLE product of the first photo (nothing of it cut away: a white shirt
whose print alone is left is false) and is clean (no leftover background, floor, hanger, hand or text around it, edges
not ragged). Answer JSON."""
CUT_SCHEMA = {"type": "object", "additionalProperties": False, "properties": {"ok": {"type": "boolean"}}, "required": ["ok"]}


def now():
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def think_off(model):
    if model.startswith("claude-haiku-5"): return {"thinking": {"type": "disabled"}}
    if model.startswith("claude-sonnet-5-5"): return {"thinking": {"type": "between_tools"}}
    return {}


def jpg(im, side=512):
    from PIL import Image
    im = im.convert("RGBA")
    bg = Image.new("RGBA", im.size, (255, 255, 255, 255)); bg.alpha_composite(im); im = bg.convert("RGB")
    im.thumbnail((side, side), Image.LANCZOS)
    b = io.BytesIO(); im.save(b, "JPEG", quality=85); return base64.standard_b64encode(b.getvalue()).decode()


def ask(model, content, schema, max_tokens=700):
    global _claude
    import anthropic
    with lock:
        if _claude is None: _claude = anthropic.Anthropic(max_retries=4, timeout=120.0)
    msg = _claude.messages.create(model=model, max_tokens=max_tokens,
        output_config={"effort": "low", "format": {"type": "json_schema", "schema": schema}},
        messages=[{"role": "user", "content": content}], **think_off(model))
    if msg.stop_reason in ("refusal", "max_tokens"): raise ValueError(msg.stop_reason)
    u = msg.usage; pi, po = PRICES.get(model, (2.0, 10.0))
    with lock: spent[0] += ((u.input_tokens or 0) * pi + (u.output_tokens or 0) * po) / 1e6
    return json.loads(next(b.text for b in msg.content if b.type == "text"))


def blocks(photos, tag):
    out = []
    for k, (lab, im) in enumerate(photos):
        out += [{"type": "text", "text": f"{tag} {k}: {lab}"},
                {"type": "image", "source": {"type": "base64", "media_type": "image/jpeg", "data": jpg(im)}}]
    return out


def key(u):
    return re.sub(r"[?#].*$", "", re.sub(r"^https?:", "", str(u or "")))


def load(lab_urls, cap, seen=None):
    import import_friend as IF
    out, seen = [], seen if seen is not None else set()
    for lab, u in lab_urls:
        if len(out) >= cap: break
        if not u or not isinstance(u, str) or key(u) in seen: continue
        seen.add(key(u))
        if u.startswith("//"): u = "https:" + u
        try:
            im = IF.get_img(u)
            if min(im.size) < 300: continue
            out.append((lab, im, u))
        except Exception:  # noqa: BLE001
            pass
    return out


def listing_urls(storefront, item, label):
    """[(label, photo link)] of one listing: Weidian's own photos, repsapi.pl's gallery, Weidian's description photos."""
    import import_friend as IF
    import repsapi_qc as R
    urls = []
    if storefront == "weidian":
        res = IF.wd(item) or {}
        urls.append((label + " main photo", res.get("itemMainPic")))
        urls += [(label + " colour option " + str(v.get("attrValue") or ""), v["img"]) for at in (res.get("attrList") or [])
                 for v in (at.get("attrValues") or []) if v.get("img")][:10]
    if R.ready():
        st, d = R.lookup(storefront, item)
        if st == 200 and d:
            if storefront != "weidian": urls.append((label + " main photo", d.get("main_image")))
            urls += [(label + " gallery photo %d" % (n + 1), u) for n, u in enumerate(d.get("images") or []) if isinstance(u, str)][:12]
    if storefront == "weidian":
        import friend_rescue as FR
        urls += [(label + " description photo %d" % (n + 1), u) for n, u in enumerate(FR.desc_photos(item)[:6])]
    return urls


def listings(p, sw):
    """[(storefront, item, label)]: the listing the Buy button opens first, then the find's own listing."""
    i = str(p["id"]); out = []
    sp = sw.get(i)
    if isinstance(sp, list) and len(sp) > 1 and sp[0] in ("weidian", "1688", "taobao"):
        out.append((sp[0], str(sp[1]), "Buy listing"))
    pl = p.get("platform")
    if pl in ("weidian", "1688", "taobao"):
        own = (pl, str(p.get("itemId") or i))
        if own not in [(a, b) for a, b, _ in out]: out.append((own[0], own[1], "find's listing" if out else "Buy listing"))
    return out


def store_urls(i, audit):
    r = audit.get(i) or {}
    out = []
    if isinstance(r.get("main"), str) and r["main"].startswith("http"): out.append(("checked store photo", r["main"]))
    out += [("checked store photo (angle)", u) for u in (r.get("gallery") or [])[:3] if isinstance(u, str)]
    return out


def make_final(im, cat):
    """(photo to store, cut out?): the program's cut-out when a cheap look passes it, else the photo on white."""
    import argparse as _a
    import archive_photos as AP
    from PIL import Image
    a = _a.Namespace(rembg_model="isnet-general-use", recut=False, max_parts=3, bg="none", fill=0.86, max_fill=0.86, shadow=0.16)
    out = None
    try: _, out = AP.cut(im.convert("RGBA"), a, cat, cat == "Shoes")
    except Exception: out = None   # noqa: BLE001
    if out is not None:
        try:
            if not ask(CHECK_MODEL, [{"type": "image", "source": {"type": "base64", "media_type": "image/jpeg", "data": jpg(im)}},
                                     {"type": "image", "source": {"type": "base64", "media_type": "image/jpeg", "data": jpg(out)}},
                                     {"type": "text", "text": CUT}], CUT_SCHEMA, 200).get("ok"):
                out = None
        except Exception: out = None   # noqa: BLE001
    if out is not None and not hazy(out): return clean_edge(out)[0], True
    # a photo with see-through parts goes on white (convert("RGB") made them black: 4 Dec 2026, a sneaker and a bear)
    src = Image.new("RGB", im.size, "white"); rgba = im.convert("RGBA"); src.paste(rgba, mask=rgba.split()[-1])
    return src, False


GLOW, HAZE = 0.15, 0.03


def hazy(out):
    """True when light parts inside the item are only half opaque (photo_edge.dark_measures haze; 5 Dec 2026: a Jordan 1
    whose white leather turned murky grey on #262626, 0.055 where every other round cut-out was 0.015 or less): such a
    photo is stored on white, as no edge treatment fixes it."""
    import photo_edge as PE
    try: return PE.dark_measures(out)[0] >= HAZE
    except Exception: return False   # noqa: BLE001


def glow(im):
    """Share of faint light pixels in the ring 3 to 12 px (at 1000 px) outside the solid item: a soft shadow of the
    source photo that the cut-out kept, a light band around the item on the dark tile."""
    import numpy as np
    from PIL import Image
    from scipy import ndimage
    im = im.convert("RGBA"); k = 1000 / max(im.size)
    if abs(k - 1) > 0.01: im = im.resize((max(1, round(im.width * k)), max(1, round(im.height * k))), Image.LANCZOS)
    x = np.asarray(im, np.float32); a = x[..., 3] / 255
    L = x[..., 0] * 0.299 + x[..., 1] * 0.587 + x[..., 2] * 0.114
    solid = a >= 0.9
    if solid.sum() < 500: return None
    ds = ndimage.distance_transform_edt(~solid)
    ring = (ds > 3) & (ds <= 12)
    return round(float(((a > 0.12) & (L > 120))[ring].mean()), 4)


def clean_edge(out):
    """(cut-out, info) for the dark tiles (5 Dec 2026: 89 of the first 136 round cut-outs showed a light rim on #262626,
    two a faint light band all around): photo_edge.py's edge_fix (colours only; alpha, size and the item's inside kept),
    then, only where a faint light band is left outside the item (glow), alpha falls to 0 within 2 px of the item."""
    import numpy as np
    from PIL import Image
    from scipy import ndimage
    import photo_edge as PE
    info = {}
    try:
        fx, info = PE.edge_fix(out)
        if fx is not None: out = fx
    except Exception as e:  # noqa: BLE001
        info = {"error": str(e)[:80]}
    g = glow(out)
    if g is not None and g >= GLOW:
        x = np.asarray(out.convert("RGBA"), np.float32); a = x[..., 3] / 255; s = max(out.size) / 1000
        solid = ndimage.binary_closing(a >= 0.5, iterations=2) | (a >= 0.5)
        ds = ndimage.distance_transform_edt(~solid)
        x[..., 3] = np.minimum(a, np.where(solid, 1, np.clip(1 - (ds - 0.5) / (2 * s + 0.5), 0, 1))) * 255
        out = Image.fromarray(x.round().astype(np.uint8), "RGBA"); info["choke"] = g
    return out, info


def edge(a):
    """The round's cut-outs already live get clean_edge(): a new photo only where the light rim (photo_edge.halo) or the
    light band (glow) clearly goes down; the record goes back to "ready" so apply points the find at it, keeps "old" (the
    photo before the round) and notes in "edge" what was measured. No AI call."""
    import import_friend as IF
    import photo_edge as PE
    _, cat, _, _ = load_catalog()
    img = {str(p["id"]): p.get("img") for p in cat}
    db = load_json(OUT, {}) or {}; items = db.get("items") or {}
    want = set(x for x in a.ids.replace(" ", "").split(",") if x)
    todo = [i for i, r in items.items() if r.get("status") == "fixed" and r.get("cut") and "edge" not in r and
            str(r.get("new") or "").endswith("-t1.webp") and img.get(i) == r.get("new") and (not want or i in want)]
    print(f"cut-outs to clean: {len(todo)}", flush=True)

    def one(i):
        r = items[i]
        try:
            im = IF.get_img(r["new"]).convert("RGBA")
            if hazy(im):   # see-through light parts: the photo on white (a light tile in dark mode)
                from PIL import Image
                w = Image.new("RGB", im.size, "white"); w.paste(im, mask=im.split()[-1])
                return i, {"white": "see-through parts", "at": now()}, None if a.dry_run else store(i, w, False)
            h0, g0 = PE.halo(im), glow(im)
            fx, _ = clean_edge(im)
            h1, g1 = PE.halo(fx), glow(fx)
            e = {"halo": [h0, h1], "glow": [g0, g1], "at": now()}
            if (h0 or 0) - (h1 or 0) < 0.03 and not ((g0 or 0) >= GLOW and (g1 or 0) <= (g0 or 0) / 2):
                e["kept"] = "no clear gain"; return i, e, None
            return i, e, None if a.dry_run else store(i, fx, True)
        except Exception as ex:  # noqa: BLE001
            return i, {"error": str(ex)[:120], "at": now()}, None
    n = collections.Counter()
    with cf.ThreadPoolExecutor(max_workers=a.workers) as ex:
        for i, e, new in ex.map(one, todo):
            n["error" if "error" in e else "kept" if "kept" in e else "on white" if "white" in e else "cleaned"] += 1
            if a.dry_run: print(" ", i, e); continue
            r = items[i]; r["edge"] = e
            if new: e["from"] = r["new"]; r.update(status="ready", img=r["new"], new=new, cut="white" not in e)
    print("edges:", dict(n))
    if not a.dry_run: save_json(OUT, db)


def store(i, src, cut):
    """Public link of the photo in Supabase storage under a name never used before."""
    import hashlib
    import archive_photos as AP
    from PIL import Image
    if max(src.size) > 1600: src = src.copy(); src.thumbnail((1600, 1600), Image.LANCZOS)
    b = io.BytesIO(); src.save(b, "WEBP", quality=84, method=5); data = b.getvalue()
    sha = hashlib.sha1(data).hexdigest()
    for n in range(1, 9):
        name = "products/pc2/%s-f%d-%s1.webp" % (i, n, "t" if cut else "p")
        if AP.upload(name, data) == "uploaded" or AP.same_remote(name, sha): return AP.PUB + name
    raise RuntimeError("no free name for " + i)


def cut_and_store(i, im, cat):
    """(public link, cut out?) of the chosen photo in Supabase storage under a name never used before."""
    src, cut = make_final(im, cat)
    return store(i, src, cut), cut


def web_query(p):
    t, b = str(p.get("title") or ""), str(p.get("brand") or "")
    return " ".join(((b + " " + t) if b and not t.lower().startswith(b.lower()) else t).split()[:7])


def strict_one(p, S, L, sw):
    """Only top quality (owner, 4 Dec 2026, about the left-out finds: "find photos on the internett or rank them really
    low, only the top quality is accpepted"): the listing's photos and Google Images in one look."""
    import friend_rescue as FR
    W = load([(lab, u) for lab, _, u in FR.web_photos(web_query(p))], 10, {key(u) for _, _, u in L})
    W = [(("web photo " + lab), im, u) for lab, im, u in W]
    cands = L[:16] + W
    text = STRICT.format(title=p.get("title") or "", brand=p.get("brand") or "(none)", cat=p.get("cat") or "")
    c = ask(MODEL, [{"type": "text", "text": "Photo S: the site's photo now"},
                    {"type": "image", "source": {"type": "base64", "media_type": "image/jpeg", "data": jpg(S)}}] +
            blocks([(lab, im) for lab, im, _ in cands], "Candidate") + [{"type": "text", "text": text}], PICK_SCHEMA)
    rec = {"pick": c, "strict": True, "web_found": len(W)}
    if c.get("now_ok") and c.get("same_product_as_s", True): return dict(rec, status="kept", note="top quality already: " + (c.get("why") or ""))
    ref = [(lab, im) for lab, im, _ in L if "Buy listing" in lab][:3] or [(lab, im) for lab, im, _ in L][:3]
    k, looks = first_passing(c, cands, ref, (p.get("title"), S))
    rec["verify"] = looks
    if k is None: return dict(rec, status="low", note="no top quality photo: " + (c.get("why") or "") +
                              (" (the pick failed the second look)" if looks else ""))
    lab, im, src = cands[k]
    new, cut = cut_and_store(str(p["id"]), im, p.get("cat") or "")
    return dict(rec, status="ready", new=new, cut=cut, how="web" if lab.startswith("web photo") else
                ("store" if "store photo" in lab else "listing"), src=src[:300])


def fix_one(p, r, sw, audit, web, strict=False):
    i = str(p["id"]); a = r.get("a") or {}
    try: cur = fetch(img_url(p))
    except Exception: cur = None   # noqa: BLE001
    from PIL import Image
    if not cur: return {"status": "error", "note": "site photo did not load"}
    S = Image.open(io.BytesIO(cur)); S.load()
    seen = {key(img_url(p))}
    L = []
    for sf, item, lab in listings(p, sw):
        L += load(listing_urls(sf, item, lab), MAX_CANDS - len(L), seen)
    L += load(store_urls(i, audit), 4, seen)
    if strict: return strict_one(p, S, L, sw)
    import repsapi_qc as R
    Q = []
    if R.ready():
        for sf, item, lab in listings(p, sw)[:1]:
            st, _, qurls = R.photos(sf, item, limit=16)
            Q = load([("buyer QC photo %d" % (n + 1), u) for n, u in enumerate(qurls if st == 200 else [])], 6, seen)
    cands = (L + Q)[:MAX_CANDS + 6]
    if not cands: return {"status": "kept", "note": "no other photo of the listing loaded"}
    text = PICK.format(title=p.get("title") or "", brand=p.get("brand") or "(none)", cat=p.get("cat") or "",
                       problem=a.get("photo_problem") or "not clean")
    c = ask(MODEL, [{"type": "text", "text": "Photo S: the site's photo now"},
             {"type": "image", "source": {"type": "base64", "media_type": "image/jpeg", "data": jpg(S)}}] +
            blocks([(lab, im) for lab, im, _ in cands], "Candidate") + [{"type": "text", "text": text}], PICK_SCHEMA)
    rec = {"pick": c}
    if c.get("now_ok") and c.get("same_product_as_s", True): return dict(rec, status="kept", note="the photo is fine: " + (c.get("why") or ""))
    ref = [(lab, x) for lab, x, _ in L if "Buy listing" in lab][:3] or [(lab, x) for lab, x, _ in L][:3]
    im, how, src = None, "", ""
    k, looks = first_passing(c, cands, ref, (p.get("title"), S)); rec["verify"] = looks
    if k is not None:
        im, src = cands[k][1], cands[k][2]; how = "qc" if k >= len(L) else ("store" if "store photo" in cands[k][0] else "listing")
    if im is None and web:
        import friend_rescue as FR
        q = " ".join(str(c.get("q") or "").split()[:6]) or " ".join([p.get("brand") or "", p.get("title") or ""]).strip()
        W = FR.web_photos(q)
        ref = [(lab, x) for lab, x, _ in L if "Buy listing" in lab][:4] or [(lab, x) for lab, x, _ in L][:4]
        if W and ref:
            w = ask(MODEL, blocks(ref, "Listing photo") + blocks([(lab, x) for lab, x, _ in W], "Web photo") +
                    [{"type": "text", "text": WEB.format(title=json.dumps(p.get("title") or ""))}], WEB_SCHEMA)
            rec["web"] = w
            kk = w.get("photo")
            if isinstance(kk, int) and 0 <= kk < len(W):
                ok, v = verify(ref, W[kk][1], (p.get("title"), S)); rec["verify_web"] = v
                if ok: im, how, src = W[kk][1], "web", W[kk][2]
    # The photo was judged not fine (now_ok false above) and nothing better passed: rank it last like strict mode does
    # (owner, 4 Dec 2026: "only the top quality is accepted"). Was "kept", which let 249 bad photos rank normally.
    if im is None: return dict(rec, status="low", note="no top quality photo: no better photo of the same product: " + (c.get("why") or ""))
    new, cut = cut_and_store(i, im, p.get("cat") or "")
    return dict(rec, status="ready", new=new, cut=cut, how=how, src=src[:300])


# The rescue pass (owner, 5 Dec 2026, asked about the finds ranked last: "keep them last, but first lets do everything to
# fix it"): for a find ranked last, more places to look and a photo judged as it will be stored.
RESCUE = """You fix the main photo of one find on a fashion finds website. The owner: "only the top quality is accepted".
The find: {title} (brand: {brand}; category: {cat}). No clean photo of it was found before, so it is ranked last.
Photo S is the photo the site shows now. The candidates are labelled with where they come from: a piece of photo S or of
the listing's main photo (one item a program cut out of a photo that showed several), the photos of the listing the Buy
button opens (what the shopper gets) and of the find's own listing, checked store photos, buyer QC photos, and web
photos (Google Lens matches of photo S and of the listing's main photo, and a Google Images search: shops, brand sites).
A piece of photo S that is one whole item, sharp and clean is the best choice: it is the find's own photo.
The chosen photo is then cut out of its background by a program and put on white: a grey or coloured studio background,
a floor, a table or a hanger's hook go away; a person, a hand, a mannequin, a box or tag in front of the item, text or a
watermark ON the item, a blurred patch and a second item touching it stay.

Return JSON:
- photo: the number of the candidate that shows the SAME product as the find (same item, design, colour, print, logo and
  its placement; the colour the title names, else the colour photo S shows; a listing often sells several colours or
  models: pick the find's own) and that, once cut out, is """ + TOP + """ -1 when none.
- backups: up to 2 more candidate numbers that also qualify, best first ([] when none).
- ref: up to 3 numbers of the LISTING photos (Buy listing or find's listing) that show the find's own item in its own
  colour as the listing sells it ([] when none does); the second look compares the chosen photo with these.
- box_photo and box: when a candidate shows several items and ONE whole item of the find's own colour can be cut out
  with a rectangle that holds no part of another item, that candidate's number and the rectangle as [left, top, right,
  bottom] in fractions of the photo's width and height (0 to 1); else -1 and [].
- why: at most 15 words.
"""
RESCUE_SCHEMA = {"type": "object", "additionalProperties": False, "properties": {
    "photo": {"type": "integer"}, "backups": {"type": "array", "items": {"type": "integer"}},
    "ref": {"type": "array", "items": {"type": "integer"}},
    "box_photo": {"type": "integer"}, "box": {"type": "array", "items": {"type": "number"}}, "why": {"type": "string"}},
    "required": ["photo", "backups", "ref", "box_photo", "box", "why"]}


def pieces(im, min_share=0.3, max_parts=4):
    """The items of a photo, each cut out on its own: (kind, [RGBA]). "split": two or more items apart from each other
    (front and back, two colours side by side: the parts of the background mask, each at least min_share of the
    biggest); "main": one item without the small bits around it (a shop's text, crumbs); ("", []) for one clean item.
    Items that touch stay one part (tried 5 Dec 2026: a thinnest-column cut did not find two tees with touching sleeves);
    for those the vision call can give a rectangle (RESCUE's box)."""
    import numpy as np
    from PIL import Image
    from scipy import ndimage
    import clean_photos as cp
    rgba = im.convert("RGBA")
    al = rgba.getchannel("A")
    if al.getextrema()[0] < 250: A = np.array(al)
    else:
        w = Image.new("RGBA", rgba.size, (255, 255, 255, 255)); w.alpha_composite(rgba)
        A = np.array(cp.rembg_mask(w, "isnet-general-use"))
    a = ndimage.binary_closing(A >= 128, structure=np.ones((5, 5)), iterations=2)
    lab, n = ndimage.label(a)
    if n < 2: return "", []
    areas = ndimage.sum(a, lab, range(1, n + 1))
    order = sorted(range(1, n + 1), key=lambda k: -areas[k - 1]); big = areas[order[0] - 1]
    keep = [k for k in order if areas[k - 1] >= min_share * big][:max_parts]
    if len(keep) == 1 and sum(areas) - big < 0.001 * a.size: return "", []
    out = []
    for k in keep:
        sel = lab == k
        ys, xs = np.where(sel); x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
        pc = rgba.copy(); pc.putalpha(Image.fromarray(np.where(sel, A, 0).astype("uint8")))
        pad = int(0.04 * max(x1 - x0, y1 - y0))
        out.append(pc.crop((max(0, x0 - pad), max(0, y0 - pad), min(rgba.width, x1 + pad), min(rgba.height, y1 + pad))))
    return ("split" if len(keep) > 1 else "main"), out


def numbered(photos, tag):
    """blocks() with each candidate's number drawn in its top left corner: with 40 photos in one call the picker mixed
    them up (5 Dec 2026: it called a photo of a model wearing sweatpants "an official photo on white")."""
    from PIL import Image, ImageDraw, ImageFont
    out = []
    for k, (lab, im) in enumerate(photos):
        x = im.convert("RGBA"); bg = Image.new("RGBA", x.size, (255, 255, 255, 255)); bg.alpha_composite(x); x = bg.convert("RGB")
        x.thumbnail((512, 512), Image.LANCZOS)
        d = ImageDraw.Draw(x); sz = max(22, x.width // 9)
        try: f = ImageFont.load_default(size=sz)
        except Exception: f = ImageFont.load_default()   # noqa: BLE001
        t = str(k); w = d.textlength(t, font=f)
        d.rectangle((0, 0, w + sz * 0.6, sz * 1.35), fill=(230, 0, 90)); d.text((sz * 0.3, sz * 0.1), t, fill="white", font=f)
        b = io.BytesIO(); x.save(b, "JPEG", quality=85)
        out += [{"type": "text", "text": f"{tag} {k} (the number in its corner): {lab}"},
                {"type": "image", "source": {"type": "base64", "media_type": "image/jpeg", "data": base64.standard_b64encode(b.getvalue()).decode()}}]
    return out


def lens_photos(u, label, cap, seen):
    """Google Lens (serper.dev) matches of a photo: [(label, PIL image, link)] of the ones 300 px and up."""
    if not u or not os.environ.get("SERPER_API_KEY"): return []
    import orig_lens as OL
    ans = OL.lens(u)
    if ans.get("error"): print("  lens:", str(ans["error"])[:120], flush=True); return []
    urls = []
    for e in (ans.get("organic") or []) + (ans.get("visual_matches") or []):
        iu = e.get("imageUrl") or ""
        src = e.get("source") or urllib.parse.urlsplit(e.get("link") or "").netloc or "?"
        if iu.startswith("http"): urls.append(("web photo (Google Lens match of %s) from %s" % (label, src[:40]), iu))
    return load(urls[:20], cap, seen)


def rescue_one(p, r, sw, audit, prev):
    i = str(p["id"])
    try: cur = fetch(img_url(p))
    except Exception: cur = None   # noqa: BLE001
    from PIL import Image
    if not cur: return {"status": "error", "note": "site photo did not load"}
    S = Image.open(io.BytesIO(cur)); S.load()
    seen = {key(img_url(p))}
    L = []
    for sf, item, lab in listings(p, sw):
        L += load(listing_urls(sf, item, lab), 24 - len(L), seen)
    L += load(store_urls(i, audit), 4, seen)
    import repsapi_qc as R
    Q = []
    if R.ready():
        for sf, item, lab in listings(p, sw)[:1]:
            st, _, qurls = R.photos(sf, item, limit=16)
            Q = load([("buyer QC photo %d" % (n + 1), u) for n, u in enumerate(qurls if st == 200 else [])], 4, seen)
    PC = []
    try:
        kind, parts = pieces(S)
        PC += [("piece %d of photo S" % (n + 1), x, img_url(p)) for n, x in enumerate(parts)]
        main = next((x for x in L if x[0] == "Buy listing main photo"), None)
        if main:
            kind, parts = pieces(main[1])
            PC += [("piece %d of the Buy listing's main photo" % (n + 1), x, main[2]) for n, x in enumerate(parts)]
    except Exception as e:  # noqa: BLE001
        print("  pieces", i, str(e)[:100], flush=True)
    W = lens_photos(img_url(p), "photo S", 8, seen)
    main = next((x for x in L if x[0] == "Buy listing main photo"), None)
    if main: W += lens_photos(main[2], "the listing's main photo", 6, seen)
    import friend_rescue as FR
    q = " ".join(str(((prev or {}).get("pick") or {}).get("q") or "").split()[:6]) or web_query(p)
    W += [("web photo (Google Images) " + lab, x, u) for lab, x, u in FR.web_photos(q) if key(u) not in seen][:6]
    cands = PC[:6] + L[:16] + Q + W[:16]
    rec = {"rescue": now(), "found": {"pieces": len(PC), "listing": len(L), "qc": len(Q), "web": len(W)}}
    if not cands: return dict(rec, status="low", note="no top quality photo: rescue found no other photo")
    text = RESCUE.format(title=p.get("title") or "", brand=p.get("brand") or "(none)", cat=p.get("cat") or "")
    c = ask(MODEL, [{"type": "text", "text": "Photo S: the site's photo now"},
                    {"type": "image", "source": {"type": "base64", "media_type": "image/jpeg", "data": jpg(S)}}] +
            numbered([(lab, x) for lab, x, _ in cands], "Candidate") + [{"type": "text", "text": text}], RESCUE_SCHEMA, 1200)
    rec["pick"] = c
    tries, box, bk = [], c.get("box") or [], c.get("box_photo")
    if isinstance(bk, int) and 0 <= bk < len(cands) and len(box) == 4 and 0 <= box[0] < box[2] <= 1 and 0 <= box[1] < box[3] <= 1:
        tries.append((bk, box))
    for k in [c.get("photo")] + list(c.get("backups") or []):
        if isinstance(k, int) and 0 <= k < len(cands) and (k, None) not in tries: tries.append((k, None))
    # the listing photos of the find's own item and colour (a listing often sells several: 5 Dec 2026, an olive beanie
    # failed "same product" against the listing's first photos, other beanies of the same listing)
    ref = [(cands[k][0], cands[k][1]) for k in (c.get("ref") or []) if isinstance(k, int) and 0 <= k < len(cands)
           and "listing" in cands[k][0] and not cands[k][0].startswith(("piece", "web"))][:3]
    # none of the listing's photos shows the find's own colour or design (5 Dec 2026: a white and red Uptempo whose listing
    # photos show white and blue and panda, an olive beanie among other beanies): the photo the site shows is the
    # reference, as a new photo only has to show the same item (never for a photo the round saw as another product)
    if not ref and (prev or {}).get("problem") != "wrong_product" and (r.get("a") or {}).get("photo_problem") != "wrong_product":
        ref = [("the site's photo of the find (photo S)", S)]
    ref = ref or [(lab, x) for lab, x, _ in L if "Buy listing" in lab][:3] or [(lab, x) for lab, x, _ in L][:3] or [("site photo", S)]
    looks = []
    for k, bx in tries[:3]:
        lab, im, src = cands[k]
        if bx:
            w, h = im.size; pad = 0.02
            im = im.crop((int(max(0, bx[0] - pad) * w), int(max(0, bx[1] - pad) * h), int(min(1, bx[2] + pad) * w), int(min(1, bx[3] + pad) * h)))
        final, cut = make_final(im, p.get("cat") or "")
        ok, v = verify(ref, final, (p.get("title"), S)); looks.append(dict(v, k=k, **({"box": bx} if bx else {})))
        if ok:
            how = ("piece" if lab.startswith("piece") else "lens" if "Google Lens" in lab else "web" if lab.startswith("web photo")
                   else "qc" if lab.startswith("buyer QC") else "store" if "store photo" in lab else "listing")
            return dict(rec, verify=looks, status="ready", new=store(i, final, cut), cut=cut, how="rescue " + how + (" box" if bx else ""), src=str(src)[:300])
    return dict(rec, verify=looks, status="low", note="no top quality photo: rescue: " + (c.get("why") or "") +
                (" (the picks failed the second look)" if looks else ""))


def todo_list(a):
    import find_round as FRD
    rnd = (load_json(ROUND, {}) or {}).get("items") or {}
    db = load_json(OUT, {}) or {}; items = db.setdefault("items", {})
    sw = (load_json(os.path.join(ROOT, "data", "link_swaps.json"), {}) or {}).get("swaps") or {}
    want = set(x for x in a.ids.replace(" ", "").split(",") if x)
    if a.rescued:
        st = (load_json(os.path.join(ROOT, "data", "friend_import.json"), {}) or {}).get("items") or {}
        want |= {str(k) for k, v in st.items() if isinstance(v, dict) and v.get("rescue")}
    out = []
    for p, part in FRD.shown():
        i = str(p["id"]); r = rnd.get(i) or {}; x = r.get("a") or {}
        if want and i not in want: continue
        d = items.get(i) or {}
        if a.rescue:   # the rescue pass: finds ranked last that it has not looked at yet with the photo they show
            if d.get("status") != "low" or d.get("img") != p.get("img") or (d.get("rescue") and not want): continue
            out.append((p, dict(r, partner=part, prev=d))); continue
        if not want and (not x or x.get("photo_ok") is not False or r.get("sig") != FRD.sig(p)): continue
        # "low" too: a find ranked last is not looked at again while it shows the same photo (else every chained run
        # paid for the same finds again and the chain never ended)
        if not want and d.get("img") == p.get("img") and d.get("status") in ("kept", "ready", "fixed", "gone", "low"): continue
        if a.strict and d.get("strict") and (d.get("img") == p.get("img") or d.get("new") == p.get("img")) and \
                d.get("status") in ("kept", "ready", "fixed", "low"): continue
        out.append((p, dict(r, partner=part)))
    return out, db, items, sw


def pick(a):
    todo, db, items, sw = todo_list(a)
    audit = (load_json(os.path.join(ROOT, "data", "store_photos_audit.json"), {}) or {}).get("items") or {}
    db.setdefault("spent", 0.0)
    print(f"photos to look at: {len(todo)} ({sum(1 for _, r in todo if r.get('partner'))} his or swapped)", flush=True)
    t0, stop, n = time.time(), None, 0
    with cf.ThreadPoolExecutor(max_workers=a.workers) as ex:
        futs, it = {}, iter(todo)

        def feed():
            nonlocal stop
            while len(futs) < a.workers * 2:
                if spent[0] >= a.max_usd or time.time() - t0 > a.max_minutes * 60:
                    stop = "budget or time limit reached"; return
                try: p, r = next(it)
                except StopIteration: return
                futs[ex.submit(rescue_one, p, r, sw, audit, r.get("prev")) if a.rescue else
                     ex.submit(fix_one, p, r, sw, audit, not a.no_web, a.strict)] = (p, r)
        feed()
        while futs:
            f = next(cf.as_completed(list(futs)))
            p, r = futs.pop(f); i = str(p["id"])
            try: rec = f.result()
            except Exception as e:  # noqa: BLE001
                rec = {"status": "error", "note": str(e)[:200]}
                if "credit balance" in str(e).lower(): stop = "out of credit"
            rec.update(img=p.get("img"), at=now(), partner=bool(r.get("partner")),
                       problem=(r.get("a") or {}).get("photo_problem") or (r.get("prev") or {}).get("problem") or "")
            if a.rescue and r.get("prev"): rec["before"] = {k: r["prev"].get(k) for k in ("note", "at") if r["prev"].get(k)}
            with lock: items[i] = rec
            n += 1
            print(f"  {i}: {rec['status']} {rec.get('how', '')} {rec.get('note', '')[:90]} (${spent[0]:.2f})", flush=True)
            if n % 25 == 0:
                with lock: save_json(OUT, dict(db, spent=round(db["spent"] + spent[0], 4)))
            if stop == "out of credit": break
            feed()
    db["spent"] = round(db["spent"] + spent[0], 4); db["updated"] = now(); save_json(OUT, db)
    c = collections.Counter(items[str(p["id"])]["status"] for p, _ in todo if str(p["id"]) in items)
    print(f"looked at {n} of {len(todo)}: {dict(c)}; spent ${db['spent']:.2f} in all" + (f" ({stop})" if stop else ""))
    if stop and n < len(todo) and stop != "out of credit": print("limit reached; the next run goes on")


def apply(a):
    import apply_catalog_ai as AC
    db = load_json(OUT, {}) or {}; items = db.get("items") or {}
    path = os.path.join(ROOT, "index.html"); html = open(path, encoding="utf-8").read()
    tag = '<script type="application/json" id="pc-catalog">'
    s = html.find(tag) + len(tag); e = html.find("</script>", s); raw = html[s:e]
    byid = {str(p["id"]): p for p in json.loads(raw)}
    cnt = collections.Counter()
    for i, r in items.items():
        if r.get("status") != "ready": continue
        p = byid.get(i)
        if not p: cnt["not in the catalogue"] += 1; continue
        if p.get("img") != r.get("img"): r["status"] = "stale"; cnt["shows another photo now"] += 1; continue
        span = AC.object_span(raw, i)
        obj = raw[span[0]:span[1]] if span else None
        new = AC.set_field(obj, "img", p.get("img"), r["new"]) if obj else None
        if new is None: cnt["row not found"] += 1; continue
        raw = raw[:span[0]] + new + raw[span[1]:]
        # "old" stays the photo before the round when edge() cleaned a round photo (the revert goes all the way back)
        r.update(status="fixed", old=r.get("old") or p.get("img"), fixed=now()); cnt["fixed" + (" (his)" if r.get("partner") else "")] += 1
    low = sorted(i for i, r in items.items() if r.get("status") == "low" and i in byid and byid[i].get("img") == r.get("img"))
    cnt["ranked last (no top quality photo)"] = len(low)
    print("photos:", dict(cnt))
    if a.dry_run: return
    write_low(low)
    if any(k.startswith("fixed") for k in cnt):
        json.loads(raw)
        open(path, "w", encoding="utf-8").write(html[:s] + raw + html[e:])
    save_json(OUT, db)


def write_low(low):
    """Finds without a top quality photo rank last everywhere: "low" in data/photo_quality.json (the app) and
    functions/_lib/photo_low.js (the server pages)."""
    pq = os.path.join(ROOT, "data", "photo_quality.json")
    d = load_json(pq, {}) or {}
    if d.get("low") != low:
        d["low"] = low
        json.dump(d, open(pq, "w", encoding="utf-8"), separators=(",", ":"))
    js = ("// GENERATED by scripts/find_photos.py: finds without a top quality photo, ranked last (owner, 4 Dec 2026: \"find\n"
          "// photos on the internett or rank them really low, only the top quality is accpepted\").\n"
          "export const PQ_LOW = new Set(" + json.dumps(low) + ");\n")
    f = os.path.join(ROOT, "functions", "_lib", "photo_low.js")
    if not os.path.isfile(f) or open(f, encoding="utf-8").read() != js: open(f, "w", encoding="utf-8").write(js)


def report(a):
    db = load_json(OUT, {}) or {}; items = db.get("items") or {}
    c = collections.Counter((r.get("status"), r.get("how") or "", bool(r.get("partner"))) for r in items.values())
    for (st, how, part), v in sorted(c.items(), key=lambda x: (str(x[0][0]), str(x[0][1]))):
        print(f"{v:6d}  {st} {how} {'(his)' if part else ''}")
    print(f"spent ${db.get('spent', 0):.2f}")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("step", choices=["pick", "apply", "report", "edge"])
    ap.add_argument("--ids", default=""); ap.add_argument("--max-usd", type=float, default=15)
    ap.add_argument("--max-minutes", type=float, default=60); ap.add_argument("--workers", type=int, default=6)
    ap.add_argument("--no-web", action="store_true"); ap.add_argument("--dry-run", action="store_true")
    ap.add_argument("--strict", action="store_true", help="only top quality: listing and Google Images in one look; else "
                    "the find is ranked last (status low)")
    ap.add_argument("--rescued", action="store_true", help="the friend's finds friend_rescue.py put on the site")
    ap.add_argument("--rescue", action="store_true", help="finds ranked last (status low): pieces of a photo of several "
                    "items, Google Lens, more listing photos, judged as stored (see RESCUE)")
    a = ap.parse_args()
    {"pick": pick, "apply": apply, "report": report, "edge": edge}[a.step](a)


if __name__ == "__main__":
    main()
