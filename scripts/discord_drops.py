# -*- coding: utf-8 -*-
# The day's finds to a Discord channel through its webhook (the #new-arrivals "drops bot").
# Runs on GitHub Actions cron. State (which ids were posted) lives in discord_posted.json, committed back to the repo each
# run so nothing is posted twice.
#
# Owner, 1 Dec 2026 ("Better daily posts"): the best finds instead of 10 random rows, the partner store's finds first,
# never a hidden or dead find, and the photo on a light card (scripts/drops_common.py picks them; the same picker feeds
# telegram_drops.py). discord_posted.json started over that day.
#
# Secrets/env: DISCORD_WEBHOOK  (channel webhook URL; set as a GitHub Actions secret)
# Optional env: DROPS_ROLE_ID   (a Discord role id to ping, e.g. a self-assign @Drops role)
#               DROPS_PER_RUN   (finds per run, default 10)
#               SUPABASE_SERVICE_KEY (to store the photo cards; without it the find's own photo is used)
#   python scripts/discord_drops.py --dry    prints the day's finds, sends and saves nothing
import json, os, sys, time, urllib.request

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import drops_common as D  # noqa: E402

LOGO   = "https://uptpghuduqjqmrxwatbm.supabase.co/storage/v1/object/public/products/email/logo.png"
NAVY   = 0x1a2740
HOOK   = os.environ.get("DISCORD_WEBHOOK", "").strip()
ROLE   = os.environ.get("DROPS_ROLE_ID", "").strip()
LIMIT  = int(os.environ.get("DROPS_PER_RUN", "10"))
POSTED = "discord_posted.json"    # list of ids already posted


def post(payload):
    req = urllib.request.Request(HOOK + "?wait=true",
        data=json.dumps(payload).encode("utf-8"),
        headers={"Content-Type": "application/json",
                 "User-Agent": "PuroClassicoBot/1.0 (+https://puroclassico.com)"},
        method="POST")
    with urllib.request.urlopen(req, timeout=30) as r:
        return r.status


def embed(p, image):
    """Compact (owner, 4 Dec 2026, "Compact too"): the price and facts on one line, the photo small at the side."""
    price = D.price(p)
    return {
        "title": D.name(p)[:250],
        "url": D.link(p, "discord"),
        "description": "  ·  ".join(x for x in (("**%s**" % price) if price else "", " · ".join(D.facts(p))) if x),
        "color": NAVY,
        "thumbnail": {"url": image},
    }


def main():
    dry = "--dry" in sys.argv
    if not HOOK and not dry:
        print("::warning::DISCORD_WEBHOOK is not set: nothing was posted to Discord."); return
    finds = D.pool()
    day, posted = D.pick(finds, D.read_posted(POSTED), LIMIT)
    print("finds that pass: %d, posted before: %d, today: %d" % (len(finds), len(posted), len(day)))
    sent = 0
    for p in day:
        if dry:
            print("would post:", D.name(p), "|", " · ".join(D.facts(p)), "|", D.price(p), "| partner" if p["_partner"] else ""); continue
        payload = {"username": "Puro Classico", "avatar_url": LOGO, "embeds": [embed(p, D.card_url(p))]}
        if sent == 0 and ROLE:
            payload["content"] = "<@&%s> Today's finds" % ROLE
            payload["allowed_mentions"] = {"roles": [ROLE]}
        try:
            post(payload); posted.add(p["_id"]); sent += 1
            print("posted", p["_id"], "-", D.name(p))
            time.sleep(1.2)   # stay well under Discord's rate limit
        except Exception as e:
            print("::error::Discord refused a post (%s): %s" % (p["_id"], str(e)[:120])); break
    if dry:
        return
    D.write_posted(POSTED, posted)
    print("done: posted %d this run, %d total tracked" % (sent, len(posted)))
    if day and not sent:
        sys.exit(1)   # a run that posts nothing is a failed run, not a green one


if __name__ == "__main__":
    main()
