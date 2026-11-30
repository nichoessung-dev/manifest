/* Built-in exchange rates: what 1 CNY is worth in each currency. Used until the daily rates file has loaded, and
   whenever it cannot load. Data only. Taken from open.er-api.com on 30 Nov 2026 (its file of that day). */
self.HH_RATES_FALLBACK = {
  date: "2026-11-30",
  rates: { USD: 0.150062, EUR: 0.137218, GBP: 0.114593, NOK: 1.466264, SEK: 1.536037, DKK: 1.022574, PLN: 0.609793, CHF: 0.125526, CAD: 0.213838, AUD: 0.225948 },
};
