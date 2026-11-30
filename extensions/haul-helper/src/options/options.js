/* Haul Helper settings page (also the welcome page after install: options.html#welcome). Every change is saved at once
   (chrome.storage.sync, so it follows the person's browser). */
(async function () {
  "use strict";
  const AG = self.HH_AGENTS, $ = id => document.getElementById(id);
  let S = await HH.getSettings();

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
  const I = { copy: ["M9 9h11v11H9z", "M5 15V6.5A2.5 2.5 0 0 1 7.5 4H15"], ok: "M5 12.5l4.5 4.5L19 7.5", out: ["M7 17L17 7", "M9 7h8v8"] };

  let savedTimer = 0;
  async function save(patch) {
    Object.assign(S, patch);
    const ok = await HH.saveSettings(patch);
    const el = $("saved");
    el.textContent = ok ? "Saved" : "Could not save";
    el.classList.toggle("bad", !ok);
    el.classList.add("on");
    clearTimeout(savedTimer);
    savedTimer = setTimeout(() => el.classList.remove("on"), 1400);
  }
  function toggle(id, checked, label) {
    const input = h("input", { type: "checkbox", id, "aria-label": label });
    input.checked = !!checked;
    return [h("label", { class: "switch" }, [input, h("span")]), input];
  }

  // ----- welcome (first run)
  if (location.hash === "#welcome") {
    $("welcome").hidden = false;
    document.title = "Welcome to Haul Helper";
  }
  function drawWelcome() { $("w-agent").textContent = `Click "Open in ${AG.AGENTS[S.agent].name}"`; }

  // ----- agent and currency
  const agentSel = $("agent");
  for (const a of AG.ordered()) agentSel.append(h("option", { value: a.id, text: a.name + (a.id === AG.DEFAULT ? " (default)" : "") + (a.signup ? " (opens sign-up)" : "") }));
  agentSel.value = S.agent;
  agentSel.addEventListener("change", () => { save({ agent: agentSel.value }); drawOffer(); drawWelcome(); });

  // the agent's new-user offer: its sign-up link with our code, as a ticket in the colours of its logo (the site's sign-up step)
  function drawOffer() {
    const box = $("offer"), o = S.offers ? AG.offer(S.agent) : null;
    box.replaceChildren();
    box.hidden = !o;
    if (!o) return;
    const [c1, c2, dark] = o.colors;
    const amount = o.line.replace(/^Up to\s+\S+\s+/i, "");   // "in new-user coupons"
    const copyBtn = h("button", { class: "tix-btn ghost", type: "button", "aria-label": `Copy the invite code ${o.code}`,
      on: { click: async () => {
        const ok = await HH.copyText(o.code);
        copyBtn.replaceChildren(icon(ok ? I.ok : I.copy, 15, 2.2), ok ? "Copied" : "Copy failed");
        setTimeout(() => copyBtn.replaceChildren(icon(I.copy, 15, 2.2), "Copy"), 1600);
      } } }, [icon(I.copy, 15, 2.2), "Copy"]);
    box.append(h("div", { class: "tix" + (dark ? " dk" : ""), style: `--c1:${c1};--c2:${c2}`, "data-offer": o.id }, [
      h("div", { class: "tix-top" }, [h("span", { class: "tix-name", text: o.name }), h("span", { class: "tix-tag", text: "New-user gift" })]),
      h("div", { class: "tix-amt num" }, [h("small", { text: "Up to" }), o.offer]),
      h("p", { class: "tix-sub" }, [amount, o.more ? h("span", { text: o.more }) : null]),
      h("div", { class: "tix-cut", "aria-hidden": "true" }),
      h("div", { class: "tix-code" }, [
        h("span", { class: "tix-c" }, [h("small", { text: "Invite code" }), h("b", { text: o.code })]),
        copyBtn,
        h("a", { class: "tix-btn", href: o.url, target: "_blank", rel: "noopener noreferrer", on: { click: () => HH.offerUsed(S, o.id) } },
          [`Create my ${o.name} account`, icon(I.out, 15, 2.2)]),
      ]),
    ]), h("p", { class: "note tix-note", text: `New to ${o.name}? Sign up with our link and the coupons are added to your new account. Already have one? Nothing to do here.` }));
  }

  const curSel = $("currency");
  for (const c of HH.CURRENCIES) curSel.append(h("option", { value: c, text: `${c}, ${HH.CUR_NAMES[c]}` }));
  curSel.value = S.currency;
  curSel.addEventListener("change", () => { save({ currency: curSel.value }); showRates(); });

  let rates = null;
  async function showRates() {
    if (!rates) rates = await HH.send({ type: "hh:rates" });
    const note = $("rates-note");
    if (!rates || !rates.rates) { note.textContent = "Shown next to CNY prices."; return; }
    const day = new Date(rates.updated).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
    const ex = HH.fmtMoney(100 * rates.rates[S.currency], S.currency);
    note.textContent = rates.source === "live"
      ? `Shown next to CNY prices. ¥100 is about ${ex} (rates of ${day}).`
      : `Shown next to CNY prices. ¥100 is about ${ex} (built-in rates of ${day}).`;
  }
  showRates();

  // ----- features
  const FEATURES = [
    ["button", "Agent button on item pages", "A small button on Taobao, Weidian, 1688 and Tmall item pages opens the item on your agent."],
    ["qc", "QC photos panel", "Shows buyer QC photos of the item, when a connected site has them."],
    ["popups", "Pop-up closer", "Hides sign-up and promo pop-ups on agent sites. Never touches login or checkout forms."],
    ["prices", "Prices in your currency", "Adds your currency next to CNY prices on marketplace and agent pages."],
    ["offers", "New-user offers", "A short line with your agent's sign-up coupons under the Open buttons, until you use or hide it."],
  ];
  const feat = $("features");
  for (const [key, title, text] of FEATURES) {
    const [sw, input] = toggle("f-" + key, S[key], title);
    input.addEventListener("change", () => {
      save({ [key]: input.checked });
      if (key === "popups") drawPopupSites();
      if (key === "offers") drawOffer();
    });
    feat.append(h("div", { class: "row sw" }, [h("div", { class: "row-t" }, [h("b", { text: title }), h("span", { class: "note", text })]), sw]));
  }

  // ----- pop-up closer per site
  function drawPopupSites() {
    const box = $("sites-popups");
    box.replaceChildren();
    for (const a of AG.ordered()) {
      const [sw, input] = toggle("p-" + a.id, S.popupSites[a.id] !== false, `Close pop-ups on ${a.name}`);
      input.disabled = !S.popups;
      input.addEventListener("change", () => save({ popupSites: Object.assign({}, S.popupSites, { [a.id]: input.checked }) }));
      box.append(h("label", { for: "p-" + a.id }, [h("span", { text: a.name }), sw]));
    }
    box.classList.toggle("off", !S.popups);
  }
  drawPopupSites();

  // ----- dock corner
  function drawDock() { for (const b of document.querySelectorAll(".seg button")) b.setAttribute("aria-checked", b.dataset.dock === S.dock ? "true" : "false"); }
  for (const b of document.querySelectorAll(".seg button")) b.addEventListener("click", () => { save({ dock: b.dataset.dock }); drawDock(); });
  drawDock();

  // ----- connected sites (config/sites.js)
  const con = $("connected");
  for (const s of HH.SITES) {
    const [sw, input] = toggle("s-" + s.id, S.sites[s.id] !== false, `Use ${s.name} for QC photos`);
    input.addEventListener("change", () => save({ sites: Object.assign({}, S.sites, { [s.id]: input.checked }) }));
    con.append(h("div", { class: "row sw" }, [
      h("div", { class: "site-o" }, [h("b", { text: s.name }), h("a", { href: s.origin, target: "_blank", rel: "noopener", text: s.origin.replace(/^https:\/\//, "") })]),
      sw,
    ]));
  }

  // settings changed in another tab or by the popup (the offer line used there, for example)
  chrome.storage.onChanged.addListener(async (changes, area) => {
    if (area !== "sync" && area !== "local") return;
    if (!Object.keys(changes).some(k => k in HH.DEFAULTS)) return;
    S = await HH.getSettings();
    agentSel.value = S.agent; curSel.value = S.currency;
  });

  drawWelcome();
  drawOffer();
  $("ver").textContent = "Version " + chrome.runtime.getManifest().version;
})();
