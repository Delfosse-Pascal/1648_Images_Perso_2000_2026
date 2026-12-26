/* Écran de pause « tambours » : une numéroteuse. Quatre tambours portent les chiffres décorés de la collection, une série différente par tambour ; ils tournent à chaque minute.
   Images absentes (copie en ligne) : les mêmes tambours, chiffres en lettres. L'heure et la date sont aussi en texte dessous. */
(function () {
"use strict";
var S = window.SITE, tb = [], tours = [];
var CSS = "<style>#pause[data-style=tambours]{--encre:#fff;--toile:#1d1d1d}#pause[data-style=tambours] .ps-horloge{inset:auto 0 0;gap:0;padding-bottom:4vh}#pause[data-style=tambours] .ps-heure{font-size:clamp(3.5rem,min(9vw,14vh),9rem)}#pause[data-style=tambours] .ps-date{font-size:clamp(1.2rem,min(2.6vw,4.4vh),2.6rem)}" +
  ".tb-bati{--h:min(44vh,24vw);position:absolute;left:50%;top:38vh;translate:-50% -50%;scale:calc(1 + var(--grave,0)*.06);display:flex;gap:calc(var(--h)*.07);padding:calc(var(--h)*.16) calc(var(--h)*.3);background:linear-gradient(#8a8a8a,#4a4a4a 8%,#2a2a2a 92%,#111);border-radius:calc(var(--h)*.08);box-shadow:0 0 0 .5vh #111,0 3vh 6vh #000}.tb-bati::before,.tb-bati::after{content:'';position:absolute;top:50%;width:calc(var(--h)*.42);aspect-ratio:1;translate:0 -50%;border-radius:50%;background:conic-gradient(#8a8a8a 0 12%,#4a4a4a 0 25%,#8a8a8a 0 37%,#4a4a4a 0 50%,#8a8a8a 0 62%,#4a4a4a 0 75%,#8a8a8a 0 87%,#4a4a4a 0);box-shadow:0 0 0 .6vh #111,inset 0 0 0 calc(var(--h)*.09) #2a2a2a;animation:tb-cran 8s steps(8) infinite}.tb-bati::before{right:calc(100% - var(--h)*.12)}.tb-bati::after{left:calc(100% - var(--h)*.12);animation-direction:reverse}@keyframes tb-cran{to{rotate:360deg}}" +
  ".tb-fen{position:relative;width:calc(var(--h)*.74);height:var(--h);overflow:clip;background:#111;border:calc(var(--h)*.02) solid #111;perspective:calc(var(--h)*3.4)}.tb-fen:nth-child(3){margin-left:calc(var(--h)*.16)}.tb-fen::after{content:'';position:absolute;inset:0;background:linear-gradient(rgba(17,17,17,.94),transparent 26% 74%,rgba(17,17,17,.94));box-shadow:inset 0 0 0 calc(var(--h)*.012) #e10600}" +
  ".tb-roue{position:absolute;inset:14% 0;transform-style:preserve-3d;transform:translateZ(calc(var(--h)*-1.02)) rotateX(calc(var(--n,0)*36deg));transition:transform 1.9s cubic-bezier(.5,0,.2,1.16);transition-delay:var(--d,0s)}.tb-roue i{position:absolute;inset:0;display:grid;grid-template:minmax(0,1fr)/minmax(0,1fr);place-items:center;padding:6%;color:#111;background:#f4f4f4;border-block:1px solid #8a8a8a;backface-visibility:hidden;transform:rotateX(calc(var(--k)*-36deg)) translateZ(calc(var(--h)*1.02));font:700 calc(var(--h)*.6)/1 var(--titre)}.tb-roue img{max-width:100%;max-height:100%;width:100%;height:100%;object-fit:contain}" +
  "@media(max-aspect-ratio:11/10){.tb-bati{--h:min(30vh,23vw);top:36vh}}html.effets-reduits .tb-roue{transition:none}</style>";
window.PAUSES.tambours = {
  entrer: function (decor, p) {
    var C = (window.CHIFFRES || []).slice().sort(function () { return Math.random() - 0.5; }); tours = [0, 0, 0, 0];
    decor.innerHTML = CSS + '<div class="tb-bati">' + [0, 1, 2, 3].map(function (r) { var c = C.length && C[r % C.length][1]; return '<div class="tb-fen"><div class="tb-roue" style="--d:' + (3 - r) * 0.18 + 's">' + [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(function (k) { var l = c && S.image(c[k]); return '<i style="--k:' + k + '">' + (l ? '<img alt="' + k + '" src="' + S.esc(p.fige && l.vig ? S.R + "_site/vignettes/" + l.id + ".webp" : S.src(l)) + '">' : k) + "</i>"; }).join("") + "</div></div>"; }).join("") + "</div>";
    decor.addEventListener("error", function (e) { var i = e.target; if (i.tagName === "IMG") i.replaceWith(i.alt); }, true); tb = [].slice.call(decor.querySelectorAll(".tb-roue"));
    if (!p.fige) decor.querySelector(".tb-bati").getBoundingClientRect();
  },
  minute: function (txt) {
    var m = txt.match(/\d+/g), s = ("0" + m[0]).slice(-2) + m[1]; tb.forEach(function (r, k) { var but = +s[k], n = tours[k], avance = (but - (n % 10) + 10) % 10; tours[k] = n + avance; r.style.setProperty("--n", tours[k]); }); // toujours vers l'avant, comme une numéroteuse
  },
  sortir: function () { tb = []; }
};
})();
