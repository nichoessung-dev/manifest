/* Haul Helper core, shared by the service worker, the content script, the popup and the options page:
   finding the item in a link or page, settings, prices and money formatting. A classic script: it adds self.HH. */
(function (g) {
  "use strict";
  if (g.HH) return;
  const A = g.HH_AGENTS, SITES = g.HH_SITES || [];

  const STOREFRONTS = ["weidian", "taobao", "1688"];
  const MARKET_NAMES = { weidian: "Weidian", taobao: "Taobao", tmall: "Tmall", "1688": "1688" };
  const CURRENCIES = ["USD", "EUR", "GBP", "NOK", "SEK", "DKK", "PLN", "CHF", "CAD", "AUD"];
  const CUR_NAMES = { USD: "US dollar", EUR: "Euro", GBP: "British pound", NOK: "Norwegian krone", SEK: "Swedish krona",
    DKK: "Danish krone", PLN: "Polish zloty", CHF: "Swiss franc", CAD: "Canadian dollar", AUD: "Australian dollar" };

  // ------------------------------------------------------------------ item ids
  // Same rule as the site's QC lookup: 6 to 20 digits once leading zeros are dropped.
  const cleanId = v => { const s = String(v == null ? "" : v).trim().replace(/^0+/, ""); return /^[1-9]\d{5,19}$/.test(s) ? s : null; };
  // A bare id: the marketplace is guessed from its length (the site's rule), and the popup lets people change it.
  const guessPlatform = id => { const n = String(id).length; return n >= 13 ? "1688" : n >= 11 ? "taobao" : "weidian"; };
  const hostIs = (h, d) => h === d || h.endsWith("." + d);
  function plWord(v) {
    v = String(v || "").toLowerCase();
    if (/^(?:weidian|wd|weidian_item|micro)$/.test(v)) return "weidian";
    if (/^(?:taobao|tb|tao|tmall)$/.test(v)) return "taobao";
    if (/^(?:1688|ali|al|alibaba|ali_1688)$/.test(v)) return "1688";
    return null;
  }
  const item = (platform, id, market, extra) => Object.assign({ platform, id, market: market || platform }, extra || {});

  function agentOfHost(h) {
    h = String(h || "").toLowerCase();
    for (const id of Object.keys(A.AGENTS)) if (A.AGENTS[id].hosts.some(d => hostIs(h, d))) return id;
    return null;
  }
  function siteOfHost(h) {
    h = String(h || "").toLowerCase();
    return SITES.find(s => { try { const o = new URL(s.origin).hostname; return hostIs(h, o.replace(/^www\./, "")); } catch (e) { return false; } }) || null;
  }

  // ------------------------------------------------------------------ marketplace item pages
  // weidian.com/item.html?itemID=..., item.taobao.com/item.htm?id=..., detail.tmall.com/item.htm?id=...,
  // world.taobao.com/item/<id>.htm, detail.1688.com/offer/<id>.html, detail.m.1688.com/page/index.html?offerId=...
  function marketItem(href) {
    let u; try { u = new URL(href); } catch (e) { return null; }
    if (!/^https?:$/.test(u.protocol)) return null;
    const h = u.hostname.toLowerCase(), q = u.searchParams, path = u.pathname;
    if (hostIs(h, "weidian.com") || hostIs(h, "vdian.com") || hostIs(h, "koudai.com")) {
      const id = cleanId(q.get("itemID") || q.get("itemId") || q.get("itemid") || q.get("item_id") || (/item/i.test(path) ? q.get("id") : null));
      return id ? item("weidian", id) : null;
    }
    const tmall = hostIs(h, "tmall.com") || hostIs(h, "tmall.hk");
    if (tmall || hostIs(h, "taobao.com")) {
      const m = path.match(/\/item\/(\d{6,20})\.htm/i) || path.match(/\/i(\d{6,20})\.htm/i);
      const id = cleanId(m ? m[1] : (/item|detail/i.test(h + path) ? (q.get("id") || q.get("itemId") || q.get("item_id")) : null));
      return id ? item("taobao", id, tmall ? "tmall" : "taobao") : null;
    }
    if (hostIs(h, "1688.com")) {
      const m = path.match(/\/offer\/(\d{6,20})\.html?/i);
      const id = cleanId(m ? m[1] : (/detail|offer/i.test(h + path) ? (q.get("offerId") || q.get("offer_id")) : null));
      return id ? item("1688", id) : null;
    }
    return null;
  }

  // ------------------------------------------------------------------ agent product pages
  function queryOf(u) {   // the query plus the query of a hash route (#/product?productLink=...)
    const out = new URLSearchParams(u.search), i = u.hash.indexOf("?");
    if (i >= 0) new URLSearchParams(u.hash.slice(i + 1)).forEach((v, k) => { if (!out.has(k)) out.set(k, v); });
    return out;
  }
  function asUrl(v) {
    v = String(v || "").trim();
    for (let k = 0; k < 2 && /^https?%3A/i.test(v); k++) { try { v = decodeURIComponent(v); } catch (e) { break; } }
    if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(v)) v = "https://" + v.replace(/^\/+/, "");
    return v;
  }
  function agentItem(href, agentId) {
    let u; try { u = new URL(href); } catch (e) { return null; }
    agentId = agentId || agentOfHost(u.hostname);
    if (!agentId) return null;
    const q = queryOf(u), path = u.pathname + (u.hash ? u.hash.split("?")[0] : "");
    const extra = { agentId };
    const nm = A.NUM_PL[agentId];
    let m;
    if (nm && (m = path.match(/\/product\/(\d)\/(\d{6,20})(?:[\/?#.]|$)/)) && nm[m[1]] && cleanId(m[2])) return item(nm[m[1]], cleanId(m[2]), null, extra);
    for (const k of ["url", "productLink", "link", "itemUrl", "goodsUrl", "productUrl"]) {
      const v = q.get(k);
      if (!v) continue;
      const r = marketItem(asUrl(v));
      if (r) return Object.assign(r, extra);
      const l = extract(v);
      if (l.platform && cleanId(l.id)) return item(l.platform, cleanId(l.id), null, extra);
    }
    if ((m = path.match(/\/(?:product|goods|item|agent)\/(weidian|taobao|tmall|1688)\/(\d{6,20})/i)) && cleanId(m[2])) {
      const w = m[1].toLowerCase();
      return item(plWord(w), cleanId(m[2]), w === "tmall" ? "tmall" : null, extra);
    }
    if ((m = path.match(/\/item-(?:(micro)-|(1688)-)?(\d{6,20})\.html/i)) && cleanId(m[3])) return item(m[1] ? "weidian" : m[2] ? "1688" : "taobao", cleanId(m[3]), null, extra);
    const plv = q.get("platform") || q.get("mallType") || q.get("malltype") || q.get("mall_type") || q.get("shop_type") || q.get("type") || q.get("source") || q.get("channel");
    const pl = plv && plWord(plv);
    const id = cleanId(q.get("itemId") || q.get("itemID") || q.get("item_id") || q.get("id") || q.get("goodsId") || q.get("offerId") || q.get("productId"));
    if (pl && id) return item(pl, id, plv.toLowerCase() === "tmall" ? "tmall" : null, extra);
    return null;
  }

  // ------------------------------------------------------------------ pasted text (popup)
  // extract() and loose() are the site's own link reader (pages.js pcExtract and pcDetect), without its catalogue.
  function extract(u) {
    u = (u || "").trim();
    if (!u) return {};
    for (let k = 0; k < 3; k++) { let d; try { d = decodeURIComponent(u); } catch (e) { break; } if (d === u) break; u = d; }
    let pl = null, v, m, i;
    const st = u.match(/[?&#](?:shop_type|platform|source|channel|mall_?type)=([a-z0-9_]+)/i);
    if (st) { v = st[1].toLowerCase(); if (/^(?:wd|weidian)/.test(v)) pl = "weidian"; else if (/^(?:1688|ali)/.test(v)) pl = "1688"; else if (/^(?:tb|tao|tmall)/.test(v)) pl = "taobao"; }
    if (!pl) { m = u.match(/\/product\/(weidian|taobao|tmall|1688)\//i); if (m) { v = m[1].toLowerCase(); pl = v === "tmall" ? "taobao" : v; } }
    if (!pl) {
      const H = [["weidian", /(?:^|[\/.@])(?:weidian\.com|youshop10\.com)/i], ["taobao", /(?:^|[\/.@])(?:taobao\.com|tmall\.com|tmall\.hk|tb\.cn)/i], ["1688", /(?:^|[\/.@])(?:1688\.com|alibaba\.com)/i]];
      let b = -1;
      for (i = 0; i < H.length; i++) { m = H[i][1].exec(u); if (m && (b < 0 || m.index < b)) { b = m.index; pl = H[i][0]; } }
    }
    if (!pl) { if (/weidian/i.test(u)) pl = "weidian"; else if (/taobao|tmall/i.test(u)) pl = "taobao"; else if (/alibaba/i.test(u)) pl = "1688"; }
    let id = null;
    const ps = [/(?:^|[?&#\/])item_?id=(\d{6,})/i, /(?:^|[?&#])offer_?id=(\d{6,})/i, /[?&#]id=(\d{6,})/i, /\/offer\/(\d{6,})/i, /\/i(\d{6,})\.htm/i, /\/product\/(?:weidian|taobao|tmall|1688)\/(\d{6,})/i, /\/item\/(\d{6,})/i, /\/(\d{9,})\.html?\b/i];
    for (i = 0; i < ps.length; i++) { m = u.match(ps[i]); if (m) { id = m[1]; break; } }
    if (!id && /^\d{6,}$/.test(u)) id = u;
    const sh = !id && /(?:^|[\/.])(?:m\.tb\.cn|e\.tb\.cn|youshop10\.com|qr\.1688\.com)/i.test(u);
    if (!id && !sh) { m = u.replace(/(?:spm|memberId|referId|affcode|invite_?code|scm|pvid|ut_sk|sku_?id)=[^&#]*/gi, "").match(/(\d{9,})/); if (m) id = m[1]; }
    return { platform: pl, id, short: sh };
  }
  function loose(s) {
    const r = extract(s);
    let pl = r.platform || null, id = r.id || null, m = s.match(/\/(?:agent|product|item|goods)\/(weidian|taobao|tmall|1688)\/(\d{6,})/i);
    if (m) { pl = m[1].toLowerCase(); if (pl === "tmall") pl = "taobao"; if (!id) id = m[2]; }
    if (!pl) { m = s.match(/cssbuy\.com\/item-(?:(micro)-|(1688)-)?(\d{6,})/i); if (m) { pl = m[1] ? "weidian" : m[2] ? "1688" : "taobao"; if (!id) id = m[3]; } }
    if (!pl) { m = s.match(/[?&#](?:type|malltype|mall_type|shop_type|platform|source|channel)=([a-z0-9_]+)/i); if (m) pl = plWord(m[1]); }
    const host = ((s.match(/^(?:[a-z][a-z0-9+.-]*:\/\/)?([^\/?#\s]+)/i) || [])[1] || "").toLowerCase().replace(/^.*@/, "").replace(/:\d+$/, "");
    if (/(?:^|\.)(?:koudai\.com|vdian\.com)$/.test(host)) pl = "weidian";
    id = cleanId(id);
    if (!id) return { short: !!r.short };
    if (pl) return item(pl, id, /tmall/i.test(host) ? "tmall" : null, { source: "text" });
    return item(guessPlatform(id), id, null, { source: "id", guess: true });
  }
  function firstUrl(v) {
    const m = String(v || "").match(/https?:\/\/[^\s<>"'，。、「」【】（）()]+/i);
    if (m) return m[0];
    const d = String(v || "").match(/(?:^|\s)((?:[a-z0-9-]+\.)+(?:com|hk|cn)\/[^\s<>"']*)/i);
    return d ? "https://" + d[1] : "";
  }
  const SHORT_H = /(?:^|\.)(?:tb\.cn|youshop10\.com|koudai\.com|vdian\.com)$|^qr\.1688\.com$/;
  function isShort(u) {
    const h = ((u.match(/^https?:\/\/([^\/?#:]+)/i) || [])[1] || "").toLowerCase();
    return !!h && SHORT_H.test(h) && !/[?&#](?:item_?id|id)=\d{6,}/i.test(u);
  }
  function isShop(v) {
    v = String(v || "");
    try { v = decodeURIComponent(v); } catch (e) {}
    if (/item_?id=|[?&#](?:id|offer_?id)=\d|\/offer\/\d|\/item\/\d|\/i\d{6,}\.htm|\/product\/|^\d+$/i.test(v)) return false;
    return /[?&#]user_?id=\d|^(?:https?:\/\/)?shop\d*\.(?:v\.)?weidian\.com|^(?:https?:\/\/)?(?:www\.|m\.)?weidian\.com\/?(?:[?#]|$)|^(?:https?:\/\/)?shop\d+\.(?:m\.)?(?:taobao|tmall)\.com|^(?:https?:\/\/)?[a-z0-9-]+\.(?:taobao|tmall)\.com\/?(?:[?#]|$)|\.(?:taobao|tmall)\.com\/(?:shop|search|category)|winport|shop\.1688\.com|\.1688\.com\/(?:page|shop)\//i.test(v);
  }
  // -> { platform, id, market, source, guess } | { short } | { shop } | { none } | { empty }
  function detectInput(text) {
    const raw = String(text == null ? "" : text).trim();
    if (!raw) return { empty: true };
    const s = firstUrl(raw) || raw;
    if (/^\d{6,20}$/.test(s)) { const id = cleanId(s); return id ? item(guessPlatform(id), id, null, { source: "id", guess: true }) : { none: true }; }
    let u = null;
    if (/^https?:\/\//i.test(s)) { try { u = new URL(s); } catch (e) {} }
    if (u) {
      const ag = agentOfHost(u.hostname);
      if (ag) { const r = agentItem(u.href, ag); if (r) return Object.assign(r, { source: "agent" }); }
      const mk = marketItem(u.href);
      if (mk) return Object.assign(mk, { source: "url" });
      const site = siteOfHost(u.hostname), pm = u.pathname.match(/\/product\/(\d{6,20})(?:[\/?#]|$)/);
      if (site && pm && cleanId(pm[1])) { const id = cleanId(pm[1]); return item(guessPlatform(id), id, null, { source: "site", guess: true }); }
      if (isShort(u.href)) return { short: true };
    }
    if (isShop(s)) return { shop: true };
    const r = loose(s);
    if (r.id) return r;
    return r.short ? { short: true } : { none: true };
  }

  // ------------------------------------------------------------------ settings
  // agent: the default is the site's default agent (config/agents.js, Oopbuy since 30 Nov 2026). Only a choice the person
  // makes in the settings is saved, so a person who never picked one follows the default.
  // offers: show the agent's new-user offer (a sign-up link) under the Open buttons; offerDone: agent -> true once that
  // link was used or hidden, so it shows until then and never again (like the site's coupon line under Buy).
  const DEFAULTS = Object.freeze({ agent: A.DEFAULT, currency: "USD", button: true, qc: true, popups: true, prices: true,
    offers: true, offerDone: {}, popupSites: {}, sites: {}, dock: "right", qcOpen: true });
  const store = () => chrome.storage.sync || chrome.storage.local;
  function normalize(v) {
    const s = Object.assign({}, DEFAULTS, v || {});
    if (!A.AGENTS[s.agent]) s.agent = DEFAULTS.agent;
    if (!CURRENCIES.includes(s.currency)) s.currency = DEFAULTS.currency;
    if (s.dock !== "left") s.dock = "right";
    for (const k of ["button", "qc", "popups", "prices", "offers", "qcOpen"]) s[k] = !!s[k];
    s.popupSites = Object.assign({}, s.popupSites);
    s.sites = Object.assign({}, s.sites);
    s.offerDone = Object.assign({}, s.offerDone);
    return s;
  }
  function getSettings() {
    return new Promise(res => {
      try { store().get(DEFAULTS, v => { res(normalize(chrome.runtime.lastError ? null : v)); }); }
      catch (e) { res(normalize(null)); }
    });
  }
  function saveSettings(patch) {
    return new Promise(res => {
      try { store().set(patch, () => res(!chrome.runtime.lastError)); } catch (e) { res(false); }
    });
  }
  const sitesOn = s => SITES.filter(x => !s || !s.sites || s.sites[x.id] !== false);
  const popupsOn = (s, agentId) => !!(s && s.popups && agentId && s.popupSites[agentId] !== false);
  // The new-user offer to show next to an Open button for the person's agent, or null (none, switched off, or already used).
  const offerFor = s => s && s.offers && !s.offerDone[s.agent] ? A.offer(s.agent) : null;
  // The offer link was clicked or hidden: it does not show again for that agent.
  function offerUsed(s, agentId) {
    const done = Object.assign({}, s && s.offerDone, { [agentId]: true });
    if (s) s.offerDone = done;
    return saveSettings({ offerDone: done });
  }

  // ------------------------------------------------------------------ prices
  const NUM = "(?<![\\d.,])(\\d{1,3}(?:,\\d{3})+(?:\\.\\d{1,2})?|\\d{1,9}(?:\\.\\d{1,2})?)(?![\\d])";
  const TO = "\\s?(?:-|~|\\u2013|\\u2014|to)\\s?";
  const YEN = "(?:CN)?[\\u00A5\\uFFE5]";
  const PRICE_RX = [
    new RegExp(`${YEN}\\s?${NUM}(?:${TO}(?:${YEN}\\s?)?${NUM})?`, "g"),            // ¥128, ¥ 1,288.00, CN¥128, ¥128 - 256
    new RegExp(`\\b(?:CNY|RMB)\\s?${NUM}(?:${TO}(?:CNY|RMB)?\\s?${NUM})?`, "g"),     // CNY 128, RMB128
    new RegExp(`${NUM}(?:${TO}${NUM})?\\s?(?:CNY|RMB|\\u5143)`, "g"),               // 128 CNY, 128元
  ];
  const PRICE_HINT = /[¥￥元]|CNY|RMB/;
  const num = s => { const v = parseFloat(String(s).replace(/,/g, "")); return isFinite(v) && v > 0 && v < 1e8 ? v : null; };
  // All CNY prices in a text: [{ lo, hi, start, end }]
  function parsePrices(text) {
    text = String(text || "");
    if (!PRICE_HINT.test(text)) return [];
    const out = [];
    for (const rx of PRICE_RX) {
      rx.lastIndex = 0;
      let m;
      while ((m = rx.exec(text))) {
        const lo = num(m[1]), hi = m[2] != null ? num(m[2]) : null, start = m.index, end = m.index + m[0].length;
        if (lo == null || out.some(o => start < o.end && end > o.start)) continue;
        out.push({ lo, hi: hi != null && hi > lo ? hi : null, start, end });
      }
    }
    return out.sort((a, b) => a.start - b.start);
  }
  // Marks that show a price is already in this currency (then no conversion is added next to it).
  const CUR_MARK = { USD: /\bUSD\b|\$/, EUR: /\bEUR\b|€/, GBP: /\bGBP\b|£/, NOK: /\bNOK\b|\bkr\b/i, SEK: /\bSEK\b|\bkr\b/i,
    DKK: /\bDKK\b|\bkr\b/i, PLN: /\bPLN\b|zł/i, CHF: /\bCHF\b/, CAD: /\bCAD\b|CA?\$/, AUD: /\bAUD\b|(?<!C)A\$|AU\$/ };
  function fmtMoney(v, cur) {
    const d = Math.abs(v) >= 1000 ? 0 : 2;
    try { return new Intl.NumberFormat("en-US", { style: "currency", currency: cur, minimumFractionDigits: d, maximumFractionDigits: d }).format(v); }
    catch (e) { return cur + " " + v.toFixed(d); }
  }
  function convert(p, rate, cur) {
    if (!(rate > 0)) return "";
    const a = fmtMoney(p.lo * rate, cur);
    return p.hi ? `${a} to ${fmtMoney(p.hi * rate, cur)}` : a;
  }

  // ------------------------------------------------------------------ messages
  function send(msg) {
    return new Promise(res => {
      try { chrome.runtime.sendMessage(msg, r => { void chrome.runtime.lastError; res(r == null ? null : r); }); }
      catch (e) { res(null); }   // the extension was reloaded or updated under this page
    });
  }
  function findUrl(site, id) { return site.origin + site.find.replace("{id}", encodeURIComponent(id)); }
  // Copies text from a click (popup and settings page): the clipboard API, else the old select-and-copy way.
  async function copyText(text) {
    try { await navigator.clipboard.writeText(text); return true; } catch (e) {}
    const t = document.createElement("textarea");
    t.value = text; t.setAttribute("readonly", ""); t.style.position = "fixed"; t.style.opacity = "0"; t.style.top = "0";
    document.body.append(t); t.select();
    let ok = false;
    try { ok = document.execCommand("copy"); } catch (e) {}
    t.remove();
    return ok;
  }

  g.HH = { STOREFRONTS, MARKET_NAMES, CURRENCIES, CUR_NAMES, CUR_MARK, DEFAULTS, SITES,
    cleanId, guessPlatform, hostIs, agentOfHost, siteOfHost, marketItem, agentItem, extract, detectInput, isShop, isShort, firstUrl,
    getSettings, saveSettings, normalize, sitesOn, popupsOn, offerFor, offerUsed, parsePrices, PRICE_HINT, fmtMoney, convert, send, findUrl, copyText };
})(typeof self !== "undefined" ? self : globalThis);
