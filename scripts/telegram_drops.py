# -*- coding: utf-8 -*-
# The day's finds to a Telegram channel or group through the Bot API (the Telegram "drops bot").
# Mirrors discord_drops.py. Runs on GitHub Actions cron. State (posted ids) in telegram_posted.json, committed back to the
# repo each run so nothing is posted twice.
#
# Owner, 1 Dec 2026 ("Better daily posts", "Switch Telegram on"): the best finds, the partner store's finds first, never a
# hidden or dead find, and the photo on a light card (scripts/drops_common.py, shared with discord_drops.py).
#
# Secrets/env: TELEGRAM_BOT_TOKEN  (from @BotFather)
#              TELEGRAM_CHAT_ID    (e.g. @channelname, or a numeric -100... channel id; the bot must be an admin there)
# Optional env: TG_PER_RUN (finds per run, default 10)
#               SUPABASE_SERVICE_KEY (to store the photo cards; without it the find's own photo is used)
#   python scripts/telegram_drops.py --dry    prints the day's finds, sends and saves nothing
import html, json, os, sys, time, urllib.request

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import drops_common as D  # noqa: E402

TOKEN = os.environ.get("TELEGRAM_BOT_TOKEN", "").strip()
CHAT  = os.environ.get("TELEGRAM_CHAT_ID", "").strip()
LIMIT = int(os.environ.get("TG_PER_RUN", "10"))
POSTED = "telegram_posted.json"


def api(method, payload):
    url = "https://api.telegram.org/bot%s/%s" % (TOKEN, method)
    req = urllib.request.Request(url, data=json.dumps(payload).encode("utf-8"),
        headers={"Content-Type": "application/json"}, method="POST")
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.loads(r.read().decode())


def caption(p):
    parts = ["<b>%s</b>" % html.escape(D.name(p))]
    line, price = " · ".join(D.facts(p)), D.price(p)
    if line: parts.append(html.escape(line))
    if price: parts.append("<b>%s</b>" % price)
    return "\n".join(parts)


def post(p):
    return api("sendPhoto", {
        "chat_id": CHAT,
        "photo": D.card_url(p),
        "caption": caption(p),
        "parse_mode": "HTML",
        "reply_markup": {"inline_keyboard": [[{"text": "View on Puro Classico", "url": D.link(p, "telegram")}]]},
    })


def main():
    dry = "--dry" in sys.argv
    if (not TOKEN or not CHAT) and not dry:
        # a yellow note on the run, not a silent green one: Telegram is off until the owner adds the two secrets
        print("::warning::TELEGRAM_BOT_TOKEN or TELEGRAM_CHAT_ID is not set: nothing was posted to Telegram."); return
    finds = D.pool()
    day, posted = D.pick(finds, D.read_posted(POSTED), LIMIT)
    print("finds that pass: %d, posted before: %d, today: %d" % (len(finds), len(posted), len(day)))
    sent = 0
    for p in day:
        if dry:
            print("would post:", D.name(p), "|", " · ".join(D.facts(p)), "|", D.price(p), "| partner" if p["_partner"] else ""); continue
        try:
            post(p); posted.add(p["_id"]); sent += 1
            print("posted", p["_id"], "-", D.name(p))
            time.sleep(3)   # Telegram: stay well under ~20 messages a minute to a channel
        except Exception as e:
            detail = ""
            try: detail = e.read().decode()[:200]   # Telegram says why in the body (chat not found, bot is not an admin ...)
            except Exception: pass
            print("::error::Telegram refused a post (%s): %s %s" % (p["_id"], str(e)[:80], detail)); break
    if dry:
        return
    D.write_posted(POSTED, posted)
    print("done: posted %d this run, %d total tracked" % (sent, len(posted)))
    if day and not sent:
        sys.exit(1)   # a run that posts nothing is a failed run, not a green one


if __name__ == "__main__":
    main()
