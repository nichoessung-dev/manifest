# -*- coding: utf-8 -*-
"""
The owner's review page of a niche site's emails (2 Dec 2026). Every English text that goes to outside people is a
draft he reads first, and a preview folder of HTML files is hard to read on a phone. This makes one page of every email
the site sends, in the order a member gets them: when it goes out and to whom, its sender, subject and preview line, a
picture of it at phone width (light and dark) and its text to copy, with a "read" mark per email kept in his browser.

  python scripts/niche_mail_review.py oldmoney DIR

1. the emails as files, plus the copy check: scripts/niche_mailer.py <key> preview DIR/preview (sample members, the real
   catalogue; nothing is sent)
2. the sign-in code email and the pictures: scripts/niche_mail_review.mjs (Playwright)
3. DIR/emails.html, the page, and DIR/files.json, the pictures it shows (img/<name>-l.jpg and -d.jpg)

The page is for the Artifact tool of a Claude Code session, as a PRIVATE page of the owner's: publish DIR/emails.html
with root DIR and the files of files.json. After a change to an email, run this again and publish to the same page (the
owner's "<site name> emails": the Artifact list finds it), so his link keeps working. Never put the page in this
repository: it is public. The times, limits and day counts on the page are read from the engine's own settings.
"""
import html, json, os, re, subprocess, sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
esc = lambda s: html.escape(str(s), quote=True)


def groups(N):
    """In the order a member gets them: (id, short name for the chat, name, when, about, [(file, label, who)])."""
    M, S = N.M, N.S
    d1, d2, d3 = (M.ONBOARD_DAYS[k] for k in (1, 2, 3))
    wb1, wb2 = M.WINBACK
    default = M.AGENTS[M.DEFAULT_AGENT][0]
    other = M.AGENTS["kakobuy"][0]
    day = N.WEEKDAYS[S["weekday"]][:-1]
    late = int(M.W0_LATE.total_seconds() // 3600)
    one = bool(S.get("agent"))                    # a one-agent site has no "other agent" versions
    out = [
        ("sign-in", "Code", "Sign-in code", "At sign-in",
         "Goes out the moment someone asks to sign in or to join. It carries only the code, so it has no unsubscribe link.",
         [("sign-in-code", "", "")]),
        ("w0", "W0", "Welcome and coupons", "Right after joining",
         "The first email, within 15 minutes of joining. It gives the coupons the sign-up card promised and shows how ordering works.",
         [("w0-a", "Standard", "Half of the new members get this one."),
          ("w0-b", "With two finds", "The other half get the same email with two finds at the end. It is a test, so we can see which one gets more clicks."),
          ("w0-kakobuy", "Other agent", "For a member who picked another agent than %s in the tour. %s is the example: every agent has its own code and offer line." % (default, other)),
          ("w0-late", "Late", "Sent in place of the welcome email when it is more than %d hours late, for example after a setup gap." % late)]),
        ("w1", "W1", "Your first order in five steps", "Day %d" % d1,
         "%d days after joining. The steps of a first order, one by one." % d1,
         [("w1", "On %s" % default, "Members on %s, the default agent. It starts with the coupon reminder." % default),
          ("w1-kakobuy", "Other agent", "Members who picked another agent get the same five steps without the coupon reminder. %s is the example." % other)]),
        ("w2", "W2", N.W("edit_h"), "Day %d" % d2,
         "%d days after joining. Six of the most wanted pieces, then what to look at in QC photos." % d2,
         [("w2", "", "")]),
        ("w3", "W3", "Picked for you", "Day %d" % d3,
         "%d days after joining. Six finds matched to what the member saved and to their size. The preview line names only what was used: a member who saved nothing and gave no size reads \"The most wanted pieces on the sheet right now\". The last line says which emails come from now on." % d3,
         [("w3", "", "")]),
        ("weekly", "Weekly", "The weekly edit", "Every %s" % day,
         "Every %s from %d:00 UTC, to members who asked for emails. Six finds, the ones with QC photos first." % (day, M.SEND_HOUR),
         [("picks-a", "Subject A", "Half of the members get this calm subject."),
          ("picks-b", "Subject B", "The other half get the count and two brand names in the subject. The email inside is built the same way. The finds differ here only because the two example members differ.")]),
        ("alert", "Alert", "Saved find alert", "When a saved find changes",
         "When a find the member saved drops in price (at least %d%% and $%d), is back in stock or gets new QC photos.%s"
         % (round(M.DROP_PCT * 100), M.DROP_USD, " Only for finds from the partner store, as on Puro Classico." if S["alerts_partner_only"] else ""),
         [("alert", "Several updates", "More than one saved find changed since the last note."),
          ("alert-drop", "One price drop", "A single change gets its own subject and headline. A restock or new QC photos read the same way.")]),
        ("wb1", "WB1", "Win-back", "After %d days away" % wb1,
         "To a member who has not visited or signed in for %d days." % wb1,
         [("wb1", "", "")]),
        ("wb2", "WB2", "Last check", "After %d days away" % wb2,
         "After %d days without a visit. It asks if they still want the weekly edit. After %d days the emails stop by themselves." % (wb2, M.SUNSET_DAYS),
         [("wb2", "", "")]),
    ]
    return [(a, b, c, d, e, [v for v in vs if not (one and "kakobuy" in v[0])]) for a, b, c, d, e, vs in out]


def facts(N):
    M, S = N.M, N.S
    days, cap = M.RAMP[0]
    return [
        ("Sender", "%s, %s." % (S["name"], M.FROM["automated"])),
        ("Time", "Timed emails go out at %d:00 UTC. That is %d:00 in Norway in winter and %d:00 in summer." % (M.SEND_HOUR, M.SEND_HOUR + 1, M.SEND_HOUR + 2)),
        ("Limit", "A member gets at most one alert, weekly edit or win-back email a day, and %d a week." % M.FREQ_WEEK),
        ("Start", "A new sender starts slowly: at most %d emails a day for the first %d days, then more each week. The welcome email is never held back." % (cap, days)),
        ("Finds", "The finds in the pictures are examples. Every member gets their own picks."),
        ("Checked", "Every email here passed the copy check: none of the banned words, no dashes, every link on %s." % S["host"]),
    ]


def next_steps(N):
    S, K = N.S, N.S["key"].upper()
    return [
        "Buy %s and add it to the Cloudflare Pages project <code>manifest</code>, with and without www." % esc(S["host"]),
        "Make a Plunk project for the site and verify the domain there.",
        "Save that project's key as <code>%s_PLUNK_API_KEY</code> in Cloudflare Pages and as a GitHub Actions secret." % K,
        "Run <code>scripts/%s_accounts.sql</code> in the Supabase SQL editor." % esc(S["key"]),
        "In Supabase, Authentication, URL configuration: add <code>%s/**</code> to the Redirect URLs." % esc(S["site"]),
        "In Plunk, make the same three webhook workflows as for Puro Classico (bounce, complaint, delivery) and point them at <code>%s/api/email-hook</code>." % esc(S["site"]),
    ]


CHECK = ('<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M3.2 8.4l3.1 3.1 6.5-7" fill="none" '
         'stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>')

# The page, as the Artifact tool wants it: no <html>, <head> or <body> of its own, a title, colours as tokens with the
# dark values twice (the system setting and the viewer's own choice), a side gutter that clears a phone's edges.
SHELL = r"""<title>{{NAME}} emails</title>
<meta name="claude:viewport-fit-sides" content="cover">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Instrument+Serif&family=Inter:wght@400;500;600&display=swap">
<style>
/* Layout: one reading column on a phone (facts, the phone-size picture, the text under a fold). From 900px each email is
   two columns: its picture on the left like a sheet on a desk, its mail header and plain text on the right. */
:root{
  --bg:#ECEFF3; --surface:#F8F9FB; --ink:#14213D; --mut:#566076; --line:#D2D8E2; --chip:#DEE3EB; --ok:#2B6A4E; --on-ink:#FAF7F0;
  --shot-l:block; --shot-d:none;
  --serif:'Instrument Serif',Georgia,'Times New Roman',serif;
  --sans:Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;
  --mono:'SFMono-Regular',Menlo,Consolas,'Liberation Mono',monospace;
}
@media (prefers-color-scheme: dark){
  :root:not([data-theme="light"]){ --bg:#0A0F1A; --surface:#121A2A; --ink:#EFE9DC; --mut:#9AA3B5; --line:#243049; --chip:#1A2437; --ok:#86CDA8; --on-ink:#0A0F1A; --shot-l:none; --shot-d:block; color-scheme:dark }
}
:root[data-theme="dark"]{ --bg:#0A0F1A; --surface:#121A2A; --ink:#EFE9DC; --mut:#9AA3B5; --line:#243049; --chip:#1A2437; --ok:#86CDA8; --on-ink:#0A0F1A; --shot-l:none; --shot-d:block; color-scheme:dark }

*,*::before,*::after{box-sizing:border-box}
body{background:var(--bg);color:var(--ink);font:400 16px/1.55 var(--sans);-webkit-font-smoothing:antialiased}
.page{max-width:1010px;margin:0 auto;padding-block:32px 80px;padding-left:max(16px,env(safe-area-inset-left,0px));padding-right:max(16px,env(safe-area-inset-right,0px));display:flex;flex-direction:column;gap:44px}
:focus-visible{outline:2px solid var(--ink);outline-offset:2px}
button{-webkit-tap-highlight-color:transparent}

/* labels: one small caps style for every place that names something */
.eyebrow,.toc h2,.notes h2,.when,.facts dt,.hdr dt{margin:0;font:600 12px/16px var(--sans);letter-spacing:.13em;text-transform:uppercase;color:var(--mut)}

.top h1{margin:10px 0 0;font:400 40px/1.06 var(--serif);text-wrap:balance}
.lead{margin:14px 0 0;max-width:33em;font-size:18px;line-height:1.5}
.how{margin:12px 0 0;max-width:36em;color:var(--mut);font-size:15px}
.how b{color:var(--ink);font-weight:500}

.toc,.notes,.next{border-top:1px solid var(--line);padding-top:24px}
.toc-head{display:flex;align-items:baseline;justify-content:space-between;gap:16px;flex-wrap:wrap}
#count{font-size:13px;line-height:16px;color:var(--mut);font-variant-numeric:tabular-nums}
.toc ol{list-style:none;margin:10px 0 0;padding:0;display:grid;grid-template-columns:minmax(0,1fr);column-gap:44px}
.toc a{display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:58px;padding:9px 0;border-bottom:1px solid var(--line);color:inherit;text-decoration:none}
.t-main{display:flex;flex-direction:column;min-width:0}
.t-when{font-size:12px;line-height:17px;color:var(--mut)}
.t-name{font-size:16px;line-height:22px;font-weight:500}
.toc a:hover .t-name{text-decoration:underline;text-underline-offset:3px;text-decoration-thickness:1px}
.t-tick{flex:none;width:22px;height:22px;border-radius:50%;border:1.5px solid var(--line);display:grid;place-items:center;color:transparent}
.toc li.is-read .t-tick{background:var(--ok);border-color:var(--ok);color:var(--bg)}

.facts{margin:14px 0 0;display:grid;grid-template-columns:minmax(0,1fr);gap:12px 44px}
.facts>div{display:grid;grid-template-columns:5.4em minmax(0,1fr);gap:12px}
.facts dt{line-height:23px}
.facts dd{margin:0;font-size:15px;line-height:23px}

.mail{display:grid;grid-template-columns:minmax(0,1fr);row-gap:22px;border-top:1px solid var(--line);padding-top:34px;scroll-margin-top:calc(env(safe-area-inset-top,0px) + 10px)}
.head,.shots,.after{min-width:0}
.when{display:flex;align-items:center;gap:10px}
.code{font:600 11px/16px var(--mono);letter-spacing:.03em;text-transform:none;color:var(--ink);background:var(--chip);border-radius:2px;padding:2px 7px}
.mail h2{margin:8px 0 0;font:400 32px/1.1 var(--serif);text-wrap:balance}
.about{margin:10px 0 0;max-width:34em;color:var(--mut);font-size:15px;line-height:1.55}

.seg{margin:18px 0 0;display:flex;flex-wrap:wrap;gap:6px}
.seg-b,.copy,.done{appearance:none;-webkit-appearance:none;margin:0;font:500 14px/20px var(--sans);border-radius:2px;cursor:pointer}
.seg-b{min-height:40px;padding:9px 14px;color:var(--ink);background:transparent;border:1px solid var(--line)}
.seg-b:hover,.copy:hover{border-color:var(--ink)}
.seg-b[aria-pressed="true"]{background:var(--ink);border-color:var(--ink);color:var(--on-ink)}
.who{margin:14px 0 0;max-width:34em;font-size:15px;line-height:1.5}

.hdr{margin:16px 0 0;border:1px solid var(--line);border-radius:2px;background:var(--surface)}
.hdr>div{display:grid;grid-template-columns:5.4em minmax(0,1fr);gap:10px;padding:10px 14px}
.hdr>div+div{border-top:1px solid var(--line)}
.hdr dt{font-size:11px;line-height:22px}
.hdr dd{margin:0;font-size:15px;line-height:22px;overflow-wrap:anywhere}
.hdr .subj{font-weight:600}
.hdr .addr{margin-left:4px;color:var(--mut);font-size:14px;white-space:nowrap}

.shot{max-width:375px;margin:0 auto}
.shot img{width:100%;height:auto;border:1px solid var(--line);border-radius:2px;background:var(--surface)}
.shot .shot-l{display:var(--shot-l)}
.shot .shot-d{display:var(--shot-d)}

.after{display:flex;flex-direction:column;align-items:flex-start;gap:16px}
.txt{align-self:stretch;border:1px solid var(--line);border-radius:2px;background:var(--surface)}
.txt summary{display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:46px;padding:12px 14px;font-size:14px;line-height:20px;font-weight:500;cursor:pointer;list-style:none}
.txt summary::-webkit-details-marker{display:none}
.txt summary::after{content:"";flex:none;width:8px;height:8px;margin:-4px 5px 0 0;border-right:1.5px solid currentColor;border-bottom:1.5px solid currentColor;transform:rotate(45deg)}
.txt[open] summary{border-bottom:1px solid var(--line)}
.txt[open] summary::after{margin-top:4px;transform:rotate(-135deg)}
.txt-b{padding:14px 14px 4px;font-size:14px;line-height:1.55}
.txt-b p{margin:0 0 6px;max-width:62ch;overflow-wrap:anywhere}
.copy{margin:8px 14px 14px;min-height:38px;padding:8px 14px;color:var(--ink);background:transparent;border:1px solid var(--line)}
.done{display:inline-flex;align-items:center;gap:8px;min-height:44px;padding:11px 18px;color:var(--on-ink);background:var(--ink);border:1px solid var(--ink)}
.done svg{display:none}
.done[aria-pressed="true"]{background:transparent;border-color:var(--ok);color:var(--ok)}
.done[aria-pressed="true"] svg{display:block}

.next h2{margin:0;font:400 32px/1.1 var(--serif)}
.next ol{margin:16px 0 0;padding:0 0 0 1.35em;display:flex;flex-direction:column;gap:9px;max-width:44em;font-size:15px;line-height:1.55}
.next code{font:500 13px/1.4 var(--mono);background:var(--chip);border-radius:2px;padding:1px 5px;overflow-wrap:anywhere}
.next p{margin:16px 0 0;max-width:44em;color:var(--mut);font-size:15px}

@media (min-width:900px){
  .page{padding-block:56px 110px;gap:56px}
  .top h1{font-size:56px}
  .lead{font-size:20px}
  .toc ol{grid-template-columns:repeat(3,minmax(0,1fr));grid-template-rows:repeat({{TOC_ROWS}},auto);grid-auto-flow:column}
  .facts{grid-template-columns:repeat(2,minmax(0,1fr))}
  .mail{grid-template-columns:375px minmax(0,1fr);grid-template-rows:auto 1fr;column-gap:64px;row-gap:26px;align-items:start;padding-top:48px}
  .head{grid-column:2;grid-row:1;max-width:520px}
  .shots{grid-column:1;grid-row:1 / span 2}
  .after{grid-column:2;grid-row:2;max-width:520px}
  .shot{margin:0}
  .mail h2{font-size:38px}
}
@media (prefers-reduced-motion:no-preference){
  .seg-b,.copy,.done,.t-tick{transition:background-color .15s,border-color .15s,color .15s}
}
</style>

<div class="page">
  <header class="top">
    <p class="eyebrow">Drafts to read first · {{DATE}}</p>
    <h1>{{NAME}} emails</h1>
    <p class="lead">Every email the site will send, in the order a member gets them. Nothing goes out until you add the email key, so read them first.</p>
    <p class="how">To change one, write its short name and what you want in our chat. For example: <b>W1, make the subject shorter.</b></p>
  </header>

  <nav class="toc" aria-label="The emails">
    <div class="toc-head"><h2>When each one goes out</h2><span id="count" aria-live="polite">0 of {{N_GROUPS}} read</span></div>
    <ol>{{TOC}}</ol>
  </nav>

  <section class="notes" aria-labelledby="notes-h">
    <h2 id="notes-h">Good to know</h2>
    <dl class="facts">{{FACTS}}</dl>
  </section>

  {{SECTIONS}}

  <section class="next" aria-labelledby="next-h">
    <h2 id="next-h">When the texts are right</h2>
    <ol>{{NEXT}}</ol>
    <p>Then say so in our chat. One test of every email goes to an address you choose before any member gets one.</p>
  </section>
</div>

<script>
(function () {
  var KEY = '{{KEY}}-email-drafts-read', read = {};
  try { read = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { read = {}; }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(read)); } catch (e) {} }
  var each = function (list, fn) { Array.prototype.forEach.call(list, fn); };
  var mails = document.querySelectorAll('.mail'), count = document.getElementById('count');
  var calm = false;
  try { calm = matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}

  function paint() {
    var n = 0;
    each(mails, function (s) {
      var id = s.getAttribute('data-id'), on = !!read[id], b = s.querySelector('.done'), a = document.querySelector('.toc a[data-go="' + id + '"]');
      if (on) n++;
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
      b.querySelector('span').textContent = on ? 'Read' : 'Mark as read';
      if (a) a.parentNode.classList.toggle('is-read', on);
    });
    count.textContent = n + ' of ' + mails.length + ' read';
  }

  function pick(sec, v) {
    each(sec.querySelectorAll('[data-v]'), function (el) { el.hidden = el.getAttribute('data-v') !== v; });
    each(sec.querySelectorAll('[data-pick]'), function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-pick') === v ? 'true' : 'false'); });
  }

  function copy(btn) {
    var box = document.getElementById(btn.getAttribute('data-copy'));
    var lines = [];
    each(box.querySelectorAll('p'), function (p) { lines.push(p.textContent); });
    var text = 'Subject: ' + box.getAttribute('data-subject') + '\nPreview: ' + box.getAttribute('data-pre') + '\n\n' + lines.join('\n');
    function say(msg) { btn.textContent = msg; setTimeout(function () { btn.textContent = 'Copy the text'; }, 2200); }
    function select() {
      try { var r = document.createRange(); r.selectNodeContents(box); var s = getSelection(); s.removeAllRanges(); s.addRange(r); } catch (e) {}
      say('Selected, now copy it');
    }
    try { navigator.clipboard.writeText(text).then(function () { say('Copied'); }, select); } catch (e) { select(); }
  }

  document.addEventListener('click', function (e) {
    var t = e.target && e.target.closest ? e.target.closest('[data-pick],[data-done],[data-copy],[data-go]') : null;
    if (!t) return;
    if (t.hasAttribute('data-pick')) { pick(t.closest('.mail'), t.getAttribute('data-pick')); return; }
    if (t.hasAttribute('data-done')) { var id = t.getAttribute('data-done'); if (read[id]) delete read[id]; else read[id] = 1; save(); paint(); return; }
    if (t.hasAttribute('data-copy')) { copy(t); return; }
    var s = document.getElementById(t.getAttribute('data-go'));
    if (s && s.scrollIntoView) { e.preventDefault(); s.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'start' }); }
  });

  // wide screens: the text sits open beside the picture
  try { if (matchMedia('(min-width: 900px)').matches) each(document.querySelectorAll('.txt'), function (d) { d.open = true; }); } catch (e) {}
  paint();
})();
</script>
"""


def build(N, out):
    M, S = N.M, N.S
    prev = os.path.join(out, "preview")
    meta = json.load(open(os.path.join(out, "meta.json"), encoding="utf-8"))
    index = {}          # name -> (subject, preview line), from the preview's own list
    for m in re.finditer(r'<tr><td><a href="[^"]+">([^<]+)</a></td><td>[^<]*</td><td>(.*?)</td><td>(.*?)</td>', open(os.path.join(prev, "index.html"), encoding="utf-8").read()):
        index[m.group(1)] = (html.unescape(m.group(2)), html.unescape(m.group(3)))
    index["sign-in-code"] = (meta["_code"]["subject"], meta["_code"]["pre"])

    def text_of(name):
        t = M.html_text(open(os.path.join(prev, name + ".html"), encoding="utf-8").read(), links=False)
        lines = [re.sub(r"\s+([.,])", r"\1", ln) for ln in t.split("\n")]
        return [ln for ln in lines if not (name == "sign-in-code" and ln == meta["_code"]["pre"])]   # its hidden preview line

    def shot(name, label):
        alt = esc("The email %s as it looks on a phone" % label)
        return "".join('<img class="shot-%s" src="img/%s-%s.jpg" width="375" height="%d" loading="lazy" decoding="async" alt="%s">'
                       % (t[0], name, t[0], meta[name][t]["h"], alt) for t in ("light", "dark"))

    toc, sections, G = [], [], groups(N)
    for gid, short, name, when, about, vers in G:
        note = "" if len(vers) < 2 else ("%d subject lines" % len(vers) if gid == "weekly" else "%d versions" % len(vers))
        toc.append('<li><a href="#%s" data-go="%s"><span class="t-main"><span class="t-when">%s%s</span><span class="t-name">%s</span></span>'
                   '<span class="t-tick" aria-hidden="true">%s</span></a></li>' % (gid, gid, esc(when), " · " + esc(note) if note else "", esc(name), CHECK))
        seg = ""
        if len(vers) > 1:
            seg = '<div class="seg" role="group" aria-label="Version of this email">' + "".join(
                '<button type="button" class="seg-b" id="pick-%s" data-pick="%s" aria-pressed="%s">%s</button>' % (f, f, "true" if i == 0 else "false", esc(lab))
                for i, (f, lab, _) in enumerate(vers)) + "</div>"
        shots = heads = texts = ""
        for i, (f, lab, who) in enumerate(vers):
            subj, pre = index[f]
            hid = "" if i == 0 else " hidden"
            shots += '<div class="shot" data-v="%s"%s>%s</div>' % (f, hid, shot(f, name + (" (%s)" % lab if lab else "")))
            heads += ('<div class="ver" data-v="%s"%s>%s<dl class="hdr"><div><dt>From</dt><dd>%s <span class="addr">%s</span></dd></div>'
                      '<div><dt>Subject</dt><dd class="subj">%s</dd></div><div><dt>Preview</dt><dd>%s</dd></div></dl></div>'
                      % (f, hid, '<p class="who">%s</p>' % esc(who) if who else "", esc(S["name"]), esc(M.FROM["automated"]), esc(subj), esc(pre)))
            texts += ('<details class="txt" data-v="%s"%s><summary><span>Text of this email</span></summary>'
                      '<div class="txt-b" id="txt-%s" data-subject="%s" data-pre="%s">%s</div>'
                      '<button type="button" class="copy" id="copy-%s" data-copy="txt-%s">Copy the text</button></details>'
                      % (f, hid, f, esc(subj), esc(pre), "".join("<p>%s</p>" % esc(ln) for ln in text_of(f)), f, f))
        sections.append(
            '<section class="mail" id="%s" data-id="%s" aria-labelledby="h-%s">'
            '<div class="head"><p class="when"><span>%s</span><span class="code" title="Its name in our chat">%s</span></p>'
            '<h2 id="h-%s">%s</h2><p class="about">%s</p>%s%s</div>'
            '<div class="shots">%s</div>'
            '<div class="after">%s<button type="button" class="done" id="done-%s" data-done="%s" aria-pressed="false">%s<span>Mark as read</span></button></div>'
            '</section>' % (gid, gid, gid, esc(when), esc(short), gid, esc(name), esc(about), seg, heads, shots, texts, gid, gid, CHECK))

    now = M.utcnow()
    page = SHELL
    for k, v in (("TOC", "".join(toc)), ("SECTIONS", "\n  ".join(sections)),
                 ("FACTS", "".join("<div><dt>%s</dt><dd>%s</dd></div>" % (esc(k), esc(v)) for k, v in facts(N))),
                 ("NEXT", "".join("<li>%s</li>" % s for s in next_steps(N))),
                 ("N_GROUPS", str(len(G))), ("TOC_ROWS", str(-(-len(G) // 3))), ("NAME", esc(S["name"])), ("KEY", S["key"]),
                 ("DATE", "%d %s" % (now.day, now.strftime("%B %Y")))):
        page = page.replace("{{%s}}" % k, v)
    left = re.findall(r"\{\{[A-Z_]+\}\}", page)
    if left: raise SystemExit("niche_mail_review: not filled in: %s" % ", ".join(left))
    if N.DASH.search(page): raise SystemExit("niche_mail_review: an em or en dash in the page")
    with open(os.path.join(out, "emails.html"), "w", encoding="utf-8") as f: f.write(page)
    files = sorted("img/%s-%s.jpg" % (f, t) for g in G for f, _, _ in g[5] for t in "ld")
    miss = [f for f in files if not os.path.exists(os.path.join(out, f))]
    if miss: raise SystemExit("niche_mail_review: pictures missing: %s" % ", ".join(miss))
    with open(os.path.join(out, "files.json"), "w", encoding="utf-8") as f: json.dump([{"path": p} for p in files], f)
    n = sum(len(g[5]) for g in G)
    print("review page: %s, %.0f KB, %d emails in %d groups, %d pictures (%.1f MB). Publish it as a private page (see the header)."
          % (os.path.join(out, "emails.html"), len(page.encode()) / 1024, n, len(G), len(files), sum(os.path.getsize(os.path.join(out, f)) for f in files) / 1e6))
    return 0


def main(argv=None):
    argv = list(sys.argv[1:] if argv is None else argv)
    if len(argv) != 2:
        print("usage: python scripts/niche_mail_review.py <key> DIR   (nothing is sent)"); return 2
    key, out = argv[0], os.path.abspath(argv[1])
    os.makedirs(os.path.join(out, "preview"), exist_ok=True)
    import niche_mailer as N
    rc = N.main([key, "preview", os.path.join(out, "preview")])       # the emails as files, then the copy check
    if rc: return rc
    rc = subprocess.call(["node", os.path.join(HERE, "niche_mail_review.mjs"), key, out])
    return rc or build(N, out)


if __name__ == "__main__":
    sys.exit(main())
