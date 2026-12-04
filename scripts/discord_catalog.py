# -*- coding: utf-8 -*-
"""The Catalogue on Discord: the best 2,000 finds of the site, one forum per category, one post per find (3 Dec 2026).

Owner, 3 Dec 2026 (the new Discord server, "the best products in it in a structured way"): he chose "Best 2,000, his
first", "Forum per category" and "every night".

  Forums    a category "Catalogue" with one forum per group of the site's categories (FORUMS: Pants and Shorts share one,
            Headwear and Toys go with Accessories, a category the table does not know too). Members read, react and use
            the tags; only the bot posts (@everyone may not create posts or reply). List layout (owner, 4 Dec 2026: "quite
            compact and not take up alot of the space in the overview"), a star as the default
            reaction, a short guideline. Tags (Discord allows 20 a forum): "Store pick", the site's subcategories
            (functions/_lib/subcats.js, from the item types of weights.js), the other categories a forum holds, then the
            forum's most common brands. A post gets 1 to 3 of them.
  Finds     drops_common.pool() (every find a visitor can see: not hidden, dead, closed or a duplicate, a clean cut-out
            photo, a believable price), then the homepage rows' bar (pages.js btOk and btStrong: photo quality, a price
            within a quarter and five times the category's median, QC photos and real views). The partner store's finds
            (his store and every swapped find) come first, the strong ones first among them; other finds only when they
            pass the full bar. One find per model (drops_common.model) and per listing (finds swapped to one listing).
  Posts     "Brand Model, $price" as the post's name; an embed with the find's photo on the site's light card (Supabase
            products/discord/<id>-<photo hash>.jpg, made once per photo; the site's own photo without SUPABASE_SERVICE_KEY),
            the price in USD and CNY as the site shows it (a swapped find at his price), brand and subcategory, the QC photo
            count the site shows (data/qc_counts.json, as site.js loadQcN: CLAUDE.md "QC numbers"), and a "View and buy"
            button to the find's page with utm_source=discord-catalog. A shop's photo address is never posted.
  Nightly   new finds are posted, a post whose name, price, photo or tags changed is edited, and the post of a find the
            site hides, or that fell well out of the 2,000 (rank over 2,000 + SLACK), is deleted. New posts and edits are
            capped per run (--limit, default 400), and the run keeps the server's open threads under ACTIVE_CAP: Discord
            allows about 1,000 open threads a server, so the run closes (archives) its posts once more than KEEP_OPEN of
            them are open, and the rest close themselves after an hour. A closed post stays in the forum and readable,
            its button keeps working.

State: data/discord_catalog.json {"forums": {forum key: channel id}, "posts": {find id: [thread id, message id, hash,
forum key]}}, saved every 25 calls and committed back by .github/workflows/discord-catalog.yml.

Forums exist only in Community servers: without Community the run stops with "Turn on Community: Server Settings,
Enable Community". The nightly run (--nightly) does nothing until the first apply by hand made the forums.

The words (forum names, guidelines, tags, the button) are drafts: the owner reads them before the first apply.
  python scripts/discord_catalog.py --selftest           the logic against made-up finds, no network
  python scripts/discord_catalog.py --dry                 forums, tags, counts and the first 20 posts, no network
  python scripts/discord_catalog.py plan|apply [--limit N] [--nightly]
"""
import collections, hashlib, json, os, re, sys, time, urllib.parse, urllib.request
from datetime import datetime, timezone

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import discord_common as C  # noqa: E402

STATE = "data/discord_catalog.json"
N_BEST, SLACK, ACTIVE_CAP, KEEP_OPEN, MIN_BRAND_TAG = 2000, 100, 800, 200, 3
USD_RATE = 0.14   # functions/_lib/site.js USD_RATE
TOP_VIEWS = 5     # functions/_lib/pages.js TOP_VIEWS
CATEGORY = "Catalogue"
STAR = "⭐"
# key, the forum's name, the site's categories in it (the first names the forum), the words of its guideline
FORUMS = [
    ("tops", "👕・tops", ["Tops"], "tops"),
    ("outerwear", "🧥・outerwear", ["Outerwear"], "jackets and coats"),
    ("shoes", "👟・shoes", ["Shoes"], "shoes"),
    ("bottoms", "👖・pants-and-shorts", ["Pants", "Shorts"], "pants and shorts"),
    ("bags", "👜・bags", ["Bags"], "bags"),
    ("accessories", "💍・accessories", ["Accessories", "Headwear", "Toys"], "accessories, caps and more"),
]
FALLBACK = "accessories"   # a category the table does not know
CAT_TAG = {"Shorts": "Shorts", "Pants": "Pants", "Headwear": "Caps and hats", "Toys": "Toys"}   # the other categories of a forum, as tags
SHORT = {"Sweaters and cardigans": "Sweaters, cardigans"}   # tag names are at most 20 characters
STORE, OTHER = "Store pick", "Other"
BUTTON = "View and buy"
GUIDE = ("The best {what} on puroclassico.com, one post per find: the photo, the price and the QC photos the site has. "
         "Tap View and buy to open the find, its QC photos and every agent. Pick a tag above to filter. "
         "Updated every night.{help}")
SHOP_HOST = re.compile(r"geilicdn|weidian|taobao|tmall|alicdn|1688\.com|yupoo", re.I)   # shop photo hosts: never posted
SUPA = "https://uptpghuduqjqmrxwatbm.supabase.co"
KEY = os.environ.get("SUPABASE_SERVICE_KEY", "").strip()


# ---------------------------------------------------------------- the site's tables, read from its own files
def _js_json(rel, begin, end):
    s = open(os.path.join(C.ROOT, rel), encoding="utf-8").read()
    js = s[s.index(begin):s.index(end)]
    return json.loads(js[js.index("{"):js.rindex("}") + 1])


_WT = _SUB = None


def item_type(p):
    """functions/_lib/weights.js itemTypeOf (the same table, as scripts/rank_priority.py item_type)."""
    global _WT
    if _WT is None:
        d = _js_json("functions/_lib/weights.js", "/* WT-JSON-BEGIN */", "/* WT-JSON-END */")
        _WT = ([(lab, re.compile(rx, re.I)) for lab, rx in d["types"]], set(d["accessoryOnly"]), d["catType"])
    types, acc_only, cat_type = _WT
    t, b, cat = str(p.get("title") or ""), p.get("brand") or "", p.get("cat") or ""
    if b and t.lower().startswith(b.lower() + " "): t = t[len(b) + 1:]
    if cat != "Toys":
        for lab, rx in types:
            if not rx.search(t): continue
            if not lab: break
            if lab in acc_only and cat != "Accessories": continue
            return lab
    return cat_type.get(cat) or "other finds"


def subcats():
    """{category: [(slug, name, [item types])]} from functions/_lib/subcats.js SUB_DATA."""
    global _SUB
    if _SUB is None:
        _SUB = {c: [(s, n, t) for s, n, t in l] for c, l in _js_json("functions/_lib/subcats.js", "/* SUB-JSON-BEGIN */", "/* SUB-JSON-END */")["cats"].items()}
    return _SUB


def sub_name(p):
    t = item_type(p)
    for _, name, types in subcats().get(p.get("cat") or "", []):
        if t in types: return name
    return ""


def tag(name):
    return SHORT.get(name, name)[:20]


def forum_of(cat):
    return next((k for k, _, cats, _ in FORUMS if cat in cats), FALLBACK)


def pq_table():
    try:
        s = open(os.path.join(C.ROOT, "functions/_lib/photo_quality.js"), encoding="utf-8").read()
        return json.loads(re.search(r"PQ = (\{.*?\});", s).group(1))
    except Exception:
        return {}


# ---------------------------------------------------------------- which finds
def shown_price(p, sw):
    """(cny, usd) as the site shows them: a swapped find at his listing's price (site.js SWAP_PRICE)."""
    cny = float(p.get("price") or 0)
    s, pr = (sw.get("swaps") or {}).get(p["_id"]), (sw.get("price") or {}).get(p["_id"])
    if s and isinstance(pr, list) and len(pr) > 1 and str(pr[0]) == str(s[1]) and float(pr[1] or 0) > 0: cny = float(pr[1])
    return cny, max(1, round(cny * USD_RATE))


def listing(p, sw):
    s = (sw.get("swaps") or {}).get(p["_id"])
    return "%s/%s" % (s[0], s[1]) if s else "%s/%s" % (p.get("platform"), p.get("itemId") or p["_id"])


def qc_shown(p, qcn):
    """The QC photo count the site shows (site.js loadQcN): stored photos of the find's own listing, or of its old one."""
    if not int(p.get("qc") or 0): return 0
    k = str(p["qs"]) if p.get("qs") and "/" in str(p["qs"]) else "%s/%s" % (p.get("platform"), p.get("itemId") or p["_id"])
    plat, _, iid = k.partition("/")
    e = qcn.get(plat + "/" + iid.lstrip("0"))
    return int(e[1]) if isinstance(e, list) and len(e) > 1 and int(e[1] or 0) > 0 else 0


def select(finds, sw, stats, qcn, pq, model, n=N_BEST):
    """The ranked list: [(find, rank)], best first, one per model and per listing. The first n are the Catalogue;
    the rest (up to n + SLACK) keep a post they already have."""
    meds = {}
    for c in set(p.get("cat") for p in finds):
        v = sorted(shown_price(p, sw)[0] for p in finds if p.get("cat") == c and 5 <= shown_price(p, sw)[0] < 99999)
        meds[c] = v[len(v) // 2] if v else 0
    rows = []
    for p in finds:
        cny, usd = shown_price(p, sw)
        m = meds.get(p.get("cat")) or 0
        if not 5 <= cny < 99999 or (m and not m * 0.25 <= cny <= m * 5) or float(pq.get(p["_id"]) or 0) >= 0.3:
            continue
        v = list(stats.get(p["_id"]) or []) + [0, 0, 0, 0]
        q = dict(p, _cny=cny, _usd=usd, _qcn=qc_shown(p, qcn), _list=listing(p, sw))
        strong = q["_qcn"] >= 1 and v[1] + v[2] >= TOP_VIEWS
        if not q["_partner"] and not strong: continue
        q["_rank_key"] = (not q["_partner"], not strong, -(min((v[1] + v[2]) * (1 - 0.6 * float(pq.get(p["_id"]) or 0)), 99999) * 1e9 + min(v[3], 999) * 1e6 + min(v[0], 999) * 1e3 + min(int(p.get("qc") or 0), 499)), p["_id"])
        rows.append(q)
    rows.sort(key=lambda q: q["_rank_key"])
    out, models, lists = [], set(), set()
    for q in rows:
        mk = model(q)
        if mk in models or q["_list"] in lists: continue
        models.add(mk); lists.add(q["_list"])
        out.append((q, len(out)))
        if len(out) >= n + SLACK: break
    return out


# ---------------------------------------------------------------- forums, tags and posts
def forum_tags(key, finds, have=()):
    """The forum's tag names (at most 20): Store pick, its subcategories and other categories, Other, then brands.
    have: the tags it has now, so a brand tag stays while it still has MIN_BRAND_TAG posts."""
    cats = next(c for k, _, c, _ in FORUMS if k == key)
    mine = [p for p in finds if forum_of(p.get("cat")) == key]
    fixed = [STORE]
    for c in cats:
        for _, name, _ in subcats().get(c, []):
            if any(p.get("cat") == c and sub_name(p) == name for p in mine): fixed.append(tag(name))
    for c in cats[1:] + ([] if key != FALLBACK else sorted(set(p.get("cat") for p in mine) - set(cats))):
        if any(p.get("cat") == c and not sub_name(p) for p in mine): fixed.append(tag(CAT_TAG.get(c, c)))
    fixed = list(dict.fromkeys(fixed))
    count = {}
    for p in mine:
        if p.get("brand"): count[tag(p["brand"])] = count.get(tag(p["brand"]), 0) + 1
    room = 19 - len(fixed)   # one place kept for Other
    keep = [b for b in have if b not in fixed and b != OTHER and count.get(b, 0) >= MIN_BRAND_TAG]
    brands = (keep + [b for b, c in sorted(count.items(), key=lambda x: (-x[1], x[0])) if c >= MIN_BRAND_TAG and b not in keep])[:room]
    out = fixed + brands
    if any(not post_tags(p, out) for p in mine): out.append(OTHER)
    return out[:20]


def post_tags(p, tags):
    """1 to 3 tag names of a post: Store pick, its subcategory (or its category in a shared forum), its brand."""
    want = ([STORE] if p.get("_partner") else []) + [tag(sub_name(p) or CAT_TAG.get(p.get("cat"), "")), tag(p.get("brand") or "")]
    got = [t for t in dict.fromkeys(want) if t and t in tags]
    return got or ([OTHER] if OTHER in tags else [])


def card_path(p):
    return "discord/%s-%s.jpg" % (re.sub(r"[^\w-]", "", p["_id"]), hashlib.sha1(str(p.get("img") or "").encode()).hexdigest()[:8])


def photo_url(p, cards):
    """The photo the post shows: the light card when cards can be made, else the site's own photo."""
    if cards: return "%s/storage/v1/object/public/products/%s" % (SUPA, card_path(p))
    u = str(p.get("img") or "")
    return C.SITE + u if u.startswith("/") else u


def post_of(p, tags, link, cards):
    """(post name, tag names, message body, hash) of one find."""
    name = p["_name"]
    suffix = ", $%d" % p["_usd"]
    title = (name if len(name) + len(suffix) <= 100 else name[:100 - len(suffix) - 1].rstrip() + "…") + suffix
    facts = " · ".join(x for x in (p.get("brand") or "", p["_sub"] or p.get("cat") or "") if x)
    # compact (owner, 4 Dec 2026): the facts on one line and the photo as the small picture at the embed's side
    qc = "%d QC photo%s" % (p["_qcn"], "" if p["_qcn"] == 1 else "s") if p["_qcn"] else ""
    line = "  ·  ".join(x for x in ("**$%d**  ·  ¥%d" % (p["_usd"], round(p["_cny"])), facts, qc) if x)
    img = photo_url(p, cards)
    if SHOP_HOST.search(img): raise ValueError("a shop photo address for find %s" % p["_id"])
    embed = {"title": name[:256], "url": link, "description": line, "color": C.NAVY, "thumbnail": {"url": img}}
    body = {"embeds": [embed], "components": [{"type": 1, "components": [{"type": 2, "style": 5, "label": BUTTON, "url": link}]}]}
    t = post_tags(p, tags)
    h = hashlib.sha1(json.dumps([title, t, body], sort_keys=True, ensure_ascii=False).encode()).hexdigest()[:12]
    return title, t, body, h


def desired(cards=False):
    """Everything the Catalogue should be, from the repo's files: (ranked finds, {forum: tags}) with each find's post."""
    import drops_common as D
    sw = C.load_json("data/link_swaps.json", {}) or {}
    stats = (C.load_json("data/stats.json", {}) or {}).get("p") or {}
    qcn = (C.load_json("data/qc_counts.json", {}) or {}).get("items") or {}
    ranked = select(D.pool(), sw, stats, qcn, pq_table(), D.model)
    for p, r in ranked:
        p["_forum"], p["_sub"], p["_name"], p["_link"] = forum_of(p.get("cat")), sub_name(p), D.name(p), D.link(p, "discord-catalog")
    return [(p, r) for p, r in ranked if not SHOP_HOST.search(photo_url(p, False))], D, cards


def plan_sync(ranked, posts, forum_tags_by_key, cards, limit, n=N_BEST):
    """(new, edit, delete, posts by find): new and edit are [(find, rank, post)], delete is [find id]; pure, no network.
    new: the best `limit` finds of the 2,000 without a post, in the order to post them (the best last, so it shows on
    top of the forum). edit: posts whose hash changed, best first, at most `limit`."""
    want = {p["_id"]: (p, r) for p, r in ranked}
    new, edit, delete = [], [], []
    for fid, rec in posts.items():
        pr = want.get(fid)
        if not pr or (len(rec) > 3 and rec[3] != pr[0]["_forum"]):
            delete.append(fid)
    for p, r in ranked:
        tags = forum_tags_by_key[p["_forum"]]
        post = post_of(p, tags, p["_link"], cards)
        rec = posts.get(p["_id"])
        if rec and p["_id"] not in delete:
            if rec[2] != post[3]: edit.append((p, r, post))
        elif r < n:
            new.append((p, r, post))
    return list(reversed(new[:limit])), edit[:limit], delete


# ---------------------------------------------------------------- Discord
def ensure_card(p):
    """The light card of the find's photo in Supabase (made once per photo); False when it could not be made."""
    url = "%s/storage/v1/object/public/products/%s" % (SUPA, card_path(p))
    try:
        if urllib.request.urlopen(urllib.request.Request(url, method="HEAD", headers={"User-Agent": C.UA}), timeout=20).status == 200: return True
    except Exception:
        pass
    try:
        import drops_common as D
        req = urllib.request.Request("%s/storage/v1/object/products/%s" % (SUPA, card_path(p)), data=D.card_image(p), method="POST",
                                     headers={"Authorization": "Bearer " + KEY, "apikey": KEY, "Content-Type": "image/jpeg", "x-upsert": "true"})
        urllib.request.urlopen(req, timeout=60).read()
        return True
    except Exception as e:
        print("card skipped for %s: %s" % (p["_id"], str(e)[:120]))
        return False


def cards_on():
    if not KEY: return False
    try:
        import PIL  # noqa: F401  (Pillow draws the cards)
        return True
    except Exception:
        return False


def forum_body(key, display, what, parent, everyone, me, tags, existing_tags, help_txt):
    by_name = {t["name"]: t for t in existing_tags or []}
    avail = [dict({"name": t, "moderated": t == STORE}, **({"id": by_name[t]["id"]} if t in by_name else {})) for t in tags]
    over = [{"id": everyone, "type": 0, "deny": str(C.SEND | C.SEND_THREADS | C.THREADS_PUB | C.THREADS_PRIV), "allow": "0"},
            {"id": me, "type": 1, "allow": str(C.VIEW | C.SEND | C.SEND_THREADS | C.THREADS_PUB | C.EMBED | C.MANAGE_THREADS | C.HISTORY | C.REACT), "deny": "0"}]
    return {"name": display, "type": 15, "topic": GUIDE.format(what=what, help=help_txt)[:4096], "parent_id": parent,
            "default_forum_layout": 1, "default_sort_order": 0, "default_reaction_emoji": {"emoji_id": None, "emoji_name": STAR},
            "available_tags": avail, "permission_overwrites": over}


def forum_diff(ch, body, everyone):
    """The fields of a forum that differ from what it should be."""
    out = {}
    for k in ("name", "topic", "parent_id", "default_forum_layout", "default_sort_order"):
        if ch.get(k) != body[k]: out[k] = body[k]
    if ((ch.get("default_reaction_emoji") or {}).get("emoji_name")) != STAR: out["default_reaction_emoji"] = body["default_reaction_emoji"]
    if [t["name"] for t in ch.get("available_tags") or []] != [t["name"] for t in body["available_tags"]]: out["available_tags"] = body["available_tags"]
    d = next((int(o.get("deny") or 0) for o in ch.get("permission_overwrites") or [] if o["id"] == everyone), 0)
    if (d & (C.SEND | C.SEND_THREADS)) != (C.SEND | C.SEND_THREADS): out["permission_overwrites"] = body["permission_overwrites"]
    return out


COMMUNITY_MSG = "Turn on Community: Server Settings, Enable Community. Discord makes forum channels only in Community servers."


def run(mode, limit, nightly):
    if not C.TOKEN:
        if mode == "apply" and nightly:
            print("::warning::DISCORD_BOT_TOKEN is not set: the Catalogue was not synced."); return
        if mode == "plan":
            print("DISCORD_BOT_TOKEN is not set: showing what would be posted.\n"); return dry()
        C.need_token()
    state = C.load_json(STATE, {}) or {}
    state.setdefault("forums", {}); state.setdefault("posts", {})
    if nightly and not state["forums"]:
        print("::notice::The Catalogue has no forums yet: run Discord catalogue by hand (plan, then apply) first."); return
    cards = cards_on()
    ranked, D, _ = desired(cards)
    guild = C.pick_guild(); g = guild["id"]
    me = C.api("GET", "/users/@me")["id"]
    community = "COMMUNITY" in (guild.get("features") or [])
    channels = C.api("GET", "/guilds/%s/channels" % g)
    print("Server: %s, Community %s, %d finds in the Catalogue (%d store picks), cards %s" % (guild["name"], "on" if community else "off",
          min(N_BEST, len(ranked)), sum(1 for p, r in ranked if r < N_BEST and p["_partner"]), "on" if cards else "off (the site's own photos)"))
    by_id = {c["id"]: c for c in channels}
    cat = next((c for c in channels if c["type"] == 4 and C.norm(c["name"]) == C.norm(CATEGORY)), None)
    help_ids = {C.norm(c["name"]): c["id"] for c in channels if c["type"] in (0, 5)}
    help_txt = (" Questions: <#%s> and <#%s>." % (help_ids["qc-help"], help_ids["sizing-help"])) if help_ids.get("qc-help") and help_ids.get("sizing-help") else ""
    forums, tags_by = {}, {}
    finds_top = [p for p, r in ranked]
    for key, display, cats, what in FORUMS:
        ch = by_id.get(state["forums"].get(key)) or next((c for c in channels if c["type"] == 15 and C.norm(c["name"]) == C.norm(display)), None)
        have = [t["name"] for t in (ch or {}).get("available_tags") or []]
        tags = forum_tags(key, finds_top, have)
        tags_by[key] = tags
        if ch and ch["type"] == 15:
            body = forum_body(key, display, what, cat["id"] if cat else ch.get("parent_id"), g, me, tags, ch.get("available_tags"), help_txt)
            diff = forum_diff(ch, body, g)
            if diff:
                print("forum %s: update %s" % (display, ", ".join(sorted(diff))))
                if mode == "apply": ch = C.api("PATCH", "/channels/%s" % ch["id"], diff); time.sleep(0.5)
            forums[key] = ch
        else:
            print("forum %s: make it, %d tags" % (display, len(tags)))
            if mode == "apply":
                if not community: raise SystemExit(COMMUNITY_MSG)
                if not cat:
                    cat = C.api("POST", "/guilds/%s/channels" % g, {"name": CATEGORY, "type": 4}); time.sleep(0.5)
                try:
                    ch = C.api("POST", "/guilds/%s/channels" % g, forum_body(key, display, what, cat["id"], g, me, tags, [], help_txt))
                except C.ApiError as e:
                    if e.status == 400 and "forum" in str(e).lower(): raise SystemExit(COMMUNITY_MSG + "\n" + str(e))
                    raise
                time.sleep(0.5)
                forums[key] = ch
        if forums.get(key): state["forums"][key] = forums[key]["id"]
    if mode == "apply": C.save_json(STATE, state)
    new, edit, delete = plan_sync(ranked, state["posts"], tags_by, cards, limit)
    active = len((C.api("GET", "/guilds/%s/threads/active" % g) or {}).get("threads") or [])
    budget = max(0, ACTIVE_CAP - active)
    print("posts now %d; to post %d, to edit %d, to delete %d; open threads %d (room for %d)" % (len(state["posts"]), len(new), len(edit), len(delete), active, budget))
    if mode != "apply":
        for p, r, post in list(reversed(new))[:20]: print("  would post #%d in %s: %s  [%s]" % (r + 1, p["_forum"], post[0], ", ".join(post[1])))
        return
    calls = 0
    opened = collections.deque()

    def opened_one(tid):
        """A post this run opened: once more than KEEP_OPEN are open, the oldest is closed again (archived)."""
        nonlocal budget
        opened.append(tid); budget -= 1
        while len(opened) > KEEP_OPEN:
            old = opened.popleft()
            try: C.api("PATCH", "/channels/%s" % old, {"archived": True}); budget += 1
            except SystemExit as e: print("::warning::archive %s: %s" % (old, e))

    def tick():
        nonlocal calls
        calls += 1
        if calls % 25 == 0: C.save_json(STATE, state)
        time.sleep(0.35)

    for fid in delete:
        try: C.api("DELETE", "/channels/%s" % state["posts"][fid][0])
        except C.ApiError as e:
            if e.status != 404 and e.code not in (10003,): print("::warning::delete %s: %s" % (fid, e)); continue
        state["posts"].pop(fid, None); tick()
    tag_ids = {k: {t["name"]: t["id"] for t in (f.get("available_tags") or [])} for k, f in forums.items() if f}
    lost, edited = [], 0
    for p, r, (title, tags, body, h) in edit:
        if budget <= 0: break
        rec = state["posts"][p["_id"]]
        if cards and not ensure_card(p): body, h = fallback(p, tags_by, body, h)
        try:
            C.api("PATCH", "/channels/%s" % rec[0], {"name": title, "archived": False, "applied_tags": [tag_ids[p["_forum"]][t] for t in tags if t in tag_ids[p["_forum"]]]})
            C.api("PATCH", "/channels/%s/messages/%s" % (rec[0], rec[1]), body)
            state["posts"][p["_id"]] = [rec[0], rec[1], h, p["_forum"]]; opened_one(rec[0]); edited += 1
        except C.ApiError as e:
            if e.status == 404 or e.code in (10003, 10008):   # someone deleted the post: post it again
                state["posts"].pop(p["_id"], None); lost.append((p, r, (title, tags, body, h)))
            elif e.code == 160006: print("::warning::Discord's limit of open threads was reached: edits stop here."); break
            else: print("::warning::edit %s: %s" % (p["_id"], e))
        tick()
    posted = 0
    for p, r, (title, tags, body, h) in lost + new:
        if budget <= 0: print("::notice::open threads at the cap: the rest waits for the next run."); break
        if not forums.get(p["_forum"]): continue
        if cards and not ensure_card(p): body, h = fallback(p, tags_by, body, h)
        try:
            th = C.api("POST", "/channels/%s/threads" % forums[p["_forum"]]["id"],
                       {"name": title, "auto_archive_duration": 60, "applied_tags": [tag_ids[p["_forum"]][t] for t in tags if t in tag_ids[p["_forum"]]], "message": body})
        except C.ApiError as e:
            if e.code == 160006: print("::warning::Discord's limit of open threads was reached: the rest waits for the next run."); break
            print("::warning::post %s: %s" % (p["_id"], e)); tick(); continue
        state["posts"][p["_id"]] = [th["id"], (th.get("message") or {}).get("id") or th["id"], h, p["_forum"]]
        posted += 1; opened_one(th["id"]); tick()
    state["updated"] = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    C.save_json(STATE, state)
    print("done: posted %d, edited %d, deleted %d; %d posts in the Catalogue" % (posted, edited, len(delete), len(state["posts"])))


def fallback(p, tags_by, body, h):
    """The post with the site's own photo, when its card could not be made (its hash differs, so a later run tries again)."""
    title, tags, b, h2 = post_of(p, tags_by[p["_forum"]], p["_link"], False)
    return b, h2


def dry():
    ranked, D, _ = desired(False)
    top = [(p, r) for p, r in ranked if r < N_BEST]
    print("Catalogue: %d finds (%d store picks), %d more keep a post they have (rank up to %d)" % (len(top), sum(1 for p, _ in top if p["_partner"]), len(ranked) - len(top), N_BEST + SLACK))
    tags_by = {}
    for key, display, cats, what in FORUMS:
        mine = [p for p, _ in top if p["_forum"] == key]
        tags_by[key] = forum_tags(key, [p for p, _ in ranked])
        print("\nforum #%s (%s): %d finds" % (display, ", ".join(cats), len(mine)))
        print("  tags (%d): %s" % (len(tags_by[key]), ", ".join(tags_by[key])))
    print("\nfirst 20 posts:")
    for p, r in top[:20]:
        title, tags, body, h = post_of(p, tags_by[p["_forum"]], p["_link"], False)
        e = body["embeds"][0]
        print("  #%d %s | %s | %s | %s | %s" % (r + 1, p["_forum"], title, ", ".join(tags), e["description"].replace("\n", " / "), e["thumbnail"]["url"]))
    print("  link: %s" % top[0][0]["_link"] if top else "")


# ---------------------------------------------------------------- self-test
def selftest():
    import drops_common as D
    mk = lambda i, cat, brand, title, partner, price=300, views=(50, 40, 10, 2), qc=5: (
        {"_id": str(i), "id": str(i), "cat": cat, "brand": brand, "title": title, "price": price, "qc": qc, "platform": "weidian", "itemId": str(i),
         "img": "/img/p/%d.webp" % i, "_partner": partner}, views)
    rows = [mk(1, "Tops", "Ralph Lauren", "Ralph Lauren Cable Knit Sweater Navy", True), mk(2, "Tops", "Ralph Lauren", "Ralph Lauren Cable Knit Sweater Green", True),
            mk(3, "Shoes", "Nike", "Nike Air Jordan 4 Black", False), mk(4, "Shoes", "Nike", "Nike Dunk Low Panda", False, views=(0, 0, 0, 0)),
            mk(5, "Headwear", "Moncler", "Moncler Beanie", True), mk(6, "Pants", "Stone Island", "Stone Island Cargo Pants", True, price=5000),
            mk(7, "Shorts", "Nike", "Nike Tech Shorts", True), mk(8, "Mystery", "X", "X Thing", True), mk(9, "Bags", "Goyard", "Goyard Tote", True),
            mk(10, "Tops", "Moncler", "Moncler Hoodie Logo", True, qc=0)]
    for i in range(11, 18):   # a few more cargo pants so the median keeps 5000 out
        rows.append(mk(i, "Pants", "Brand%d" % i, "Brand%d Pants Model%d" % (i, i), False))
    finds = [p for p, _ in rows]
    stats = {p["_id"]: list(v) for p, v in rows}
    sw = {"swaps": {"1": ["weidian", "999"], "9": ["weidian", "999"]}, "price": {"1": ["999", 200, 28]}}   # 1 and 9 share one of his listings
    qcn = {"weidian/3": [9, 4], "weidian/999": [7, 7], "weidian/1": [3, 3]}
    ranked = select(finds, sw, stats, qcn, {"10": 0.5}, D.model, n=5)
    ids = [p["_id"] for p, _ in ranked]
    assert "2" not in ids, ids                                 # the same model as find 1 (colour left out)
    assert "9" not in ids, ids                                 # the same listing as find 1 (both swapped to 999)
    assert "4" not in ids and "3" in ids, ids                  # another's find needs QC photos and views
    assert "6" not in ids and "10" not in ids, ids             # price far over the median; a poor photo
    assert all(p["_partner"] for p, _ in ranked[:ids.index("3")]), ids   # store picks first
    p1 = next(p for p, _ in ranked if p["_id"] == "1")
    assert (p1["_cny"], p1["_usd"]) == (200, 28), p1           # his price, as the site shows it
    assert p1["_qcn"] == 3 and next(p for p, _ in ranked if p["_id"] == "3")["_qcn"] == 4   # the count the site stores, by the find's own listing (site.js qcSrc)
    for p, r in ranked:
        p["_forum"], p["_sub"], p["_name"], p["_link"] = forum_of(p.get("cat")), sub_name(p), D.name(p), D.link(p, "discord-catalog")
    assert forum_of("Shorts") == "bottoms" and forum_of("Headwear") == "accessories" and forum_of("Mystery") == FALLBACK
    assert p1["_sub"] == "Sweaters and cardigans" and tag(p1["_sub"]) == "Sweaters, cardigans"
    tags_by = {k: forum_tags(k, [p for p, _ in ranked]) for k, _, _, _ in FORUMS}
    for k, t in tags_by.items():
        assert 1 <= len(t) <= 20 and all(len(x) <= 20 for x in t) and len(set(t)) == len(t), (k, t)
    for p, r in ranked:
        title, tags, body, h = post_of(p, tags_by[p["_forum"]], p["_link"], r % 2 == 0)
        assert 1 <= len(tags) <= 5 and len(title) <= 100 and title.endswith("$%d" % p["_usd"]), (title, tags)
        b = body["components"][0]["components"][0]
        assert b["style"] == 5 and b["label"] == BUTTON and "utm_source=discord-catalog" in b["url"] and b["url"].startswith(C.SITE + "/product/"), b
        assert not SHOP_HOST.search(json.dumps(body)), body
    assert "Store pick" in post_of(p1, tags_by["tops"], p1["_link"], False)[1]
    long = dict(p1, _name="A" * 150)
    assert len(post_of(long, tags_by["tops"], p1["_link"], False)[0]) == 100
    try:
        post_of(dict(p1, img="https://si.geilicdn.com/x.jpg"), tags_by["tops"], p1["_link"], False); assert False, "a shop photo was let through"
    except ValueError:
        pass
    # nightly sync: post, edit, delete
    new, edit, delete = plan_sync(ranked, {}, tags_by, False, 400, n=5)
    assert len(new) == min(5, len(ranked)) and not edit and not delete and new[-1][1] == 0, [(p["_id"], r) for p, r, _ in new]   # the best is posted last
    posts = {p["_id"]: ["t" + p["_id"], "m" + p["_id"], post[3], p["_forum"]] for p, r, post in new}
    posts["gone"] = ["tg", "mg", "x", "tops"]
    posts[p1["_id"]][2] = "old"
    posts[ranked[1][0]["_id"]][3] = "bags"   # its category moved: delete, then post in the right forum
    new2, edit2, delete2 = plan_sync(ranked, posts, tags_by, False, 400, n=5)
    assert set(delete2) == {"gone", ranked[1][0]["_id"]} and [p["_id"] for p, _, _ in edit2] == ["1"], (delete2, edit2)
    assert [p["_id"] for p, _, _ in new2] == [ranked[1][0]["_id"]], new2
    assert len(plan_sync(ranked, {}, tags_by, False, 2, n=5)[0]) == 2
    # forum settings
    body = forum_body("tops", "👕・tops", "tops", "50", "1", "99", tags_by["tops"], [{"id": "7", "name": STORE}], "")
    assert body["type"] == 15 and body["default_forum_layout"] == 1 and body["default_sort_order"] == 0 and body["available_tags"][0] == {"name": STORE, "moderated": True, "id": "7"}
    assert int(body["permission_overwrites"][0]["deny"]) & C.SEND and int(body["permission_overwrites"][0]["deny"]) & C.SEND_THREADS
    same = dict(body, available_tags=[dict(t, id="1") for t in body["available_tags"]])
    assert forum_diff(same, body, "1") == {}, forum_diff(same, body, "1")
    assert set(forum_diff(dict(same, topic="x", default_forum_layout=0), body, "1")) == {"topic", "default_forum_layout"}
    C.clean_words(GUIDE, BUTTON, STORE, OTHER, COMMUNITY_MSG, *[d for _, d, _, _ in FORUMS], *[w for _, _, _, w in FORUMS], *CAT_TAG.values(), *[x for t in tags_by.values() for x in t])
    print("discord catalog: self-test passed (%d finds ranked, %d forums)" % (len(ranked), len(FORUMS)))


if __name__ == "__main__":
    a = sys.argv[1:]
    if "--selftest" in a: selftest()
    elif "--dry" in a: dry()
    else:
        lim = int(a[a.index("--limit") + 1]) if "--limit" in a else 400
        run("apply" if "apply" in a else "plan", max(0, lim), "--nightly" in a)
