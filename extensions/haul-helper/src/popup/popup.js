/* Haul Helper popup: paste a Taobao, Weidian, 1688 or Tmall link (or an agent link, or an item ID) and open it on an
   agent. Invite codes are only in the links the person clicks or copies. */
(async function () {
  "use strict";
  const AG = self.HH_AGENTS, $ = id => document.getElementById(id);
  const q = $("q"), hint = $("hint");
  const SHOW_AGENTS = 7;     // other agents shown before "more" (the site shows the first few, then "See more agents")
  let S = await HH.getSettings();
  let cur = null;            // { platform, id, market, source, guess }
  let fromPage = false, qcTimer = 0, qcToken = 0, moreOpen = false;

  const NS = "http://www.w3.org/2000/svg";
  function h(tag, attrs, kids) {
    const el = document.createElement(tag);
    for (const k of Object.keys(attrs || {})) {
      const v = attrs[k];
      if (v == null || v === false) continue;
      if (k === "text") el.textContent = v;
      else if (k === "on") for (const e of Object.keys(v)) el.addEventListener(e, v[e]);
      else el.setAttribute(k, v === true ? "" : v);
    }
    for (const c of [].concat(kids || [])) if (c != null) el.append(c);
    return el;
  }
  function icon(paths, size, sw) {
    const s = document.createElementNS(NS, "svg");
    const at = { viewBox: "0 0 24 24", width: size || 16, height: size || 16, fill: "none", stroke: "currentColor", "stroke-width": sw || 2,
      "stroke-linecap": "round", "stroke-linejoin": "round", "aria-hidden": "true" };
    for (const k of Object.keys(at)) s.setAttribute(k, at[k]);
    for (const d of [].concat(paths)) { const p = document.createElementNS(NS, "path"); p.setAttribute("d", d); s.append(p); }
    return s;
  }
  const I = {
    gift: ["M4 11h16v9a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1z", "M3 7h18v4H3z", "M12 7v14", "M12 7c-1.5-3.5-6-3.8-6-1.2C6 7 8 7 12 7z", "M12 7c1.5-3.5 6-3.8 6-1.2C18 7 16 7 12 7z"],
    right: "M9 18l6-6-6-6", x: ["M18 6L6 18", "M6 6l12 12"], out: ["M7 17L17 7", "M9 7h8v8"], down: "M6 9l6 6 6-6", up: "M6 15l6-6 6 6",
  };
  function say(text, warn) { hint.textContent = text; hint.classList.toggle("warn", !!warn); }

  // ----- what the page in this tab shows (asked from our content script; no tab permissions needed)
  async function fromTab() {
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (!tab || tab.id == null) return null;
      return await new Promise(res => chrome.tabs.sendMessage(tab.id, { type: "hh:page" }, r => { void chrome.runtime.lastError; res(r || null); }));
    } catch (e) { return null; }
  }

  // ----- the agent's new-user offer (a sign-up link with our code), in the intro or under the Open button
  function drawOffer() {
    const o = HH.offerFor(S), inItem = !!cur;
    for (const id of ["offer-intro", "offer-item"]) $(id).replaceChildren();
    if (!o) return;
    const [c1, c2, dark] = o.colors;
    const go = h("a", { class: "offer-go", href: o.url, target: "_blank", rel: "noopener noreferrer", "data-offer": o.id,
      title: `${o.line} with our invite code ${o.code}. ${o.name}'s sign-up page opens in a new tab.`,
      on: { click: () => { HH.offerUsed(S, o.id); setTimeout(drawOffer, 400); } } }, [
      h("span", { class: "gift" + (dark ? " dk" : ""), style: `--c1:${c1};--c2:${c2}` }, icon(I.gift, 15)),
      h("span", { class: "offer-t" }, [h("b", { text: `New to ${o.name}?` }), " ", h("span", { text: o.short })]),
      h("span", { class: "offer-cta" }, ["Sign up", icon(I.right, 14, 2.4)]),
    ]);
    const x = h("button", { class: "offer-x", type: "button", "aria-label": `Hide the ${o.name} offer`, title: "Hide",
      on: { click: async () => { await HH.offerUsed(S, o.id); drawOffer(); q.focus(); } } }, icon(I.x, 13, 2.4));
    $(inItem ? "offer-item" : "offer-intro").append(h("div", { class: "offer" }, [go, x]));
  }

  function drawIntro() {
    const a = AG.AGENTS[S.agent];
    $("tip-agent").textContent = `Open it on ${a.name}`;
    $("tip-agent-t").textContent = `One click from the item page, or paste a link above. ${AG.ORDER.length - 1} more agents a click away.`;
    $("tip-cur").textContent = `Prices in ${S.currency}`;
  }

  function render() {
    const d = HH.detectInput(q.value);
    $("clear").hidden = !q.value;
    if (d.empty || d.short || d.shop || d.none) {
      cur = null;
      $("q-label").textContent = "Item link or ID";
      $("result").hidden = true;
      $("intro").hidden = !d.empty;
      if (d.empty) say("Works with item links, agent links and item IDs.");
      else if (d.short) say("This is a share link. Open it in your browser, then copy the full link from the address bar.", true);
      else if (d.shop) say("This is a shop link. Open one item in the shop and copy that link.", true);
      else say("No item ID found. Paste a full item link or an item ID.", true);
      drawOffer();
      return;
    }
    const same = cur && cur.id === d.id && cur.userPicked;
    cur = same ? cur : d;
    draw();
  }

  function draw() {
    const it = cur;
    $("intro").hidden = true;
    $("result").hidden = false;
    for (const b of document.querySelectorAll(".chips button")) b.setAttribute("aria-checked", b.dataset.pl === it.platform ? "true" : "false");
    $("iid").textContent = (it.market === "tmall" ? "Tmall item " : "Item ") + it.id;
    // the guess note is the only hint while an item shows; the label says where the item came from
    say(it.guess && !it.userPicked ? "Marketplace guessed from the ID. Pick another one if it is wrong." : "");
    $("q-label").textContent = fromPage ? "Item on this page" : it.source === "agent" && AG.AGENTS[it.agentId] ? `Item from a ${AG.AGENTS[it.agentId].name} link` : "Item link or ID";

    const mine = AG.AGENTS[S.agent];
    const p = $("primary");
    p.href = AG.link(S.agent, it);
    $("primary-t").textContent = `Open on ${mine.name}`;
    p.title = mine.signup ? "CSSBuy keeps invite codes only on its sign-up page, so this opens sign-up." : `Open this item on ${mine.name}`;
    $("copy-t").textContent = "Copy";
    $("copy").classList.remove("done");
    drawOffer();
    drawAgents();
    clearTimeout(qcTimer);
    qcTimer = setTimeout(loadQc, 250);
  }

  function drawAgents() {
    const list = $("agents"), it = cur;
    list.replaceChildren();
    const others = AG.ordered(S.agent).slice(1).filter(a => AG.link(a.id, it));
    others.forEach((a, i) => {
      list.append(h("a", { href: AG.link(a.id, it), target: "_blank", rel: "noopener noreferrer", "data-agent": a.id, hidden: !moreOpen && i >= SHOW_AGENTS,
        title: a.signup ? "CSSBuy keeps invite codes only on its sign-up page, so this opens sign-up." : `Open on ${a.name}` },
        [a.name, a.signup ? h("small", { text: "sign-up page" }) : null]));
    });
    if (others.length > SHOW_AGENTS + 1) {
      const n = others.length - SHOW_AGENTS;
      list.append(h("button", { type: "button", class: "more", "aria-expanded": moreOpen ? "true" : "false",
        on: { click: () => { moreOpen = !moreOpen; drawAgents(); const b = list.querySelector("button.more"); if (b) b.focus(); } } },
        moreOpen ? "Show fewer" : `${n} more`));
    } else list.querySelectorAll("a[hidden]").forEach(a => { a.hidden = false; });
  }

  // ----- QC photos for the item
  async function loadQc(fresh) {
    const it = cur, token = ++qcToken;
    if (!it || !S.qc || !HH.sitesOn(S).length) { $("qc").hidden = true; return; }
    $("qc").hidden = false;
    const sub = $("qc-sub"), row = $("qc-row"), link = $("qc-link");
    sub.textContent = "Looking for photos";
    sub.classList.remove("warn");
    row.className = "qc-row";
    row.replaceChildren(...[0, 1, 2, 3, 4].map(() => h("span", { class: "sk", "aria-hidden": "true" })));
    link.hidden = true;
    const r = await HH.send({ type: "hh:qc", storefront: it.platform, id: it.id, fresh: !!fresh });
    if (token !== qcToken) return;
    row.replaceChildren();
    if (r && r.off) { $("qc").hidden = true; return; }
    if (r && r.find) { link.replaceChildren(`See it on ${r.site.name}`, icon(I.out, 13, 2.2)); link.href = r.find; link.hidden = false; }
    if (!r || !r.ok || (!r.thumbs.length && r.error)) {
      sub.textContent = "Could not load photos";
      sub.classList.add("warn");
      row.className = "qc-msg";
      row.append(h("span", { text: "The photo lookup did not answer." }),
        h("button", { class: "btn small", type: "button", text: "Try again", on: { click: () => loadQc(true) } }));
      return;
    }
    if (r.thumbs.length) {
      sub.textContent = r.count > r.thumbs.length ? `${r.count} on record` : `${r.count} photo${r.count === 1 ? "" : "s"}`;
      r.thumbs.slice(0, 5).forEach((u, i) => {
        const img = h("img", { src: u, alt: `QC photo ${i + 1}`, loading: "lazy", referrerpolicy: "no-referrer" });
        const a = h("a", { href: r.find, target: "_blank", rel: "noopener", title: `See all photos on ${r.site.name}` }, img);
        img.addEventListener("error", () => a.remove());
        row.append(a);
      });
    } else {
      sub.textContent = "No QC photos yet";
      row.className = "qc-msg";
      row.append(h("span", { text: `No buyer photos on record for this item yet.` }));
    }
  }

  // ----- events
  q.addEventListener("input", () => { fromPage = false; render(); });
  q.addEventListener("keydown", e => { if (e.key === "Enter" && cur) { e.preventDefault(); $("primary").click(); } });
  $("clear").addEventListener("click", () => { q.value = ""; fromPage = false; render(); q.focus(); });
  for (const b of document.querySelectorAll(".chips button")) {
    b.addEventListener("click", () => { if (!cur) return; cur = Object.assign({}, cur, { platform: b.dataset.pl, market: b.dataset.pl, userPicked: true }); draw(); });
  }
  $("copy").addEventListener("click", async () => {
    const url = $("primary").href;
    if (!url) return;
    const ok = await HH.copyText(url);
    $("copy-t").textContent = ok ? "Copied" : "Copy failed";
    $("copy").classList.toggle("done", ok);
  });
  $("opts").addEventListener("click", () => { chrome.runtime.openOptionsPage(); window.close(); });

  // ----- the pop-up closer switch for the agent site in this tab
  function drawSite(info) {
    const a = AG.AGENTS[info.agentId];
    if (!a) return;
    const on = HH.popupsOn(S, info.agentId);
    $("site").hidden = false;
    $("site-name").textContent = `Close pop-ups on ${a.name}`;
    $("site-toggle").checked = on;
    $("site-note").textContent = !on ? "Off on this site" : info.closed ? `On. ${info.closed} closed on this page.` : "On. Login and checkout are never touched.";
    $("site").title = "Hides sign-up and promo pop-ups on this site. Login and checkout forms are never touched.";
  }
  drawIntro();
  const info = await fromTab();
  if (info && info.agentId) {
    drawSite(info);
    $("site-toggle").addEventListener("change", async e => {
      const ps = Object.assign({}, S.popupSites, { [info.agentId]: e.target.checked });
      const patch = { popupSites: ps };
      if (e.target.checked && !S.popups) patch.popups = true;
      await HH.saveSettings(patch);
      S = await HH.getSettings();
      drawSite(Object.assign({}, info, { closed: e.target.checked ? info.closed : 0 }));
    });
  }
  if (info && info.item) {
    const it = info.item;
    q.value = it.market === "tmall" ? `https://detail.tmall.com/item.htm?id=${it.id}` : AG.origUrl(it);
    fromPage = true;
  }
  render();
  q.focus();
  if (fromPage) q.select();
})();
