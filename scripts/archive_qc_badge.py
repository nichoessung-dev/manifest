# -*- coding: utf-8 -*-
"""His QC photos (Archive Finds, owner 29 Nov 2026: "make sure other stuff like this also doesnt exist").

The photos in the QC bank carry Puro Classico's corner badge (a QR code to puroclassico.com over the "puro classico"
wordmark, painted by scripts/qc_badge.py where qualit.ly's badge was) or its "puroclassico.com" pill. His site shows a
copy of each with his own badge in the same place: his bottle green, a QR code to archive-finds.com and his site's name
(SITE: CREATOR.site in functions/_lib/archive.js, "Wishifinds" since 29 Nov 2026) in Playfair Display italic (or an
"archive-finds.com" pill).

Copies: Supabase storage products/<dir>/<name>, the same names as products/qc/; dir is "qc-af" for "Archive Finds" and
"qc-" + the name for any other (qc-wishifinds). products/qc-af/index.json lists them ({"dir", "text", "names": [...with a
copy], "checked": [...every photo looked at]}); his site (archQc in functions/_lib/archive.js) swaps products/qc/<name>
for products/<dir>/<name> only for the listed names, so a photo banked since the last run shows as it is until the next
one (nightly, .github/workflows/archive-qc.yml). When the name changes, every copy is made again in the new folder (the
copies are kept a year by browsers) and the index moves there only at the end, so his site never shows Puro Classico's
badge in between; --limit is ignored for that run.

  python scripts/archive_qc_badge.py [--limit N] [--dry]
  python scripts/archive_qc_badge.py --try in.webp out.png      one photo, no upload
"""
import io, json, os, re, sys, tempfile, time, urllib.error, urllib.request
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from PIL import Image, ImageDraw, ImageFont

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import qc_badge as Q  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SUPA = "https://uptpghuduqjqmrxwatbm.supabase.co"
PUB = SUPA + "/storage/v1/object/public/products/"
UA = {"User-Agent": "Mozilla/5.0 ArchiveFindsQC/1.0"}
URL, LABEL = "https://archive-finds.com", "archive-finds.com"


def _site():
    """His site's name: CREATOR.site in functions/_lib/archive.js ("Wishifinds"), "Archive Finds" without a creator."""
    try: t = open(os.path.join(ROOT, "functions", "_lib", "archive.js"), encoding="utf-8").read()
    except OSError: return "Archive Finds"
    m = None if re.search(r"export const CREATOR = null", t) else re.search(r'export const CREATOR = \{[^}]*\bsite: "([^"]+)"', t)
    return m.group(1) if m else "Archive Finds"


SITE = _site()
DIR = "qc-af" if SITE == "Archive Finds" else "qc-" + re.sub(r"[^a-z0-9]+", "-", SITE.lower()).strip("-")[:30]
GREEN, CREAM = (5, 36, 25), (241, 223, 193)
FONT_WOFF2 = os.path.join(ROOT, "fonts", "playfair-italic-latin.woff2")
_font_path = None


def playfair(size):
    """Playfair Display italic from the site's own woff2 (fontTools turns it into a font file PIL can read)."""
    global _font_path
    if _font_path is None:
        try:
            from fontTools.ttLib import TTFont
            f = TTFont(FONT_WOFF2); f.flavor = None
            _font_path = os.path.join(tempfile.gettempdir(), "afx-playfair-italic.ttf"); f.save(_font_path)
        except Exception as e:
            print("no Playfair font (%s), a plain one instead" % e); _font_path = ""
    if _font_path:
        f = ImageFont.truetype(_font_path, size)
        try: f.set_variation_by_axes([600])
        except Exception: pass
        return f
    return Q._font(size)


def qr_matrix(url):
    import qrcode
    q = qrcode.QRCode(error_correction=qrcode.constants.ERROR_CORRECT_M, border=0, box_size=1)
    q.add_data(url); q.make(fit=True)
    return q.get_matrix()


def his_badge(bw, bh):
    """Our badge's shape (qc_badge.make_badge) in his look: a bottle green card with a cream hairline, a cream panel with
    the QR code to his site in green, and his site's name (SITE) in cream Playfair italic under it."""
    ss = 5
    W, H = bw * ss, bh * ss
    im = Image.new("RGBA", (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    r = int(min(W, H) * 0.13)
    d.rounded_rectangle([0, 0, W - 1, H - 1], radius=r, fill=GREEN + (255,))
    rim = max(2, int(W * 0.012))
    d.rounded_rectangle([rim * 2, rim * 2, W - 1 - rim * 2, H - 1 - rim * 2], radius=r - rim * 2, outline=CREAM + (90,), width=rim)
    pad = int(W * 0.1); side = W - 2 * pad
    d.rounded_rectangle([pad, pad, pad + side, pad + side], radius=int(side * 0.12), fill=CREAM + (255,))
    m = qr_matrix(URL); n = len(m)
    quiet = side * 0.08; cell = (side - 2 * quiet) / n; ox = oy = pad + quiet
    ink = GREEN + (255,)
    eyes = [(0, 0), (n - 7, 0), (0, n - 7)]
    in_eye = lambda x, y: any(ex <= x < ex + 7 and ey <= y < ey + 7 for ex, ey in eyes)
    for y, row in enumerate(m):
        for x, v in enumerate(row):
            if v and not in_eye(x, y):
                d.rectangle([ox + x * cell, oy + y * cell, ox + (x + 1) * cell - 0.5, oy + (y + 1) * cell - 0.5], fill=ink)
    for ex, ey in eyes:
        x0, y0 = ox + ex * cell, oy + ey * cell
        d.rounded_rectangle([x0, y0, x0 + 7 * cell - 1, y0 + 7 * cell - 1], radius=cell * 2.2, fill=ink)
        d.rounded_rectangle([x0 + cell, y0 + cell, x0 + 6 * cell - 1, y0 + 6 * cell - 1], radius=cell * 1.5, fill=CREAM + (255,))
        d.rounded_rectangle([x0 + 2 * cell, y0 + 2 * cell, x0 + 5 * cell - 1, y0 + 5 * cell - 1], radius=cell * 0.9, fill=ink)
    # his site's name in the space under the panel, as large as fits
    ly0, ly1 = pad + side, H - rim * 3
    text = SITE
    size = max(8, int((ly1 - ly0) * 0.62)); f = playfair(size)
    while size > 8:
        f = playfair(size); bb = d.textbbox((0, 0), text, font=f)
        if bb[2] - bb[0] <= W * 0.84 and bb[3] - bb[1] <= (ly1 - ly0) * 0.8: break
        size -= 2
    bb = d.textbbox((0, 0), text, font=f)
    d.text(((W - (bb[2] - bb[0])) / 2 - bb[0], (ly0 + ly1 - (bb[3] - bb[1])) / 2 - bb[1]), text, font=f, fill=CREAM + (255,))
    return im.resize((bw, bh), Image.LANCZOS)


def his_pill(h):
    """Our pill's shape (qc_badge.make_pill) in his look: a bottle green pill with "archive-finds.com" in cream."""
    ss = 4; H = h * ss
    f = Q._font(int(H * 0.46))
    tw = int(f.getlength(LABEL)) if hasattr(f, "getlength") else f.getsize(LABEL)[0]
    padx = int(H * 0.42); W = tw + 2 * padx
    im = Image.new("RGBA", (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    d.rounded_rectangle([0, 0, W - 1, H - 1], radius=H // 2, fill=GREEN + (236,))
    d.rounded_rectangle([2, 2, W - 3, H - 3], radius=H // 2 - 2, outline=CREAM + (70,), width=max(2, H // 40))
    asc, desc = f.getmetrics()
    d.text((padx, (H - (asc + desc)) // 2), LABEL, font=f, fill=CREAM + (255,))
    return im.resize((max(1, W // ss), h), Image.LANCZOS)


_tpl = None


def find_ours(gray):
    """(x0, y0, w, h, score) of Puro Classico's badge (qc_badge.make_badge) in the top-right corner, or None. The same
    multi-scale match qc_badge.find_badge uses for qualit.ly's, with our own badge as the template."""
    import cv2
    global _tpl
    if _tpl is None:
        _tpl = np.asarray(Image.alpha_composite(Image.new("RGBA", (112, 143), (128, 128, 128, 255)), Q.make_badge(112, 143)).convert("L"))
    h, w = gray.shape
    ox = int(w * 0.55)
    reg = gray[: int(h * 0.5), ox:]
    best = (0, 1.0, (0, 0))
    def at(sc):
        t = cv2.resize(_tpl, None, fx=sc, fy=sc, interpolation=cv2.INTER_AREA if sc < 1 else cv2.INTER_CUBIC)
        if t.shape[0] > reg.shape[0] or t.shape[1] > reg.shape[1] or t.shape[0] < 12: return None
        _, mv, _, ml = cv2.minMaxLoc(cv2.matchTemplate(reg, t, cv2.TM_CCOEFF_NORMED))
        return mv, sc, ml
    k = w / 900.0
    for sc in np.arange(0.3, 2.2, 0.05) * k:
        r = at(sc)
        if r and r[0] > best[0]: best = r
    for sc in np.arange(best[1] - 0.05, best[1] + 0.051, 0.01):
        r = at(sc)
        if r and r[0] > best[0]: best = r
    mv, sc, (x, y) = best
    if mv < 0.6: return None
    tw, th = int(round(_tpl.shape[1] * sc)), int(round(_tpl.shape[0] * sc))
    return ox + x, y, tw, th, mv


def find_pill(rgb):
    """Puro Classico's pill where qc_badge.stamp puts it, or None: (x, y, w, h)."""
    w, h = rgb.size
    ph = max(18, int(min(w, h) * 0.07)); m = max(6, ph // 3)
    pill = Q.make_pill(ph)
    if pill.width + 2 * m > w: return None
    x, y = w - pill.width - m, m
    reg = np.asarray(rgb.crop((x, y, x + pill.width, y + ph)).convert("L"), dtype=np.float32)
    a = np.asarray(pill.getchannel("A"), dtype=np.float32) / 255.0
    ref = np.asarray(Image.alpha_composite(Image.new("RGBA", pill.size, (0, 0, 0, 255)), pill).convert("L"), dtype=np.float32)
    mask = a > 0.6
    if mask.sum() < 20: return None
    return (x, y, pill.width, ph) if float(np.abs(reg[mask] - ref[mask]).mean()) < 22 else None


def rebadge(im):
    """(his copy, what was found: "badge" | "pill" | None)."""
    rgb = im.convert("RGB")
    b = find_ours(np.asarray(rgb.convert("L")))
    if b:
        x, y, tw, th, _ = b
        w, h = rgb.size
        x0, y0 = max(0, x - 2), max(0, y - 2); x1, y1 = min(w, x + tw + 2), min(h, y + th + 2)
        out = rgb.copy(); badge = his_badge(x1 - x0, y1 - y0); out.paste(badge, (x0, y0), badge)
        return out, "badge"
    p = find_pill(rgb)
    if p:
        x, y, pw, ph = p
        w, h = rgb.size
        pill = his_pill(ph); m = max(6, ph // 3)
        out = rgb.copy(); out.paste(pill, (w - pill.width - m, y), pill)
        return out, "pill"
    return rgb, None


def upload(path, data, ctype):
    key = os.environ["SUPABASE_SERVICE_KEY"]
    req = urllib.request.Request(SUPA + "/storage/v1/object/products/" + path, data=data, method="POST",
                                 headers={**UA, "Authorization": "Bearer " + key, "apikey": key, "Content-Type": ctype,
                                          "x-upsert": "true", "Cache-Control": "max-age=300" if ctype.endswith("json") else "max-age=31536000"})
    urllib.request.urlopen(req, timeout=60).read()


def names_in_bank():
    items = (json.load(open(os.path.join(ROOT, "data", "qc_bank.json"), encoding="utf-8")).get("items") or {})
    out = []
    for k, v in items.items():
        if not (isinstance(v, list) and len(v) > 1 and int(v[1] or 0) > 0): continue
        plat, iid = k.split("/", 1)
        out += ["%s-%s-%d.webp" % (plat, iid, i) for i in range(int(v[1]))]
    return out


def one(name, dry):
    for t in range(4):
        try:
            raw = urllib.request.urlopen(urllib.request.Request(PUB + "qc/" + name, headers=UA), timeout=30).read()
            out, what = rebadge(Image.open(io.BytesIO(raw)))
            if what and not dry:
                buf = io.BytesIO(); out.save(buf, "WEBP", quality=80); upload(DIR + "/" + name, buf.getvalue(), "image/webp")
            return name, what or "clean"
        except urllib.error.HTTPError as e:
            if e.code in (400, 404): return name, "missing"
            err = "error %s" % e.code
        except Exception as e:
            err = "error %s" % str(e)[:80]
        time.sleep(2 + 3 * t)
    return name, err


def main():
    a = sys.argv[1:]
    if a and a[0] == "--try":
        out, what = rebadge(Image.open(a[1])); out.save(a[2]); print(what or "no badge"); return
    dry = "--dry" in a
    limit = int(a[a.index("--limit") + 1]) if "--limit" in a else 0
    try: idx = json.loads(urllib.request.urlopen(urllib.request.Request(PUB + "qc-af/index.json?t=%d" % time.time(), headers=UA), timeout=30).read())
    except Exception: idx = {}
    names, checked = set(idx.get("names") or []), set(idx.get("checked") or [])
    moving = (idx.get("dir") or "qc-af") != DIR or (idx.get("text") or "Archive Finds") != SITE
    todo = [n for n in names_in_bank() if n not in checked]
    if moving:   # a new name on the badge: every copy again, in its own folder, the index moved at the end
        todo = sorted(names) + todo; names = set(); limit = 0
        print("badge words now %r: all %d copies made again in %s/" % (SITE, len(todo), DIR), flush=True)
    if limit: todo = todo[:limit]
    print("bank photos to look at: %d (already: %d checked, %d with his badge)" % (len(todo), len(checked), len(names)), flush=True)
    counts = {}
    with ThreadPoolExecutor(8) as ex:
        for k, (name, what) in enumerate(ex.map(lambda n: one(n, dry), todo), 1):
            counts[what] = counts.get(what, 0) + 1
            if what in ("badge", "pill"): names.add(name)
            if what in ("badge", "pill", "clean", "missing"): checked.add(name)
            if k % 100 == 0: print("  %d done %s" % (k, counts), flush=True)
    print("done:", counts, "| with his badge now:", len(names), flush=True)
    if not dry:
        upload("qc-af/index.json", json.dumps({"updated": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()), "dir": DIR, "text": SITE,
                                               "names": sorted(names), "checked": sorted(checked)}, separators=(",", ":")).encode(), "application/json")
        print("index saved")


if __name__ == "__main__":
    main()
