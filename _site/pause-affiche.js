/* Écran de pause « affiche » : l'heure en lettres géantes, tirée en trois encres qui glissent et se recalent ; les noms des dossiers font le bas de l'affiche. Lettres et CSS seulement. */
(function () {
"use strict";
var S = window.SITE, passes = [];
var CSS = "<style>#pause[data-style=affiche]{--encre:#111;--toile:#fff}html[data-mode=nuit] #pause[data-style=affiche]{--encre:#fff;--toile:#111}#pause[data-style=affiche] .ps-horloge{inset:0;place-content:start;justify-items:start;text-align:left;gap:0;padding:4vh 3vw}#pause[data-style=affiche] .ps-heure,.af-passe{font:700 min(33vw,62vh)/.86 var(--titre);font-stretch:75%;letter-spacing:-.03em;white-space:nowrap}#pause[data-style=affiche] .ps-heure{-webkit-text-stroke:.5vw var(--toile);paint-order:stroke fill}#pause[data-style=affiche] .ps-date{margin-top:2.4vh;font-size:clamp(1.3rem,min(4.6vw,8vh),5rem)}" +
  ".af-passe{position:absolute;left:3vw;top:4vh;margin:0;font-variant-numeric:tabular-nums;color:var(--c);mix-blend-mode:multiply;translate:var(--dx,0) var(--dy,0);animation:af-cale 14s ease-in-out infinite;transform-origin:0 0;scale:calc(1 + var(--grave,0)*.05)}html[data-mode=nuit] .af-passe{mix-blend-mode:screen}.af-passe+.af-passe{scale:calc(1 + var(--aigu,0)*.05);animation-name:af-cale2;animation-duration:19s}@keyframes af-cale{0%,16%,to{transform:none}50%{transform:translate(2.6vw,1.8vh)}72%{transform:translate(1vw,-1.4vh)}}@keyframes af-cale2{0%,16%,to{transform:none}44%{transform:translate(-1.9vw,2.2vh)}76%{transform:translate(1.6vw,2.6vh)}}" +
  ".af-noms{position:absolute;inset:auto 3vw 3.4vh;margin:0;padding-top:1.6vh;border-top:.9vh solid var(--g1,#e10600);color:var(--encre);font:600 clamp(.95rem,min(1.7vw,2.7vh),1.8rem)/1.35 var(--titre);font-stretch:80%}.af-noms span{white-space:nowrap;margin-right:1.1em}@media(max-aspect-ratio:11/10){#pause[data-style=affiche] .ps-heure,.af-passe{font-size:33vw}#pause[data-style=affiche] .ps-date{font-size:7vw}}</style>";
window.PAUSES.affiche = {
  entrer: function (decor) {
    decor.innerHTML = CSS + '<p class="af-passe" style="--c:var(--g1,#e10600)"></p><p class="af-passe" style="--c:var(--g2,#8a8a8a)"></p><p class="af-noms">' + S.cats.map(function (c) { return "<span>" + S.esc(c.titre) + "</span>"; }).join(" ") + "</p>"; passes = [].slice.call(decor.querySelectorAll(".af-passe"));
  },
  minute: function (txt) { passes.forEach(function (p) { p.textContent = txt; }); },
  sortir: function () { passes = []; }
};
})();
