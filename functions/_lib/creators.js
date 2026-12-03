// Creators we pay per result (owner, 29 Nov 2026: "make a personal link for him ... so I can see the sales you generate").
// Their personal link /r/<code> (functions/r/[code].js) lands on the page that fits their videos, marks the visit with
// their code as its source (site_visits.source) and sets the 30-day referral cookie, so Buy clicks (buy_clicks.ref) and
// sign-ups (profiles.referred_by) count for them too. Their numbers, live: /c/<code> (functions/c/[code].js, data from
// /api/creator). Counts only, never a name or an address, so the page can be shared with the creator.
// To add one: { code: { name, tiktok, land, since } } (code: 3 to 24 lowercase letters, digits, - or _).
export const CREATORS = {
  grishism: { name: "Grishism", tiktok: "https://www.tiktok.com/@grishism", land: "/", since: "2026-11-29" },   // the homepage (owner, 29 Nov 2026)
  dazfinds: { name: "Dazfinds", tiktok: "https://www.tiktok.com/@dazfind", land: "/", since: "2026-11-29" },
  scandivault: { name: "ScandiVault", tiktok: "https://www.tiktok.com/@scandivault", land: "/", since: "2026-12-02" },   // the homepage (owner, 2 Dec 2026: "make one for scandivault")
  grischheaven: { name: "Grisch Heaven", tiktok: "https://www.tiktok.com/@grischheaven", land: "/grisch-spreadsheet", since: "2026-12-03" },   // the Grisch page fits his videos (owner, 3 Dec 2026)
  waldo: { name: "Waldo", tiktok: "", land: "/", since: "2026-12-02" },   // puroclassico.com/waldo (owner, 2 Dec 2026: "Check puroclassico.com/waldo clicks", chose to track it)
};
export const creatorOf = code => (Object.prototype.hasOwnProperty.call(CREATORS, code) ? CREATORS[code] : null);
