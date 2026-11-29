# -*- coding: utf-8 -*-
"""Title check for the top of the partner Priority list (owner, 29 Nov 2026: "can you make good photos and titles for the
next 2-4k finds on priority"; titles with claude-sonnet-5-5, "cap at like 40" USD).

Per find of the top TOP (data/partner_priority_ranked.json, best first): its photo and its current title (a find not on
the site yet: the queue's prepared title and photo, scripts/import_sheet.py --set queue) go to Sonnet, which writes the
title in the house style, Brand + model or item + colour, and may replace a wrong or vague item word ("Goyard Pink Bag" on
a card wallet -> "Goyard Card Wallet Pink"; the old title rules never drop a word, so such titles stayed wrong). The brand
stays as the catalogue has it. Only a confident answer that passes the rules (no dash, none of the banned words, at most
80 characters, starts with the brand) is kept.

Nothing on the site changes here: data/priority_titles.json {id: {"old", "new", "why", "conf", "at"}} ("new" only when
it differs). scripts/apply_on_swap.py puts a find's new title live when the partner swaps it, and the queue's apply step
uses it for a find not on the site yet.

  python scripts/priority_titles.py [--top 4000] [--max-usd 40] [--workers 6] [--ids 1,2] [--redo]
"""
import argparse, base64, io, json, os, re, sys, threading, time, urllib.request
from concurrent.futures import ThreadPoolExecutor, as_completed

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from catalog_common import ROOT, img_url, load_catalog, load_json, no_dash, save_json  # noqa: E402
import import_archive as IA  # noqa: E402

OUT = os.path.join(ROOT, "data", "priority_titles.json")
RANKED = os.path.join(ROOT, "data", "partner_priority_ranked.json")
MODEL = os.environ.get("PRIORITY_TITLE_MODEL", "claude-sonnet-5-5")
PRICE = {"claude-sonnet-5-5": (2.0, 10.0), "claude-haiku-5-5": (0.10, 0.50), "claude-opus-5-5": (4.0, 20.0)}   # USD per M tokens
MIN_CONF = 0.7
UA = {"User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36"}
lock, spent = threading.Lock(), [0.0]

PROMPT = """You write product titles for a fashion finds catalogue.
The photo shows one find. Its current title: {old}. Brand: {brand}. Catalogue category: {cat}.
Write its title in the house style: Brand, then the model or the item, then one or two colour words at the end.
Examples: "Nike Air Force 1 Low White", "Goyard Card Wallet Pink", "Stone Island Crewneck Sweatshirt Navy",
"Chrome Hearts Cross Pendant Silver", "Arc'teryx Beta LT Jacket Black".
Rules:
- Start with the brand exactly as given{brand_rule}.
- The item word must be what the photo shows: a card wallet is not a bag, a pouch is not a tote, a vest is not a jacket.
- Use a model name only when you are sure: written on the item, or a well known design you clearly recognise.
- Colour words from the photo. Keep the colour of the current title when it is right.
- Never the words replica, rep, fake, 1:1, batch, quality, best, new, men's, women's, unisex, size; no dashes; no seller
  codes; at most 60 characters; Title Case.
- If the current title is already right and specific, give it back unchanged.
Answer only JSON, no code fence: {{"title": "...", "changed": true, "why": "a few words", "confidence": 0.9}}"""


def jpg64(raw, side=512):
    from PIL import Image
    im = Image.open(io.BytesIO(raw)).convert("RGBA")
    bg = Image.new("RGBA", im.size, (255, 255, 255, 255)); bg.alpha_composite(im)
    im = bg.convert("RGB"); im.thumbnail((side, side)); b = io.BytesIO(); im.save(b, "JPEG", quality=85)
    return base64.b64encode(b.getvalue()).decode()


def think_off(model):
    m = str(model or "")
    if "haiku" in m: return {"thinking": {"type": "disabled"}}
    if m.startswith("claude-sonnet-5-5"): return {"thinking": {"type": "between_tools"}}
    return {"output_config": {"effort": "low"}}


def ask(raw, old, brand, cat):
    text = PROMPT.format(old=json.dumps(old), brand=json.dumps(brand or ""), cat=cat or "",
                         brand_rule="" if brand else " (none: start with the item)")
    body = json.dumps({"model": MODEL, "max_tokens": 400, **think_off(MODEL), "messages": [{"role": "user", "content": [
        {"type": "image", "source": {"type": "base64", "media_type": "image/jpeg", "data": jpg64(raw)}},
        {"type": "text", "text": text}]}]}).encode()
    for attempt in range(3):
        if attempt: time.sleep(4 * attempt)
        req = urllib.request.Request("https://api.anthropic.com/v1/messages", data=body, headers={
            "x-api-key": os.environ["ANTHROPIC_API_KEY"], "anthropic-version": "2023-06-01", "content-type": "application/json"})
        try:
            with urllib.request.urlopen(req, timeout=120) as r: d = json.load(r)
        except Exception as e:  # noqa: BLE001
            print("  call failed (try %d of 3): %s" % (attempt + 1, str(e)[:100]), flush=True); continue
        u = d.get("usage") or {}; pin, pout = PRICE.get(MODEL, (3.0, 15.0))
        cost = (u.get("input_tokens", 0) * pin + u.get("output_tokens", 0) * pout) / 1e6
        m = re.search(r"\{.*\}", "".join(c.get("text", "") for c in d.get("content", []) if c.get("type") == "text"), re.S)
        try: return (json.loads(m.group(0)) if m else {}), cost
        except ValueError: return {}, cost
    return {}, 0.0


# The facts a title carries stay (29 Nov 2026, after the first run: Sonnet dropped "Kids", collab names like "New Era",
# model names like "Speed 2.0" and changed navy to black): a new title may replace the old title's GENERIC words (the
# item and style words: "Pink Bag" on a card wallet becomes "Card Wallet Pink"), but every other word of the old title,
# its colours, model names, numbers, sizes (kids, mini) and collab partners, must still be in it. One that drops such a
# word is held ("held", "held_why") and the find keeps its title.
from catalog_common import COLOURS  # noqa: E402
from apply_catalog_ai import ITEM_WORDS  # noqa: E402
GENERIC = set(ITEM_WORDS) | set("""shoe sneaker trainer runner tee shirt top tops t pant trouser jogger cargo track short hoodie hooded
sweater sweatshirt jumper pullover crewneck crew neck zip zipper full half quarter long sleeve button jacket coat parka puffer vest
gilet bag tote pouch backpack crossbody shoulder messenger wallet cardholder holder purse case cover logo logos graphic graphics
print printed pattern patterned monogram embroidered embroidery design style classic casual basic plain oversized loose slim fit
regular straight wide leg high low mid sport sports running training fashion trendy luxury premium bling iced diamond diamonds
chain pendant necklace ring rings bracelet earring earrings stud studs jewelry jewellery accessory accessories item cap hat beanie
slide slides sandal sandals slipper slippers boot boots loafer loafers heel heels dress skirt jersey polo knit knitted knitwear
denim jean jeans leather suede cotton wool nylon washed wash vintage retro distressed men mens man male unisex new edition
version style with and of the in for a an x""".split()) - {"x"}
KEEP = {"tracksuit", "set", "pair", "kid", "kids", "child", "children", "toddler", "youth", "junior", "baby", "mini", "s925", "925",
        "women", "womens", "x"}
COLOUR_WORDS = {w for c in COLOURS for w in c.lower().split()} - {"light", "dark", "off"}


def norm_words(t):
    return {re.sub(r"(?<=[a-z]{3})(es|s)$", "", w) for w in re.findall(r"[a-z0-9]+", no_dash(t).lower().replace("t-shirt", "tee"))}


def facts_kept(old, new):
    """[] when the new title keeps every fact of the old one, else the old words it drops (see GENERIC)."""
    o, n = norm_words(old), norm_words(new)
    gen = {re.sub(r"(?<=[a-z]{3})(es|s)$", "", w) for w in GENERIC}
    return sorted(w for w in o - n if w in KEEP or w in COLOUR_WORDS or w not in gen)


def clean(t, brand):
    """The answer's title after the house rules, or None when it breaks one."""
    t = re.sub(r"\s+", " ", no_dash(str(t or ""))).strip(" .,")
    if not t or len(t) > 80 or len(t.split()) < 2 or IA.BANNED.search(t): return None
    if brand and not t.lower().startswith(brand.lower()):
        if brand.lower() in t.lower(): return None   # the brand in the middle: not the house order
        t = brand + " " + t
    return t if len(t) <= 80 else None


def targets(top):
    """[(id, old title, brand, cat, photo url)] of the top `top` Priority finds, best first."""
    ranked = (load_json(RANKED, {}) or {}).get("items") or []
    by = {str(p["id"]): p for p in load_catalog()[1]}
    st, ph = IA.staged("queue", every=True), IA.photo_records("queue")
    out = []
    for r in ranked[:top]:
        pid = str(r.get("pid") or "")
        if r.get("s"):
            p = by.get(pid)
            if p: out.append((pid, p.get("title") or "", p.get("brand") or "", p.get("cat") or "", img_url(p)))
        else:
            row = (st.get(pid) or {}).get("row") or {}
            rec = ph.get(pid) or {}
            photo = rec.get("url") if rec.get("status") == "cut" else (st.get(pid) or {}).get("src") or r.get("img")
            if photo: out.append((pid, row.get("title") or r.get("n") or "", row.get("brand") or "", row.get("cat") or "", photo))
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--top", type=int, default=4000); ap.add_argument("--max-usd", type=float, default=40.0)
    ap.add_argument("--workers", type=int, default=6); ap.add_argument("--ids", default=""); ap.add_argument("--redo", action="store_true")
    ap.add_argument("--recheck", action="store_true", help="no calls: apply the facts rule to the stored answers again")
    a = ap.parse_args()
    if a.recheck:
        doc = load_json(OUT, {}) or {}; held = back = 0
        for rec in (doc.get("items") or {}).values():
            cand = rec.get("new") or rec.get("held")
            if not cand: continue
            lost = facts_kept(rec.get("old") or "", cand)
            rec.pop("new", None); rec.pop("held", None); rec.pop("held_why", None)
            if lost: rec["held"], rec["held_why"] = cand, "drops " + ", ".join(lost); held += 1
            else: rec["new"] = cand; back += 1
        save_json(OUT, doc)
        return print("recheck: %d new titles kept, %d held (they drop a fact of the old title)" % (back, held))
    if not os.environ.get("ANTHROPIC_API_KEY"): sys.exit("ANTHROPIC_API_KEY is not set")
    doc = load_json(OUT, {}) or {}
    items = doc.setdefault("items", {})
    base = float(doc.get("spent_usd") or 0)
    want = set(i for i in a.ids.split(",") if i)
    todo = [t for t in targets(a.top) if (not want or t[0] in want)
            and (a.redo or (items.get(t[0]) or {}).get("old") != t[1])]   # done, unless its title changed since
    print("titles to check: %d (model %s, spent before %.2f USD, cap %.2f)" % (len(todo), MODEL, base, a.max_usd), flush=True)
    stop = [False]

    def one(t):
        pid, old, brand, cat, photo = t
        if stop[0]: return pid, None, 0.0
        u = "https:" + photo if photo.startswith("//") else ("https://www.puroclassico.com" + photo if photo.startswith("/") else photo)
        try: raw = urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=40).read()
        except Exception as e:  # noqa: BLE001
            return pid, {"old": old, "error": "photo: " + str(e)[:80]}, 0.0
        ans, cost = ask(raw, old, brand, cat)
        new = clean(ans.get("title"), brand)
        try: conf = float(ans.get("confidence") or 0)
        except (TypeError, ValueError): conf = 0.0
        rec = {"old": old, "why": str(ans.get("why") or "")[:120], "conf": round(conf, 2), "at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())}
        if new and conf >= MIN_CONF and new.lower() != old.lower():
            lost = facts_kept(old, new)
            if lost: rec["held"], rec["held_why"] = new, "drops " + ", ".join(lost)
            else: rec["new"] = new
        elif not new and ans: rec["rejected"] = str(ans.get("title") or "")[:100]
        return pid, rec, cost
    n = changed = 0
    with ThreadPoolExecutor(a.workers) as ex:
        futs = [ex.submit(one, t) for t in todo]
        for fu in as_completed(futs):
            pid, rec, cost = fu.result()
            with lock:
                spent[0] += cost
                if rec is not None:
                    items[pid] = rec; n += 1; changed += 1 if rec.get("new") else 0
                    if rec.get("new") and changed <= 40: print("  %s: %s -> %s (%s)" % (pid, rec["old"], rec["new"], rec.get("why")), flush=True)
                if n and n % 100 == 0:
                    doc["spent_usd"] = round(base + spent[0], 4); save_json(OUT, doc)
                    print("  %d / %d, %d new titles, %.2f USD" % (n, len(todo), changed, spent[0]), flush=True)
                if base + spent[0] >= a.max_usd and not stop[0]:
                    print("  the cap (%.2f USD in all) is reached; stopping" % a.max_usd, flush=True)
                    stop[0] = True
                    for f2 in futs: f2.cancel()
    doc["about"] = ("Title check for the top of the partner Priority list (scripts/priority_titles.py, %s): id -> old, new (only "
                    "when it differs), why, conf. Put live when the partner swaps the find (scripts/apply_on_swap.py)." % MODEL)
    doc["spent_usd"] = round(base + spent[0], 4); doc["updated"] = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
    save_json(OUT, doc)
    print("done: %d checked, %d new titles, %.2f USD this run, %.2f in all" % (n, changed, spent[0], base + spent[0]))


if __name__ == "__main__":
    main()
