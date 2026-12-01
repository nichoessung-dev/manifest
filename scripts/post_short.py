# -*- coding: utf-8 -*-
"""Publish a rendered short (from make_short.py) to the channels connected in Postiz, then collect the public links.

  python scripts/post_short.py out/short-top5-n0.json

Env: POSTIZ_API_KEY (required)
     SHORTS_CHANNELS   comma list of Postiz provider ids to post to (default: tiktok,youtube,instagram-standalone,threads)
     PINTEREST_BOARD   Pinterest board id; Pinterest is skipped unless this is set
     MYCNBOX_WEBHOOK   Discord webhook that receives the TikTok link (optional)
Writes the links to <meta>.links.json and appends a line to shorts_log.json.
"""
import json, os, sys, time, uuid, urllib.request, urllib.error
from datetime import datetime, timedelta, timezone

API = "https://api.postiz.com/public/v1"
KEY = os.environ.get("POSTIZ_API_KEY", "").strip()
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WANT = [c.strip() for c in (os.environ.get("SHORTS_CHANNELS", "").strip() or "tiktok,youtube,instagram-standalone,threads").split(",") if c.strip()]
UA = "PuroClassicoShorts/1.0 (+https://www.puroclassico.com)"
# Two TikTok accounts are connected in Postiz. Everything goes to the first one (puroclassico.com) unless a job names another
# account in TIKTOK_ACCOUNT (its Postiz name or id): the second account gets slideshows only, never a copy of the same video.
TIKTOK_MAIN = "cmusuixns03aolh0yu5it0vim"
TIKTOK_MAIN_NAME = "puroclassico.com"
TIKTOK_ACCOUNT = os.environ.get("TIKTOK_ACCOUNT", "").strip().lower()


def call(method, path, body=None, headers=None, timeout=120):
    h = {"Authorization": KEY, "User-Agent": UA, "Accept": "application/json"}; h.update(headers or {})
    data = body if isinstance(body, (bytes, type(None))) else json.dumps(body).encode()
    if body is not None and not isinstance(body, bytes): h["Content-Type"] = "application/json"
    req = urllib.request.Request(API + path, data=data, headers=h, method=method)
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            raw = r.read().decode("utf-8", "replace")
    except urllib.error.HTTPError as e:
        raise SystemExit("Postiz %s %s -> HTTP %s: %s" % (method, path, e.code, e.read().decode("utf-8", "replace")[:500]))
    return json.loads(raw) if raw.strip() else {}


def upload(path):
    boundary = "----pc" + uuid.uuid4().hex; ctype = "image/jpeg" if path.lower().endswith((".jpg", ".jpeg")) else "video/mp4"
    head = ("--%s\r\nContent-Disposition: form-data; name=\"file\"; filename=\"%s\"\r\nContent-Type: %s\r\n\r\n" % (boundary, os.path.basename(path), ctype)).encode()
    body = head + open(path, "rb").read() + ("\r\n--%s--\r\n" % boundary).encode()
    r = call("POST", "/upload", body, {"Content-Type": "multipart/form-data; boundary=" + boundary}, 600)
    if not r.get("path"): raise SystemExit("upload failed: %s" % r)
    return {"id": r["id"], "path": r["path"]}


def settings(provider, meta):
    title = meta["caption"].split("\n")[0]
    if provider.startswith("tiktok") and meta.get("images"):      # a photo carousel: TikTok adds a sound itself (our own audio cannot be attached)
        return {"__type": provider, "title": title[:90], "privacy_level": "PUBLIC_TO_EVERYONE", "comment": True, "duet": False, "stitch": False, "autoAddMusic": os.environ.get("TIKTOK_AUTO_MUSIC", "yes"),
                "brand_content_toggle": False, "brand_organic_toggle": False,
                "content_posting_method": os.environ.get("TIKTOK_METHOD", "DIRECT_POST")}      # "UPLOAD" = it lands in the TikTok app as a draft for the owner to finish and post
    if provider.startswith("tiktok"):
        return {"__type": provider, "title": title[:90], "privacy_level": "PUBLIC_TO_EVERYONE", "duet": True, "stitch": True, "comment": True,
                "autoAddMusic": "no", "brand_content_toggle": False,
                "brand_organic_toggle": False, "video_made_with_ai": False,   # owner's choice (12 Oct 2026): no "your brand" label, no AI label
                "content_posting_method": os.environ.get("TIKTOK_VIDEO_METHOD", "DIRECT_POST")}   # "UPLOAD" = a draft in the TikTok app for the owner to finish (used for the second account's slideshows only)
    if provider == "youtube":
        return {"__type": "youtube", "title": (title[:92] + " #shorts")[:100], "type": "public", "selfDeclaredMadeForKids": "no", "thumbnail": None, "tags": []}
    if provider in ("instagram", "instagram-standalone"):
        return {"__type": provider, "post_type": "post", "is_trial_reel": False, "collaborators": []}
    if provider == "pinterest":
        return {"__type": "pinterest", "board": os.environ["PINTEREST_BOARD"], "title": title[:100], "link": ref_link(meta.get("product_url") or "https://www.puroclassico.com/", "pinterest", meta), "dominant_color": ""}
    return {"__type": provider}


REFS = {"youtube": "yt", "threads": "threads", "pinterest": "pin", "instagram": "ig", "instagram-standalone": "ig"}
UTM = {"youtube": "youtube", "threads": "threads", "pinterest": "pinterest", "instagram": "instagram", "instagram-standalone": "instagram"}


def campaign(meta):
    """A short, stable campaign name per kind of post: short-<format> (short-finds, short-tutorial, short-style ...)."""
    f = "".join(c if c.isalnum() else "-" for c in str((meta or {}).get("format") or "video").lower()).strip("-")[:20] or "video"
    return "short-" + f


# The Oopbuy deal (owner, 30 Nov 2026: "add it in the caption of the TikTok videos"): TikTok captions carry the Oopbuy code
# line, above the hashtags, on the second account (Qualityfinds) only: never on the main account puroclassico.com (owner,
# 1 Dec 2026: "Don't make the main account puroclassico.com have Oopbuy in the captions"). TIKTOK_PROMO="" leaves it out.
TIKTOK_PROMO = os.environ.get("TIKTOK_PROMO", "New to Oopbuy? Use code LHQC0OS8O for up to ¥3,500 in coupons").strip()


def is_main(iid, name):
    """The main TikTok account (puroclassico.com): by its Postiz id, or by name when it was connected again."""
    return iid == TIKTOK_MAIN or (name or "").strip().lower() == TIKTOK_MAIN_NAME


def promo(text):
    """The caption with TIKTOK_PROMO: above the hashtag line when the caption ends with one, else at the end."""
    t = (text or "").rstrip()
    if not TIKTOK_PROMO or TIKTOK_PROMO in t: return text
    i = t.rfind("\n"); last = t[i + 1:] if i >= 0 else t
    if last.lstrip().startswith("#"):
        head = t[:i].rstrip() if i >= 0 else ""
        return (head + "\n\n" if head else "") + TIKTOK_PROMO + "\n\n" + last.strip()
    return (t + "\n\n" if t else "") + TIKTOK_PROMO


def ref_link(url, prov, meta=None):
    """The site link tagged with the channel it is posted on (?ref=yt and so on; the site stores it on sign-up), plus
    utm_source/utm_medium/utm_campaign, which /admin counts per page view and buy click (track.js, functions/_lib/views.js)."""
    if not url: return url
    src = "tiktok" if prov.startswith("tiktok") else UTM.get(prov, prov[:12])
    return (url + ("&" if "?" in url else "?") + "ref=" + ("tt" if prov.startswith("tiktok") else REFS.get(prov, prov[:12]))
            + "&utm_source=" + src + "&utm_medium=social&utm_campaign=" + campaign(meta))


def tiktok_wanted(it, ints):
    """Which TikTok account a post goes to: the one named in TIKTOK_ACCOUNT, else the first account only."""
    name = (it.get("name") or "").strip().lower()
    if TIKTOK_ACCOUNT: return TIKTOK_ACCOUNT in (name, str(it.get("id", "")).lower())
    prov = lambda i: i.get("identifier") or i.get("providerIdentifier") or ""
    if any(i.get("id") == TIKTOK_MAIN and prov(i).startswith("tiktok") for i in ints): return it.get("id") == TIKTOK_MAIN
    return name == TIKTOK_MAIN_NAME                          # the first account was connected again and has a new id


def pick_channels(ints):
    """The channels this run posts to, as (provider, id, name)."""
    chans = []
    for it in ints:
        prov = it.get("identifier") or it.get("providerIdentifier") or ""
        if it.get("disabled"): continue
        if prov == "pinterest" and not os.environ.get("PINTEREST_BOARD"): continue
        if prov.startswith("tiktok") and not tiktok_wanted(it, ints): continue
        if prov in WANT or (prov.startswith("tiktok") and "tiktok" in WANT) or (prov == "pinterest" and "pinterest" not in WANT and os.environ.get("PINTEREST_BOARD")): chans.append((prov, it["id"], it.get("name", "")))
    return chans


def list_channels():
    """Print what Postiz reports for each connected channel (no ids, nothing is posted)."""
    ints = call("GET", "/integrations"); ints = ints if isinstance(ints, list) else ints.get("integrations", [])
    rows = ["%s | name=%s | disabled=%s | keys=%s" % (i.get("identifier") or i.get("providerIdentifier"), i.get("name"), i.get("disabled"), sorted(k for k in i if k not in ("id", "picture", "token", "refreshToken"))) for i in ints]
    print("\n".join(rows)); summary = os.environ.get("GITHUB_STEP_SUMMARY")
    if summary: open(summary, "a").write("### Postiz channels\n\n" + "".join("- CHANNEL %s\n" % r for r in rows))


def main():
    if not KEY: raise SystemExit("POSTIZ_API_KEY is not set")
    if len(sys.argv) > 1 and sys.argv[1] == "--list": return list_channels()
    meta_path = sys.argv[1]; meta = json.load(open(meta_path, encoding="utf-8"))
    video = meta["file"] if os.path.exists(meta["file"]) else meta_path[:-5] + ".mp4"
    ints = call("GET", "/integrations"); ints = ints if isinstance(ints, list) else ints.get("integrations", [])
    chans = pick_channels(ints)
    print("channels:", [(p, n) for p, _, n in chans])
    if "tiktok" in WANT and not any(p.startswith("tiktok") for p, _, _ in chans): print("::warning::no TikTok account matched (wanted %s): this post goes out without TikTok" % (TIKTOK_ACCOUNT or TIKTOK_MAIN_NAME))
    if not chans: raise SystemExit("no matching channels connected in Postiz (wanted %s; found %s)" % (WANT, [i.get("identifier") or i.get("providerIdentifier") for i in ints]))
    media = upload(video) if os.path.exists(video) else None             # rug carousels (make_rug.py) are photos only, no video
    if media: print("uploaded:", media["path"])
    photos = [upload(os.path.join(os.path.dirname(meta_path), os.path.basename(i))) for i in meta.get("images") or []]   # carousel slides
    if photos: print("uploaded", len(photos), "slides")
    if not photos and not media: raise SystemExit("nothing to post: no video and no photos")
    def files(prov): return photos if photos and prov != "youtube" else [media]                 # YouTube has no carousels: it gets the video
    # YouTube descriptions can carry a clickable link; other platforms only get the caption
    def content(prov, iid="", name=""):
        tk = (lambda t: t) if is_main(iid, name) else promo   # no Oopbuy line on the main account (owner, 1 Dec 2026)
        if photos and prov.startswith("tiktok"): return tk(meta["caption"].split("\n", 1)[-1].strip())      # TikTok shows the title line itself: do not repeat it
        if prov.startswith("tiktok"): return tk(meta["caption"])
        return meta["caption"] + ("\n\n" + ref_link(meta.get("product_url") or "", prov, meta) if prov in ("youtube", "threads") else "")
    at = os.environ.get("SCHEDULE_AT", "").strip()               # hand the post to Postiz to publish at this time (UTC, ISO)
    if at:
        body = {"type": "schedule", "date": at, "shortLink": False, "tags": [],
                "posts": [{"integration": {"id": iid}, "value": [{"content": content(prov, iid, nm), "image": files(prov)}], "settings": settings(prov, meta)} for prov, iid, nm in chans]}
        res = call("POST", "/posts", body); print("scheduled for %s:" % at, json.dumps(res)[:300]); return
    first = start = datetime.now(timezone.utc); links, errors, todo = {}, {}, list(chans)
    for round_ in range(4):                                      # a channel that errors is tried again after five minutes (up to three retries)
        if round_:
            print("retrying %s in five minutes (attempt %d of 4)" % ([c[0] for c in todo], round_ + 1)); time.sleep(300)
        start = datetime.now(timezone.utc); errors = {}
        body = {"type": "now", "date": start.strftime("%Y-%m-%dT%H:%M:%S.000Z"), "shortLink": False, "tags": [],
                "posts": [{"integration": {"id": iid}, "value": [{"content": content(prov, iid, nm), "image": files(prov)}], "settings": settings(prov, meta)} for prov, iid, nm in todo]}
        res = call("POST", "/posts", body); print("created:", json.dumps(res)[:400])
        ids = {c[1]: c[0] for c in todo}
        q = "?startDate=%s&endDate=%s" % ((start - timedelta(hours=2)).strftime("%Y-%m-%dT%H:%M:%S.000Z"), (start + timedelta(hours=6)).strftime("%Y-%m-%dT%H:%M:%S.000Z"))
        for attempt in range(40):                               # TikTok only gives a public link after its own review
            time.sleep(45)
            posts = call("GET", "/posts" + q).get("posts", [])
            for p in posts:
                iid = (p.get("integration") or {}).get("id"); prov = ids.get(iid)
                pub = p.get("publishDate") or ""
                if not prov or pub[:16] < (start - timedelta(minutes=3)).strftime("%Y-%m-%dT%H:%M"): continue
                if p.get("state") == "PUBLISHED" and p.get("releaseURL"): links[prov] = p["releaseURL"]
                elif p.get("state") == "ERROR": errors[prov] = True
            print("  %2d: published %s%s" % (attempt + 1, sorted(links), (" errors " + str(sorted(errors))) if errors else ""))
            if all(c[0] in links or c[0] in errors for c in todo): break
        todo = [c for c in todo if c[0] in errors and c[0] not in links]
        if not todo: break
    start = first
    try: seen = {u for e in json.load(open(os.path.join(ROOT, "shorts_log.json"))) for u in (e.get("links") or {}).values()}
    except Exception: seen = set()
    try: seen |= set(json.load(open(os.path.join(ROOT, "discord_sent.json"))))      # posts the Finds job already knows are not the new one either
    except Exception: pass
    for k, v in list(links.items()):                              # TikTok Business only reports the profile: look up the newest post there
        if k.startswith("tiktok") and "/video/" not in v and "/photo/" not in v:
            import subprocess
            for attempt in range(9):                              # the new post can take a few minutes to show on the profile
                try:
                    r = subprocess.run([sys.executable, "-m", "yt_dlp", "--flat-playlist", "--playlist-items", "1", "--print", "%(webpage_url)s", v.split("?")[0]], capture_output=True, text=True, timeout=120)
                    u = next((l.strip() for l in r.stdout.splitlines() if "/video/" in l or "/photo/" in l), None)
                except Exception as e: u = None; print("TikTok link lookup failed:", e)
                if u and u not in seen: links[k] = u; print("TikTok post link:", u); break
                print("  the new post is not on the profile yet, waiting"); time.sleep(30)
            else: print("could not find the new post's link; leaving the profile link")
    out = {"when": start.strftime("%Y-%m-%d %H:%M UTC"), "format": meta["format"], "ids": meta["ids"], "links": links, "failed": sorted(e for e in errors if e not in links),
           "pending": sorted(p for p, _, _ in chans if p not in links and p not in errors)}
    json.dump(out, open(meta_path[:-5] + ".links.json", "w"), indent=1)
    log_path = os.path.join(ROOT, "shorts_log.json")
    try: log = json.load(open(log_path))
    except Exception: log = []
    log.append(out); json.dump(log[-400:], open(log_path, "w"), indent=0)
    print(json.dumps(out, indent=1))
    hook = os.environ.get("MYCNBOX_WEBHOOK", "").strip()
    tk = next((v for k, v in links.items() if k.startswith("tiktok")), None)
    if tk: links["tiktok"] = tk
    if hook and links.get("tiktok") and not os.path.exists(os.path.join(ROOT, "discord_sent.json")):      # the Finds job sends every new post on the profile: sending here too would send it twice
        msg = {"content": links["tiktok"], "username": "Puro Classico", "allowed_mentions": {"parse": []}}       # only the TikTok link
        req = urllib.request.Request(hook + "?wait=true", data=json.dumps(msg).encode(), headers={"Content-Type": "application/json", "User-Agent": UA}, method="POST")
        try: urllib.request.urlopen(req, timeout=30); print("sent TikTok link to the Discord webhook")
        except Exception as e: print("Discord webhook failed:", e)
    summary = os.environ.get("GITHUB_STEP_SUMMARY")
    if summary:
        with open(summary, "a") as f:
            f.write("### Short posted (%s)\n\n" % meta["format"] + "".join("- **%s**: %s\n" % (k, v) for k, v in links.items()) +
                    ("".join("- %s: still processing\n" % p for p in out["pending"])) + ("".join("- %s: FAILED\n" % p for p in out["failed"])))
    if not links: raise SystemExit("nothing was published (see Postiz for the reason)")


if __name__ == "__main__":
    main()
