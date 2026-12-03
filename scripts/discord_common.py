# -*- coding: utf-8 -*-
"""Shared parts of the Discord bot scripts (3 Dec 2026): discord_setup.py, discord_catalog.py, discord_giveaway.py.

  api()          one call to Discord's REST API v10 with the bot token (DISCORD_BOT_TOKEN). It waits out rate limits
                 (429 retry_after, and an empty bucket in the X-RateLimit headers) and raises ApiError for any other
                 refusal. ApiError is a SystemExit, so a script that does not catch it stops with Discord's answer.
  pick_guild()   the server to work on, the same way for every script: DISCORD_GUILD_ID when set, else the server of the
                 site's invite (DISCORD_INVITE in functions/_lib/site.js), else the bot's only server.
  norm()         a channel name as a plain key: "👋・welcome", "welcome" and "Welcome" are all "welcome".

The token is never printed. Python standard library only.
"""
import json, os, re, time, urllib.error, urllib.parse, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
API = "https://discord.com/api/v10"
TOKEN = os.environ.get("DISCORD_BOT_TOKEN", "").strip()
SITE = "https://www.puroclassico.com"
UA = "PuroClassicoBot (https://www.puroclassico.com, 1.1)"
LOGO = "https://uptpghuduqjqmrxwatbm.supabase.co/storage/v1/object/public/products/email/logo.png"   # as discord_drops.py
NAVY = 0x1a2740

# Permission bits (https://discord.com/developers/docs/topics/permissions)
VIEW, SEND, MANAGE_MESSAGES, EMBED, HISTORY = 1 << 10, 1 << 11, 1 << 13, 1 << 14, 1 << 16
REACT, MANAGE_THREADS, THREADS_PUB, THREADS_PRIV, SEND_THREADS = 1 << 6, 1 << 34, 1 << 35, 1 << 36, 1 << 38


class ApiError(SystemExit):
    """Discord refused a call. status: the HTTP code, code: Discord's own error code (0 when there is none)."""
    def __init__(self, status, code, msg):
        super().__init__(msg)
        self.status, self.code = status, code


def need_token():
    if not TOKEN:
        raise SystemExit("DISCORD_BOT_TOKEN is not set (GitHub, Settings, Secrets and variables, Actions).")


def api(method, path, body=None, _tries=5):
    data = json.dumps(body).encode() if body is not None else (b"" if method in ("PUT", "POST", "PATCH") else None)   # an empty body still says Content-Length: 0
    for k in range(_tries):
        req = urllib.request.Request(API + path, data=data, method=method,
                                     headers={"Authorization": "Bot " + TOKEN, "Content-Type": "application/json", "User-Agent": UA})
        try:
            with urllib.request.urlopen(req, timeout=30) as r:
                raw = r.read().decode()
                if r.headers.get("X-RateLimit-Remaining") == "0":   # the bucket is empty: wait until it fills again
                    time.sleep(min(float(r.headers.get("X-RateLimit-Reset-After") or 1), 60) + 0.2)
                return json.loads(raw) if raw else None
        except urllib.error.HTTPError as e:
            raw = e.read().decode(errors="replace")[:400]
            try: j = json.loads(raw)
            except Exception: j = {}
            if e.code == 429 and k < _tries - 1:
                time.sleep(min(float(j.get("retry_after") or 3), 120) + 0.5)
                continue
            if e.code >= 500 and k < _tries - 1:
                time.sleep(3 * (k + 1)); continue
            raise ApiError(e.code, int(j.get("code") or 0), "Discord answered %s for %s %s: %s" % (e.code, method, path.split("?")[0], raw))
        except urllib.error.URLError as e:
            if k < _tries - 1:
                time.sleep(3 * (k + 1)); continue
            raise SystemExit("Discord could not be reached: %s" % e)


def norm(n):
    """The plain key of a channel name: emoji, the dot "・" and other signs are left out."""
    return re.sub(r"[^a-z0-9]+", "-", (n or "").lower()).strip("-")


def pick_guild(quiet=False):
    """The server object (with counts) the scripts work on."""
    need_token()
    guilds = api("GET", "/users/@me/guilds")
    if not guilds:
        raise SystemExit("The bot is in no server yet. Add it with the invite link from the developer portal.")
    want = os.environ.get("DISCORD_GUILD_ID", "").strip() or None
    if not want:
        try:   # the server the site's invite belongs to, when the bot is in more than one
            code = re.search(r'DISCORD_INVITE = "https://discord\.gg/([A-Za-z0-9-]+)"', open(os.path.join(ROOT, "functions/_lib/site.js"), encoding="utf-8").read()).group(1)
            want = (json.loads(urllib.request.urlopen(urllib.request.Request(API + "/invites/" + code, headers={"User-Agent": UA}), timeout=20).read()).get("guild") or {}).get("id")
        except Exception:
            pass
    g = next((x for x in guilds if x["id"] == want), None) or (guilds[0] if len(guilds) == 1 else None)
    if not g:
        raise SystemExit("The bot is in %d servers and none is the site's (set DISCORD_GUILD_ID): %s" % (len(guilds), ", ".join(x["name"] for x in guilds)))
    return api("GET", "/guilds/%s?with_counts=true" % g["id"])


def load_json(rel, default):
    try:
        with open(os.path.join(ROOT, rel), encoding="utf-8") as f:
            return json.load(f)
    except Exception:
        return default


def save_json(rel, data):
    path = os.path.join(ROOT, rel)
    tmp = path + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=1, sort_keys=True)
        f.write("\n")
    os.replace(tmp, path)


def emoji_path(e):
    return urllib.parse.quote(e, safe="")


BANNED = re.compile("[\u2013\u2014]|(?i:replica|\\bfake\\b|1:1)")


def clean_words(*texts):
    """Assert that none of the words has a dash the owner does not use or a word the copy rules forbid."""
    for t in texts:
        assert not BANNED.search(t or ""), t
