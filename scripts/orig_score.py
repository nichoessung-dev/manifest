"""Score the photo search answers of the fourth originals pass (2 Dec 2026): CLIP similarity between a find's Weidian main
photo and each answer (1688, and Taobao when searched), as the Originals photo scoring workflow does on 10 runners.

Usage: python scripts/orig_score.py FOUND_DIR TODO_FILE PART PARTS OUT.jsonl OUT.npz
  FOUND_DIR  the Originals photo search artifacts (found_*.jsonl)
  TODO_FILE  the answers' keys to score, one a line ("<find id>" or "<find id>|tb")
  PART/PARTS this runner scores the keys whose place in TODO_FILE modulo PARTS is PART
Each line of OUT.jsonl: key, id, cny, best and the 8 closest answers with their similarity. OUT.npz holds the query photo
embeddings (float16) for the shop evidence. His finds and swapped finds are never in the search list (hard rule)."""
import glob, io, json, os, sys, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor
import numpy as np, onnxruntime as ort
from huggingface_hub import hf_hub_download
from PIL import Image

FOUND, TODO, PART, PARTS, OUTF, QF = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4]), sys.argv[5], sys.argv[6]
MODEL = hf_hub_download("Xenova/clip-vit-base-patch32", "onnx/vision_model_quantized.onnx")
so = ort.SessionOptions(); so.intra_op_num_threads = 2
sess = ort.InferenceSession(MODEL, so, providers=["CPUExecutionProvider"])
IN = sess.get_inputs()[0].name; OUTN = [o.name for o in sess.get_outputs()]
MEAN = np.array([0.48145466, 0.4578275, 0.40821073], np.float32); STD = np.array([0.26862954, 0.26130258, 0.27577711], np.float32)


def wd_photo(fid):
    """The Weidian listing's main photo, read at run time (its address names the shop, so the answers never carry it)."""
    url = "https://thor.weidian.com/detail/getItemSkuInfo/1.0?param=" + urllib.parse.quote(json.dumps({"itemId": str(fid)}))
    try:
        req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36", "Referer": "https://weidian.com/"})
        with urllib.request.urlopen(req, timeout=20) as f: u = ((json.load(f) or {}).get("result") or {}).get("itemMainPic") or ""
        return ("https:" + u) if u.startswith("//") else u
    except Exception:
        return ""

def prep(im):
    im = im.convert("RGBA"); bg = Image.new("RGBA", im.size, (255, 255, 255, 255)); bg.alpha_composite(im); im = bg.convert("RGB")
    w, h = im.size; s = 224 / min(w, h); im = im.resize((max(224, round(w * s)), max(224, round(h * s))), Image.BICUBIC)
    w, h = im.size; l, t = (w - 224) // 2, (h - 224) // 2; im = im.crop((l, t, l + 224, t + 224))
    return ((np.asarray(im, np.float32) / 255.0 - MEAN) / STD).transpose(2, 0, 1)


def embed(arrs):
    out = sess.run(None, {IN: np.stack(arrs).astype(np.float32)})
    e = out[OUTN.index("image_embeds")] if "image_embeds" in OUTN else out[0][:, 0, :]
    return e / np.linalg.norm(e, axis=1, keepdims=True)


def url(u):
    if u.startswith("//"): u = "https:" + u
    if "alicdn.com" in u and not u.endswith("_300x300.jpg"): u += "_300x300.jpg"
    if "geilicdn.com" in u and "?" not in u: u += "?w=320"
    return u


def get(u):
    for _ in range(3):
        try:
            data = urllib.request.urlopen(urllib.request.Request(url(u), headers={"User-Agent": "Mozilla/5.0", "Referer": "https://www.1688.com/"}), timeout=25).read()
            im = Image.open(io.BytesIO(data)); im.draft("RGB", (448, 448)); im.load(); im.thumbnail((448, 448)); return prep(im)
        except Exception: pass
    return None


keys = [l.strip() for l in open(TODO) if l.strip()]
mine = set(k for i, k in enumerate(keys) if i % PARTS == PART)
recs = {}
for f in sorted(glob.glob(os.path.join(FOUND, "**", "found_*.jsonl"), recursive=True)):
    for l in open(f):
        try: r = json.loads(l)
        except Exception: continue
        if r.get("err"): continue
        r["cands"] = [dict(c, ch="1688") for c in (r.get("c1688") or [])[:14]] + [dict(c, ch="taobao") for c in (r.get("taobao") or [])[:14]]
        if not r["cands"]: continue
        key = r["id"] + ("|tb" if "taobao" in r else "")
        if key in mine: recs[key] = r
todo = list(recs.items())
print("part", PART, "keys", len(mine), "found", len(todo), flush=True)


def work(kr):
    k, r = kr
    src = get(r.get("img") or wd_photo(r["id"])); cands = r["cands"]   # no photo address in the answers: read it again
    with ThreadPoolExecutor(14) as ex: arr = list(ex.map(lambda c: get(c["img"]) if c.get("img") else None, cands))
    return k, r, src, cands, arr


Q, n = {}, 0
with open(OUTF, "w") as fo, ThreadPoolExecutor(8) as ex:
    for k, r, src, cands, arr in ex.map(work, todo):
        res = {"key": k, "id": r["id"], "cny": r.get("cny"), "best": None, "all": []}
        ok = [(c, a) for c, a in zip(cands, arr) if a is not None]
        if src is not None and ok:
            e = embed([src] + [a for _, a in ok]); sims = e[1:] @ e[0]
            Q[r["id"]] = e[0].astype(np.float16)
            order = np.argsort(-sims)
            res["all"] = [dict(ok[j][0], sim=round(float(sims[j]), 4)) for j in order[:8]]
            res["best"] = res["all"][0]
        elif src is None: res["err"] = "no query photo"
        fo.write(json.dumps(res, ensure_ascii=False) + "\n"); fo.flush()
        n += 1
        if n % 25 == 0: print(n, flush=True)
np.savez(QF, **Q)
print("scored", n, "of", len(todo), flush=True)
