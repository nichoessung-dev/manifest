/* Shopping agents: names, sites, invite codes, item link builders and new-user offers.
   Copied from the connected site (puroclassico.com): REFS, AGENT_ORDER and AGENTS from functions/_lib/site.js (the same as
   AGENT_REFS, AGENT_ORDER and AGENTS in index.html), and the sign-up offers from buy1.js (table A). A button here opens
   exactly the link the site gives. Keep the same order as the site: the first agent is the default for new installs.
   Codes are only used when a person clicks a button: nothing here rewrites links or redirects on its own. */
(function (g) {
  "use strict";
  if (g.HH_AGENTS) return;

  const REFS = { mycnbox: "LHYDVW", kakobuy: "w5war", lovegobuy: "9WJ54Y", oopbuy: "LHQC0OS8O", sugargoo: "3751749728009774836",
    litbuy: "N3GYNRNL7", usfans: "VKZFJG", joyagoo: "301083138", superbuy: "Expx5X", cssbuy: "R0dfOUY5QkM1RkU=", hipobuy: "6DJ8GVKLE", boonbuy: "NA6R4R4EC",
    fishgoo: "3920775520241738078", hubbuy: "082A1BdE", itaobuy: "6SMA234Z", gtbuy: "KI06I91RM", bbdbuy: "uDi7jz" };

  // The order agents are listed in everywhere. Since 30 Nov 2026 the site lists Oopbuy first and makes it the default
  // agent (DEFAULT_AGENT = AGENT_ORDER[0]), MyCNBox second. A person's own pick still goes first for them.
  const AGENT_ORDER = ["oopbuy", "mycnbox", "kakobuy", "litbuy", "boonbuy", "hipobuy", "joyagoo", "usfans", "gtbuy", "lovegobuy", "itaobuy", "cssbuy", "hubbuy", "bbdbuy", "sugargoo", "superbuy", "fishgoo"];
  const DEFAULT_AGENT = AGENT_ORDER[0];

  // CSSBuy reads the invite code only on its sign-up page (item pages drop it), so its button opens this link.
  const CSSBUY_REG = `https://www.cssbuy.com/register?invite=${REFS.cssbuy}`;
  const plOf = (p, m) => m[p.platform] != null ? m[p.platform] : m.weidian;
  const PL_WORD = { weidian: "weidian", taobao: "taobao", "1688": "1688" }, PL_NUM = { weidian: 2, taobao: 1, "1688": 0 };
  function origUrl(p) {
    const id = p.itemId || p.id;
    if (p.platform === "taobao") return `https://item.taobao.com/item.htm?id=${id}`;
    if (p.platform === "1688") return `https://detail.1688.com/offer/${id}.html`;
    return `https://weidian.com/item.html?itemID=${id}`;
  }

  // p = { platform: "weidian" | "taobao" | "1688", id: "<item id>" }
  // hosts: the agent's own sites (subdomains included), used to spot its product pages.
  const AGENTS = {
    mycnbox:   { name: "MyCNBox",   hosts: ["mycnbox.com"],   build: p => `https://mycnbox.com/goodsDetail?mallType=${p.platform}&itemId=${p.itemId || p.id}&referId=${REFS.mycnbox}` },
    kakobuy:   { name: "KakoBuy",   hosts: ["kakobuy.com"],   build: p => `https://kakobuy.com/item/details?url=${encodeURIComponent(origUrl(p))}&affcode=${REFS.kakobuy}` },
    oopbuy:    { name: "Oopbuy",    hosts: ["oopbuy.com"],    build: p => `https://oopbuy.com/product/${p.platform}/${p.itemId || p.id}?inviteCode=${REFS.oopbuy}` },
    litbuy:    { name: "Litbuy",    hosts: ["litbuy.com"],    build: p => `https://www.litbuy.com/product/${plOf(p, PL_WORD)}/${p.itemId || p.id}?inviteCode=${REFS.litbuy}` },
    joyagoo:   { name: "Joyagoo",   hosts: ["joyagoo.com"],   build: p => `https://joyagoo.com/product?id=${p.itemId || p.id}&platform=${plOf(p, { weidian: "WEIDIAN", taobao: "TAOBAO", "1688": "ALI_1688" })}&ref=${REFS.joyagoo}` },
    sugargoo:  { name: "Sugargoo",  hosts: ["sugargoo.com"],  build: p => `https://www.sugargoo.com/#/home/productDetail?productLink=${encodeURIComponent(origUrl(p))}&memberId=${REFS.sugargoo}` },
    hipobuy:   { name: "Hipobuy",   hosts: ["hipobuy.com"],   build: p => `https://hipobuy.com/product/${plOf(p, PL_WORD)}/${p.itemId || p.id}?inviteCode=${REFS.hipobuy}` },
    boonbuy:   { name: "Boonbuy",   hosts: ["boonbuy.com"],   build: p => `https://boonbuy.com/product/${plOf(p, PL_WORD)}/${p.itemId || p.id}?inviteCode=${REFS.boonbuy}` },
    usfans:    { name: "USFans",    hosts: ["usfans.com"],    build: p => `https://www.usfans.com/product/${plOf(p, { weidian: 3, taobao: 2, "1688": 1 })}/${p.itemId || p.id}?ref=${REFS.usfans}` },
    gtbuy:     { name: "GTBuy",     hosts: ["gtbuy.com"],     build: p => `https://www.gtbuy.com/product/${plOf(p, PL_NUM)}/${p.itemId || p.id}?inviteCode=${REFS.gtbuy}` },
    lovegobuy: { name: "LoveGoBuy", hosts: ["lovegobuy.com"], build: p => `https://www.lovegobuy.com/product?platform=${p.platform}&id=${p.itemId || p.id}&invite_code=${REFS.lovegobuy}` },
    superbuy:  { name: "Superbuy",  hosts: ["superbuy.com"],  build: p => `https://www.superbuy.com/en/page/buy?from=search-input&url=${encodeURIComponent(origUrl(p))}&partnercode=${REFS.superbuy}` },
    itaobuy:   { name: "iTaoBuy",   hosts: ["itaobuy.com"],   build: p => `https://www.itaobuy.com/product-detail?url=${encodeURIComponent(origUrl(p))}&inviteCode=${REFS.itaobuy}` },
    cssbuy:    { name: "CSSBuy",    hosts: ["cssbuy.com"],    build: () => CSSBUY_REG, signup: true },
    fishgoo:   { name: "Fishgoo",   hosts: ["fishgoo.com"],   build: p => `https://www.fishgoo.com/#/product?productLink=${encodeURIComponent(origUrl(p))}&memberId=${REFS.fishgoo}` },
    hubbuy:    { name: "Hubbuy",    hosts: ["hubbuy.com"],    build: p => `https://www.hubbuy.com/product/${plOf(p, PL_NUM)}/${p.itemId || p.id}?inviteCode=${REFS.hubbuy}` },
    bbdbuy:    { name: "BBDBuy",    hosts: ["bbdbuyeu.com"],  build: p => `https://www.bbdbuyeu.com/goods/${plOf(p, { weidian: "WEIDIAN", taobao: "TAOBAO", "1688": "1688" })}/${p.itemId || p.id}?inviteCode=${REFS.bbdbuy}` },
  };
  // keep AGENTS in AGENT_ORDER (Object.keys then gives this order everywhere)
  { const o = {}; AGENT_ORDER.forEach(k => { if (AGENTS[k]) o[k] = AGENTS[k]; }); Object.keys(AGENTS).forEach(k => { if (!o[k]) o[k] = AGENTS[k]; });
    Object.keys(AGENTS).forEach(k => { delete AGENTS[k]; }); Object.assign(AGENTS, o); }

  // New-user offers: the agent's sign-up link with our code and what its sign-up page promises (the site's buy1.js, table A;
  // Oopbuy's read on 30 Nov 2026: a ¥3,500 bonus coupon bundle and a shipping coupon up to 30% off). Shown as a link the
  // person may click; read the agents' sign-up pages again when they change their banners.
  // [sign-up link with our code, coupon line, short offer, invite code, extra perk]
  const OFFERS = {
    oopbuy: ["https://oopbuy.com/register?inviteCode=LHQC0OS8O", "Up to ¥3,500 in new-user coupons", "¥3,500", "LHQC0OS8O", "Plus a shipping coupon, up to 30% off"],
    mycnbox: ["https://mycnbox.com/login/main-login?inviteCode=AACPYA", "Up to $500 in new-user coupons", "$500", "AACPYA"],
    kakobuy: ["https://ikako.vip/r/w5war", "Up to $410 in new-user coupons", "$410", "w5war"],
    litbuy: ["https://litbuy.com/register?inviteCode=N3GYNRNL7", "Up to 40% off shipping, plus 17 coupons", "40%", "N3GYNRNL7"],
    hipobuy: ["https://hipobuy.com/register?inviteCode=6DJ8GVKLE", "Up to 25% off, plus a ¥100 coupon", "25%", "6DJ8GVKLE"],
    joyagoo: ["https://joyagoo.com/register?ref=301083138", "Up to ¥1,200 in new-user coupons", "¥1,200", "301083138"],
    gtbuy: ["https://gtbuy.com/register?inviteCode=KI06I91RM", "Up to 40% off shipping for new users", "40%", "KI06I91RM"],
  };
  // The colours of each agent's logo for its offer card ([from, to, dark text]), as the site's sign-up ticket (SU_TIX in
  // index.html). Other agents get the neutral pair.
  const TICKET = { oopbuy: ["#e30e68", "#a30a4b"], mycnbox: ["#ea0305", "#a80204"], kakobuy: ["#ea011c", "#a80114"], hipobuy: ["#215885", "#183f60"],
    litbuy: ["#fad501", "#f4b400", 1], gtbuy: ["#fba026", "#f68a0a", 1], joyagoo: ["#2a2a2a", "#0a0a0a"] };
  // -> { id, name, url, line, short, offer, code, more, colors } | null.  short: the line without "new-user" ("Up to ¥3,500 in coupons").
  function offer(agentId) {
    const o = OFFERS[agentId], a = AGENTS[agentId];
    if (!o || !a) return null;
    return { id: agentId, name: a.name, url: o[0], line: o[1], short: o[1].replace(/\s*new-user\s+/i, " "), offer: o[2], code: o[3], more: o[4] || "",
      colors: TICKET[agentId] || ["#2a2a2a", "#0a0a0a"] };
  }

  // Agents that put a number for the marketplace in their item paths (the reverse of the builders above).
  const NUM_PL = {
    usfans: { 3: "weidian", 2: "taobao", 1: "1688" },
    gtbuy: { 2: "weidian", 1: "taobao", 0: "1688" },
    hubbuy: { 2: "weidian", 1: "taobao", 0: "1688" },
  };

  // The agents in order, with the person's own agent first (as on the site).
  function ordered(first) {
    const ids = Object.keys(AGENTS);
    if (first && AGENTS[first]) { ids.splice(ids.indexOf(first), 1); ids.unshift(first); }
    return ids.map(id => Object.assign({ id }, AGENTS[id]));
  }
  // One agent's link for one item, or "" when the item is not usable.
  function link(agentId, item) {
    const a = AGENTS[agentId];
    if (!a || !item || !/^\d{6,20}$/.test(String(item.id)) || !PL_WORD[item.platform]) return "";
    return a.build({ platform: item.platform, id: String(item.id) });
  }

  g.HH_AGENTS = { REFS, ORDER: AGENT_ORDER, DEFAULT: DEFAULT_AGENT, AGENTS, OFFERS, NUM_PL, origUrl, ordered, link, offer };
})(typeof self !== "undefined" ? self : globalThis);
