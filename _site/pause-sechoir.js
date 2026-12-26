/* Écran de pause « séchoir » : des épreuves pendent à deux fils et sèchent ; l'une est remplacée toutes les 8 s. L'heure est tirée sur une grande feuille. CSS seulement.
   Images absentes (copie en ligne) : des feuilles aux couleurs mesurées. */
(function () {
"use strict";
var S = window.SITE, tour = 0, k = 0;
var CSS = "<style>#pause[data-style=sechoir]{--encre:#111;--toile:#dedede}html[data-mode=nuit] #pause[data-style=sechoir]{--encre:#111;--toile:#2a2a2a}.sc-fil{position:absolute;left:-2vw;width:104vw;height:46vh;border-top:.35vh solid #4a4a4a;display:flex;justify-content:space-between;padding:0 4vw;box-sizing:border-box}html[data-mode=nuit] .sc-fil{border-color:#8a8a8a}.sc-fil:nth-of-type(1){top:7vh;rotate:.6deg}.sc-fil:nth-of-type(2){top:56vh;rotate:-.5deg}" +
  ".sc-epreuve{position:relative;flex:none;width:min(15vw,27vh);height:min(19vw,34vh);margin-top:-.8vh;padding:1.4vh;box-sizing:border-box;display:grid;grid-template:minmax(0,1fr)/minmax(0,1fr);place-items:center;color:#111;background:#fff;transform-origin:50% 0;box-shadow:0 2.4vh 3vh -1vh rgba(0,0,0,.5);animation:sc-balance 6.5s ease-in-out infinite alternate;animation-delay:calc(var(--k)*-1.7s);translate:0 calc(var(--grave,0)*3vh)}.sc-epreuve:nth-child(even){translate:0 calc(var(--aigu,0)*3vh)}.sc-epreuve::before,.sc-epreuve::after{content:'';position:absolute;top:-1.6vh;left:16%;width:1.3vh;height:4vh;background:linear-gradient(#e10600 70%,#a30400);border-radius:.4vh}.sc-epreuve::after{left:auto;right:16%}@keyframes sc-balance{from{rotate:-1.7deg}to{rotate:1.7deg}}" +
  ".sc-epreuve img{max-width:100%;max-height:100%;width:100%;height:100%;object-fit:contain;animation:sc-seche 1.8s both}.sc-epreuve.sombre{background:#1d1d1d}@keyframes sc-seche{from{opacity:0;filter:saturate(3)}}.sc-epreuve.vide{background:radial-gradient(circle,var(--c1) 0 26%,transparent 27%),radial-gradient(circle at 60% 58%,var(--c2) 0 26%,transparent 27%),#fff}" +
  "#pause[data-style=sechoir] .ps-horloge{inset:50% auto auto 50%;translate:calc(-50% + var(--dx,0px)) calc(-50% + var(--dy,0px));width:max-content;max-width:94vw;box-sizing:border-box;gap:.6vh;padding:3vh 3.4vw 3.6vh;background:#fff;border-top:.6vh solid #e10600;box-shadow:0 4vh 6vh -1vh rgba(0,0,0,.6)}#pause[data-style=sechoir] .ps-heure{font-size:clamp(3.5rem,min(15vw,30vh),17rem)}#pause[data-style=sechoir] .ps-date{font-size:clamp(1.1rem,min(2.6vw,5vh),2.8rem)}@media(max-aspect-ratio:11/10){.sc-epreuve{width:26vw;height:33vw}.sc-epreuve:nth-child(n+4){display:none}}</style>";
function image(e) { var l = S.tous[Math.floor(Math.random() * S.N)]; if (!l) return e.classList.add("vide"); e.className = "sc-epreuve" + (l.clair ? "" : " sombre"); e.style.setProperty("--c1", l.c1); e.style.setProperty("--c2", l.c2); var i = new Image(); i.alt = ""; i.onerror = function () { i.remove(); e.classList.add("vide"); }; i.src = S.vue(l); e.replaceChildren(i); }
window.PAUSES.sechoir = {
  entrer: function (decor, p) {
    decor.innerHTML = CSS + [0, 1].map(function (f) { return '<div class="sc-fil">' + [0, 1, 2, 3, 4].map(function (n) { return '<div class="sc-epreuve" style="--k:' + (f * 5 + n) + '"></div>'; }).join("") + "</div>"; }).join("");
    var l = [].slice.call(decor.querySelectorAll(".sc-epreuve")); l.forEach(image); if (!p.fige) tour = setInterval(function () { image(l[(k = k + 3) % l.length]); }, 8000);
  },
  sortir: function () { clearInterval(tour); }
};
})();
