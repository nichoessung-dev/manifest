# -*- coding: utf-8 -*-
"""The round: every find the site shows checked for a good photo, the right brand, a good title and the right category.

Owner, 4 Dec 2026: "make a round on the products and make sure its good photos, good title, rigth brand and rigth
catogory", after two of his finds in Recommended finds had a completely wrong brand (a Hermes Bouncing sneaker filed as
Essentials, a plain ribbed quarter zip filed as Hermes). This covers his finds and swapped finds too (his own request).
Bad photos are fixed by scripts/find_photos.py (his finds too, owner: "the hard rules only aplies to his links, replace
them"); links are never changed.

  python scripts/find_round.py check [--scope partner|all] [--ids a,b] [--max-usd 20] [--max-minutes 80] [--workers 6]
                                     [--model claude-sonnet-5-5] [--triage-model claude-haiku-5-5]
  python scripts/find_round.py apply [--dry-run]
  python scripts/find_round.py report

check: per find one vision call with the photo the site shows (on white, 640 px), the site's brand, title and category,
and the title of the Weidian listing the Buy button opens (his listing for a swapped find; read from Weidian's own API,
free). His and swapped finds are checked with --model (Sonnet), the others first with --triage-model (Haiku) and, when
the cheap look finds something to fix, again with --model. Answers go to data/find_round.json (resumable: a find checked
on the same photo, brand, title and category is not asked again). A run stops at --max-usd, --max-minutes or when the
whole round has spent ROUND_CAP_USD (default 45).
apply: only answers of --model, only confident ones (rules in apply_one): the brand, the title and the category in
index.html (surgical, row by row), logged in data/find_round_applied.json (old and new, for a revert), and written to
data/catalog_ai_review.json so a later title job never undoes them. Photos: scripts/find_photos.py.
Env: ANTHROPIC_API_KEY (check). No other key.
"""
import argparse, base64, collections, concurrent.futures as cf, io, json, os, re, sys, threading, time, urllib.parse, urllib.request
from datetime import datetime, timezone

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from catalog_common import ROOT, CATS, load_catalog, fetch, img_url, load_json, save_json, no_dash  # noqa: E402

OUT = os.path.join(ROOT, "data", "find_round.json")
APPLIED = os.path.join(ROOT, "data", "find_round_applied.json")
REVIEW = os.path.join(ROOT, "data", "catalog_ai_review.json")
PRICES = {"claude-haiku-5-5": (0.10, 0.50), "claude-sonnet-5-5": (2.00, 10.0), "claude-opus-5-5": (4.00, 20.0)}
CAP = float(os.environ.get("ROUND_CAP_USD") or 45)
PROBLEMS = ["", "wrong_product", "several_products", "collage", "text_or_watermark", "person_wearing", "hand",
            "cropped", "blurry_or_small", "box_or_packaging", "busy_background", "logo_blurred"]
BANNED = re.compile(r"\b(replica|fake|1:1|reps?|batch|top quality)\b", re.I)
UA = {"User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36",
      "Referer": "https://weidian.com/"}

PROMPT = """You check one find on a fashion finds website before shoppers see it. You get the photo the site shows,
what the site says about it now, and the title of the Chinese listing its Buy button opens (it may be empty; sellers
often leave the brand out of it on purpose, so a title without a brand proves nothing).

Site now:
  brand: {brand}
  title: {title}
  category: {cat}
Listing title (Chinese): {zh}

Return JSON:
- photo_ok: true when the photo shows the product alone and whole, sharp, with nothing added on top of the photo (text,
  a price, a shop stamp, a watermark), not a collage, grid or several different products, no person wearing it, no hand,
  no blurred patch over a logo. A pair of shoes, a set sold together, one bag or one watch are fine. Plain or no
  background is fine.
- photo_problem: the main problem from {problems} ("" when photo_ok). wrong_product: the photo shows another kind of
  product than the title names.
- brand_seen: the brand you can tell from the photo itself: a readable logo or name, a monogram, or a signature design
  you are certain of (the Hermes H on a Bouncing sole, the Louis Vuitton monogram, the Moncler patch, the Chrome Hearts
  cross, the Maison Margiela four stitches, the Golden Goose star, the Rolex crown, the Burberry check). "" when nothing
  in the photo shows a brand.
- brand_evidence: "logo", "monogram", "signature_design" or "none".
- brand_in_listing: the brand the Chinese title names in any form (LV, 路易威登, CH, 克罗心, 巴黎世家 ...), "" when none.
- brand_verdict: "right" when the site's brand is what the photo or the listing shows, or the product is a known design
  of that brand even without a logo (a Loro Piana knit, a Hermes sandal shape), or nothing contradicts it and it is
  plausible; "wrong" when the photo or the listing shows another brand, or the site's brand never makes this kind of
  product in this design; "unsupported" when the site names a brand but the product is a plain generic design (a plain
  knit, a plain tee, a basic bag) with no sign of that brand in the photo nor in the listing.
  With an empty site brand: "right" when no brand shows, "wrong" when the photo clearly shows one.
- brand: what the site should show. "right": the site's brand exactly as written. "wrong": the right brand when you are
  sure of it (spelled the usual way: Louis Vuitton, Hermes, Chrome Hearts, Maison Margiela, Golden Goose, Ralph Lauren),
  else "". "unsupported": "".
- cat: the right category for the product in the photo, from: {cats}. Tops = tees, polos, shirts, hoodies, sweatshirts,
  sweaters, cardigans, jerseys, tracksuits and sets. Outerwear = jackets, puffers, coats, vests, gilets, overshirts.
  Pants = jeans, trousers, joggers. Shorts = shorts. Shoes = all footwear. Bags = bags, backpacks, wallets are NOT bags.
  Headwear = caps, beanies, hats. Accessories = belts, wallets, card holders, watches, jewellery, sunglasses, socks,
  scarves, gloves, phone cases, perfume, home items. Toys = toys and figures.
- title_ok: false when the title names the wrong product, a clearly wrong colour, a wrong brand, or has junk (seller
  codes, sizes, "rep", "1:1", Chinese words).
- title: when title_ok is false or the brand changes: a fixed title "Brand Model Item Colour", 2 to 7 words, at most
  48 characters, Title Case, starting with the brand you return (none when it is ""), a model name only when it is in the
  current title, readable in the photo or certain from the design, the colour last. Keep every true detail word of the
  current title. Otherwise the current title unchanged.
- confidence: 0 to 1, how sure you are of every change you suggest (0.95+ only when the photo leaves no doubt).
- note: at most 12 words, only when something is odd, else "".
"""

SCHEMA = {"type": "object", "additionalProperties": False, "properties": {
    "photo_ok": {"type": "boolean"}, "photo_problem": {"type": "string", "enum": PROBLEMS},
    "brand_seen": {"type": "string"}, "brand_evidence": {"type": "string", "enum": ["logo", "monogram", "signature_design", "none"]},
    "brand_in_listing": {"type": "string"}, "brand_verdict": {"type": "string", "enum": ["right", "wrong", "unsupported"]},
    "brand": {"type": "string"}, "cat": {"type": "string", "enum": CATS}, "title_ok": {"type": "boolean"},
    "title": {"type": "string"}, "confidence": {"type": "number"}, "note": {"type": "string"}},
    "required": ["photo_ok", "photo_problem", "brand_seen", "brand_evidence", "brand_in_listing", "brand_verdict", "brand",
                 "cat", "title_ok", "title", "confidence", "note"]}

_claude, lock, spent = None, threading.Lock(), [0.0]


def now():
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def think_off(model):
    if model.startswith("claude-haiku-5"): return {"thinking": {"type": "disabled"}}
    if model.startswith("claude-sonnet-5-5"): return {"thinking": {"type": "between_tools"}}
    return {}


def ask(model, text, jpg):
    global _claude
    import anthropic
    if _claude is None: _claude = anthropic.Anthropic(max_retries=4, timeout=90.0)
    msg = _claude.messages.create(model=model, max_tokens=900,
        output_config={"effort": "low", "format": {"type": "json_schema", "schema": SCHEMA}},
        messages=[{"role": "user", "content": [
            {"type": "image", "source": {"type": "base64", "media_type": "image/jpeg", "data": base64.standard_b64encode(jpg).decode()}},
            {"type": "text", "text": text}]}], **think_off(model))
    if msg.stop_reason in ("refusal", "max_tokens"): raise ValueError(msg.stop_reason)
    u = msg.usage; pi, po = PRICES.get(model, (2.0, 10.0))
    with lock: spent[0] += ((u.input_tokens or 0) * pi + (u.output_tokens or 0) * po) / 1e6
    return json.loads(next(b.text for b in msg.content if b.type == "text"))


def on_white(data, px=640):
    from PIL import Image, ImageOps
    im = ImageOps.exif_transpose(Image.open(io.BytesIO(data)))
    if "A" in im.getbands():
        bg = Image.new("RGBA", im.size, (255, 255, 255, 255)); bg.alpha_composite(im.convert("RGBA")); im = bg
    im = im.convert("RGB"); im.thumbnail((px, px), Image.LANCZOS)
    b = io.BytesIO(); im.save(b, "JPEG", quality=86); return b.getvalue()


def wd_title(item):
    url = "https://thor.weidian.com/detail/getItemSkuInfo/1.0?param=" + urllib.parse.quote(json.dumps({"itemId": str(item)}))
    for wait in (0, 4):
        if wait: time.sleep(wait)
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=20) as r: d = json.load(r)
            if (d.get("status") or {}).get("code") == 0: return ((d.get("result") or {}).get("itemTitle") or "").strip()
        except Exception:  # noqa: BLE001
            pass
    return ""


def shown():
    """[(find, partner?)] the site shows (any photo, any price: a bad photo is what the round looks for), his and swapped
    finds first, then by interest (views, saves, Buy clicks of data/stats.json)."""
    L = lambda f: load_json(os.path.join(ROOT, "data", f), {}) or {}
    sw = L("link_swaps.json")
    gone = set(map(str, L("reported.json").get("hidden") or [])) | set(map(str, L("link_health.json").get("dead") or []))
    gone |= set(map(str, sw.get("hide") or []))
    ov = L("report_overrides.json").get("hide") or []
    gone |= set(map(str, ov if isinstance(ov, list) else list(ov)))
    ph = L("photo_hidden.json"); ph = ph.get("ids") or ph.get("hidden") or ph if isinstance(ph, (dict, list)) else []
    gone |= set(map(str, ph if isinstance(ph, list) else list(ph)))
    partner = set(map(str, (sw.get("swaps") or {}).keys())) | set(map(str, L("friend_finds.json").get("ids") or []))
    stats = L("stats.json").get("p") or {}
    out = []
    for p in load_catalog()[1]:
        i = str(p.get("id"))
        if i in gone or not p.get("title") or not p.get("img"): continue
        v = list(stats.get(i) or []) + [0] * 6
        out.append((p, i in partner, 2 * v[2] + v[1] + 8 * v[3] + 3 * v[4] + 0.05 * v[0]))
    out.sort(key=lambda x: (not x[1], -x[2], str(x[0]["id"])))
    return [(p, part) for p, part, _ in out]


def sig(p):
    return "|".join(str(p.get(k) or "") for k in ("img", "brand", "title", "cat"))


def triage_hit(a, p):
    """True when a cheap answer suggests a change worth a second look by the stronger model."""
    if not a: return False
    if a.get("brand_verdict") != "right" or not a.get("title_ok") or a.get("cat") != p.get("cat"): return True
    return False


def check(a):
    db = load_json(OUT, {}) or {}
    items = db.setdefault("items", {}); db.setdefault("spent", 0.0)
    sw = (load_json(os.path.join(ROOT, "data", "link_swaps.json"), {}) or {}).get("swaps") or {}
    finds = shown()
    if a.ids:
        want = set(a.ids.split(",")); byid = {str(p["id"]): p for p in load_catalog()[1]}
        finds = [(dict(byid[i], _partner=i in sw), i in sw) for i in want if i in byid]
    if a.scope == "partner": finds = [f for f in finds if f[1]]
    applied = (load_json(APPLIED, {}) or {}).get("changes") or {}

    def ours(p, r):
        """True when the find only differs from what was checked by the fix apply() made from that answer (no new look)."""
        c = applied.get(str(p["id"]))
        if not c or not r.get("sig"): return False
        return all(p.get(k) == v for k, v in (c.get("new") or {}).items()) and r["sig"] == sig(dict(p, **(c.get("old") or {})))
    todo = []
    for p, part in finds:
        i = str(p["id"]); r = items.get(i) or {}
        if (r.get("sig") == sig(p) or ours(p, r)) and (r.get("model") == a.model or (not part and r.get("model") == a.triage_model and not triage_hit(r.get("a"), p))):
            continue
        todo.append((p, part))
    print(f"round: {len(finds)} finds in scope, {len(todo)} to check, spent so far ${db['spent']:.2f} of ${CAP:.0f}", flush=True)
    t0, done = time.time(), [0]

    def one(p, part):
        i = str(p["id"]); r = items.get(i) or {}
        sp = sw.get(i)
        listing = ("weidian", str(sp[1])) if isinstance(sp, list) and len(sp) > 1 and sp[0] == "weidian" else \
                  (("weidian", str(p.get("itemId") or i)) if p.get("platform") == "weidian" else None)
        zh = r.get("zh") if r.get("listing") == (listing and "/".join(listing)) else None
        if zh is None: zh = wd_title(listing[1]) if listing else ""
        try: data = fetch(img_url(p))
        except Exception: data = None   # noqa: BLE001
        if not data: return i, dict(r, error="photo did not load", at=now())
        jpg = on_white(data)
        text = PROMPT.format(brand=p.get("brand") or "", title=p.get("title") or "", cat=p.get("cat") or "", zh=zh or "(none)",
                             problems=", ".join(x for x in PROBLEMS if x), cats=", ".join(CATS))
        rec = {"sig": sig(p), "zh": zh, "listing": listing and "/".join(listing), "partner": part, "at": now()}
        prior = r.get("a") if r.get("sig") == sig(p) and r.get("model") == a.triage_model else None
        if part or (prior is not None and triage_hit(prior, p)):
            ans = ask(a.model, text, jpg); rec.update(a=ans, model=a.model)
            if prior is not None: rec["triage"] = prior
        else:
            ans = ask(a.triage_model, text, jpg)
            if triage_hit(ans, p):
                rec["triage"] = ans; ans = ask(a.model, text, jpg); rec.update(a=ans, model=a.model)
            else: rec.update(a=ans, model=a.triage_model)
        return i, rec

    stop = None
    with cf.ThreadPoolExecutor(max_workers=a.workers) as ex:
        futs = {}
        it = iter(todo)

        def feed():
            nonlocal stop
            while len(futs) < a.workers * 2:
                if spent[0] >= a.max_usd or db["spent"] + spent[0] >= CAP or time.time() - t0 > a.max_minutes * 60:
                    stop = "budget or time limit reached"; return
                try: p, part = next(it)
                except StopIteration: return
                futs[ex.submit(one, p, part)] = p
        feed()
        while futs:
            for f in cf.as_completed(list(futs)):
                futs.pop(f)
                try:
                    i, rec = f.result()
                    with lock: items[i] = rec
                except Exception as e:  # noqa: BLE001
                    msg = str(e)
                    if "credit balance" in msg.lower() or "billing" in msg.lower():
                        stop = "out of credit"; print("  stop:", msg[:160]); futs.clear(); break
                    print("  error", str(e)[:160], flush=True)
                done[0] += 1
                if done[0] % 100 == 0:
                    with lock:
                        db["spent"] = round(db.get("spent", 0) + spent[0], 4); spent[0] = 0.0; save_json(OUT, db)
                    print(f"  {done[0]} checked, ${db['spent']:.2f} in all, {time.time() - t0:.0f} s", flush=True)
                break
            if stop != "out of credit": feed()
    db["spent"] = round(db.get("spent", 0) + spent[0], 4); spent[0] = 0.0; db["updated"] = now(); save_json(OUT, db)
    left = len(todo) - done[0]
    print(f"checked {done[0]}, left {left}, spent ${db['spent']:.2f} in all" + (f" ({stop})" if stop else ""), flush=True)
    if stop and left > 0 and stop != "out of credit" and db["spent"] < CAP: print("limit reached; the next run goes on")


# ------------------------------------------------------------------ apply
def brand_names(rows):
    c = collections.Counter(p.get("brand") or "" for p in rows if p.get("brand"))
    best = {}
    for b, n in c.most_common():
        best.setdefault(b.lower(), b)
    return best


SAME = {"hermès": "hermes", "lv": "louis vuitton", "cdg": "comme des garcons", "comme des garçons": "comme des garcons",
        "ap": "audemars piguet", "ysl": "saint laurent", "yves saint laurent": "saint laurent", "polo ralph lauren": "ralph lauren",
        "fear of god essentials": "essentials", "fog essentials": "essentials", "a bathing ape": "bape", "arcteryx": "arc'teryx",
        "the north face": "the north face", "tnf": "the north face", "mm6": "maison margiela", "margiela": "maison margiela"}


def norm(b):
    b = (b or "").strip().lower(); return SAME.get(b, b)


def clean_title(t, brand):
    t = re.sub(r"\s+", " ", no_dash(BANNED.sub("", t or ""))).strip()
    if brand and not t.lower().startswith(brand.lower()): t = brand + " " + t
    return t[:60].strip()


def apply_one(p, r, names):
    """The changes for one find: {field: new}; and why each was left (Counter keys)."""
    a, ch, why = r.get("a") or {}, {}, []
    conf = float(a.get("confidence") or 0)
    if a.get("photo_problem") == "wrong_product": return ch, ["photo shows another product: photo first"]
    old_b = p.get("brand") or ""
    v, nb = a.get("brand_verdict"), (a.get("brand") or "").strip()
    new_b = old_b
    if v == "wrong" and conf >= 0.85:
        if nb and a.get("brand_evidence") in ("logo", "monogram", "signature_design"):
            new_b = names.get(norm(nb)) or names.get(nb.lower()) or nb
        elif not nb and old_b and conf >= 0.9: new_b = ""
    elif v == "unsupported" and old_b and conf >= 0.9 and not (a.get("brand_in_listing") or "").strip():
        new_b = ""
    if norm(new_b) == norm(old_b): new_b = old_b
    if new_b != old_b: ch["brand"] = new_b
    if a.get("cat") in CATS and a.get("cat") != p.get("cat"):
        if conf >= 0.9: ch["cat"] = a["cat"]
        else: why.append("category below 0.9")
    t = (a.get("title") or "").strip()
    if (not a.get("title_ok") and conf >= 0.85) or "brand" in ch:
        t = t or p.get("title") or ""
        if "brand" in ch and old_b and t.lower().startswith(old_b.lower() + " ") and norm(old_b) != norm(new_b):
            t = t[len(old_b) + 1:]   # the old brand's name off the front ("Essentials Mesh ..." -> "Hermes Mesh ...")
        nt = clean_title(t, new_b)
        if 2 <= len(nt.split()) <= 9 and nt != (p.get("title") or ""): ch["title"] = nt
    elif not a.get("title_ok"): why.append("title below 0.85")
    return ch, why


def apply(a):
    import apply_catalog_ai as AC
    db = load_json(OUT, {}) or {}; items = db.get("items") or {}
    path = os.path.join(ROOT, "index.html"); html = open(path, encoding="utf-8").read()
    tag = '<script type="application/json" id="pc-catalog">'
    s = html.find(tag) + len(tag); e = html.find("</script>", s); raw = html[s:e]
    rows = json.loads(raw); byid = {str(p["id"]): p for p in rows}; names = brand_names(rows)
    log = load_json(APPLIED, {}) or {}; log.setdefault("changes", {})
    rv = load_json(REVIEW, {}) or {}
    for k in ("title", "brand", "cat"): rv.setdefault(k, {})
    cnt, left = collections.Counter(), collections.Counter()
    for i, r in items.items():
        p = byid.get(i)
        if not p or r.get("model") != a.model or r.get("sig") != sig(p) or i in log["changes"]: continue
        ch, why = apply_one(p, r, names)
        for w in why: left[w] += 1
        if not ch: continue
        span = AC.object_span(raw, i)
        if not span: left["row not found"] += 1; continue
        obj = raw[span[0]:span[1]]; new = obj
        for k, v in ch.items():
            n2 = AC.set_field(new, k, p.get(k) if p.get(k) is not None else "", v)
            if n2 is None: new = None; break
            new = n2
        if new is None: left["field text not found"] += 1; continue
        raw = raw[:span[0]] + new + raw[span[1]:]
        log["changes"][i] = {"at": now(), "old": {k: p.get(k) for k in ch}, "new": ch, "partner": r.get("partner"),
                             "why": (r.get("a") or {}).get("note") or ""}
        for k, v in ch.items():
            cnt[k] += 1
            if k == "title": rv["title"][i] = v
            if k == "cat": rv["cat"][i] = v
            if k == "brand" and v: rv["brand"][i] = v
            if k == "brand" and not v: cnt["brand removed"] += 1
    print("changes:", dict(cnt), "left:", dict(left))
    if a.dry_run or not cnt: return
    json.loads(raw)
    open(path, "w", encoding="utf-8").write(html[:s] + raw + html[e:])
    save_json(APPLIED, log); save_json(REVIEW, rv)


def report(a):
    db = load_json(OUT, {}) or {}; items = db.get("items") or {}
    c = collections.Counter()
    for r in items.values():
        x = r.get("a") or {}
        c["checked " + ("partner" if r.get("partner") else "other")] += 1
        if x and not x.get("photo_ok"): c["photo: " + (x.get("photo_problem") or "?") + (" (his)" if r.get("partner") else "")] += 1
        if x.get("brand_verdict") and x["brand_verdict"] != "right": c["brand " + x["brand_verdict"]] += 1
    for k, v in sorted(c.items()): print(f"{v:6d}  {k}")
    print(f"spent ${db.get('spent', 0):.2f}")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("step", choices=["check", "apply", "report"])
    ap.add_argument("--scope", default="all", choices=["partner", "all"]); ap.add_argument("--ids", default="")
    ap.add_argument("--max-usd", type=float, default=20); ap.add_argument("--max-minutes", type=float, default=80)
    ap.add_argument("--workers", type=int, default=6)
    ap.add_argument("--model", default="claude-sonnet-5-5"); ap.add_argument("--triage-model", default="claude-haiku-5-5")
    ap.add_argument("--dry-run", action="store_true")
    a = ap.parse_args()
    {"check": check, "apply": apply, "report": report}[a.step](a)


if __name__ == "__main__":
    main()
