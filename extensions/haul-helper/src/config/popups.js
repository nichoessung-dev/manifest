/* Pop-up closer: sign-up and promo pop-ups seen on agent sites (checked on 26 Nov 2026). They are hidden as soon as
   they show. A generic rule in content/content.js also removes other full-screen promo overlays after the page loads.
   Only list promo elements here: never a login, sign-up form, checkout, payment, notice or security check element. */
self.HH_POPUPS = {
  boonbuy: [".popup-overlay:has(> .popup-content > .popup-image)", ".modal-overlay:has(.coupon-area)"],
  hipobuy: [".coupon-popup-overlay:has(.activity-popup-content)"],
  litbuy: [".modal-overlay:has(.coupon-close)"],
  mycnbox: ["#downloadFloat"],
  kakobuy: [".video-wrapper:has(> .video-player > video)"],
};
