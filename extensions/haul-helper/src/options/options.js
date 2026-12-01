/* Haul Helper settings page (also the welcome page after install: options.html#welcome). Every change is saved at once
   (chrome.storage.sync, so it follows the person's browser). */
(async function () {
  "use strict";
  const AG = self.HH_AGENTS, $ = id => document.getElementById(id);
  let S = await HH.getSettings();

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
    document.body.classList.add("is-welcome");
    document.title = "Welcome to Haul Helper";
  }
  // the steps and the small picture follow the person's agent and currency
  function drawWelcome() {
    const name = AG.AGENTS[S.agent].name;
    $("w-agent").textContent = `Click "Open in ${name}"`;
    $("w-go").textContent = "Open in " + name;
    if (rates && rates.rates && rates.rates[S.currency]) $("w-fx").textContent = "≈ " + HH.fmtMoney(128 * rates.rates[S.currency], S.currency);
  }

  // ----- agent and currency
  const agentSel = $("agent");
  for (const a of AG.ordered()) agentSel.append(h("option", { value: a.id, text: a.name + (a.signup ? " (sign-up page)" : "") }));
  agentSel.value = S.agent;
  agentSel.addEventListener("change", () => { save({ agent: agentSel.value }); drawWelcome(); });

  const curSel = $("currency");
  for (const c of HH.CURRENCIES) curSel.append(h("option", { value: c, text: `${c}, ${HH.CUR_NAMES[c]}` }));
  curSel.value = S.currency;
  curSel.addEventListener("change", () => { save({ currency: curSel.value }); showRates().then(drawWelcome); });

  let rates = null;
  async function showRates() {
    if (!rates) rates = await HH.send({ type: "hh:rates" });
    const note = $("rates-note");
    if (!rates || !rates.rates) { note.textContent = "Shown next to CNY prices."; return; }
    const day = new Date(rates.updated).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
    const ex = HH.fmtMoney(100 * rates.rates[S.currency], S.currency);
    note.textContent = `¥100 is about ${ex}.`;
    note.title = rates.source === "live" ? `Rates of ${day}` : `Built-in rates of ${day}`;
  }
  showRates().then(drawWelcome);

  // ----- features
  const FEATURES = [
    ["button", "Open in agent button", "On Taobao, Weidian, 1688 and Tmall item pages."],
    ["qc", "QC photos", "Buyer photos of the item you are looking at."],
    ["prices", "Prices in your currency", "Next to CNY prices."],
    ["popups", "Pop-up closer", "Hides promo pop-ups on agent sites. Never on login or checkout."],
  ];
  const feat = $("features");
  for (const [key, title, text] of FEATURES) {
    const [sw, input] = toggle("f-" + key, S[key], title);
    input.addEventListener("change", () => {
      save({ [key]: input.checked });
      if (key === "popups") drawPopupSites();
    });
    feat.append(h("div", { class: "row sw" }, [h("div", { class: "row-t" }, [h("label", { for: "f-" + key, text: title }), h("span", { class: "note", text })]), sw]));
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

  // ----- where QC photos come from (config/sites.js), by address
  const con = $("connected");
  for (const s of HH.SITES) {
    const host = s.origin.replace(/^https:\/\//, "");
    const [sw, input] = toggle("s-" + s.id, S.sites[s.id] !== false, `Look up QC photos on ${host}`);
    input.addEventListener("change", () => save({ sites: Object.assign({}, S.sites, { [s.id]: input.checked }) }));
    con.append(h("div", { class: "row sw" }, [h("div", { class: "row-t" }, h("label", { for: "s-" + s.id, text: host })), sw]));
  }

  // settings changed in another tab or by the popup
  chrome.storage.onChanged.addListener(async (changes, area) => {
    if (area !== "sync" && area !== "local") return;
    if (!Object.keys(changes).some(k => k in HH.DEFAULTS)) return;
    S = await HH.getSettings();
    agentSel.value = S.agent; curSel.value = S.currency;
  });

  drawWelcome();
  $("ver").textContent = "Version " + chrome.runtime.getManifest().version;
})();
