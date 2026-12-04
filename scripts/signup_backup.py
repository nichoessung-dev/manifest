"""A sign-up made while Supabase was down (functions/api/signup-backup.js, 4 Dec 2026).

The workflow signup-backup.yml runs this with the encrypted sign-up as BLOB. It waits until Supabase answers, then asks it
for the same sign-in email the page would have sent. Still down after about 5 hours: the workflow starts itself again
(TRIES + 1), up to 10 times (about 2 days). The address is never printed.
Env: BLOB, UNSUB_SECRET, TRIES, GH_TOKEN, GITHUB_REPOSITORY.
"""
import base64, hashlib, json, os, sys, time, urllib.request, urllib.error, urllib.parse
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

SUPA = "https://uptpghuduqjqmrxwatbm.supabase.co"
ANON = "sb_publishable_qFcO570Cpl0_VWS6e_sAUg_noD-2XmY"
BUDGET = 5 * 3600          # seconds of waiting in one run
MAX_TRIES = 10


def decrypt(blob, secret):
    raw = base64.urlsafe_b64decode(blob + "=" * (-len(blob) % 4))
    key = hashlib.sha256(("signup-backup:" + secret).encode()).digest()
    return json.loads(AESGCM(key).decrypt(raw[:12], raw[12:], None))


def call(url, body=None, timeout=20):
    req = urllib.request.Request(url, data=None if body is None else json.dumps(body).encode(),
                                 method="POST" if body is not None else "GET",
                                 headers={"apikey": ANON, "authorization": "Bearer " + ANON, "content-type": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            return r.status
    except urllib.error.HTTPError as e:
        return e.code
    except Exception:
        return 0


def otp(s):
    body = {"email": s["e"], "create_user": True}
    if isinstance(s.get("o"), bool):
        body["data"] = {"marketing_opt_in": s["o"]}
    return call(f"{SUPA}/auth/v1/otp?redirect_to={urllib.parse.quote(s.get('r') or 'https://www.puroclassico.com', safe='')}", body)


def again(tries):
    repo, tok = os.environ.get("GITHUB_REPOSITORY"), os.environ.get("GH_TOKEN")
    req = urllib.request.Request(f"https://api.github.com/repos/{repo}/actions/workflows/signup-backup.yml/dispatches",
                                 data=json.dumps({"ref": "main", "inputs": {"blob": os.environ["BLOB"], "tries": str(tries)}}).encode(),
                                 method="POST", headers={"authorization": "Bearer " + tok, "accept": "application/vnd.github+json"})
    urllib.request.urlopen(req, timeout=30)


def main():
    s = decrypt(os.environ["BLOB"].strip(), os.environ["UNSUB_SECRET"])
    tries = int(os.environ.get("TRIES") or 0)
    age = (time.time() * 1000 - s.get("t", 0)) / 3600000
    print(f"sign-up from {age:.1f} hours ago, run {tries + 1} of {MAX_TRIES}")
    start, wait = time.time(), 30
    while time.time() - start < BUDGET:
        h = call(f"{SUPA}/auth/v1/health")
        if h == 200:
            st = otp(s)
            if 200 <= st < 300:
                print("sent: the sign-in email is on its way"); return 0
            if st in (400, 422):
                print(f"Supabase refused the address ({st}): nothing more to do"); return 0
            print(f"Supabase answered {st}, trying again")
            wait = 70 if st == 429 else 60
        else:
            print(f"Supabase not up yet ({h})")
        time.sleep(wait); wait = min(wait * 2, 300)
    if tries + 1 >= MAX_TRIES:
        print("gave up after about 2 days"); return 1
    again(tries + 1); print("still down: started the next run"); return 0


if __name__ == "__main__":
    sys.exit(main())
