// The site's own agent tables, read from the site repo and run in a sandbox, so the extension is checked against the source
// of truth rather than against a copy:
//   siteAgents(): functions/_lib/site.js  REFS, AGENT_ORDER, DEFAULT_AGENT, AGENTS (link builders), SIGNUP
//   appAgents():  index.html              AGENT_REFS, AGENT_ORDER, DEFAULT_AGENT, AGENTS (the app's copy)
//   buy1Offers(): buy1.js                 table A, the new-user offers: { agent: [name, sign-up link, line, offer, code, more] }
//   qcBank():     data/qc_bank.json       { "weidian/123": [qc_count, stored photos] }
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const REPO = process.env.HH_REPO || "/home/user/manifest";
const SITE_JS = process.env.HH_SITE_JS || path.join(REPO, "functions/_lib/site.js");

function between(src, a, b, what) {
  const i = src.indexOf(a), j = src.indexOf(b, i);
  if (i < 0 || j < 0) throw new Error(`${what}: block not found`);
  return src.slice(i, j);
}
function siteAgents() {
  const src = fs.readFileSync(SITE_JS, "utf8");
  const code = between(src, "const REFS = {", "// keep AGENTS in AGENT_ORDER", "site.js").replace(/^export /gm, "")
    + "\n;this.out = { REFS, AGENT_ORDER, AGENTS, DEFAULT_AGENT: typeof DEFAULT_AGENT === 'undefined' ? AGENT_ORDER[0] : DEFAULT_AGENT,"
    + " SIGNUP: typeof SIGNUP === 'undefined' ? {} : SIGNUP };";
  const box = { encodeURIComponent };
  vm.runInNewContext(code, box);
  return box.out;
}
function appAgents() {
  const src = fs.readFileSync(path.join(REPO, "index.html"), "utf8");
  const code = between(src, "const AGENT_REFS = {", "/* re-sort AGENTS in place", "index.html")
    + "\n;this.out = { REFS: AGENT_REFS, AGENT_ORDER, AGENTS, DEFAULT_AGENT: typeof DEFAULT_AGENT === 'undefined' ? AGENT_ORDER[0] : DEFAULT_AGENT };";
  const box = { encodeURIComponent };
  vm.runInNewContext(code, box);
  return box.out;
}
function buy1Offers() {
  const src = fs.readFileSync(path.join(REPO, "buy1.js"), "utf8");
  const m = src.match(/var A = (\{[\s\S]*?\n\s*\});/);
  if (!m) throw new Error("buy1.js: table A not found");
  return vm.runInNewContext("(" + m[1] + ")", {});
}
function qcBank() { return JSON.parse(fs.readFileSync(path.join(REPO, "data/qc_bank.json"), "utf8")).items || {}; }
// One banked find with stored photos per marketplace (the given ids first, when they still have photos).
function qcPicks(prefer = {}) {
  const items = qcBank(), out = {};
  for (const pl of ["weidian", "taobao", "1688"]) {
    const want = prefer[pl], e = want && items[pl + "/" + want];
    if (e && e[1] > 0) { out[pl] = { id: want, count: e[0] || e[1], stored: e[1] }; continue; }
    const k = Object.keys(items).find(x => x.startsWith(pl + "/") && items[x][1] >= 3);
    if (k) out[pl] = { id: k.split("/")[1], count: items[k][0] || items[k][1], stored: items[k][1] };
  }
  return out;
}
// The price label the extension writes next to a CNY price: "≈ $180.07" (core.js fmtMoney with the same rules).
function fxLabel(cny, rate, cur) {
  const v = cny * rate, d = Math.abs(v) >= 1000 ? 0 : 2;
  return "≈ " + new Intl.NumberFormat("en-US", { style: "currency", currency: cur, minimumFractionDigits: d, maximumFractionDigits: d }).format(v);
}
module.exports = { REPO, siteAgents, appAgents, buy1Offers, qcBank, qcPicks, fxLabel };
