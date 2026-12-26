/* Le numéroteur : un nombre écrit avec les chiffres décorés de la collection (window.CHIFFRES, dix images par série), à enregistrer en PNG ou à copier en HTML. */
(function () {
"use strict";
var D = document, S = window.SITE, E = window.EFFETS = window.EFFETS || {}, z = D.getElementById("numeroteur"), C = window.CHIFFRES || []; if (!z || !S || !C.length) return;
var $ = function (i) { return D.getElementById(i); }, saisie = $("nu-saisie"), sortie = $("nu-sortie"), series = $("nu-series"), etat = E.numeros = { serie: 0, texte: "2026", melange: false, png: 0 };
function choix(c, k) { return S.image(C[etat.melange ? (k * 5 + etat.serie) % C.length : etat.serie][1][+c]); }
function maj() {
  etat.texte = saisie.value.replace(/[^\d :/.-]/g, "").slice(0, 14); if (saisie.value !== etat.texte) saisie.value = etat.texte; var h = +$("nu-taille").value; $("nu-taille-v").textContent = h + "\xa0px";
  sortie.style.setProperty("--h", h + "px"); sortie.setAttribute("aria-label", etat.texte || "vide");
  sortie.innerHTML = etat.texte.split("").map(function (c, k) { if (!/\d/.test(c)) return '<span class="nu-signe' + (c === " " ? " blanc" : "") + '">' + S.esc(c) + "</span>"; var l = choix(c, k); return '<button type="button" class="nu-chiffre" data-c="' + c + '" data-voir data-i="' + l.i + '" style="--c1:' + l.c1 + ";--c2:" + l.c2 + '" aria-label="' + c + ", " + S.esc(l.titre) + '"><img src="' + S.esc(l.n > 1 && S.figees() ? S.vue(l) : S.src(l)) + '" alt="" data-anime="' + l.i + '" data-grande></button>'; }).join("") || '<p class="nu-vide">Écrivez un nombre ou une date.</p>';
  [$("nu-png"), $("nu-html")].forEach(function (b) { b.disabled = !/\d/.test(etat.texte); });
  series.querySelectorAll(".nu-serie").forEach(function (b, k) { b.setAttribute("aria-pressed", String(!etat.melange && k === etat.serie)); }); $("nu-melange").setAttribute("aria-pressed", String(etat.melange));
}
etat.maj = maj;
series.addEventListener("click", function (e) { var b = e.target.closest(".nu-serie"); if (!b) return; etat.serie = +b.getAttribute("data-k"); etat.melange = false; maj(); });
$("nu-melange").addEventListener("click", function () { etat.melange = !etat.melange; if (etat.melange) etat.serie = Math.floor(Math.random() * C.length); maj(); });
saisie.addEventListener("input", maj); $("nu-taille").addEventListener("input", maj);
z.addEventListener("click", function (e) { var b = e.target.closest("[data-nombre]"); if (!b) return; var d = new Date(), p = function (n) { return ("0" + n).slice(-2); }; saisie.value = { date: p(d.getDate()) + "/" + p(d.getMonth() + 1) + "/" + d.getFullYear(), heure: p(d.getHours()) + ":" + p(d.getMinutes()), annee: String(d.getFullYear()) }[b.getAttribute("data-nombre")]; maj(); });
$("nu-html").addEventListener("click", function () { var h = +$("nu-taille").value; S.copier(etat.texte.split("").map(function (c, k) { if (!/\d/.test(c)) return S.esc(c); var l = choix(c, k), d = S.cats[l.cat].dossier + "/" + (l.sous ? l.sous + "/" : "") + l.fichier; return '<img src="' + S.esc(encodeURI(d)) + '" alt="' + c + '" height="' + h + '">'; }).join(""), "code HTML du nombre"); });
$("nu-png").addEventListener("click", function () { // les paquets base64 : seule source qu'un canvas peut relire en file://
  var h = +$("nu-taille").value, l = etat.texte.split(""), fait = 0, im = []; l.forEach(function (c, k) { if (!/\d/.test(c)) return fini(); S.paquet(choix(c, k).i, function (u) { if (!u) return fini(); var i = new Image(); i.onload = function () { im[k] = i; fini(); }; i.onerror = fini; i.src = u; }); });
  function fini() {
    if (++fait < l.length) return; if (!im.some(Boolean)) return S.toast("Cette copie du site ne contient pas les images des chiffres");
    var w = l.map(function (c, k) { return im[k] ? h * im[k].naturalWidth / im[k].naturalHeight : h * (c === " " ? 0.35 : 0.3); }), cv = D.createElement("canvas"), x = cv.getContext("2d"), X = 0; cv.width = Math.ceil(w.reduce(function (a, b) { return a + b + 4; }, 0)); cv.height = h; x.imageSmoothingQuality = "high"; x.font = "700 " + h * 0.8 + "px Bahnschrift, Arial, sans-serif"; x.textBaseline = "middle"; x.textAlign = "center"; x.fillStyle = "#8a8a8a";
    l.forEach(function (c, k) { if (im[k]) x.drawImage(im[k], X, 0, w[k], h); else x.fillText(c, X + w[k] / 2, h / 2); X += w[k] + 4; });
    cv.toBlob(function (b) { var a = D.createElement("a"); a.href = URL.createObjectURL(b); a.download = "nombre-" + etat.texte.replace(/\D+/g, "-") + ".png"; a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000); etat.png = b.size; S.toast("Nombre enregistré en PNG"); });
  }
});
maj();
})();
