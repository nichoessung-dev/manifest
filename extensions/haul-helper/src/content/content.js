/* Haul Helper on marketplace and agent pages.
   - Item pages on Weidian, Taobao, Tmall and 1688: an "Open in <your agent>" button and the QC photos panel.
   - Agent product pages: the QC photos panel, and the pop-up closer on the whole agent site.
   - Your currency next to CNY prices.
   Agent links (with invite codes) are only opened when the person clicks. Nothing on the page is rewritten or redirected. */
(function () {
  "use strict";
  if (window.top !== window || window.__haulHelper) return;
  window.__haulHelper = true;
  const HH = self.HH, AG = self.HH_AGENTS;
  if (!HH || !AG || !document.documentElement) return;

  const AGENT_ID = HH.agentOfHost(location.hostname);   // null on the marketplaces
  let S = HH.normalize(null);                            // settings
  let item = null;                                       // the item on this page: { platform, market, id, key }
  let lastInput = 0;                                     // time of the person's last click or key press
  addEventListener("pointerdown", () => { lastInput = Date.now(); }, { capture: true, passive: true });
  addEventListener("keydown", () => { lastInput = Date.now(); }, { capture: true, passive: true });

  // ------------------------------------------------------------------ small DOM helpers (no innerHTML anywhere)
  function h(tag, attrs, kids) {
    const el = document.createElement(tag);
    if (attrs) for (const k of Object.keys(attrs)) {
      const v = attrs[k];
      if (v == null || v === false) continue;
      if (k === "text") el.textContent = v;
      else if (k === "class") el.className = v;
      else if (k === "on") for (const e of Object.keys(v)) el.addEventListener(e, v[e]);
      else el.setAttribute(k, v === true ? "" : String(v));
    }
    for (const c of [].concat(kids || [])) if (c != null) el.append(c);
    return el;
  }
  const NS = "http://www.w3.org/2000/svg";
  function icon(paths, size, sw) {
    const s = document.createElementNS(NS, "svg");
    const at = { viewBox: "0 0 24 24", width: size || 16, height: size || 16, fill: "none", stroke: "currentColor", "stroke-width": sw || 2,
      "stroke-linecap": "round", "stroke-linejoin": "round", "aria-hidden": "true", focusable: "false" };
    for (const k of Object.keys(at)) s.setAttribute(k, at[k]);
    for (const d of [].concat(paths)) { const p = document.createElementNS(NS, "path"); p.setAttribute("d", d); s.append(p); }
    return s;
  }
  const I = {
    camera: ["M4 8h2.5L8 5.5h8L17.5 8H20a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z", "M12 16.2a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4z"],
    down: "M6 9l6 6 6-6", left: "M15 18l-6-6 6-6", right: "M9 18l6-6-6-6", x: ["M18 6L6 18", "M6 6l12 12"],
    out: ["M14 4h6v6", "M20 4l-9 9", "M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"],
    bag: ["M5 8h14l-1.2 12H6.2L5 8z", "M9 8V6.5a3 3 0 0 1 6 0V8", "M9.5 14l1.8 1.8L15 12"],
    check: "M5 12.5l4.2 4.2L19 7", gear: ["M4 7h9", "M17 7h3", "M15 5v4", "M4 17h3", "M11 17h9", "M9 15v4"],
    gift: ["M4 11h16v9a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1z", "M3 7h18v4H3z", "M12 7v14", "M12 7c-1.5-3.5-6-3.8-6-1.2C6 7 8 7 12 7z", "M12 7c1.5-3.5 6-3.8 6-1.2C18 7 16 7 12 7z"],
  };
  const onReady = fn => document.readyState === "loading" ? document.addEventListener("DOMContentLoaded", fn, { once: true }) : fn();
  const smallView = () => innerWidth <= 520 || innerHeight <= 560;
  const SKIP_TAGS = new Set(["SCRIPT", "STYLE", "NOSCRIPT", "TEXTAREA", "INPUT", "SELECT", "OPTION", "CODE", "PRE", "TITLE", "TEMPLATE", "IFRAME", "SVG", "HH-FX", "HAUL-HELPER"]);

  // ------------------------------------------------------------------ the dock: agent button and QC photos panel
  const CSS = `
:host{all:initial}
*{box-sizing:border-box}
[hidden]{display:none!important}
.dock{position:fixed;bottom:20px;right:20px;z-index:2147483646;display:flex;flex-direction:column;align-items:flex-end;gap:8px;
  font:500 13px/1.35 ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif;color:#F4F4F5;
  -webkit-font-smoothing:antialiased;letter-spacing:0;text-align:left}
.dock.left{right:auto;left:20px;align-items:flex-start}
.card{background:#121316;border:1px solid rgba(255,255,255,.1);border-radius:18px;
  box-shadow:0 14px 36px rgba(0,0,0,.3),0 2px 8px rgba(0,0,0,.2)}
.wrap{position:relative;display:flex;flex-direction:column;align-items:inherit;gap:8px}
.hide{all:unset;position:absolute;top:-9px;right:-9px;width:22px;height:22px;border-radius:50%;background:#2B2C31;color:#E4E4E7;
  border:1px solid rgba(255,255,255,.16);display:grid;place-items:center;cursor:pointer;opacity:0;transition:opacity .15s;z-index:2}
.dock.left .hide{right:auto;left:-9px}
.wrap:hover .hide,.hide:focus-visible{opacity:1}
.hide:focus-visible{outline:2px solid #fff;outline-offset:1px}
.qc{width:296px;overflow:hidden}
.qc-head{all:unset;box-sizing:border-box;display:flex;align-items:center;gap:10px;width:100%;padding:10px 12px 10px 10px;cursor:pointer;border-radius:18px}
.qc-head:focus-visible{outline:2px solid #fff;outline-offset:-3px}
.badge{flex:none;width:32px;height:32px;border-radius:10px;background:#fff;color:#0E0F12;display:grid;place-items:center}
.qc-t{flex:1;min-width:0;display:flex;flex-direction:column;gap:1px}
.qc-t b{font-weight:650;font-size:13.5px;letter-spacing:-.01em;color:#fff}
.qc-t span{font-size:12px;color:#A1A1AA;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.minis{display:flex;flex:none}
.minis img{width:26px;height:26px;border-radius:8px;object-fit:cover;border:2px solid #121316;margin-left:-9px;background:#2A2B30}
.minis img:first-child{margin-left:0}
.chev{flex:none;color:#A1A1AA;display:grid;transition:transform .2s}
.open .chev{transform:rotate(180deg)}
.qc-body{padding:0 12px 12px}
.grid{display:grid;grid-template-columns:repeat(3,1fr);gap:6px}
.th{all:unset;position:relative;aspect-ratio:1/1;border-radius:11px;overflow:hidden;background:#2A2B30;cursor:zoom-in}
.th img{width:100%;height:100%;object-fit:cover;display:block;transition:transform .25s}
.th:hover img{transform:scale(1.05)}
.th:focus-visible{outline:2px solid #fff;outline-offset:2px}
.sk{animation:pulse 1.2s ease-in-out infinite}
@keyframes pulse{50%{opacity:.5}}
.msg{margin:0 2px 2px;color:#D4D4D8;font-size:12.5px}
.retry{all:unset;margin-left:6px;color:#fff;text-decoration:underline;cursor:pointer;font-weight:600}
.foot{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:10px}
.site{display:inline-flex;align-items:center;gap:6px;color:#fff;text-decoration:none;font-weight:600;font-size:12.5px}
.site:hover{text-decoration:underline}
.site:focus-visible{outline:2px solid #fff;outline-offset:2px;border-radius:6px}
.go{position:relative;display:flex;align-items:stretch;border-radius:999px;background:#fff;color:#0E0F12;
  box-shadow:0 10px 28px rgba(0,0,0,.28),0 2px 6px rgba(0,0,0,.18)}
.go a.main{all:unset;display:inline-flex;align-items:center;gap:8px;padding:11px 13px 11px 15px;font-weight:650;font-size:13.5px;
  color:#0E0F12;cursor:pointer;border-radius:999px 0 0 999px;letter-spacing:-.01em}
.go .more{all:unset;display:inline-grid;place-items:center;padding:0 12px 0 10px;cursor:pointer;color:#0E0F12;
  border-left:1px solid rgba(0,0,0,.12);border-radius:0 999px 999px 0}
.go a.main:hover,.go .more:hover,.go .more[aria-expanded="true"]{background:#EEEEF0}
.go a.main:focus-visible,.go .more:focus-visible{outline:2px solid #0E0F12;outline-offset:-3px}
.menu{position:absolute;bottom:calc(100% + 8px);right:0;width:296px;max-height:min(62vh,520px);overflow:auto;padding:6px;color:#F4F4F5;
  border-color:rgba(255,255,255,.16);box-shadow:0 22px 56px rgba(0,0,0,.5),0 2px 8px rgba(0,0,0,.3);scrollbar-width:thin;scrollbar-color:#3A3B40 transparent}
.dock.left .menu{right:auto;left:0}
.mh{padding:9px 10px 6px;font-size:12px;font-weight:600;line-height:1;color:#8E8E96}
.menu a{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:9px 10px;border-radius:10px;color:#F4F4F5;text-decoration:none;font-size:13px}
.menu a small{color:#8E8E96;font-size:11px;margin-left:6px}
.menu a:hover,.menu a:focus-visible{background:rgba(255,255,255,.09);outline:none}
.menu a .tick{color:#4ADE80;display:grid}
.mnote{margin:6px 4px 2px;padding:9px 6px 4px;border-top:1px solid rgba(255,255,255,.09);color:#8E8E96;font-size:11.5px;line-height:1.45}
.mset{all:unset;display:flex;align-items:center;gap:8px;margin:2px 0 2px;padding:8px 10px;border-radius:10px;cursor:pointer;color:#D4D4D8;font-size:12.5px}
.mset:hover,.mset:focus-visible{background:rgba(255,255,255,.09)}
.lb{position:fixed;inset:0;z-index:2147483647;background:rgba(8,8,10,.9);display:flex;align-items:center;justify-content:center;
  font:500 13px/1.35 ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif;color:#F4F4F5}
.lb img{max-width:min(92vw,980px);max-height:80vh;border-radius:14px;background:#1B1C1F;box-shadow:0 24px 70px rgba(0,0,0,.55)}
.lbb{all:unset;position:absolute;width:44px;height:44px;border-radius:50%;background:rgba(255,255,255,.12);color:#fff;display:grid;place-items:center;cursor:pointer}
.lbb:hover{background:rgba(255,255,255,.2)}
.lbb:focus-visible{outline:2px solid #fff;outline-offset:2px}
.lb .prev{left:22px;top:50%;transform:translateY(-50%)}
.lb .next{right:22px;top:50%;transform:translateY(-50%)}
.lb .close{top:18px;right:18px}
.cap{position:absolute;bottom:20px;left:0;right:0;display:flex;justify-content:center;gap:14px;align-items:center;color:#D4D4D8;font-size:12.5px}
.cap a{color:#fff;font-weight:600;text-decoration:none;display:inline-flex;gap:6px;align-items:center}
.cap a:hover{text-decoration:underline}
.offer{display:flex;align-items:center;gap:2px;width:296px;padding:4px;border-radius:16px;background:#121316;border:1px solid rgba(255,255,255,.1);
  box-shadow:0 10px 24px rgba(0,0,0,.25),0 2px 6px rgba(0,0,0,.16)}
.offer a{all:unset;flex:1;display:flex;align-items:center;gap:10px;min-width:0;padding:5px 8px 5px 5px;border-radius:12px;cursor:pointer;color:#D4D4D8;font-size:12.5px;line-height:1.3}
.offer a:hover{background:rgba(255,255,255,.07)}
.offer a:focus-visible,.offer .ox:focus-visible{outline:2px solid #fff;outline-offset:1px}
.offer .gift{flex:none;width:30px;height:30px;border-radius:10px;display:grid;place-items:center;color:#fff;background:linear-gradient(150deg,var(--c1,#2a2a2a),var(--c2,#0a0a0a))}
.offer .gift.dk{color:#141414}
.offer .ot{flex:1;min-width:0;display:flex;flex-direction:column}
.offer .ot b{font-weight:650;color:#fff;font-size:13px}
.offer .ot span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.offer .cta{flex:none;display:grid;place-items:center;color:#fff}
.offer .ox{all:unset;flex:none;width:26px;height:26px;border-radius:50%;display:grid;place-items:center;color:#A1A1AA;cursor:pointer}
.offer .ox:hover{background:rgba(255,255,255,.1);color:#fff}
.qc-body{max-height:max(160px,calc(100vh - 230px));overflow:auto;scrollbar-width:thin;scrollbar-color:#3A3B40 transparent}
@media (max-width:520px){.dock{bottom:84px;right:12px}.dock.left{left:12px}.qc,.menu,.offer{width:min(296px,calc(100vw - 24px))}
  .menu{max-height:min(52vh,420px)}.qc-body{max-height:max(140px,calc(100vh - 300px))}}
@media (prefers-reduced-motion:reduce){*{transition:none!important;animation:none!important}}
`;

  const Dock = {
    host: null, sr: null, e: {}, qcKey: "", qc: null, hidden: false, lbIndex: -1,

    mount() {
      if (this.host) { if (!this.host.isConnected) document.documentElement.append(this.host); return; }
      this.host = document.createElement("haul-helper");
      this.sr = this.host.attachShadow({ mode: "open" });
      try { const sh = new CSSStyleSheet(); sh.replaceSync(CSS); this.sr.adoptedStyleSheets = [sh]; }
      catch (err) { this.sr.append(h("style", { text: CSS })); }
      const e = this.e;
      e.miniWrap = h("span", { class: "minis" });
      e.qcTitle = h("b", { text: "QC photos" });
      e.qcSub = h("span", { text: "Looking for photos" });
      e.head = h("button", { class: "qc-head", type: "button", "aria-expanded": "false", on: { click: () => this.toggleQc() } }, [
        h("span", { class: "badge" }, icon(I.camera, 18)), h("span", { class: "qc-t" }, [e.qcTitle, e.qcSub]), e.miniWrap, h("span", { class: "chev" }, icon(I.down, 16)),
      ]);
      e.body = h("div", { class: "qc-body", id: "hh-qc-body" });
      e.head.setAttribute("aria-controls", "hh-qc-body");
      e.qc = h("section", { class: "card qc", "aria-label": "QC photos" }, [e.head, e.body]);
      e.goLabel = h("span", { text: "Open" });
      e.goMain = h("a", { class: "main", target: "_blank", rel: "noopener noreferrer" }, [icon(I.bag, 18), e.goLabel]);
      e.more = h("button", { class: "more", type: "button", "aria-haspopup": "menu", "aria-expanded": "false", "aria-label": "Choose another agent",
        on: { click: () => this.menu(!this.menuOpen) } }, icon(I.down, 16));
      e.menu = h("div", { class: "card menu", role: "menu", "aria-label": "Open in" });
      e.menu.hidden = true;
      e.go = h("div", { class: "go" }, [e.goMain, e.more, e.menu]);
      e.hide = h("button", { class: "hide", type: "button", "aria-label": "Hide Haul Helper on this page", title: "Hide on this page",
        on: { click: () => { this.hidden = true; this.menu(false); this.host.remove(); } } }, icon(I.x, 12, 2.4));
      e.offer = h("div", { class: "offer" });
      e.offer.hidden = true;
      e.wrap = h("div", { class: "wrap" }, [e.hide, e.qc, e.go, e.offer]);
      e.dock = h("div", { class: "dock" }, e.wrap);
      this.sr.append(e.dock);
      document.documentElement.append(this.host);
      // close the agent menu on an outside click or Escape
      document.addEventListener("pointerdown", ev => { if (this.menuOpen && !ev.composedPath().includes(this.host)) this.menu(false); }, true);
      this.sr.addEventListener("keydown", ev => this.keys(ev));
    },

    render() {
      const showGo = !AGENT_ID && !!item && S.button;
      const showQc = !!item && S.qc && HH.sitesOn(S).length > 0;
      if (this.hidden || !(showGo || showQc)) {
        if (this.host) { this.menu(false); this.closeLb(); this.host.remove(); }
        if (!item) this.qcKey = "";
        return;
      }
      this.mount();
      const e = this.e;
      e.dock.classList.toggle("left", S.dock === "left");
      e.go.hidden = !showGo;
      if (showGo) {
        const a = AG.AGENTS[S.agent];
        e.goMain.href = AG.link(S.agent, item);
        e.goLabel.textContent = "Open in " + a.name;
        e.goMain.title = `Open this item on ${a.name}. Agent links include our invite codes.`;
        if (this.menuOpen) this.fillMenu();
      } else this.menu(false);
      this.drawOffer(showGo ? HH.offerFor(S) : null);
      e.qc.hidden = !showQc;
      if (showQc && this.qcKey !== item.key) { this.qcKey = item.key; this.loadQc(); }
      else if (showQc) this.drawQc();
    },

    // ----- the agent's new-user offer: one line under the button, a sign-up link the person may click; gone once used or hidden
    drawOffer(o) {
      const box = this.e.offer;
      if (!o) { box.hidden = true; box.replaceChildren(); box.dataset.agent = ""; return; }
      if (box.dataset.agent === o.id && !box.hidden) return;
      box.dataset.agent = o.id;
      const [c1, c2, dark] = o.colors;
      const gift = h("span", { class: "gift" + (dark ? " dk" : "") }, icon(I.gift, 13));
      gift.style.setProperty("--c1", c1);
      gift.style.setProperty("--c2", c2);
      box.replaceChildren(
        h("a", { href: o.url, target: "_blank", rel: "noopener noreferrer", title: `${o.line} with our invite code ${o.code}. Opens ${o.name}'s sign-up page.`,
          on: { click: () => { HH.offerUsed(S, o.id); setTimeout(() => this.render(), 300); } } },
          [gift, h("span", { class: "ot" }, [h("b", { text: `New to ${o.name}?` }), " ", h("span", { text: o.short })]), h("span", { class: "cta", title: "Sign up" }, icon(I.right, 15, 2.4))]),
        h("button", { class: "ox", type: "button", "aria-label": `Hide the ${o.name} offer`, title: "Hide",
          on: { click: () => { HH.offerUsed(S, o.id); this.render(); } } }, icon(I.x, 12, 2.4)));
      box.hidden = false;
    },

    // ----- agent menu
    menuOpen: false,
    menu(open) {
      if (!this.host) return;
      this.menuOpen = !!open;
      this.e.menu.hidden = !open;
      this.e.more.setAttribute("aria-expanded", open ? "true" : "false");
      if (open) { this.fillMenu(); const f = this.e.menu.querySelector("a"); if (f) f.focus(); }
    },
    fillMenu() {
      const m = this.e.menu;
      m.replaceChildren(h("div", { class: "mh", text: "Open in" }));
      for (const a of AG.ordered(S.agent)) {
        const url = AG.link(a.id, item);
        if (!url) continue;
        m.append(h("a", { role: "menuitem", href: url, target: "_blank", rel: "noopener noreferrer",
          title: a.signup ? "CSSBuy keeps invite codes only on its sign-up page, so this opens sign-up." : null,
          on: { click: () => setTimeout(() => this.menu(false), 0) } }, [
          h("span", null, [a.name, a.signup ? h("small", { text: "sign-up page" }) : null]),
          a.id === S.agent ? h("span", { class: "tick", title: "Your agent" }, icon(I.check, 15, 2.4)) : null,
        ]));
      }
      m.append(h("p", { class: "mnote", text: "Agent links include our invite codes. We may earn a commission at no cost to you." }));
      m.append(h("button", { class: "mset", type: "button", on: { click: () => { this.menu(false); HH.send({ type: "hh:options" }); } } }, [icon(I.gear, 15), "Choose your agent and currency"]));
    },
    keys(ev) {
      if (this.lbIndex >= 0) return;
      if (ev.key === "Escape" && this.menuOpen) { ev.stopPropagation(); this.menu(false); this.e.more.focus(); return; }
      if (this.menuOpen && (ev.key === "ArrowDown" || ev.key === "ArrowUp")) {
        const list = [...this.e.menu.querySelectorAll("a,button")], i = list.indexOf(this.sr.activeElement);
        const n = list[(i + (ev.key === "ArrowDown" ? 1 : -1) + list.length) % list.length];
        if (n) { ev.preventDefault(); n.focus(); }
      }
    },

    // ----- QC photos
    async loadQc(fresh) {
      const it = item, key = it.key;
      this.qc = { state: "loading" };
      this.drawQc();
      const r = await HH.send({ type: "hh:qc", storefront: it.platform, id: it.id, fresh: !!fresh });
      if (!item || item.key !== key) return;
      if (!r || !r.ok) this.qc = { state: "error" };
      else if (r.off) this.qc = { state: "off" };
      else this.qc = { state: r.thumbs.length ? "photos" : r.error ? "error" : "empty", data: r };
      this.drawQc();
    },
    // Open or folded: the person's setting; in a small window (a phone-sized or very short one) the panel starts folded
    // and a click opens it for this page only.
    pageOpen: null,
    isOpen() { return this.pageOpen != null ? this.pageOpen : S.qcOpen && !smallView(); },
    toggleQc() {
      const open = !this.isOpen();
      if (smallView()) this.pageOpen = open;
      else { this.pageOpen = null; S.qcOpen = open; HH.saveSettings({ qcOpen: open }); }
      this.drawQc();
    },
    drawQc() {
      const e = this.e, q = this.qc || { state: "loading" }, d = q.data, open = this.isOpen();
      if (q.state === "off") { e.qc.hidden = true; return; }
      e.qc.classList.toggle("open", open);
      e.head.setAttribute("aria-expanded", open ? "true" : "false");
      e.miniWrap.replaceChildren();
      const sub = { loading: "Looking for photos", error: "Could not load photos", empty: "No QC photos yet" }[q.state];
      if (q.state === "photos") {
        const n = d.count, shown = d.thumbs.length;
        e.qcSub.textContent = n > shown ? `${n} on record, showing ${shown}` : `${n} buyer photo${n === 1 ? "" : "s"}`;
        if (!open) d.thumbs.slice(0, 3).forEach(u => e.miniWrap.append(h("img", { src: u, alt: "", loading: "lazy", referrerpolicy: "no-referrer" })));
      } else e.qcSub.textContent = sub;
      e.body.hidden = !open;
      if (!open) return;
      const body = [];
      if (q.state === "loading") body.push(h("div", { class: "grid" }, [0, 1, 2].map(() => h("div", { class: "th sk", "aria-hidden": "true" }))));
      else if (q.state === "photos") {
        body.push(h("div", { class: "grid" }, d.thumbs.map((u, i) => {
          const img = h("img", { src: u, alt: `QC photo ${i + 1} of ${d.thumbs.length}`, loading: "lazy", referrerpolicy: "no-referrer" });
          const b = h("button", { class: "th", type: "button", "aria-label": `Open QC photo ${i + 1}`, on: { click: () => this.openLb(i) } }, img);
          img.addEventListener("error", () => { b.hidden = true; });
          return b;
        })));
      } else if (q.state === "empty") body.push(h("p", { class: "msg", text: "No QC photos yet" }));
      else if (q.state === "error") body.push(h("p", { class: "msg" }, ["Could not load photos.", h("button", { class: "retry", type: "button", text: "Try again", on: { click: () => this.loadQc(true) } })]));
      if (d && d.find) {
        body.push(h("div", { class: "foot" }, h("a", { class: "site", href: d.find, target: "_blank", rel: "noopener", text: `See it on ${d.site.name}` }, icon(I.out, 14))));
      }
      e.body.replaceChildren(...body);
    },

    // ----- photo viewer
    openLb(i) {
      const d = this.qc && this.qc.data;
      if (!d || !d.thumbs.length) return;
      this.closeLb(true);
      this.lbIndex = i;
      this.lbReturn = this.sr.activeElement;
      const img = h("img", { alt: "" , referrerpolicy: "no-referrer" });
      const count = h("span");
      const go = k => { this.lbIndex = (this.lbIndex + k + d.thumbs.length) % d.thumbs.length; show(); };
      const show = () => { img.src = d.thumbs[this.lbIndex]; img.alt = `QC photo ${this.lbIndex + 1} of ${d.thumbs.length}`; count.textContent = `${this.lbIndex + 1} / ${d.thumbs.length}`; };
      const many = d.thumbs.length > 1;
      const close = h("button", { class: "lbb close", type: "button", "aria-label": "Close", on: { click: () => this.closeLb() } }, icon(I.x, 20));
      const lb = h("div", { class: "lb", role: "dialog", "aria-modal": "true", "aria-label": "QC photos", tabindex: "-1",
        on: { click: ev => { if (ev.target === lb) this.closeLb(); }, keydown: ev => {
          if (ev.key === "Escape") { ev.preventDefault(); ev.stopPropagation(); this.closeLb(); }
          else if (ev.key === "ArrowRight" && many) { ev.preventDefault(); go(1); }
          else if (ev.key === "ArrowLeft" && many) { ev.preventDefault(); go(-1); }
          else if (ev.key === "Tab") { ev.preventDefault(); close.focus(); }
        } } }, [
        img,
        many ? h("button", { class: "lbb prev", type: "button", "aria-label": "Previous photo", on: { click: () => go(-1) } }, icon(I.left, 22)) : null,
        many ? h("button", { class: "lbb next", type: "button", "aria-label": "Next photo", on: { click: () => go(1) } }, icon(I.right, 22)) : null,
        close,
        h("div", { class: "cap" }, [count, h("a", { href: d.find, target: "_blank", rel: "noopener", text: `See it on ${d.site.name}` }, icon(I.out, 14))]),
      ]);
      show();
      this.e.lb = lb;
      this.sr.append(lb);
      close.focus();
    },
    closeLb(quiet) {
      if (this.e.lb) { this.e.lb.remove(); this.e.lb = null; }
      if (this.lbIndex >= 0 && !quiet && this.lbReturn && this.lbReturn.focus) this.lbReturn.focus();
      this.lbIndex = -1;
    },
  };

  // ------------------------------------------------------------------ prices in the person's currency
  const FX_STYLE = [["margin-left", ".35em"], ["font-size", ".82em"], ["font-weight", "500"], ["font-style", "normal"], ["opacity", ".72"],
    ["white-space", "nowrap"], ["letter-spacing", "0"], ["text-decoration", "none"], ["text-transform", "none"], ["display", "inline"]];
  const Prices = {
    on: false, rate: 0, cur: "", fx: new Set(), byAnchor: new WeakMap(), pending: new Set(), dirty: false, timer: 0, mo: null, max: 600,

    async apply() {
      if (!S.prices || !document.body || SAFE_PAGE.test(location.pathname + location.hash)) { this.stop(); return; }
      this.ratesP = this.ratesP || HH.send({ type: "hh:rates" });
      const r = await this.ratesP;
      if (!r || !r.rates) { this.ratesP = null; return; }
      const rate = r.rates[S.currency];
      if (!S.prices || !(rate > 0)) { this.stop(); return; }
      const changed = this.cur !== S.currency;
      this.cur = S.currency; this.rate = rate;
      if (!this.on) {
        this.on = true;
        this.scan(document.body);
        this.mo = new MutationObserver(recs => this.onMut(recs));
        this.mo.observe(document.body, { childList: true, subtree: true, characterData: true });
      } else if (changed) {
        // relabel what is there, then look again: a price skipped because it already showed the old currency may need one now
        for (const fx of [...this.fx]) this.check(fx);
        this.scan(document.body);
      }
    },
    stop() {
      if (this.mo) this.mo.disconnect();
      this.mo = null; this.on = false; this.cur = "";
      for (const fx of [...this.fx]) this.drop(fx);
    },
    skip(el) {
      for (let e = el, i = 0; e && i < 40; e = e.parentElement, i++) {
        if (SKIP_TAGS.has(e.tagName.toUpperCase()) || e.tagName === "FORM") return true;
        if (e.isContentEditable) return true;
      }
      return false;
    },
    text(el) {
      let s = "";
      const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      let n;
      while ((n = w.nextNode())) { if (n.parentElement && n.parentElement.closest("hh-fx")) continue; s += n.data; if (s.length > 240) break; }
      return s.replace(/\s+/g, " ").trim();
    },
    scan(root) {
      if (!this.on || !root || !root.isConnected) return;
      if (root.nodeType === 3) { this.node(root); return; }
      if (root.nodeType !== 1 || this.skip(root)) return;
      const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, { acceptNode: n => HH.PRICE_HINT.test(n.data) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP });
      const list = [];
      let n;
      while ((n = w.nextNode()) && list.length < 3000) list.push(n);
      for (const t of list) this.node(t);
      this.pseudo(root);
    },
    // Prices whose yen sign is drawn by CSS, as on Weidian: <span class="cur-price">54</span> with "¥" in its ::before.
    // Only elements with "price" in their class, holding a bare number (and 起, "from"), are looked at.
    BARE: /^\d{1,3}(?:,\d{3})*(?:\.\d{1,2})?(?:\s?[-~]\s?\d{1,9}(?:\.\d{1,2})?)?\s?(?:\u8D77)?$|^\d{1,9}(?:\.\d{1,2})?(?:\s?[-~]\s?\d{1,9}(?:\.\d{1,2})?)?\s?(?:\u8D77)?$/,
    pseudo(root) {
      let els = [];
      try { els = [...root.querySelectorAll('[class*="price" i]')]; if (root.matches('[class*="price" i]')) els.unshift(root); } catch (e) { return; }
      // Innermost first: on Weidian the price and its wrapper both have "price" in their class (.price-wrap > .cur-price),
      // and one price gets one label. A wrapper around a labelled price, and a price inside a labelled wrapper, are left alone.
      for (let i = Math.min(els.length, 400) - 1; i >= 0; i--) {
        const el = els[i];
        if (this.byAnchor.has(el) || el.closest("hh-fx,haul-helper") || el.querySelector("hh-fx") || this.inLabelled(el) || this.skip(el)) continue;
        const txt = this.text(el);
        if (!txt || txt.length > 24 || !this.BARE.test(txt) || HH.PRICE_HINT.test(txt)) continue;
        const yen = [el, el.parentElement, el.firstElementChild].some(e => e && /[\u00A5\uFFE5]/.test(getComputedStyle(e, "::before").content || ""));
        if (!yen) continue;
        const ps = HH.parsePrices("\u00A5" + txt.replace(/\s?\u8D77$/, ""));
        if (ps.length && !this.struck(el)) this.mark(el, ps.slice(0, 1), "ps");
      }
    },
    inLabelled(el) {
      for (let e = el.parentElement, i = 0; e && e !== document.body && i < 4; e = e.parentElement, i++) {
        const fx = this.byAnchor.get(e);
        if (fx && fx.isConnected) return true;
      }
      return false;
    },
    // An old price, crossed out next to the real one: no label for it.
    struck(el) {
      for (let e = el, i = 0; e && e !== document.body && i < 3; e = e.parentElement, i++) {
        if (/^(?:DEL|S|STRIKE)$/.test(e.tagName)) return true;
        if (/line-through/.test(getComputedStyle(e).textDecorationLine || "")) return true;
      }
      return false;
    },
    node(t) {
      if (this.fx.size >= this.max || !t.isConnected || !HH.PRICE_HINT.test(t.data)) return;
      const p = t.parentElement;
      if (!p || this.skip(p)) return;
      let anchor = t, mode = "after", prices = t.data.length <= 120 ? HH.parsePrices(t.data) : [];
      if (!prices.length && t.data.trim().length <= 12) {
        // the sign and the number sit in different elements (<span>¥</span><span>128</span>): use the nearest short element holding both
        for (let el = p, i = 0; el && el !== document.body && i < 4; el = el.parentElement, i++) {
          const txt = this.text(el);
          if (txt.length > 48) break;
          const ps = HH.parsePrices(txt);
          if (ps.length) { anchor = el; mode = "in"; prices = ps; break; }
        }
      }
      if (prices.length && !this.struck(anchor.nodeType === 3 ? anchor.parentElement : anchor)) this.mark(anchor, prices.slice(0, 3), mode);
    },
    // Is the price already shown in the person's currency right next to it (an agent's own conversion)?
    hasCur(el) {
      const rx = HH.CUR_MARK[this.cur];
      for (let e = el, i = 0; e && e !== document.body && i < 3; e = e.parentElement, i++) {
        const t = this.text(e);
        if (t.length > 90) break;
        if (rx.test(t)) return true;
      }
      return false;
    },
    mark(anchor, prices, mode) {
      if (this.hasCur(mode === "after" ? anchor.parentElement : anchor)) { const old = this.byAnchor.get(anchor); if (old) this.drop(old); return; }
      const label = "≈ " + prices.map(p => HH.convert(p, this.rate, this.cur)).join(", ");
      let fx = this.byAnchor.get(anchor);
      if (fx && fx.isConnected && (mode === "after" ? fx.previousSibling === anchor : fx.parentNode === anchor)) {
        if (fx.textContent !== label) fx.textContent = label;
        return;
      }
      if (fx) this.drop(fx);
      fx = document.createElement("hh-fx");
      for (const [k, v] of FX_STYLE) fx.style.setProperty(k, v, "important");
      fx.setAttribute("title", `About ${label.slice(2)} at today's rate (Haul Helper)`);
      fx.textContent = label;
      fx.hhAnchor = anchor; fx.hhMode = mode;
      if (mode === "after") anchor.parentNode.insertBefore(fx, anchor.nextSibling); else anchor.appendChild(fx);
      this.byAnchor.set(anchor, fx);
      this.fx.add(fx);
    },
    drop(fx) {
      this.fx.delete(fx);
      if (fx.hhAnchor && this.byAnchor.get(fx.hhAnchor) === fx) this.byAnchor.delete(fx.hhAnchor);
      fx.remove();
    },
    check(fx) {
      const a = fx.hhAnchor;
      const ok = fx.isConnected && a && a.isConnected && (fx.hhMode === "after" ? fx.previousSibling === a : fx.parentNode === a);
      if (!ok) { this.drop(fx); return; }
      const ps = fx.hhMode === "after" ? HH.parsePrices(a.data) : fx.hhMode === "ps" ? (this.BARE.test(this.text(a)) ? HH.parsePrices("\u00A5" + this.text(a).replace(/\s?\u8D77$/, "")) : [])
        : HH.parsePrices(this.text(a));
      if (!ps.length) { this.drop(fx); return; }
      this.mark(a, ps.slice(0, fx.hhMode === "ps" ? 1 : 3), fx.hhMode);
    },
    ours(n) { const e = n.nodeType === 1 ? n : n.parentElement; return !!(e && e.closest && e.closest("hh-fx")); },
    onMut(recs) {
      for (const r of recs) {
        if (this.ours(r.target)) continue;
        if (r.type === "characterData") { this.pending.add(r.target); continue; }
        for (const n of r.addedNodes) if ((n.nodeType === 1 && n.tagName !== "HH-FX") || n.nodeType === 3) this.pending.add(n);
        if (r.removedNodes.length) this.dirty = true;
      }
      if (this.pending.size || this.dirty) { clearTimeout(this.timer); this.timer = setTimeout(() => this.flush(), 250); }
    },
    flush() {
      const list = [...this.pending];
      this.pending.clear(); this.dirty = false;
      for (const fx of [...this.fx]) this.check(fx);
      for (const n of list) this.scan(n);
    },
  };

  // ------------------------------------------------------------------ pop-up closer (agent sites only)
  // Neither the pop-up closer nor the prices run on login, sign-up, cart, checkout, payment, order or account pages.
  const SAFE_PAGE = /(?:^|[\/#?._-])(?:login|log-in|signin|sign-in|signup|sign-up|register|checkout|cart|shoppingcart|pay|payment|order|orders|settle|account|password|verify|auth)(?:$|[\/#?._-])/i;
  const KEEP_SEL = 'input[type="password"],input[autocomplete^="cc-"],input[name*="card" i],input[name*="cvv" i],iframe,object,embed,'
    + '[class*="captcha" i],[id*="captcha" i],[class*="turnstile" i],[id*="turnstile" i],[class*="verif" i],[id*="verif" i],[class*="login" i],[id*="login" i],'
    + 'form[action*="login" i],form[action*="pay" i],form[action*="checkout" i]';
  const KEEP_TXT = /password|verify you are human|human verification|security check|captcha|\brobot|\bverif|\blog ?in\b|\bsign ?in\b|checkout|payment|\brisks?\b|no.?return|refund|\bpolic(?:y|ies)\b|\bterms\b|\bagree|cookie|consent|privacy|warning|customs|\baddress\b|sanction/i;
  const PROMO_TXT = /coupon|voucher|new ?users?\b|newcomer|new member|welcome|\bgifts?\b|\bbonus|sign ?up|\bregister|\bjoin\b|\bclaim|giveaway|check ?in\b|\blucky\b|\bspin\b|\brewards?\b|free shipping|%\s?off\b|discount|\bdeals?\b|\bsales?\b|\bpromo|limited time|black friday|cyber monday|subscribe|get the app|download the app|\u65B0\u4EBA|\u65B0\u7528\u6237|\u4F18\u60E0|\u9886\u53D6|\u6CE8\u518C|\u7EA2\u5305|\u793C\u5305/i;
  const PROMO_ATTR = /coupon|promo|activity|marketing|gift|new-?user|newcomer|welcome|bonus|voucher|advert|campaign|lottery|benefit|reward|signup|sign-up|register|invite|popup-image|popup-ad|ad-popup/i;
  const LOCK_CLASSES = ["el-popup-parent--hidden", "van-overflow-hidden", "ant-scrolling-effect", "modal-open", "overflow-hidden", "no-scroll", "noscroll", "ReactModal__Body--open"];

  const Closer = {
    sheet: null, hidden: new Map(), seen: new WeakMap(), mo: null, timer: 0, lastScan: 0, startedAt: 0, count: 0,
    sels() { return (self.HH_POPUPS && AGENT_ID && self.HH_POPUPS[AGENT_ID]) || []; },
    active() { return HH.popupsOn(S, AGENT_ID) && !SAFE_PAGE.test(location.pathname + location.hash); },

    // Settings or page changed: add or remove the bundled rules, start or stop watching.
    apply() {
      if (!AGENT_ID) return;
      const enabled = HH.popupsOn(S, AGENT_ID), on = this.active();
      this.css(on);
      if (!on) {
        if (this.mo) { this.mo.disconnect(); this.mo = null; }
        // turned off: show what was closed again. On a login or checkout page reached in-app, just stop watching:
        // what was closed on the page before stays closed.
        if (!enabled) this.restore();
        return;
      }
      onReady(() => this.watch());
    },
    css(on) {
      const sels = this.sels();
      if (!sels.length) return;
      try {
        if (on && !this.sheet) {
          this.sheet = new CSSStyleSheet();
          this.sheet.replaceSync(sels.map(s => s + "{display:none!important}").join("\n"));
          document.adoptedStyleSheets = [...document.adoptedStyleSheets, this.sheet];
        } else if (!on && this.sheet) {
          const sh = this.sheet;
          document.adoptedStyleSheets = document.adoptedStyleSheets.filter(s => s !== sh);
          this.sheet = null;
        }
      } catch (e) { this.sheet = null; }
    },
    watch() {
      if (this.mo || !document.body || !this.active()) return;
      this.startedAt = Date.now();
      this.mo = new MutationObserver(() => this.kick());
      this.mo.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["style", "class", "hidden"] });
      [300, 1200, 2500, 5000, 9000, 15000].forEach(t => setTimeout(() => this.scan(), t));
      addEventListener("load", () => setTimeout(() => this.scan(), 400), { once: true });
    },
    navigated() { this.startedAt = Date.now(); this.apply(); [400, 1500, 4000].forEach(t => setTimeout(() => this.scan(), t)); },
    // Mutations: scan soon while the page is young, then at most every 2 seconds.
    kick() {
      if (this.timer || document.hidden) return;
      const young = Date.now() - this.startedAt < 60000;
      const wait = young ? 350 : Math.max(350, 2000 - (Date.now() - this.lastScan));
      this.timer = setTimeout(() => { this.timer = 0; this.scan(); }, wait);
    },
    visible(el, cs) { return cs.display !== "none" && cs.visibility !== "hidden" && +cs.opacity > 0.05; },
    scan() {
      this.lastScan = Date.now();
      if (!this.active() || !document.body) return;
      let did = false;
      for (const sel of this.sels()) {
        let list = [];
        try { list = document.querySelectorAll(sel); } catch (e) {}
        for (const el of list) if (this.hide(el, "listed")) did = true;
      }
      const W = innerWidth, H = innerHeight, all = document.body.getElementsByTagName("*");
      for (let i = 0; i < all.length && i < 12000; i++) {
        const el = all[i];
        if (el.offsetParent !== null || el.offsetWidth < W * 0.7 || el.offsetHeight < H * 0.7 || this.hidden.has(el)) continue;   // fixed elements have no offsetParent
        const cs = getComputedStyle(el);
        if (cs.position !== "fixed" || !this.visible(el, cs)) continue;
        if (this.judge(el) !== "promo") continue;
        if (this.hide(el, "generic")) { did = true; this.hideMasks(el); }
      }
      if (did) this.unlock();
    },
    // "promo" | "keep" | "skip"
    judge(el) {
      let s = this.seen.get(el);
      if (!s) { s = { t: Date.now(), user: Date.now() - lastInput < 2500 }; this.seen.set(el, s); }
      if (s.user) return "keep";                                  // opened by the person: leave it
      if (el.getElementsByTagName("*").length > 400) return "skip";  // a page shell, not a pop-up
      const text = (el.innerText || "").replace(/\s+/g, " ").trim();
      if (text.length > 1200) return "skip";
      if (el.matches(KEEP_SEL) || el.querySelector(KEEP_SEL)) return "keep";
      if ([...el.querySelectorAll("input,select,textarea")].some(f => !/^(?:checkbox|radio|hidden|button|submit|reset|image|email)$/i.test(f.type || ""))) return "keep";
      if (KEEP_TXT.test(text)) return "keep";
      if (PROMO_TXT.test(text)) return "promo";
      const nodes = [el, ...[...el.getElementsByTagName("*")].slice(0, 200)];
      for (const n of nodes) {
        const a = `${typeof n.className === "string" ? n.className : ""} ${n.id || ""} ${n.getAttribute("src") || ""} ${n.getAttribute("alt") || ""}`;
        if (PROMO_ATTR.test(a)) return "promo";
      }
      return "skip";
    },
    hide(el, why) {
      if (this.hidden.has(el) || !el.isConnected) return false;
      if (why === "listed" && getComputedStyle(el).display === "none" && !this.sheet) return false;
      this.hidden.set(el, [el.style.getPropertyValue("display"), el.style.getPropertyPriority("display")]);
      el.style.setProperty("display", "none", "important");
      el.setAttribute("data-haul-helper", "closed");
      if (why !== "mask") this.count++;
      return true;
    },
    // The empty dark backdrop some pop-ups use next to their box.
    hideMasks(el) {
      const near = [el.previousElementSibling, el.nextElementSibling];
      if (el.parentElement) near.push(el.parentElement.previousElementSibling, el.parentElement.nextElementSibling);
      for (const m of near) {
        if (!m || this.hidden.has(m) || m.tagName === "HAUL-HELPER") continue;
        const cs = getComputedStyle(m);
        if (cs.position !== "fixed" || !this.visible(m, cs) || m.offsetWidth < innerWidth * 0.9 || m.offsetHeight < innerHeight * 0.9) continue;
        if ((m.innerText || "").trim() || m.querySelector("img,input,select,textarea,iframe,button,a,video,canvas")) continue;
        this.hide(m, "mask");
      }
    },
    // Give scrolling back once no full-screen overlay is left: drop the lock classes and an inline overflow:hidden.
    unlock() {
      const W = innerWidth, H = innerHeight;
      for (const el of document.body.getElementsByTagName("*")) {
        if (el.offsetParent !== null || el.offsetWidth < W * 0.7 || el.offsetHeight < H * 0.7 || this.hidden.has(el) || el.tagName === "HAUL-HELPER") continue;
        const cs = getComputedStyle(el);
        if (cs.position !== "fixed" || !this.visible(el, cs) || cs.pointerEvents === "none") continue;
        const bg = cs.backgroundColor.match(/rgba?\(([^)]+)\)/), alpha = bg ? (bg[1].split(",")[3] == null ? 1 : +bg[1].split(",")[3]) : 0;
        if (alpha > 0.05 || (el.innerText || "").trim()) return;   // something else still covers the page
      }
      for (const el of [document.documentElement, document.body]) {
        el.classList.remove(...LOCK_CLASSES);
        if (el.style.overflow === "hidden" || el.style.overflowY === "hidden") { el.style.removeProperty("overflow"); el.style.removeProperty("overflow-y"); }
      }
    },
    restore() {
      for (const [el, [v, p]] of this.hidden) {
        if (v) el.style.setProperty("display", v, p); else el.style.removeProperty("display");
        el.removeAttribute("data-haul-helper");
      }
      this.hidden.clear();
      this.count = 0;
    },
  };

  // ------------------------------------------------------------------ the item on this page
  function detect() {
    const d = SAFE_PAGE.test(location.pathname + location.hash) ? null : AGENT_ID ? HH.agentItem(location.href, AGENT_ID) : HH.marketItem(location.href);
    const key = d ? d.platform + "/" + d.id : "";
    if (key && item && item.key === key) { Dock.render(); return; }
    item = d ? Object.assign(d, { key }) : null;
    Dock.render();
  }
  let wasSmall = null, rsTimer = 0;
  addEventListener("resize", () => {
    clearTimeout(rsTimer);
    rsTimer = setTimeout(() => {
      const sm = smallView();
      if (sm !== wasSmall) { wasSmall = sm; if (Dock.host && Dock.host.isConnected && Dock.qc) Dock.drawQc(); }
    }, 200);
  }, { passive: true });
  function watchUrl() {
    let last = location.href;
    const check = () => {
      if (location.href === last) { if (Dock.host && !Dock.hidden && !Dock.host.isConnected && item) Dock.render(); return; }
      last = location.href;
      Dock.hidden = false;
      detect();
      Prices.apply();
      Closer.navigated();
    };
    setInterval(check, 800);
    addEventListener("popstate", check);
    addEventListener("hashchange", check);
  }

  // The toolbar popup asks which item this page shows.
  try {
    chrome.runtime.onMessage.addListener((msg, sender, reply) => {
      if (!msg || msg.type !== "hh:page" || sender.id !== chrome.runtime.id) return;
      reply({ item: item && { platform: item.platform, market: item.market, id: item.id }, agentId: AGENT_ID, closed: Closer.count, popupsOn: HH.popupsOn(S, AGENT_ID) });
    });
    chrome.storage.onChanged.addListener((changes, area) => {
      if ((area !== "sync" && area !== "local") || !Object.keys(changes).some(k => k in HH.DEFAULTS)) return;
      HH.getSettings().then(s => {
        S = s;
        onReady(() => { Dock.render(); Prices.apply(); });
        Closer.apply();
      });
    });
  } catch (e) {}

  HH.getSettings().then(s => {
    S = s;
    Closer.apply();                     // the bundled pop-up rules go in before the page draws them
    onReady(() => { detect(); Prices.apply(); watchUrl(); });
  });
})();
