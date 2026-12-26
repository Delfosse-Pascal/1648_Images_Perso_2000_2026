/* La visionneuse : une image en grand, ses mesures, ses couleurs, ses voisines. Chargée à la première ouverture (site.js, voir). */
(function () {
"use strict";
var D = document, S = window.SITE, E = window.EFFETS, esc = S && S.esc; if (!S || !E) return;
var V = E.visionneuse = { i: -1, ouvert: false, montrer: montrer, voisin: function (n) { montrer(S.tous[(V.i + n + S.N) % S.N]); } }, d = null, fond = "", themeAvant = null;
function $(s) { return d.querySelector(s); }
function vignette(l) { return '<li><a class="vi-vignette" data-voir data-i="' + l.i + '" href="' + esc(S.lien(l)) + '" aria-label="' + esc(l.titre) + '"><span class="vitre ' + (l.clair ? "sur-clair" : "sur-nuit") + '" style="--c1:' + l.c1 + ";--c2:" + l.c2 + '"><img src="' + esc(S.vue(l)) + '" alt="" loading="lazy" decoding="async"></span></a></li>'; }
function construire() {
  d = S.dialogue("visionneuse", "vi-titre", '<div class="vi-boite">' + S.FERMER +
    '<div class="vi-haut"><div><div class="vi-scene"></div><div class="vi-fonds segment" role="group" aria-label="Fond derrière l’image">' + [["", "Auto"], ["sur-clair", "Clair"], ["sur-nuit", "Sombre"], ["damier", "Damier"]].map(function (f) { return '<button type="button" data-fond="' + f[0] + '" aria-pressed="' + !f[0] + '">' + f[1] + "</button>"; }).join("") + "</div></div>" +
    '<div class="vi-texte"><p class="vi-rang"></p><h2 id="vi-titre" class="vi-titre" tabindex="-1"></h2><p class="intro vi-phrase"></p><p class="vi-manque" hidden>Cette copie du site ne contient pas l’image, seulement ses mesures. Elle est dans le dossier complet, sur l’ordinateur de Pascal.</p><dl class="faits vi-mesures"></dl><ul class="vi-couleurs" aria-label="Ses trois couleurs principales, à copier"></ul><div class="actions vi-actions"></div></div></div>' +
    '<nav class="vi-voisins" aria-label="Images voisines"><button type="button" class="bouton" data-pas="-1"></button><button type="button" class="bouton" data-pas="1"></button></nav>' +
    '<section aria-labelledby="vi-t1"><h3 id="vi-t1" class="vi-sous">Celles qui lui ressemblent</h3><ul class="vi-liste"></ul></section></div>');
  d.addEventListener("click", function (e) {
    var b = e.target.closest("[data-pas], [data-fond]"); if (!b) return;
    if (b.hasAttribute("data-pas")) return V.voisin(+b.getAttribute("data-pas"));
    fond = b.getAttribute("data-fond"); poserFond(S.tous[V.i], true);
  });
  d.addEventListener("keydown", function (e) { if (!/^Arrow(Left|Right)$/.test(e.key) || e.ctrlKey || e.altKey || e.metaKey || e.target.closest("input, select, video")) return; e.preventDefault(); V.voisin(e.key === "ArrowRight" ? 1 : -1); });
  d.addEventListener("ferme", function () { V.ouvert = false; $(".vi-scene").textContent = ""; E.etat.vedette = null; E.majCouleurs(); if (themeAvant && S.lire("cameleon") === "1") { var v = window.ambianceVoulue(); S.changerAmbiance(v[0], v[1], null, null, false); } themeAvant = null; if (/^#i-/.test(location.hash)) history.replaceState(null, "", location.pathname + location.search); });
}
function poserFond(l, garder) { $(".vi-scene").className = "vi-scene " + (garder && $(".vi-scene").classList.contains("absente") ? "absente " : "") + (fond || (l.clair ? "sur-clair" : "sur-nuit")); d.querySelectorAll("[data-fond]").forEach(function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-fond") === fond)); }); }
function montrer(l, depuis) {
  if (!d) construire();
  var im = D.createElement(l.video ? "video" : "img"), n = l.w < 60 ? 4 : l.w < 160 ? 2 : 1, c = S.cats[l.cat], fige = !l.video && l.n > 1 && S.figees() && l.vig, av = S.tous[(l.i - 1 + S.N) % S.N], ap = S.tous[(l.i + 1) % S.N], theme = S.themeProche(l.c1), accueil = D.documentElement.getAttribute("data-page") === "accueil";
  V.i = l.i; V.ouvert = true; S.ecrire("dernier", l.id); d.setAttribute("data-i", l.i); d.style.setProperty("--c1", l.c1); d.style.setProperty("--c2", l.c2); poserFond(l);
  $(".vi-manque").hidden = true; im.onerror = function () { if (!im.isConnected) return; im.remove(); $(".vi-scene").classList.add("absente"); $(".vi-manque").hidden = false; };
  if (l.video) { im.controls = true; im.poster = S.R + "_site/vignettes/" + l.id + ".webp"; im.preload = "metadata"; im.setAttribute("aria-label", l.titre); } else { im.alt = l.titre; if (l.n > 1) { im.setAttribute("data-anime", l.i); im.setAttribute("data-grande", ""); } im.classList.toggle("vi-pixels", n > 2); }
  im.style.setProperty("--l", l.w * n + "px"); im.width = l.w; im.height = l.h; im.src = fige ? S.R + "_site/vignettes/" + l.id + ".webp" : S.src(l); $(".vi-scene").replaceChildren(im);
  $(".vi-rang").textContent = c.titre + (l.sous ? " / " + l.sous : "") + " ·\xa0" + (l.rang + 1) + " sur " + c.l.length; $(".vi-titre").textContent = l.titre; $(".vi-phrase").textContent = S.decrire(l);
  $(".vi-mesures").innerHTML = [["Taille", l.w + " × " + l.h + " px"], ["Poids", S.poids(l.poids)], ["Type", l.ext + (l.n > 1 && !l.video ? " animé" : "")]].concat(l.n > 1 ? [[l.video ? "Durée" : "Boucle", l.ms ? S.duree(l.ms / 1000) : "sans délai"]] : []).concat([["Fichier", l.fichier]]).map(function (x) { return "<div><dt>" + x[0] + "</dt><dd>" + esc(x[1]) + "</dd></div>"; }).join("");
  $(".vi-couleurs").innerHTML = [l.c1, l.c2, l.c3].filter(function (x, k, a) { return a.indexOf(x) === k; }).map(function (x) { return '<li><button type="button" class="mini" data-copier="' + x + '"><i style="background:' + x + '" aria-hidden="true"></i>' + x + "</button></li>"; }).join("");
  $(".vi-actions").innerHTML = (l.video ? "" : (accueil ? '<button type="button" class="bouton bouton-plein" data-tramer="' + l.i + '">◍ Refaire en points</button>' : '<a class="bouton bouton-plein" href="' + S.R + "index.html#trame-" + l.id + '">◍ Refaire en points</a>') + '<a class="bouton" href="' + S.R + "pages/presse.html#" + l.id + '">▤ Ouvrir dans la presse</a>') + '<button type="button" class="bouton" data-adopter="' + theme + '">◐ En faire mon thème</button><a class="bouton" target="_blank" rel="noopener" href="' + esc(S.src(l)) + '">Fichier d’origine</a>' + (l.n > 1 && !l.video ? '<button type="button" class="bouton" data-figer></button>' : "");
  var b = d.querySelectorAll(".vi-voisins button"); b[0].textContent = "← " + av.titre; b[1].textContent = ap.titre + " →"; $(".vi-liste").innerHTML = S.cousins(l.i, 6).map(function (k) { return vignette(S.tous[k]); }).join(""); S.figer();
  E.etat.vedette = l; E.majCouleurs(); if (S.lire("cameleon") === "1") { themeAvant = themeAvant || S.ambianceActive()[0]; S.changerAmbiance(theme, S.ambianceActive()[1], null, null, false); }
  if (!d.open) { S.ouvrirDlg(d, depuis); $(".vi-titre").focus({ preventScroll: true }); } else if (!d.contains(D.activeElement) || D.activeElement === D.body) $(".vi-titre").focus({ preventScroll: true });
  d.scrollTop = 0;
}
D.addEventListener("click", function (e) { var a = e.target.closest && e.target.closest("#visionneuse a.bouton[href*='#']"); if (a && a.pathname === location.pathname && d.open) d.close(); }); // même page : la fenêtre se ferme avant d'y aller
})();
