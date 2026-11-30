/* First Buy (owner, 30 Nov 2026: Oopbuy pays us per active user, "First-Buy step"): the first time a visitor taps a Buy
   button, a small sheet offers that agent's sign-up with our invite code and its new-user coupons before the find opens.
   Once per visitor (localStorage "pc.buy1"); a browser without storage never sees it. Any link to a find on an agent
   below counts as a Buy button (app, product pages, cards, the phone bar); sign-up links do not. track.js has counted
   the click by then (it listens first); the sheet opens the find with a button, so it is not counted twice.
   Also window.pcSignup: the sign-up link, coupon line and code per agent, for the app's coupon line under Buy and the
   tour's "Make your account" step. Not on Wishifinds (KakoBuy only, his own codes): it stops there. */
(function () {
  "use strict";
  var H = location.hostname;
  if (/archive-finds\.com$|^archive\./.test(H)) return;
  // [name, sign-up link with our code, coupon line, short offer, invite code, more]: the offers as each agent's sign-up page
  // states them (Oopbuy read on 30 Nov 2026: "¥3500 bonus coupon", shipping coupon up to 30% off); the same codes as
  // AGENT_REFS / AGENT_REG in index.html
  var A = {
    oopbuy: ["Oopbuy", "https://oopbuy.com/register?inviteCode=LHQC0OS8O", "Up to ¥3,500 in new-user coupons", "¥3,500", "LHQC0OS8O", "Plus a shipping coupon, up to 30% off"],
    mycnbox: ["MyCNBox", "https://mycnbox.com/login/main-login?inviteCode=AACPYA", "Up to $500 in new-user coupons", "$500", "AACPYA"],
    kakobuy: ["KakoBuy", "https://ikako.vip/r/w5war", "Up to $410 in new-user coupons", "$410", "w5war"],
    litbuy: ["Litbuy", "https://litbuy.com/register?inviteCode=N3GYNRNL7", "Up to $165 in shipping coupons", "$165", "N3GYNRNL7"],
    hipobuy: ["Hipobuy", "https://hipobuy.com/register?inviteCode=6DJ8GVKLE", "Up to $450 in new-user coupons", "$450", "6DJ8GVKLE"],
    joyagoo: ["Joyagoo", "https://joyagoo.com/register?ref=301083138", "Up to ¥1,200 in new-user coupons", "¥1,200", "301083138"],
    gtbuy: ["GTBuy", "https://gtbuy.com/register?inviteCode=KI06I91RM", "Up to $300 in new-user coupons", "$300", "KI06I91RM"]
  };
  var DOM = { "oopbuy.com": "oopbuy", "mycnbox.com": "mycnbox", "kakobuy.com": "kakobuy", "litbuy.com": "litbuy",
    "hipobuy.com": "hipobuy", "joyagoo.com": "joyagoo", "gtbuy.com": "gtbuy" };
  window.pcSignup = function (k) { var a = A[k]; return a ? { name: a[0], url: a[1], line: a[2], offer: a[3], code: a[4], more: a[5] || "" } : null; };

  var KEY = "pc.buy1";
  function seen() { try { return localStorage.getItem(KEY) === "1"; } catch (e) { return true; } }
  function mark() { try { localStorage.setItem(KEY, "1"); } catch (e) {} }
  function agentOf(a) {
    var h = (a.hostname || "").toLowerCase().replace(/^(www|m)\./, "");
    for (var d in DOM) if (h === d || h.slice(-d.length - 1) === "." + d) return DOM[d];
    return "";
  }
  // a link to a find, not a sign-up or home page: it names an item (the formats of every agent builder on the site)
  function isFind(href) {
    var u = href; try { u = decodeURIComponent(href); } catch (e) {}
    if (/\/register\b|\/login\b|main-login|ikako\.vip\/r\//i.test(u)) return false;
    return /[?&](itemI[dD]|id|url|productLink)=|\/product\/|\/goods/i.test(u);
  }
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };

  var CSS = ".b1-ov{position:fixed;inset:0;z-index:2147483000;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(0,0,0,.45);opacity:0;transition:opacity .18s ease}" +
    ".b1-ov.on{opacity:1}.b1-card{position:relative;width:100%;max-width:400px;box-sizing:border-box;padding:26px 22px 20px;border-radius:20px;background:var(--surface,#fff);color:var(--ink,#0a0a0a);" +
    "box-shadow:0 24px 60px rgba(0,0,0,.25);text-align:center;font:15px/1.5 -apple-system,BlinkMacSystemFont,'Segoe UI',Inter,Roboto,sans-serif;transform:translateY(8px);transition:transform .2s ease}" +
    ".b1-ov.on .b1-card{transform:none}.b1-logo{width:52px;height:52px;border-radius:14px;object-fit:contain;background:#fff;box-shadow:0 0 0 1px var(--line,#e5e5e5)}" +
    ".b1-card h2{margin:12px 0 6px;font-size:20px;line-height:1.25;letter-spacing:-.01em;font-weight:700}.b1-card p{margin:0 0 14px;color:var(--muted,#6b6b6b);font-size:14px}" +
    ".b1-code{display:inline-block;margin:0 0 16px;padding:6px 12px;border-radius:10px;background:var(--surface-2,#f5f5f5);font-size:13px;color:var(--ink,#0a0a0a)}.b1-code b{letter-spacing:.06em}" +
    ".b1-btn{display:flex;align-items:center;justify-content:center;width:100%;box-sizing:border-box;min-height:48px;margin:0 0 8px;padding:0 18px;border:0;border-radius:999px;" +
    "font:600 15px/1.2 inherit;text-decoration:none;cursor:pointer;background:var(--fill,#171717);color:var(--fill-ink,#fafafa)}" +
    ".b1-btn.sec{background:transparent;color:var(--ink,#0a0a0a);box-shadow:inset 0 0 0 1.5px var(--line-2,#e5e5e5)}.b1-btn:focus-visible{outline:2px solid var(--ring,#737373);outline-offset:2px}" +
    ".b1-x{position:absolute;top:10px;right:10px;width:36px;height:36px;border:0;border-radius:999px;background:transparent;color:var(--muted,#6b6b6b);font-size:20px;line-height:1;cursor:pointer}" +
    "@media (max-width:560px){.b1-ov{align-items:flex-end;padding:0}.b1-card{max-width:none;border-radius:20px 20px 0 0;padding-bottom:calc(20px + env(safe-area-inset-bottom))}}" +
    "@media (prefers-reduced-motion:reduce){.b1-ov,.b1-card{transition:none}}";

  function show(href, k) {
    var a = A[k], prev = document.activeElement;
    if (!document.getElementById("b1-css")) { var st = document.createElement("style"); st.id = "b1-css"; st.textContent = CSS; document.head.appendChild(st); }
    var ov = document.createElement("div"); ov.className = "b1-ov";
    ov.innerHTML = '<div class="b1-card" role="dialog" aria-modal="true" aria-labelledby="b1-h">' +
      '<button type="button" class="b1-x" aria-label="Close">&times;</button>' +
      '<img class="b1-logo" src="/img/agents/' + k + '.webp" alt="" width="52" height="52">' +
      '<h2 id="b1-h">Get ' + esc(a[3]) + ' in ' + esc(a[0]) + ' coupons</h2>' +
      '<p>New to ' + esc(a[0]) + '? Make your free account with our link first. ' + esc(a[2]) + ' go straight into your account. It takes a minute.</p>' +
      '<div class="b1-code">Invite code <b>' + esc(a[4]) + '</b></div>' +
      '<a class="b1-btn" href="' + esc(a[1]) + '" target="_blank" rel="sponsored noopener" data-b1="join">Create my ' + esc(a[0]) + ' account</a>' +
      '<button type="button" class="b1-btn sec" data-b1="go">I have an account, open the find</button></div>';
    document.body.appendChild(ov);
    requestAnimationFrame(function () { ov.classList.add("on"); });
    var go = ov.querySelector('[data-b1="go"]');
    function close() { ov.classList.remove("on"); document.removeEventListener("keydown", onKey); setTimeout(function () { ov.remove(); }, 200); try { prev && prev.focus && prev.focus(); } catch (e) {} }
    function onKey(e) { if (e.key === "Escape") close(); }
    document.addEventListener("keydown", onKey);
    ov.addEventListener("click", function (e) {
      var t = e.target;
      if (t === ov || (t.closest && t.closest(".b1-x"))) { close(); return; }
      var b = t.closest && t.closest("[data-b1]"); if (!b) return;
      if (b.dataset.b1 === "join") {   // the sign-up opens in a new tab; the sheet stays for the find
        setTimeout(function () { go.textContent = "Done? Open the find"; go.classList.remove("sec"); b.classList.add("sec"); }, 300);
        return;
      }
      if (b.dataset.b1 === "go") { window.open(href, "_blank", "noopener"); close(); }
    });
    setTimeout(function () { try { ov.querySelector('[data-b1="join"]').focus(); } catch (e) {} }, 60);
  }

  // another popup over the page (the sign-up card, a QC photo): the click goes on as it is (the product view itself and its
  // own drawer are where Buy sits, so they do not count)
  function otherModal(a) {
    return [].some.call(document.querySelectorAll('[aria-modal="true"]:not([hidden])'), function (m) {
      return !m.contains(a) && !m.closest(".b1-ov") && !m.inert && m.getClientRects().length > 0 && getComputedStyle(m).visibility !== "hidden";
    });
  }

  document.addEventListener("click", function (ev) {
    if (ev.defaultPrevented || ev.button !== 0 || ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) return;
    if (document.documentElement.classList.contains("agent-lock") || seen()) return;
    var a = ev.target && ev.target.closest ? ev.target.closest("a[href]") : null;
    if (!a || a.closest(".b1-ov")) return;
    var k = agentOf(a);
    if (!k || !A[k] || !isFind(a.href) || otherModal(a)) return;
    ev.preventDefault(); mark(); show(a.href, k);
  });
})();
