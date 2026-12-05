/* Sign-up offers: window.pcSignup(agent) gives the agent's sign-up link with our code, its coupon line, short offer, invite
   code and any extra perk, for the app's coupon line under Buy, the tour's Oopbuy tile and its "Make your account" step.
   Not on Wishifinds (KakoBuy only, his own codes): it stops there.
   Until 30 Nov 2026 this file also showed a sign-up sheet on the first Buy tap. The owner had it removed the same day
   ("this can be a bit annoying ... i dont like this", chose "Remove it"): Buy opens the find straight away. */
(function () {
  "use strict";
  if (/archive-finds\.com$|^archive\./.test(location.hostname)) return;
  // [name, sign-up link with our code, coupon line, short offer, invite code, more]: the offers as each agent's sign-up page
  // states them (Oopbuy read on 30 Nov 2026: "¥3500 bonus coupon", shipping coupon up to 30% off); the same codes as
  // AGENT_REFS / AGENT_REG in index.html
  var A = {
    oopbuy: ["Oopbuy", "https://oopbuy.com/register?inviteCode=LHQC0OS8O", "Up to ¥3,500 in new-user coupons", "¥3,500", "LHQC0OS8O", "Plus a shipping coupon, up to 30% off"],
    mycnbox: ["MyCNBox", "https://mycnbox.com/login/main-login?inviteCode=AACPYA", "Up to $500 in new-user coupons", "$500", "AACPYA"],
    kakobuy: ["KakoBuy", "https://ikako.vip/r/w5war", "Up to $410 in new-user coupons", "$410", "w5war"],
    // re-read on 1 Dec 2026: a percent offer is "40%" so the ticket reads "Up to 40%" over "off shipping ..."
    litbuy: ["Litbuy", "https://m.litbuy.com/pages/register/index?inviteCode=BOB", "Up to 40% off shipping, plus 17 coupons", "40%", "BOB"],
    hipobuy: ["Hipobuy", "https://hipobuy.com/register?inviteCode=6DJ8GVKLE", "Up to 25% off, plus a ¥100 coupon", "25%", "6DJ8GVKLE"],
    joyagoo: ["Joyagoo", "https://joyagoo.com/register?ref=301083138", "Up to ¥1,200 in new-user coupons", "¥1,200", "301083138"],
    gtbuy: ["GTBuy", "https://gtbuy.com/register?inviteCode=KI06I91RM", "Up to 40% off shipping for new users", "40%", "KI06I91RM"]
  };
  var DOM = { "oopbuy.com": "oopbuy", "mycnbox.com": "mycnbox", "kakobuy.com": "kakobuy", "litbuy.com": "litbuy",
    "hipobuy.com": "hipobuy", "joyagoo.com": "joyagoo", "gtbuy.com": "gtbuy" };
  window.pcSignup = function (k) { var a = A[k]; return a ? { name: a[0], url: a[1], line: a[2], offer: a[3], code: a[4], more: a[5] || "" } : null; };
})();
