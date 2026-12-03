# -*- coding: utf-8 -*-
"""
Archive Finds email (29 Nov 2026, owner: "make a complete email system and account system for archive finds").

The same engine as Puro Classico's (scripts/mailer.py: the send log written before each send, the re-run guard, the
warm-up cap, frequency caps, stop lines, suppression, sunset, delivery check), run on his own tables
(scripts/archive_accounts.sql: archive_members, archive_saves, archive_email_sends, archive_email_events,
archive_email_state) with his templates, his look (cream and bottle green, Playfair headings, the last words in italic)
and its links. Lu1s_10 since 3 Dec 2026 (TikTok @luis9_k; owner chose "USFans only, his code"): every find opens on
USFans with his code RUTSSN, the sign-up link is USFans' with his code, no Discord. Earlier on 3 Dec 2026 it was neutral
(Oopbuy with our code); until then Wishifinds: KakoBuy with his code wishi, his Discord. The agent follows ONLY_AGENT and
ARCHIVE_CODES in functions/_lib/archive.js. Run by .github/workflows/archive-email.yml every 15 minutes.

  python scripts/archive_mailer.py run          everything due now (W0 to new members, the welcome series W1 to W3,
                                                saved-find alerts, the weekly edit on Thursdays, win-back, sunset)
  python scripts/archive_mailer.py backfill     W0 for members of the last 14 days who got none (after a setup gap)
  python scripts/archive_mailer.py preview DIR  every template as HTML files (sample members, the real catalogue)
  python scripts/archive_mailer.py test         TEST_TEMPLATE to TEST_EMAIL only

Env (the workflow maps them): SUPABASE_SERVICE_KEY, UNSUB_SECRET, PLUNK_API_KEY (his Plunk project, the secret
ARCHIVE_PLUNK_API_KEY; without it the run says so and sends nothing), ARCHIVE_FROM (default hello@archive-finds.com:
his domain must be verified in that Plunk project), ARCHIVE_REPLY_TO (optional), FOOTER_ADDRESS.
His members' email choices (unsubscribe, the weekly edit) are his alone: an unsubscribe here never touches Puro
Classico's list and the other way round. The suppression list (bounces, spam reports) is shared on purpose.
"""
import hashlib, hmac, os, random, re, sys, urllib.parse

ARCH_SITE = "https://www.archive-finds.com"
os.environ["SITE_URL"] = ARCH_SITE          # mail_links: every tracked link goes through his host's /e/
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import mailer as M  # noqa: E402

PURO = "https://www.puroclassico.com"       # the catalogue data is read from here (his host rewrites JSON for his pages)


OOPBUY_CODE = "LHQC0OS8O"                     # our Oopbuy invite code (AGENT_REFS.oopbuy in index.html, REFS in site.js)
OOPBUY_SIGNUP = "https://oopbuy.com/register?inviteCode=" + OOPBUY_CODE
USFANS_CODE = "VKZFJG"                        # our USFans code (REFS.usfans in site.js); ARCHIVE_CODES swaps it for his
# The one agent of the site: its name, sign-up, item link and new-user offer (USFans: as his Beacons page names it,
# "3x 40% Off shipping"; no coupon amount, his Beacons and his TikTok bio give different ones, 3 Dec 2026).
AGENT_INFO = {
    "oopbuy": {"name": "Oopbuy", "signup": lambda c: "https://oopbuy.com/register?inviteCode=" + c,
               "item": lambda pl, iid, c: "https://oopbuy.com/product/%s/%s?inviteCode=%s" % (pl, iid, c),
               "head": 'Get up to <em style="font-style:italic;">¥3,500</em> in coupons', "short": "up to ¥3,500 in coupons",
               "subject": "Your ¥3,500 Oopbuy coupons are waiting"},
    "usfans": {"name": "USFans", "signup": lambda c: "https://www.usfans.com/register?ref=" + c,
               "item": lambda pl, iid, c: "https://www.usfans.com/product/%s/%s?ref=%s" % ({"weidian": 3, "taobao": 2, "1688": 1}[pl], iid, c),
               "head": 'Get <em style="font-style:italic;">40% off</em> shipping', "short": "40% off shipping 3 times plus new-user coupons",
               "subject": "Your USFans shipping discount is waiting"},
}


def _site_config():
    """The creator, Oopbuy code, sign-up link, coupon codes and Discord from functions/_lib/archive.js (CREATOR,
    ARCHIVE_CODES, AGENT_SIGNUP, COUPONS, LINKS), so the site and its emails always change together. The site and its
    email list are the owner's (29 Nov 2026): with CREATOR = null and the owner's own code there, the emails name no one."""
    t = M.local_text("functions/_lib/archive.js") or ""
    grab = lambda rx, d=None: (re.search(rx, t).group(1) if re.search(rx, t) else d)
    creator = None if re.search(r"export const CREATOR = null", t) else {
        "name": grab(r'export const CREATOR = \{[^}]*\bname: "([^"]+)"'), "url": grab(r'export const CREATOR = \{[^}]*\burl: "([^"]+)"'),
        "site": grab(r'export const CREATOR = \{[^}]*\bsite: "([^"]+)"')}
    agent = grab(r'export const ONLY_AGENT = "([a-z0-9]+)"', "oopbuy")
    agent = agent if agent in AGENT_INFO else "oopbuy"
    code = (grab(r'export const ARCHIVE_CODES = \{[^}]*\bVKZFJG:\s*"([^"]+)"', USFANS_CODE) if agent == "usfans" else OOPBUY_CODE)
    signup = AGENT_INFO[agent]["signup"](code)
    coupons = re.findall(r'\["([^"]+)",\s*"([^"]+)"\]', grab(r"export const COUPONS = (\[[^;]*\]);", "[]"))
    discord = grab(r'u: "(https://discord\.(?:com|gg)/[^"]+)"')
    return creator, agent, code, signup, coupons, discord


CREATOR, AGENT, CODE, SIGNUP, COUPONS, DISCORD = _site_config()
AG = AGENT_INFO[AGENT]; AGN = AG["name"]
WHO = CREATOR["name"] + "'s" if CREATOR and CREATOR.get("name") else ""      # "Wishi's", or nobody's
TIKTOK = CREATOR.get("url") if CREATOR else ""
SITE = (CREATOR or {}).get("site") or "Archive Finds"      # the site's name: "Wishifinds" (his, 29 Nov 2026), else Archive Finds
# the header wordmark: the last word in italic like his titles ("Archive <em>Finds</em>"), one word as it is ("Wishifinds")
WORDMARK = (lambda w: " ".join(w[:-1]) + ' <em style="font-style:italic;">' + w[-1] + "</em>" if len(w) > 1 else w[0])([x.replace("&", "&amp;") for x in SITE.split()])
WHOSE = lambda thing: ("%s %s" % (WHO, thing)) if WHO else "the " + thing      # "Wishi's codes" / "the codes"
EDITS = [("Old money outfits", "/old-money-outfits"), ("Quiet luxury", "/quiet-luxury"), ("2000s fashion", "/2000s-fashion"), ("Fashion wishlist", "/fashion-wishlist")]

# ---------------------------------------------------------------- the engine on his tables, senders and links
M.T.update(members="archive_members", saves="archive_saves", views=None, sends="archive_email_sends",
           events="archive_email_events", state="archive_email_state")
M.FROM = {"automated": M.env("ARCHIVE_FROM", "hello@archive-finds.com"), "news": M.env("ARCHIVE_FROM", "hello@archive-finds.com")}
M.FROM_NAME = SITE
M.REPLY_TO = M.env("ARCHIVE_REPLY_TO")
M.ALERTS_PARTNER_ONLY = False                # alerts on every find a member saved
M.DISCORD, M.SUBREDDIT = DISCORD or "", ""
M.GIVEAWAY_MAIL = False                      # Puro Classico's Christmas giveaway line stays out of this list's emails
M.ALLOW = re.compile(r"^(www\.)?archive-finds\.com$|^(www\.)?oopbuy\.com$|^(www\.)?usfans\.com$|^(www\.)?kakobuy\.com$|^ikako\.vip$|^(www\.)?discord\.(gg|com)$|^(www\.)?tiktok\.com$", re.I)
for _t, _c in (("w0", "welcome"), ("w0-late", "welcome"), ("w1", "ordering"), ("w2", "edit"), ("w3", "edit"),
               ("picks", "weekly"), ("alert", "saved"), ("wb1", "winback"), ("wb2", "winback")):
    M.TEMPLATES[_t]["campaign"] = _c
# Puro Classico's one-off emails never go to his members (2 Dec 2026): the best sellers email (mailer.stream_best, 1 to
# 22 Dec 2026) carries Puro Classico's header, codes and agent links, was never read for his list, and its oopbuy.com
# links are not in ALLOW above, so it would stop his run. No such email went out before this line.
M.stream_best = lambda *a, **k: None


def token(uid):
    """His unsubscribe links: their own key ("archive:" + member id), so a Puro Classico link never works on his list."""
    return hmac.new(M.env("UNSUB_SECRET").encode(), ("archive:" + str(uid)).encode(), hashlib.sha256).hexdigest()


M.token = token


def site_json(rel, default=None):
    """The data files from www.puroclassico.com (his host serves them rewritten for his pages), or this checkout's copy."""
    try:
        st, _, t = M.http(PURO + "/" + rel, headers={"User-Agent": M.UA, "Accept": "application/json"}, timeout=60)
        if st == 200: return M.json.loads(t)
    except Exception as e:
        M.say("%s not readable over HTTP (%s), reading the checkout's copy" % (rel, M.hide(e)[:80]))
    t = M.local_text(rel)
    try: return M.json.loads(t) if t else default
    except ValueError: return default


M.site_json = site_json


# ---------------------------------------------------------------- his finds: the friend's store first, then his style
def _arch_rule():
    """archiveKeep in functions/_lib/archive.js: the old money brands (content.js OLD_MONEY, linked ones too), his
    EXTRA brands and the soft title words. Read from those files, so the emails pick what his site shows first."""
    js = M.local_text("functions/_lib/archive.js") or ""
    m = re.search(r"const EXTRA = (\[[^\]]*\]);", js)
    try: extra = M.json.loads(m.group(1)) if m else []
    except ValueError: extra = []
    c = M.local_text("functions/_lib/content.js") or ""
    linked = re.search(r"export const OLD_MONEY = \{[\s\S]*?linked:\s*(\[[^\]]*\])", c)
    try: linked = M.json.loads(linked.group(1)) if linked else []
    except ValueError: linked = []
    brands = {M.sty_norm(b) for b in (M.old_money() or M._OLD) + linked + extra if b}
    soft = re.compile(r"\b(cable.?knit|cashmere|merino|quarter.?zip|oxford shirt|loafers?|penny|boat shoes?|knit polo|polo shirt|cardigan|chinos?|quilted|harrington|tweed|linen shirt|gilet|varsity|rugby)\b", re.I)
    return lambda p: bool(p) and (bool(p.get("ar")) or M.sty_norm(p.get("brand")) in brands or bool(soft.search(p.get("title") or "")))


class ArchCatalog(M.Catalog):
    """Puro Classico's catalogue (the same finds, swaps and QC photos), with `partners` (the pool every pick comes from)
    set to his finds: the friend's store finds in his style, then the Archive imports and the old money and 2000s brands."""

    def __init__(self):
        super().__init__()
        mine = _arch_rule()
        ok = [i for i, p in self.p.items() if p.get("img") and i not in self.sold_out and mine(p)]
        self.partners = sorted(ok, key=lambda i: (not self.p[i].get("_rec"), -self.pop(i)))
        M.say("his pool: %d finds in his style (%d from the friend's store)" % (len(ok), sum(1 for i in ok if self.p[i].get("_rec"))))


M.Catalog = ArchCatalog
_taste = M.taste_weight


def taste_weight(cat, m, pid):
    """Puro's fit score, with the friend's store finds and the Archive imports a little ahead (they lead on his site)."""
    p = cat.p[pid]
    return _taste(cat, m, pid) * (1.5 if p.get("_rec") else 1.25 if p.get("ar") else 1.0)


M.taste_weight = taste_weight

ORIG = {"weidian": "https://weidian.com/item.html?itemID=%s", "taobao": "https://item.taobao.com/item.htm?id=%s", "1688": "https://detail.1688.com/offer/%s.html"}


_IMG = {}


def email_img(pid, src, upload):
    """mailer.email_img on his cream (the card's well) instead of Puro Classico's grey: email/af/<id>.jpg in storage."""
    if pid in _IMG: return _IMG[pid]
    path = "email/af/%s.jpg" % re.sub(r"[^A-Za-z0-9_-]", "", str(pid))
    public = M.SUPA_URL + "/storage/v1/object/public/products/" + path
    out = src
    try:
        st, _, _ = M.http(public, "HEAD", headers={"User-Agent": M.UA}, timeout=15)
        if st == 200: out = public
        elif upload and M.SVC and src:
            from PIL import Image
            raw = M.urllib.request.urlopen(M.urllib.request.Request(src, headers={"User-Agent": "Mozilla/5.0 ArchiveFindsMail/1.0"}), timeout=30).read()
            im = Image.open(M.io.BytesIO(raw)); im.load(); im = im.convert("RGBA")
            box = im.getbbox()
            if box: im = im.crop(box)
            side = int(max(im.size) * 1.12)
            canvas = Image.new("RGB", (side, side), (255, 251, 242))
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


M.email_img = email_img


def kako(cat, pid):
    """The find on the site's one agent with its code (USFans with his code since 3 Dec 2026; Oopbuy with ours before, KakoBuy
    with Wishi's before that): the friend's store listing for a swapped find, else the find's own listing."""
    p = cat.p[pid]; s = cat.swaps.get(pid)
    plat, iid = (s[0], s[1]) if s else (p.get("platform"), p.get("itemId") or pid)
    plat = str(plat or "").lower()
    if not ORIG.get(plat): return ARCH_SITE + "/product/" + urllib.parse.quote(pid)
    return AG["item"](plat, urllib.parse.quote(str(iid)), CODE)


# ---------------------------------------------------------------- his look
# Cream page, bottle green ink and buttons, Playfair headings (Georgia where the font cannot load), Inter text; his
# site's own dark green and cream when the reader's mail app is in dark mode.
BG, WELL, INK, MUT, LINE, BTN, BTN_FG, GOLD = "#F6EEDF", "#FFFBF2", "#052419", "#56655C", "#E4D6BC", "#052419", "#F1DFC1", "#8A7A5C"
SERIF = "'Playfair Display',Georgia,'Times New Roman',serif"
SANS = M.FONT
MONO = M.MONO
DARK = [(".af-bg", "background:#052419!important;background-color:#052419!important"),
        (".af-well", "background:#0A2E21!important;background-color:#0A2E21!important"),
        (".af-ink", "color:#F1DFC1!important"), (".af-mut", "color:#B9AB8F!important"), (".af-gold", "color:#CBB78F!important"),
        (".af-line", "background:#0F3628!important;background-color:#0F3628!important"),
        (".af-btn", "background:#F1DFC1!important;background-color:#F1DFC1!important"), (".af-btn-a", "color:#052419!important"),
        (".af-out", "border-color:#3A5A4B!important;background:transparent!important"), (".af-circ", "border-color:#B9AB8F!important"), (".af-code", "background:#0F3628!important;border-color:#3A5A4B!important")]
esc = M.esc


def em_last(text, n=None):
    """The title with its last words in italic, as on his site ("Welcome to the <em>archive</em>")."""
    w = str(text).split()
    if len(w) < 2: return esc(text)
    n = n or (2 if len(w) >= 4 else 1)
    return esc(" ".join(w[:-n])) + ' <em style="font-style:italic;">' + esc(" ".join(w[-n:])) + "</em>"


def h1(html_text):
    return ('<h1 class="af-ink" style="margin:0 0 16px;font-family:%s;font-size:32px;line-height:38px;font-weight:600;color:%s;text-align:left;">%s</h1>'
            % (SERIF, INK, html_text))


def h2(html_text):
    return ('<h2 class="af-ink" style="margin:0 0 10px;font-family:%s;font-size:22px;line-height:28px;font-weight:600;color:%s;">%s</h2>'
            % (SERIF, INK, html_text))


def p_(text, size=16, mb=20, color=None, cls="af-ink"):
    return ('<p class="%s" style="margin:0 0 %dpx;font-family:%s;font-size:%dpx;line-height:%dpx;color:%s;">%s</p>'
            % (cls, mb, SANS, size, int(size * 1.55), color or INK, text))


def small(text, mt=16):
    return ('<p class="af-mut" style="margin:%dpx 0 0;font-family:%s;font-size:13px;line-height:20px;color:%s;">%s</p>' % (mt, SANS, MUT, text))


def sp(px): return M.sp(px)


def btn(href, label, kind="primary"):
    if kind == "primary":
        cell = ('<td class="af-btn" align="center" bgcolor="%s" style="border-radius:3px;background:%s;">'
                '<a class="af-btn-a" href="%s" style="display:inline-block;padding:15px 28px;font-family:%s;font-size:15px;line-height:18px;'
                'font-weight:600;letter-spacing:.02em;color:%s;text-decoration:none;border-radius:3px;">%s</a></td>') % (BTN, BTN, esc(href), SANS, BTN_FG, esc(label))
    else:
        cell = ('<td class="af-out" align="center" style="border-radius:3px;border:1px solid %s;">'
                '<a class="af-ink" href="%s" style="display:inline-block;padding:14px 26px;font-family:%s;font-size:15px;line-height:18px;'
                'font-weight:600;color:%s;text-decoration:none;">%s</a></td>') % (INK, esc(href), SANS, INK, esc(label))
    return '<table role="presentation" cellpadding="0" cellspacing="0" style="margin:0;"><tr>%s</tr></table>' % cell


def well(inner):
    return ('<table role="presentation" width="100%%" cellpadding="0" cellspacing="0" style="margin:0 0 24px;"><tr>'
            '<td class="af-well" bgcolor="%s" style="padding:24px 22px 26px;background:%s;border:1px solid %s;border-radius:3px;">%s</td></tr></table>'
            % (WELL, WELL, LINE, inner))


def codes_html():
    cells = "".join(
        '<td class="af-code" width="48%%" style="width:48%%;padding:14px 12px;border:1px dashed %s;border-radius:3px;background:%s;">'
        '<div class="af-ink" style="font-family:%s;font-size:18px;line-height:22px;font-weight:700;color:%s;letter-spacing:.04em;">%s</div>'
        '<div class="af-mut" style="margin-top:3px;font-family:%s;font-size:13px;line-height:18px;color:%s;">%s</div></td>%s'
        % (GOLD, BG, MONO, INK, esc(c), SANS, MUT, esc(d), '<td width="10" style="width:10px;font-size:0;">&nbsp;</td>' if i == 0 else "")
        for i, (c, d) in enumerate(COUPONS))
    return '<table role="presentation" width="100%%" cellpadding="0" cellspacing="0"><tr>%s</tr></table>' % cells


def steps_html(steps):
    rows = ""
    for i, (t, d) in enumerate(steps, 1):
        rows += ('<tr><td valign="top" width="36" style="width:36px;padding:0 0 16px;">'
                 '<div class="af-ink af-circ" style="width:26px;height:26px;border:1px solid %s;border-radius:50%%;font-family:%s;font-size:14px;line-height:26px;'
                 'text-align:center;font-style:italic;color:%s;">%d</div></td>'
                 '<td valign="top" style="padding:2px 0 16px;"><div class="af-ink" style="font-family:%s;font-size:15px;line-height:21px;font-weight:600;color:%s;">%s</div>'
                 '<div class="af-mut" style="margin-top:2px;font-family:%s;font-size:14px;line-height:21px;color:%s;">%s</div></td></tr>'
                 % (INK, SERIF, INK, i, SANS, INK, t, SANS, MUT, d))
    return '<table role="presentation" width="100%" cellpadding="0" cellspacing="0">' + rows + '</table>'


def card(ctx, cat, n, pid, note=""):
    p = cat.p[pid]
    page = ctx.link("card-%d" % n, ARCH_SITE + "/product/" + urllib.parse.quote(pid))
    buy = ctx.link("card-%d-buy" % n, kako(cat, pid))
    img = ctx.img(pid, p.get("img")) if p.get("img") else ""
    title = esc(p.get("title") or "")
    qc = cat.qc(pid)
    pic = ('<a href="%s" style="display:block;text-decoration:none;"><img src="%s" width="232" height="232" alt="%s" '
           'style="display:block;width:100%%;max-width:232px;height:auto;margin:0 auto;border:0;outline:none;"></a>' % (esc(page), esc(img), title)) if img else "&nbsp;"
    note = ('<div class="af-ink" style="margin:0 0 4px;font-family:%s;font-size:13px;line-height:17px;font-weight:700;color:%s;">%s</div>' % (SANS, INK, note)) if note else ""
    qline = (' <span class="af-mut" style="font-family:%s;font-size:12px;color:%s;font-weight:400;">&middot; %d QC photo%s</span>' % (SANS, MUT, qc, "" if qc == 1 else "s")) if qc else ""
    return ('<td class="af-col" width="50%%" valign="top" style="width:50%%;padding:0 8px 26px;vertical-align:top;">'
            '<table role="presentation" width="100%%" cellpadding="0" cellspacing="0">'
            '<tr><td class="af-well" bgcolor="%s" style="padding:12px;background:%s;border:1px solid %s;border-radius:3px;">%s</td></tr>'
            '<tr><td style="padding:12px 2px 0;">%s'
            '<div class="af-gold" style="font-family:%s;font-size:11px;line-height:15px;font-weight:600;letter-spacing:.12em;text-transform:uppercase;color:%s;">%s</div>'
            '<a href="%s" class="af-ink" style="display:block;height:40px;overflow:hidden;margin-top:4px;font-family:%s;font-size:15px;line-height:20px;font-weight:600;color:%s;text-decoration:none;">%s</a>'
            '<div class="af-ink" style="margin-top:6px;font-family:%s;font-size:17px;line-height:22px;font-weight:600;color:%s;">%s%s</div>'
            '<table role="presentation" width="100%%" cellpadding="0" cellspacing="0" style="margin-top:10px;"><tr>'
            '<td class="af-out" align="center" style="border:1px solid %s;border-radius:3px;"><a class="af-ink" href="%s" style="display:block;padding:9px 0;'
            'font-family:%s;font-size:12px;line-height:16px;font-weight:600;letter-spacing:.12em;text-transform:uppercase;color:%s;text-decoration:none;">Buy</a></td>'
            '</tr></table></td></tr></table></td>') % (WELL, WELL, LINE, pic, note, SANS, GOLD, esc(p.get("brand") or ""), esc(page), SERIF, INK, title,
                                                      SERIF, INK, M.usd(p.get("usd")), qline, INK, esc(buy), SANS, INK)


def grid(ctx, cat, pids, start=1, notes=None):
    rows = ""
    for i in range(0, len(pids), 2):
        pair = pids[i:i + 2]
        cells = [card(ctx, cat, start + i + k, pid, (notes or {}).get(pid, "")) for k, pid in enumerate(pair)]
        cells[0] = cells[0].replace("padding:0 8px 26px;", "padding:0 8px 26px 0;", 1)
        if len(cells) > 1: cells[1] = cells[1].replace("padding:0 8px 26px;", "padding:0 0 26px 8px;", 1)
        if len(pair) == 1: cells.append('<td class="af-col" width="50%" style="width:50%;"></td>')
        rows += "<tr>%s</tr>" % "".join(cells)
    return '<table role="presentation" width="100%" cellpadding="0" cellspacing="0">' + rows + '</table>'


# (not in the emails any more, owner 29 Nov 2026: "i dont like these links i would rather just make it go to /spreadsheet")
def edits_line(ctx):
    links = " &middot; ".join('<a class="af-ink" href="%s" style="color:%s;text-decoration:underline;">%s</a>'
                              % (esc(ctx.page("edit-%d" % i, u)), INK, esc(t)) for i, (t, u) in enumerate(EDITS, 1))
    return small("Browse the edits: " + links, 20)


WHY_NEW = "You get this email because you just joined %s."
WHY_ALL = "You get this email because you joined %s and asked for the weekly edit."
WHY_SAVED = "You get this email because you saved finds at %s and asked for emails."
CSS = ("body{margin:0!important;padding:0!important;-webkit-text-size-adjust:100%;-ms-text-size-adjust:100%}a{text-decoration:none}"
       "@media only screen and (max-width:520px){.af-pad{padding-left:20px!important;padding-right:20px!important}"
       "h1{font-size:28px!important;line-height:34px!important}.af-col{display:block!important;width:100%!important;padding:0 0 24px!important}}"
       "@media (prefers-color-scheme:dark){__DARK__}")


def wrap(ctx, inner, pre_text, why):
    dark = "".join("%s{%s}" % (s, r) for s, r in DARK)
    ogsc = "".join("[data-ogsc] %s{%s}" % (s, r) for s, r in DARK) + "[data-ogsb] .af-bg{background:#052419!important}[data-ogsb] .af-well{background:#0A2E21!important}"
    hidden = ('<div style="display:none;max-height:0;max-width:0;overflow:hidden;opacity:0;mso-hide:all;font-size:1px;line-height:1px;color:%s;">%s%s</div>'
              % (BG, esc(pre_text), "&#8199;&#65279;&#847; " * 60)) if pre_text else ""
    home, browse = esc(ctx.page("header", "/")), esc(ctx.page("header-browse", "/spreadsheet"))
    fl = '<a href="%s" class="af-mut" style="color:%s;text-decoration:underline;">%s</a>'
    p = '<p class="af-mut" style="margin:%s;font-family:%s;font-size:12px;line-height:19px;color:%s;text-align:center;">%s</p>'
    sl = '<a class="af-ink" href="%s" style="color:%s;font-weight:600;text-decoration:underline;">%s</a>'
    bits = ([("Fit inspo on " + sl % (esc(ctx.link("footer-tiktok", TIKTOK)), INK, "TikTok"))] if TIKTOK else []) + \
           ([("finds and QC help on " + sl % (esc(ctx.link("footer-discord", DISCORD)), INK, "Discord"))] if DISCORD else [])
    social = ('<p class="af-ink" style="margin:22px 0 0;font-family:%s;font-size:13px;line-height:20px;color:%s;text-align:center;">%s.</p>'
              % (SANS, INK, ", ".join(bits)[:1].upper() + ", ".join(bits)[1:])) if bits else ""
    footer = (social + p % ("14px 0 6px", SANS, MUT, (why % (fl % (esc(ctx.page("footer-site", "/")), MUT, "archive-finds.com")))
                            + " Links to " + AGN + " are affiliate links: we may earn a commission at no extra cost to you.")
              + p % ("0 0 6px", SANS, MUT, fl % (esc(ctx.unsub()), MUT, "Unsubscribe"))
              + (p % ("0 0 6px", SANS, MUT, esc(M.FOOTER_ADDRESS)) if M.FOOTER_ADDRESS else "")
              + p % ("0", SANS, MUT, "&copy; " + esc(SITE)))
    return ("""<!DOCTYPE html><html lang="en" xmlns="http://www.w3.org/1999/xhtml" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="X-UA-Compatible" content="IE=edge">
<meta name="color-scheme" content="light dark"><meta name="supported-color-schemes" content="light dark"><meta name="x-apple-disable-message-reformatting">
<title>""" + esc(SITE) + """</title>
<link href="https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,600;1,600&amp;display=swap" rel="stylesheet">
<!--[if mso]><noscript><xml><o:OfficeDocumentSettings><o:PixelsPerInch>96</o:PixelsPerInch></o:OfficeDocumentSettings></xml></noscript><style>table,td,h1,h2,p,a,div{font-family:Georgia,serif!important}</style><![endif]-->
<style>%s</style><style>%s</style></head>
<body class="af-bg" style="margin:0;padding:0;background:%s;">%s
<table role="presentation" class="af-bg" width="100%%" cellpadding="0" cellspacing="0" bgcolor="%s" style="background:%s;margin:0;padding:0;">
<tr><td align="center" style="padding:0;">
<!--[if mso]><table role="presentation" width="600" cellpadding="0" cellspacing="0" align="center"><tr><td><![endif]-->
<table role="presentation" width="100%%" cellpadding="0" cellspacing="0" style="max-width:600px;margin:0 auto;">
<tr><td class="af-pad" style="padding:28px 32px 20px;">
<table role="presentation" width="100%%" cellpadding="0" cellspacing="0"><tr>
<td align="left"><a href="%s" class="af-ink" style="font-family:%s;font-size:22px;line-height:26px;font-weight:600;color:%s;text-decoration:none;">""" + WORDMARK + """</a></td>
<td align="right"><a href="%s" class="af-mut" style="font-family:%s;font-size:13px;line-height:26px;font-weight:600;letter-spacing:.1em;text-transform:uppercase;color:%s;text-decoration:none;">The sheet</a></td>
</tr></table></td></tr>
<tr><td class="af-pad" style="padding:0 32px;"><table role="presentation" width="100%%" cellpadding="0" cellspacing="0"><tr><td class="af-line" height="1" style="height:1px;line-height:1px;font-size:1px;background:%s;">&nbsp;</td></tr></table></td></tr>
<tr><td class="af-pad" style="padding:36px 32px 8px;">%s</td></tr>
<tr><td class="af-pad" style="padding:20px 32px 40px;">
<table role="presentation" width="100%%" cellpadding="0" cellspacing="0"><tr><td class="af-line" height="1" style="height:1px;line-height:1px;font-size:1px;background:%s;">&nbsp;</td></tr></table>
%s
</td></tr>
</table>
<!--[if mso]></td></tr></table><![endif]-->
</td></tr></table></body></html>""") % (CSS.replace("__DARK__", dark), ogsc, BG, hidden, BG, BG, home, SERIF, INK, browse, SANS, MUT, LINE, inner, LINE, footer)


def mail(ctx, subject, inner, pre, why, items=(), variant=None):
    return M.Mail(subject, wrap(ctx, inner, pre, why), pre, items, variant)


# ---------------------------------------------------------------- templates
def signup_block(ctx, key="coupon"):
    return well(h2(AG["head"])
                + p_("New %s accounts made through %s get %s. It takes a minute." % (AGN, WHOSE("link"), AG["short"]), 15, 18, MUT, "af-mut")
                + btn(ctx.link(key, SIGNUP), "Sign up to " + AGN))


def codes_block():
    if not COUPONS: return ""
    return well(h2((esc(WHO) + " " if WHO else "The ") + "<em style=\"font-style:italic;\">codes</em>") + p_("Save these for your %s orders:" % AGN, 15, 14, MUT, "af-mut") + codes_html())


def how_block():
    return steps_html([("Tap Buy on any find", "It opens on %s with the item ready, through %s." % (AGN, WHOSE("link"))),
                       ("Pick your size and pay", "You pay for the item and the trip to %s's warehouse in China." % AGN),
                       ("Check the QC photos, then ship", AGN + " photographs your item before it ships. Put a few finds in one parcel to save on shipping.")])


def render_w0(ctx, m, cat, arm="a"):
    inner = (h1('Welcome to the <em style="font-style:italic;">archive</em>')
             + p_("Thanks for joining %s. Here is everything for your first order: the %s sign-up with %s." % (esc(SITE), AGN, AG["short"]), 16, 26)
             + signup_block(ctx) + codes_block()
             + h2("How it <em style=\"font-style:italic;\">works</em>") + sp(6) + how_block())
    items = []
    if arm == "b" and cat is not None:
        items = M.pick_finds(cat, m, 2, random.Random(m.id + "w0"))
        if items: inner += sp(8) + h2("Start <em style=\"font-style:italic;\">here</em>") + p_("Two of the most wanted finds right now.", 15, 18, MUT, "af-mut") + grid(ctx, cat, items)
    inner += sp(8) + btn(ctx.page("browse", "/spreadsheet"), "Browse the finds")
    inner += small("Save any find with the star: we email you when its price drops, it is back in stock or new QC photos arrive.", 20)
    return mail(ctx, AG["subject"], inner, "Sign up through %s and the welcome offer lands in your account" % WHOSE("link"), WHY_NEW, items, "w0-row:%s" % arm)


def render_w0_late(ctx, m, cat):
    inner = (h1("Sorry, this is <em style=\"font-style:italic;\">late</em>")
             + p_("You joined %s a little while ago and our welcome email did not go out on time. Here it is: the %s sign-up with %s." % (esc(SITE), AGN, AG["short"]), 16, 26)
             + signup_block(ctx) + codes_block() + h2("How it <em style=\"font-style:italic;\">works</em>") + sp(6) + how_block()
             + sp(8) + btn(ctx.page("browse", "/spreadsheet"), "Browse the finds"))
    return mail(ctx, "Sorry, your welcome is late", inner, "Your %s sign-up and how ordering works" % AGN, WHY_NEW)


def render_w1(ctx, m, cat):
    steps = steps_html([
        ("Make your %s account" % AGN, "Through %s, so the welcome offer (%s) lands in your account." % (WHOSE("link"), AG["short"])),
        ("Tap Buy on a find", "The listing opens on %s, ready to order. No links to copy." % AGN),
        ("Pick size and colour, then pay", "You pay for the item and delivery to %s's warehouse. Check the size chart on the listing." % AGN),
        ("Check the QC photos", AGN + " photographs your item at the warehouse. Look at the logo, stitching and shape before you ship."),
        ("Ship it home", "Put a few finds in one parcel, pick a shipping line and use a shipping coupon. Most parcels arrive in one to three weeks.")])
    inner = (h1("Your first order, <em style=\"font-style:italic;\">step by step</em>")
             + p_("Ordering through an agent sounds harder than it is. The first time takes about ten minutes.", 16, 28)
             + steps + sp(4) + btn(ctx.link("coupon", SIGNUP), "Sign up to " + AGN) + sp(24)
             + codes_block() + btn(ctx.page("browse", "/spreadsheet"), "Find your first piece", "outline"))
    return mail(ctx, "How to order your first find", inner, "Five steps, about ten minutes the first time", WHY_NEW)


def render_w2(ctx, m, cat):
    rnd = random.Random(m.id + "w2")
    pool = [i for i in cat.partners if M.style_match(cat.p[i], "old")] or cat.partners
    picks = M.pick_finds(cat, m, 6, rnd, pool=pool)
    if len(picks) < 4: picks = M.pick_finds(cat, m, 6, rnd)
    inner = (h1("The old money <em style=\"font-style:italic;\">edit</em>")
             + p_("Cable knits, polos, loafers and quilted jackets in navy, cream and camel: the quiet, inherited look. Six pieces to start with, the ones with QC photos first.", 16, 28)
             + grid(ctx, cat, picks) + sp(4) + btn(ctx.page("edit", "/old-money-outfits"), "See the whole edit"))
    return mail(ctx, "Six old money pieces to start with", inner, "Cable knits, polos and loafers, with QC photos", WHY_NEW, picks)


def render_w3(ctx, m, cat, picks):
    inner = (h1("Picked for <em style=\"font-style:italic;\">you</em>")
             + p_("Six finds from the archive, matched to what you saved and the styles you like. Tap Buy and the find opens on %s with %s." % (AGN, WHOSE("link")), 16, 28)
             + grid(ctx, cat, picks) + sp(4) + btn(ctx.page("browse", "/spreadsheet"), "Browse the finds")
             + small("From now on you get the weekly edit on Thursdays, plus a note when a find you saved drops in price, is back in stock or gets new QC photos. One email a day at most.", 20)
            )
    return mail(ctx, "Picked for you from the archive", inner, "Six finds matched to your saves and style", WHY_NEW, picks)


def picks_subject(cat, picks, arm):
    if arm == "a": return "This week's edit"
    brands = M.subject_brands(cat, picks)
    if len(brands) >= 2:
        s = "%d picks: %s, %s and more" % (len(picks), brands[0], brands[1])
        if len(s) <= 45: return s
    return "%d new picks from the archive" % len(picks)


M.picks_subject = picks_subject


def render_picks(ctx, m, cat, picks, arm="a"):
    if len(picks) < 4: return None
    k = sum(1 for i in picks if cat.qc(i))
    pre = ("All %d come with real QC photos" % len(picks)) if k == len(picks) else ("New old money and 2000s finds, %d with QC photos" % k if k else "New old money and 2000s finds")
    inner = (h1("This week's <em style=\"font-style:italic;\">edit</em>")
             + p_("%d finds from the archive this week, picked for your saves and style.%s" % (len(picks), " The ones with QC photos come first." if k else ""), 16, 28)
             + grid(ctx, cat, picks) + sp(4) + btn(ctx.page("new", "/new"), "See every new find") + sp(12)
             + btn(ctx.page("browse", "/spreadsheet"), "Browse the sheet", "outline")
             + small("Save any find with the star: we email you when its price drops, it is back in stock or new QC photos arrive.", 16))
    return mail(ctx, picks_subject(cat, picks, arm), inner, pre, WHY_ALL, picks, "picks-subject:%s" % arm)


def render_alert(ctx, m, cat, changes, more):
    pids = [c["id"] for c in changes]
    notes = {c["id"]: esc(M.change_note(c)) for c in changes}
    if len(changes) == 1:
        c = changes[0]; b = M.subject_brand(cat.p.get(c["id"]))
        if b:
            subj = {"price": "Your %s save dropped to %s" % (b, M.usd(c.get("new"))), "stock": "Your %s save is back in stock" % b,
                    "qc": "New QC photos of your %s save" % b}[c["type"]]
        else:
            subj = {"price": "A find you saved dropped to %s" % M.usd(c.get("new")), "stock": "A find you saved is back",
                    "qc": "New QC photos of a find you saved"}[c["type"]]
        title = {"price": "A saved find dropped in <em style=\"font-style:italic;\">price</em>", "stock": "Back in <em style=\"font-style:italic;\">stock</em>",
                 "qc": "New QC <em style=\"font-style:italic;\">photos</em>"}[c["type"]]
        pre = {"price": "Now %s, was %s. One tap to %s." % (M.usd(c.get("new")), M.usd(c.get("old")), AGN),
               "stock": "It is back in stock, one tap to %s." % AGN, "qc": "%s to check before you buy." % M.change_note(c)}[c["type"]]
        intro = "You saved this find. Here is what changed, and a few like it."
    else:
        subj = "%d updates on your saved finds" % len(changes)
        brands = M.subject_brands(cat, pids)
        if len(brands) >= 2:
            s2 = "%d updates: %s, %s and more" % (len(changes), brands[0], brands[1])
            if len(s2) <= 50: subj = s2
        title = "News on your <em style=\"font-style:italic;\">saves</em>"
        pre = ""
        for c in changes:
            nxt = (pre + "; " if pre else "") + M.change_note(c)
            if len(nxt) > 48: break
            pre = nxt
        pre = (pre or "Price drops, restocks and QC photos") + "."
        intro = "You saved these finds. Here is what changed since your last note, and a few like them."
    inner = h1(title) + p_(intro, 16, 28) + grid(ctx, cat, pids, 1, notes)
    if more:
        inner += h2("More like <em style=\"font-style:italic;\">this</em>") + sp(6) + grid(ctx, cat, more, len(pids) + 1)
    inner += sp(4) + btn(ctx.page("saved", "/?saved=1"), "See your saved finds")
    return mail(ctx, subj, inner, pre, WHY_SAVED, pids + list(more))


def render_wb1(ctx, m, cat, n_new, picks):
    head = ("%s new finds since your <em style=\"font-style:italic;\">visit</em>" % "{:,}".format(n_new)) if n_new >= 10 else "New in the <em style=\"font-style:italic;\">archive</em>"
    subj = ("%s new finds since your visit" % "{:,}".format(n_new)) if n_new >= 10 else "New in the archive since your visit"
    inner = (h1(head) + p_("The archive has grown since you last stopped by. Here are some of the most wanted new pieces, with QC photos where we have them.", 16, 28)
             + (grid(ctx, cat, picks) + sp(4) if picks else "") + btn(ctx.page("browse", "/spreadsheet"), "Browse the finds"))
    return mail(ctx, subj, inner, "The most wanted new pieces, one tap away", WHY_ALL, picks)


def render_wb2(ctx, m, cat):
    inner = (h1("Keep getting the weekly <em style=\"font-style:italic;\">edit</em>?")
             + p_("It has been a while since your last visit. If you still want the weekly edit, stop by once and we keep sending it. No hard feelings either way.", 16, 26)
             + btn(ctx.page("keep", "/spreadsheet"), "Yes, take me to the finds") + sp(12) + btn(ctx.unsub(), "No, stop all emails", "outline")
             + small("If you don't stop by, we stop sending in a few weeks. Your account and your saved finds stay.", 22))
    return mail(ctx, "Keep getting the weekly edit?", inner, "Visit once to keep it, or unsubscribe", WHY_ALL)


for _n in ("render_w0", "render_w0_late", "render_w1", "render_w2", "render_w3", "render_picks", "render_alert", "render_wb1", "render_wb2"):
    setattr(M, _n, globals()[_n])

M.VARIANTS = [
    ("w0-a", "w0", {"arm": "a"}), ("w0-b", "w0", {"arm": "b", "style": "old"}), ("w0-late", "w0-late", {}),
    ("w1", "w1", {}), ("w2", "w2", {}), ("w3", "w3", {"style": "old", "taste": True}),
    ("picks-a", "picks", {"arm": "a", "taste": True}), ("picks-b", "picks", {"arm": "b", "taste": True, "style": "old"}),
    ("alert", "alert", {"changes": "mixed"}), ("alert-drop", "alert", {"changes": "drop"}),
    ("wb1", "wb1", {"taste": True}), ("wb2", "wb2", {}),
]


def main(argv=None):
    argv = list(sys.argv[1:] if argv is None else argv)
    if argv and argv[0] == "preview" and len(argv) == 1: argv.append("archive_email_preview")
    if argv and argv[0] == "run":
        M.say(SITE + " email: tables %s, sender %s <%s>" % (M.T["members"], M.FROM_NAME, M.FROM["automated"]))
    return M.main(argv)


if __name__ == "__main__":
    sys.exit(main())
