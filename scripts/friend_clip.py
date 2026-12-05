# -*- coding: utf-8 -*-
"""Photo search for the friend's listings (4 Dec 2026, owner: "all of the links should have a match").

scripts/match_friend.py picked its candidates by brand, category and title words, so a listing whose title named the item
differently never met the right find (2,144 of the first 2,756 listings came back "no match"). This script compares the
main photo of each listing with the main photo of every find the site shows (CLIP image embeddings,
Xenova/clip-vit-base-patch32, ONNX) and writes the closest finds per listing to data/friend_cands.json:

  {"model": ..., "items": {listing id: {"pic": photo url, "c": [[find id, similarity], ...]}}}

match_friend.py puts these candidates first (before its title candidates) and its vision check still decides.

Colour photos (4 Dec 2026, owner: "are you sure the site doesnt have them?"): his main photo is often one picture of every
colour at once, which matches no single find. A listing still without a match also gets its colour photos searched (Weidian
attrList, one photo per colour): "v": [{"name": colour, "img": photo, "c": [[find id, similarity] x 5]}], which
match_friend.py's colour pass checks one colour at a time.

  python scripts/friend_clip.py [--ids a,b,c] [--all] [--k 10] [--cache DIR] [--shard k/N]
  --all     every listing of data/friend_finds.json, not only the "match_only" ones without a final answer
  --cache   keeps the finds' embeddings between runs (keyed by photo address), outside the repository
"""
import argparse, concurrent.futures as cf, io, json, os, sys, time, urllib.request

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from catalog_common import ROOT, SITE, load_catalog  # noqa: E402
from match_friend import wd  # noqa: E402
from resize_photos import key_of  # noqa: E402

MODEL = "Xenova/clip-vit-base-patch32"
OUT = os.path.join(ROOT, "data", "friend_cands.json")
UA = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36"


def jload(p, d):
    try: return json.load(open(p, encoding="utf-8"))
    except Exception: return d


def small(img):
    """The 400 px copy of a find's photo on our own domain (never Cloudflare resizing, never Supabase directly)."""
    k = key_of(img)
    if k: return SITE + "/img/r/400/" + k + ".webp"
    return img if img.startswith("http") else SITE + img


def fetch(u, tries=3):
    from PIL import Image
    for t in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": UA}), timeout=30) as r:
                im = Image.open(io.BytesIO(r.read()))
                if im.mode in ("RGBA", "LA", "P"):
                    im = im.convert("RGBA"); bg = Image.new("RGB", im.size, (255, 255, 255)); bg.paste(im, mask=im.split()[3]); im = bg
                im = im.convert("RGB"); im.thumbnail((336, 336)); return im
        except Exception:
            time.sleep(2 * (t + 1))
    return None


class Clip:
    """CLIP image embeddings with onnxruntime (the same model find_dupes.py's embeddings use), no torch needed."""
    MEAN = np.array([0.48145466, 0.4578275, 0.40821073], np.float32); STD = np.array([0.26862954, 0.26130258, 0.27577711], np.float32)

    def __init__(self):
        import onnxruntime as ort
        from huggingface_hub import hf_hub_download
        self.s = ort.InferenceSession(hf_hub_download(MODEL, "onnx/vision_model.onnx"), providers=["CPUExecutionProvider"])

    def prep(self, im):
        from PIL import Image
        w, h = im.size; r = 224 / min(w, h)
        im = im.resize((max(224, round(w * r)), max(224, round(h * r))), Image.BICUBIC)
        w, h = im.size; l, t = (w - 224) // 2, (h - 224) // 2
        a = (np.asarray(im.crop((l, t, l + 224, t + 224)), np.float32) / 255 - self.MEAN) / self.STD
        return a.transpose(2, 0, 1)

    def embed(self, ims):
        v = self.s.run(None, {"pixel_values": np.stack([self.prep(im) for im in ims])})[0]
        return (v / np.linalg.norm(v, axis=1, keepdims=True)).astype(np.float32)


def embed_urls(clip, urls, threads=16, batch=64, label=""):
    """{url: vector} for every url that loaded."""
    out, t0 = {}, time.time()
    with cf.ThreadPoolExecutor(threads) as ex:
        for i in range(0, len(urls), batch):
            part = urls[i:i + batch]
            ims = list(ex.map(fetch, part))
            ok = [(u, im) for u, im in zip(part, ims) if im is not None]
            if ok:
                vs = clip.embed([im for _, im in ok])
                for (u, _), v in zip(ok, vs): out[u] = v
            if (i // batch) % 10 == 0: print(f"  {label} {i + len(part)}/{len(urls)} ({time.time() - t0:.0f} s)", flush=True)
    return out


def colours(clip, todo, items, fids, F, k=5):
    """Each colour photo of a listing (Weidian attrList) against every find: the k closest finds per colour, as "v"."""
    def info(x):
        r = wd(x) or {}
        vs = [(str(v.get("attrValue") or ""), v["img"]) for at in r.get("attrList") or [] for v in at.get("attrValues") or [] if v.get("img")]
        return x, (r.get("itemMainPic") or "", vs[:12])
    with cf.ThreadPoolExecutor(6) as ex: L = dict(ex.map(info, todo))
    E = embed_urls(clip, sorted({u for _, vs in L.values() for _, u in vs}), threads=8, label="colour photos")
    for x, (main, vs) in L.items():
        rec = items.setdefault(x, {"pic": main, "c": [], "date": time.strftime("%Y-%m-%d")})
        rec["v"] = []
        for nm, u in vs:
            if u not in E: continue
            s = F @ E[u]; top = np.argsort(-s)[:k]
            rec["v"].append({"name": nm, "img": u, "c": [[fids[i], round(float(s[i]), 4)] for i in top]})
    print(f"colour photos searched for {len(L)} listings, {sum(len(items[x]['v']) for x in L)} photos", flush=True)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--ids", default=""); ap.add_argument("--all", action="store_true")
    ap.add_argument("--k", type=int, default=10); ap.add_argument("--cache", default="")
    ap.add_argument("--max-minutes", type=float, default=0, help="stop asking Weidian after this long (the rest is searched next run)")
    ap.add_argument("--shard", default="", help="k/N: only every N-th listing to search, from the k-th (friend-clip.yml runs N at once)")
    a = ap.parse_args()
    ff = jload(os.path.join(ROOT, "data", "friend_finds.json"), {})
    ids = [str(x) for x in ff.get("ids") or []]; own = set(ids)
    st = (jload(os.path.join(ROOT, "data", "friend_match.json"), {}) or {}).get("items") or {}
    sw = jload(os.path.join(ROOT, "data", "link_swaps.json"), {})
    taken = {str(v[1]) for v in (sw.get("swaps") or {}).values()}
    if a.ids: todo = [x for x in a.ids.replace(" ", "").split(",") if x]
    elif a.all: todo = [x for x in ids if x not in taken]
    out = jload(OUT, {"items": {}}); out["model"] = MODEL; items = out.setdefault("items", {})
    if not (a.ids or a.all):   # the "match_only" listings without an answer that were not searched yet
        todo = [x for x in map(str, ff.get("match_only") or []) if x not in taken and x not in items
                and (st.get(x) or {}).get("status") not in ("matched", "already", "gone")]
    if a.shard:   # 5 Dec 2026: Weidian refused one address after a few thousand lookups, so the search is split over runners
        k, n = map(int, a.shard.split("/")); todo = sorted(todo)[k::n]
    # the finds the site shows: not his own, not hidden, not a dead link
    hide = set(map(str, sw.get("hide") or []))
    dead = set(map(str, (jload(os.path.join(ROOT, "data", "link_health.json"), {}) or {}).get("dead") or []))
    _, cat, _, _ = load_catalog()
    finds = [p for p in cat if p.get("img") and str(p["id"]) not in own and str(p["id"]) not in hide and str(p["id"]) not in dead]
    # colour photos of the listings still without a match (match_friend.py's colour pass)
    vtodo = [] if a.ids or a.all or a.shard else [x for x in map(str, ff.get("match_only") or []) if x not in taken
                                        and (st.get(x) or {}).get("status") == "nomatch" and "v" not in (items.get(x) or {})]
    print(f"listings to search {len(todo)}, colour photos for {len(vtodo)}, finds {len(finds)}", flush=True)
    if not todo and not vtodo: return
    clip = Clip()
    # the finds' embeddings (cached by photo address)
    cache = {}
    cpath = os.path.join(a.cache, "finds.npz") if a.cache else ""
    if cpath and os.path.exists(cpath):
        z = np.load(cpath, allow_pickle=False); cache = dict(zip(z["u"].tolist(), z["v"]))
    urls = sorted({small(p["img"]) for p in finds} - set(cache))
    if urls:
        cache.update(embed_urls(clip, urls, label="finds"))
        if cpath:
            os.makedirs(a.cache, exist_ok=True); ks = list(cache)
            np.savez(cpath, u=np.array(ks), v=np.stack([cache[k] for k in ks]))
    fids = [str(p["id"]) for p in finds if small(p["img"]) in cache]
    F = np.stack([cache[small(p["img"])] for p in finds if small(p["img"]) in cache])
    print(f"finds embedded {len(fids)}", flush=True)
    if vtodo: colours(clip, vtodo, items, fids, F)
    if not todo:
        json.dump(out, open(OUT, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":")); return
    # his listings' main photos (Weidian)
    t0 = time.time()
    def pic(x):
        if a.max_minutes and time.time() - t0 > a.max_minutes * 60: return x, None
        r = wd(x)
        return x, None if r is None else (r.get("itemMainPic") or "")   # None: Weidian did not answer, searched again next run
    with cf.ThreadPoolExecutor(6) as ex: pics = dict(ex.map(pic, todo))
    lurls = sorted({u for u in pics.values() if u})
    L = embed_urls(clip, lurls, threads=8, label="listings")
    n = 0
    for x in todo:
        u = pics.get(x)
        if u is None: continue
        if not u or u not in L: items[x] = {"pic": u, "c": [], "date": time.strftime("%Y-%m-%d"), "err": "no photo"}; continue
        s = F @ L[u]; top = np.argsort(-s)[:a.k]
        items[x] = {"pic": u, "c": [[fids[i], round(float(s[i]), 4)] for i in top], "date": time.strftime("%Y-%m-%d")}; n += 1
    json.dump(out, open(OUT, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    best = sorted(v["c"][0][1] for k, v in items.items() if k in set(todo) and v.get("c"))
    if best:
        q = lambda f: best[min(len(best) - 1, int(f * len(best)))]
        print(f"searched {n}; best similarity: median {q(.5):.3f}, 10% {q(.1):.3f}, 90% {q(.9):.3f}; >=0.9: {sum(b >= .9 for b in best)}, "
              f">=0.85: {sum(b >= .85 for b in best)}, <0.8: {sum(b < .8 for b in best)}")


if __name__ == "__main__":
    main()
