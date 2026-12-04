#!/usr/bin/env python3
"""A site's own build of the engine (functions/_lib/site_build.js; owner, 3 Dec 2026: a site for one TikTok creator with
"only his products").

    python scripts/site_build.py bob --out DIR     the build as a folder (a git worktree of HEAD), to look at locally
    python scripts/site_build.py bob --push        ... and pushed as the branch of the site's key (Cloudflare deploys it
                                                   at https://<key>.manifest-bq9.pages.dev)

The build is the commit it starts from plus one commit: the site's own finds (data/sites/<key>.json, made by
scripts/site_sheet.py) in place of the catalogue in index.html, the catalogue files made again from it, the site's key in
site_build.js, and the site's agent and code. Every line it changes must be found exactly as written here, or it stops:
a build with Puro Classico's code or finds in it must never go out. Main is never changed by this script.
Run it after a change to the engine or to the site's finds (the Site sheet workflow does, every night).
"""
import argparse, json, os, re, subprocess, sys, tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TAG = '<script type="application/json" id="pc-catalog">'
ORDER_APP = 'const AGENT_ORDER = ["oopbuy","mycnbox","kakobuy","litbuy",'
ORDER_SRV = 'export const AGENT_ORDER = ["oopbuy", "mycnbox", "kakobuy", "litbuy",'

# key -> its agent, the agent's code of ours that becomes the creator's, and the offer on its Buy button
SITES = {
    # `reg`: the agent's sign-up link of ours and the creator's own (owner, 4 Dec 2026: "use this
    # https://m.litbuy.com/pages/register/index?inviteCode=BOB")
    "bob": {"agent": "litbuy", "ours": "N3GYNRNL7", "code": "BOB", "offer": "40% off shipping",
            "reg": ("https://litbuy.com/register?inviteCode=", "https://m.litbuy.com/pages/register/index?inviteCode=")},
}


def sh(*cmd, cwd=None):
    r = subprocess.run(cmd, cwd=cwd, capture_output=True, text=True)
    if r.returncode: sys.exit("%s failed:\n%s%s" % (" ".join(cmd[:4]), r.stdout[-800:], r.stderr[-1500:]))
    return r.stdout


def swap(text, old, new, name, n=1):
    """old -> new, exactly n times (n = 0: one or more)."""
    c = text.count(old)
    if (n and c != n) or (not n and c < 1): sys.exit("%s: %r found %d times, not %s" % (name, old[:70], c, n or "1+"))
    return text.replace(old, new)


def edit(path, fn):
    s = open(path, encoding="utf8").read(); t = fn(s)
    open(path, "w", encoding="utf8").write(t)


def build(key, out):
    S = SITES[key]; ag = S["agent"]
    rows = json.load(open(os.path.join(ROOT, "data", "sites", key + ".json"), encoding="utf8"))["items"]
    rows = [{k: v for k, v in r.items() if k != "src"} for r in rows if r.get("img")]
    if len(rows) < 300: sys.exit("only %d finds with a photo in data/sites/%s.json: no build" % (len(rows), key))
    # a mixed first screen and a mixed sheet: each category spread evenly over the list, its own order kept (the app
    # shows finds without views in the catalogue's order)
    seen, size = {}, {}
    for r in rows: size[r["cat"]] = size.get(r["cat"], 0) + 1
    def place(r):
        k = seen.get(r["cat"], 0); seen[r["cat"]] = k + 1
        return (k + 0.5) / size[r["cat"]]
    rows = [r for _, _, r in sorted(((place(r), n, r) for n, r in enumerate(rows)), key=lambda t: t[:2])]
    # the site's own QC photos (scripts/site_qc.py): its list is the build's QC bank, and a find's count its "qc"
    qc = {}
    try: qc = json.load(open(os.path.join(ROOT, "data", "sites", key + "_qc.json"), encoding="utf8")).get("items") or {}
    except Exception: pass  # noqa: BLE001 (no QC photos yet)
    for r in rows:
        e = qc.get(r["platform"] + "/" + r["id"])
        r["qc"] = int(e[0] or e[1]) if e and e[1] else 0
    bank = {"updated": "", "items": qc, "ver": {}, "checked": {}}
    for name in ("qc_bank.json", "qc_counts.json"):
        json.dump(bank if name == "qc_bank.json" else {"updated": "", "items": qc}, open(os.path.join(out, "data", name), "w", encoding="utf8"), separators=(",", ":"))
    ids = [r["id"] for r in rows]
    if len(set(ids)) != len(ids): sys.exit("a find is in the list twice")

    # buy1.js holds the sign-up links, and the domain's cache keeps a script 30 days by its address: the copy of the
    # site that had the domain before (our code) answered there for two days (4 Dec 2026). The build asks for its own.
    def own_js(s, name):
        t = re.sub(r"/buy1\.js\?v=(\d+)", lambda m: "/buy1.js?v=%s&s=%s-%s" % (m.group(1), key, S["code"].lower()), s)
        if t == s: sys.exit(name + ": the buy1.js address was not found")
        return t

    def app(s):
        i = s.find(TAG); j = s.find("</script>", i)
        if i < 0 or j < 0: sys.exit("the catalogue was not found in index.html")
        s = s[:i + len(TAG)] + json.dumps(rows, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/") + s[j:]
        s = swap(s, S["ours"], S["code"], "index.html code", 0)
        s = swap(s, S["reg"][0] + S["code"], S["reg"][1] + S["code"], "index.html sign-up link"); s = own_js(s, "index.html")
        s = swap(s, ORDER_APP, 'const AGENT_ORDER = ["%s","oopbuy","mycnbox","kakobuy",' % ag, "index.html AGENT_ORDER")
        s = swap(s, 'const LOCK_AGENT = PCP && PCP.agent && AGENTS[PCP.agent] ? PCP.agent : null;', 'const LOCK_AGENT = "%s";' % ag, "index.html LOCK_AGENT")
        s = swap(s, 'DEFAULT_OFFER = "¥3,500";', 'DEFAULT_OFFER = "%s";' % S["offer"].replace(" shipping", ""), "index.html DEFAULT_OFFER")
        return s
    edit(os.path.join(out, "index.html"), app)

    def srv(s):
        s = swap(s, S["ours"], S["code"], "site.js code", 0)
        s = swap(s, S["reg"][0] + S["code"], S["reg"][1] + S["code"], "site.js sign-up link"); s = own_js(s, "site.js")
        s = swap(s, ORDER_SRV, 'export const AGENT_ORDER = ["%s", "oopbuy", "mycnbox", "kakobuy",' % ag, "site.js AGENT_ORDER")
        s = swap(s, 'export const DEFAULT_OFFER = "Up to ¥3,500 coupons";', 'export const DEFAULT_OFFER = "%s";' % S["offer"], "site.js DEFAULT_OFFER")
        return s
    edit(os.path.join(out, "functions", "_lib", "site.js"), srv)
    for rel in ("buy1.js", "functions/_lib/pages.js", "functions/_lib/content.js"):
        edit(os.path.join(out, rel), lambda s, rel=rel: swap(s, S["ours"], S["code"], rel + " code", 0))
    edit(os.path.join(out, "buy1.js"), lambda s: swap(s, S["reg"][0] + S["code"], S["reg"][1] + S["code"], "buy1.js sign-up link"))
    edit(os.path.join(out, "functions", "_lib", "site_build.js"),
         lambda s: swap(s, 'export const SITE_BUILD = "";', 'export const SITE_BUILD = "%s";' % key, "site_build.js"))
    # nothing of ours may be left where a visitor's link is made
    for rel in ("index.html", "buy1.js", "functions/_lib/site.js", "functions/_lib/pages.js", "functions/_lib/content.js", "chat.js", "pcs.js"):
        p = os.path.join(out, rel)
        if os.path.exists(p) and (S["ours"] in open(p, encoding="utf8").read() or S["reg"][0] + S["code"] in open(p, encoding="utf8").read()): sys.exit("our code is still in " + rel)
    # the catalogue files made again from the site's finds (as the Catalog sync workflow does on main)
    sh(sys.executable, "scripts/gen_catalog.py", cwd=out)
    sh(sys.executable, "scripts/sync_catalog.py", "--no-thumbs", cwd=out)
    made = open(os.path.join(out, "functions", "_lib", "catalog.js"), encoding="utf8").read()
    if made.count('["') < len(rows) or ids[0] not in made: sys.exit("catalog.js was not made from the site's finds")
    return len(rows)


def main():
    ap = argparse.ArgumentParser(); ap.add_argument("key", choices=sorted(SITES))
    ap.add_argument("--out", default=""); ap.add_argument("--push", action="store_true")
    a = ap.parse_args()
    out = os.path.abspath(a.out) if a.out else os.path.join(tempfile.mkdtemp(prefix="site-build-"), a.key)
    if os.path.exists(out): sh("git", "worktree", "remove", "--force", out, cwd=ROOT)
    head = sh("git", "rev-parse", "HEAD", cwd=ROOT).strip()
    sh("git", "worktree", "add", "--detach", "-f", out, head, cwd=ROOT)
    # the site's finds as they are in the working folder (a run right after site_sheet.py has not pulled them yet)
    n = build(a.key, out)
    print("%s: a build with %d finds at %s (from %s)" % (a.key, n, out, head[:8]))
    if not a.push: return
    env = ["-c", "user.name=github-actions[bot]", "-c", "user.email=41898282+github-actions[bot]@users.noreply.github.com"]
    sh("git", "add", "-A", cwd=out)
    sh("git", *env, "commit", "-q", "-m", "build: the %s site (%d finds) on %s" % (a.key, n, head[:8]), cwd=out)
    sh("git", "push", "-f", "-q", "origin", "HEAD:refs/heads/" + a.key, cwd=out)
    print("pushed as the branch %s" % a.key)
    sh("git", "worktree", "remove", "--force", out, cwd=ROOT)


if __name__ == "__main__":
    main()
