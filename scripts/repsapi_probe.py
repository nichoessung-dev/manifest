"""What sizes repsapi.pl's QC photo links give (30 Nov 2026: the photos stored from Pro's clean links were 256x144).
  python scripts/repsapi_probe.py weidian/7573626244     (REPSAPI_KEY)
Prints only the query parameter names, sizes and bytes, never a link: the Actions logs of this repository are public."""
import io, sys, urllib.parse, urllib.request
sys.path.insert(0, __file__.rsplit("/", 1)[0])
import repsapi_qc
from PIL import Image


def size(u):
    try:
        req = urllib.request.Request(u, headers={"User-Agent": "Mozilla/5.0 PuroClassicoQCBank/1.0"})
        with urllib.request.urlopen(req, timeout=30) as r: b = r.read(); ct = r.headers.get("content-type")
        im = Image.open(io.BytesIO(b)); return "%dx%d %d KB %s" % (im.width, im.height, len(b) // 1024, ct)
    except Exception as e:
        return "failed: %s" % str(e)[:80]


def variant(u, drop=(), add=None):
    p = urllib.parse.urlsplit(u)
    q = [(k, v) for k, v in urllib.parse.parse_qsl(p.query, keep_blank_values=True) if k not in drop]
    if add: q = [(k, v) for k, v in q if k not in add] + list(add.items())
    return urllib.parse.urlunsplit((p.scheme, p.netloc, p.path, urllib.parse.urlencode(q), ""))


sf, sid = sys.argv[1].split("/")
st, total, ph = repsapi_qc.photos(sf, sid)
print("status", st, "QC photos on record", total, "links", len(ph))
raw = []
try:   # the links exactly as the API sends them (photos() adds ?w=1080)
    import json, os
    req = urllib.request.Request(repsapi_qc.API + "?" + urllib.parse.urlencode({"platform": sf, "id": sid}),
                                 headers={**repsapi_qc.UA, "Authorization": "Bearer " + os.environ["REPSAPI_KEY"]})
    with urllib.request.urlopen(req, timeout=40) as r: d = json.load(r)
    for b in d.get("batches") or []:
        raw += [u for u in (b.get("photos") or []) if isinstance(u, str)]
    print("answer keys:", sorted(d.keys()), "| batch keys:", sorted((d.get("batches") or [{}])[0].keys()))
except Exception as e:
    print("raw answer failed:", str(e)[:120])
for n, u in enumerate(raw[:3]):
    names = [k for k, _ in urllib.parse.parse_qsl(urllib.parse.urlsplit(u).query, keep_blank_values=True)]
    print("photo %d: query parameters %s" % (n, names))
    print("   as sent          ", size(u))
    print("   w=1080 (stored)  ", size(variant(u, add={"w": "1080"})))
    print("   w=2048           ", size(variant(u, add={"w": "2048"})))
    print("   no w             ", size(variant(u, drop=("w",))))
    print("   without c (free) ", size(variant(u, drop=("c",))))
    print("   free, w=1080     ", size(variant(u, drop=("c",), add={"w": "1080"})))
