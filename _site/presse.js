/* La presse : une image séparée en 2 à 4 encres, chacune tramée à son angle ; on tire la racle, encre après encre, puis on enregistre l'épreuve en PNG.
   L'image vient de la collection (_site/paquets) ou du visiteur. Rien ne sort du navigateur. */
(function () {
"use strict";
var D = document, S = window.SITE, E = window.EFFETS = window.EFFETS || {}, z = D.getElementById("presse"); if (!z || !S) return;
var $ = function (i) { return D.getElementById(i); }, cv = $("pr-toile"), x = cv.getContext("2d"), ANGLES = [15, 75, 45, 0], NOMS = ["première", "deuxième", "troisième", "quatrième"];
var api = E.presse = { pret: false, tirees: 0, encres: [], couches: [], image: null }, sep = [], src = null, quant = null, passage = 0, raf = 0, tenue = false, essai = 0, demande = 0, couleurs = 0, ABSENTES = "Cette copie du site ne contient pas les images de la collection. Déposez la vôtre\xa0: la presse marche pareil.";

/* Encres : k-moyennes sur les couleurs de l'image, blanc du papier exclu */
function encres(p, n) {
  var pts = [], i, k, t; for (i = 0; i < p.length; i += 4 * 7) if (p[i + 3] > 128 && Math.min(p[i], p[i + 1], p[i + 2]) < 225) pts.push([p[i], p[i + 1], p[i + 2]]); if (!pts.length) return []; // rien que du blanc
  var c = [pts.reduce(function (m, q) { return q[0] + q[1] + q[2] < m[0] + m[1] + m[2] ? q : m; })]; while (c.length < n) c.push(pts.reduce(function (m, q) { var d = Math.min.apply(0, c.map(function (y) { return ecart(y, q); })); return d > m[1] ? [q, d] : m; }, [pts[0], -1])[0]);
  for (t = 0; t < 8; t++) { var s = c.map(function () { return [0, 0, 0, 0]; }); pts.forEach(function (q) { var b = 0, bd = 1e9; for (k = 0; k < n; k++) { var d = ecart(c[k], q); if (d < bd) { bd = d; b = k; } } s[b][0] += q[0]; s[b][1] += q[1]; s[b][2] += q[2]; s[b][3]++; }); c = c.map(function (y, j) { return s[j][3] ? [s[j][0] / s[j][3], s[j][1] / s[j][3], s[j][2] / s[j][3]] : y; }); }
  return c.map(function (q) { return hex(q); }).filter(function (h, j, l) { return l.indexOf(h) === j; }).sort(function (a, b) { return clair(b) - clair(a); }); // de la plus claire à la plus sombre, comme à l'atelier
}
function ecart(a, b) { return 2 * Math.pow(a[0] - b[0], 2) + 4 * Math.pow(a[1] - b[1], 2) + 3 * Math.pow(a[2] - b[2], 2); }
function hex(c) { return "#" + c.map(function (v) { return ("0" + Math.max(0, Math.min(255, Math.round(v))).toString(16)).slice(-2); }).join(""); }
function clair(h) { var c = S.hexRgb(h); return 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2]; }
/* Quantité de chaque encre par pixel : densités optiques, moindres carrés positifs (descente projetée) */
function separer(p, papier, cols) {
  var n = cols.length, m = p.length / 4, q = cols.map(function () { return new Float32Array(m); }), dens = function (v, b) { return -Math.log(Math.max(0.018, Math.min(1, (v + 1) / (b + 1)))); }, A = cols.map(function (h) { return S.hexRgb(h).map(function (v, j) { return dens(v, papier[j]); }); }), G = A.map(function (a) { return A.map(function (b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }); }), i, k, j, t;
  for (i = 0; i < m; i++) { var al = p[i * 4 + 3] / 255; if (al < 0.04) continue; var d = [0, 1, 2].map(function (c) { return dens(p[i * 4 + c], papier[c]) * al; }), b = A.map(function (a) { return a[0] * d[0] + a[1] * d[1] + a[2] * d[2]; }), w = new Float32Array(n);
    for (t = 0; t < 24; t++) for (k = 0; k < n; k++) { var g = -b[k]; for (j = 0; j < n; j++) g += G[k][j] * w[j]; w[k] = Math.max(0, Math.min(1, w[k] - g / (G[k][k] + 1e-3))); }
    for (k = 0; k < n; k++) q[k][i] = w[k]; }
  return q;
}
(function () { var r = separer([255, 255, 255, 255, 200, 0, 0, 255], [255, 255, 255], ["#c80000", "#111111"]); console.assert(r[0][0] < 0.02 && r[0][1] > 0.95 && r[1][1] < 0.1, "presse.js : separer"); })();

function reglages() { return { n: +$("pr-n").value, pas: +$("pr-pas").value, cale: +$("pr-cale").value, papier: $("pr-papier").value }; }
/* Une couche : tous les points d'une encre, dessinés une fois */
function couche(k) {
  var r = reglages(), W = cv.width, H = cv.height, c = D.createElement("canvas"), g = c.getContext("2d"), a = ANGLES[k] * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a), pas = Math.max(3, r.pas * W / 900), R = Math.hypot(W, H) / 2 + pas, q = quant.q[k], lw = quant.l, lh = quant.h, ox = k ? r.cale * Math.cos(k * 2.1) * W / 900 : 0, oy = k ? r.cale * Math.sin(k * 2.1) * W / 900 : 0;
  c.width = W; c.height = H; g.fillStyle = api.encres[k]; g.beginPath();
  for (var v = -Math.ceil(R / pas); v <= R / pas; v++) for (var u = -Math.ceil(R / pas); u <= R / pas; u++) { var X = W / 2 + (u * ca - v * sa) * pas, Y = H / 2 + (u * sa + v * ca) * pas, i = Math.floor(X / W * lw), j = Math.floor(Y / H * lh); if (i < 0 || j < 0 || i >= lw || j >= lh) continue; var e = q[j * lw + i]; if (e < 0.03) continue; var ray = pas * 0.74 * Math.sqrt(e); g.moveTo(X + ox + ray, Y + oy); g.arc(X + ox, Y + oy, ray, 0, 6.2832); }
  g.fill(); return c;
}
function peindre() { // papier, encres déjà tirées, puis l'encre en cours jusqu'à la racle
  var W = cv.width, H = cv.height, k; x.globalCompositeOperation = "source-over"; x.fillStyle = reglages().papier; x.fillRect(0, 0, W, H); x.globalCompositeOperation = "multiply";
  for (k = 0; k < api.tirees; k++) x.drawImage(api.couches[k], 0, 0);
  if (passage > 0 && api.couches[api.tirees]) { var p = Math.max(1, Math.round(passage * W)); x.drawImage(api.couches[api.tirees], 0, 0, p, H, 0, 0, p, H); x.globalCompositeOperation = "source-over"; x.fillStyle = "#4a4a4a"; x.fillRect(p - 4, 0, 30, H); x.fillStyle = api.encres[api.tirees]; x.fillRect(p - 8, 0, 7, H); x.fillStyle = "#111111"; x.fillRect(p + 26, 0, 3, H); }
  x.globalCompositeOperation = "source-over";
}
function dire() {
  var reste = api.encres.length - api.tirees, b = $("pr-tirer"), focus = D.activeElement; b.disabled = !reste; b.textContent = reste ? "Tirer la " + NOMS[api.tirees] + " encre" : api.pret ? "Épreuve finie" : "Rien à tirer"; $("pr-tout").disabled = !reste; $("pr-refaire").disabled = !api.pret; if (!reste && api.pret && (focus === b || focus === $("pr-tout"))) $("pr-refaire").focus({ preventScroll: true }); // le bouton éteint perdrait le clavier
  $("pr-png").disabled = !api.tirees;
  $("pr-dit").textContent = !api.pret ? "" : reste === api.encres.length ? "Glissez la racle sur la toile, de gauche à droite, ou utilisez les boutons." : reste ? api.tirees + (api.tirees > 1 ? " encres tirées" : " encre tirée") + " sur " + api.encres.length + "." : (api.encres.length > 1 ? "Les " + api.encres.length + " encres sont tirées" : "L’encre est tirée") + ". L’épreuve peut être enregistrée.";
  z.querySelectorAll(".pr-encre").forEach(function (e, k) { e.classList.toggle("tiree", k < api.tirees); });
}
function poserEncre() { api.tirees++; passage = 0; peindre(); dire(); }
function tirer(tout) {
  if (api.tirees >= api.encres.length || raf) return; if (S.reduit()) { do poserEncre(); while (tout && api.tirees < api.encres.length); return; }
  var t0 = performance.now(); passage = 0.001; (function pas(t) { raf = 0; var u = Math.max(0, Math.min(1, (t - t0) / 900)); passage = u * u * (3 - 2 * u); if (u < 1) { peindre(); raf = requestAnimationFrame(pas); } else { poserEncre(); if (tout && api.tirees < api.encres.length) tirer(true); } })(t0);
}
api.tirer = tirer;
function panneau() {
  $("pr-encres").innerHTML = api.encres.map(function (c, k) { return '<li class="pr-encre"><label>Encre ' + (k + 1) + ' <input type="color" value="' + c + '" data-k="' + k + '"></label><code>' + c + "</code>" + ("EyeDropper" in window ? '<button type="button" class="mini" data-pipette="' + k + '" aria-label="Pipette\xa0: prendre l’encre ' + (k + 1) + ' à l’écran">⌖ Pipette</button>' : "") + "</li>"; }).join("");
}
function refaire(garderEncres) { // recalcule tout ; une encre choisie à la main passe par le même écran que celle qu'elle remplace (sep)
  if (!src) return; cancelAnimationFrame(raf); raf = 0; var r = reglages(), e = ++essai, l = Math.min(480, src.naturalWidth), h = Math.max(1, Math.round(l * src.naturalHeight / src.naturalWidth)); if (h > 620) { l = Math.max(1, Math.round(l * 620 / h)); h = 620; }
  var c = D.createElement("canvas"), g = c.getContext("2d", { willReadFrequently: true }); c.width = l; c.height = h; g.drawImage(src, 0, 0, l, h); var p = g.getImageData(0, 0, l, h).data;
  if (!garderEncres || couleurs !== r.n) { sep = encres(p, r.n); api.encres = sep.slice(); couleurs = r.n; } cv.width = 1200; cv.height = Math.max(1, Math.min(1500, Math.round(1200 * h / l))); if (cv.height === 1500) cv.width = Math.max(1, Math.round(1500 * l / h)); cv.style.setProperty("--ratio", cv.width / cv.height);
  if (!sep.length) { api.pret = false; api.tirees = 0; api.couches = []; passage = 0; z.removeAttribute("aria-busy"); panneau(); dire(); $("pr-dit").textContent = "Cette image est presque blanche\xa0: il n’y a pas d’encre à tirer. Essayez-en une autre."; return; }
  z.setAttribute("aria-busy", "true"); panneau(); setTimeout(function () { if (e !== essai) return; quant = { q: separer(p, S.hexRgb(r.papier), sep), l: l, h: h }; api.couches = []; api.tirees = 0; passage = 0; var k = 0; (function suite() { if (e !== essai) return; api.couches.push(couche(k++)); if (k < api.encres.length) return setTimeout(suite, 0); api.pret = true; z.removeAttribute("aria-busy"); peindre(); dire(); tirer(true); })(); }, 0);
}
function charger(l) { // une image de la collection
  if (!l) return; var k = ++demande; S.paquet(l.i, function (u) { // la dernière demande gagne, même si elle arrive avant
    if (k !== demande) return; if (!u) { if (src) return S.toast(ABSENTES); dire(); $("pr-nom").textContent = "Pas d’image"; $("pr-dit").textContent = ABSENTES; return; }
    var im = new Image(); im.onload = function () { if (k !== demande) return; src = im; api.image = l; $("pr-nom").textContent = l.titre; $("pr-nom").setAttribute("data-i", l.i); refaire(false); }; im.src = u;
  });
}
api.charger = charger;
function fichier(f) { if (!f || !/^image\//.test(f.type)) return S.toast("Ce fichier n’est pas une image"); var im = new Image(), u = URL.createObjectURL(f), k = ++demande; im.onload = function () { URL.revokeObjectURL(u); if (k !== demande) return; if (!im.naturalWidth) return im.onerror(); src = im; api.image = null; $("pr-nom").textContent = f.name; $("pr-nom").removeAttribute("data-i"); refaire(false); }; im.onerror = function () { URL.revokeObjectURL(u); S.toast("Le navigateur ne sait pas lire cette image"); }; im.src = u; }
api.fichier = fichier;
var BONNES = S.tous.filter(function (l) { return !l.video && l.w > 150 && l.h > 110 && l.w / l.h < 2.6 && S.dist2(l.c1, l.c2) > 7000; });
function hasard() { charger(BONNES[Math.floor(Math.random() * BONNES.length)]); }
$("pr-tirer").addEventListener("click", function () { tirer(false); }); $("pr-tout").addEventListener("click", function () { tirer(true); });
$("pr-refaire").addEventListener("click", function () { if (raf || !api.pret) return; api.tirees = 0; passage = 0; peindre(); dire(); });
$("pr-hasard").addEventListener("click", hasard); $("pr-fichier").addEventListener("change", function () { fichier(this.files[0]); this.value = ""; });
["pr-pas", "pr-cale", "pr-papier"].forEach(function (i) { $(i).addEventListener("change", function () { refaire(true); }); $(i).addEventListener("input", function () { var o = $(i + "-v"); if (o) o.textContent = $(i).value + "\xa0px"; }); });
$("pr-n").addEventListener("change", function () { refaire(false); });
$("pr-encres").addEventListener("change", function (e) { var k = e.target.getAttribute("data-k"); if (k != null) { api.encres[+k] = e.target.value; refaire(true); } });
$("pr-encres").addEventListener("click", function (e) { var b = e.target.closest("[data-pipette]"); if (!b) return; new window.EyeDropper().open().then(function (r) { api.encres[+b.getAttribute("data-pipette")] = r.sRGBHex.slice(0, 7); refaire(true); }, function () { /* abandon */ }); });
$("pr-png").addEventListener("click", function () { if (raf || tenue || z.hasAttribute("aria-busy")) return S.toast("Attendez la fin du tirage"); cv.toBlob(function (b) { var a = D.createElement("a"); a.href = URL.createObjectURL(b); a.download = "epreuve-" + (api.image ? api.image.id : "perso") + ".png"; a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000); api.png = b.size; S.toast("Épreuve enregistrée en PNG"); }); });
/* La racle à la main */
function place(e) { var r = cv.getBoundingClientRect(); return Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)); }
cv.addEventListener("pointerdown", function (e) { if (e.button || raf || !api.pret || api.tirees >= api.encres.length || place(e) > 0.35) return; tenue = true; cv.setPointerCapture(e.pointerId); passage = Math.max(passage, 0.002); });
cv.addEventListener("pointermove", function (e) { if (!tenue) return; passage = Math.max(passage, place(e)); if (passage > 0.97) { tenue = false; poserEncre(); } else peindre(); });
["pointerup", "pointercancel"].forEach(function (n) { cv.addEventListener(n, function () { if (!tenue) return; tenue = false; var p0 = passage, t0 = performance.now(); if (p0 < 0.08) { passage = 0; return peindre(); } (function pas(t) { raf = 0; passage = p0 + (1 - p0) * Math.max(0, Math.min(1, (t - t0) / 400)); if (passage < 1 && !S.reduit()) { peindre(); raf = requestAnimationFrame(pas); } else poserEncre(); })(t0); }); }); // relâchée trop tôt : elle finit sa course
z.addEventListener("dragover", function (e) { e.preventDefault(); }); z.addEventListener("drop", function (e) { e.preventDefault(); fichier(e.dataTransfer.files[0]); });
function depuisAdresse() { var l = S.image(location.hash.slice(1)); if (l) charger(l); return l; } if (!depuisAdresse()) hasard(); addEventListener("hashchange", depuisAdresse); // « Aller au contenu » change aussi l'adresse : l'image en cours reste
})();
