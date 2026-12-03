#!/usr/bin/env python3
"""Archive Finds stats (owner, 28 Nov 2026: "make a /stats for that page too"): his visits and clicks
(tables archive_visits and archive_clicks, scripts/archive_stats.sql) as aggregates in data/archive_stats.json, which his
/stats page (archive-stats.html, served at www.archive-finds.com/stats) shows. Only counts: no visit ids, no rows.
Deletes rows older than 90 days. Runs in .github/workflows/stats.yml with SUPABASE_SERVICE_KEY. Until the owner has run
the SQL the tables are missing: the file then says so ("ready": false) and the page shows a note.
"""
import collections, datetime, json, os, statistics, sys, urllib.request

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from catalog_common import ROOT, load_catalog  # noqa: E402

SUPA = "https://uptpghuduqjqmrxwatbm.supabase.co"
KEY = os.environ.get("SUPABASE_SERVICE_KEY", "")
OUT = os.path.join(ROOT, "data", "archive_stats.json")
PAGE = 1000
KEEP_DAYS = 90
MIN_LIST = 2       # a source, first page, country or find is listed only with this many: the file is public
# Counted strictly (owner, 3 Dec 2026, chose "Real use only", "One Buy per find" and "Recount where possible"): a visit
# counts with 3+ seconds of use (his track.js sends one only after a tap, a wheel turn or a key and 3 seconds on screen;
# for older rows the seconds are all there is), and a Buy click on a find counts once a visit (his track.js; older rows
# carry no visit, so a click on the same find from the same country and source within 30 minutes of the last one counts
# as a repeat, for every row).
MIN_ACTIVE = 3
REPEAT_S = 1800


def req(path, method="GET"):
    return urllib.request.Request(f"{SUPA}/rest/v1/{path}", method=method, headers={
        "apikey": KEY, "Authorization": "Bearer " + KEY, "Prefer": "return=minimal"})


def fetch_all(path):
    rows, start = [], 0
    while True:
        r = req(path); r.add_header("Range-Unit", "items"); r.add_header("Range", f"{start}-{start + PAGE - 1}")
        chunk = json.load(urllib.request.urlopen(r, timeout=60))
        rows += chunk
        if len(chunk) < PAGE: return rows
        start += PAGE


def ts(s):
    try: return datetime.datetime.fromisoformat(str(s).replace("Z", "+00:00"))
    except Exception: return None


def top(counter, n=12):
    return [[k, v] for k, v in counter.most_common(n) if k and v >= MIN_LIST]


def strict_clicks(clicks):
    """Clicks (oldest first) without repeat Buy clicks on the same find: same find, country and source within REPEAT_S
    of the last one (sliding, as a visit lasts until 30 minutes without use)."""
    last, out = {}, []
    for x in clicks:
        if x.get("agent") == "kakobuy" and x.get("item_id"):
            t, k = ts(x.get("created_at")), (x["item_id"], x.get("country"), x.get("ref"))
            prev = last.get(k)
            if t: last[k] = t
            if prev and t and (t - prev).total_seconds() < REPEAT_S: continue
        out.append(x)
    return out


def source_of(s):
    s = (s or "").lower()
    if not s or s == "direct": return "direct"
    for k in ("tiktok", "instagram", "discord", "google", "youtube", "reddit", "beacons", "pinterest", "snapchat", "facebook", "bing"):
        if k in s: return k
    return s.split(".")[0][:20]


def accounts(now, since):
    """His members and email (scripts/archive_accounts.sql, 29 Nov 2026): counts only. None until those tables exist."""
    try:
        mem = fetch_all("archive_members?select=created_at,marketing_opt_in&order=created_at.asc")
        sends = fetch_all(f"archive_email_sends?select=template,status,created_at&status=eq.sent&created_at=gte.{since}&order=created_at.asc")
        evs = fetch_all(f"archive_email_events?select=type,created_at&created_at=gte.{since}&order=created_at.asc")
    except Exception as e:
        print("his account tables not there yet (run scripts/archive_accounts.sql):", str(e)[:100]); return None
    d7, d30 = now - datetime.timedelta(days=7), now - datetime.timedelta(days=30)
    joined = [ts(x.get("created_at")) for x in mem]
    s30 = [x for x in sends if (t := ts(x.get("created_at"))) and t >= d30]
    e30 = collections.Counter(x.get("type") for x in evs if (t := ts(x.get("created_at"))) and t >= d30)
    names = {"w0": "Welcome (his codes)", "w0-late": "Welcome, late", "w1": "How to order", "w2": "Old money edit", "w3": "Picked for you",
             "picks": "Weekly edit", "alert": "Saved-find alerts", "wb1": "Win-back 1", "wb2": "Win-back 2"}
    return {"members": len(mem), "new7": sum(1 for t in joined if t and t >= d7), "new30": sum(1 for t in joined if t and t >= d30),
            "optin": sum(1 for x in mem if x.get("marketing_opt_in") is True), "sent30": len(s30),
            "clicks30": e30.get("click", 0), "unsub30": e30.get("unsubscribe", 0), "bounce30": e30.get("bounce", 0), "complaint30": e30.get("complaint", 0),
            "by_tpl": [[names.get(k, k), n] for k, n in collections.Counter(x.get("template") for x in s30).most_common()]}


def main():
    now = datetime.datetime.now(datetime.timezone.utc)
    out = {"updated": now.strftime("%Y-%m-%dT%H:%M:%SZ"), "ready": False}
    if not KEY:
        print("no SUPABASE_SERVICE_KEY"); json.dump(out, open(OUT, "w")); return
    since = (now - datetime.timedelta(days=60)).strftime("%Y-%m-%dT%H:%M:%SZ")
    acct = accounts(now, since)
    if acct: out["acct"] = acct
    try:
        visits = fetch_all(f"archive_visits?select=started_at,active_s,pages,finds,buys,entry,return_visit,source,device&started_at=gte.{since}&order=started_at.asc")
        clicks = fetch_all(f"archive_clicks?select=created_at,agent,item_id,country,ref,campaign&created_at=gte.{since}&order=created_at.asc")
    except Exception as e:
        print("tables not there yet (run scripts/archive_stats.sql):", str(e)[:120])
        json.dump(out, open(OUT, "w"), indent=0); return
    out["ready"] = True
    n_v, n_c = len(visits), len(clicks)
    visits = [x for x in visits if (x.get("active_s") or 0) >= MIN_ACTIVE]
    clicks = strict_clicks(clicks)
    print("strict: %d of %d visits, %d of %d clicks kept (60 days)" % (len(visits), n_v, len(clicks), n_c))
    days = [(now - datetime.timedelta(days=i)).date() for i in range(29, -1, -1)]

    def period(a, b):
        v = [x for x in visits if (t := ts(x["started_at"])) and a <= t < b]
        c = [x for x in clicks if (t := ts(x["created_at"])) and a <= t < b]
        act = [x["active_s"] or 0 for x in v]
        return {
            "visits": len(v), "returning": sum(1 for x in v if x.get("return_visit")),
            "avg_s": round(sum(act) / len(act)) if act else 0, "median_s": round(statistics.median(act)) if act else 0,
            "pages": round(sum(x["pages"] or 0 for x in v) / len(v), 1) if v else 0,
            "finds": sum(x["finds"] or 0 for x in v),
            "buy": sum(1 for x in c if x["agent"] == "kakobuy" and x.get("item_id")),
            "signup": sum(1 for x in c if x["agent"] == "kakobuy" and not x.get("item_id")),
            "discord": sum(1 for x in c if x["agent"] == "discord"),
            "codes": sum(1 for x in c if x["agent"] == "code"),
            "buyers": sum(1 for x in v if (x["buys"] or 0) > 0),
        }

    d7, d14, d30, d60 = (now - datetime.timedelta(days=k) for k in (7, 14, 30, 60))
    out["p7"], out["p7prev"] = period(d7, now), period(d14, d7)
    out["p30"], out["p30prev"] = period(d30, now), period(d60, d30)

    per_day = collections.defaultdict(lambda: [0, 0, 0])   # visits, buy clicks, sign-up clicks
    for x in visits:
        t = ts(x["started_at"])
        if t and t >= d30: per_day[t.date()][0] += 1
    for x in clicks:
        t = ts(x["created_at"])
        if t and t >= d30 and x["agent"] == "kakobuy": per_day[t.date()][1 if x.get("item_id") else 2] += 1
    out["daily"] = [[d.isoformat()] + per_day[d] for d in days]

    v30 = [x for x in visits if (t := ts(x["started_at"])) and t >= d30]
    c30 = [x for x in clicks if (t := ts(x["created_at"])) and t >= d30]
    out["sources"] = top(collections.Counter(source_of(x.get("source")) for x in v30))
    out["entries"] = top(collections.Counter(x.get("entry") or "/" for x in v30), 10)
    out["devices"] = dict(collections.Counter(x.get("device") or "unknown" for x in v30))
    out["countries"] = top(collections.Counter(x.get("country") for x in c30 if x["agent"] == "kakobuy"), 10)
    out["codes"] = top(collections.Counter(x.get("campaign") for x in c30 if x["agent"] == "code"), 6)
    items = collections.Counter(x["item_id"] for x in c30 if x["agent"] == "kakobuy" and x.get("item_id"))
    cat = {str(p["id"]): p for p in load_catalog()[1]}
    for p in list(cat.values()):
        if p.get("itemId"): cat.setdefault(str(p["itemId"]), p)
    def name(p):
        b, t = (p.get("brand") or "").strip(), (p.get("title") or "").strip()
        return (t if not b or t.lower().startswith(b.lower()) else b + " " + t) or ""
    out["finds"] = [{"id": i, "n": n, "title": name(cat.get(i) or {}) or "Find " + i,
                     "pid": str((cat.get(i) or {}).get("id") or i)} for i, n in items.most_common(15) if n >= MIN_LIST]
    json.dump(out, open(OUT, "w"), ensure_ascii=False, indent=0)
    print("archive stats: %d visits, %d clicks in 30 days" % (len(v30), len(c30)))

    old = (now - datetime.timedelta(days=KEEP_DAYS)).strftime("%Y-%m-%dT%H:%M:%SZ")
    for path in (f"archive_visits?started_at=lt.{old}", f"archive_clicks?created_at=lt.{old}"):
        try: urllib.request.urlopen(req(path, "DELETE"), timeout=60).read()
        except Exception as e: print("purge failed:", path.split("?")[0], str(e)[:80])


if __name__ == "__main__":
    main()
