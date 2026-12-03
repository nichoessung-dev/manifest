# -*- coding: utf-8 -*-
"""Archive Finds: his latest TikToks and profile numbers for his homepage (owner, 28 Nov 2026: "make the tiktok his
actual real tiktoks (also is it possible to make it automatically update?)").

TikTok's public creator embed (tiktok.com/embed/@<handle>) carries his newest posts (id, caption, cover, views) in its
page data; the profile page carries his follower and like counts and his avatar. TikTok's covers are signed links that
expire after a few days, so every cover is copied to Supabase storage (products/archive/tt/<id>.webp, 480 px wide). The
result goes to products/archive/tiktok.json, which the site reads (functions/_lib/archive.js, archiveTikTok), so an
update needs no commit or deploy. Runs every few hours (.github/workflows/archive-tiktok.yml).

  python scripts/archive_tiktok.py [--handle luis9_k] [--dry]   (needs SUPABASE_SERVICE_KEY unless --dry)

Lu1s_10 (@luis9_k) since 3 Dec 2026. Before that his main account @wishifinds since 29 Nov 2026 (owner: "make the site go more with his main account"); before that his
second account @archivefinds10. The handle must match CREATOR.handle in functions/_lib/archive.js: the site ignores a
file of another account. The avatar is stored under a new name whenever it changes (archive/avatar-<handle>-<hash>.webp),
because storage files are kept a year by browsers.
"""
import argparse, hashlib, io, json, os, re, sys, time, urllib.request
from PIL import Image

SUPA = "https://uptpghuduqjqmrxwatbm.supabase.co"
KEY = os.environ.get("SUPABASE_SERVICE_KEY", "")
UA = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36",
      "Accept-Language": "en-US,en;q=0.9"}


def get(url, timeout=30):
    return urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=timeout).read()


def state(html, tag):
    m = re.search(r'<script id="%s"[^>]*>(.*?)</script>' % tag, html, re.S)
    return json.loads(m.group(1)) if m else {}


def find(o, key):
    """The first value under key anywhere in o."""
    if isinstance(o, dict):
        if key in o: return o[key]
        for v in o.values():
            r = find(v, key)
            if r is not None: return r
    elif isinstance(o, list):
        for v in o:
            r = find(v, key)
            if r is not None: return r
    return None


def upload(path, data, ctype):
    req = urllib.request.Request(SUPA + "/storage/v1/object/products/" + path, data=data, method="POST",
                                 headers={"Authorization": "Bearer " + KEY, "apikey": KEY, "Content-Type": ctype, "x-upsert": "true", "cache-control": "max-age=31536000"})
    urllib.request.urlopen(req, timeout=60).read()
    return SUPA + "/storage/v1/object/public/products/" + path


def webp(raw, w):
    im = Image.open(io.BytesIO(raw)).convert("RGB")
    if im.width > w: im = im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)
    buf = io.BytesIO(); im.save(buf, "WEBP", quality=84); return buf.getvalue()


def main():
    ap = argparse.ArgumentParser(); ap.add_argument("--handle", default="luis9_k"); ap.add_argument("--dry", action="store_true")
    a = ap.parse_args()
    if not a.dry and not KEY: sys.exit("SUPABASE_SERVICE_KEY is not set")
    emb = state(get("https://www.tiktok.com/embed/@%s" % a.handle).decode("utf-8", "ignore"), "__FRONTITY_CONNECT_STATE__")
    vids = find(emb, "videoList") or []
    prof = state(get("https://www.tiktok.com/@%s" % a.handle).decode("utf-8", "ignore"), "__UNIVERSAL_DATA_FOR_REHYDRATION__")
    ui = find(prof, "userInfo") or {}
    st, us = ui.get("stats") or {}, ui.get("user") or {}
    print("posts in the embed: %d; followers %s, likes %s" % (len(vids), st.get("followerCount"), st.get("heartCount") or st.get("heart")))
    if not vids: sys.exit("no posts found: TikTok's embed page changed or refused the request")
    try: old = json.loads(get(SUPA + "/storage/v1/object/public/products/archive/tiktok.json?t=%d" % time.time()))
    except Exception: old = {}
    if old.get("handle") and old.get("handle") != a.handle: old = {}   # another account's posts and avatar: start fresh
    have = {v["id"]: v for v in old.get("videos") or []}
    out = []
    for v in vids[:12]:
        vid = str(v.get("id") or ""); cover = v.get("originCoverUrl") or v.get("coverUrl")
        if not vid or v.get("privateItem"): continue
        rec = {"id": vid, "desc": (v.get("desc") or "").strip(), "plays": int(v.get("playCount") or 0), "cover": (have.get(vid) or {}).get("cover", "")}
        if not rec["cover"] and cover:
            try:
                data = webp(get(cover), 480)
                rec["cover"] = upload("archive/tt/%s.webp" % vid, data, "image/webp") if not a.dry else cover
            except Exception as e:
                print("cover not copied for", vid, e)
        if rec["cover"]: out.append(rec)
    # keep the posts seen before (the embed only lists the newest 10), so the site can pick his most viewed of all
    seen = {r["id"] for r in out}
    for r in old.get("videos") or []:
        if r.get("id") not in seen and r.get("cover"): out.append(r)
    out = out[:60]
    avatar = (old.get("avatar") or "")
    src = us.get("avatarLarger") or us.get("avatarMedium")
    if src and not a.dry:
        try:
            data = webp(get(src), 320)
            avatar = upload("archive/avatar-%s-%s.webp" % (a.handle, hashlib.md5(data).hexdigest()[:8]), data, "image/webp")
        except Exception as e: print("avatar not copied:", e)
    doc = {"updated": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()), "handle": a.handle, "name": us.get("nickname") or "",
           "bio": us.get("signature") or "", "followers": int(st.get("followerCount") or 0), "likes": int(st.get("heartCount") or st.get("heart") or 0),
           "posts": int(st.get("videoCount") or 0), "avatar": avatar, "videos": out}
    for r in out[:5]: print("  %s  %6d views  %s" % (r["id"], r["plays"], r["desc"][:60]))
    if a.dry: print(json.dumps(doc)[:600]); return
    upload("archive/tiktok.json", json.dumps(doc, ensure_ascii=False).encode("utf-8"), "application/json")
    print("saved %d posts" % len(out))


if __name__ == "__main__":
    main()
