/* Entretoile : la musique. Bouton ♫ et lecteur en fenêtre, spectre vivant (toutes les pages), salle d'écoute (pages/ecoute.html). Le spectre est calculé à la génération (medias.py) et lu par un <script>. */
(function () {
"use strict";
var D = document, H = D.documentElement, S = window.SITE, L = {}, LECTEUR = H.hasAttribute("data-lecteur");
if (!S) return;
var E = window.EFFETS = window.EFFETS || {}, etat = E.etat = E.etat || {}, reduit = S.reduit;
etat.bandes = new Float32Array(16); etat.niveau = 0;
S.musiques = (window.MUSIQUES || []).map(function (m) { return L[m[0]] = { son: m[0], titre: m[1], d: m[2], c1: m[3], c2: m[4], c3: m[5], bandes: m[6] }; });
S.musique = function (id) { return L[id] || null; };
S.mmss = function (s) { s = Math.max(0, Math.round(s) || 0); var h = Math.floor(s / 3600), n = Math.floor(s % 3600 / 60); return (h ? h + ":" + ("0" + n).slice(-2) : n) + ":" + ("0" + s % 60).slice(-2); };
console.assert(S.mmss(4596) === "1:16:36" && S.mmss(61.6) === "1:02" && S.mmss(NaN) === "0:00", "musique.js : mmss");
function cite(t) { return "«\xa0" + t + "\xa0»"; }

/* Spectre : 16 bandes par trame, un fichier par morceau, chargé au premier ▶ */
var SP = {}, PK = {};
S.spectre = function (s, cb) { // cb({ d, i }) ou cb(null) : sans spectre, la musique joue quand même
  var id = s && s.son; if (!id) return cb(null); if (SP[id]) return cb(SP[id]);
  if (PK[id]) return PK[id].push(cb); PK[id] = [cb];
  S.script(S.R + "_site/spectres/" + id + ".js", function () { var e = window.SPECTRES && window.SPECTRES[id], l = PK[id]; PK[id] = null; if (e) SP[id] = { d: Uint8Array.from(atob(e.d), function (c) { return c.charCodeAt(0); }), i: e.i }; l.forEach(function (f) { f(SP[id] || null); }); });
};
S.bandesA = function (sp, t, out) { // trame = t × cadence, interpolation linéaire
  var n = sp.d.length / 16, f = Math.max(0, Math.min(n - 1, t * sp.i)), i0 = Math.floor(f), i1 = Math.min(n - 1, i0 + 1), u = f - i0;
  for (var j = 0; j < 16; j++) out[j] = ((1 - u) * sp.d[i0 * 16 + j] + u * sp.d[i1 * 16 + j]) / 255;
};
/* Le disque : seize anneaux de points de trame, les graves près de l'étiquette, les aigus au bord ; un point grossit avec sa bande */
S.rond = function (cv, s, niv) {
  var x = cv && cv.getContext("2d"); if (!x || !s) return;
  var r = cv.width / 2, c = [s.c1, s.c2, s.c3].map(S.lumineux), pas = 0.032 * r;
  x.clearRect(0, 0, r * 2, r * 2); x.fillStyle = "#111111"; x.beginPath(); x.arc(r, r, r * 0.995, 0, 6.2832); x.fill();
  for (var k = 0; k < 16; k++) {
    var v = niv ? niv[k] : s.bandes[k] || 0, ray = r * 0.47 + k * pas, n = Math.round(6.2832 * ray / pas), z = pas * (0.14 + 0.4 * v);
    x.fillStyle = c[k % 3]; x.beginPath();
    for (var j = 0; j < n; j++) { var a = (j + k % 2 / 2) / n * 6.2832, px = r + Math.cos(a) * ray, py = r + Math.sin(a) * ray; x.moveTo(px + z, py); x.arc(px, py, z, 0, 6.2832); }
    x.fill();
  }
};
if (LECTEUR) return; // la fenêtre du lecteur a lecteur.js et platine.js

/* Lecteur en fenêtre : la musique continue d'une page à l'autre */
S.ouvrirLecteur = function () {
  var w = null, url = new URL(S.R + "_site/musique.html", location.href).href, vide;
  try { w = window.open("", "lecteurPascal", "width=420,height=640"); } catch (e) { w = null; }
  if (!w) return S.message("Autorisez les fenêtres pop-up pour ce site afin d’ouvrir le lecteur.");
  try { vide = w.location.href !== url; } catch (e) { vide = false; } // déjà ouvert (en file://, une autre origine) : ne pas couper la musique
  if (vide) w.location.href = url;
  try { w.focus(); } catch (e) { /* rien */ }
};
D.addEventListener("click", function (e) { var b = e.target.closest && e.target.closest("#btn-musique, #btn-musique-page"); if (b) { e.preventDefault(); S.ouvrirLecteur(); } });
function piste() { try { return JSON.parse(S.lire("piste") || "null"); } catch (e) { return null; } }
var guet = 0;
function etatMusique() { // un lecteur vivant donne de ses nouvelles toutes les 5 s ; au bout de 15 s sans rien, il a été fermé
  clearTimeout(guet); var v = piste(), reste = v ? 15000 - Math.abs(Date.now() - v.at) : 0;
  if (S.lire("lecture") === "1") { if (reste > 0) guet = setTimeout(function () { etatMusique(); lireDistant(); }, reste + 100); else S.ecrire("lecture", "0"); }
  H.classList.toggle("musique-en-cours", S.lire("lecture") === "1");
}

/* Spectre vivant : une seule boucle d'image, et seulement pendant la lecture */
var ici = E.spectre = { media: null, son: null, sp: null, images: 0 }, distant = null, raf = 0, posees = new Map();
function relancer() { if (!raf) raf = requestAnimationFrame(boucle); }
function suivre(m, s) {
  var neuf = ici.son !== s; ici.media = m; ici.son = s; // avant S.spectre, qui répond tout de suite si le fichier est déjà là
  if (neuf) { ici.sp = null; S.spectre(s, function (sp) { if (ici.son === s) ici.sp = sp; }); }
  if (navigator.mediaSession && window.MediaMetadata) navigator.mediaSession.metadata = new MediaMetadata({ title: s.titre, artist: "Entretoile", album: "La salle d’écoute" });
  relancer();
}
if (navigator.mediaSession) ["play", "pause"].forEach(function (n) { try { navigator.mediaSession.setActionHandler(n, function () { if (ici.media) ici.media[n](); }); } catch (e) { /* touche inconnue du navigateur */ } });
function lireDistant() { // le lecteur en fenêtre : ses bandes sont recalculées ici
  var v = piste(), s = v && S.lire("lecture") === "1" ? S.musique(v.sp) : null; if (!s) { distant = null; return; } // rien, ou le lecteur d'un autre site
  distant = { s: s, t: +v.t || 0, at: +v.at, sp: distant && distant.s === s ? distant.sp : null };
  S.spectre(s, function (sp) { if (distant && distant.s === s) distant.sp = sp; }); relancer();
}
E.distant = function () { return distant && { id: distant.s.son, pret: !!distant.sp }; };
addEventListener("storage", function (e) {
  if (e.key === "piste" || e.key === "lecture") { etatMusique(); lireDistant(); }
  if (e.key === "musique-ici" || e.key === "lecture" && e.newValue === "1") medias().forEach(function (m) { m.pause(); }); // une seule musique à la fois, toutes fenêtres confondues
});
function medias() { return [].slice.call(D.querySelectorAll(".piste audio, .piste video")); }
function moyenne(a, z) { for (var s = 0, j = a; j < z; j++) s += etat.bandes[j]; return (s / (z - a)).toFixed(2); }
function poser(el, n, v) { if (!el) return; var p = posees.get(el) || {}; if (p[n] === v) return; p[n] = v; posees.set(el, p); el.style.setProperty(n, v); } // sur l'élément qui la lit, jamais sur <html> : toute la page serait recalculée
function pulser() { var n = moyenne(0, 16), z = D.getElementById("pause"); poser(D.getElementById("btn-musique"), "--niveau", n); poser(D.querySelector(".piste.joue .disque"), "--niveau", n); if (z) { poser(z, "--grave", moyenne(0, 5)); poser(z, "--aigu", moyenne(10, 16)); } }
function boucle() {
  raf = 0; var m = ici.media, s, sp, t;
  if (m && !m.paused && !m.ended) { s = ici.son; sp = ici.sp; t = m.currentTime; }
  else if (distant) { s = distant.s; sp = distant.sp; t = distant.t + (Date.now() - distant.at) / 1000; }
  if ((etat.joue || null) !== (s || null)) { etat.joue = s || null; E.majCouleurs(); }
  if (sp && !reduit()) S.bandesA(sp, t, etat.bandes); else etat.bandes.fill(0);
  etat.niveau = +moyenne(0, 16); pulser(); if (!s) { posees.clear(); return; }
  if (sp) { ici.images++; if (!reduit() && ici.images % 3 === 0) S.rond(D.querySelector(".piste.joue canvas"), s, etat.bandes); }
  relancer();
}

/* Salle d'écoute */
function regler(o, t, d) { // valeurs lues par les lecteurs d'écran : une fois par seconde au plus
  o.style.setProperty("--prog", d ? Math.min(1, t / d).toFixed(4) : 0); var v = t.toFixed(0); if (o._v === v) return; o._v = v;
  o.setAttribute("aria-valuemax", d.toFixed(0)); o.setAttribute("aria-valuenow", v); o.setAttribute("aria-valuetext", S.mmss(t) + " sur " + S.mmss(d)); o._t.textContent = S.mmss(t) + " / " + S.mmss(d);
}
function barres(o) { // l'onde réelle ; --prog découpe la partie jouée
  var v = o.getAttribute("data-pics"), h = ""; for (var k = 0; k < v.length; k++) { var y = 2 + parseInt(v[k], 36) / 35 * 47; h += "M" + (k + 0.15) + " " + (50 - y).toFixed(1) + "h.7v" + (2 * y).toFixed(1) + "h-.7z"; }
  o.innerHTML = '<svg viewBox="0 0 ' + v.length + ' 100" preserveAspectRatio="none" aria-hidden="true"><path fill="currentColor" d="' + h + '"/><path class="joue-part" fill="currentColor" d="' + h + '"/></svg>';
}
function salle() {
  medias().forEach(function (m) {
    var p = m.closest(".piste"), s = S.musique(p.getAttribute("data-son")), cv = p.querySelector("canvas"), b = p.querySelector(".piste-jouer"), o = p.querySelector(".onde"), img = p.querySelector(".disque img"); if (!s) return;
    S.rond(cv, s); barres(o); o._t = p.querySelector(".piste-temps"); b.disabled = false;
    function sansImage() { img.hidden = true; H.classList.add("sans-images"); } if (img) { if (img.complete && !img.naturalWidth) sansImage(); else img.addEventListener("error", sansImage); }
    function duree() { return m.duration || s.d; }
    function lire() { var q = m.play(); if (q) q.catch(function (x) { if (x.name === "AbortError") return; m.pause(); S.toast("Lecture impossible : " + cite(s.titre) + ". Le dossier musique doit être à côté du site."); }); } // fichier illisible : « paused » resterait faux
    function dire(joue) { p.classList.toggle("joue", joue); b.firstChild.textContent = joue ? "❚❚" : "▶"; b.setAttribute("aria-label", (joue ? "Pause " : "Écouter ") + cite(s.titre)); b.setAttribute("data-curseur", joue ? "❚❚ Pause" : "▶ Écouter"); if (!joue && cv) cv.parentNode.style.removeProperty("--niveau"); }
    m.addEventListener("play", function () { medias().forEach(function (x) { if (x !== m) x.pause(); }); dire(true); S.ecrire("musique-ici", String(Date.now())); suivre(m, s); });
    m.addEventListener("pause", function () { dire(false); S.rond(cv, s); }); // « pause » précède toujours « ended »
    m.addEventListener("timeupdate", function () { regler(o, m.currentTime, duree()); });
    b.addEventListener("click", function () { if (m.paused) lire(); else m.pause(); });
    function vers(t) { m.currentTime = Math.max(0, Math.min(duree() * 0.998, t)); if (m.readyState) regler(o, m.currentTime, duree()); else { m._vers = t; regler(o, t, duree()); if (m.preload === "none") { m.preload = "metadata"; m.load(); } } }
    m.addEventListener("loadedmetadata", function () { if (m._vers != null) { m.currentTime = m._vers; m._vers = null; } });
    o.addEventListener("click", function (e) { var r = o.getBoundingClientRect(); vers((e.clientX - r.left) / r.width * duree()); if (m.paused) lire(); });
    o.addEventListener("keydown", function (e) {
      var d = duree(), n = { ArrowRight: 5, ArrowUp: 5, ArrowLeft: -5, ArrowDown: -5, PageUp: d / 10, PageDown: -d / 10, Home: -1e9, End: 1e9 }[e.key];
      if (!n || e.ctrlKey || e.altKey || e.metaKey) return; e.preventDefault(); vers((m._vers != null ? m._vers : m.currentTime) + n);
    });
  });
}
function init() { salle(); etatMusique(); lireDistant(); }
if (D.readyState === "loading") D.addEventListener("DOMContentLoaded", init); else init();
})();
