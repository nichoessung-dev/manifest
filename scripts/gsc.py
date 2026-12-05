#!/usr/bin/env python3
"""Google Search Console numbers for every site we run (owner, 5 Dec 2026, chose "Search Console data" for the weekly SEO
round): data/seo_gsc.json, read by the weekly round (docs/SEO.md) to decide what to fix next.

Per property the service account can see (sites.list: www.puroclassico.com, www.thehaulhelper.com, www.oldmoneysheet.com,
www.archive-finds.com, whichever the owner added it to): the last 28 days against the 28 before them, by page, by query,
by page and query, by country and by device, and the index state of a rotating sample of sitemap addresses (URL
Inspection, SAMPLE a run, so in a month most of a small site and a fair share of a large one is seen). Search Console
data is about 2 days behind. Aggregates only, no visitor data: the file is public, like data/seo_ranks.json.

Key: the JSON key of a Google Cloud service account in the GitHub secret GSC_KEY (never in the repo or in a chat); the
account's email is a user on each property (Search Console, Settings, Users and permissions). Without the secret the
job prints one line and changes nothing.   python scripts/gsc.py [--sample N]
"""
import datetime, json, os, re, sys, time, urllib.parse, xml.etree.ElementTree as ET

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "data", "seo_gsc.json")
API = "https://searchconsole.googleapis.com"
SCOPE = "https://www.googleapis.com/auth/webmasters.readonly"
ROWS = {"page": 500, "query": 500, "page,query": 1000, "country": 30, "device": 5}
SAMPLE = 60          # URL Inspection calls per property a run (Google allows 2,000 a day and 600 a minute)
KEEP_RUNS = 12       # inspection results kept per address: the last ones decide its state


def session():
    raw = os.environ.get("GSC_KEY", "").strip()
    if not raw:
        print("no GSC_KEY secret yet: nothing read (docs/SEO.md, 'Search Console')"); sys.exit(0)
    from google.oauth2 import service_account
    from google.auth.transport.requests import AuthorizedSession
    creds = service_account.Credentials.from_service_account_info(json.loads(raw), scopes=[SCOPE])
    return AuthorizedSession(creds)


def query(s, site, start, end, dims, limit):
    body = {"startDate": start, "endDate": end, "dimensions": dims.split(","), "rowLimit": limit, "dataState": "final"}
    r = s.post(f"{API}/webmasters/v3/sites/{urllib.parse.quote(site, safe='')}/searchAnalytics/query", json=body, timeout=60)
    r.raise_for_status()
    out = []
    for x in r.json().get("rows", []):
        out.append(x["keys"] + [int(x["clicks"]), int(x["impressions"]), round(x["position"], 1)])
    return out


def totals(s, site, start, end):
    r = s.post(f"{API}/webmasters/v3/sites/{urllib.parse.quote(site, safe='')}/searchAnalytics/query",
               json={"startDate": start, "endDate": end, "dataState": "final"}, timeout=60)
    r.raise_for_status()
    x = (r.json().get("rows") or [{}])[0]
    return {"clicks": int(x.get("clicks", 0)), "impressions": int(x.get("impressions", 0)), "position": round(x.get("position", 0), 1)}


def origin_of(site):
    return "https://" + site.split(":", 1)[1] if site.startswith("sc-domain:") else site.rstrip("/")


def sitemap_urls(s, origin):
    """Every <loc> of the site's sitemap (an index is followed one level)."""
    import requests
    def locs(u):
        try:
            t = requests.get(u, timeout=60, headers={"user-agent": "seo-check"}).text
            return [e.text.strip() for e in ET.fromstring(t.encode()).iter() if e.tag.endswith("loc") and e.text]
        except Exception as e:
            print("  sitemap not read:", u, str(e)[:80]); return []
    first = locs(origin + "/sitemap.xml")
    if any(u.endswith(".xml") for u in first):
        out = []
        for u in first: out += locs(u) if u.endswith(".xml") else [u]
        return out
    return first


def inspect(s, site, urls, old, n):
    """Index state of n sitemap addresses, the ones looked at longest ago first. old: url -> [[day, verdict, state]...]."""
    import random
    today = datetime.date.today().isoformat()
    rnd = random.Random(today)   # never-checked addresses in a random order, so a sample of a big sitemap is fair
    urls = sorted(urls, key=lambda u: ((old.get(u) or [["0"]])[-1][0], rnd.random()))[:n]
    for u in urls:
        try:
            r = s.post(f"{API}/v1/urlInspection/index:inspect", json={"inspectionUrl": u, "siteUrl": site}, timeout=60)
            if r.status_code == 429: print("  inspection quota reached"); break
            r.raise_for_status()
            ix = r.json().get("inspectionResult", {}).get("indexStatusResult", {})
            row = [today, ix.get("verdict", ""), ix.get("coverageState", ""), ix.get("lastCrawlTime", "")[:10], ix.get("googleCanonical", "") if ix.get("googleCanonical") not in (None, u) else ""]
            old[u] = (old.get(u) or [])[-(KEEP_RUNS - 1):] + [row]
        except Exception as e:
            print("  not inspected:", u, str(e)[:80])
        time.sleep(0.15)
    return old


def kind(path):
    if path.startswith("/product/"): return "find"
    if re.search(r"/\d+$", path): return "page 2+"
    if path.startswith("/brand/"): return "brand"
    if path.startswith("/category/"): return "category"
    if path.startswith("/best/"): return "best"
    if path.startswith("/guides"): return "guide"
    if path.startswith("/tools"): return "tool"
    if re.match(r"^/[a-z0-9]+-spreadsheet/", path): return "agent x brand or style"
    if re.match(r"^/[a-z0-9]+-spreadsheet$", path): return "agent or marketplace"
    return "other"


def index_summary(insp):
    """Per page kind: how many of the inspected addresses Google has indexed (their last inspection)."""
    by = {}
    for u, runs in insp.items():
        k = kind(urllib.parse.urlparse(u).path or "/")
        last = runs[-1]
        b = by.setdefault(k, {"checked": 0, "indexed": 0, "states": {}})
        b["checked"] += 1; b["indexed"] += last[1] == "PASS"
        b["states"][last[2]] = b["states"].get(last[2], 0) + 1
    return by


def main():
    n = int(sys.argv[sys.argv.index("--sample") + 1]) if "--sample" in sys.argv else SAMPLE
    s = session()
    old = json.load(open(OUT)) if os.path.exists(OUT) else {}
    sites = [x["siteUrl"] for x in s.get(f"{API}/webmasters/v3/sites", timeout=60).json().get("siteEntry", [])
             if x.get("permissionLevel") != "siteUnverifiedUser"]
    print("properties:", sites or "none (add the service account's email to each property)")
    end = datetime.date.today() - datetime.timedelta(days=3)
    a, b = end - datetime.timedelta(days=27), end
    pa, pb = a - datetime.timedelta(days=28), a - datetime.timedelta(days=1)
    out = {"generated": datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
           "period": [a.isoformat(), b.isoformat()], "previous": [pa.isoformat(), pb.isoformat()], "sites": {}}
    for site in sites:
        o = origin_of(site)
        print(site)
        rec = {"origin": o, "total": totals(s, site, a.isoformat(), b.isoformat()), "total_prev": totals(s, site, pa.isoformat(), pb.isoformat())}
        for dims, lim in ROWS.items():
            rec[dims] = query(s, site, a.isoformat(), b.isoformat(), dims, lim)
        rec["page_prev"] = query(s, site, pa.isoformat(), pb.isoformat(), "page", ROWS["page"])
        prev_ins = ((old.get("sites") or {}).get(site) or {}).get("inspect") or {}
        urls = sitemap_urls(s, o)
        rec["sitemap_urls"] = len(urls)
        rec["inspect"] = inspect(s, site, urls, {u: v for u, v in prev_ins.items() if u in set(urls)}, n) if urls else {}
        rec["index"] = index_summary(rec["inspect"])
        out["sites"][site] = rec
        t, tp = rec["total"], rec["total_prev"]
        print("  %d clicks (%+d), %d impressions, position %.1f; %d sitemap addresses, %d inspected" % (
            t["clicks"], t["clicks"] - tp["clicks"], t["impressions"], t["position"], len(urls), len(rec["inspect"])))
    if not out["sites"]:
        print("nothing written"); return
    json.dump(out, open(OUT, "w"), separators=(",", ":"))


if __name__ == "__main__":
    main()
