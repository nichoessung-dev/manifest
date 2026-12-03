"""Original sellers through Google Lens (owner, 2 Dec 2026, chose "Google Lens search" for the finds still on a reseller's or a
doubtful listing after the fourth originals pass). The 1688 photo search could not see Taobao's real item numbers or other
Weidian shops; Google Lens finds the same photo across the web, and many of its pages are marketplace or agent pages that
carry the listing's real number. Run by .github/workflows/orig-lens.yml; the answers are its artifact, nothing is committed.

  python scripts/orig_lens.py ITEMS OUT.jsonl [--limit N]
  ITEMS   data/orig_lens_items.txt: one find a line, "<find id>\t<its price in yuan>". Or data/orig_lens_tb.txt (3 Dec 2026):
          a third column with the photo of the find's Taobao original from the photo search, to read that listing's number. The listing's main photo is read
          from Weidian at run time (getItemSkuInfo): its address names the shop, and shop ids stay out of this public
          repository. Nothing about the photo or the shop is written out.
  OUT     one line per find: the Lens matches that name a Taobao, Tmall, 1688 or Weidian listing, each with that listing's
          price, title and main photo from repsapi.pl Item Lookup and the CLIP photo similarity to the find's photo

Needs SERPER_API_KEY (serper.dev, Google Lens) and REPSAPI_KEY (repsapi.pl Pro, Item Lookup). His finds and swapped finds are
never in ITEMS (hard rule, owner 2 Dec 2026)."""
import argparse, io, json, os, re, sys, time, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import repsapi_qc  # noqa: E402

LENS = "https://google.serper.dev/lens"
PATTERNS = [   # (platform, regex with the item number as the last group); links are matched raw and once url-decoded
    ("taobao", r"(?:item\.taobao\.com|detail\.tmall\.com|detail\.tmall\.hk|world\.taobao\.com|m\.intl\.taobao\.com|h5\.m\.taobao\.com|a\.m\.taobao\.com|market\.m\.taobao\.com)/[^\s\"']*?[?&]id=(\d{6,20})"),
    ("taobao", r"world\.taobao\.com/item/(\d{6,20})"),
    ("taobao", r"a\.m\.taobao\.com/i(\d{6,20})\.htm"),
    ("1688", r"(?:detail|m|winport)\.1688\.com/offer/(\d{6,20})"),
    ("weidian", r"weidian\.com/(?:item\.html\?[^\s\"']*?itemI[Dd]=|i/)(\d{6,20})"),
    ("agent", r"/product/(taobao|1688|weidian|tmall)/(\d{6,20})"),
    ("agent", r"[?&](?:shop_type|platform|channel|source)=(taobao|1688|weidian|tmall|TAOBAO|ALI_1688|WEIDIAN)[^\s\"']*?[?&](?:id|itemId|item_id|goodsId)=(\d{6,20})"),
    ("agent", r"[?&](?:id|itemId|item_id|goodsId)=(\d{6,20})[^\s\"']*?[?&](?:shop_type|platform|channel|source)=(taobao|1688|weidian|tmall|TAOBAO|ALI_1688|WEIDIAN)"),
]
PLAT = {"taobao": "taobao", "tmall": "taobao", "TAOBAO": "taobao", "1688": "1688", "ALI_1688": "1688", "weidian": "weidian", "WEIDIAN": "weidian"}


def listings(text):
    """Every (platform, item number) a piece of text names, from marketplace links and agent links."""
    out = []
    for t in (text, urllib.parse.unquote(urllib.parse.unquote(text))):
        for plat, rx in PATTERNS:
            for m in re.finditer(rx, t):
                if plat != "agent":
                    out.append((plat, m.group(1)))
                else:
                    a, b = m.group(1), m.group(2)
                    p, i = (a, b) if a in PLAT else (b, a)   # "1688" is a platform name made of digits
                    if PLAT.get(p): out.append((PLAT[p], i))
    return list(dict.fromkeys(out))


def lens(photo):
    req = urllib.request.Request(LENS, data=json.dumps({"url": photo, "gl": "us", "hl": "en"}).encode(),
                                 headers={"X-API-KEY": os.environ.get("SERPER_API_KEY") or "", "Content-Type": "application/json"})
    for w in (0, 3, 8):
        if w: time.sleep(w)
        try:
            with urllib.request.urlopen(req, timeout=60) as r: return json.load(r)
        except urllib.error.HTTPError as e:
            if e.code in (400, 401, 403): return {"error": "HTTP %d %s" % (e.code, e.read()[:200].decode("utf-8", "replace"))}
        except Exception: pass
    return {"error": "no answer"}


# CLIP (the same model and steps as scripts/orig_score.py)
_S = None
def clip():
    global _S
    if _S is None:
        import numpy as np, onnxruntime as ort
        from huggingface_hub import hf_hub_download
        so = ort.SessionOptions(); so.intra_op_num_threads = 2
        s = ort.InferenceSession(hf_hub_download("Xenova/clip-vit-base-patch32", "onnx/vision_model_quantized.onnx"), so, providers=["CPUExecutionProvider"])
        _S = (s, s.get_inputs()[0].name, [o.name for o in s.get_outputs()], np)
    return _S


def emb(url):
    from PIL import Image
    s, inp, outn, np = clip()
    if not url: return None
    if url.startswith("//"): url = "https:" + url
    if "alicdn.com" in url and not url.endswith("_300x300.jpg") and "?" not in url: url += "_300x300.jpg"
    try:
        data = urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0", "Referer": "https://www.1688.com/"}), timeout=25).read()
        im = Image.open(io.BytesIO(data)).convert("RGBA"); bg = Image.new("RGBA", im.size, (255, 255, 255, 255)); bg.alpha_composite(im); im = bg.convert("RGB")
    except Exception:
        return None
    w, h = im.size; k = 224 / min(w, h); im = im.resize((max(224, round(w * k)), max(224, round(h * k))), Image.BICUBIC)
    w, h = im.size; l, t = (w - 224) // 2, (h - 224) // 2; im = im.crop((l, t, l + 224, t + 224))
    mean = np.array([0.48145466, 0.4578275, 0.40821073], np.float32); std = np.array([0.26862954, 0.26130258, 0.27577711], np.float32)
    x = ((np.asarray(im, np.float32) / 255.0 - mean) / std).transpose(2, 0, 1)[None]
    o = s.run(None, {inp: x}); e = o[outn.index("image_embeds")] if "image_embeds" in outn else o[0][:, 0, :]
    e = e[0]; return e / np.linalg.norm(e)


WD = "https://thor.weidian.com/detail/getItemSkuInfo/1.0?param="


def wd_photo(fid):
    """The Weidian listing's main photo (as scripts/check_links.py reads the listing), or ""."""
    url = WD + urllib.parse.quote(json.dumps({"itemId": str(fid)}))
    for w in (0, 2, 5):
        if w: time.sleep(w)
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36", "Referer": "https://weidian.com/"}), timeout=20) as r:
                res = (json.load(r) or {}).get("result") or {}
            u = res.get("itemMainPic") or ""
            return ("https:" + u) if u.startswith("//") else u
        except Exception:
            pass
    return ""


def one(line):
    fid, price, given = (line.split("\t") + ["", "", ""])[:3]
    # a third column (3 Dec 2026): the photo of a Taobao original the 1688/Taobao photo search found, whose item number
    # Oopbuy codes; Lens on that photo finds the listing's real number on marketplace and agent pages
    photo = given.strip() or wd_photo(fid)
    rec = {"id": fid, "price": float(price or 0), "cands": []}
    if not photo: rec["err"] = "no listing photo"; return rec
    ans = lens(photo)
    if ans.get("error"): rec["err"] = ans["error"]; return rec
    rec["credits"] = ans.get("credits")
    seen = {}
    for e in (ans.get("organic") or []) + (ans.get("visual_matches") or []) + (ans.get("images") or []):
        blob = json.dumps(e, ensure_ascii=False)
        for plat, iid in listings(blob):
            if plat == "weidian" and iid.lstrip("0") == fid.lstrip("0"): continue   # its own listing
            if given and plat == "weidian": continue   # looking for the Taobao original's own number
            k = plat + "/" + iid.lstrip("0")
            if k not in seen: seen[k] = {"plat": plat, "item": iid.lstrip("0"), "source": e.get("source") or "", "title": (e.get("title") or "")[:120],
                                         "link": (e.get("link") or "")[:300], "thumb": e.get("thumbnailUrl") or e.get("imageUrl") or ""}
    rec["matches"] = len(ans.get("organic") or []) + len(ans.get("visual_matches") or [])
    me = emb(photo)
    for c in list(seen.values())[:10]:
        st, d = repsapi_qc.lookup(c["plat"], c["item"])
        if st == 200 and d:
            pr = d.get("price") or {}
            c["cny"] = pr.get("low") if isinstance(pr, dict) else pr
            c["img"] = d.get("main_image") or ""
            c["title_en"] = (d.get("title_en") or d.get("title") or "")[:120]
        c["status"] = st
        ce = emb(c.get("img") or c.get("thumb"))
        if me is not None and ce is not None: c["sim"] = round(float(ce @ me), 4)
        rec["cands"].append(c)
        time.sleep(repsapi_qc.PAUSE)
    rec["cands"].sort(key=lambda c: -(c.get("sim") or 0))
    return rec


def main():
    ap = argparse.ArgumentParser(); ap.add_argument("items"); ap.add_argument("out"); ap.add_argument("--limit", type=int, default=0)
    a = ap.parse_args()
    if not os.environ.get("SERPER_API_KEY"): sys.exit("SERPER_API_KEY is not set")
    if not repsapi_qc.ready(): sys.exit("REPSAPI_KEY is not set")
    lines = [l.rstrip("\n") for l in open(a.items, encoding="utf-8") if l.strip() and not l.startswith("#")]
    if a.limit: lines = lines[:a.limit]
    print("finds", len(lines), flush=True)
    clip()
    n = found = 0
    with open(a.out, "w", encoding="utf-8") as fo, ThreadPoolExecutor(4) as ex:
        for rec in ex.map(one, lines):
            fo.write(json.dumps(rec, ensure_ascii=False) + "\n"); fo.flush(); n += 1
            if any((c.get("sim") or 0) >= 0.9 for c in rec["cands"]): found += 1
            if rec.get("err") and "credits" in rec["err"].lower(): print("Serper credits ran out: stopping", flush=True); break
            if n % 10 == 0: print(n, "done,", found, "with a near-identical listing", flush=True)
    print("done", n, "finds,", found, "with a near-identical listing (CLIP 0.90+)", flush=True)


if __name__ == "__main__":
    main()
