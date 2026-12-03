// His track.js patch (trackPatch in functions/_lib/archive.js): every line it changes must still be in track.js, or a
// visit on Archive Finds would be counted by the old, looser rules. Run: node scripts/test_archive_track.mjs
// Counted strictly (owner, 3 Dec 2026): real use (a tap, a wheel turn or a key, and 3 seconds on screen), one Buy per find
// a visit, live check-ins only within a minute of real use.
import assert from "node:assert/strict";
import fs from "node:fs";
import { trackPatch } from "../functions/_lib/archive.js";

const raw = fs.readFileSync(new URL("../track.js", import.meta.url), "utf8");
const p = trackPatch(raw);
for (const s of ["vBeat = 0, vLive = 0, vVis", "if (!V || !V.u || V.a < 3000) return;", "JSON.stringify({ u: 1, s: V.s,",
  "if (V.bi.indexOf(bi) >= 0) return;", "Date.now() - (V.ri || 0) < 60000", "[\"pointerdown\", \"touchstart\", \"wheel\", \"keydown\"]",
  "e.isTrusted === false"]) assert.ok(p.includes(s), "track.js patch did not apply: " + s);
assert.ok(!p.includes("if (V && V.a - vBeat >= 120000) { vBeat = V.a; vSend(); }"), "the old 2-minute beacon is still there");
new Function(p);                                    // still a valid script
assert.equal(raw.includes("u: 1"), false);          // Puro Classico's own track.js is not changed
console.log("archive track patch: all tests passed");
