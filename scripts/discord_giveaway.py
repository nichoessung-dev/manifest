# -*- coding: utf-8 -*-
"""The Christmas giveaway on Discord (3 Dec 2026).

Owner, 3 Dec 2026: a Christmas giveaway that ends on Christmas Eve, 24 Dec 2026 at 18:00 CET (17:00 UTC). A member
enters by reacting 🎉 on the giveaway post, and "every friend invited is an extra chance". The prize is not decided
yet: PRIZE stays "" and the post says "Prize: announced soon" until it is filled in and the post is run again.

Run by .github/workflows/discord-giveaway.yml (Actions, Discord giveaway, Run workflow):
  post     posts the giveaway embed in #giveaway (scripts/discord_setup.py makes that channel) and adds the 🎉 reaction.
           Run again, it edits the same message (data/discord_giveaway.json keeps its id), so the prize can come later.
  status   how many members entered and how many entries there are in all (counts only, never a name).
  draw     after the end only, and only once: the entrants are the members who reacted 🎉 (bots and the server's owner
           left out) and are still in the server. Each has 1 entry plus 1 for every join through invites they made
           (GET /guilds/{id}/invites: the "uses" of each invite, by its inviter), at most MAX_EXTRA extra. One winner,
           drawn at random by weight with secrets.SystemRandom, is announced in #giveaway with a mention; the post says
           it ended. The winner's user id, entries and the time go in data/discord_giveaway.json.
  The schedule (24 Dec, 17:07 UTC) runs "draw --scheduled": it draws only in 2026, after the end, and if no winner yet.

What the invite count can and cannot see: an invite's "uses" counts joins through it, not who stayed. A friend who
joined and left still counts, and an invite that was deleted or ran out takes its uses with it. Discord's REST API has
no record of who stayed through which invite (only a bot that watches joins live could know). Invites made by the
server or a bot give no extra entries.

The words of the post and the announcement are drafts: the owner reads them before the first post.
  python scripts/discord_giveaway.py --selftest     the draw and the texts, no network
"""
import os, secrets, sys, time
from datetime import datetime, timezone

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import discord_common as C  # noqa: E402

STATE = "data/discord_giveaway.json"
PRIZE = "Free shipping for one parcel up to 10 kg (we pay the shipping from your agent's warehouse to your home)"                      # the owner fills it in, then runs "post" again to update the post
END = datetime(2026, 12, 24, 17, 0, tzinfo=timezone.utc)   # 24 Dec 2026, 18:00 CET
YEAR = 2026
EMOJI = "\U0001f389"            # 🎉
MAX_EXTRA = 50
CHANNEL = "giveaway"            # the channel's key (its name without the emoji)

TITLE = "\U0001f384 Christmas giveaway"
TEXT = ("**Prize:** {prize}\n\n"
        "**How to enter**\n"
        "1. React " + EMOJI + " on this post.\n"
        "2. Invite friends for extra chances. Make your own invite link (right click the server, Invite People). "
        "Every friend who joins with it is one extra entry, up to " + str(MAX_EXTRA) + ".\n\n"
        "**Ends** 24 Dec 2026, 18:00 CET ({when}).\n"
        "The bot draws the winner at random and announces it here.\n\n"
        "Free to enter. No purchase needed. One winner. Open where giveaways are allowed.")
ENDED = "**Ended.** The winner is <@{uid}>. Congratulations! We will message you about the prize."
WINNER = EMOJI + " The Christmas giveaway winner is <@{uid}>! Congratulations. We will message you about the prize. Thank you all for joining."


def embed(winner=None):
    ts = int(END.timestamp())
    e = {"title": TITLE, "description": TEXT.format(prize=PRIZE or "announced soon", when="<t:%d:F>, <t:%d:R>" % (ts, ts)),
         "color": C.NAVY, "thumbnail": {"url": C.LOGO}, "timestamp": END.strftime("%Y-%m-%dT%H:%M:%S.000Z"), "footer": {"text": "Ends"}}
    if winner:
        e["description"] = ENDED.format(uid=winner) + "\n\n" + e["description"]
        e["footer"] = {"text": "Ended"}
    return e


def weights(entrants, invites, owner=None):
    """{user id: entries}: 1 each, plus the joins through the invites they made (at most MAX_EXTRA)."""
    extra = {}
    for inv in invites:
        u = (inv.get("inviter") or {})
        if u.get("bot") or not u.get("id"): continue
        extra[u["id"]] = extra.get(u["id"], 0) + int(inv.get("uses") or 0)
    return {u: 1 + min(MAX_EXTRA, extra.get(u, 0)) for u in entrants if u != owner}


def draw_one(w, rng=None):
    """One user id, drawn with the weights (secrets.SystemRandom: not predictable)."""
    rng = rng or secrets.SystemRandom()
    ids = sorted(w)
    total = sum(w[u] for u in ids)
    x = rng.randrange(total)
    for u in ids:
        x -= w[u]
        if x < 0: return u
    raise AssertionError("no winner drawn")


def channel_id(guild_id):
    for c in C.api("GET", "/guilds/%s/channels" % guild_id):
        if c["type"] in (0, 5) and C.norm(c["name"]) == CHANNEL: return c["id"]
    raise SystemExit("No #giveaway channel: run Discord setup (apply) first.")


def reactors(ch, msg):
    """Every user who reacted 🎉 on the post, bots left out (pages of 100)."""
    out, after = [], None
    while True:
        page = C.api("GET", "/channels/%s/messages/%s/reactions/%s?limit=100%s" % (ch, msg, C.emoji_path(EMOJI), "&after=" + after if after else "")) or []
        out += [u["id"] for u in page if not u.get("bot")]
        if len(page) < 100: return out
        after = page[-1]["id"]; time.sleep(0.4)


def still_member(guild_id, uid):
    try:
        C.api("GET", "/guilds/%s/members/%s" % (guild_id, uid)); return True
    except C.ApiError as e:
        if e.status == 404: return False
        raise


def entries(guild, st):
    ch, msg = st["channel"], st["message"]
    users = reactors(ch, msg)
    members = []
    for u in users:
        if still_member(guild["id"], u): members.append(u)
        time.sleep(0.25)
    return weights(members, C.api("GET", "/guilds/%s/invites" % guild["id"]) or [], guild.get("owner_id"))


def run(mode, scheduled=False):
    now = datetime.now(timezone.utc)
    st = C.load_json(STATE, {}) or {}
    if scheduled and (now.year != YEAR or now < END or st.get("winner")):
        print("Nothing to do: the draw runs once, after %s, in %d." % (END.strftime("%d %b %Y %H:%M UTC"), YEAR)); return
    if not C.TOKEN and scheduled:
        print("::warning::DISCORD_BOT_TOKEN is not set: no draw."); return
    guild = C.pick_guild()
    if mode == "post":
        ch = st.get("channel") or channel_id(guild["id"])
        body = {"content": "", "embeds": [embed(st.get("winner", {}).get("user"))]}
        if st.get("message"):
            try:
                C.api("PATCH", "/channels/%s/messages/%s" % (ch, st["message"]), body)
                print("Updated the giveaway post (prize: %s)." % (PRIZE or "announced soon")); return
            except C.ApiError as e:
                if e.status != 404: raise
                print("The old post is gone: posting it again.")
        ch = channel_id(guild["id"])
        m = C.api("POST", "/channels/%s/messages" % ch, body)
        time.sleep(0.5)
        C.api("PUT", "/channels/%s/messages/%s/reactions/%s/@me" % (ch, m["id"], C.emoji_path(EMOJI)))
        st.update({"channel": ch, "message": m["id"], "posted": now.strftime("%Y-%m-%dT%H:%M:%SZ")})
        st.pop("winner", None)
        C.save_json(STATE, st)
        print("Posted the giveaway in #giveaway.")
        return
    if not st.get("message"):
        raise SystemExit("No giveaway post yet: run the workflow with mode post first.")
    if mode == "status":
        w = entries(guild, st)
        print("Entrants: %d, entries in all: %d, entrants with extra entries: %d%s" % (len(w), sum(w.values()), sum(1 for v in w.values() if v > 1),
              ", drawn already" if st.get("winner") else ", ends %s" % END.strftime("%d %b %Y %H:%M UTC")))
        return
    if mode == "draw":
        if st.get("winner"):
            print("Drawn already on %s: never twice." % st["winner"].get("at")); return
        if now < END:
            raise SystemExit("The giveaway ends %s: no draw before that." % END.strftime("%d %b %Y %H:%M UTC"))
        w = entries(guild, st)
        if not w: raise SystemExit("Nobody entered: no winner.")
        uid = draw_one(w)
        st["winner"] = {"user": uid, "entries": w[uid], "entrants": len(w), "total_entries": sum(w.values()), "at": now.strftime("%Y-%m-%dT%H:%M:%SZ")}
        C.save_json(STATE, st)   # saved before the announcement, so a failed post can never lead to a second draw
        C.api("POST", "/channels/%s/messages" % st["channel"], {"content": WINNER.format(uid=uid), "allowed_mentions": {"users": [uid]}})
        try: C.api("PATCH", "/channels/%s/messages/%s" % (st["channel"], st["message"]), {"embeds": [embed(uid)]})
        except SystemExit as e: print("::warning::the post was not marked as ended: %s" % e)
        print("Drawn: one winner out of %d entrants (%d entries in all); the winner had %d." % (len(w), sum(w.values()), w[uid]))


def selftest():
    inv = [{"inviter": {"id": "a"}, "uses": 3}, {"inviter": {"id": "a"}, "uses": 2}, {"inviter": {"id": "b"}, "uses": 400},
           {"inviter": {"id": "bot", "bot": True}, "uses": 9}, {"uses": 7}, {"inviter": {"id": "x"}, "uses": 5}]
    w = weights(["a", "b", "c", "own"], inv, owner="own")
    assert w == {"a": 6, "b": 1 + MAX_EXTRA, "c": 1}, w                      # x made invites but did not react: no entry
    class Fixed:
        def __init__(self, v): self.v = v
        def randrange(self, n): assert 0 <= self.v < n; return self.v
    assert draw_one(w, Fixed(0)) == "a" and draw_one(w, Fixed(5)) == "a" and draw_one(w, Fixed(6)) == "b" and draw_one(w, Fixed(57)) == "c"
    seen = {}
    rng = secrets.SystemRandom()
    for _ in range(4000):
        u = draw_one(w, rng); seen[u] = seen.get(u, 0) + 1
    assert seen["b"] > seen["a"] > seen.get("c", 0), seen                   # more entries, more chances
    e = embed()
    assert (PRIZE or "announced soon") in e["description"] and "<t:%d:F>" % int(END.timestamp()) in e["description"] and e["timestamp"].startswith("2026-12-24T17:00"), e
    assert "Ended" in embed("123")["description"] and "<@123>" in embed("123")["description"]
    assert END.astimezone(timezone.utc).hour == 17 and len(e["description"]) <= 4096
    C.clean_words(TITLE, TEXT, ENDED, WINNER, e["description"])
    print("discord giveaway: self-test passed")


if __name__ == "__main__":
    a = sys.argv[1:]
    if "--selftest" in a: selftest()
    else:
        mode = next((m for m in ("post", "status", "draw") if m in a), None)
        if not mode: raise SystemExit("mode: post, status or draw")
        run(mode, scheduled="--scheduled" in a)
