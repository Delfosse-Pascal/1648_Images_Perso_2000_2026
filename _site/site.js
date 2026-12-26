/* Entretoile : socle (données, recherche, thèmes, menus, dialogues, console, curseur, ruban) */
(function () {
"use strict";
var D = document, H = D.documentElement, R = H.getAttribute("data-racine") || "./", BUREAU = H.getAttribute("data-bureau") || "../", MOD = window.MODULES || {};
var A = window.AMBIANCES || { l: {}, ordre: [], familles: {} }, POLICES = window.POLICES || [["Calligraphie", "'Segoe Script',cursive"]], CAP = window.CAPACITES || {};
var NUIT = "#111111", BLANC = "#ffffff", ROUGE = "#e10600", GRIS = "#8a8a8a"; // couleurs fixes de l'univers
var REDUIT = !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);

function $(id) { return D.getElementById(id); }
var MEMOIRE = {}; // stockage refusé par le navigateur : les réglages tiennent au moins jusqu'au changement de page
function lire(k) { if (k in MEMOIRE) return MEMOIRE[k]; try { return localStorage.getItem(k); } catch (e) { return null; } }
function ecrire(k, v) { try { localStorage.setItem(k, v); delete MEMOIRE[k]; } catch (e) { MEMOIRE[k] = String(v); } }
function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
var CALME = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)"); // relue à chaque appel : la préférence peut changer en route
function reduit() { return !!(CALME && CALME.matches) || H.classList.contains("effets-reduits"); }
function sansAccent(s) { return String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase(); }
function nettoyer(s) { return sansAccent(s).replace(/œ/g, "oe").replace(/æ/g, "ae").replace(/[^a-z0-9]+/g, " ").trim(); } // la même pour l'index et pour la saisie
console.assert(nettoyer("L’Épée,\xa0Cœur (B)") === "l epee coeur b", "site.js : nettoyer");

/* Les images : donnees.js est chargé juste avant ce fichier */
var CATS = (window.DOSSIERS || []).map(function (c, k) { return { k: k, id: "cat-" + c[0], slug: c[0], titre: c[1] || "Vidéo de fond", dossier: c[1], phrase: c[2], mots: c[3], l: [], categorie: true }; }), SOUS = window.SOUS || [], TEINTES = window.TEINTES || [], PAR_PAGE = 50, PAR_PAQUET = 50;
var TOUS = (window.IMAGES || []).map(function (r, i) {
  var c = CATS[r[1]], f = r[3], p = f.lastIndexOf("."); c.l.push(i);
  return { i: i, id: r[0], cat: r[1], sous: SOUS[r[2]] || "", fichier: f, titre: f.slice(0, p), ext: f.slice(p + 1).toUpperCase(), w: r[4], h: r[5], n: r[6], ms: r[7], poids: r[8], c1: "#" + r[9], c2: "#" + r[10], c3: "#" + r[11], teinte: r[12],
    alpha: !!(r[13] & 1), clair: !!(r[13] & 2), vig: !!(r[13] & 4), lourde: !!(r[13] & 8), video: !!(r[13] & 16), x: r[14], y: r[15], vois: r[16], rang: c.l.length - 1 };
});

var N = TOUS.length, PAR_ID = Object.create(null), CLE = null, VOCAB = null, MANQUE = "La liste des images n’a pas pu être chargée.";
TOUS.forEach(function (s) { PAR_ID[s.id] = s; });
function image(i) { return (typeof i === "number" || /^\d{1,4}$/.test(i) ? TOUS[i] : PAR_ID[i]) || null; } // 11, "11" ou l'identifiant de 7 signes
D.addEventListener("palier", function () { figer(); }); // la fluidité baisse ou revient : les images animées suivent
function element(el) { return image(el.getAttribute("data-i")); }
function cousins(i, nb) { // les six voisines mesurées, puis les plus proches sur la carte
  var s = TOUS[i], d = TOUS.map(function (t) { var p = s.vois.indexOf(t.i); return Math.pow(t.x - s.x, 2) + Math.pow(t.y - s.y, 2) - (p < 0 ? 0 : 30 - p); });
  return TOUS.map(function (t) { return t.i; }).filter(function (j) { return j !== i; }).sort(function (a, b) { return d[a] - d[b] || a - b; }).slice(0, nb);
}
function poids(o) { function n(v, d) { return (Math.floor(v * Math.pow(10, d) + 0.5) / Math.pow(10, d)).toLocaleString("fr-FR"); } return o >= 999.5e3 ? n(o / 1e6, 1) + "\xa0Mo" : o >= 1e3 ? n(o / 1e3, 0) + "\xa0Ko" : o + "\xa0octets"; } // même règle que poids_fr() de generer.py
console.assert([1659704, 116405, 640].map(poids).join("|") === "1,7\xa0Mo|116\xa0Ko|640\xa0octets", "site.js : poids");
function genre(l) { return l.video ? "vidéo" : l.n > 1 ? "image animée" : "image fixe"; }
function decrire(l) { // une phrase vraie, tirée des mesures ; même texte que decrire() de generer.py
  return (l.video ? "Vidéo" : l.n > 1 ? "Image animée de " + l.n + "\xa0vues" : "Image fixe") + (l.alpha ? " à fond transparent" : "") + ", surtout " + ["rouge", "orange", "jaune", "verte", "turquoise", "bleue", "violette", "rose", "brune", "noire", "grise", "blanche"][l.teinte] + ", " + l.w + "\xa0×\xa0" + l.h + "\xa0px.";
}

/* GIF animés : une vue fixe à la place, au choix du visiteur ou du système */
function figees() { return reduit() || lire("figer") === "1"; }
function vue(l) { return l.lourde || l.n > 1 && figees() ? R + "_site/vignettes/" + l.id + ".webp" : src(l); } // ce que montre une carte
function figer(oui) {
  if (oui != null) ecrire("figer", oui ? "1" : "0"); var f = figees();
  D.querySelectorAll("img[data-anime]").forEach(function (i) { var l = image(i.getAttribute("data-anime")), u = l && (i.hasAttribute("data-grande") ? (f && l.vig ? R + "_site/vignettes/" + l.id + ".webp" : src(l)) : vue(l)); if (u && i.getAttribute("src") !== u) i.src = u; });
  D.querySelectorAll("[data-figer]").forEach(function (b) { b.setAttribute("aria-pressed", String(f)); b.textContent = f ? "▶ Relancer les images animées" : "❚❚ Figer les images animées"; b.hidden = reduit(); });
}
/* Une image absente (copie en ligne sans les images) : sa case garde ses couleurs mesurées et son nom */
function absente(e) { var i = e.target; if (i.tagName !== "IMG" || !i.closest("[data-i]") || i.closest("#pause")) return; var z = i.closest(".vitre") || i.parentNode; z.classList.add("absente"); i.hidden = true; H.classList.add("sans-images"); D.dispatchEvent(new CustomEvent("absentes")); }

/* Recherche commune au mur et à la console → [i…]. Un nom exact, puis le début du nom, puis le nom, puis dossier, couleur, genre. */
var VIDES = /^(un|une|des|de|du|le|la|les|mon|ma|mes|a|au|aux|en|et|ou|pour|avec|sans|d|l)$/;
function cles() {
  if (CLE) return CLE;
  CLE = TOUS.map(function (s) { var c = CATS[s.cat]; return { t: nettoyer(s.titre), tout: " " + [s.titre, s.fichier, c.titre, s.sous, c.mots, TEINTES[s.teinte], genre(s), s.n > 1 ? "gif animé" : "", s.alpha ? "transparente fond transparent" : "", s.ext].map(nettoyer).join(" ") + " " }; });
  return CLE;
}
function racine(m) { return m.length > 5 ? m.replace(/(er|ez|es|e|s|x|ation|ations|ement|age)$/, "") : m; } // « retoucher », « retouche » : même début
function trouver(q, max) {
  var qn = nettoyer(q), mots = qn ? qn.split(" ") : [], utiles = mots.filter(function (m) { return !VIDES.test(m); }), rangs = [[], [], [], []], C = cles(); if (!mots.length) return (q = q.trim()) ? TOUS.filter(function (l) { return l.titre.indexOf(q) >= 0; }).map(function (l) { return l.i; }).slice(0, max || N) : []; /* un nom fait de signes : « ;^^ » */ if (!utiles.length) utiles = mots;
  function ranger(contient) { C.forEach(function (c, i) { if (utiles.every(function (m, j) { return contient(c, m, j); })) rangs[c.t === qn ? 0 : c.t.indexOf(qn) === 0 ? 1 : c.t.indexOf(qn) > 0 ? 2 : 3].push(i); }); }
  function vides() { return !rangs.some(function (r) { return r.length; }); }
  ranger(function (c, m) { return c.tout.indexOf((m.length < 4 ? " " : "") + m) >= 0; });
  if (vides()) ranger(function (c, m) { return c.tout.indexOf(" " + racine(m)) >= 0; });
  if (vides()) { // une faute de frappe par mot de 4 lettres et plus, ou une lettre oubliée à la fin d'un mot collé (« toile » dans Entretoile)
    VOCAB = VOCAB || Array.from(new Set(C.map(function (c) { return c.tout; }).join(" ").split(" "))).filter(function (m) { return m.length > 2; });
    var proches = utiles.map(function (m) { return m.length < 4 ? [] : VOCAB.filter(function (v) { return damerau1(m, v) || m.length > 4 && v.length > m.length + 2 && damerau1(m, v.slice(-m.length - 1)); }).map(function (v) { return " " + v + " "; }); });
    ranger(function (c, m, j) { return c.tout.indexOf(m) >= 0 || proches[j].some(function (v) { return c.tout.indexOf(v) >= 0; }); });
  }
  var out = [].concat.apply([], rangs); return max ? out.slice(0, max) : out;
}
/* Fichiers à la demande : un <script> par morceau (pas de fetch en file://) */
function script(url, cb) { var sc = D.createElement("script"); sc.src = url; sc.onload = function () { cb(true); }; sc.onerror = function () { cb(false); }; D.head.appendChild(sc); }
function style(url, cb) { var l = D.createElement("link"); l.rel = "stylesheet"; l.href = url; l.onload = l.onerror = cb; D.head.appendChild(l); }
var PK = {};
function paquet(i, cb) { // cb(adresse base64) ou cb(null) : en file://, seule une image en base64 peut être relue par un canvas
  var k = Math.floor(i / PAR_PAQUET); function rendre() { var p = window.PAQUETS && window.PAQUETS[k]; cb(p ? "data:image/webp;base64," + p[i % PAR_PAQUET] : null); }
  if (window.PAQUETS && window.PAQUETS[k]) return rendre(); if (PK[k]) return PK[k].push(rendre); PK[k] = [rendre];
  script(R + "_site/paquets/p" + k + ".js", function () { var l = PK[k]; PK[k] = null; l.forEach(function (f) { f(); }); });
}
function chemin(p) { return R + p.split("/").map(encodeURIComponent).join("/"); }
function src(l) { return chemin((CATS[l.cat].dossier ? CATS[l.cat].dossier + "/" : "") + (l.sous ? l.sous + "/" : "") + l.fichier); } // le fichier d'origine
function lien(l) { return l.categorie ? R + "pages/serie-" + l.slug + ".html" : R + "pages/serie-" + CATS[l.cat].slug + (l.rang >= PAR_PAGE ? "-" + (Math.floor(l.rang / PAR_PAGE) + 1) : "") + ".html#i-" + l.id; }
function duree(sec) { // même règle que duree_fr() de generer.py
  if (sec < 9.95) return String(Math.max(0.1, Math.floor(sec * 10 + 0.5) / 10)).replace(".", ",") + "\xa0s";
  var n = Math.floor(sec + 0.5), z = function (x) { return ("0" + x).slice(-2); };
  return n < 60 ? n + "\xa0s" : n < 3600 ? Math.floor(n / 60) + "\xa0min\xa0" + z(n % 60) + "\xa0s" : Math.floor(n / 3600) + "\xa0h\xa0" + z(Math.floor(n % 3600 / 60)) + "\xa0min";
}
console.assert([4.24, 4, 0.02, 59.7, 131].map(duree).join("|").replace(/\xa0/g, " ") === "4,2 s|4 s|0,1 s|1 min 00 s|2 min 11 s", "site.js : duree");
function fiche(l) { return l.categorie ? l.l.length + "\xa0" + (l.l.length > 1 ? "images" : "vidéo") : l.w + "\xa0×\xa0" + l.h + "\xa0px, " + l.ext + (l.n > 1 && !l.video ? " animé" : ""); }
function hexRgb(h) { var m = /^rgb/.test(h) && h.match(/[\d.]+/g); if (m) return [+m[0], +m[1], +m[2]]; h = String(h).replace("#", ""); return [parseInt(h.substr(0, 2), 16), parseInt(h.substr(2, 2), 16), parseInt(h.substr(4, 2), 16)]; }
function dist2(a, b) { var x = hexRgb(a), y = hexRgb(b); return 2 * Math.pow(x[0] - y[0], 2) + 4 * Math.pow(x[1] - y[1], 2) + 3 * Math.pow(x[2] - y[2], 2); } // distance RGB pondérée
/* Messages et copie */
function zoneToasts() { // dans la fenêtre ouverte, sinon cachée sous son voile et muette ; une fenêtre qui s'ouvre reprend les messages en cours
  var z = $("toasts"), d = D.querySelectorAll("dialog[open]"), hote = (D.activeElement && D.activeElement.closest("dialog[open]")) || (d.length ? d[d.length - 1] : D.body);
  if (!z) { z = D.createElement("div"); z.id = "toasts"; z.setAttribute("aria-live", "polite"); }
  if (z.parentNode !== hote) hote.appendChild(z);
  if (HTMLElement.prototype.hasOwnProperty("popover")) { z.popover = "manual"; if (z.matches(":popover-open")) z.hidePopover(); z.showPopover(); var c = $("calque-curseur"); if (c && c.matches(":popover-open")) { c.hidePopover(); c.showPopover(); } } // le curseur reste au-dessus du message
  return z;
}
function toast(txt, couleur) {
  txt = String(txt).replace(/ ([:;!?»])/g, "\xa0$1").replace(/« /g, "«\xa0");
  var t = D.createElement("div"); t.className = "toast"; t.setAttribute("role", "status");
  t.innerHTML = "<i aria-hidden=\"true\"" + (couleur ? " style=\"--c:" + esc(couleur) + "\"" : "") + "></i>" + esc(txt);
  zoneToasts().appendChild(t); setTimeout(function () { t.remove(); }, 2700);
}
function copier(texte, quoi) {
  function fin(ok) { window.DERNIERE_COPIE = ok ? texte : null; toast(ok ? "Copié\xa0: " + (quoi || texte).slice(0, 60) : "Copie impossible\xa0: sélectionnez le texte à la main"); }
  function secours() {
    var ta = D.createElement("textarea"); ta.value = texte; ta.setAttribute("readonly", ""); ta.style.cssText = "position:fixed;left:-9999px;top:0";
    D.body.appendChild(ta); ta.select(); var ok = false; try { ok = D.execCommand("copy"); } catch (e) { ok = false; } ta.remove(); fin(ok);
  }
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(texte).then(function () { fin(true); }, secours); else secours();
}
function message(txt) {
  var m = $("message-popup");
  if (!m) { m = D.createElement("div"); m.id = "message-popup"; m.setAttribute("role", "alert"); D.body.appendChild(m); }
  m.textContent = txt; m.hidden = false; clearTimeout(message.t); message.t = setTimeout(function () { m.hidden = true; }, 7000);
}

/* Thèmes (palettes et graines × jour / nuit / auto) */
function ambianceActive() { return [H.getAttribute("data-ambiance") || A.defaut, H.getAttribute("data-mode-choisi") || "auto"]; }
function changerAmbiance(slug, mode, x, y, memoriser) {
  if (memoriser !== false) { if (slug) ecrire("ambiance", slug); ecrire("mode", mode); }
  slug = slug || ambianceActive()[0]; // clarté seule : thème choisi gardé
  var faire = function () { window.appliquerAmbiance(slug, mode); majRoue(); D.dispatchEvent(new CustomEvent("ambiance")); };
  if (reduit() || !D.startViewTransition) { faire(); return; }
  H.style.setProperty("--vtx", (x == null ? innerWidth / 2 : x) + "px"); H.style.setProperty("--vty", (y == null ? innerHeight / 2 : y) + "px");
  // pendant le fondu, les clics visent la racine : un dialogue « closedby=any » se fermerait → fermeture par clic extérieur suspendue
  var ouverts = [].slice.call(D.querySelectorAll("dialog[open][closedby=\"any\"]"));
  ouverts.forEach(function (d) { d.setAttribute("closedby", "closerequest"); });
  var rendre = function () { ouverts.forEach(function (d) { d.setAttribute("closedby", "any"); }); };
  try { D.startViewTransition(faire).finished.then(rendre, rendre); } catch (e) { rendre(); faire(); }
}
function themeProche(c) { var x = hexRgb(c); return A.ordre.reduce(function (m, k) { return dist2(hexRgb(A.l[k].g[0]), x) < dist2(hexRgb(A.l[m].g[0]), x) ? k : m; }, A.ordre[0]); }
function indicePolice() { var n = lire("police"); for (var i = 0; i < POLICES.length; i++) if (POLICES[i][0] === n) return i; return 0; }
var policeActive = 0; // gardée ici aussi : le stockage peut être refusé
function appliquerPolice(i) {
  policeActive = i; var p = POLICES[i] || POLICES[0], b = $("btn-police");
  H.style.setProperty("--police", p[1]);
  if (b) { var l = b.querySelector(".dock-lib"); if (l) l.textContent = p[0]; b.setAttribute("aria-label", "Police\xa0: " + p[0] + " (changer)"); }
}

/* Menus : menu.js injecte nav.menu ; hors-ligne, menu local */
function entreeMesSites(menu) {
  var ul = menu.querySelector("ul");
  if (!ul) { ul = D.createElement("ul"); menu.appendChild(ul); }
  var li = ul.querySelector("li.li-mes-sites");
  if (!li) { li = D.createElement("li"); li.className = "li-mes-sites"; li.innerHTML = "<a href=\"#galaxie\" id=\"btn-mes-sites\" role=\"button\" aria-haspopup=\"dialog\">✦ Mes sites</a>"; }
  if (ul.lastElementChild !== li) ul.appendChild(li);
}
function reparerMenus() {
  var b = D.body; if (!b) return;
  var menus = [].slice.call(D.querySelectorAll("nav.menu"));
  var soc = D.querySelector("nav.social-menu"), anc = D.querySelector("header.ancre-menu");
  if (!anc) { anc = D.createElement("header"); anc.className = "ancre-menu"; }
  var menu = menus.filter(function (m) { return !m.classList.contains("menu-local"); })[0] || menus[0] || null;
  menus.forEach(function (m) { if (m !== menu) m.remove(); });
  if (!menu) { menu = D.createElement("nav"); menu.className = "menu menu-local"; menu.setAttribute("aria-label", "Menu"); }
  if (menu.parentNode !== anc) anc.appendChild(menu);
  var saut = D.querySelector("a.saut"), dk = D.querySelector(".dock");
  if (dk && saut && saut.nextElementSibling !== dk) saut.insertAdjacentElement("afterend", dk); // barre de commandes : juste après le lien d'évitement (fixée en haut)
  var tete = dk || saut, avant = tete ? tete.nextSibling : b.firstChild;
  if (soc && soc.previousElementSibling !== tete) b.insertBefore(soc, avant);
  if (soc) { if (soc.nextElementSibling !== anc) soc.insertAdjacentElement("afterend", anc); }
  else if (anc.parentNode !== b) b.insertBefore(anc, avant);
  [soc, menu, anc].forEach(function (e) { if (e) e.removeAttribute("style"); });
  entreeMesSites(menu);
  appliquerPolice(indicePolice());
}

/* Dock : loupe vers le bas (transform seulement) */
function dock() {
  var d = D.querySelector(".dock"); if (!d) return;
  var btns = d.querySelectorAll(".dock-btn"), raf = 0, mx = null;
  function maj() {
    raf = 0;
    for (var i = 0; i < btns.length; i++) {
      var r = btns[i].getBoundingClientRect();
      var m = mx == null || reduit() ? 0 : Math.max(0, 1 - Math.abs(mx - (r.left + r.width / 2)) / 150);
      btns[i].style.setProperty("--m", m.toFixed(3));
    }
  }
  d.addEventListener("mousemove", function (e) { mx = e.clientX; if (!raf) raf = requestAnimationFrame(maj); });
  d.addEventListener("mouseleave", function () { mx = null; if (!raf) raf = requestAnimationFrame(maj); });
}

/* Passage : la racle traverse l'écran et le couvre d'encre ; la page suivante se découvre derrière elle */
var voile = null;
function couleurDe(el) {
  var s = el && el.closest && el.closest("[data-i]"), l = s && element(s);
  return l ? l.c1 : (el && getComputedStyle(el).getPropertyValue("--c1").trim()) || getComputedStyle(H).getPropertyValue("--accent1").trim();
}
function naviguer(url, couleur) {
  var u = new URL(url, location.href), ici = u.hash && u.href.split("#")[0] === location.href.split("#")[0]; // simple ancre : pas de rechargement, donc pas de voile
  if (!voile || ici || reduit() || !MOD.inondation) { location.href = url; return; }
  voile.style.setProperty("--voile-c", lumineux(couleur)); voile.className = ""; void voile.offsetWidth; voile.className = "couvre";
  try { sessionStorage.setItem("inondation", couleur); } catch (e) { /* rien */ }
  setTimeout(function () { location.href = url; }, 470); setTimeout(function () { voile.className = ""; }, 8000); // chargement interrompu (Échap) : la page revient
}
function passage() {
  voile = D.createElement("div"); voile.id = "inondation"; voile.setAttribute("aria-hidden", "true"); voile.innerHTML = "<i></i>"; D.body.appendChild(voile);
  var s = null;
  try { s = sessionStorage.getItem("inondation"); sessionStorage.removeItem("inondation"); } catch (e) { s = null; }
  if (s && !reduit()) {
    voile.style.setProperty("--voile-c", lumineux(s)); voile.className = "plein";
    requestAnimationFrame(function () { requestAnimationFrame(function () { voile.className = "decouvre"; }); });
    voile.addEventListener("animationend", function () { if (voile.className === "decouvre") voile.className = ""; });
  }
  addEventListener("pageshow", function (e) { if (e.persisted) voile.className = ""; });
  D.addEventListener("click", function (e) {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var a = e.target.closest && e.target.closest("a[href]");
    if (!a || a.hasAttribute("data-hasard") || a.closest("[data-i]") || (a.target && a.target !== "_self") || a.hasAttribute("download")) return;
    var href = a.getAttribute("href");
    if (!href || href.charAt(0) === "#" || /^(javascript|mailto|tel):/i.test(href)) return;
    var u = new URL(a.href, location.href);
    if (u.protocol !== location.protocol || u.host !== location.host || !/\.html?$/i.test(u.pathname)) return;
    if (u.pathname === location.pathname && u.hash) return;
    if (reduit() || !MOD.inondation) return;
    e.preventDefault(); naviguer(a.href, couleurDe(a));
  });
}
/* La visionneuse arrive au premier besoin ; sans elle, on va à la page de l'image */
function voir(l, depuis) {
  if (typeof l === "number") l = image(l); if (!l) return toast(MANQUE); if (l.categorie) return naviguer(new URL(lien(l), location.href).href, couleurDe());
  var V = window.EFFETS && EFFETS.visionneuse; ecrire("dernier", l.id); if (V) return V.montrer(l, depuis);
  if (voir.attente) return void (voir.attente = [l, depuis]); voir.attente = [l, depuis];
  style(R + "_site/visionneuse.css", function () { script(R + "_site/visionneuse.js", function (ok) { var a = voir.attente; voir.attente = null; if (ok && EFFETS.visionneuse) EFFETS.visionneuse.montrer(a[0], a[1]); else naviguer(new URL(lien(a[0]), location.href).href, a[0].c1); }); });
}
function hasard(depuis) { if (!N) return toast(MANQUE); var V = window.EFFETS && EFFETS.visionneuse, k; do k = Math.floor(Math.random() * N); while (V && V.i === k); voir(TOUS[k], depuis && depuis.focus ? depuis : null); }
/* Dialogues natifs (<dialog> modal : couche supérieure, Échap, focus rendu) */
var FERMER = "<button type=\"button\" class=\"dlg-fermer\" aria-label=\"Fermer\">×</button>";
function dialogue(id, titreId, html, classe) {
  var d = D.createElement("dialog"); d.id = id; d.setAttribute("aria-labelledby", titreId);
  if ("closedBy" in d) d.setAttribute("closedby", "any");
  d.innerHTML = html; if (classe) d.className = classe; D.body.appendChild(d);
  d.addEventListener("click", function (e) {
    if (e.target.closest(".dlg-fermer")) { d.close(); return; }
    if (e.target === d && !("closedBy" in d)) { var r = d.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) d.close(); }
  });
  d.addEventListener("keydown", function (e) { if (e.key === "Tab") piege(e, d); });
  d.addEventListener("close", function () {
    remonterCurseur(); var o = d._origine; d._origine = null;
    if (d._bouton) d._bouton.setAttribute("aria-expanded", "false");
    var rendre = d._rendre = function () { if (o && o.isConnected && o.focus) o.focus({ preventScroll: true }); }; rendre();
    if (D.fullscreenElement) D.addEventListener("fullscreenchange", rendre, { once: true }); // en plein écran le reste de la page est inerte : focus rendu à la sortie
    d.dispatchEvent(new CustomEvent("ferme"));
  });
  return d;
}
function ouvrirDlg(d, depuis, bouton) {
  d._origine = depuis && depuis.focus ? depuis : D.activeElement; d._bouton = bouton || null;
  if (bouton) bouton.setAttribute("aria-expanded", "true");
  if (!d.open) d.showModal();
  if ($("toasts") && $("toasts").firstChild) zoneToasts();
  remonterCurseur();
}
function piege(e, boite) {
  var f = [].slice.call(boite.querySelectorAll("button, a[href], input, select, [tabindex='0']")).filter(function (x) { return x.offsetParent !== null && !x.disabled; });
  if (!f.length) return;
  if (e.shiftKey && D.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
  else if (!e.shiftKey && D.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
}

/* Roue des thèmes */
var roue = null;
function majRoue() {
  if (!roue) return;
  var a = ambianceActive(), cam = lire("cameleon") === "1";
  roue.querySelectorAll(".orbe").forEach(function (o) { o.setAttribute("aria-pressed", String(o.getAttribute("data-amb") === a[0])); });
  roue.querySelectorAll(".segment button").forEach(function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-mode") === a[1])); });
  $("roue-cameleon").setAttribute("aria-checked", String(cam));
  apercuRoue(a[0]);
}
function apercuRoue(slug) {
  var a = A.l[slug]; if (!a || !roue) return;
  var c = roue.querySelector(".roue-coeur"); c.style.setProperty("--o1", a.g[0]); c.style.setProperty("--o2", a.g[1]);
  roue.querySelector(".roue-nom").textContent = a.n;
}
function construireRoue() {
  var n = A.ordre.length, nbD = A.ordre.filter(function (k) { return A.l[k].p; }).length, nbI = n - nbD, h = "";
  A.ordre.forEach(function (slug, k) {
    var a = A.l[slug], dehors = !!a.p, j = dehors ? k : k - nbD, nb = dehors ? nbD : nbI, ang = j / nb * 360 - 90;
    h += "<button type=\"button\" class=\"orbe " + (dehors ? "dehors" : "dedans") + "\" data-amb=\"" + slug + "\" style=\"--a:" + ang.toFixed(2) + "deg;--o1:" + a.g[0] + ";--o2:" + a.g[1] +
      "\" aria-label=\"" + esc(a.n + (a.p ? ", " + a.p.toLowerCase() : ", tiré d’une image")) + "\" aria-pressed=\"false\"></button>";
  });
  roue = dialogue("roue", "roue-titre", "<div class=\"roue-boite\">" + FERMER +
    "<h2 id=\"roue-titre\" class=\"dlg-titre\">Thèmes <small>" + nbD + " thèmes du catalogue au bord, " + nbI + " tirés des images au centre ·\xa0jour ou nuit</small></h2>" +
    "<div class=\"roue-cercle\"><div class=\"roue-coeur\" aria-hidden=\"true\"></div><div class=\"roue-anneau\">" + h + "</div></div>" +
    "<div class=\"roue-commandes\"><p class=\"roue-nom\" aria-live=\"polite\"></p>" +
    "<div class=\"segment\" role=\"group\" aria-label=\"Clarté\">" + [["jour", "☀ Jour"], ["nuit", "☾ Nuit"], ["auto", "◑ Auto"]].map(function (m) { return "<button type=\"button\" data-mode=\"" + m[0] + "\" aria-pressed=\"false\">" + m[1] + "</button>"; }).join("") + "</div>" +
    "<button type=\"button\" class=\"interrupteur\" role=\"switch\" id=\"roue-cameleon\" aria-checked=\"false\"><i aria-hidden=\"true\"></i>Caméléon\xa0: chaque image ouverte impose le thème le plus proche</button>" +
    "<button type=\"button\" class=\"bouton\" id=\"roue-hasard\">⚄ Au hasard</button></div></div>");
  roue.addEventListener("click", function (e) {
    var o = e.target.closest(".orbe"), m = e.target.closest(".segment button");
    if (o) { var r = o.getBoundingClientRect(), s = o.getAttribute("data-amb"); changerAmbiance(s, ambianceActive()[1], r.left + r.width / 2, r.top + r.height / 2); toast("Thème «\xa0" + A.l[s].n + "\xa0»", A.l[s].g[0]); return; }
    if (m) { var rm = m.getBoundingClientRect(); changerAmbiance(null, m.getAttribute("data-mode"), rm.left + rm.width / 2, rm.top + rm.height / 2); return; }
    if (e.target.closest("#roue-cameleon")) { basculerCameleon(); return; }
    if (e.target.closest("#roue-hasard")) { var h2 = A.ordre[Math.floor(Math.random() * A.ordre.length)]; changerAmbiance(h2, ambianceActive()[1]); roue.querySelector(".orbe[data-amb=\"" + h2 + "\"]").focus(); }
  });
  var survol = function (e) { var o = e.target.closest && e.target.closest(".orbe"); if (o) apercuRoue(o.getAttribute("data-amb")); };
  roue.addEventListener("mouseover", survol); roue.addEventListener("focusin", survol);
  roue.querySelector(".roue-cercle").addEventListener("mouseleave", function () { apercuRoue(ambianceActive()[0]); });
  roue.addEventListener("keydown", function (e) {
    var os = [].slice.call(roue.querySelectorAll(".orbe")), i = os.indexOf(D.activeElement);
    if (i >= 0 && /^(Arrow(Right|Down|Left|Up)|Home|End)$/.test(e.key)) {
      e.preventDefault();
      os[e.key === "Home" ? 0 : e.key === "End" ? os.length - 1 : (i + (/Right|Down/.test(e.key) ? 1 : -1) + os.length) % os.length].focus();
    }
  });
}
function basculerCameleon() { ecrire("cameleon", lire("cameleon") === "1" ? "0" : "1"); var v = window.ambianceVoulue(); changerAmbiance(v[0], v[1], null, null, false); toast("Caméléon " + (lire("cameleon") === "1" ? "actif" : "coupé")); }
function ouvrirRoue() {
  if (!roue) construireRoue();
  majRoue(); ouvrirDlg(roue, $("btn-ambiances"), $("btn-ambiances"));
  (roue.querySelector(".orbe[aria-pressed=\"true\"]") || roue.querySelector(".orbe")).focus({ preventScroll: true });
}
function fermerRoue() { if (roue && roue.open) roue.close(); }

/* Galaxie des sites (« ✦ Mes sites ») */
var gx = null;
function surBureau(p) { return /^[a-z][a-z0-9+.-]*:/i.test(p) ? p : BUREAU + String(p).split("/").map(encodeURIComponent).join("/"); }
console.assert(surBureau("file:///I:/a%20b") === "file:///I:/a%20b" && surBureau("x y/z") === BUREAU + "x%20y/z", "site.js : surBureau");
function relatif(date) {
  var j = Math.round((new Date(date + "T00:00:00") - new Date(new Date().toDateString())) / 864e5);
  try { return new Intl.RelativeTimeFormat("fr", { numeric: "auto" }).format(j, "day"); } catch (e) { return date; }
}
function carteSite(s, ici, k) {
  var nouveau = s.date && (Date.now() - new Date(s.date + "T00:00:00").getTime()) < 7 * 864e5;
  var img = s.apercu ? "<img src=\"" + esc(surBureau(s.apercu)) + "\" alt=\"\" loading=\"lazy\" decoding=\"async\">" : "<span class=\"gx-vide\" aria-hidden=\"true\">✦</span>";
  return "<li style=\"--k:" + Math.min(k, 30) + "\"><a class=\"gx-carte" + (ici ? " ici" : "") + "\" href=\"" + esc(surBureau(s.chemin) + "/index.html") + "\"" + (ici ? " aria-current=\"page\"" : "") + ">" +
    "<span class=\"gx-apercu\">" + img + "</span><span class=\"gx-titre\">" + esc(s.titre) + "</span>" +
    "<span class=\"gx-meta\">" + (s.medias != null ? esc((+s.medias).toLocaleString("fr-FR")) + (s.medias > 1 ? " médias" : " média") + " ·\xa0" : "") + esc(s.date ? relatif(s.date) : "") + "</span>" +
    (nouveau ? "<span class=\"gx-badge\">Nouveau</span>" : "") + (ici ? "<span class=\"gx-ici\">Vous êtes ici</span>" : "") + "</a></li>";
}
function remplirGalaxie() {
  var reg = window.SITES_PASCAL, zone = gx.querySelector(".gx-liste"), info = gx.querySelector(".gx-info");
  if (!reg || !reg.sites) { zone.innerHTML = ""; info.textContent = "Les autres sites ne s’affichent que sur l’ordinateur où ils sont rangés."; return; }
  var q = sansAccent(gx.querySelector("#gx-recherche").value), tri = gx.querySelector("#gx-tri").value, ici = new URL(R, location.href).href;
  var l = reg.sites.filter(function (s) { return sansAccent(s.titre + " " + s.chemin).indexOf(q) >= 0; });
  l.sort(tri === "nom" ? function (a, b) { return a.titre.localeCompare(b.titre, "fr"); } : function (a, b) { return (b.date || "").localeCompare(a.date || ""); });
  if (!zone._e) { zone._e = true; zone.addEventListener("error", function (e) { if (e.target.tagName === "IMG") e.target.outerHTML = "<span class=\"gx-vide\" aria-hidden=\"true\">✦</span>"; }, true); } // site déplacé : pas d’image cassée
  zone.innerHTML = l.map(function (s, k) { return carteSite(s, new URL(surBureau(s.chemin) + "/", location.href).href === ici, k); }).join("");
  info.textContent = l.length + " site" + (l.length > 1 ? "s" : "") + " sur " + reg.sites.length + (reg.maj ? " ·\xa0registre du " + reg.maj.replace(/(\d+)-(\d+)-(\d+)T(\d+:\d+).*/, "$3/$2/$1 à $4") : "");
}
function ouvrirGalaxie(depuis) {
  if (!gx) {
    gx = dialogue("galaxie", "gx-titre", "<div class=\"gx-boite\">" + FERMER + "<h2 id=\"gx-titre\" class=\"dlg-titre\">✦ Mes sites</h2>" +
      "<div class=\"gx-outils\"><label>Rechercher <input id=\"gx-recherche\" type=\"search\" autocomplete=\"off\"></label>" +
      "<label>Trier <select id=\"gx-tri\"><option value=\"date\">par date</option><option value=\"nom\">par nom</option></select></label></div>" +
      "<p class=\"gx-info\" aria-live=\"polite\"></p><ul class=\"gx-liste\"></ul></div>");
    gx.querySelector("#gx-recherche").addEventListener("input", remplirGalaxie);
    gx.querySelector("#gx-tri").addEventListener("change", remplirGalaxie);
    gx.addEventListener("keydown", function (e) {
      var cartes = [].slice.call(gx.querySelectorAll(".gx-carte")), i = cartes.indexOf(D.activeElement);
      if (i >= 0 && /^Arrow(Right|Down|Left|Up)$/.test(e.key)) { e.preventDefault(); cartes[(i + (/Right|Down/.test(e.key) ? 1 : -1) + cartes.length) % cartes.length].focus(); }
    });
    gx.addEventListener("mousemove", function (e) { // parallaxe
      if (reduit()) return;
      var dx = (e.clientX / innerWidth - 0.5) * 14, dy = (e.clientY / innerHeight - 0.5) * 14;
      gx.style.setProperty("--gx", dx.toFixed(1) + "px"); gx.style.setProperty("--gy", dy.toFixed(1) + "px");
    });
  }
  remplirGalaxie(); ouvrirDlg(gx, depuis || $("btn-mes-sites"));
  gx.querySelector("#gx-recherche").focus();
}
/* Console de bord (Ctrl+K, « / », ⌘) : images, dossiers et commandes en français */
var cs = null, csSel = 0, csRes = [], CMDS = null;
function aller(page) { naviguer(new URL(R + page, location.href).href, couleurDe()); }
function effet(nom, f) { return function () { var m = window.EFFETS && EFFETS[nom]; if (m) f(m); }; }
function commandes() { // faire : une fonction, ou la page où aller
  function clarte(m) { return function () { changerAmbiance(null, m); }; }
  var c = [
    ["☾", "nuit", "Passer en nuit", clarte("nuit")],
    ["☀", "jour", "Passer en jour", clarte("jour")],
    ["◑", "auto", "Suivre le système (jour ou nuit)", clarte("auto")],
    ["◐", "thèmes", "Ouvrir la roue des thèmes", ouvrirRoue],
    ["⚄", "hasard", "Une image au hasard", hasard],
    ["✺", "spectacle", "Spectacle\xa0: les images en plein écran", function () { effet("spectacle", function (s) { s.ouvrir(); })(); }],
    ["⌂", "accueil", "Aller à l’accueil", "index.html"],
    ["❖", "dossiers", "Les " + CATS.filter(function (c) { return c.dossier; }).length + " dossiers", "index.html#categories"],
    ["⌕", "mur", "Toutes les images, avec recherche, filtres et tris", "index.html#mur"],
    ["◍", "trame", "La grande trame\xa0: les images recomposent une image", "index.html#zone-toile"],
    ["♫", "musique", "Ouvrir le lecteur de musique en fenêtre", function () { SITE.ouvrirLecteur(); }],
    ["♪", "écoute", "La salle d’écoute\xa0: les morceaux avec leur onde", "pages/ecoute.html"],
    ["▤", "presse", "La presse\xa0: séparer une image en encres", "pages/presse.html"],
    ["№", "numéroteur", "Le numéroteur\xa0: écrire un nombre avec les chiffres décorés", "pages/numeros.html"],
    ["❚❚", "figer", "Images animées\xa0: figer ou relancer", function () { figer(lire("figer") !== "1"); toast(lire("figer") === "1" ? "Images animées figées" : "Images animées relancées"); }],
    ["◌", "pause", "Écran de pause, un style au hasard", effet("veille", function (v) { v.lancer(); })],
    ["♪", "son", "Sons d’interface\xa0: activer ou couper", effet("sons", function (s) { s.basculer(); })],
    ["◈", "caméléon", "Caméléon\xa0: chaque image ouverte impose son thème (activer ou couper)", basculerCameleon],
    ["✦", "mes sites", "Voir tous mes sites", ouvrirGalaxie]
  ].map(function (t) { return { ico: t[0], cle: t[1], lib: t[2], faire: t[3], cmd: true }; });
  commandes.nb = c.length;
  [["trame", "trame", "l’heure faite de " + N.toLocaleString("fr-FR") + " images"], ["tambours", "tambours", "les chiffres de la collection sur des rouleaux"], ["encre", "encre", "l’encre traverse la toile"], ["affiche", "affiche", "l’heure en trois encres"], ["sechoir", "séchoir", "les épreuves sèchent sur leurs fils"]].forEach(function (p) { c.push({ ico: "◌", cle: "pause " + p[1], lib: "Écran de pause\xa0: " + p[2], cmd: true, faire: effet("veille", function (v) { v.lancer(p[0]); }) }); });
  [["non", "Ne plus afficher l’écran de pause tout seul"], ["oui", "Afficher l’écran de pause tout seul"]].forEach(function (p) { c.push({ ico: "◌", cle: "pause " + p[0], lib: p[1], cmd: true, faire: effet("veille", function (v) { v.regler(p[0] === "oui"); }) }); });
  (window.MUSIQUES || []).forEach(function (m) { c.push({ ico: "♫", cle: "écouter " + m[1].toLowerCase(), lib: m[1], cmd: true, faire: "pages/ecoute.html#m-" + m[0] }); });
  A.ordre.forEach(function (k) { var n = A.l[k].n; c.push({ ico: "●", cle: "thème " + n.toLowerCase().replace("palette ", ""), lib: "Thème «\xa0" + n + "\xa0»", cmd: true, faire: function () { changerAmbiance(k, ambianceActive()[1]); toast("Thème «\xa0" + n + "\xa0»", A.l[k].g[0]); } }); });
  POLICES.forEach(function (p, i) { c.push({ ico: "Aa", cle: "police " + p[0].toLowerCase(), lib: "Police " + p[0], cmd: true, faire: function () { ecrire("police", p[0]); appliquerPolice(i); toast("Police\xa0: " + p[0]); } }); });
  c.forEach(function (x) { var p = x.faire; if (typeof p === "string") x.faire = function () { aller(p); }; });
  return c;
}
function damerau1(a, b) { // distance de Damerau-Levenshtein ≤ 1 ?
  if (a === b) return true;
  var la = a.length, lb = b.length; if (Math.abs(la - lb) > 1) return false;
  var i = 0; while (i < la && i < lb && a[i] === b[i]) i++;
  if (la === lb) return a.slice(i + 1) === b.slice(i + 1) || (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2));
  return la > lb ? a.slice(i + 1) === b.slice(i) : a.slice(i) === b.slice(i + 1);
}
console.assert(damerau1("tronconneuse", "troncoonneuse") && damerau1("orgae", "orage") && !damerau1("pluie", "plage"), "site.js : damerau1");
function score(q, t) { // → [score, positions] ; sous-chaîne > sous-séquence ; null si aucun
  var i = t.indexOf(q);
  if (i >= 0) { var p = []; for (var k = 0; k < q.length; k++) p.push(i + k); return [1000 - i * 2 + (i === 0 || t[i - 1] === " " ? 200 : 0) - t.length * 0.5, p]; }
  var pos = [], j = 0, s = 0, suite = 0;
  for (var c = 0; c < t.length && j < q.length; c++) if (t[c] === q[j]) { pos.push(c); suite = pos.length > 1 && pos[pos.length - 2] === c - 1 ? suite + 1 : 0; s += 10 + suite * 8 + (c === 0 || t[c - 1] === " " ? 12 : 0); j++; }
  s -= t.length * 0.5; return j === q.length ? [s < 900 ? s : 1000 - 90000 / s, pos] : null; // lâche : sous 1000
}
console.assert(score("pluie", "pluie et orage")[0] > score("plie", "pluie et orage")[0], "site.js : score");
function historique() { try { return [].concat(JSON.parse(lire("console")) || []); } catch (e) { return []; } }
function chercher(q) {
  var res = [], qn = nettoyer(q), hist = historique();
  if (!CMDS) CMDS = commandes();
  if (!qn && !q.trim()) {
    hist.forEach(function (h) { var o = CMDS.filter(function (x) { return x.cle === h; })[0] || PAR_ID[h] || CATS.filter(function (x) { return x.id === h; })[0]; if (o) res.push({ o: o, pos: [] }); });
    return res.concat(CMDS.slice(0, commandes.nb).filter(function (c) { return hist.indexOf(c.cle) < 0; }).map(function (c) { return { o: c, pos: [] }; }));
  }
  if (qn) CMDS.forEach(function (c) { var t = nettoyer(c.cle), s = score(qn, t); if (s && (s[0] > 900 || qn.length < 4)) res.push({ o: c, pos: [], s: s[0] + (t === qn || t === qn + "s" ? 2000 : 400) }); });
  if (qn) CATS.forEach(function (c) { var t = nettoyer(c.titre), s = score(qn, t); if (s && s[0] > 900) res.push({ o: c, pos: [], s: s[0] + (t === qn ? 2200 : 700) }); });
  trouver(q, 40).forEach(function (k, r) {
    var s = TOUS[k], nom = sansAccent(s.titre), pos = [];
    qn.split(" ").forEach(function (m) { var p = nom.indexOf(m); for (var j = 0; p >= 0 && j < m.length; j++) pos.push(p + j); });
    res.push({ o: s, pos: pos, s: (cles()[k].t === qn ? 3500 : 1300) - r });
  });
  return res.sort(function (a, b) { return b.s - a.s; }).slice(0, 40);
}
function afficherConsole() {
  var ul = $("cs-liste");
  csRes = chercher($("cs-saisie").value); csSel = 0;
  ul.innerHTML = csRes.map(function (r, k) {
    var o = r.o, ico = o.cmd ? "<i>" + esc(o.ico) + "</i>" : o.categorie ? "<i>❖</i>" : "<i class=\"cs-image vitre " + (o.clair ? "sur-clair" : "sur-nuit") + "\" data-i=\"" + o.i + "\" style=\"--c1:" + o.c1 + ";--c2:" + o.c2 + "\"><img src=\"" + esc(vue(o)) + "\" alt=\"\"></i>";
    var meta = o.cmd ? (o.cle.indexOf(" ") < 0 ? o.cle : "") : o.categorie ? fiche(o) : CATS[o.cat].titre + " ·\xa0" + fiche(o);
    return "<li id=\"cs-o" + k + "\" role=\"option\" aria-selected=\"" + (k === 0) + "\" data-k=\"" + k + "\">" + ico + "<span class=\"cs-nom\">" + esc(o.cmd ? o.lib : o.titre) + "</span><small>" + esc(meta) + "</small></li>";
  }).join("") || "<li role=\"option\" aria-disabled=\"true\" aria-selected=\"false\"><i>∅</i><span>" + (N ? "Rien ne répond. Essayez «\xa0fantôme\xa0», «\xa0bouton rouge\xa0», «\xa0animée\xa0», «\xa0nuit\xa0»…" : MANQUE) + "</span><small></small></li>";
  $("cs-saisie").setAttribute("aria-activedescendant", csRes.length ? "cs-o0" : "");
  $("cs-compte").textContent = csRes.length + (csRes.length === 40 ? " premiers" : "") + " résultat" + (csRes.length > 1 ? "s" : "");
  surligner();
}
function surligner() { // lettres trouvées : CSS Custom Highlight API, repli <mark>
  var lis = $("cs-liste").querySelectorAll("li[data-k]"), ranges = [];
  lis.forEach(function (li) {
    var r = csRes[+li.getAttribute("data-k")]; if (!r || !r.pos.length) return;
    var span = li.querySelector(".cs-nom"), txt = span.firstChild; if (!txt) return;
    if (window.Highlight && CSS.highlights) r.pos.forEach(function (p) { if (p < txt.length) { var g = new Range(); g.setStart(txt, p); g.setEnd(txt, p + 1); ranges.push(g); } });
    else { var t = txt.textContent; span.innerHTML = t.split("").map(function (ch, i) { return r.pos.indexOf(i) >= 0 ? "<mark>" + esc(ch) + "</mark>" : esc(ch); }).join(""); }
  });
  if (window.Highlight && CSS.highlights) { var h = new Highlight(); ranges.forEach(function (g) { h.add(g); }); CSS.highlights.set("trouve", h); }
}
function choisirConsole(k) {
  var r = csRes[k]; if (!r) return;
  var hist = historique();
  var cle = r.o.cmd ? r.o.cle : r.o.id; hist = [cle].concat(hist.filter(function (h) { return h !== cle; })).slice(0, 8); ecrire("console", JSON.stringify(hist));
  cs._origine = null; cs.close();
  if (r.o.cmd) r.o.faire();
  else voir(r.o);
}
function selection(k) {
  var lis = $("cs-liste").querySelectorAll("li[data-k]"); if (!lis.length) return;
  csSel = (k + lis.length) % lis.length;
  lis.forEach(function (li, i) { li.setAttribute("aria-selected", i === csSel ? "true" : "false"); });
  lis[csSel].scrollIntoView({ block: "nearest" }); $("cs-saisie").setAttribute("aria-activedescendant", lis[csSel].id);
}
function ouvrirConsole(depuis) {
  if (!cs) {
    cs = dialogue("console", "cs-titre", "<div class=\"cs-boite\"><h2 id=\"cs-titre\" class=\"visuellement-cache\">Console de bord</h2>" +
      "<div class=\"cs-champ\"><span aria-hidden=\"true\">⌘</span><input id=\"cs-saisie\" type=\"text\" role=\"combobox\" aria-expanded=\"true\" aria-controls=\"cs-liste\" aria-autocomplete=\"list\" autocomplete=\"off\" spellcheck=\"false\" placeholder=\"Un nom, une couleur, un dossier, une commande\" aria-label=\"Commande ou recherche\"></div>" +
      "<ul id=\"cs-liste\" role=\"listbox\" aria-label=\"Résultats\"></ul><p class=\"cs-aide\"><span id=\"cs-compte\" aria-live=\"polite\"></span> ·\xa0↑ ↓ pour choisir ·\xa0Entrée pour lancer ·\xa0Échap pour fermer</p></div>");
    var inp = $("cs-saisie");
    inp.addEventListener("input", afficherConsole);
    inp.addEventListener("keydown", function (e) {
      if (e.key === "ArrowDown") { e.preventDefault(); selection(csSel + 1); }
      else if (e.key === "ArrowUp") { e.preventDefault(); selection(csSel - 1); }
      else if (e.key === "Enter") { e.preventDefault(); choisirConsole(csSel); }
    });
    $("cs-liste").addEventListener("click", function (e) { var li = e.target.closest("li[data-k]"); if (li) choisirConsole(+li.getAttribute("data-k")); });
  }
  $("cs-saisie").value = ""; afficherConsole();
  ouvrirDlg(cs, depuis || D.activeElement, $("btn-console")); $("cs-saisie").focus();
}

/* Clics délégués (survivent au innerHTML de menu.js) */
function surClic(e) {
  var c = e.target.closest ? e.target.closest("button, a") : null;
  if (!c) return;
  if (c.hasAttribute("data-spectacle") && window.EFFETS && EFFETS.spectacle) return EFFETS.spectacle.ouvrir(c);
  if (c.hasAttribute("data-hasard")) { e.preventDefault(); return hasard(c); }
  switch (c.id) {
    case "btn-police": {
      var i = (policeActive + 1) % POLICES.length;
      ecrire("police", POLICES[i][0]); appliquerPolice(i);
      c.classList.remove("morph"); void c.offsetWidth; c.classList.add("morph"); toast("Police\xa0: " + POLICES[i][0]); return;
    }
    case "btn-ambiances": if (roue && roue.open) fermerRoue(); else ouvrirRoue(); return;
    case "btn-console": ouvrirConsole(c); return;
    case "btn-hasard": hasard(c); return;
    case "btn-spectacle": if (window.EFFETS && EFFETS.spectacle) EFFETS.spectacle.ouvrir(c); return;
    case "btn-mes-sites": e.preventDefault(); ouvrirGalaxie(c); return;
  }
  if (c.hasAttribute("data-figer")) { figer(lire("figer") !== "1"); return; }
  if (c.hasAttribute("data-voir") && !e.ctrlKey && !e.metaKey && !e.shiftKey) { e.preventDefault(); voir(element(c.closest("[data-i]")), c); return; }
  if (c.hasAttribute("data-copier")) { copier(c.getAttribute("data-copier"), c.getAttribute("data-quoi")); return; }
  if (c.hasAttribute("data-adopter")) {
    var s = c.getAttribute("data-adopter"), r = c.getBoundingClientRect();
    ecrire("cameleon", "0"); changerAmbiance(s, ambianceActive()[1], r.left + r.width / 2, r.top + r.height / 2);
    toast("Thème adopté : " + (A.l[s] ? A.l[s].n : s), A.l[s] && A.l[s].g[0]);
  }
}
function surTouche(e) {
  var champ = e.target.closest && e.target.closest("input, textarea, select, [contenteditable]");
  if ((e.key === "k" || e.key === "K") && (e.ctrlKey || e.metaKey) && !e.altKey) { e.preventDefault(); if (cs && cs.open) cs.close(); else ouvrirConsole(); }
  else if (e.key === "/" && !champ && !e.ctrlKey && !e.metaKey && !D.querySelector("dialog[open]")) { e.preventDefault(); ouvrirConsole(); }
}

/* Curseur « mire de calage » (univers.md) : le point sur la cible exacte, trois anneaux d'encre qui se décalent avec la vitesse, quatre traits de coupe sur la carte survolée */
var CAPS = null, remonterCurseur = function () {};
function lumL(c) { var p = [0.2126, 0.7152, 0.0722]; return c.reduce(function (s, x, j) { x /= 255; return s + p[j] * (x <= 0.04045 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4)); }, 0); }
function versCouleur(h, but, ok) { var c = hexRgb(h), r = hexRgb(but); for (var k = 0; k < 12 && !ok(lumL(c)); k++) c = c.map(function (v, j) { return Math.round(v + (r[j] - v) * 0.2); }); return "#" + c.map(function (v) { return ("0" + v.toString(16)).slice(-2); }).join(""); }
function lumineux(h) { return versCouleur(h, BLANC, function (l) { return l >= 0.24; }); } // lisible sur la nuit
function lisible(h) { return H.getAttribute("data-mode") === "jour" ? versCouleur(h, NUIT, function (l) { return l <= 0.16; }) : lumineux(h); } // lisible sur le fond du moment
console.assert(lumineux("#ffffff") === "#ffffff" && lumineux("#1b1614") !== "#1b1614", "site.js : lumineux");
function libelle(el) {
  var m = el && el.closest ? el.closest("[data-curseur]") : null; if (m) return m.getAttribute("data-curseur"); // mot choisi par un module
  var c = el && el.closest ? el.closest("a, button, [role=option], [role=slider], input, select, textarea, summary, audio, label, .ruban-piste") : null;
  if (!c) return "";
  if (c.matches("textarea, input:not([type=range]):not([type=color]):not([type=checkbox]):not([type=radio]):not([type=file]), select")) return "saisie";
  if (c.hasAttribute("data-copier")) return "⧉ Copier";
  if (c.classList.contains("orbe")) return "◐ Choisir";
  if (c.hasAttribute("data-voir")) return "◉ Voir"; if (c.tagName === "SUMMARY") return "▾ Dérouler";
  if (c.matches("[role=slider], input[type=range]")) return "↔ Régler";
  if (c.tagName === "A" || c.classList.contains("ruban-piste")) return "↗ Ouvrir";
  return "presse";
}
function mire() {
  if (!MOD.curseur || !window.matchMedia || !matchMedia("(pointer: fine)").matches || matchMedia("(forced-colors: active)").matches) return;
  function couche(t, id) { var e = D.createElement(t); e.id = id; e.setAttribute("aria-hidden", "true"); return e; }
  var go = couche("div", "mire"), tr = couche("div", "coupe"), cv = couche("canvas", "goutte"), etq = couche("div", "etiquette");
  function anneau(n) { return '<g class="m-a' + n + '"><circle class="m-bord" cx="30" cy="30" r="13"/><circle class="m-encre" cx="30" cy="30" r="13"/></g>'; }
  go.innerHTML = '<svg viewBox="0 0 60 60">' + anneau(1) + anneau(2) + anneau(3) + '<path class="m-bord" d="M30 9V22M30 38V51M9 30H22M38 30H51"/><path class="m-croix" d="M30 9V22M30 38V51M9 30H22M38 30H51"/><circle class="m-cerne" cx="30" cy="30" r="4.6"/><circle class="m-point" cx="30" cy="30" r="3.2"/></svg>';
  tr.innerHTML = "<i></i><i></i><i></i><i></i>"; etq.innerHTML = "<b></b><span></span>";
  // calque popover (couche du dessus) remonté sur chaque fenêtre : curseur toujours visible, survol effacé
  var k = couche("div", "calque-curseur"), pop = HTMLElement.prototype.hasOwnProperty("popover"), ctx = cv.getContext("2d"), an = [1, 2, 3].map(function (n) { return go.querySelector(".m-a" + n); });
  k.append(cv, tr, etq, go); D.body.appendChild(k); H.classList.add("curseur-actif");
  remonterCurseur = function () { sur = null; viser(null); if (!pop || !k.isConnected) return; if (k.matches(":popover-open")) k.hidePopover(); k.showPopover(); };
  if (pop) { k.popover = "manual"; k.showPopover(); } D.addEventListener("fullscreenchange", remonterCurseur);
  var mx = -100, my = -100, lx = -100, ly = -100, visible = false, saisie = false, boucle = false, avant = 0, fin = 0, sur = null, iSur = null, vu = null, cible = null, cols = [], fonces = [];
  var b = { x: 0, y: 0, l: 0, h: 0 }, vx = 0, vy = 0, ecart = 0, tour = 0, reste = 0, trace = [], gouttes = [];
  function taille() { var r = Math.min(window.devicePixelRatio || 1, 1.5); cv.width = innerWidth * r; cv.height = innerHeight * r; ctx.setTransform(r, 0, 0, r, 0, 0); }
  taille(); addEventListener("resize", taille);
  function actif() { return !reduit(); }
  function teinter(c) { if (c.join() !== cols.join()) { cols = c; c.forEach(function (x, j) { k.style.setProperty("--t" + (j + 1), lumineux(x)); }); } fonces = c.map(lisible); }
  D.addEventListener("ambiance", function () { fonces = cols.map(lisible); });
  function lancer() { if (!boucle) { boucle = true; avant = performance.now(); requestAnimationFrame(pas); } }
  function point(x, y, r, c) { ctx.beginPath(); ctx.arc(x, y, Math.max(0.1, r), 0, 6.2832); ctx.fillStyle = c; ctx.fill(); }
  function pas(t) {
    var dt = Math.min(0.033, (t - avant) / 1000) || 0.016, vif = actif(), doux = vif ? 1 - Math.exp(-dt * 16) : 1; avant = t;
    vx += ((mx - lx) / dt - vx) * doux; vy += ((my - ly) / dt - vy) * doux; reste += Math.hypot(mx - lx, my - ly); lx = mx; ly = my;
    var v = vif ? Math.hypot(vx, vy) : 0, cx = v > 1 ? vx / v : 1, cy = v > 1 ? vy / v : 0; ecart += ((cible ? 1.5 : 0) + Math.min(11, v * 0.007) - ecart) * doux; tour += dt * (cible ? 1.4 : 0) * (vif ? 1 : 0);
    an.forEach(function (g, n) { var a = n * 2.0944 + tour, m = n - 1; g.style.transform = "translate(" + (-cx * ecart * m + (cible ? Math.cos(a) * 2 : 0)).toFixed(1) + "px," + (-cy * ecart * m + (cible ? Math.sin(a) * 2 : 0)).toFixed(1) + "px)"; }); // au repos les trois encres sont calées
    if (cible && cible.isConnected) { // les traits de coupe viennent de la souris et se ferment sur la carte
      var r = cible.getBoundingClientRect(), va = [r.left - 7, r.top - 7, r.width + 14, r.height + 14];
      b.x += (va[0] - b.x) * doux; b.y += (va[1] - b.y) * doux; b.l += (va[2] - b.l) * doux; b.h += (va[3] - b.h) * doux;
      tr.style.width = b.l.toFixed(1) + "px"; tr.style.height = b.h.toFixed(1) + "px"; tr.style.transform = "translate(" + b.x.toFixed(1) + "px," + b.y.toFixed(1) + "px)";
    }
    etq.style.transform = "translate(" + Math.max(4, Math.min(mx + 26, innerWidth - etq.offsetWidth - 8)).toFixed(0) + "px," + Math.max(4, Math.min(my + 22, innerHeight - etq.offsetHeight - 6)).toFixed(0) + "px)";
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    if (visible && vif && !saisie && reste > 9) { reste = 0; trace.push({ x: mx, y: my, r: 2 + Math.min(5, v * 0.004), c: trace.n = ((trace.n || 0) + 1) % 3, t: t }); if (trace.length > 60) trace.shift(); }
    while (trace.length && t - trace[0].t > 520) trace.shift();
    trace.forEach(function (o) { var u = 1 - (t - o.t) / 520, e = (o.c - 1) * 4 * (1 - u); ctx.globalAlpha = 0.9; point(o.x + e, o.y + e, o.r * u, fonces[o.c]); }); // points de trame : ils rétrécissent en séchant
    gouttes = gouttes.filter(function (o) { // éclaboussure : la goutte part, s'écrase, s'étale puis sèche
      var u = (t - o.t) / 700; if (u >= 1) return false; var q = 1 - Math.pow(1 - Math.min(1, u * 2.2), 3), x = o.x + Math.cos(o.a) * o.d * q, y = o.y + Math.sin(o.a) * o.d * q + 14 * u * u; ctx.globalAlpha = Math.min(1, (1 - u) * 2.4);
      ctx.strokeStyle = o.c; ctx.lineWidth = o.r * 0.7 * (1 - u); ctx.beginPath(); ctx.moveTo(o.x + Math.cos(o.a) * o.d * q * 0.35, o.y + Math.sin(o.a) * o.d * q * 0.35); ctx.lineTo(x, y); ctx.stroke(); point(x, y, o.r * (0.6 + 0.6 * q), NUIT); point(x, y, o.r * (0.6 + 0.6 * q) - 1, o.c); return true;
    });
    ctx.globalAlpha = 1;
    if (gouttes.length || trace.length || t < fin || cible && vif && t < fin + 4000) requestAnimationFrame(pas); else { boucle = false; ctx.clearRect(0, 0, innerWidth, innerHeight); } // au repos : plus une image
  }
  function viser(t) {
    if (D.querySelector("dialog[open]") && !(t && t.closest("dialog[open]"))) t = null; // hors du dialogue : inerte
    var mot = libelle(t), el = t && t.closest ? t.closest("[data-i]") : null, l = el && element(el), haut = mot && mot !== "presse" && mot !== "saisie" ? mot : "", bas = "", avantC = cible;
    saisie = mot === "saisie"; vu = l; teinter(l ? [l.c1, l.c2, l.c3] : [ROUGE, GRIS, BLANC]);
    if (l && !saisie && !t.closest("[data-copier], [data-adopter]")) { haut = l.titre; bas = CATS[l.cat].titre + " · " + fiche(l); }
    go.classList.toggle("saisie", saisie);
    if (etq.firstChild.textContent !== haut || etq.lastChild.textContent !== bas) { etq.firstChild.textContent = haut; etq.lastChild.textContent = bas; } etq.classList.toggle("visible", !!haut);
    cible = t && t.closest ? t.closest(".epreuve, .apercu, .gx-carte, .vi-vignette, .salle, .nu-serie") : null; if (cible && !avantC) { b.x = mx - 20; b.y = my - 20; b.l = b.h = 40; } tr.classList.toggle("visible", visible && !saisie && !!cible);
  }
  function cacher() { visible = false; [go, etq, tr].forEach(function (z) { z.classList.remove("visible"); }); cible = sur = null; fin = performance.now() + 400; lancer(); }
  D.addEventListener("mousemove", function (e) {
    if (!visible || Math.hypot(e.clientX - mx, e.clientY - my) > 260) { lx = e.clientX; ly = e.clientY; vx = vy = 0; trace = []; visible = true; sur = null; go.classList.add("visible"); }
    mx = e.clientX; my = e.clientY; go.style.transform = "translate(" + mx + "px," + my + "px)"; // le point ne traîne jamais
    var z = e.target.closest && e.target.closest("[data-i], [data-curseur]"), n = z && z.getAttribute("data-i") + z.getAttribute("data-curseur"); // la trame change de mot sans changer d'élément
    if (e.target !== sur || n !== iSur) { sur = e.target; iSur = n; viser(sur); }
    fin = performance.now() + 700; lancer();
  }, { passive: true });
  addEventListener("scroll", function () { if (sur) { sur = D.elementFromPoint(mx, my); viser(sur); } fin = performance.now() + 400; lancer(); }, { passive: true, capture: true });
  D.addEventListener("mouseout", function (e) { if (!e.relatedTarget) cacher(); });
  D.addEventListener("mousedown", function (e) {
    if (e.button !== 0 || !actif() || (e.target.closest && e.target.closest("input, textarea, select"))) return;
    for (var n = 8 + Math.floor(Math.random() * 7), t = performance.now(), a = Math.random() * 6, j = 0; j < n; j++) gouttes.push({ x: e.clientX, y: e.clientY, a: a + j / n * 6.2832 + (Math.random() - 0.5) * 0.5, d: 22 + Math.random() * 46, r: 2.5 + Math.random() * 5, c: lumineux(cols[j % 3]), t: t }); // 8 à 14 gouttes
    lancer();
  });
  viser(null);
  CAPS = { element: go, centre: go, cadreEl: tr, toile: cv, calque: k, trace: function () { return trace.length; }, gouttes: function () { return gouttes.length; }, couleurs: function () { return cols.slice(); }, visible: function () { return visible; }, tourne: function () { return boucle; }, ecart: function () { return ecart; },
    etiquette: function () { return etq.classList.contains("visible") ? (etq.firstChild.textContent + " " + etq.lastChild.textContent).trim() : ""; }, cadre: function () { return cible ? [b.x, b.y, b.l, b.h] : null; }, vise: function () { return vu && vu.id; } };
}
function onde(e) { // au toucher : une onde brève au point de contact
  if (e.pointerType !== "touch" || reduit()) return;
  var o = D.createElement("i"); o.className = "onde-toucher"; o.setAttribute("aria-hidden", "true"); o.style.left = e.clientX + "px"; o.style.top = e.clientY + "px";
  D.body.appendChild(o); setTimeout(function () { o.remove(); }, 600);
}

/* Ruban : la collection entière sur une seule image, 40 px par vignette (images.py) ; un seul arrêt de tabulation */
function ruban() {
  var f = D.querySelector("footer.ruban"); if (!f || !MOD.ruban || !N) return;
  var PX = 40, W = N * PX, sel = 0, l0 = TOUS[0];
  f.innerHTML = "<h2 class=\"ruban-titre\">Toute la collection sur une bande</h2><p class=\"ruban-titre\">Au clavier\xa0: Tab jusqu’à la bande, puis ← et →.</p><div class=\"ruban-piste\"><div class=\"ruban-bande\" style=\"--w:" + W + "px;--ruban:url(" + new URL(R + "_site/ruban.jpg", location.href).href + ")\"><i></i><i></i></div>" +
    "<span class=\"ruban-marque\" aria-hidden=\"true\"></span><span class=\"ruban-loupe\" aria-hidden=\"true\"></span></div><a class=\"ruban-lien\" data-voir data-i=\"0\" href=\"" + esc(lien(l0)) + "\">" + esc(l0.titre) + "</a>";
  var piste = f.querySelector(".ruban-piste"), bande = f.querySelector(".ruban-bande"), loupe = f.querySelector(".ruban-loupe"), lk = f.querySelector(".ruban-lien");
  function indice(x) { var r = bande.getBoundingClientRect(); return ((Math.floor((x - r.left) / PX) % N) + N) % N; }
  function montrer(i, x) { var s = TOUS[i], w; loupe.textContent = s.titre + " ·\xa0" + CATS[s.cat].titre; loupe.classList.add("vue"); w = loupe.offsetWidth / 2 + 6; loupe.style.setProperty("--x", Math.max(w, Math.min(piste.clientWidth - w, x)) + "px"); }
  piste.addEventListener("mousemove", function (e) { var i = indice(e.clientX); if (i !== piste._i) montrer(piste._i = i, e.clientX - piste.getBoundingClientRect().left); });
  piste.addEventListener("mouseleave", function () { piste._i = -1; loupe.classList.remove("vue"); });
  piste.addEventListener("click", function (e) { voir(TOUS[sel = indice(e.clientX)]); });
  function choisir(i) { // clavier : la bande s'arrête sur l'image choisie
    sel = (i + N) % N; var s = TOUS[sel], w = piste.clientWidth, d = w / 2 - sel * PX - PX / 2; lk.href = lien(s); lk.textContent = s.titre; lk.setAttribute("data-i", sel);
    piste.classList.add("arret"); bande.style.transform = "translateX(" + Math.round(d > 0 ? d - W : d) + "px)"; montrer(sel, w / 2);
  }
  lk.addEventListener("keydown", function (e) { if (!/^(ArrowRight|ArrowLeft|Home|End)$/.test(e.key)) return; e.preventDefault(); var p = e.shiftKey ? 10 : 1; choisir(e.key === "Home" ? 0 : e.key === "End" ? N - 1 : sel + (e.key === "ArrowRight" ? p : -p)); });
  lk.addEventListener("focus", function () { choisir(sel); });
  lk.addEventListener("blur", function () { piste.classList.remove("arret"); bande.style.transform = ""; loupe.classList.remove("vue"); });
}
/* Synchronisation entre pages et fenêtres */
addEventListener("storage", function (e) {
  if (e.key === "ambiance" || e.key === "mode" || e.key === "cameleon") { var v = window.ambianceVoulue(); window.appliquerAmbiance(v[0], v[1]); majRoue(); D.dispatchEvent(new CustomEvent("ambiance")); }
  else if (e.key === "police") appliquerPolice(indicePolice());
  else if (e.key === "figer") figer();
});

window.SITE = {
  R: R, N: N, tous: TOUS, cats: CATS, teintes: TEINTES, image: image, element: element, src: src, vue: vue, lien: lien, voir: voir, hasard: hasard, paquet: paquet, figer: figer, figees: figees, decrire: decrire, genre: genre, poids: poids, nettoyer: nettoyer, trouver: trouver, damerau1: damerau1, cousins: cousins,
  script: script, style: style, chemin: chemin, fiche: fiche, duree: duree, lumineux: lumineux, clarte: function (h) { return lumL(hexRgb(h)); }, lisible: lisible, hexRgb: hexRgb, dist2: dist2, esc: esc, sansAccent: sansAccent, couleurDe: couleurDe,
  changerAmbiance: changerAmbiance, ambianceActive: ambianceActive, themeProche: themeProche, appliquerPolice: function (i) { if (POLICES[i]) { ecrire("police", POLICES[i][0]); appliquerPolice(i); } },
  ouvrirRoue: ouvrirRoue, fermerRoue: fermerRoue, ouvrirGalaxie: function () { ouvrirGalaxie($("btn-mes-sites")); }, ouvrirConsole: ouvrirConsole, chercher: chercher,
  dialogue: dialogue, ouvrirDlg: ouvrirDlg, naviguer: naviguer, toast: toast, message: message, copier: copier, lire: lire, ecrire: ecrire,
  curseur: function () { return CAPS; }, capacites: CAP, reduit: reduit, REDUIT: REDUIT, FERMER: FERMER, MANQUE: MANQUE
};

function init() {
  if (H.hasAttribute("data-lecteur")) { try { mire(); } catch (e) { H.classList.remove("curseur-actif"); } return; } // fenêtre du lecteur : ni menus, ni barre, ni ruban
  reparerMenus();
  dock(); passage(); figer(); D.addEventListener("error", absente, true); D.querySelectorAll("[data-i] img").forEach(function (i) { if (i.complete && i.currentSrc && !i.naturalWidth) absente({ target: i }); });
  if (CALME && CALME.addEventListener) CALME.addEventListener("change", function () { figer(); });
  try { mire(); } catch (e) { H.classList.remove("curseur-actif"); console.error("site.js : curseur", e); } // le curseur du système reste
  D.addEventListener("click", surClic); D.addEventListener("keydown", surTouche); D.addEventListener("pointerdown", onde, { passive: true });
  addEventListener("load", reparerMenus); setTimeout(reparerMenus, 800);
  var oisif = window.requestIdleCallback || function (f) { return setTimeout(f, 200); };
  oisif(ruban, { timeout: 4000 }); oisif(function () { if (N) cles(); }, { timeout: 5000 }); oisif(function () { if (!roue) construireRoue(); }, { timeout: 3000 }); // roue construite d'avance : 1er clic rapide
}
if (D.readyState === "loading") D.addEventListener("DOMContentLoaded", init); else init();
})();
