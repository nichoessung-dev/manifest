// A creator's live numbers page (owner, 29 Nov 2026): /c/<code> for the codes in functions/_lib/creators.js. Their
// personal link with a copy button, then visits, buyers, Buy clicks and sign-ups through it (today, 7 days, since the
// start) and the last 14 days, from /api/creator, every minute. Counts only, so it can be shared with the creator.
import { creatorOf } from "../_lib/creators.js";
const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

export async function onRequestGet({ params, request }) {
  const code = String(params.code || "").toLowerCase().replace(/[^a-z0-9_-]/g, "").slice(0, 24);
  const c = creatorOf(code);
  if (!c) return new Response("Not found", { status: 404, headers: { "content-type": "text/plain; charset=utf-8" } });
  const origin = new URL(request.url).origin, link = `${new URL(request.url).host.replace(/^www\./, "")}/r/${code}`;   // short, so it fits a phone
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(c.name)} on Puro Classico</title><meta name="robots" content="noindex, nofollow"><link rel="icon" href="/favicon.png?v=4">
<link rel="preload" href="/fonts/inter-latin.woff2" as="font" type="font/woff2" crossorigin>
<style>
@font-face{font-family:Inter;font-weight:100 900;font-display:swap;src:url(/fonts/inter-latin.woff2) format("woff2")}
:root{--bg:#F6F6F4;--card:#FFFFFF;--ink:#0A0A0A;--mut:#6B6B6B;--line:rgba(10,10,10,.09);--acc:#1F3A5F;--soft:#EEF1F5;color-scheme:light dark}
@media (prefers-color-scheme:dark){:root{--bg:#0A0A0A;--card:#141414;--ink:#F2F2F2;--mut:#A1A1A1;--line:rgba(255,255,255,.1);--acc:#9DB7DA;--soft:#1C2430}}
*{box-sizing:border-box}html,body{margin:0;background:var(--bg);color:var(--ink)}
body{font:400 15px/1.45 Inter,system-ui,-apple-system,"Segoe UI",sans-serif;-webkit-font-smoothing:antialiased}
main{max-width:760px;margin:0 auto;padding:28px 16px calc(32px + env(safe-area-inset-bottom))}
h1{margin:0;font-size:26px;line-height:1.2;font-weight:700;letter-spacing:-.01em}
.sub{margin:6px 0 0;color:var(--mut);font-size:14px}
.card{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:16px;margin:16px 0 0}
.lk{display:flex;align-items:center;gap:10px;flex-wrap:wrap}.lk code{flex:1;min-width:0;font:600 16px/1.3 ui-monospace,SFMono-Regular,Menlo,monospace;overflow-wrap:anywhere}
button{font:600 14px/1 Inter,system-ui,sans-serif;height:40px;padding:0 16px;border-radius:999px;border:0;background:var(--ink);color:var(--bg);cursor:pointer}
button.on{background:var(--acc)}
.lab{margin:0 0 10px;font-size:12px;font-weight:600;letter-spacing:.08em;text-transform:uppercase;color:var(--mut)}
.kpis{display:grid;grid-template-columns:repeat(4,1fr);gap:10px}
@media (max-width:620px){.kpis{grid-template-columns:repeat(2,1fr)}}
.k{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:14px}
.k b{display:block;font-size:30px;line-height:1.1;font-weight:700;font-variant-numeric:tabular-nums}
.k span{display:block;margin-top:4px;color:var(--mut);font-size:13px}.k em{font-style:normal;color:var(--ink);font-weight:600}
table{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums}th,td{padding:8px 6px;text-align:right;border-bottom:1px solid var(--line);font-size:14px}
th:first-child,td:first-child{text-align:left}th{color:var(--mut);font-weight:600;font-size:12px;letter-spacing:.04em}
td.z{color:var(--mut)}.bar{display:inline-block;height:8px;border-radius:4px;background:var(--acc);vertical-align:middle;margin-right:8px;opacity:.85}
.ag{display:flex;flex-wrap:wrap;gap:8px}.ag span{background:var(--soft);border-radius:999px;padding:6px 12px;font-size:13px}
.note{margin:14px 0 0;color:var(--mut);font-size:13px}
.live{display:inline-flex;align-items:center;gap:6px;color:var(--mut);font-size:13px}.live i{width:8px;height:8px;border-radius:50%;background:#2E9E5B}
</style></head><body><main>
<h1>${esc(c.name)} on Puro Classico</h1>
<p class="sub">Everything that came through ${esc(c.name)}'s personal link since ${esc(c.since)}. <span class="live"><i aria-hidden="true"></i><span id="upd">Loading</span></span></p>
<div class="card"><p class="lab">Personal link</p><div class="lk"><code id="lk">${esc(link)}</code><button type="button" id="cp">Copy</button></div>
<p class="note">It opens ${c.land === "/" ? "the homepage" : esc(c.land)}. Everything a visitor does on the site for 30 days after tapping it counts here, and a sign-up stays counted for good.</p></div>
<div class="card"><p class="lab">Today</p><div class="kpis" id="today"></div></div>
<div class="card"><p class="lab">Last 7 days</p><div class="kpis" id="d7"></div></div>
<div class="card"><p class="lab">Since the start</p><div class="kpis" id="total"></div></div>
<div class="card"><p class="lab">Day by day (UTC)</p><table><thead><tr><th scope="col">Day</th><th scope="col">Visits</th><th scope="col">Buy clicks</th><th scope="col">Sign-ups</th></tr></thead><tbody id="days"></tbody></table></div>
<div class="card"><p class="lab">Buy clicks by agent</p><div class="ag" id="ag"><span>None yet</span></div>
<p class="note">Visits: people who opened the link. Buyers: visits with at least one Buy click. Buy clicks: taps on Buy that open a find on a shopping agent, up to 30 days after the visit. Shopping agents do not report orders per link, so Buy clicks are the closest count of sales. Sign-ups: new accounts made after opening the link.</p></div>
</main>
<script>
(function(){
  var C=${JSON.stringify(code)}, $=function(i){return document.getElementById(i)};
  $("cp").addEventListener("click",function(){var b=this,t=$("lk").textContent,d=function(){b.textContent="Copied";b.classList.add("on");setTimeout(function(){b.textContent="Copy";b.classList.remove("on")},1400)};try{navigator.clipboard.writeText("https://"+t).then(d,d)}catch(e){d()}});
  var f=function(n){return Number(n||0).toLocaleString("en-US")};
  function kp(o,key){return '<div class="k"><b>'+f(o.visits[key])+'</b><span>Visits</span></div><div class="k"><b>'+f(o.buyers[key])+'</b><span>Buyers</span></div>'+
    '<div class="k"><b>'+f(o.clicks[key])+'</b><span>Buy clicks</span></div><div class="k"><b>'+f(o.signups[key])+'</b><span>Sign-ups</span></div>'}
  function draw(o){
    if(!o||!o.ready){$("upd").textContent="Numbers not available right now";return}
    $("today").innerHTML=kp(o,"today");$("d7").innerHTML=kp(o,"d7");$("total").innerHTML=kp(o,"total");
    var mx=Math.max.apply(null,o.daily.map(function(d){return d[1]}).concat([1]));
    $("days").innerHTML=o.daily.filter(function(d){return d[0]>=o.since}).reverse().map(function(d){var w=Math.round(60*d[1]/mx);
      return '<tr><td>'+d[0].slice(5).replace("-","/")+'</td><td'+(d[1]?'':' class="z"')+'>'+(d[1]?'<span class="bar" style="width:'+Math.max(2,w)+'px"></span>':'')+f(d[1])+'</td><td'+(d[2]?'':' class="z"')+'>'+f(d[2])+'</td><td'+(d[3]?'':' class="z"')+'>'+f(d[3])+'</td></tr>'}).join("");
    $("ag").innerHTML=o.agents.length?o.agents.map(function(a){return '<span>'+a[0].charAt(0).toUpperCase()+a[0].slice(1)+' '+f(a[1])+'</span>'}).join(""):'<span>None yet</span>';
    var t=new Date(o.updated);$("upd").textContent="Live, updated "+t.toLocaleTimeString([], {hour:"2-digit",minute:"2-digit"});
  }
  function load(){fetch("/api/creator?c="+C,{cache:"no-store"}).then(function(r){return r.json()}).then(draw).catch(function(){$("upd").textContent="Numbers not available right now"})}
  load();setInterval(function(){if(!document.hidden)load()},60000);
})();
</script></body></html>`;
  return new Response(html, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "x-robots-tag": "noindex, nofollow" } });
}
