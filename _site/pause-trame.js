/* Écran de pause « trame » : les images de la collection volent et se rangent pour écrire l'heure, puis dessinent l'une d'elles. L'heure et la date sont aussi en texte, au pied.
   Sans WebGL2 : l'heure en grand sur une trame CSS. */
(function () {
"use strict";
var D = document, S = window.SITE, E = window.EFFETS, t = null, tour = 0, jeton = 0;
var CSS = "<style>#pause[data-style=trame]{--encre:#fff;--toile:#111}#pause[data-style=trame] .ps-horloge{inset:auto 0 0;display:flex;flex-wrap:wrap;align-items:baseline;justify-content:center;gap:0 2.4vw;padding:1.6vh 3vw 4.2vh;background:#111}#pause[data-style=trame] .ps-heure{font-size:clamp(3.5rem,min(7vw,13vh),8rem)}#pause[data-style=trame] .ps-date{font-size:clamp(1.2rem,min(2.8vw,5vh),3rem)}" +
  ".tm-toile{scale:calc(1 + var(--grave,0)*.035);position:absolute;inset:3vh 2vw auto;width:96vw;height:76vh}#pause[data-style=trame].nue .ps-horloge{inset:0;place-content:center;align-content:center;background:none}#pause[data-style=trame].nue .ps-heure{font-size:clamp(3.5rem,21vw,24rem)}#pause[data-style=trame].nue .ps-decor{background:radial-gradient(circle,#4a4a4a 0 1.5px,transparent 2px) 0 0/14px 14px,#111;animation:tm-nue 9s linear infinite}@keyframes tm-nue{to{background-position:14px 14px,0 0}}@media(max-aspect-ratio:11/10){.tm-toile{height:70vh}}</style>";
window.PAUSES.trame = {
  entrer: function (decor, p) {
    var k = ++jeton; decor.innerHTML = CSS + '<canvas class="tm-toile"></canvas>';
    function partir() {
      if (!p.vif() || k !== jeton) return; t = E.trame && E.trame.creer(decor.querySelector("canvas")); if (!t) return p.zone.classList.add("nue");
      t.pause = true; t.pret(function () { if (k !== jeton) return; ecrire(p.heure.textContent); if (p.fige) return; tour = setInterval(function () { var s = new Date().getSeconds(); if (s > 24 && s < 32) dessiner(k); }, 8000); });
    }
    if (window.CAPACITES && !CAPACITES.webgl2) return p.zone.classList.add("nue");
    if (E.trame) partir(); else S.script(S.R + "_site/trame.js", partir);
  },
  minute: function (txt) { if (t) ecrire(txt); },
  sortir: function () { jeton++; clearInterval(tour); if (t) t.detruire(); t = null; var z = D.getElementById("pause"); if (z) z.classList.remove("nue"); }
};
function ecrire(txt) { var c = document.documentElement.style.getPropertyValue("--g1").trim() || "#e10600"; t.ecrire(txt.replace(/\s*h\s*/, ":"), { couleurs: [S.clarte(c) < 0.14 ? S.lumineux(c) : c, "#ffffff"] }); }
function dessiner(k) { // entre deux minutes, une image de la collection
  var l = S.tous[Math.floor(Math.random() * S.N)]; if (l.video || l.w / l.h > 3) return; E.trame.source(l.i, function (im) { if (im && t && k === jeton) t.recomposer(im, im.naturalWidth, im.naturalHeight, { clair: l.clair && l.alpha, nom: l.titre }); });
}
})();
