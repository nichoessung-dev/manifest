# -*- coding: utf-8 -*-
"""
Niche site email (1 Dec 2026, owner: "we need a custom signup process, custom mail system"; he chose its own member
list and sender, and "Coupons and weekly edit"). Old Money Sheet is the first site.

The same engine as Puro Classico's (scripts/mailer.py: the send log written before each send, the re-run guard, the
warm-up cap, frequency caps, stop lines, suppression, sunset, delivery check), run on the site's own tables
(scripts/<key>_accounts.sql: <key>_members, <key>_saves, <key>_email_sends, <key>_email_events, <key>_email_state) with
the site's own templates, look and links, the way scripts/archive_mailer.py runs it for Wishifinds. mailer.py is not
changed: this file loads it and swaps its tables, sender, links and templates. Run by .github/workflows/niche-email.yml
every 15 minutes.

  python scripts/niche_mailer.py oldmoney run          everything due now (W0 to new members, the welcome series W1 to
                                                       W3, saved-find alerts, the weekly edit, win-back, the sunset flag)
  python scripts/niche_mailer.py oldmoney backfill     W0 for members of the last 14 days who got none (after a setup gap)
  python scripts/niche_mailer.py oldmoney preview DIR  every template as HTML files (sample members, the real catalogue),
                                                       then a copy check of those files. Nothing is sent or written.
  python scripts/niche_mailer.py oldmoney test         TEST_TEMPLATE to TEST_EMAIL only
  python scripts/niche_mailer.py oldmoney sql          prints the site's tables (scripts/oldmoney_accounts.sql with the
                                                       site's key), for a new site's <key>_accounts.sql

What a niche site's emails do differently from Wishifinds':
- Every agent stays, with the owner's codes. A member's agent is the one they picked, else the default agent (Oopbuy),
  exactly as Puro Classico's emails do it (mailer.AGENTS, mailer.DEFAULT_AGENT). Buy opens the find's page on the site.
- Only the site's own finds: the rule of functions/_lib/niche.js (`keep`), for Old Money Sheet mailer.style_match(p, "old")
  (the old money brands of functions/_lib/content.js, plus the soft title words for brands no style claims). Partner
  finds lead, as on every list of the site.
- The site's own look (Old Money Sheet: cream paper, navy ink, the name in a serif, square corners, photo tiles
  without frames, no agent logos), no creator, no TikTok, and no community line until the site has one.
- The weekly edit goes on the site's own weekday (Old Money Sheet: Sunday; Puro Classico's picks and Wishifinds' edit
  go on Thursdays, so a member of two sites never gets both on one day).
- Puro Classico's one-off emails (mailer.stream_best) never go to a niche site's members.

Env (the workflow maps them): SUPABASE_SERVICE_KEY, UNSUB_SECRET, PLUNK_API_KEY (the site's own Plunk project: the
secret <KEY>_PLUNK_API_KEY, for Old Money Sheet OLDMONEY_PLUNK_API_KEY; without it the run says so and sends nothing),
NICHE_FROM (default: mail.from in functions/_lib/niche_hosts.js; the domain must be verified in that Plunk project),
NICHE_REPLY_TO (optional), FOOTER_ADDRESS. The site's name, address and sender come from functions/_lib/niche_hosts.js.
A member's email choices are the site's alone: an unsubscribe here (key "<key>:" + member id) never touches Puro
Classico's or Wishifinds' list. The suppression list (bounces, spam reports) is shared on purpose.
Copy rules (CLAUDE.md): no em or en dashes, never the words the copy rules ban, sentence case, short and calm. Every
email text here is a draft the owner reads first (preview DIR).
"""
import hashlib, hmac, os, random, re, sys, urllib.parse

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PURO = "https://www.puroclassico.com"       # the catalogue data is read from here (the same finds, swaps and QC photos)
MODES = ("run", "backfill", "preview", "test", "sql")

# What the emails of each site need beyond functions/_lib/niche_hosts.js (name, address, sender).
#   style     the finds: mailer.style_match(find, style) >= 1, the same rule as `keep` in functions/_lib/niche.js
#   weekday   the weekly edit's day (0 Monday ... 6 Sunday), from 16:00 UTC
#   alerts_partner_only   saved-find alerts only for partner finds, the owner's rule for Puro Classico's emails
#   light, dark           the site's colours (functions/_lib/niche.js `light` and `dark`); tile: the photo tile, light in both
#   words     the site's own words in the templates
SANS_HEAD = "Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif"   # a site without a serif: its headings
SITES = {
    "oldmoney": {
        "style": "old",
        "weekday": 6,
        "alerts_partner_only": True,
        "part_of": "Part of Puro Classico.",       # the footer's last line, after the site's name (the site's own footer says it too)
        "discord": "", "subreddit": "",          # no community line until the site has one
        "light": {"bg": "#FAF7F0", "card": "#FFFDF8", "ink": "#14213D", "mut": "#6A6558", "line": "#E4DCCB"},
        "dark": {"bg": "#0F1726", "card": "#172236", "ink": "#F3EBDB", "mut": "#A9AFBD", "line": "#2A364D"},
        "tile": "#F3EEE3", "tile_rgb": (243, 238, 227),
        "serif": "'Instrument Serif',Georgia,'Times New Roman',serif",
        "font_link": "https://fonts.googleapis.com/css2?family=Instrument+Serif&amp;display=swap",
        "words": {
            "kind": "old money",                                   # "6 old money finds this week"
            "welcome": "Welcome to Old Money Sheet",
            "edit_h": "The old money edit",
            "edit_lead": "The look is cable knits, polos, Oxford shirts, loafers and quilted jackets in navy, cream and camel. Here are six of the most wanted pieces on the sheet, the ones with QC photos first.",
            "edit_subject": "Six old money pieces to start with",
            "edit_pre": "Six of the most wanted pieces, with QC photos",
            "qc_look": "the knit, the stitching and the logo",   # W1, step 4
            "checks_h": "What to check in the QC photos",
            "checks": [("Knits", "The texture and the ribbing should look even, with no loose threads."),
                       ("Small logos", "Chest embroidery should be dense and clean. Compare it with the listing photos."),
                       ("Polos and shirts", "Look at the collar shape and the placket. They should sit flat."),
                       ("Shoes and belts", "Check the leather grain and the stitching, and compare the colour with the listing.")],
        },
    },
    # Haul Helper (the general site, key "repsheet"; owner, 3 Dec 2026: "make it have a full email system"): every find,
    # white and ink with the extension's blue for the main button, Inter in place of the serif, round corners.
    "repsheet": {
        "style": None,                                # every find (`all` in niche.js)
        "weekday": 5,                                 # Saturdays: Puro Classico's picks go on Thursdays, Old Money Sheet's on Sundays
        "alerts_partner_only": True,
        "part_of": "",
        "discord": "", "subreddit": "",
        "light": {"bg": "#FFFFFF", "card": "#F5F5F7", "ink": "#111113", "mut": "#6B6B70", "line": "#E5E5EA"},
        "dark": {"bg": "#0B0B0C", "card": "#1C1C1E", "ink": "#F5F5F7", "mut": "#A1A1A6", "line": "#2C2C2E"},
        "tile": "#F5F5F7", "tile_rgb": (245, 245, 247),
        "serif": SANS_HEAD, "head_weight": 600,
        "font_link": "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&amp;display=swap",
        "radius": 14, "btn_radius": 999, "btn": ("#0071E3", "#FFFFFF"),
        "words": {
            "kind": "top",                                         # "6 new top picks"
            "welcome": "Welcome to Haul Helper",
            "edit_h": "Six finds to start with",
            "edit_lead": "Here are six of the most wanted finds on the sheet right now, the ones with QC photos first.",
            "edit_subject": "Six finds to start with",
            "edit_pre": "Six of the most wanted finds, with QC photos",
            "qc_look": "the stitching, the colour and the logo",
            "checks_h": "What to check in the QC photos",
            "checks": [("Logos and prints", "They should be sharp, straight and in the right place. Compare them with the listing photos."),
                       ("Stitching", "Seams should be even, with no loose threads."),
                       ("Colour", "Warehouse light is cold. Compare the colour with the listing and ask for one more photo if you are unsure."),
                       ("Shape and size", "Ask your agent to measure the item if the fit matters to you.")],
        },
    },
    # Bob Grisch (key "bob", on www.oldmoneysheet.com; owner, 3 Dec 2026: "make them like tailored for his finds"): only the
    # finds of his own sheet (data/sites/bob.json, never Puro Classico's catalogue: `data`), Litbuy only with his code
    # (`agent`), white and ink, round corners.
    "bob": {
        "style": None, "data": "site",
        "agent": ("litbuy", ("Litbuy", "https://litbuy.com/register?inviteCode=BOB", "BOB", "40% off shipping and new-user coupons with Bob's code.", "", "/how-to-order", True)),
        "weekday": 4,                                 # Fridays
        "alerts_partner_only": False,                 # no partner store here: every saved find can alert
        "part_of": "",
        "discord": "", "subreddit": "",
        "light": {"bg": "#FFFFFF", "card": "#F5F5F7", "ink": "#111113", "mut": "#6B6B70", "line": "#E5E5EA"},
        "dark": {"bg": "#0B0B0C", "card": "#1C1C1E", "ink": "#F5F5F7", "mut": "#A1A1A6", "line": "#2C2C2E"},
        "tile": "#F5F5F7", "tile_rgb": (245, 245, 247),
        "serif": SANS_HEAD, "head_weight": 600,
        "font_link": "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&amp;display=swap",
        "radius": 14, "btn_radius": 999,
        "words": {
            "kind": "Bob",                                         # "6 new Bob picks"
            "welcome": "Welcome to Bob's finds",
            "edit_h": "Six of Bob's finds to start with",
            "edit_lead": "Here are six finds from Bob's sheet to start with. Each one opens on Litbuy with his code.",
            "edit_subject": "Six of Bob's finds to start with",
            "edit_pre": "Six finds from Bob's sheet, one tap from Litbuy",
            "qc_look": "the stitching, the colour and the logo",
            "checks_h": "What to check in the QC photos",
            "checks": [("Logos and prints", "They should be sharp, straight and in the right place. Compare them with the listing photos."),
                       ("Stitching", "Seams should be even, with no loose threads."),
                       ("Colour", "Warehouse light is cold. Compare the colour with the listing and ask for one more photo if you are unsure."),
                       ("Shape and size", "Ask Litbuy to measure the item if the fit matters to you.")],
        },
    },
}

M = None        # the engine (scripts/mailer.py), loaded by setup()
S = None        # the site: SITES[key] plus key, name, site (its address), host and sender from niche_hosts.js
_taste = _pick = None


def host_entry(key):
    """bare, origin, mail.name and mail.from of a site, read from functions/_lib/niche_hosts.js so the site and its
    emails always change together. None when the site is not there or has no `mail`."""
    try:
        with open(os.path.join(ROOT, "functions/_lib/niche_hosts.js"), encoding="utf-8") as f: t = f.read()
    except OSError:
        return None
    i = t.find('{ key: "%s"' % key)
    if i < 0: return None
    j = t.find('{ key: "', i + 1)
    seg = t[i:j if j > 0 else len(t)]
    grab = lambda rx: (lambda m: m.group(1) if m else None)(re.search(rx, seg))
    out = {"bare": grab(r'\bbare:\s*"([^"]+)"'), "origin": grab(r'\borigin:\s*"(https://[^"]+)"'),
           "name": grab(r'\bmail:\s*\{[^}]*\bname:\s*"([^"]+)"'), "from": grab(r'\bmail:\s*\{[^}]*\bfrom:\s*"([^"]+)"')}
    if not all(out.values()): return None
    out["env"] = grab(r'\bmail:\s*\{[^}]*\benv:\s*"([^"]+)"') or key.upper()   # the prefix of its keys (<PREFIX>_PLUNK_API_KEY)
    return out


def setup(key):
    """Loads the engine for one site: its address before the import (mail_links signs every tracked link for that host),
    then its tables, sender, links, finds and templates."""
    global M, S, _taste, _pick
    if M is not None:                             # one site per process: the engine's settings are module-wide
        if S["key"] != key: raise SystemExit("niche_mailer: already set up for %s" % S["key"])
        return M
    h = host_entry(key)
    if key not in SITES or not h:
        raise SystemExit("niche_mailer: no site %r with `mail` in functions/_lib/niche_hosts.js and SITES here" % key)
    S = dict(SITES[key], key=key, name=h["name"], site=h["origin"].rstrip("/"), host=h["bare"], sender=h["from"])
    K = h["env"]
    os.environ["SITE_URL"] = S["site"]
    if os.environ.get(K + "_PLUNK_API_KEY"): os.environ["PLUNK_API_KEY"] = os.environ[K + "_PLUNK_API_KEY"]   # the site's own project, never another's
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    import mailer
    M = mailer
    env = lambda *names: next((M.env(n) for n in names if M.env(n)), "")

    # the engine on the site's tables, sender and links
    M.T.update(members=key + "_members", saves=key + "_saves", views=None, sends=key + "_email_sends",
               events=key + "_email_events", state=key + "_email_state")
    sender = env(K + "_FROM", "NICHE_FROM") or S["sender"]
    M.FROM = {"automated": sender, "news": sender}
    M.FROM_NAME = S["name"]
    M.REPLY_TO = env(K + "_REPLY_TO", "NICHE_REPLY_TO")
    M.ALERTS_PARTNER_ONLY = bool(S["alerts_partner_only"])
    M.PICKS_WEEKDAY = S["weekday"]
    M.DISCORD, M.SUBREDDIT = S["discord"], S["subreddit"]
    M.GIVEAWAY_MAIL = False                      # Puro Classico's Christmas giveaway line stays out of this list's emails
    M.FB_SITE, M.FB_INVITE = S["site"], M.SITE_CODE          # no partner mirror here: every member gets the site's own links
    # the click tracker's hosts: the site's own in place of Puro Classico's, the agents as they are
    mine = r"^(www\.)?%s$" % re.escape(S["host"])
    pat = M.ALLOW.pattern.replace(r"^(www\.|fb\.)?puroclassico\.com$", mine)
    if mine not in pat: raise SystemExit("niche_mailer: mailer.ALLOW changed its shape, the site's host cannot be put in")
    M.ALLOW = re.compile(pat, re.I)
    for tpl, campaign in (("w0", "welcome"), ("w0-late", "welcome"), ("w1", "ordering"), ("w2", "edit"), ("w3", "picked"),
                          ("picks", "weekly"), ("alert", "saved"), ("wb1", "winback"), ("wb2", "winback")):
        M.TEMPLATES[tpl]["campaign"] = campaign
    M.token = token
    M.site_json = site_json
    M.stream_best = lambda *a, **k: None                     # Puro Classico's one-off email: never to this site's members
    M.Catalog = niche_catalog(M.Catalog)
    _taste, _pick = M.taste_weight, M.pick_finds
    M.taste_weight, M.pick_finds, M.email_img = taste_weight, pick_finds, email_img
    for n in ("render_w0", "render_w0_late", "render_w1", "render_w2", "render_w3", "render_picks", "render_alert", "render_wb1", "render_wb2"):
        setattr(M, n, globals()[n])
    M.picks_subject = picks_subject
    M.VARIANTS = [
        ("w0-a", "w0", {"arm": "a"}), ("w0-b", "w0", {"arm": "b"}), ("w0-kakobuy", "w0", {"arm": "a", "agent": "kakobuy"}),
        ("w0-late", "w0-late", {}),
        ("w1", "w1", {}), ("w1-kakobuy", "w1", {"agent": "kakobuy"}), ("w2", "w2", {}),
        ("w3", "w3", {"size": {"l": "M"}, "taste": True}),
        ("picks-a", "picks", {"arm": "a", "taste": True}), ("picks-b", "picks", {"arm": "b", "taste": True, "size": {"l": "M"}}),
        ("alert", "alert", {"changes": "mixed"}), ("alert-drop", "alert", {"changes": "drop"}),
        ("wb1", "wb1", {"taste": True}), ("wb2", "wb2", {}),
    ]
    if S.get("agent"):                           # a one-agent site: its agent with its own code, for every member
        M.AGENTS[S["agent"][0]] = S["agent"][1]
        M.DEFAULT_AGENT = S["agent"][0]
        M.VARIANTS = [v for v in M.VARIANTS if "agent" not in v[2]]
        host = urllib.parse.urlsplit(S["agent"][1][1]).hostname
        if not M.ALLOW.match(host): raise SystemExit("niche_mailer: the click tracker does not know %s" % host)
    return M


def token(uid):
    """The site's unsubscribe links: their own key ("<key>:" + member id, dbFor() in functions/_lib/email.js), so a link
    from Puro Classico or Wishifinds never works on this list."""
    return hmac.new(M.env("UNSUB_SECRET").encode(), (S["key"] + ":" + str(uid)).encode(), hashlib.sha256).hexdigest()


def site_json(rel, default=None):
    """The data files from www.puroclassico.com (the site's own host serves the same catalogue), or this checkout's copy."""
    if S.get("data") == "site":
        # a site with finds of its own (Bob Grisch): its list and its QC photos from this checkout, nothing of Puro
        # Classico's (its swaps, hidden finds, link checks, views and sizes are about other finds)
        if rel == "products.json":
            rows = M.json.loads(M.local_text("data/sites/%s.json" % S["key"]) or "{}").get("items") or []
            return {str(r["id"]): {k: v for k, v in r.items() if k != "src"} for r in rows if r.get("img")}
        if rel == "data/qc_bank.json":
            return {"items": M.json.loads(M.local_text("data/sites/%s_qc.json" % S["key"]) or "{}").get("items") or {}}
        return default
    try:
        st, _, t = M.http(PURO + "/" + rel, headers={"User-Agent": M.UA, "Accept": "application/json"}, timeout=60)
        if st == 200: return M.json.loads(t)
    except Exception as e:
        M.say("%s not readable over HTTP (%s), reading the checkout's copy" % (rel, M.hide(e)[:80]))
    t = M.local_text(rel)
    try: return M.json.loads(t) if t else default
    except ValueError: return default


# ---------------------------------------------------------------- the site's finds
def site_rule():
    """`keep` of the site in functions/_lib/niche.js: the style's brands and soft title words (mailer.style_match, the
    app's "Your style" rules), tested under the brand's merged name (BRAND_ALIAS in functions/_lib/site.js), as the site does."""
    t = M.local_text("functions/_lib/site.js") or ""
    m = re.search(r"export const BRAND_ALIAS = \{([^}]*)\}", t)
    alias = dict(re.findall(r'"([^"]+)":\s*"([^"]+)"', m.group(1))) if m else {}
    style = S["style"]

    def mine(p):
        if not p: return False
        if not style: return True                 # a site with every find
        b = alias.get(p.get("brand"))
        return M.style_match(dict(p, brand=b) if b else p, style) >= 1
    return mine


def niche_catalog(base):
    class NicheCatalog(base):
        """Puro Classico's catalogue (the same finds, swaps and QC photos), with `partners` (the pool every pick comes
        from) set to the site's own finds: the partner store's first, then the rest, most wanted first."""

        def __init__(self):
            base.__init__(self)
            if S.get("data") == "site":           # QC counts from the site's own list only, and no history of days
                self.qc_n = dict(self.qc_s); self.first_day = {}
                self.plus = {"finds": "{:,}+".format(len(self.p) // 100 * 100), "qc": str(len(self.qc_n))}
            mine = site_rule()
            ok = [i for i, p in self.p.items() if p.get("img") and i not in self.sold_out and mine(p)]
            self.partners = sorted(ok, key=lambda i: (not self.p[i].get("_rec"), -self.pop(i)))
            M.say("%s pool: %d finds for emails (%d from the partner store, %d with QC photos)"
                  % (S["name"], len(ok), sum(1 for i in ok if self.p[i].get("_rec")), sum(1 for i in ok if self.qc(i))))

        def new_since(self, when):
            """This site's finds that first appeared after this day (the win-back email's "new finds since your visit")."""
            if not self.first_day or not when: return 0
            d = M.day_at(when)
            return sum(1 for pid in self.partners if pid in self.first_day and self.first_day[pid] > d)
    return NicheCatalog


def taste_weight(cat, m, pid):
    """Puro's fit score, with the partner store's finds a little ahead (they lead on the site's lists too)."""
    return _taste(cat, m, pid) * (1.5 if cat.p[pid].get("_rec") else 1.0)


def pick_finds(cat, m, n, rnd, exclude=(), pool=None, per_brand=2, qc_first=True):
    """mailer.pick_finds, then two rules of a niche site's emails: never the same name twice in one email (two listings
    of one jacket), and from 4 picks on at most half of them from one category (an edit of six is never six knits)."""
    ids = _pick(cat, m, n * 3 + 2, rnd, exclude, pool, per_brand, qc_first)
    cap = max(2, n // 2) if n >= 4 else n
    name = lambda i: (M.sty_norm(cat.p[i].get("brand")), M.sty_norm(cat.p[i].get("title")))
    out, cats, names = [], {}, set()
    for relaxed in (False, True):                 # short of n after the mix: fill up, still never the same name twice
        for i in ids:
            if len(out) >= n: return out
            k = cat.p[i].get("cat") or ""
            if i in out or name(i) in names or (not relaxed and cats.get(k, 0) >= cap): continue
            names.add(name(i)); cats[k] = cats.get(k, 0) + 1; out.append(i)
    return out


_IMG = {}


def email_img(pid, src, upload):
    """mailer.email_img on the site's own tile colour instead of Puro Classico's grey: email/<key>/<id>.jpg in storage."""
    if pid in _IMG: return _IMG[pid]
    path = "email/%s/%s.jpg" % (S["key"], re.sub(r"[^A-Za-z0-9_-]", "", str(pid)))
    public = M.SUPA_URL + "/storage/v1/object/public/products/" + path
    out = src
    try:
        st, _, _ = M.http(public, "HEAD", headers={"User-Agent": M.UA}, timeout=15)
        if st == 200: out = public
        elif upload and M.SVC and src:
            from PIL import Image
            raw = M.urllib.request.urlopen(M.urllib.request.Request(src, headers={"User-Agent": "Mozilla/5.0 NicheSiteMail/1.0"}), timeout=30).read()
            im = Image.open(M.io.BytesIO(raw)); im.load(); im = im.convert("RGBA")
            box = im.getbbox()
            if box: im = im.crop(box)
            side = int(max(im.size) * 1.12)
            canvas = Image.new("RGB", (side, side), S["tile_rgb"])
            canvas.paste(im, ((side - im.width) // 2, (side - im.height) // 2), im)
            canvas = canvas.resize((480, 480), Image.LANCZOS)
            buf = M.io.BytesIO(); canvas.save(buf, "JPEG", quality=88, optimize=True, progressive=True)
            st, _, _ = M.http(M.SUPA_URL + "/storage/v1/object/products/" + path, "POST", buf.getvalue(),
                              {"apikey": M.SVC, "Authorization": "Bearer " + M.SVC, "Content-Type": "image/jpeg", "x-upsert": "true", "Cache-Control": "max-age=31536000"}, timeout=30)
            if st < 300: out = public
    except Exception as e:
        M.say("email picture for %s not made: %s" % (pid, M.hide(e)[:100]))
    _IMG[pid] = out
    return out


# ---------------------------------------------------------------- the look
# Paper and ink (two colours), the name and the titles in the site's serif (Georgia where the font cannot load), Inter
# for everything small, hairlines, square corners, photo tiles without frames. Every critical style is inline (Gmail can
# drop <style>); the <style> blocks only add dark mode, the phone layout and Outlook.com dark ([data-ogsc]).
SANS = "Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif"
MONO = "'SFMono-Regular',Menlo,Consolas,'Liberation Mono',monospace"
DASH = re.compile("[\u2012\u2013\u2014\u2015]")   # figure dash, en dash, em dash, horizontal bar


def esc(s): return M.esc(s)


def clean(s):
    """A find's title or brand as the emails show it: the dashes of a seller's title become a hyphen (no em or en dash
    ever goes out, in copy or in data)."""
    return re.sub(r"\s+", " ", DASH.sub("-", str(s or ""))).strip()


def c(k): return S["light"][k]


def serif(px, lh, extra=""):
    return "font-family:%s;font-size:%dpx;line-height:%dpx;font-weight:%d;%s" % (S["serif"], px, lh, S.get("head_weight", 400), extra)


def h1(text):
    return '<h1 class="nx-ink nx-h1" style="margin:0 0 14px;%scolor:%s;text-align:center;">%s</h1>' % (serif(38, 43, "letter-spacing:-0.01em;"), c("ink"), text)


def h2(text, align="center"):
    return '<h2 class="nx-ink" style="margin:0 0 10px;%scolor:%s;text-align:%s;">%s</h2>' % (serif(26, 31), c("ink"), align, text)


def lead(text, size=16, mb=28):
    return ('<p class="nx-mut" style="margin:0 auto %dpx;max-width:450px;font-family:%s;font-size:%dpx;line-height:%dpx;color:%s;text-align:center;">%s</p>'
            % (mb, SANS, size, int(size * 1.58), c("mut"), text))


def small(text, mt=18, align="center"):
    return ('<p class="nx-mut" style="margin:%dpx auto 0;max-width:450px;font-family:%s;font-size:13px;line-height:20px;color:%s;text-align:%s;">%s</p>'
            % (mt, SANS, c("mut"), align, text))


def label(text, mb=10):
    return ('<div class="nx-mut" style="margin:0 0 %dpx;font-family:%s;font-size:11px;line-height:15px;font-weight:600;letter-spacing:.16em;text-transform:uppercase;color:%s;text-align:center;">%s</div>'
            % (mb, SANS, c("mut"), text))


def sp(px): return M.sp(px)


def rule(m="34px 0 32px"):
    return ('<table role="presentation" width="100%%" cellpadding="0" cellspacing="0" style="margin:%s;"><tr>'
            '<td class="nx-line" height="1" style="height:1px;line-height:1px;font-size:1px;background:%s;">&nbsp;</td></tr></table>') % (m, c("line"))


def bc():
    """The main button's fill and text: the site's own (`btn`), else ink on the ground."""
    return S.get("btn") or (c("ink"), c("bg"))


def btn(href, text, kind="primary"):
    """One ink button (a table cell carries the colour, the padded <a> is the hit area), or its outline twin."""
    if kind == "primary":
        cell = ('<td class="nx-btn" align="center" bgcolor="%s" style="border-radius:2px;background:%s;">'
                '<a class="nx-btn-a" href="%s" style="display:inline-block;padding:15px 30px;font-family:%s;font-size:15px;line-height:18px;'
                'font-weight:500;letter-spacing:.01em;color:%s;text-decoration:none;border-radius:2px;">%s</a></td>') % (bc()[0], bc()[0], esc(href), SANS, bc()[1], esc(text))
    else:
        cell = ('<td class="nx-out" align="center" style="border-radius:2px;border:1px solid %s;">'
                '<a class="nx-ink" href="%s" style="display:inline-block;padding:14px 28px;font-family:%s;font-size:15px;line-height:18px;'
                'font-weight:500;color:%s;text-decoration:none;">%s</a></td>') % (c("ink"), esc(href), SANS, c("ink"), esc(text))
    return '<table role="presentation" align="center" cellpadding="0" cellspacing="0" style="margin:0 auto;"><tr>%s</tr></table>' % cell


def box(inner):
    return ('<table role="presentation" width="100%%" cellpadding="0" cellspacing="0"><tr>'
            '<td class="nx-box" align="center" bgcolor="%s" style="padding:30px 24px 30px;background:%s;border:1px solid %s;border-radius:2px;text-align:center;">%s</td></tr></table>'
            % (c("card"), c("card"), c("line"), inner))


def code_html(code):
    """The invite code as large text (copyable with a long press, never an image)."""
    return (label("Invite code", 8)
            + '<div class="nx-ink" style="margin:0 0 20px;font-family:%s;font-size:26px;line-height:32px;font-weight:700;letter-spacing:.2em;color:%s;'
              '-webkit-user-select:all;user-select:all;text-align:center;">%s</div>' % (MONO, c("ink"), esc(code)))


def steps_html(steps):
    """Numbered rows: the number in the serif, a title, one line. The text is escaped here."""
    rows = ""
    for i, (t, d) in enumerate(steps, 1):
        rows += ('<tr><td class="nx-mut" valign="top" width="34" style="width:34px;padding:0 0 18px;%scolor:%s;">%d</td>'
                 '<td valign="top" style="padding:3px 0 18px;"><div class="nx-ink" style="font-family:%s;font-size:15px;line-height:21px;font-weight:600;color:%s;">%s</div>'
                 '<div class="nx-mut" style="margin-top:2px;font-family:%s;font-size:14px;line-height:22px;color:%s;">%s</div></td></tr>'
                 % (serif(24, 28), c("mut"), i, SANS, c("ink"), esc(t), SANS, c("mut"), esc(d)))
    return '<table role="presentation" width="100%" cellpadding="0" cellspacing="0">' + rows + '</table>'


def card(ctx, cat, n, pid, note=""):
    """A find: its photo on the site's tile, the brand, the name in the serif, the price, one small Buy. Photo, name and
    Buy open the find's page on the site, where Buy opens the member's own agent."""
    p = cat.p[pid]
    href = esc(ctx.link("card-%d" % n, ctx.site + "/product/" + urllib.parse.quote(pid)))
    img = esc(ctx.img(pid, p.get("img")) if p.get("img") else "")
    title = esc(clean(p.get("title")))
    qc = cat.qc(pid)
    pic = ('<a href="%s" style="display:block;text-decoration:none;"><img class="nx-img" src="%s" width="232" height="232" alt="%s" '
           'style="display:block;width:100%%;max-width:232px;height:auto;margin:0 auto;border:0;outline:none;"></a>' % (href, img, title)) if img else "&nbsp;"
    note = ('<div class="nx-ink" style="margin:0 0 5px;font-family:%s;font-size:13px;line-height:17px;font-weight:600;color:%s;">%s</div>' % (SANS, c("ink"), note)) if note else ""
    qline = (' <span class="nx-mut" style="font-family:%s;font-size:12px;font-weight:400;color:%s;">&middot; %d QC photo%s</span>' % (SANS, c("mut"), qc, "" if qc == 1 else "s")) if qc else ""
    return ('<td class="nx-col" width="50%%" valign="top" style="width:50%%;padding:0 9px 30px;vertical-align:top;">'
            '<table role="presentation" width="100%%" cellpadding="0" cellspacing="0">'
            '<tr><td class="nx-tile" bgcolor="%s" style="padding:14px;background:%s;border-radius:2px;">%s</td></tr>'
            '<tr><td style="padding:13px 2px 0;">%s'
            '<div class="nx-mut" style="font-family:%s;font-size:11px;line-height:15px;font-weight:600;letter-spacing:.14em;text-transform:uppercase;color:%s;">%s</div>'
            '<a href="%s" class="nx-ink" style="display:block;height:46px;overflow:hidden;margin-top:4px;%scolor:%s;text-decoration:none;">%s</a>'
            '<div class="nx-ink" style="margin-top:6px;font-family:%s;font-size:15px;line-height:20px;font-weight:600;color:%s;">%s%s</div>'
            '<table role="presentation" width="100%%" cellpadding="0" cellspacing="0" style="margin-top:11px;"><tr>'
            '<td class="nx-out" align="center" style="border:1px solid %s;border-radius:2px;"><a class="nx-ink" href="%s" style="display:block;padding:9px 0;'
            'font-family:%s;font-size:12px;line-height:16px;font-weight:600;letter-spacing:.14em;text-transform:uppercase;color:%s;text-decoration:none;">Buy</a></td>'
            '</tr></table></td></tr></table></td>') % (S["tile"], S["tile"], pic, note, SANS, c("mut"), esc(clean(p.get("brand"))), href, serif(19, 23), c("ink"), title,
                                                      SANS, c("ink"), M.usd(p.get("usd")), qline, c("ink"), href, SANS, c("ink"))


def grid(ctx, cat, pids, start=1, notes=None):
    """2-up cards on every screen; card numbers (link keys card-1 ...) go on from start."""
    rows = ""
    for i in range(0, len(pids), 2):
        pair = pids[i:i + 2]
        cells = [card(ctx, cat, start + i + k, pid, (notes or {}).get(pid, "")) for k, pid in enumerate(pair)]
        cells[0] = cells[0].replace("padding:0 9px 30px;", "padding:0 9px 30px 0;", 1)
        if len(cells) > 1: cells[1] = cells[1].replace("padding:0 9px 30px;", "padding:0 0 30px 9px;", 1)
        if len(pair) == 1: cells.append('<td class="nx-col" width="50%" style="width:50%;"></td>')
        rows += "<tr>%s</tr>" % "".join(cells)
    return '<table role="presentation" width="100%" cellpadding="0" cellspacing="0">' + rows + '</table>'


WHY_NEW = "You get this email because you just joined %s."
WHY_ALL = "You get this email because you joined %s and asked for emails."
WHY_SAVED = "You get this email because you saved finds at %s and asked for emails."
CSS = ("body{margin:0!important;padding:0!important;-webkit-text-size-adjust:100%;-ms-text-size-adjust:100%}a{text-decoration:none}"
       "@media only screen and (max-width:520px){.nx-pad{padding-left:20px!important;padding-right:20px!important}"
       ".nx-h1{font-size:31px!important;line-height:36px!important}.nx-tile{padding:8px!important}.nx-col{padding-bottom:24px!important}}"
       "@media (prefers-color-scheme:dark){__DARK__}")


def dark_rules():
    """The site's dark colours for mail apps in dark mode. The photo tile stays light: the stored pictures carry it."""
    d = S["dark"]
    bgs = lambda v: "background:%s!important;background-color:%s!important" % (v, v)
    return [(".nx-bg", bgs(d["bg"])), (".nx-box", bgs(d["card"]) + ";border-color:%s!important" % d["line"]),
            (".nx-ink", "color:%s!important" % d["ink"]), (".nx-mut", "color:%s!important" % d["mut"]),
            (".nx-line", bgs(d["line"])), (".nx-btn", bgs(S["btn"][0] if S.get("btn") else d["ink"])), (".nx-btn-a", "color:%s!important" % (S["btn"][1] if S.get("btn") else d["bg"])),
            (".nx-out", "border-color:%s!important;background:transparent!important" % d["mut"])]


def wrap(ctx, inner, pre_text, why):
    """The whole email: hidden preheader, the name, content, footer (the community line when the site has one, why they
    get it and the affiliate line, Unsubscribe, the postal address from FOOTER_ADDRESS, who runs the site)."""
    rules = dark_rules()
    dark = "".join("%s{%s}" % (s, r) for s, r in rules)
    ogsc = "".join("[data-ogsc] %s{%s}" % (s, r) for s, r in rules) + "[data-ogsb] .nx-bg{background:%s!important}[data-ogsb] .nx-box{background:%s!important}" % (S["dark"]["bg"], S["dark"]["card"])
    hidden = ('<div style="display:none;max-height:0;max-width:0;overflow:hidden;opacity:0;mso-hide:all;font-size:1px;line-height:1px;color:%s;">%s%s</div>'
              % (c("bg"), esc(pre_text), "&#8199;&#65279;&#847; " * 60)) if pre_text else ""
    home, browse = esc(ctx.page("header", "/")), esc(ctx.page("header-browse", "/spreadsheet"))
    fl = '<a href="%s" class="nx-mut" style="color:%s;text-decoration:underline;">%s</a>'
    p = '<p class="nx-mut" style="margin:%s;font-family:%s;font-size:12px;line-height:19px;color:%s;text-align:center;">%s</p>'
    sl = '<a class="nx-ink" href="%s" style="color:%s;font-weight:600;text-decoration:underline;">%s</a>'
    comm = ([sl % (esc(ctx.link("footer-discord", M.DISCORD)), c("ink"), "Discord")] if M.DISCORD else []) + \
           ([sl % (esc(ctx.link("footer-reddit", "https://www.reddit.com/r/%s/" % M.SUBREDDIT)), c("ink"), "r/" + esc(M.SUBREDDIT))] if M.SUBREDDIT else [])
    community = ('<p class="nx-ink" style="margin:22px 0 0;font-family:%s;font-size:13px;line-height:20px;color:%s;text-align:center;">Finds, QC checks and help from other buyers: join us on %s.</p>'
                 % (SANS, c("ink"), " and ".join(comm))) if comm else ""
    footer = (community
              + p % ("22px 0 6px" if not comm else "14px 0 6px", SANS, c("mut"), (why % (fl % (esc(ctx.page("footer-site", "/")), c("mut"), esc(S["host"]))))
                     + " Links to shopping agents are affiliate links: we may earn a commission at no extra cost to you.")
              + p % ("0 0 6px", SANS, c("mut"), fl % (esc(ctx.unsub()), c("mut"), "Unsubscribe"))
              + (p % ("0 0 6px", SANS, c("mut"), esc(M.FOOTER_ADDRESS)) if M.FOOTER_ADDRESS else "")
              + p % ("0", SANS, c("mut"), "&copy; " + esc(S["name"]) + ((". " + esc(S["part_of"])) if S.get("part_of") else "")))
    return ("""<!DOCTYPE html><html lang="en" xmlns="http://www.w3.org/1999/xhtml" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="X-UA-Compatible" content="IE=edge">
<meta name="color-scheme" content="light dark"><meta name="supported-color-schemes" content="light dark"><meta name="x-apple-disable-message-reformatting">
<title>""" + esc(S["name"]) + """</title>
<link href=\"""" + S["font_link"] + """\" rel="stylesheet">
<!--[if mso]><noscript><xml><o:OfficeDocumentSettings><o:PixelsPerInch>96</o:PixelsPerInch></o:OfficeDocumentSettings></xml></noscript><style>table,td,h1,h2,p,a,div{font-family:Georgia,serif!important}</style><![endif]-->
<style>%s</style><style>%s</style></head>
<body class="nx-bg" style="margin:0;padding:0;background:%s;">%s
<table role="presentation" class="nx-bg" width="100%%" cellpadding="0" cellspacing="0" bgcolor="%s" style="background:%s;margin:0;padding:0;">
<tr><td align="center" style="padding:0;">
<!--[if mso]><table role="presentation" width="600" cellpadding="0" cellspacing="0" align="center"><tr><td><![endif]-->
<table role="presentation" width="100%%" cellpadding="0" cellspacing="0" style="max-width:600px;margin:0 auto;">
<tr><td class="nx-pad" align="center" style="padding:34px 32px 22px;text-align:center;">
<a href="%s" class="nx-ink" style="%scolor:%s;text-decoration:none;">""" + esc(S["name"]) + """</a>
<div style="margin-top:8px;"><a href="%s" class="nx-mut" style="font-family:%s;font-size:11px;line-height:15px;font-weight:600;letter-spacing:.16em;text-transform:uppercase;color:%s;text-decoration:none;">The sheet</a></div>
</td></tr>
<tr><td class="nx-pad" style="padding:0 32px;"><table role="presentation" width="100%%" cellpadding="0" cellspacing="0"><tr><td class="nx-line" height="1" style="height:1px;line-height:1px;font-size:1px;background:%s;">&nbsp;</td></tr></table></td></tr>
<tr><td class="nx-pad" style="padding:44px 32px 10px;">%s</td></tr>
<tr><td class="nx-pad" style="padding:26px 32px 44px;">
<table role="presentation" width="100%%" cellpadding="0" cellspacing="0"><tr><td class="nx-line" height="1" style="height:1px;line-height:1px;font-size:1px;background:%s;">&nbsp;</td></tr></table>
%s
</td></tr>
</table>
<!--[if mso]></td></tr></table><![endif]-->
</td></tr></table></body></html>""") % (CSS.replace("__DARK__", dark), ogsc, c("bg"), hidden, c("bg"), c("bg"), home, serif(28, 32, "letter-spacing:-0.005em;"), c("ink"),
                                        browse, SANS, c("mut"), c("line"), inner, c("line"), footer)


def shaped(html):
    """A site's own corners (`radius` for tiles and boxes, `btn_radius` for buttons) in place of the square 2px ones."""
    if not S.get("radius"): return html
    rb = "border-radius:%dpx" % S.get("btn_radius", S["radius"])
    html = re.sub(r'<(?:td|a) class="nx-(?:btn|out|btn-a)"[^>]*>', lambda m: m.group(0).replace("border-radius:2px", rb), html)
    html = re.sub(r'(<td class="nx-out"[^>]*>\s*<a class="nx-ink"[^>]*?)(text-decoration:none;")', lambda m: m.group(1) + rb + ";" + m.group(2), html)
    return html.replace("border-radius:2px", "border-radius:%dpx" % S["radius"])


def mail(ctx, subject, inner, pre, why, items=(), variant=None):
    return M.Mail(subject, shaped(wrap(ctx, inner, pre, why)), pre, items, variant)


# ---------------------------------------------------------------- templates
SAVE_TIP = "Tap the star on any find to save it. We email you when its price drops, it is back in stock or new QC photos arrive."


def W(k): return S["words"][k]


def agent_key(m):
    """The member's agent: the one they picked, else the default agent (Oopbuy), as Puro Classico's emails do for
    everyone who joins now (mailer.agent_key from DEFAULT_SINCE on)."""
    if S.get("agent"): return S["agent"][0]
    return m.agent if M.picked(m) else M.DEFAULT_AGENT


def coupon_box(ctx, key, key_link="coupon"):
    """The sign-up block of the member's agent, from mailer.AGENTS (the same links, codes and offer lines as Puro
    Classico's emails): the offer, the invite code when there is one, one button. No logo."""
    name, url, code, bonus, terms, _, coupons = M.AGENTS[key]
    code = ctx.code if key == "mycnbox" else code
    href = ctx.invite(key_link) if key == "mycnbox" else ctx.link(key_link, url)
    note = "" if key == "mycnbox" else (terms or "Sign-up offers are set by %s and can change." % name)
    return box(label("Your coupons" if coupons else "Your agent", 10)
               + h2(esc(name))
               + (lead(esc(bonus), 15, 22) if bonus else sp(12))
               + (code_html(code) if code else "")
               + btn(href, "Claim your coupons" if coupons else "Sign up with %s" % name)
               + (small(esc(note), 16) if note else ""))


def how_short(name):
    return steps_html([("Tap Buy on any find", "It opens on %s, the agent that buys it for you in China, with the item ready." % name),
                       ("Pick your size and pay", "You pay for the item first. Shipping comes later, once, for the whole parcel."),
                       ("Check the QC photos, then ship", "%s photographs your item at its warehouse before it ships. Put a few finds in one parcel to save on shipping." % name)])


def five_steps(key):
    name, _, code, _, _, _, coupons = M.AGENTS[key]
    first = ("Use our link, so the new-user coupons land in your account." if coupons else "Use our link. It takes a minute.")
    return [("Make your %s account" % name, first),
            ("Find a piece", "Search the sheet or browse by category. Open the QC photos: real photos from people who bought it."),
            ("Tap Buy", "The exact listing opens on %s, ready to order. Pick your size and colour, then pay for the item." % name),
            ("Check your QC photos", "%s photographs your item at its warehouse. Look at %s before you approve it." % (name, W("qc_look"))),
            ("Ship it home", "Put a few pieces in one parcel and use a shipping coupon. Most parcels arrive in one to three weeks.")]


def w0_picks(cat, m):
    return M.pick_finds(cat, m, 2, random.Random(m.id + "w0")) if cat is not None else []


def render_w0(ctx, m, cat, arm="a"):
    key = agent_key(m)
    name, coupons = M.AGENTS[key][0], M.AGENTS[key][6]
    intro = ("Thanks for joining. Here are the %s coupons we promised, and how your first order works." % esc(name) if not M.picked(m)
             else "Thanks for joining. You picked %s as your agent, so here is your %s and how your first order works." % (esc(name), "coupon link" if coupons else "sign-up link"))
    inner = (h1(esc(W("welcome"))) + lead(intro)
             + coupon_box(ctx, key)
             + rule() + h2("How ordering works") + sp(12) + how_short(name))
    items = []
    if arm == "b" and cat is not None:
        items = w0_picks(cat, m)
        if len(items) == 2: inner += rule("16px 0 32px") + h2("Two pieces to start with") + lead("Among the most wanted finds on the sheet right now.", 15, 24) + grid(ctx, cat, items)
        else: items = []
    inner += sp(6) + btn(ctx.page("browse", "/spreadsheet"), "Browse the sheet") + small(SAVE_TIP, 22)
    return mail(ctx, M.w0_subject(ctx, key), inner, M.w0_pre(key), WHY_NEW, items, "w0-row:%s" % arm)


def render_w0_late(ctx, m, cat):
    key = agent_key(m)
    name = M.AGENTS[key][0]
    inner = (h1("Sorry, this is late")
             + lead("You joined %s a little while ago and our welcome email did not go out on time. Here is everything in one place: your %s coupons and how your first order works." % (esc(S["name"]), esc(name)))
             + coupon_box(ctx, key)
             + rule() + h2("Your first order in five steps") + sp(12) + steps_html(five_steps(key))
             + sp(6) + btn(ctx.page("browse", "/spreadsheet"), "Browse the sheet"))
    return mail(ctx, M.w0_subject(ctx, key, late=True), inner, "Your coupons and your first order in five steps", WHY_NEW.replace("just joined", "joined"))


def render_w1(ctx, m, cat):
    key = agent_key(m)
    name, _, code, _, _, _, coupons = M.AGENTS[key]
    amount = M.REMIND.get(key)                   # the coupon reminder (owner, 30 Nov 2026): Oopbuy pays per active user
    if amount:
        intro = ("Your %s coupons are waiting: up to %s for new accounts. Make your account with our link, then follow these five steps. The first time takes about ten minutes."
                 % (esc(name), esc(amount)))
        subject, pre = "Your %s %s coupons are waiting" % (amount, name), "Sign up with code %s, then five steps" % code
    else:
        intro = "Ordering through an agent sounds harder than it is. The first time takes about ten minutes."
        subject, pre = "Your first order in five steps", "About ten minutes the first time"
    inner = (h1("Your first order in five steps") + lead(intro)
             + steps_html(five_steps(key))
             + sp(10) + coupon_box(ctx, key)
             + sp(26) + btn(ctx.page("browse", "/spreadsheet"), "Find your first piece", "outline"))
    return mail(ctx, subject, inner, pre, WHY_ALL)


def w2_picks(cat, m):
    """The six pieces of W2. Never the two a member got in W0 (arm b)."""
    seen = w0_picks(cat, m) if M.arm_of(m.id, "w0-row") == "b" else []
    return M.pick_finds(cat, m, 6, random.Random(m.id + "w2"), exclude=seen)


def render_w2(ctx, m, cat):
    picks = w2_picks(cat, m)
    if len(picks) < 4: return None
    inner = (h1(esc(W("edit_h"))) + lead(esc(W("edit_lead")), 16, 32)
             + grid(ctx, cat, picks) + sp(4) + btn(ctx.page("browse", "/spreadsheet"), "See the whole sheet")
             + rule() + h2(esc(W("checks_h"))) + lead("Your agent photographs every item at its warehouse before it ships. Look at these four things.", 15, 22)
             + steps_html(W("checks"))
             + small("Something looks wrong? You can usually ask your agent for a return or an exchange before it ships.", 6))
    return mail(ctx, W("edit_subject"), inner, W("edit_pre"), WHY_ALL, picks)


def taste_line(m):
    bits = (["what you saved"] if m.saves else []) + (["your usual size (%s)" % (m.size or {}).get("l")] if (m.size or {}).get("l") else [])
    return " and ".join(bits) if bits else "the most wanted pieces on the sheet right now"


def taste_pre(m):
    """W3's preview line: only what this member's picks were really matched to (a member who saved nothing and gave no
    size is not told about a match)."""
    saves, size = bool(m.saves), bool((m.size or {}).get("l"))
    if saves and size: return "Matched to your saves and your size"
    if saves: return "Matched to what you saved"
    if size: return "Matched to your usual size"
    return "The most wanted pieces on the sheet right now"


WEEKDAYS = ("Mondays", "Tuesdays", "Wednesdays", "Thursdays", "Fridays", "Saturdays", "Sundays")


def render_w3(ctx, m, cat, picks):
    """The engine's picks, without the pieces W2 showed this member a few days before."""
    before = set(w2_picks(cat, m)) | (set(w0_picks(cat, m)) if M.arm_of(m.id, "w0-row") == "b" else set())
    if before & set(picks): picks = M.pick_finds(cat, m, 6, random.Random(m.id + "w3"), exclude=before)
    if len(picks) < 4: return None
    inner = (h1("Picked for you") + lead("%d finds from the sheet, picked from %s." % (len(picks), esc(taste_line(m))), 16, 32)
             + grid(ctx, cat, picks) + sp(4) + btn(ctx.page("browse", "/spreadsheet"), "Browse the sheet")
             + small("From now on you get the weekly edit on %s, plus a note when a find you saved drops in price, is back in stock or gets new QC photos. One email a day at most." % WEEKDAYS[S["weekday"]], 22))
    return mail(ctx, "%d pieces picked for you" % len(picks), inner, taste_pre(m), WHY_ALL, picks)


def picks_subject(cat, picks, arm):
    """a: short and calm; b: the count and two brands, or the count alone when brands are off or missing."""
    if arm == "a": return "This week's edit"
    brands = M.subject_brands(cat, picks)
    if len(brands) >= 2:
        s = "%d picks: %s, %s and more" % (len(picks), brands[0], brands[1])
        if len(s) <= 45: return s
    return "%d new %s picks" % (len(picks), W("kind"))


def render_picks(ctx, m, cat, picks, arm="a"):
    if len(picks) < 4: return None
    k = sum(1 for i in picks if cat.qc(i))
    pre = ("All %d come with real QC photos" % len(picks)) if k == len(picks) else ("New %s finds, %d with QC photos" % (W("kind"), k) if k else "New %s finds, matched to your saves" % W("kind"))
    inner = (h1("This week's edit")
             + lead("%d %s finds this week, picked from %s.%s" % (len(picks), W("kind"), esc(taste_line(m)), " The ones with QC photos come first." if k else ""), 16, 32)
             + grid(ctx, cat, picks) + sp(4) + btn(ctx.page("browse", "/spreadsheet"), "Browse the sheet")
             + small(SAVE_TIP, 22))
    return mail(ctx, picks_subject(cat, picks, arm), inner, pre, WHY_ALL, picks, "picks-subject:%s" % arm)


def render_alert(ctx, m, cat, changes, more):
    """changes: [{type: price|stock|qc, id, old, new, n0, n1}], one per saved find, biggest news first."""
    pids = [ch["id"] for ch in changes]
    notes = {ch["id"]: esc(M.change_note(ch)) for ch in changes}
    if len(changes) == 1:
        ch = changes[0]; b = M.subject_brand(cat.p.get(ch["id"]))
        if b:
            subj = {"price": "Your %s find dropped to %s" % (b, M.usd(ch.get("new"))), "stock": "Your %s find is back in stock" % b,
                    "qc": "New QC photos of your %s find" % b}[ch["type"]]
        else:
            subj = {"price": "A saved find dropped to %s" % M.usd(ch.get("new")), "stock": "A saved find is back in stock",
                    "qc": "New QC photos for a saved find"}[ch["type"]]
        title = {"price": "A saved find dropped in price", "stock": "A saved find is back in stock", "qc": "New QC photos for a saved find"}[ch["type"]]
        pre = {"price": "Now %s, was %s. One tap from your agent." % (M.usd(ch.get("new")), M.usd(ch.get("old"))),
               "stock": "It is back in stock, one tap from your agent.", "qc": "%s to check before you buy." % M.change_note(ch)}[ch["type"]]
        intro = "You saved this find. Here is what changed, and a few like it."
    else:
        subj = "%d updates on your saved finds" % len(changes)
        brands = M.subject_brands(cat, pids)
        if len(brands) >= 2:
            s2 = "%d updates: %s, %s and more" % (len(changes), brands[0], brands[1])
            if len(s2) <= 50: subj = s2
        title = "News on your saved finds"
        pre = ""
        for ch in changes:
            nxt = (pre + "; " if pre else "") + M.change_note(ch)
            if len(nxt) > 48: break
            pre = nxt
        pre = (pre or "Price drops, restocks and QC photos") + "."
        intro = "You saved these finds. Here is what changed since your last note, and a few like them."
    inner = h1(esc(title)) + lead(intro, 16, 32) + grid(ctx, cat, pids, 1, notes)
    if more:
        inner += rule("8px 0 30px") + h2("More like this") + sp(14) + grid(ctx, cat, more, len(pids) + 1)
    inner += sp(4) + btn(ctx.page("saved", "/?saved=1"), "See your saved finds")
    return mail(ctx, subj, inner, pre, WHY_SAVED, pids + list(more))


def render_wb1(ctx, m, cat, n_new, picks):
    subj = ("%s new finds since your visit" % "{:,}".format(n_new)) if n_new >= 10 else "New on the sheet since your visit"
    inner = (h1(esc(subj)) + lead("The sheet has grown since you last stopped by. Here are some of the most wanted new pieces, with QC photos where we have them.", 16, 32)
             + (grid(ctx, cat, picks) + sp(4) if picks else "") + btn(ctx.page("browse", "/spreadsheet"), "Browse the sheet"))
    return mail(ctx, subj, inner, "The most wanted new pieces, one tap away", WHY_ALL, picks)


def render_wb2(ctx, m, cat):
    """Day 90. A visit keeps the emails coming, so "Yes" opens the site; "No" is the unsubscribe page, direct like the
    footer link, where one tap stops everything."""
    inner = (h1("Keep getting the weekly edit?")
             + lead("It has been a while since your last visit. If you still want the weekly edit, stop by once and we keep sending it. No hard feelings either way.", 16, 28)
             + btn(ctx.page("keep", "/spreadsheet"), "Yes, take me to the sheet") + sp(12) + btn(ctx.unsub(), "No, stop all emails", "outline")
             + small("If you don't stop by, we stop sending in a few weeks. Your account and your saved finds stay.", 24))
    return mail(ctx, "Keep getting the weekly edit?", inner, "Visit once to keep it, or unsubscribe", WHY_ALL)


# ---------------------------------------------------------------- modes
def sql_for(key):
    """The site's tables: scripts/oldmoney_accounts.sql with this site's key, name and address."""
    t = M.local_text("scripts/oldmoney_accounts.sql") if M else open(os.path.join(ROOT, "scripts/oldmoney_accounts.sql"), encoding="utf-8").read()
    h = host_entry(key) or {"bare": key + ".example", "name": key}
    # (the address first, behind a mark: a site on oldmoneysheet.com itself keeps its address when the key is put in)
    return t.replace("www.oldmoneysheet.com", "\x00").replace("Old Money Sheet", h["name"]).replace("oldmoney", key).replace("\x00", "www." + h["bare"])


def tables_ready():
    """None, or what is missing: the site's tables (scripts/<key>_accounts.sql) are not in Supabase yet."""
    for name in ("members", "sends", "state"):
        try: M.sb(M.T[name] + "?select=*&limit=1")
        except M.SupaError as e:
            if M.missing_sql(e) or e.status == 404: return M.T[name]
            raise
    return None


def purge_old():
    """Once a day: click events older than 13 months and sends older than 25 go (purge_<key>_email in the site's SQL)."""
    today = M.utcnow().strftime("%Y-%m-%d")
    try:
        if M.state_get("purge") == today: return
        st, _, t = M.http(M.SUPA_URL + "/rest/v1/rpc/purge_%s_email" % S["key"], "POST", {}, M.sb_headers())
        if st < 300: M.state_put("purge", today)
        else: M.say("purge_%s_email answered %d: run scripts/%s_accounts.sql" % (S["key"], st, S["key"]))
    except Exception as e:
        M.say("old email events not deleted: %s" % M.hide(e)[:120])


def check_preview(out_dir):
    """After a preview: every rendered email against the copy rules (no em or en dash, none of the banned words, at
    least 500 characters of text) and the link rules (every link on the site's own host: the tracker or Unsubscribe).
    0 when all pass."""
    bad, n = [], 0
    for name, _, _ in M.VARIANTS:
        with open(os.path.join(out_dir, name + ".html"), encoding="utf-8") as f: h = f.read()
        n += 1
        text = M.html_text(h, links=False)
        if DASH.search(h): bad.append("%s: an em or en dash" % name)
        if M.BANNED_TITLE.search(text): bad.append("%s: a banned word (%s)" % (name, M.BANNED_TITLE.search(text).group(0)))
        if M.text_len(h) < M.MIN_TEXT: bad.append("%s: under %d characters of text" % (name, M.MIN_TEXT))
        for href in re.findall(r'href="([^"]+)"', h):
            u = M.htmllib.unescape(href)
            if u.startswith("https://fonts.googleapis.com/"): continue
            if not (u.startswith(S["site"] + "/e/") or u.startswith(S["site"] + "/unsubscribe?")): bad.append("%s: a link that is not tracked on the site's host (%s)" % (name, u[:60]))
    for b in bad: M.say("::error::copy check: " + b)
    M.say("copy check: %d emails, %s" % (n, "%d problems" % len(bad) if bad else "no dashes, no banned words, every link on %s" % S["host"]))
    return 1 if bad else 0


def main(argv=None):
    argv = list(sys.argv[1:] if argv is None else argv)
    if len(argv) < 2 or argv[0] not in SITES or argv[1] not in MODES:
        print("usage: python scripts/niche_mailer.py <%s> <%s> [DIR]   (nothing is sent)" % ("|".join(SITES), "|".join(MODES)))
        return 2
    key, mode, rest = argv[0], argv[1], argv[2:]
    if mode == "sql":
        sys.stdout.write(sql_for(key)); return 0
    setup(key)
    if mode == "preview":
        out_dir = rest[0] if rest else M.env("PREVIEW_DIR", key + "_email_preview")
        rc = M.main(["preview", out_dir])
        return rc or check_preview(out_dir)
    M.say("%s email: tables %s, sender %s <%s>, the weekly edit on %s" % (S["name"], M.T["members"], M.FROM_NAME, M.FROM["automated"], WEEKDAYS[S["weekday"]]))
    if not M.PLUNK_KEY:
        M.say("::notice::%s_PLUNK_API_KEY is not set: %s email is not switched on yet, nothing is sent" % (key.upper(), S["name"]))
        M.gh_output("nokey", "1"); return 0
    if mode != "test":
        if not M.SVC:
            M.say("::error::missing settings: SUPABASE_SERVICE_KEY"); return 1
        try: miss = tables_ready()
        except M.SupaError as e:
            M.say("::error::Supabase did not answer as expected: %s" % M.hide(e)); return 1
        if miss:
            M.say("::warning::the table %s is not in Supabase yet: run scripts/%s_accounts.sql in the SQL editor. Nothing is sent until then." % (miss, key))
            M.gh_output("nosql", "1"); return 0
    rc = M.main([mode] + rest)
    if mode == "run" and rc == 0: purge_old()
    return rc


if __name__ == "__main__":
    sys.exit(main())
