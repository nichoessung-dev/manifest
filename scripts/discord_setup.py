# -*- coding: utf-8 -*-
"""Sets the Discord server up from one layout (owner, 1 Dec 2026: "Rebuild the Discord": channels, roles, welcome and rules).

Run by .github/workflows/discord-setup.yml (Actions, Discord setup, Run workflow: mode = plan or apply). It needs the
secret DISCORD_BOT_TOKEN: the token of a bot the owner made and added to the server (how: the workflow file's first lines).

  plan    prints the server as it is and every step apply would take. Changes nothing. Always run it first.
  apply   makes what is missing (categories, channels, the Drops role), sets each channel's topic and who may write,
          hides moderator channels from members, posts or updates the welcome and rules messages, and makes one
          permanent invite that opens in #welcome (printed at the end: it goes in DISCORD_INVITE in functions/_lib/site.js).

It never deletes a channel, a role or a message it did not write. A channel the layout does not know stays as it is and
is listed under "left alone". A channel that already exists under an old name (ALIASES) is renamed, not made again, so
the webhook of the daily finds keeps working.

The words in WELCOME and RULES are drafts: the owner reads them before the first apply.
  python scripts/discord_setup.py --selftest     the planning logic against a made-up server, no network
"""
import json, os, re, sys, time, urllib.error, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
API = "https://discord.com/api/v10"
TOKEN = os.environ.get("DISCORD_BOT_TOKEN", "").strip()
SITE = "https://www.puroclassico.com"
VIEW, SEND, THREADS_PUB, THREADS_PRIV = 1 << 10, 1 << 11, 1 << 35, 1 << 36

# (category, [(channel, topic, "read" = only the bot and moderators write | "chat" = everyone writes)])
LAYOUT = [
    ("Start here", [
        ("welcome", "What this server is and where to go.", "read"),
        ("rules", "The few rules we have.", "read"),
        ("announcements", "News from the site.", "read"),
    ]),
    ("Finds", [
        ("daily-finds", "Ten of the best finds every day.", "read"),
        ("old-money", "Old money and quiet luxury: finds and outfits.", "chat"),
        ("streetwear", "Streetwear and sneakers: finds and outfits.", "chat"),
    ]),
    ("Community", [
        ("chat", "Say hi. Anything goes, kindly.", "chat"),
        ("qc-help", "Post your warehouse photos and ask before you ship.", "chat"),
        ("sizing-help", "Your height, weight, usual size and the find: we help you pick.", "chat"),
        ("hauls", "Show what arrived.", "chat"),
    ]),
]
ALIASES = {"daily-finds": ["new-arrivals", "new-drops", "drops", "finds"], "chat": ["general", "main", "lounge"], "qc-help": ["qc", "quality-check"],
           "announcements": ["news", "updates"], "rules": ["rule"], "welcome": ["start-here", "info"]}
PRIVATE = re.compile(r"mod|staff|admin", re.I)   # a channel named for moderators: members do not see it
ROLE = ("Drops", "Pinged once a day with the day's finds.")
WELCOME = ("**Welcome to Puro Classico**\n"
           "The community of puroclassico.com, the spreadsheet of fashion finds from Weidian, Taobao and 1688.\n\n"
           "**Where to go**\n"
           "{daily-finds} ten of the best finds, every day\n"
           "{qc-help} post your warehouse photos before you ship\n"
           "{sizing-help} we help you pick a size\n"
           "{chat} everything else\n\n"
           "**New to buying through an agent?** Watch the 56 second video: " + SITE + "/how-to-order\n"
           "**The spreadsheet:** " + SITE)
RULES = ("**Rules**\n"
         "1. Be kind. No insults and no gatekeeping.\n"
         "2. No selling, no trading and no ads.\n"
         "3. No invite codes or affiliate links from members. The site's own agent links are affiliate links: that is how it stays free.\n"
         "4. QC and sizing questions go in their channels.\n"
         "5. Discord's own rules apply: https://discord.com/guidelines")
MARK = "\u200b"   # an invisible mark at the end of the messages this script writes, so it finds and updates its own


def api(method, path, body=None, _tries=4):
    req = urllib.request.Request(API + path, data=None if body is None else json.dumps(body).encode(), method=method,
                                 headers={"Authorization": "Bot " + TOKEN, "Content-Type": "application/json", "User-Agent": "PuroClassicoSetup (https://www.puroclassico.com, 1.0)"})
    for k in range(_tries):
        try:
            with urllib.request.urlopen(req, timeout=30) as r:
                raw = r.read().decode()
                return json.loads(raw) if raw else None
        except urllib.error.HTTPError as e:
            raw = e.read().decode()[:300]
            if e.code == 429 and k < _tries - 1:
                try: time.sleep(float(json.loads(raw).get("retry_after", 2)) + 0.3)
                except Exception: time.sleep(3)
                continue
            raise SystemExit("Discord answered %s for %s %s: %s" % (e.code, method, path, raw))


def norm(n):
    return re.sub(r"[^a-z0-9]+", "-", (n or "").lower()).strip("-")


def plan(guild, channels, roles, me):
    """The steps from the server as it is to the layout: a list of (what, detail, call or None)."""
    steps, used = [], set()
    everyone = guild["id"]   # the @everyone role has the server's id
    cats = {norm(c["name"]): c for c in channels if c["type"] == 4}
    texts = {norm(c["name"]): c for c in channels if c["type"] in (0, 5)}
    ids = {}

    def deny_of(c):
        for o in c.get("permission_overwrites") or []:
            if o["id"] == everyone: return int(o.get("deny") or 0), int(o.get("allow") or 0)
        return 0, 0

    for cat, chans in LAYOUT:
        ck = norm(cat); parent = cats.get(ck)
        if parent: used.add(parent["id"])
        else: steps.append(("make category", cat, ("POST", "/guilds/%s/channels" % guild["id"], {"name": cat, "type": 4}, ("cat", ck))))
        for name, topic, mode in chans:
            c = texts.get(name) or next((texts[a] for a in ALIASES.get(name, []) if a in texts and texts[a]["id"] not in used), None)
            deny = (SEND | THREADS_PUB | THREADS_PRIV) if mode == "read" else 0
            over = [{"id": everyone, "type": 0, "deny": str(deny), "allow": "0"}] + ([{"id": me["id"], "type": 1, "allow": str(VIEW | SEND), "deny": "0"}] if mode == "read" else [])
            if not c:
                steps.append(("make channel", "#%s in %s (%s)" % (name, cat, "only the bot and moderators write" if mode == "read" else "everyone writes"),
                              ("POST", "/guilds/%s/channels" % guild["id"], {"name": name, "type": 0, "topic": topic, "permission_overwrites": over, "parent": ck}, ("chan", name))))
                continue
            used.add(c["id"]); ids[name] = c["id"]
            patch = {}
            if norm(c["name"]) != name: patch["name"] = name
            if (c.get("topic") or "") != topic: patch["topic"] = topic
            if not parent or c.get("parent_id") != parent["id"]: patch["parent"] = ck
            d, _ = deny_of(c)
            if mode == "read" and not d & SEND: patch["permission_overwrites"] = [o for o in (c.get("permission_overwrites") or []) if o["id"] not in (everyone, me["id"])] + over
            if patch:
                what = ", ".join(("renamed from #%s" % c["name"]) if k == "name" else "new topic" if k == "topic" else ("moved to " + cat) if k == "parent" else "only the bot and moderators write" for k in patch)
                steps.append(("change channel", "#%s: %s" % (name, what), ("PATCH", "/channels/%s" % c["id"], patch, None)))
    for c in channels:
        if c["type"] in (0, 5) and c["id"] not in used and PRIVATE.search(c["name"]):
            d, _ = deny_of(c)
            if not d & VIEW:
                keep = [o for o in (c.get("permission_overwrites") or []) if o["id"] != everyone]
                steps.append(("hide from members", "#%s (a moderator channel everyone can open today)" % c["name"],
                              ("PATCH", "/channels/%s" % c["id"], {"permission_overwrites": keep + [{"id": everyone, "type": 0, "deny": str(d | VIEW), "allow": "0"}]}, None)))
            used.add(c["id"])
    if not any(norm(r["name"]) == norm(ROLE[0]) for r in roles):
        steps.append(("make role", "@%s (%s)" % ROLE, ("POST", "/guilds/%s/roles" % guild["id"], {"name": ROLE[0], "mentionable": True, "permissions": "0"}, None)))
    left = ["#" + c["name"] for c in channels if c["type"] in (0, 5) and c["id"] not in used] + ["category " + c["name"] for c in channels if c["type"] == 4 and c["id"] not in used]
    return steps, ids, left


def run(mode):
    if not TOKEN: raise SystemExit("DISCORD_BOT_TOKEN is not set (GitHub, Settings, Secrets and variables, Actions).")
    me = api("GET", "/users/@me")
    guilds = api("GET", "/users/@me/guilds")
    if not guilds: raise SystemExit("The bot is in no server yet. Add it with the invite link from the developer portal.")
    want = None
    try:   # the server the site's invite belongs to, when the bot is in more than one
        code = re.search(r'DISCORD_INVITE = "https://discord\.gg/([A-Za-z0-9-]+)"', open(os.path.join(ROOT, "functions/_lib/site.js"), encoding="utf-8").read()).group(1)
        want = (json.loads(urllib.request.urlopen(urllib.request.Request(API + "/invites/" + code, headers={"User-Agent": "PuroClassicoSetup"}), timeout=20).read()).get("guild") or {}).get("id")
    except Exception: pass
    g = next((x for x in guilds if x["id"] == want), None) or (guilds[0] if len(guilds) == 1 else None)
    if not g: raise SystemExit("The bot is in %d servers and none is the site's: %s" % (len(guilds), ", ".join(x["name"] for x in guilds)))
    guild = api("GET", "/guilds/%s?with_counts=true" % g["id"])
    channels = api("GET", "/guilds/%s/channels" % g["id"]); roles = api("GET", "/guilds/%s/roles" % g["id"])
    print("Server: %s, about %s members, %d channels, %d roles" % (guild["name"], guild.get("approximate_member_count", "?"), len(channels), len(roles)))
    cat_name = {c["id"]: c["name"] for c in channels if c["type"] == 4}
    for c in sorted(channels, key=lambda c: (c.get("parent_id") or "", c.get("position") or 0)):
        if c["type"] in (0, 5): print("  #%s%s" % (c["name"], (" (in %s)" % cat_name[c["parent_id"]]) if c.get("parent_id") in cat_name else ""))
    steps, ids, left = plan(guild, channels, roles, me)
    print("\nSteps (%s):" % ("this is a plan, nothing changes" if mode == "plan" else "applying"))
    for what, detail, _ in steps: print("  - %s: %s" % (what, detail))
    print("  - write or update the welcome message in #welcome and the rules in #rules")
    print("  - make one permanent invite that opens in #welcome")
    if left: print("Left alone: " + ", ".join(left))
    if mode != "apply": return
    made = {}
    for what, detail, call in steps:
        method, path, body, key = call
        if "parent" in body:   # the category by its name: one made a moment ago, or one the server had
            body = dict(body); pk = body.pop("parent")
            pid = made.get(("cat", pk)) or next((c["id"] for c in channels if c["type"] == 4 and norm(c["name"]) == pk), None)
            if pid: body["parent_id"] = pid
        if not body: continue
        r = api(method, path, body)
        if key: made[key] = r["id"]
        if key and key[0] == "chan": ids[key[1]] = r["id"]
        time.sleep(0.6)
    cats = {norm(c["name"]): c["id"] for c in api("GET", "/guilds/%s/channels" % g["id"]) if c["type"] == 4}
    for cat, chans in LAYOUT:   # a channel made before its category existed, or moved: put it under its category now
        for name, _, _ in chans:
            if ids.get(name) and cats.get(norm(cat)): api("PATCH", "/channels/%s" % ids[name], {"parent_id": cats[norm(cat)]}); time.sleep(0.4)
    mention = lambda m: "<#%s>" % ids[m.group(1)] if ids.get(m.group(1)) else "#" + m.group(1)
    for chan, text in (("welcome", WELCOME), ("rules", RULES)):
        if not ids.get(chan): continue
        text = re.sub(r"\{([a-z-]+)\}", mention, text) + MARK
        mine = next((m for m in api("GET", "/channels/%s/messages?limit=50" % ids[chan]) or [] if m["author"]["id"] == me["id"] and m["content"].endswith(MARK)), None)
        if mine: api("PATCH", "/channels/%s/messages/%s" % (ids[chan], mine["id"]), {"content": text})
        else: api("POST", "/channels/%s/messages" % ids[chan], {"content": text, "flags": 4})   # flags 4: no link previews
        time.sleep(0.6)
    if ids.get("welcome"):
        inv = api("POST", "/channels/%s/invites" % ids["welcome"], {"max_age": 0, "max_uses": 0, "unique": False})
        print("\nPermanent invite that opens in #welcome: https://discord.gg/%s" % inv["code"])
    print("Done.")


def selftest():
    guild, me = {"id": "1"}, {"id": "99"}
    channels = [{"id": "10", "type": 0, "name": "general", "position": 0}, {"id": "11", "type": 0, "name": "new-arrivals", "position": 1, "topic": "x"},
                {"id": "12", "type": 0, "name": "modshit", "position": 2}, {"id": "13", "type": 0, "name": "memes", "position": 3}]
    steps, ids, left = plan(guild, channels, [{"id": "1", "name": "@everyone"}], me)
    kinds = [s[0] for s in steps]; text = " | ".join("%s: %s" % (s[0], s[1]) for s in steps)
    assert kinds.count("make category") == 3, text
    assert ids == {"daily-finds": "11", "chat": "10"}, ids                      # the old channels are kept under their new names
    assert "#daily-finds: renamed from #new-arrivals" in text and "#chat: renamed from #general" in text, text
    assert "hide from members: #modshit" in text and "make role: @Drops" in text, text
    assert kinds.count("make channel") == 8 and left == ["#memes"], (kinds, left)
    send = next(s for s in steps if s[1].startswith("#daily-finds"))[2][2]["permission_overwrites"]
    assert any(o["id"] == "1" and int(o["deny"]) & SEND for o in send) and any(o["id"] == "99" and int(o["allow"]) & SEND for o in send), send
    # a server that already matches needs nothing but the messages and the invite
    done = [{"id": str(100 + i), "type": 4, "name": c} for i, (c, _) in enumerate(LAYOUT)]
    for i, (c, chans) in enumerate(LAYOUT):
        for j, (n, topic, mode) in enumerate(chans):
            done.append({"id": "%d%d" % (i + 2, j), "type": 0, "name": n, "topic": topic, "parent_id": str(100 + i),
                         "permission_overwrites": [{"id": "1", "type": 0, "deny": str(SEND), "allow": "0"}] if mode == "read" else []})
    steps2, _, left2 = plan(guild, done, [{"id": "1", "name": "@everyone"}, {"id": "5", "name": "Drops"}], me)
    assert not steps2 and not left2, steps2
    for t in (WELCOME, RULES) + tuple(x[1] for _, ch in LAYOUT for x in ch):
        assert not re.search("[\u2013\u2014]", t) and not re.search(r"(?i)replica|\bfake\b|1:1", t), t
    print("discord setup: self-test passed (%d steps for a small server)" % len(steps))


if __name__ == "__main__":
    if "--selftest" in sys.argv: selftest()
    else: run("apply" if "apply" in sys.argv[1:] else "plan")
