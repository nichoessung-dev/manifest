# -*- coding: utf-8 -*-
"""Sets the Discord server up from one layout (owner, 1 Dec 2026: "Rebuild the Discord": channels, roles, welcome and rules).

Run by .github/workflows/discord-setup.yml (Actions, Discord setup, Run workflow: mode = plan or apply). It needs the
secret DISCORD_BOT_TOKEN: the token of a bot the owner made and added to the server (how: the workflow file's first lines).

  plan    prints the server as it is and every step apply would take. Changes nothing. Always run it first.
  apply   makes what is missing (categories, channels, the Drops role), sets each channel's name, topic and who may
          write, hides moderator channels from members, sets the server's defaults (members are notified of mentions
          only, join messages in #welcome), puts categories and channels in the layout's order, posts or updates the
          welcome and rules messages, and makes one permanent invite that opens in #welcome (printed at the end: it goes
          in DISCORD_INVITE in functions/_lib/site.js and DISCORD in scripts/mailer.py).

3 Dec 2026 (owner: a new server that looks really good and clean): every channel has one emoji in front
("👋・welcome"), a read-only #giveaway (scripts/discord_giveaway.py posts there), an empty Catalogue category for the
forums of scripts/discord_catalog.py, and the welcome and rules are embeds in the site's navy with the logo. norm()
reads a name with or without its emoji, so a channel made before (or "general", see ALIASES) is renamed, never made
twice, and the daily finds' webhook keeps working. A welcome or rules message this script wrote before as plain text
is found by its mark and turned into the embed.

It never deletes a channel, a role or a message it did not write. A channel the layout does not know stays as it is and
is listed under "left alone".

The words in WELCOME, HOW_TO, RULES and the topics are drafts: the owner reads them before the first apply.
  python scripts/discord_setup.py --selftest     the planning logic against a made-up server, no network
"""
import os, re, sys, time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from discord_common import (SITE, LOGO, NAVY, VIEW, SEND, EMBED, REACT, HISTORY, THREADS_PUB, THREADS_PRIV, SEND_THREADS,  # noqa: E402,F401
                            api, norm, pick_guild, clean_words)

# (category, [(channel as shown, topic, "read" = only the bot and moderators write | "chat" = everyone writes)])
# The key of a channel is its name without the emoji (norm): "daily-finds", "qc-help".
LAYOUT = [
    ("Start here", [
        ("👋・welcome", "What this server is and where to go.", "read"),
        ("📜・rules", "The few rules we have.", "read"),
        ("📣・announcements", "News from the site.", "read"),
        ("🎁・giveaway", "Giveaways. React to enter, the bot draws the winner here.", "read"),
    ]),
    ("Finds", [
        ("🔥・daily-finds", "Ten of the best finds every day.", "read"),
        ("🏛️・old-money", "Old money and quiet luxury: finds and outfits.", "chat"),
        ("🛹・streetwear", "Streetwear and sneakers: finds and outfits.", "chat"),
    ]),
    ("Catalogue", []),   # the forums, one per category: scripts/discord_catalog.py makes and fills them
    ("Community", [
        ("💬・chat", "Say hi. Anything goes, kindly.", "chat"),
        ("❓・qc-help", "Post your warehouse photos and ask before you ship.", "chat"),
        ("📏・sizing-help", "Your height, weight, usual size and the find: we help you pick.", "chat"),
        ("📦・hauls", "Show what arrived.", "chat"),
    ]),
]
ALIASES = {"daily-finds": ["new-arrivals", "new-drops", "drops", "finds"], "chat": ["general", "main", "lounge"], "qc-help": ["qc", "quality-check"],
           "announcements": ["news", "updates"], "rules": ["rule"], "welcome": ["start-here", "info"], "giveaway": ["giveaways"],
           "sizing-help": ["sizing", "size-help"], "hauls": ["haul"]}
PRIVATE = re.compile(r"mod|staff|admin", re.I)   # a channel named for moderators: members do not see it
ROLE = ("Drops", "Pinged once a day with the day's finds.")
READ_DENY = SEND | THREADS_PUB | THREADS_PRIV | SEND_THREADS   # members read and react, the bot writes
BOT_ALLOW = VIEW | SEND | EMBED | REACT | HISTORY

# The messages, as embeds. {key} becomes a link to that channel. The footer carries MARK, so the script finds its own.
WELCOME = {
    "title": "Welcome to Puro Classico",
    "description": "The community of puroclassico.com, the spreadsheet of fashion finds from Weidian, Taobao and 1688. "
                   "Every find opens on your shopping agent in one tap.",
    "fields": [("Where to go",
                "**Catalogue** the best 2,000 finds, one forum per category, with photo, price and a link\n"
                "{daily-finds} ten of the best finds, every day\n"
                "{giveaway} our giveaways\n"
                "{qc-help} post your warehouse photos before you ship\n"
                "{sizing-help} we help you pick a size\n"
                "{chat} everything else\n"
                "{rules} the few rules we have")],
}
HOW_TO = {
    "title": "How to order",
    "description": "1. Find something in the Catalogue or on " + SITE.replace("https://", "") + ".\n"
                   "2. Tap **View and buy**, then **Buy**. The item opens on your shopping agent (Oopbuy unless you pick another).\n"
                   "3. Pick your size, pay for the item and the delivery to the agent's warehouse.\n"
                   "4. The agent sends you QC photos of your item. Not sure? Ask in {qc-help}.\n"
                   "5. Put your items in one parcel and ship it home.\n\n"
                   "Step by step with a 56 second video: " + SITE + "/how-to-order",
}
RULES = {
    "title": "Rules",
    "description": "1. Be kind. No insults and no gatekeeping.\n"
                   "2. No selling, no trading and no ads.\n"
                   "3. No invite codes or affiliate links from members. The site's own agent links are affiliate links: that is how it stays free.\n"
                   "4. QC and sizing questions go in {qc-help} and {sizing-help}.\n"
                   "5. Discord's own rules apply: https://discord.com/guidelines",
}
MARK = "​"   # an invisible mark at the end of the messages this script writes (the footer of an embed, or the text of an older message)
FOOTER = "puroclassico.com" + MARK


def key_of(display):
    return norm(display)


def plan(guild, channels, roles, me):
    """The steps from the server as it is to the layout: a list of (what, detail, call). ids: channel key -> id."""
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
        for display, topic, mode in chans:
            name = key_of(display)
            c = texts.get(name) if texts.get(name) and texts[name]["id"] not in used else None
            c = c or next((texts[a] for a in ALIASES.get(name, []) if a in texts and texts[a]["id"] not in used), None)
            deny = READ_DENY if mode == "read" else 0
            over = [{"id": everyone, "type": 0, "deny": str(deny), "allow": "0"}] + ([{"id": me["id"], "type": 1, "allow": str(BOT_ALLOW), "deny": "0"}] if mode == "read" else [])
            if not c:
                steps.append(("make channel", "#%s in %s (%s)" % (display, cat, "only the bot and moderators write" if mode == "read" else "everyone writes"),
                              ("POST", "/guilds/%s/channels" % guild["id"], {"name": display, "type": 0, "topic": topic, "permission_overwrites": over, "parent": ck}, ("chan", name))))
                continue
            used.add(c["id"]); ids[name] = c["id"]
            patch = {}
            if c["name"] != display: patch["name"] = display
            if (c.get("topic") or "") != topic: patch["topic"] = topic
            if not parent or c.get("parent_id") != parent["id"]: patch["parent"] = ck
            d, _ = deny_of(c)
            if mode == "read" and (d & READ_DENY) != READ_DENY: patch["permission_overwrites"] = [o for o in (c.get("permission_overwrites") or []) if o["id"] not in (everyone, me["id"])] + over
            if patch:
                what = ", ".join(("renamed from #%s" % c["name"]) if k == "name" else "new topic" if k == "topic" else ("moved to " + cat) if k == "parent" else "only the bot and moderators write" for k in patch)
                steps.append(("change channel", "#%s: %s" % (display, what), ("PATCH", "/channels/%s" % c["id"], patch, None)))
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
    # the server's defaults: members get a notification for mentions only, join messages go to #welcome, and on a
    # Community server the rules screen points at #rules
    srv, why = {}, []
    if guild.get("default_message_notifications") != 1: srv["default_message_notifications"] = 1; why.append("notify members of mentions only")
    if not ids.get("welcome") or guild.get("system_channel_id") != ids.get("welcome"): srv["system_channel"] = "welcome"; why.append("join messages in #welcome")
    if "COMMUNITY" in (guild.get("features") or []) and (not ids.get("rules") or guild.get("rules_channel_id") != ids.get("rules")): srv["rules_channel"] = "rules"; why.append("rules screen shows #rules")
    if srv: steps.append(("server defaults", ", ".join(why), ("PATCH", "/guilds/%s" % guild["id"], srv, None)))
    # forums (type 15) belong to the Catalogue and are never "left alone" noise
    left = ["#" + c["name"] for c in channels if c["type"] in (0, 5) and c["id"] not in used] + \
           ["category " + c["name"] for c in channels if c["type"] == 4 and c["id"] not in used]
    return steps, ids, left


def embeds_of(spec, ids, thumb=True):
    """An embed from one of the specs above, with {key} turned into channel links."""
    def fill(t):
        return re.sub(r"\{([a-z-]+)\}", lambda m: "<#%s>" % ids[m.group(1)] if ids.get(m.group(1)) else "#" + m.group(1), t)
    e = {"title": spec["title"], "description": fill(spec["description"]), "color": NAVY, "footer": {"text": FOOTER}}
    if thumb: e["thumbnail"] = {"url": LOGO}
    if spec.get("fields"): e["fields"] = [{"name": n, "value": fill(v), "inline": False} for n, v in spec["fields"]]
    return e


def is_mine(m, me):
    return m["author"]["id"] == me["id"] and ((m.get("content") or "").endswith(MARK) or any(((e.get("footer") or {}).get("text") or "").endswith(MARK) for e in m.get("embeds") or []))


def positions(guild_id, ids):
    """The order of the layout: its categories first, in order, and each category's channels in order."""
    chans = api("GET", "/guilds/%s/channels" % guild_id)
    cats = {norm(c["name"]): c["id"] for c in chans if c["type"] == 4}
    out = []
    for i, (cat, chs) in enumerate(LAYOUT):
        if cats.get(norm(cat)): out.append({"id": cats[norm(cat)], "position": i})
        for j, (display, _, _) in enumerate(chs):
            if ids.get(key_of(display)): out.append({"id": ids[key_of(display)], "position": j, "parent_id": cats.get(norm(cat))})
    return out


def run(mode):
    guild = pick_guild()
    g = guild["id"]
    me = api("GET", "/users/@me")
    channels = api("GET", "/guilds/%s/channels" % g); roles = api("GET", "/guilds/%s/roles" % g)
    print("Server: %s, about %s members, %d channels, %d roles, Community %s" % (guild["name"], guild.get("approximate_member_count", "?"), len(channels), len(roles),
                                                                              "on" if "COMMUNITY" in (guild.get("features") or []) else "off"))
    cat_name = {c["id"]: c["name"] for c in channels if c["type"] == 4}
    for c in sorted(channels, key=lambda c: (c.get("parent_id") or "", c.get("position") or 0)):
        if c["type"] in (0, 5, 15): print("  #%s%s%s" % (c["name"], " (forum)" if c["type"] == 15 else "", (" (in %s)" % cat_name[c["parent_id"]]) if c.get("parent_id") in cat_name else ""))
    steps, ids, left = plan(guild, channels, roles, me)
    print("\nSteps (%s):" % ("this is a plan, nothing changes" if mode == "plan" else "applying"))
    for what, detail, _ in steps: print("  - %s: %s" % (what, detail))
    print("  - put the categories and channels in the layout's order")
    print("  - write or update the welcome and how to order embeds in #welcome and the rules embed in #rules")
    print("  - make one permanent invite that opens in #welcome")
    if left: print("Left alone: " + ", ".join(left))
    if mode != "apply": return
    made = {}
    for what, detail, call in steps:
        method, path, body, key = call
        if what == "server defaults": continue   # after the channels exist
        if "parent" in body:   # the category by its name: one made a moment ago, or one the server had
            body = dict(body); pk = body.pop("parent")
            pid = made.get(("cat", pk)) or next((c["id"] for c in channels if c["type"] == 4 and norm(c["name"]) == pk), None)
            if pid: body["parent_id"] = pid
        if not body: continue
        r = api(method, path, body)
        if key: made[key] = r["id"]
        if key and key[0] == "chan": ids[key[1]] = r["id"]
        time.sleep(0.6)
    for what, detail, call in steps:
        if what != "server defaults": continue
        body = dict(call[2])
        if body.pop("system_channel", None) and ids.get("welcome"): body["system_channel_id"] = ids["welcome"]
        if body.pop("rules_channel", None) and ids.get("rules"): body["rules_channel_id"] = ids["rules"]
        if body: api("PATCH", call[1], body); time.sleep(0.6)
    try:
        api("PATCH", "/guilds/%s/channels" % g, positions(g, ids))
    except SystemExit as e:
        print("::warning::The order of the channels was not changed: %s" % e)
    for chan, specs in (("welcome", [WELCOME, HOW_TO]), ("rules", [RULES])):
        if not ids.get(chan): continue
        body = {"content": "", "embeds": [embeds_of(s, ids, thumb=(i == 0)) for i, s in enumerate(specs)]}
        mine = next((m for m in api("GET", "/channels/%s/messages?limit=50" % ids[chan]) or [] if is_mine(m, me)), None)
        if mine: api("PATCH", "/channels/%s/messages/%s" % (ids[chan], mine["id"]), body)
        else: api("POST", "/channels/%s/messages" % ids[chan], body)
        time.sleep(0.6)
    if ids.get("welcome"):
        inv = api("POST", "/channels/%s/invites" % ids["welcome"], {"max_age": 0, "max_uses": 0, "unique": False})
        print("\nPermanent invite that opens in #welcome: https://discord.gg/%s" % inv["code"])
    print("Done.")


def selftest():
    guild, me = {"id": "1"}, {"id": "99"}
    channels = [{"id": "10", "type": 0, "name": "general", "position": 0}, {"id": "11", "type": 0, "name": "new-arrivals", "position": 1, "topic": "x"},
                {"id": "12", "type": 0, "name": "modshit", "position": 2}, {"id": "13", "type": 0, "name": "memes", "position": 3},
                {"id": "14", "type": 0, "name": "welcome", "position": 4}]
    steps, ids, left = plan(guild, channels, [{"id": "1", "name": "@everyone"}], me)
    kinds = [s[0] for s in steps]; text = " | ".join("%s: %s" % (s[0], s[1]) for s in steps)
    assert kinds.count("make category") == 4, text
    assert ids == {"daily-finds": "11", "chat": "10", "welcome": "14"}, ids          # the old channels are kept under their new names
    assert "#🔥・daily-finds: renamed from #new-arrivals" in text and "#💬・chat: renamed from #general" in text, text
    assert "#👋・welcome: renamed from #welcome" in text, text                       # a plain name gets its emoji
    assert "hide from members: #modshit" in text and "make role: @Drops" in text, text
    assert kinds.count("make channel") == 8 and left == ["#memes"], (kinds, left)
    assert "server defaults" in kinds, kinds
    send = next(s for s in steps if s[1].startswith("#🔥・daily-finds"))[2][2]["permission_overwrites"]
    assert any(o["id"] == "1" and int(o["deny"]) & SEND and int(o["deny"]) & SEND_THREADS for o in send) and any(o["id"] == "99" and int(o["allow"]) & SEND and int(o["allow"]) & EMBED for o in send), send
    assert norm("👋・welcome") == "welcome" and norm("🏛️・old-money") == "old-money" and norm("Sizing Help") == "sizing-help"
    # a server that already matches needs nothing but the messages and the invite
    done = [{"id": str(100 + i), "type": 4, "name": c} for i, (c, _) in enumerate(LAYOUT)]
    for i, (c, chans) in enumerate(LAYOUT):
        for j, (n, topic, mode) in enumerate(chans):
            done.append({"id": "%d%d" % (i + 2, j), "type": 0, "name": n, "topic": topic, "parent_id": str(100 + i),
                         "permission_overwrites": [{"id": "1", "type": 0, "deny": str(READ_DENY), "allow": "0"}] if mode == "read" else []})
    done.append({"id": "500", "type": 15, "name": "👕・tops", "parent_id": "102"})   # a Catalogue forum is not "left alone"
    g2 = {"id": "1", "default_message_notifications": 1, "system_channel_id": "20", "features": []}
    steps2, ids2, left2 = plan(g2, done, [{"id": "1", "name": "@everyone"}, {"id": "5", "name": "Drops"}], me)
    assert not steps2 and not left2, steps2
    # the embeds: channel links filled in, the mark in the footer, and an old plain message is still found as ours
    e = embeds_of(WELCOME, {"daily-finds": "11", "chat": "10"})
    assert "<#11>" in e["fields"][0]["value"] and "#qc-help" in e["fields"][0]["value"] and e["footer"]["text"].endswith(MARK) and e["thumbnail"]["url"] == LOGO, e
    assert is_mine({"author": {"id": "99"}, "content": "**Welcome**" + MARK, "embeds": []}, me)
    assert is_mine({"author": {"id": "99"}, "content": "", "embeds": [e]}, me)
    assert not is_mine({"author": {"id": "7"}, "content": "", "embeds": [e]}, me) and not is_mine({"author": {"id": "99"}, "content": "hi", "embeds": []}, me)
    assert len(e["description"]) <= 4096 and all(len(f["value"]) <= 1024 for f in e["fields"])
    words = [WELCOME["title"], WELCOME["description"], HOW_TO["title"], HOW_TO["description"], RULES["title"], RULES["description"]]
    words += [v for _, v in WELCOME["fields"]] + [x[1] for _, ch in LAYOUT for x in ch] + [x[0] for _, ch in LAYOUT for x in ch]
    clean_words(*words)
    print("discord setup: self-test passed (%d steps for a small server)" % len(steps))


if __name__ == "__main__":
    if "--selftest" in sys.argv: selftest()
    else: run("apply" if "apply" in sys.argv[1:] else "plan")
