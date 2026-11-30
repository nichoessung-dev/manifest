// Haul Helper build: node tools/build.mjs
// 1. Syncs manifest.json from the config files: host_permissions from config/sites.js (plus the rates file) and the
//    content script matches from config/agents.js (plus the marketplaces). Adding a connected site is one line in
//    config/sites.js, then this build.
// 2. Checks the copy (the extension, store/, the site pages in site/, tests/ and tools/): no em or en dashes, none of the words the owner
//    keeps out of copy, and the store limits (name 75, description 132 characters; the listing's short description too).
// 3. Zips the extension root to haul-helper-v<major.minor>.zip (v1.1 for 1.1.0, v1.1.2 for 1.1.2), manifest.json at the
//    top: ready for Load unpacked and the store.
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const SRC = path.join(ROOT, "src"), STORE = path.join(ROOT, "store"), SITE = path.join(ROOT, "site");
const MARKETS = ["weidian.com", "taobao.com", "tmall.com", "tmall.hk", "1688.com"];
const RATES = "https://open.er-api.com/*";
let problems = 0;
const fail = msg => { problems++; console.error("PROBLEM  " + msg); };

// ----- 1. config -> manifest
const box = { encodeURIComponent };
box.self = box;
vm.createContext(box);
for (const f of ["config/sites.js", "config/agents.js"]) vm.runInContext(fs.readFileSync(path.join(SRC, f), "utf8"), box, { filename: f });
const sites = box.HH_SITES, agents = box.HH_AGENTS;
for (const s of sites) {
  if (!/^[a-z0-9]+$/.test(s.id)) fail(`site id "${s.id}": letters and digits only`);
  if (!/^https:\/\/[a-z0-9.-]+$/.test(s.origin)) fail(`site ${s.id}: origin must be https://host with no path`);
  if (!/\{storefront\}/.test(s.qc) || !/\{id\}/.test(s.qc) || !/[?&]cached=1(?:&|$)/.test(s.qc)) fail(`site ${s.id}: qc needs {storefront}, {id} and cached=1`);
  if (!/\{id\}/.test(s.find)) fail(`site ${s.id}: find needs {id}`);
}
const mpath = path.join(SRC, "manifest.json");
const manifest = JSON.parse(fs.readFileSync(mpath, "utf8"));
const hosts = [...new Set(sites.map(s => s.origin + "/*").concat(RATES))];
const agentHosts = agents.ORDER.flatMap(id => agents.AGENTS[id].hosts);
const matches = [...new Set(MARKETS.concat(agentHosts).map(d => `*://*.${d}/*`))];
const before = JSON.stringify(manifest);
manifest.host_permissions = hosts;
manifest.content_scripts[0].matches = matches;
if (JSON.stringify(manifest) !== before) {
  fs.writeFileSync(mpath, JSON.stringify(manifest, null, 2) + "\n");
  console.log("manifest.json updated: host_permissions and content script matches synced from the config");
} else console.log("manifest.json already in sync");

// ----- 2. checks
if (manifest.name.length > 75) fail(`name is ${manifest.name.length} characters (75 max)`);
if (manifest.description.length > 132) fail(`description is ${manifest.description.length} characters (132 max)`);
if (!/^\d+\.\d+\.\d+$/.test(manifest.version)) fail(`version "${manifest.version}" is not major.minor.patch`);
{ // the listing's short description: the line under its "## Short description" heading
  const md = fs.existsSync(path.join(STORE, "listing.md")) ? fs.readFileSync(path.join(STORE, "listing.md"), "utf8") : "";
  const m = md.match(/^## Short description[^\n]*\n+([^\n]+)/m);
  if (!m) fail("store/listing.md has no short description");
  else if (m[1].trim().length > 132) fail(`listing short description is ${m[1].trim().length} characters (132 max)`);
}
for (const f of Object.values(manifest.icons)) if (!fs.existsSync(path.join(SRC, f))) fail(`missing icon ${f}`);
const TEXT = /\.(js|mjs|json|html|css|md|txt)$/;
const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
for (const f of [SRC, STORE, SITE, path.join(ROOT, "tests"), path.join(ROOT, "tools")].filter(d => fs.existsSync(d)).flatMap(walk).filter(f => TEXT.test(f))) {
  const lines = fs.readFileSync(f, "utf8").split("\n");
  lines.forEach((l, i) => {
    const where = `${path.relative(ROOT, f)}:${i + 1}`;
    if (/[\u2013\u2014]/.test(l)) fail(`${where} has an em or en dash`);
    if (/\breplicas?\b|\bfakes?\b|\b1:1\b/i.test(l)) fail(`${where} uses a word kept out of copy`);
  });
}
if (problems) { console.error(`\n${problems} problem(s): no zip made`); process.exit(1); }

// ----- 3. zip
const [maj, min, pat] = manifest.version.split(".");
const zip = path.join(ROOT, `haul-helper-v${maj}.${min}${+pat ? "." + pat : ""}.zip`);
fs.rmSync(zip, { force: true });
execFileSync("zip", ["-r", "-X", "-q", zip, ".", "-x", "*.DS_Store", "-x", "__MACOSX/*"], { cwd: SRC });
console.log(`zipped ${path.relative(ROOT, zip)} (${(fs.statSync(zip).size / 1024).toFixed(1)} KB)`);
