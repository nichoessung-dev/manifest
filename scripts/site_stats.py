#!/usr/bin/env python3
"""Stats of the owner's other sites (owner, 5 Dec 2026: "make a /stats for all of the pages"; he chose "Own /stats per
site" and "Public"): www.thehaulhelper.com/stats and www.oldmoneysheet.com/stats, like www.archive-finds.com/stats.

Their visits and Buy clicks are in Puro Classico's tables with the site in front of the path (site_visits.entry and
buy_clicks.page start with "@repsheet/" or "@bob/": functions/api/visit.js and click.js), their members and emails in
their own tables (<key>_members, <key>_email_sends, <key>_email_events). This writes the aggregates of the last 60 days
to data/sites/<key>_stats.json, which the site's /stats page reads through /api/site-stats (functions/api/site-stats.js,
which also gives the live numbers). Counts only: the file is public, so a source, first page, country or find is listed
only with MIN_LIST or more. Counted like his site's (archive_stats.py): a visit with 3+ seconds of use, and a Buy click
on the same find from the same country and source within 30 minutes of the last one is a repeat.
Runs in .github/workflows/stats.yml with SUPABASE_SERVICE_KEY.  python scripts/site_stats.py [key ...]
"""
import collections, datetime, json, os, statistics, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from catalog_common import ROOT, load_catalog  # noqa: E402
import archive_stats as A  # noqa: E402  (fetch_all, ts, top, source_of and the same rules)

# key -> name and where its finds come from ("main": Puro Classico's catalogue, "site": data/sites/<key>.json)
SITES = {
    "repsheet": {"name": "Haul Helper", "finds": "main"},
    "bob": {"name": "Bob Grisch", "finds": "site"},
}
MIN_ACTIVE, REPEAT_S, MIN_LIST = A.MIN_ACTIVE, A.REPEAT_S, A.MIN_LIST
TEMPLATES = {"w0": "Welcome (coupons and code)", "w0-late": "Welcome, late", "w1": "How to order", "w2": "Second welcome",
             "w3": "Picked for you", "picks": "Weekly edit", "alert": "Saved-find alerts", "wb1": "Win-back 1", "wb2": "Win-back 2"}


def out_path(key):
    return os.path.join(ROOT, "data", "sites", key + "_stats.json")


def strict_clicks(clicks):
    """Without repeat Buy clicks: the same find, country and source within REPEAT_S of the last one (sliding)."""
    last, out = {}, []
    for x in clicks:
        if x.get("item_id"):
            t, k = A.ts(x.get("created_at")), (x["item_id"], x.get("country"), x.get("ref"))
            prev = last.get(k)
            if t: last[k] = t
            if prev and t and (t - prev).total_seconds() < REPEAT_S: continue
        out.append(x)
    return out


def accounts(key, now, since):
    """Members and email from the site's own tables: counts only. None until those tables exist."""
    try:
        mem = A.fetch_all(f"{key}_members?select=created_at,marketing_opt_in&order=created_at.asc")
    except Exception as e:
        print(f"{key}: no member table yet:", str(e)[:100]); return None
    d7, d30 = now - datetime.timedelta(days=7), now - datetime.timedelta(days=30)
    joined = [A.ts(x.get("created_at")) for x in mem]
    out = {"members": len(mem), "new7": sum(1 for t in joined if t and t >= d7), "new30": sum(1 for t in joined if t and t >= d30),
           "optin": sum(1 for x in mem if x.get("marketing_opt_in") is True)}
    try:
        sends = A.fetch_all(f"{key}_email_sends?select=template,status,created_at&status=eq.sent&created_at=gte.{since}&order=created_at.asc")
        evs = A.fetch_all(f"{key}_email_events?select=type,created_at&created_at=gte.{since}&order=created_at.asc")
    except Exception as e:
        print(f"{key}: no email tables yet:", str(e)[:100]); return out
    s30 = [x for x in sends if (t := A.ts(x.get("created_at"))) and t >= d30]
    e30 = collections.Counter(x.get("type") for x in evs if (t := A.ts(x.get("created_at"))) and t >= d30)
    out.update({"sent30": len(s30), "clicks30": e30.get("click", 0), "unsub30": e30.get("unsubscribe", 0),
                "bounce30": e30.get("bounce", 0), "complaint30": e30.get("complaint", 0),
                "by_tpl": [[TEMPLATES.get(k, k), n] for k, n in collections.Counter(x.get("template") for x in s30).most_common()]})
    return out


def find_names(key):
    """id or listing id -> (title, find id) for the finds the site shows."""
    if SITES[key]["finds"] == "site":
        try: rows = json.load(open(os.path.join(ROOT, "data", "sites", key + ".json")))["items"]
        except Exception: rows = []
    else:
        rows = load_catalog()[1]
    cat = {}
    for p in rows:
        b, t = (p.get("brand") or "").strip(), (p.get("title") or "").strip()
        name = (t if not b or t.lower().startswith(b.lower()) else b + " " + t) or ""
        cat[str(p["id"])] = (name, str(p["id"]))
        if p.get("itemId"): cat.setdefault(str(p["itemId"]), (name, str(p["id"])))
    return cat


def summarise(key, visits, clicks, now, acct=None, names=None):
    """The file the page shows, from raw rows of the last 60 days (entry and page still carry "@key")."""
    tag = "@" + key
    strip = lambda p: (p or "")[len(tag):] or "/" if (p or "").startswith(tag) else (p or "/")
    visits = [x for x in visits if (x.get("active_s") or 0) >= MIN_ACTIVE]
    clicks = strict_clicks(clicks)
    is_buy = lambda x: bool(x.get("item_id"))
    d7, d14, d30, d60 = (now - datetime.timedelta(days=k) for k in (7, 14, 30, 60))

    def period(a, b):
        v = [x for x in visits if (t := A.ts(x["started_at"])) and a <= t < b]
        c = [x for x in clicks if (t := A.ts(x["created_at"])) and a <= t < b]
        act = [x.get("active_s") or 0 for x in v]
        return {"visits": len(v), "returning": sum(1 for x in v if x.get("return_visit")),
                "avg_s": round(sum(act) / len(act)) if act else 0, "median_s": round(statistics.median(act)) if act else 0,
                "pages": round(sum(x.get("pages") or 0 for x in v) / len(v), 1) if v else 0,
                "finds": sum(x.get("finds") or 0 for x in v),
                "buy": sum(1 for x in c if is_buy(x)), "signup": sum(1 for x in c if not is_buy(x)),
                "buyers": sum(1 for x in v if (x.get("buys") or 0) > 0)}

    out = {"updated": now.strftime("%Y-%m-%dT%H:%M:%SZ"), "ready": True, "site": SITES[key]["name"],
           "p7": period(d7, now), "p7prev": period(d14, d7), "p30": period(d30, now), "p30prev": period(d60, d30)}
    days = [(now - datetime.timedelta(days=i)).date() for i in range(29, -1, -1)]
    per_day = collections.defaultdict(lambda: [0, 0, 0])   # visits, Buy clicks, sign-up link clicks
    for x in visits:
        t = A.ts(x["started_at"])
        if t and t >= d30: per_day[t.date()][0] += 1
    for x in clicks:
        t = A.ts(x["created_at"])
        if t and t >= d30: per_day[t.date()][1 if is_buy(x) else 2] += 1
    out["daily"] = [[d.isoformat()] + per_day[d] for d in days]
    v30 = [x for x in visits if (t := A.ts(x["started_at"])) and t >= d30]
    c30 = [x for x in clicks if (t := A.ts(x["created_at"])) and t >= d30]
    out["sources"] = A.top(collections.Counter(A.source_of(x.get("source")) for x in v30))
    out["entries"] = A.top(collections.Counter(strip(x.get("entry")) for x in v30), 10)
    out["devices"] = dict(collections.Counter(x.get("device") or "unknown" for x in v30))
    out["countries"] = A.top(collections.Counter(x.get("country") for x in c30 if is_buy(x)), 10)
    out["agents"] = A.top(collections.Counter(x.get("agent") for x in c30 if is_buy(x)), 8)
    names = names or {}
    items = collections.Counter(x["item_id"] for x in c30 if is_buy(x))
    out["finds"] = [{"n": n, "title": (names.get(i) or ("",))[0] or "Find " + i, "pid": (names.get(i) or ("", i))[1]}
                    for i, n in items.most_common(15) if n >= MIN_LIST]
    if acct: out["acct"] = acct
    return out


def run(key, now):
    since = (now - datetime.timedelta(days=60)).strftime("%Y-%m-%dT%H:%M:%SZ")
    tag = "@" + key + "/"
    try:
        visits = A.fetch_all(f"site_visits?select=started_at,active_s,pages,finds,buys,entry,return_visit,source,device"
                             f"&entry=like.{tag}*&started_at=gte.{since}&order=started_at.asc")
        clicks = A.fetch_all(f"buy_clicks?select=created_at,agent,item_id,country,ref,page&page=like.{tag}*"
                             f"&created_at=gte.{since}&order=created_at.asc")
    except Exception as e:
        print(f"{key}: visits or clicks not read:", str(e)[:120]); return
    out = summarise(key, visits, clicks, now, accounts(key, now, since), find_names(key))
    p = out_path(key)
    os.makedirs(os.path.dirname(p), exist_ok=True)
    old = open(p).read() if os.path.exists(p) else ""
    new = json.dumps(out, ensure_ascii=False, separators=(",", ":"))
    if old.split(',"ready"', 1)[-1] == new.split(',"ready"', 1)[-1]:
        print(f"{key}: unchanged"); return
    open(p, "w").write(new)
    print(f"{key}: {out['p30']['visits']} visits, {out['p30']['buy']} Buy clicks in 30 days")


def main():
    if not A.KEY:
        print("no SUPABASE_SERVICE_KEY"); return
    now = datetime.datetime.now(datetime.timezone.utc)
    for key in (sys.argv[1:] or SITES):
        if key in SITES: run(key, now)


if __name__ == "__main__":
    main()
