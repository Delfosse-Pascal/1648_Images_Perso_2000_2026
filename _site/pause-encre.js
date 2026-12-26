/* Écran de pause « encre » : des gouttes traversent la toile maille par maille, s'étalent, se touchent, sèchent. L'heure est gardée en réserve blanche au milieu. Canvas 2D, dix à quatorze gouttes. */
(function () {
"use strict";
var S = window.SITE, cv = null, x = null, W = 0, H = 0, M = 0, g = [], der = 0;
var CSS = "<style>#pause[data-style=encre]{--encre:#111;--toile:#fff}.en-toile{position:absolute;inset:0;width:100%;height:100%}#pause[data-style=encre] .ps-horloge{inset:50% auto auto 50%;translate:calc(-50% + var(--dx,0px)) calc(-50% + var(--dy,0px));width:max-content;max-width:96vw;box-sizing:border-box;gap:.4vw;padding:2.4vh 3vw 3vh;background:#fff;box-shadow:0 0 0 .5vh #fff,0 0 0 .9vh #111}#pause[data-style=encre] .ps-heure{font-size:clamp(3.5rem,min(17vw,38vh),20rem)}#pause[data-style=encre] .ps-date{font-size:clamp(1.15rem,min(3vw,6vh),3.2rem)}</style>";
function goutte(age) { var l = S.tous[Math.floor(Math.random() * Math.max(1, S.N))], c = l ? [l.c1, l.c2] : ["#e10600", "#8a8a8a"]; /* du blanc sur la toile blanche ne se verrait pas */ return { x: Math.random() * W, y: Math.random() * H, r: (0.1 + Math.random() * 0.17) * Math.max(W, H), t: age || 0, v: 14 + Math.random() * 12, c: Math.min.apply(0, S.hexRgb(c[0])) > 215 ? c[1] : c[0], a: Math.random() * 6 }; }
function taille() { var w = innerWidth, h = innerHeight; if (w === W && h === H) return; W = cv.width = w; H = cv.height = h; M = Math.max(9, Math.round(Math.max(w, h) / 118)); }
window.PAUSES.encre = {
  entrer: function (decor, p) {
    decor.innerHTML = CSS + '<canvas class="en-toile"></canvas>'; cv = decor.lastChild; x = cv.getContext("2d"); W = H = 0; taille(); der = 0; g = []; for (var i = 0; i < 13; i++) g.push(goutte(p.fige ? 9 + i % 4 : Math.random() * 12));
  },
  image: function (t) {
    if (!cv) return; taille(); var B = window.EFFETS.etat.bandes, dt = der ? Math.min(0.1, t - der) : 0, lots = {}, X, Y, k; der = t; x.fillStyle = "#fff"; x.fillRect(0, 0, W, H);
    g.forEach(function (o, i) { o.t += dt; if (o.t > o.v) g[i] = goutte(0); });
    var f = g.map(function (o) { var u = o.t / o.v, e = Math.min(1, o.t / 5); return { x: o.x, y: o.y, r: o.r * (1 - Math.pow(1 - e, 3)), q: u > 0.72 ? 1 - (u - 0.72) / 0.28 : 1, c: o.c, a: o.a }; }); // naît, s'étale vite, sèche lentement
    for (Y = 0; Y < H; Y += M) for (X = 0; X < W; X += M) {
      var s = 0, b = 0, c = null; for (k = 0; k < f.length; k++) { var o = f[k], dx = X - o.x, dy = Y - o.y, d2 = (dx * dx + dy * dy) / (o.r * o.r + 1); if (d2 > 1.6) continue; var an = Math.atan2(dy, dx), v = o.q * Math.max(0, 1.15 - d2 * (1 + 0.22 * Math.sin(an * 3 + o.a) + 0.13 * Math.sin(an * 7 - o.a * 2))); s += v; if (v > b) { b = v; c = o.c; } }
      if (c && s > 0.03) (lots[c] = lots[c] || []).push(X, Y, Math.min(1, s * (1.15 + (B ? B[Math.floor(X / W * 16)] : 0))));
    }
    for (c in lots) { x.fillStyle = c; x.beginPath(); var l = lots[c]; for (k = 0; k < l.length; k += 3) { var z = M * (0.18 + 0.86 * l[k + 2]), m = (M - z) / 2; x.rect(l[k] + m, l[k + 1] + m, z, z); } x.fill(); } // une maille pleine touche ses voisines : l'encre devient un aplat
  },
  sortir: function () { cv = x = null; g = []; }
};
})();
