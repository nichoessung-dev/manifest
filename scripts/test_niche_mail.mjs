// Node test for the niche sites' own accounts and email (1 Dec 2026, Old Money Sheet): node scripts/test_niche_mail.mjs
// What it proves, without a network: a request on a niche host works on that site's own tables and key and never on
// Puro Classico's or Wishifinds' (dbFor in functions/_lib/email.js, the unsubscribe page, the Plunk webhook, the click
// tracker), the sign-in code function (functions/api/niche-auth.js) keeps its protections and sends from the site's own
// Plunk project, and the Python side (scripts/niche_mailer.py) signs links and unsubscribe keys the functions accept.
// Puro Classico's and Wishifinds' answers are checked too: they must stay as they were.
// Supabase and Plunk are stand-ins here: nothing is sent and nothing is written.
import assert from "node:assert/strict";
import { createHmac, randomBytes } from "node:crypto";
import { execFileSync } from "node:child_process";
import fs from "node:fs";

const SUPA = "https://uptpghuduqjqmrxwatbm.supabase.co", REST = SUPA + "/rest/v1/";
const read = f => fs.readFileSync(new URL("../" + f, import.meta.url), "utf8");
const DASHES = /[\u2012\u2013\u2014\u2015]/, BANNED = /\b(replicas?|fakes?|reps)\b|1:1/i;

// ---------------------------------------------------------------- stand-ins
const calls = [];
let answer = () => [];
const reply = v => v instanceof Response ? v : new Response(JSON.stringify(v), { status: 200, headers: { "content-type": "application/json" } });
globalThis.fetch = async (url, init = {}) => {
  let body = null; try { body = init.body ? JSON.parse(init.body) : null; } catch (e) { body = init.body; }
  const c = { url: String(url), method: init.method || "GET", headers: init.headers || {}, body };
  c.table = c.url.startsWith(REST) ? c.url.slice(REST.length).split("?")[0] : null;
  calls.push(c);
  return reply(await answer(c));
};
const kept = new Map();
globalThis.caches = { default: { match: async r => kept.has(r.url) ? new Response(kept.get(r.url)) : undefined, put: async (r, res) => { kept.set(r.url, await res.text()); } } };
const jobs = [];
const ctxOf = (request, env) => ({ request, env, waitUntil: p => jobs.push(Promise.resolve(p).catch(() => {})) });
const settle = async () => { while (jobs.length) await jobs.shift(); };
const tables = () => calls.map(c => c.table).filter(Boolean);
const fresh = () => { calls.length = 0; };

const { NICHE_HOSTS, nicheMail, nicheDb, nicheVar, nicheHome } = await import("../functions/_lib/niche_hosts.js");
const { dbFor, PURO_DB, ARCH_DB, checkToken } = await import("../functions/_lib/email.js");
const auth = await import("../functions/api/niche-auth.js");
const unsub = await import("../functions/unsubscribe.js");
const hook = await import("../functions/api/email-hook.js");
const tracker = await import("../functions/e/[[path]].js");
const { nicheOf } = await import("../functions/_lib/niche.js");

const SECRET = "test-secret-" + randomBytes(4).toString("hex"), PLUNK = "sk_test_oldmoney", UID = "3f0c1a52-7d4e-4b6a-9c1d-0a1b2c3d4e5f";
const ENV = { UNSUB_SECRET: SECRET, SUPABASE_SERVICE_KEY: "service-key", EMAIL_HOOK_SECRET: "hook-secret", OLDMONEY_PLUNK_API_KEY: PLUNK };
// Old Money Sheet is on its preview since 3 Dec 2026 (its domain is Bob Grisch's site): WWW is the host its pages answer on
const WWW = "oldmoney.localhost", PREVIEW = "oldmoney.manifest-bq9.pages.dev";
const hex = msg => createHmac("sha256", SECRET).update(msg).digest("hex");

// ---------------------------------------------------------------- 1. the site and its tables
const om = nicheMail(WWW);
assert.ok(om && om.key === "oldmoney" && om.mail.name === "Old Money Sheet" && om.mail.from === "hello@oldmoneysheet.com");
assert.equal(nicheMail(PREVIEW), om); assert.equal(nicheMail("oldmoney.localhost"), om); { const bob = nicheMail("oldmoneysheet.com");   // the domain is Bob Grisch's: his own list, with the domain's keys
  assert.ok(bob && bob.key === "bob" && bob !== om && nicheMail("www.oldmoneysheet.com") === bob && bob.mail.name === "Bob Grisch");
  assert.equal(nicheDb(bob).members, "bob_members"); assert.equal(nicheDb(bob).salt, "bob:");
  assert.equal(nicheVar(ENV, bob, "PLUNK_API_KEY"), PLUNK, "the keys of the domain's Plunk project (mail.env)"); }
for (const h of ["www.puroclassico.com", "fb.puroclassico.com", "www.archive-finds.com", "archive.manifest-bq9.pages.dev", "manifest-bq9.pages.dev", "evil-oldmoneysheet.com", ""]) assert.equal(nicheMail(h), null, h);
assert.deepEqual(nicheDb(om), { key: "oldmoney", members: "oldmoney_members", saves: "oldmoney_saves", sends: "oldmoney_email_sends", events: "oldmoney_email_events", state: "oldmoney_email_state", salt: "oldmoney:", name: "Old Money Sheet" });
assert.equal(nicheVar(ENV, om, "PLUNK_API_KEY"), PLUNK); assert.equal(nicheVar({}, om, "FROM"), "");
assert.equal(nicheHome(om, new URL(`https://www.oldmoneysheet.com/x`)), "https://www.oldmoneysheet.com");
assert.equal(nicheHome(om, new URL(`https://${PREVIEW}/x`)), "https://" + PREVIEW);
assert.equal(nicheOf(new URL(`https://${WWW}/`)).name, om.mail.name, "one name: niche.js and niche_hosts.js");
assert.equal(nicheOf(new URL(`https://${WWW}/`)).mail, om.mail, "niche.js carries the site's mail settings");
for (const s of NICHE_HOSTS.filter(x => x.mail)) assert.match(s.mail.from, new RegExp("@" + s.bare.replace(/\./g, "\\.") + "$"), "the sender is on the site's own domain");

// ---------------------------------------------------------------- 2. which list a request belongs to
for (const h of ["www.puroclassico.com", "puroclassico.com", "fb.puroclassico.com", "manifest-bq9.pages.dev", "v9-preview.manifest-bq9.pages.dev"]) assert.equal(dbFor(`https://${h}/unsubscribe`), PURO_DB, h);
for (const h of ["www.archive-finds.com", "archive-finds.com", "archive.manifest-bq9.pages.dev"]) assert.equal(dbFor(`https://${h}/unsubscribe`), ARCH_DB, h);
assert.equal(dbFor("not a url"), PURO_DB);
assert.deepEqual([PURO_DB.members, PURO_DB.sends, PURO_DB.events, PURO_DB.salt], ["profiles", "email_sends", "email_events", ""], "Puro Classico's list is as it was");
assert.deepEqual([ARCH_DB.members, ARCH_DB.sends, ARCH_DB.events, ARCH_DB.salt], ["archive_members", "archive_email_sends", "archive_email_events", "archive:"], "Wishifinds' list is as it was");
const db = dbFor(`https://${WWW}/unsubscribe`);
for (const h of [WWW, PREVIEW, "oldmoney.localhost"]) assert.equal(dbFor(`https://${h}/api/email-hook`), db, h);
assert.deepEqual([db.key, db.members, db.sends, db.events, db.salt, db.name], ["oldmoney", "oldmoney_members", "oldmoney_email_sends", "oldmoney_email_events", "oldmoney:", "Old Money Sheet"]);
assert.equal(db.what, "the weekly edit, saved-find alerts and other Old Money Sheet emails");

// the unsubscribe key: each list has its own, so a link from one site never works on another's list
const T = { puro: hex(UID), archive: hex("archive:" + UID), oldmoney: hex("oldmoney:" + UID) };
for (const [k, d] of [["puro", PURO_DB], ["archive", ARCH_DB], ["oldmoney", db]])
  for (const t of Object.keys(T)) assert.equal(await checkToken(ENV, UID, T[t], d), t === k ? "ok" : "invalid", `a ${t} key on the ${k} list`);

// ---------------------------------------------------------------- 3. the Python side signs what the functions accept
const PY = `
import json, sys
from urllib.parse import urlsplit
sys.path.insert(0, "scripts")
import niche_mailer as N
M = N.setup("oldmoney")
import mail_links
sid = mail_links.new_send_id()
print(json.dumps({"token": N.token("${UID}"), "name": N.S["name"], "site": N.S["site"], "host": N.S["host"], "sender": M.FROM["automated"], "from_name": M.FROM_NAME,
  "tables": M.T, "weekday": M.PICKS_WEEKDAY, "partner_only": M.ALERTS_PARTNER_ONLY, "default_agent": M.DEFAULT_AGENT,
  "link": mail_links.track(sid, "weekly", "card-1", N.S["site"] + "/product/123"),
  "agents": {k: [a[1], mail_links.track(sid, "welcome", "coupon", a[1]), bool(M.ALLOW.match(urlsplit(a[1]).hostname))] for k, a in M.AGENTS.items() if a[1]},
  "allow": {h: bool(M.ALLOW.match(h)) for h in ("www.oldmoneysheet.com", "oldmoneysheet.com", "www.puroclassico.com", "fb.puroclassico.com", "www.archive-finds.com", "evil.com")},
  "campaigns": {k: v["campaign"] for k, v in M.TEMPLATES.items()}, "variants": [v[0] for v in M.VARIANTS], "best": M.stream_best(1, 2, 3)}))
`;
let py = null;
try {
  py = JSON.parse(execFileSync("python3", ["-c", PY], { cwd: new URL("..", import.meta.url), encoding: "utf8",
    env: { ...process.env, UNSUB_SECRET: SECRET, PLUNK_API_KEY: "", SUPABASE_SERVICE_KEY: "", OLDMONEY_PLUNK_API_KEY: "", NICHE_FROM: "", OLDMONEY_FROM: "" } }));
} catch (e) { if (e.code === "ENOENT") console.log("python3 is not here: the Python checks are skipped"); else throw e; }
if (py) {
  assert.equal(py.token, T.oldmoney, "the mailer's unsubscribe key is the one the page accepts");
  assert.deepEqual([py.name, py.site, py.host, py.sender, py.from_name], [om.mail.name, om.origin, om.bare, om.mail.from, om.mail.name], "the mailer reads the site from niche_hosts.js");
  assert.deepEqual([py.tables.members, py.tables.saves, py.tables.sends, py.tables.events, py.tables.state, py.tables.suppression, py.tables.views],
    [db.members, "oldmoney_saves", db.sends, db.events, "oldmoney_email_state", "email_suppression", null], "the mailer's tables are the functions' tables; the suppression list is shared");
  assert.deepEqual(py.allow, { "www.oldmoneysheet.com": true, "oldmoneysheet.com": true, "www.puroclassico.com": false, "fb.puroclassico.com": false, "www.archive-finds.com": false, "evil.com": false });
  assert.notEqual(py.weekday, 3, "not Thursday: Puro Classico's picks and Wishifinds' edit go then");
  assert.equal(py.default_agent, "oopbuy"); assert.equal(py.best, null, "Puro Classico's one-off email is off here");
  for (const c of Object.values(py.campaigns)) assert.match(c, /^[a-z0-9][a-z0-9-]{0,31}$/);
}

// ---------------------------------------------------------------- 4. the click tracker
const b64u = buf => Buffer.from(buf).toString("base64url");
const sidNow = () => { const b = Buffer.alloc(16); b.writeUIntBE(Date.now(), 0, 6); randomBytes(10).copy(b, 6); b[6] = 0x70 | (b[6] & 0x0f); b[8] = 0x80 | (b[8] & 0x3f); return b64u(b); };
const signed = (host, campaign, link, dest, sid = sidNow()) =>
  `https://${host}/e/${sid}/${campaign}/${link}?u=${encodeURIComponent(dest)}&h=${createHmac("sha256", "e1:" + SECRET).update(`${sid}|${campaign}|${link}|${dest}`).digest("base64url").slice(0, 16)}`;
async function click(url) {
  fresh();
  const res = await tracker.onRequest(ctxOf(new Request(url, { headers: { "user-agent": "test", "cf-connecting-ip": "203.0.113.7" } }), ENV));
  await settle();
  return { status: res.status, to: res.headers.get("location"), logged: calls.filter(c => c.method === "POST").map(c => [c.table, c.body.type, c.body.link]) };
}
answer = () => new Response(null, { status: 201 });
let r = await click(signed(WWW, "weekly", "card-1", "https://www.oldmoneysheet.com/product/123"));
assert.equal(r.status, 302);
assert.equal(r.to, "https://www.oldmoneysheet.com/product/123?utm_source=email&utm_medium=email&utm_campaign=weekly&utm_content=card-1", "the site's own pages get the campaign tags");
assert.deepEqual(r.logged, [["oldmoney_email_events", "click", "card-1"]], "its clicks go to its own table");
r = await click(signed(PREVIEW, "weekly", "card-2", "https://www.oldmoneysheet.com/spreadsheet"));
assert.deepEqual(r.logged, [["oldmoney_email_events", "click", "card-2"]]);
r = await click(`https://${WWW}/e/${sidNow()}/weekly/card-1?u=${encodeURIComponent("https://evil.example/x")}&h=0000000000000000`);
assert.deepEqual([r.to, r.logged.length], [`https://${WWW}/`, 0], "a bad link lands on the site's homepage");
r = await click(`https://${PREVIEW}/e/nope/weekly/card-1?u=x`);
assert.equal(r.to, `https://${PREVIEW}/`, "on the preview: the preview's homepage");
r = await click(signed(WWW, "weekly", "card-1", "https://www.oldmoneysheet.com/product/123").replace(/h=.*/, "h=AAAAAAAAAAAAAAAA"));
assert.deepEqual([r.to.startsWith("https://www.oldmoneysheet.com/product/123?utm_source=email"), r.logged.length], [true, 0], "a changed link is not logged");
fresh();
const pix = await tracker.onRequest(ctxOf(new Request(`https://${WWW}/e/o/${sidNow()}/weekly.gif`), ENV)); await settle();
assert.equal(pix.headers.get("content-type"), "image/gif"); assert.deepEqual(tables(), ["oldmoney_email_events"]);
// Puro Classico's and Wishifinds' links: as before
r = await click(signed("www.puroclassico.com", "newsletter", "card-1", "https://www.puroclassico.com/product/123"));
assert.deepEqual([r.to, r.logged], ["https://www.puroclassico.com/product/123?utm_source=email&utm_medium=email&utm_campaign=newsletter&utm_content=card-1", [["email_events", "click", "card-1"]]]);
r = await click(signed("www.archive-finds.com", "weekly", "card-1", "https://www.archive-finds.com/product/123"));
assert.deepEqual([r.to, r.logged], ["https://www.archive-finds.com/product/123?utm_source=email&utm_medium=email&utm_campaign=weekly&utm_content=card-1", [["archive_email_events", "click", "card-1"]]]);
r = await click("https://www.puroclassico.com/e/nope/x/y"); assert.equal(r.to, "https://www.puroclassico.com/");
r = await click("https://www.archive-finds.com/e/nope/x/y"); assert.equal(r.to, "https://www.archive-finds.com/");
if (py) {
  r = await click(py.link);
  // (its domain is Bob Grisch's site since 3 Dec 2026 and its timer is paused: the link still opens, the click has no list to go to)
  assert.equal(r.to, "https://www.oldmoneysheet.com/product/123?utm_source=email&utm_medium=email&utm_campaign=weekly&utm_content=card-1", "a link the mailer signed is accepted");
  for (const [k, [dest, link, ok]] of Object.entries(py.agents)) {
    assert.ok(ok, `${k}: the mailer may link to its sign-up page`);
    r = await click(link);
    assert.deepEqual([r.to, r.logged.length], [new URL(dest).toString(), 1], `${k}: the tracker sends the member on to the agent`);
  }
}

// ---------------------------------------------------------------- 5. sign-in codes
const post = (host, body, { origin = "https://" + host, ip = "198.51.100." + (1 + Math.floor(Math.random() * 250)), env = ENV } = {}) => {
  fresh();
  return auth.onRequestPost(ctxOf(new Request(`https://${host}/api/niche-auth`, { method: "POST", headers: { origin, "content-type": "application/json", "cf-connecting-ip": ip }, body: typeof body === "string" ? body : JSON.stringify(body) }), env));
};
const authAnswer = c => c.url.endsWith("/auth/v1/admin/users") ? new Response("{}", { status: 422 })
  : c.url.endsWith("/auth/v1/admin/generate_link") ? { properties: { email_otp: "12345678" } }
  : c.url.includes("useplunk.com") ? { success: true } : new Response("no", { status: 500 });
answer = authAnswer;
assert.equal(auth.ready(ENV, "oldmoney"), true); assert.equal(auth.ready({ SUPABASE_SERVICE_KEY: "x" }, "oldmoney"), false);
assert.equal(auth.ready({ OLDMONEY_PLUNK_API_KEY: "x" }, "oldmoney"), false); assert.equal(auth.ready(ENV, "puro"), false); assert.equal(auth.ready(ENV, ""), false);
const get = async (host, env) => (await auth.onRequestGet({ request: new Request(`https://${host}/api/niche-auth`), env })).json();
assert.deepEqual(await get(WWW, ENV), { email: true }); assert.deepEqual(await get(WWW, { SUPABASE_SERVICE_KEY: "x" }), { email: false });
assert.deepEqual(await get("www.puroclassico.com", ENV), { email: false });
let res = await post(WWW, { email: "a@example.com" }, { env: { SUPABASE_SERVICE_KEY: "x", ARCHIVE_PLUNK_API_KEY: "his", PLUNK_API_KEY: "puro" } });
assert.equal(res.status, 503, "without the site's own Plunk key there is no sign-in, whatever other keys exist"); assert.equal(calls.length, 0);
for (const [host, origin] of [["www.puroclassico.com", "https://www.puroclassico.com"], ["www.archive-finds.com", "https://www.archive-finds.com"], [WWW, "https://www.puroclassico.com"], [WWW, "https://evil.example"], [WWW, ""]]) {
  res = await post(host, { email: "a@example.com" }, { origin });
  assert.equal(res.status, 403, `${host} from ${origin || "no origin"}`); assert.equal(calls.length, 0);
}
for (const bad of ["", "nope", "a@b", "a b@example.com", "x".repeat(250) + "@example.com"]) { res = await post(WWW, { email: bad }); assert.equal(res.status, 400, bad.slice(0, 20)); assert.equal(calls.length, 0); }
res = await post(WWW, JSON.stringify({ email: "a@example.com", pad: "x".repeat(2100) })); assert.equal(res.status, 413);
assert.equal((await auth.onRequest()).status, 405);

res = await post(WWW, { email: " New.Member@Example.com ", optin: true });
assert.deepEqual([res.status, await res.json()], [200, { ok: true, len: 8 }]);
assert.deepEqual(calls.map(c => c.url.replace(SUPA, "")), ["/auth/v1/admin/users", "/auth/v1/admin/generate_link", "https://next-api.useplunk.com/v1/send"]);
assert.deepEqual(calls[0].body, { email: "new.member@example.com", email_confirm: false, user_metadata: { marketing_opt_in: true, joined_on: "oldmoneysheet.com" } });
assert.deepEqual(calls[1].body, { type: "magiclink", email: "new.member@example.com" });
const sent = calls[2];
assert.equal(sent.headers.Authorization, "Bearer " + PLUNK, "the code goes out through the site's own Plunk project");
assert.deepEqual([sent.body.to, sent.body.subject, sent.body.from], ["new.member@example.com", "Your Old Money Sheet code: 12345678", { name: "Old Money Sheet", email: "hello@oldmoneysheet.com" }]);
const LINK = `https://${WWW}/#afx-otp=12345678&amp;e=new.member%40example.com`;   // on a preview or local host: that host
assert.ok(sent.body.body.includes(`href="${LINK}"`), "the button opens the site with the code");
assert.ok(sent.body.body.includes(`Type it on ${WWW} to sign in`) && sent.body.body.includes(">12345678<"));
res = await post(PREVIEW, { email: "preview@example.com" }, { env: { ...ENV, OLDMONEY_FROM: " hi@oldmoneysheet.com " } });
assert.equal(res.status, 200);
assert.ok(calls[2].body.body.includes(`href="https://${PREVIEW}/#afx-otp=12345678&amp;e=preview%40example.com"`) && calls[2].body.body.includes(`Type it on ${PREVIEW} to sign in`), "on the preview the button opens the preview");
assert.equal(calls[2].body.from.email, "hi@oldmoneysheet.com", "OLDMONEY_FROM changes the sender");
assert.equal(calls[0].body.user_metadata.marketing_opt_in, false);
// limits: 3 codes per address in 15 minutes, 6 per network address in 10 minutes
for (let i = 0; i < 3; i++) assert.equal((await post(WWW, { email: "often@example.com" })).status, 200, "code " + (i + 1));
res = await post(WWW, { email: "often@example.com" }); assert.equal(res.status, 429); assert.equal(calls.length, 0);
for (let i = 0; i < 6; i++) assert.equal((await post(WWW, { email: `p${i}@example.com` }, { ip: "192.0.2.9" })).status, 200);
assert.equal((await post(WWW, { email: "p7@example.com" }, { ip: "192.0.2.9" })).status, 429);
// failures answer 503 with a short reason, never a code
answer = c => c.url.endsWith("/generate_link") ? new Response(JSON.stringify({ msg: "nope" }), { status: 500 }) : authAnswer(c);
res = await post(WWW, { email: "f1@example.com" }); assert.equal(res.status, 503); assert.match((await res.json()).why, /^auth 500/); assert.ok(!calls.some(c => c.url.includes("useplunk")));
answer = c => c.url.includes("useplunk.com") ? new Response(JSON.stringify({ error: { message: "domain not verified" } }), { status: 403 }) : authAnswer(c);
res = await post(WWW, { email: "f2@example.com" }); const fail = await res.json();
assert.deepEqual([res.status, fail.why], [503, "plunk 403: domain not verified"]); assert.ok(!JSON.stringify(fail).includes("12345678"));
const mailHtml = auth.codeEmail(om, "12345678", "https://www.oldmoneysheet.com/#afx-otp=12345678&e=a%40b.co", "oldmoneysheet.com");
for (const t of [mailHtml, read("functions/api/niche-auth.js")]) { assert.ok(!DASHES.test(t), "no em or en dash"); }
assert.ok(!BANNED.test(mailHtml.replace(/<[^>]+>/g, " ")), "copy rules");
for (const s of ["#FAF7F0", "#14213D", "Georgia", "Old Money Sheet", "Your sign-in code"]) assert.ok(mailHtml.includes(s), s);

// ---------------------------------------------------------------- 6. the unsubscribe page
const member = { email: "member@example.com", marketing_opt_in: true, unsubscribed_at: null };
const supa = row => c => c.table === "email_suppression" ? [] : c.method === "PATCH" ? [{ id: UID, email: row.email }] : /_members$|^profiles$/.test(c.table || "") ? [row] : [];
const page = async (host, token, { method = "GET", via = "", row = member } = {}) => {
  fresh(); answer = supa(row);
  const url = `https://${host}/unsubscribe?u=${UID}&t=${token}`;
  const req = method === "GET" ? new Request(url) : new Request(url, { method, headers: { "content-type": "application/x-www-form-urlencoded" }, body: via ? "via=" + via : "List-Unsubscribe=One-Click" });
  const out = await (method === "GET" ? unsub.onRequestGet : unsub.onRequestPost)(ctxOf(req, ENV));
  await settle();
  return { status: out.status, text: await out.text(), tables: tables(), writes: calls.filter(c => c.method !== "GET").map(c => c.method + " " + c.table) };
};
let pg = await page(WWW, T.oldmoney);
assert.equal(pg.status, 200); assert.ok(pg.text.includes("You will stop getting the weekly edit, saved-find alerts and other Old Money Sheet emails."));
assert.deepEqual([pg.tables, pg.writes], [["oldmoney_members", "email_suppression"], []], "a GET reads the site's own list and changes nothing");
for (const t of [T.puro, T.archive]) assert.equal((await page(WWW, t)).status, 400, "another site's link does not work here");
assert.equal((await page("www.puroclassico.com", T.oldmoney)).status, 400); assert.equal((await page("www.archive-finds.com", T.oldmoney)).status, 400);
pg = await page(WWW, T.oldmoney, { method: "POST" });
assert.deepEqual([pg.status, pg.text], [200, "OK"]);
assert.deepEqual(pg.writes, ["PATCH oldmoney_members", "POST oldmoney_email_events"], "one-click: off on the site's own list, logged in its own table");
assert.ok(pg.tables.every(t => t.startsWith("oldmoney_")), "Puro Classico's and Wishifinds' lists are not touched: " + pg.tables);
assert.equal((await page(WWW, T.puro, { method: "POST" })).status, 400);
const off = { ...member, marketing_opt_in: false, unsubscribed_at: "2026-12-01T10:00:00Z" };
pg = await page(WWW, T.oldmoney, { method: "POST", via: "undo", row: off });
assert.ok(pg.text.includes("You'll get the weekly edit and saved-find alerts again.")); assert.deepEqual(pg.writes, ["PATCH oldmoney_members", "POST oldmoney_email_events"]);
// the other two sites: the same words and tables as before
pg = await page("www.puroclassico.com", T.puro);
assert.ok(pg.text.includes("You will stop getting our weekly picks, saved-find alerts and other emails.")); assert.deepEqual(pg.tables, ["profiles", "email_suppression"]);
pg = await page("www.puroclassico.com", T.puro, { method: "POST", via: "undo", row: off });
assert.ok(pg.text.includes("You'll get our weekly picks and saved-find alerts again.")); assert.deepEqual(pg.writes, ["PATCH profiles", "POST email_events"]);
pg = await page("www.archive-finds.com", T.archive, { method: "POST", via: "undo", row: off });
assert.ok(pg.text.includes("You'll get the weekly edit and saved-find alerts again.")); assert.deepEqual(pg.writes, ["PATCH archive_members", "POST archive_email_events"]);
pg = await page("www.archive-finds.com", T.archive, { method: "POST" }); assert.deepEqual(pg.writes, ["PATCH archive_members", "POST archive_email_events"]);

// ---------------------------------------------------------------- 7. the Plunk webhook
const hookPost = async (host, body) => {
  fresh();
  answer = c => c.table === db.sends || c.table === "email_sends" || c.table === "archive_email_sends" ? [] : c.method === "GET" ? [{ id: UID }] : c.method === "POST" && /events/.test(c.table) ? [{ id: 1 }] : [];
  const out = await hook.onRequest(ctxOf(new Request(`https://${host}/api/email-hook`, { method: "POST", headers: { authorization: "Bearer hook-secret", "content-type": "application/json" }, body: JSON.stringify(body) }), ENV));
  await settle();
  return { status: out.status, tables: tables() };
};
const complaint = { type: "email.complaint", email: "Member@Example.com", emailId: "em_1", feedbackType: "abuse" };
let hk = await hookPost(WWW, complaint);
assert.deepEqual([hk.status, hk.tables], [200, ["oldmoney_email_sends", "oldmoney_members", "oldmoney_email_events", "email_suppression", "oldmoney_members"]],
  "a complaint on the site's Plunk project: its own log and list, and the shared suppression list");
hk = await hookPost("www.puroclassico.com", complaint); assert.deepEqual(hk.tables, ["email_sends", "profiles", "email_events", "email_suppression", "profiles"]);
hk = await hookPost("www.archive-finds.com", complaint); assert.deepEqual(hk.tables, ["archive_email_sends", "archive_members", "archive_email_events", "email_suppression", "archive_members"]);
fresh();
assert.equal((await hook.onRequest(ctxOf(new Request(`https://${WWW}/api/email-hook`, { method: "POST", headers: { authorization: "Bearer wrong" }, body: "{}" }), ENV))).status, 401);

// ---------------------------------------------------------------- 8. the files around it
const sql = read("scripts/oldmoney_accounts.sql");
for (const t of Object.values(nicheDb(om)).filter(v => /^oldmoney_/.test(v))) assert.ok(sql.includes(`create table if not exists public.${t} (`), `the SQL makes ${t}`);
for (const f of ["oldmoney_delete_me", "purge_oldmoney_email"]) assert.ok(sql.includes(`create or replace function public.${f}()`), f);
assert.equal((sql.match(/^create table (?!if not exists)/gm) || []).length, 0); assert.equal((sql.match(/^create (unique )?index (?!if not exists)/gm) || []).length, 0);
const made = [...sql.matchAll(/^create policy ("[^"]+") on (\S+)/gm)].map(m => m[1] + m[2]), dropped = [...sql.matchAll(/^drop policy if exists ("[^"]+") on ([^;\s]+)/gm)].map(m => m[1] + m[2]);
assert.ok(made.length === 7 && made.every(p => dropped.includes(p)), "safe to run twice: every policy is dropped first");
assert.ok(!/archive/i.test(sql.replace("scripts/archive_accounts.sql", "").replace("Wishifinds' (archive_*)", "")), "nothing of Wishifinds' tables in it");
if (py) assert.equal(execFileSync("python3", ["scripts/niche_mailer.py", "oldmoney", "sql"], { cwd: new URL("..", import.meta.url), encoding: "utf8" }), sql, "the sql mode prints this file for its own key");
const wf = read(".github/workflows/niche-email.yml");
for (const s of ["PLUNK_API_KEY: ${{ secrets.OLDMONEY_PLUNK_API_KEY }}", 'python scripts/niche_mailer.py "$SITE" "$MODE"', "SITE: oldmoney", "cancel-in-progress: false"]) assert.ok(wf.includes(s), "the workflow: " + s);
assert.ok(!/secrets\.(PLUNK_API_KEY|ARCHIVE_PLUNK_API_KEY)\b/.test(wf), "the workflow never uses another site's Plunk key");
assert.match(read("functions/_middleware.js"), /\|niche-auth\|/, "the middleware lets /api/niche-auth through (its PASS list)");
for (const f of ["scripts/niche_mailer.py", "scripts/oldmoney_accounts.sql", ".github/workflows/niche-email.yml", "functions/api/niche-auth.js", "functions/_lib/niche_hosts.js", "scripts/test_niche_mail.mjs"])
  assert.ok(!/[\u2012-\u2015\u200b-\u200d\ufeff]/.test(read(f)), `${f}: no dash or zero-width characters`);
console.log(`niche mail ok: ${NICHE_HOSTS.filter(s => s.mail).length} site with its own list, ${py ? Object.keys(py.agents).length + " agent links and the mailer's keys checked" : "Python checks skipped"}`);
