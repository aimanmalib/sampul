/* Shared by the Sampul look mockups (docs/rupa/*.html). Static snapshot of config/designs.json + config/sepolia.json
   taken 9 Dec 2026 — the real app reads those files through /api/config; nothing here is used at run time. */
window.SAMPUL = (function () {
  var designs = [
    { id: "raya", ms: "Hari Raya", en: "Hari Raya", paper: "#0f5c3a", ink: "#f4e7c3", accent: "#c9a227",
      g: { ms: "Selamat Hari Raya. Maaf zahir dan batin.", en: "Selamat Hari Raya. Forgive me, inside and out." } },
    { id: "cny", ms: "Tahun Baru Cina", en: "Chinese New Year", paper: "#b3121f", ink: "#fbe3b6", accent: "#e7b23b",
      g: { ms: "Gong Xi Fa Cai. Semoga murah rezeki.", en: "Gong Xi Fa Cai. Wishing you a prosperous year." } },
    { id: "deepavali", ms: "Deepavali", en: "Deepavali", paper: "#5a1a6b", ink: "#ffd9a0", accent: "#ff8a1f",
      g: { ms: "Selamat Hari Deepavali.", en: "Happy Deepavali." } },
    { id: "christmas", ms: "Krismas", en: "Christmas", paper: "#14532d", ink: "#fff4e6", accent: "#c8102e",
      g: { ms: "Selamat Hari Krismas.", en: "Merry Christmas." } },
    { id: "birthday", ms: "Hari jadi", en: "Birthday", paper: "#1d3557", ink: "#ffe8d6", accent: "#ff2f00",
      g: { ms: "Selamat hari jadi!", en: "Happy birthday!" } },
    { id: "graduation", ms: "Graduasi", en: "Graduation", paper: "#111827", ink: "#f5f1e8", accent: "#d4a017",
      g: { ms: "Tahniah atas graduasi anda.", en: "Congratulations on your graduation." } }
  ];
  var chain = { packet: "0xBE82C5CEE5504d1C4D9BF819cC2f1f9811aA5BA5", deployBlock: 69509807,
    stocks: ["NVDAc", "AAPLc", "METAc", "GOOGLc", "AMZNc", "TSLAc", "MSFTc", "MSTRc", "SNDKc"] };

  function motif(d) {
    var a = d.accent, k = d.ink;
    switch (d.id) {
      case "raya": // ketupat lattice
        return '<g fill="none" stroke="' + a + '" stroke-width="2"><path d="M60 150l20-20 20 20-20 20z"/><path d="M70 150l10-10 10 10-10 10z"/>' +
          '<path d="M80 170v26M74 196h12" /></g>';
      case "cny": // coin with square hole
        return '<g><circle cx="80" cy="160" r="22" fill="none" stroke="' + a + '" stroke-width="3"/><rect x="72" y="152" width="16" height="16" fill="none" stroke="' + a + '" stroke-width="3"/></g>';
      case "deepavali": // diya lamp
        return '<g><path d="M56 168q24 18 48 0z" fill="' + a + '"/><path d="M80 160q-8-12 0-26q8 14 0 26z" fill="' + k + '"/></g>';
      case "christmas": // star
        return '<path d="M80 134l6 17h18l-14 11 5 17-15-10-15 10 5-17-14-11h18z" fill="' + a + '"/>';
      case "birthday": // candle
        return '<g><rect x="74" y="146" width="12" height="40" rx="2" fill="' + k + '"/><path d="M80 144q-7-9 0-18q7 9 0 18z" fill="' + a + '"/></g>';
      default: // mortarboard
        return '<g fill="' + a + '"><path d="M50 156l30-14 30 14-30 14z"/><path d="M64 164v12q16 8 32 0v-12l-16 7z"/></g>';
    }
  }

  function shade(hex, f) {
    var n = parseInt(hex.slice(1), 16), r = (n >> 16) * f, g = ((n >> 8) & 255) * f, b = (n & 255) * f;
    return "rgb(" + (r | 0) + "," + (g | 0) + "," + (b | 0) + ")";
  }

  /* One envelope (160×240). opts: {sealed, open, ticker, amount, label} */
  function packet(d, opts) {
    opts = opts || {};
    var flap = opts.open
      ? '<path d="M0 2h160L80-62z" fill="' + shade(d.paper, .72) + '"/>'
      : '<path d="M0 0h160L80 78z" fill="' + shade(d.paper, .78) + '"/>';
    var seal = opts.sealed
      ? '<circle cx="80" cy="76" r="17" fill="#ff2f00"/><circle cx="80" cy="76" r="11" fill="none" stroke="' + shade("#ff2f00", .6) + '" stroke-width="2"/>' +
        '<text x="80" y="81" text-anchor="middle" font-family="Figtree, sans-serif" font-size="14" font-weight="900" fill="#fff">S</text>'
      : '';
    var card = opts.open
      ? '<rect x="18" y="-40" width="124" height="96" rx="6" fill="' + d.ink + '"/><text x="80" y="-14" text-anchor="middle" font-family="Geist Mono, monospace" font-size="15" font-weight="600" fill="' + d.paper + '">' +
        (opts.amount || "10") + ' t' + (opts.ticker || "NVDAc") + '</text>'
      : '';
    var back = opts.open ? flap + card : "", front = opts.open ? "" : flap;
    return '<svg viewBox="0 -70 160 310" role="img" aria-label="' + d.en + '" xmlns="http://www.w3.org/2000/svg">' + back +
      '<rect x="0" y="0" width="160" height="240" rx="10" fill="' + d.paper + '"/>' +
      '<rect x="10" y="100" width="140" height="130" rx="6" fill="none" stroke="' + d.ink + '" stroke-opacity=".35"/>' +
      motif(d) + front + seal +
      '<text x="80" y="222" text-anchor="middle" font-family="Figtree, sans-serif" font-size="12" font-weight="700" fill="' + d.ink + '">' + (opts.label || d.ms) + '</text></svg>';
  }

  function fill(root) {
    (root || document).querySelectorAll("[data-packet]").forEach(function (el) {
      var d = designs.filter(function (x) { return x.id === el.dataset.packet; })[0] || designs[0];
      el.innerHTML = packet(d, { sealed: el.hasAttribute("data-sealed"), open: el.hasAttribute("data-open"),
        ticker: el.dataset.ticker, amount: el.dataset.amount, label: el.dataset.label });
    });
  }

  /* BM default; [data-en] carries the English text, the original is kept in data-ms on first switch. */
  function lang(to) {
    document.documentElement.lang = to;
    document.querySelectorAll("[data-en]").forEach(function (el) {
      if (!el.dataset.ms) el.dataset.ms = el.textContent;
      el.textContent = to === "en" ? el.dataset.en : el.dataset.ms;
    });
  }

  /* Ticking countdown towards a fixed moment (the mockup pins 1 Syawal 2027 morning, MYT). */
  function countdown(sel, target) {
    var els = document.querySelectorAll(sel);
    function pad(n) { return (n < 10 ? "0" : "") + n; }
    function tick() {
      var s = Math.max(0, Math.floor((target - Date.now()) / 1000));
      var t = Math.floor(s / 86400) + "h " + pad(Math.floor(s / 3600) % 24) + ":" + pad(Math.floor(s / 60) % 60) + ":" + pad(s % 60);
      els.forEach(function (e) { e.textContent = t; });
    }
    tick();
    setInterval(tick, 1000);
  }

  function reduced() { return window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches; }

  return { designs: designs, chain: chain, packet: packet, fill: fill, lang: lang, countdown: countdown, reduced: reduced };
})();
