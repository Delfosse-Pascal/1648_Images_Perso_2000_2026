/* La grande trame : chaque image de la collection est un point d'une seule grande image (WebGL2, une texture, un carré instancié).
   Elles recomposent une image de la collection, un mot tapé ou un fichier du visiteur, ou se rangent par dossier ou par ressemblance.
   E.trame.creer(canvas) sert aussi à l'écran de pause. Repli sans WebGL2 : les dossiers en liens. Sans _site/atlas.js : des points de couleur. */
(function () {
"use strict";
var D = document, S = window.SITE, E = window.EFFETS || {}; if (!S || !(window.MODULES || {}).trame) return;
var T = S.tous, N = T.length, CATS = S.cats, api = E.trame = { creer: creer, mode: "attente", images: 0 };

/* OKLab, pour comparer des couleurs comme l'œil */
var LIN = new Float32Array(256); for (var q = 0; q < 256; q++) LIN[q] = q / 255 <= 0.04045 ? q / 255 / 12.92 : Math.pow((q / 255 + 0.055) / 1.055, 2.4);
function lab(r, g, b, o, k) {
  r = LIN[r]; g = LIN[g]; b = LIN[b]; var l = Math.cbrt(0.4122 * r + 0.5363 * g + 0.0514 * b), m = Math.cbrt(0.2119 * r + 0.6807 * g + 0.1074 * b), s = Math.cbrt(0.0883 * r + 0.2817 * g + 0.63 * b);
  o[k] = 0.2105 * l + 0.7936 * m - 0.0041 * s; o[k + 1] = 1.978 * l - 2.4286 * m + 0.4506 * s; o[k + 2] = 0.0259 * l + 0.7828 * m - 0.8087 * s;
}
/* Quelle image va dans quelle case : rang de clarté d'abord, puis des échanges qui rapprochent les couleurs */
function repartir(cases, moy) { // cases, moy : n × (L, a, b) → image de chaque case
  var n = cases.length / 3, a = [], b = [], i, k, res = new Uint16Array(n), graine = 7;
  for (i = 0; i < n; i++) { a.push(i); b.push(i); } a.sort(function (x, y) { return cases[x * 3] - cases[y * 3] || x - y; }); b.sort(function (x, y) { return moy[x * 3] - moy[y * 3] || x - y; });
  var rang = new Uint16Array(n); a.forEach(function (c, r) { res[c] = b[r]; rang[r] = c; });
  function d(c, m) { var x = (cases[c * 3] - moy[m * 3]) * 1.6, y = cases[c * 3 + 1] - moy[m * 3 + 1], z = cases[c * 3 + 2] - moy[m * 3 + 2]; return x * x + y * y + z * z; }
  function sort() { graine = (Math.imul(graine, 1103515245) + 12345) & 0x7fffffff; return graine >>> 8; } // les bits bas se répètent vite
  for (k = 0; k < n * 70; k++) { i = sort() % n; var j = (i + 1 + sort() % 220) % n, c = rang[i], e = rang[j], mc = res[c], me = res[e]; if (d(c, me) + d(e, mc) < d(c, mc) + d(e, me)) { res[c] = me; res[e] = mc; } }
  return res;
}
(function () { var c = new Float32Array(15), i; for (i = 0; i < 5; i++) c[i * 3] = i / 5; var r = repartir(c, c); console.assert([].slice.call(r).join() === "0,1,2,3,4" && new Set(repartir(new Float32Array(30), new Float32Array(30))).size === 10, "trame.js : repartir"); })();

var VS = "#version 300 es\nprecision highp float;layout(location=0) in vec3 a;layout(location=1) in vec3 b;layout(location=2) in vec3 ca;layout(location=3) in vec3 cb;layout(location=4) in float id;" +
  "uniform vec2 res,souris;uniform float prog,temps,cols,lignes,loupe,vif,zoom;out vec2 v;out vec3 teinte;flat out vec2 cel;out float pres,eclat;" +
  "float h(float x){return fract(sin(x*12.9898)*43758.5453);}void main(){vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;float d=h(id),p=clamp(prog*1.7-d*.7,0.,1.);p=p*p*(3.-2.*p);vec3 e=mix(a,b,p);float vol=sin(p*3.14159);" +
  "e.xy+=vol*vec2(h(id+3.)-.5,h(id+9.)-.5)*res.y*.16;pres=exp(-dot(e.xy-souris,e.xy-souris)/(loupe*loupe))*vif;float racle=exp(-pow((e.x/res.x-mod(temps*.09,1.5)+.25)*9.,2.));eclat=racle;" +
  "float s=e.z*(1.+1.5*pres+.16*racle+.25*vol),z=gl_InstanceID==int(zoom)?1.:0.;s=mix(s,max(s,res.y*.062),z);vec2 w=e.xy+c*s;v=c;teinte=mix(ca,cb,p);cel=vec2(mod(id,cols),floor(id/cols));gl_Position=vec4(w.x/res.x*2.-1.,1.-w.y/res.y*2.,0.,1.);}";
var FS = "#version 300 es\nprecision highp float;in vec2 v;in vec3 teinte;flat in vec2 cel;in float pres,eclat;uniform float cols,lignes,mele,texte;uniform sampler2D atlas;out vec4 o;" +
  "void main(){float r=length(v),w=fwidth(r),d=smoothstep(1.,1.-w*1.5,r);vec4 t=vec4(0.);vec2 u=v/1.42*.5+.5;u=u*.96+.02;if(texte>.5)t=texture(atlas,(cel+vec2(u.x,u.y))/vec2(cols,lignes));if(any(greaterThan(abs(v),vec2(1.36))))t=vec4(0.);" +
  "float k=mele*(1.-min(1.,pres*1.5));vec3 disque=teinte*(1.+.35*eclat),img=mix(t.rgb/max(t.a,.001),disque,k*.62);float al=t.a*(1.-k*.30)*d;vec3 c=mix(disque,img,al);o=vec4(c*d,d);}";

var ATL = null, attenteA = null; // une texture pour toute la page
function atlas(cb) {
  if (ATL) return cb(ATL); if (attenteA) return void attenteA.push(cb); attenteA = [cb];
  function fin(a) { ATL = a; var l = attenteA; attenteA = null; l.forEach(function (f) { f(a); }); }
  S.script(S.R + "_site/atlas.js", function (ok) {
    var A = window.ATLAS; if (!ok || !A || A.n !== N) return fin({ absent: true });
    var im = new Image(); im.onload = function () { (window.createImageBitmap ? createImageBitmap(im, { premultiplyAlpha: "premultiply" }) : Promise.resolve(im)).then(function (b) { fin({ image: b, cols: A.cols, lignes: im.naturalHeight / A.cote, moy: A.moy }); }, function () { fin({ absent: true }); }); };
    im.onerror = function () { fin({ absent: true }); }; im.src = A.src;
  });
}
/* Couleur moyenne de chaque image : mesurée dans l'atlas, sinon sa couleur principale */
var MOY = null;
function moyennes() { if (MOY && MOY.sur === ATL) return MOY; MOY = new Float32Array(N * 3); MOY.rgb = new Uint8Array(N * 3); MOY.sur = ATL; T.forEach(function (l, i) { var c = ATL && ATL.moy ? S.hexRgb("#" + ATL.moy.substr(i * 6, 6)) : S.hexRgb(l.c1); MOY.rgb.set(c, i * 3); lab(c[0], c[1], c[2], MOY, i * 3); }); return MOY; }

function creer(cv) {
  var gl = null, pg, vao, tampon, tex = null, D0 = new Float32Array(N * 13), W = 0, H = 0, prog = 1, raf = 0, avant = 0, temps = 0, souris = [-9999, -9999], vif = 0, choisi = -1, vue = true, demande = null, mele = 0, meleV = 0, fini = false;
  try { gl = cv.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: "low-power" }); } catch (e) { gl = null; }
  if (!gl || !E.lumiere || !E.lumiere.programme) return null;
  var t = { images: 0, canvas: cv, cases: null, cible: "" };
  function monter() {
    pg = E.lumiere.programme(gl, VS, FS); vao = gl.createVertexArray(); gl.bindVertexArray(vao); tampon = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, tampon); gl.bufferData(gl.ARRAY_BUFFER, D0.byteLength, gl.DYNAMIC_DRAW);
    [3, 3, 3, 3, 1].reduce(function (o, n, k) { gl.enableVertexAttribArray(k); gl.vertexAttribPointer(k, n, gl.FLOAT, false, 52, o); gl.vertexAttribDivisor(k, 1); return o + n * 4; }, 0);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); tex = null; if (ATL) texture(ATL);
  }
  function texture(a) {
    if (a.absent || fini) return; tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, !window.createImageBitmap); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, a.image);
    gl.generateMipmap(gl.TEXTURE_2D); [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_MAX_LOD, 2], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]].forEach(function (x) { gl.texParameteri(gl.TEXTURE_2D, x[0], x[1]); });
  }
  try { monter(); } catch (e) { console.warn("trame.js : shader refusé", e.message); return null; }
  function taille() { var d = Math.min(window.devicePixelRatio || 1, (E.palier || 0) >= 1 ? 1 : 1.5), w = Math.max(1, Math.round(cv.clientWidth * d)), h = Math.max(1, Math.round(cv.clientHeight * d)); if (w === W && h === H) return false; cv.width = W = w; cv.height = H = h; return true; }
  function avance(i) { var x = Math.sin(i * 12.9898) * 43758.5453, d = x - Math.floor(x), p = Math.max(0, Math.min(1, prog * 1.7 - d * 0.7)); return p * p * (3 - 2 * p); }
  function figerDepart() { for (var i = 0; i < N; i++) { var o = i * 13, p = avance(i); for (var k = 0; k < 3; k++) { D0[o + k] += (D0[o + 3 + k] - D0[o + k]) * p; D0[o + 6 + k] += (D0[o + 9 + k] - D0[o + 6 + k]) * p; } } }
  function poser(places) { // places(i) → [x, y, rayon, r, g, b]
    var net = S.reduit() || !t.pose; if (t.pose) figerDepart();
    for (var i = 0; i < N; i++) { var o = i * 13, p = places[i]; D0[o + 12] = i; for (var k = 0; k < 6; k++) D0[o + (k < 3 ? 3 + k : 6 + k)] = p[k]; if (!t.pose) { D0[o] = Math.random() * W; D0[o + 1] = Math.random() * H; D0[o + 2] = 0; for (k = 0; k < 3; k++) D0[o + 6 + k] = p[3 + k]; } }
    prog = S.reduit() ? 1 : 0; t.pose = true; if (net && S.reduit()) prog = 1; gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, tampon); gl.bufferSubData(gl.ARRAY_BUFFER, 0, D0); if (S.reduit()) meleV = mele; t.stable = performance.now(); lancer();
  }
  function fini1(c) { return [c[0] / 255, c[1] / 255, c[2] / 255]; }
  /* Recomposer une source dessinable (image, canvas) ; clair : fond blanc sous la transparence */
  t.recomposer = function (src, sw, sh, opt) {
    opt = opt || {}; taille(); demande = function () { t.recomposer(src, sw, sh, opt); }; var r = Math.max(0.12, Math.min(9, sw / sh)), cols = Math.max(4, Math.round(Math.sqrt(N * r))), lig = Math.ceil(N / cols), pas = Math.min(W / cols, H / lig) * 0.985, x0 = (W - cols * pas) / 2, y0 = (H - lig * pas) / 2;
    var c = D.createElement("canvas"), x = c.getContext("2d", { willReadFrequently: true }), i; c.width = cols; c.height = lig; x.imageSmoothingQuality = "high"; x.drawImage(src, 0, 0, cols, lig);
    var p = x.getImageData(0, 0, cols, lig).data, cs = new Float32Array(N * 3), rgb = new Uint8Array(N * 3), rayon = new Float32Array(N), reste = N - cols * (lig - 1), dec = Math.floor((cols - reste) / 2), place = [];
    for (i = 0; i < N; i++) {
      var y = Math.floor(i / cols), xx = i % cols + (y === lig - 1 ? dec : 0), o = (y * cols + xx) * 4, al = p[o + 3] / 255, f = opt.clair ? 255 : 22, R = Math.round((p[o] * al + f * (1 - al))), G = Math.round(p[o + 1] * al + f * (1 - al)), B = Math.round(p[o + 2] * al + f * (1 - al));
      rgb[i * 3] = R; rgb[i * 3 + 1] = G; rgb[i * 3 + 2] = B; lab(R, G, B, cs, i * 3); rayon[i] = pas * (0.20 + 0.36 * Math.min(1, cs[i * 3] * 1.08)); place.push([x0 + (xx + 0.5) * pas, y0 + (y + 0.5) * pas]);
    }
    var res = repartir(cs, moyennes()), sortie = []; for (i = 0; i < N; i++) { var m = res[i]; sortie[m] = [place[i][0], place[i][1], rayon[i], rgb[i * 3] / 255, rgb[i * 3 + 1] / 255, rgb[i * 3 + 2] / 255]; }
    t.cases = [].slice.call(res); t.cols = cols; mele = opt.mele == null ? 0.72 : opt.mele; t.cible = opt.nom || ""; poser(sortie);
  };
  t.ecrire = function (mot, opt) { // un texte : lettres blanches ou rouges sur la toile
    var c = D.createElement("canvas"), x = c.getContext("2d"), f = '700 200px Bahnschrift, "Arial Narrow", Impact, sans-serif'; x.font = f; var w = Math.max(120, x.measureText(mot).width); c.width = w + 40; c.height = Math.max(210, (w + 40) / 7.5); x.font = f; x.textAlign = "center"; x.textBaseline = "middle"; x.fillStyle = "#1b1b1b"; x.fillRect(0, 0, c.width, c.height);
    var g = x.createLinearGradient(0, 0, c.width, 0), cs = (opt && opt.couleurs) || ["#ff5a4e", "#ffffff"]; g.addColorStop(0, cs[0]); g.addColorStop(1, cs[1]); x.fillStyle = g; x.fillText(mot, c.width / 2, c.height / 2 + 12); t.recomposer(c, c.width, c.height, { nom: mot, mele: 0.5 });
  };
  /* Rangées par dossier : un bloc par dossier, dans l'ordre de lecture */
  t.parDossier = function () {
    taille(); demande = t.parDossier; var m = moyennes(), pas = Math.sqrt(W * H / (N * 1.32)), s = [], essai;
    for (essai = 0; essai < 40; essai++) { // on serre jusqu'à ce que tout tienne
      s = []; var x = pas * 0.6, y = pas * 0.6, haut = 0, ok = true;
      CATS.forEach(function (c) { var n = c.l.length, h = Math.max(1, Math.min(Math.round(Math.sqrt(n * 0.62)), 14)), l = Math.ceil(n / h); if (x + l * pas > W && x > pas) { x = pas * 0.6; y += haut + pas * 0.75; haut = 0; } if (x + l * pas > W + 1) ok = false; c.l.forEach(function (i, k) { s[i] = [x + (Math.floor(k / h) + 0.5) * pas, y + (k % h + 0.5) * pas, pas * 0.47].concat(fini1(m.rgb.subarray(i * 3, i * 3 + 3))); }); x += l * pas + pas * 0.75; haut = Math.max(haut, h * pas); });
      if (ok && y + haut <= H) break; pas *= 0.965;
    }
    var bas = Math.max.apply(0, s.map(function (p) { return p[1]; })) + pas; s.forEach(function (p) { p[1] += Math.max(0, (H - bas) / 2); }); t.cases = T.map(function (l) { return l.i; }); mele = 0; t.cible = "dossiers"; poser(s);
  };
  t.parRessemblance = function () { // la carte des mesures ; les images trop serrées s'écartent un peu
    taille(); demande = t.parRessemblance; var m = moyennes(), r = Math.min(W, H) * 0.0165, P = T.map(function (l) { return [r * 2 + l.x * (W - 4 * r), r * 2 + l.y * (H - 4 * r)]; }), tour, i, k;
    for (tour = 0; tour < 26; tour++) { var g = {}, c = r * 2.1; P.forEach(function (p, j) { var q = Math.floor(p[0] / c) + "," + Math.floor(p[1] / c); (g[q] = g[q] || []).push(j); });
      for (i = 0; i < N; i++) { var gx = Math.floor(P[i][0] / c), gy = Math.floor(P[i][1] / c); for (var ax = -1; ax < 2; ax++) for (var ay = -1; ay < 2; ay++) { var l = g[(gx + ax) + "," + (gy + ay)]; if (l) for (k = 0; k < l.length; k++) { var j = l[k]; if (j <= i) continue; var dx = P[j][0] - P[i][0] || 0.01 * (i % 7 - 3), dy = P[j][1] - P[i][1] || 0.01 * (j % 5 - 2), d = Math.hypot(dx, dy) || 0.01, e = (c * 0.82 - d) / 2; if (e > 0) { dx *= e / d; dy *= e / d; P[i][0] -= dx; P[i][1] -= dy; P[j][0] += dx; P[j][1] += dy; } } } P[i][0] = Math.max(r, Math.min(W - r, P[i][0])); P[i][1] = Math.max(r, Math.min(H - r, P[i][1])); } }
    t.cases = T.map(function (l) { return l.i; }).sort(function (a, b) { return Math.floor(P[a][1] / (r * 3)) - Math.floor(P[b][1] / (r * 3)) || P[a][0] - P[b][0]; }); mele = 0; t.cible = "ressemblance";
    poser(P.map(function (p, i) { return [p[0], p[1], r].concat(fini1(m.rgb.subarray(i * 3, i * 3 + 3))); }));
  };
  t.centre = function (i) { var r = cv.getBoundingClientRect(), o = i * 13; return [r.left + D0[o + 3] / W * r.width, r.top + D0[o + 4] / H * r.height, D0[o + 5] / W * r.width]; };
  t.viser = function (cx, cy) { var r = cv.getBoundingClientRect(), x = (cx - r.left) / r.width * W, y = (cy - r.top) / r.height * H, b = -1, bd = 1e9; for (var i = 0; i < N; i++) { var o = i * 13, d = Math.hypot(D0[o + 3] - x, D0[o + 4] - y) - D0[o + 5]; if (d < bd) { bd = d; b = i; } } return bd < W * 0.012 ? b : -1; };
  t.pointer = function (e) { if (!e) { vif = 0; souris = [-9999, -9999]; } else { var r = cv.getBoundingClientRect(); souris = [(e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.height * H]; vif = 1; } lancer(); };
  t.montrer = function (i) { choisi = i; lancer(); };
  function dessiner(now) {
    var dt = Math.min(0.05, (now - avant) / 1000) || 0.016; avant = now; if (prog < 1) prog = Math.min(1, prog + dt / 1.7); meleV += (mele - meleV) * Math.min(1, dt * 3); if (t.vivant && !S.reduit()) temps += dt * (1 + 3 * (window.EFFETS.etat.niveau || 0));
    gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.useProgram(pg.pg); gl.bindVertexArray(vao); if (tex) gl.bindTexture(gl.TEXTURE_2D, tex);
    pg.poser({ res: [W, H], souris: souris, prog: [prog], temps: [temps], cols: [ATL && ATL.cols || 1], lignes: [ATL && ATL.lignes || 1], loupe: [H * 0.075], vif: [vif], zoom: [-1], mele: [meleV], texte: [tex ? 1 : 0] }); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, N);
    if (choisi >= 0) { var o = choisi * 52; [3, 3, 3, 3, 1].reduce(function (p, n, k) { gl.vertexAttribPointer(k, n, gl.FLOAT, false, 52, p); return p + n * 4; }, o); pg.poser({ zoom: [0], mele: [0] }); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, 1); [3, 3, 3, 3, 1].reduce(function (p, n, k) { gl.vertexAttribPointer(k, n, gl.FLOAT, false, 52, p); return p + n * 4; }, 0); } // l'image visée, au-dessus des autres
    t.images++; api.images++;
  }
  function boucle(now) { raf = 0; if (fini || !vue || D.hidden || gl.isContextLost()) return; gl.bindBuffer(gl.ARRAY_BUFFER, tampon); dessiner(now); if (prog < 1 || Math.abs(mele - meleV) > 0.01 || t.vivant && !S.reduit() && !D.querySelector("dialog[open]") && (t.pause || !D.documentElement.classList.contains("veille"))) raf = requestAnimationFrame(boucle); }
  function lancer() { if (!raf && vue && !fini) { avant = performance.now(); raf = requestAnimationFrame(boucle); } }
  t.lancer = lancer; t.vivant = true; t.tourne = function () { return !!raf; }; t.stableA = function () { return prog >= 1; };
  t.voir = function (v) { vue = v; if (v) lancer(); };
  t.detruire = function () { fini = true; cancelAnimationFrame(raf); ro.disconnect(); var x = gl.getExtension("WEBGL_lose_context"); if (x) x.loseContext(); };
  var attR = 0, ro = new ResizeObserver(function () { clearTimeout(attR); attR = setTimeout(function () { if (!fini && demande && taille()) { t.pose = false; demande(); } }, 120); }); ro.observe(cv);
  cv.addEventListener("webglcontextlost", function (e) { e.preventDefault(); cancelAnimationFrame(raf); raf = 0; });
  cv.addEventListener("webglcontextrestored", function () { if (fini) return; monter(); gl.bufferSubData(gl.ARRAY_BUFFER, 0, D0); lancer(); });
  t.pret = function (cb) { atlas(function (a) { if (fini) return; if (!tex) texture(a); cb(a); lancer(); }); };
  return t;
}
/* Une image du paquet base64, prête à être relue */
api.source = function (i, cb) { S.paquet(i, function (u) { if (!u) return cb(null); var im = new Image(); im.onload = function () { cb(im); }; im.onerror = function () { cb(null); }; im.src = u; }); };

/* ————— Sur l'accueil : la trame et ses commandes ————— */
var z = D.getElementById("trame"); if (!z) return;
function repli(raison) { api.mode = "liste"; D.documentElement.classList.add("sans-trame"); api.raison = raison; z.classList.add("repli"); z.innerHTML = '<ul class="mots">' + CATS.map(function (c) { return '<li><a class="mini" href="' + S.esc(S.lien(c)) + '">' + S.esc(c.titre) + " <small>" + c.l.length + "</small></a></li>"; }).join("") + "</ul>"; }
if (matchMedia("(forced-colors: active)").matches || (window.CAPACITES && !CAPACITES.webgl2)) return repli("WebGL2 absent ou couleurs forcées");
var RANGS = [["image", "Une image"], ["dossiers", "Par dossier"], ["ressemblance", "Par ressemblance"]];
z.innerHTML = '<div class="tr-haut filtres" role="group" aria-label="Rangement des images">' + RANGS.map(function (r, k) { return '<button type="button" class="filtre" data-r="' + r[0] + '" aria-pressed="' + !k + '">' + r[1] + "</button>"; }).join("") + '<button type="button" class="filtre" id="tr-pause" aria-pressed="false">❚❚ Arrêter</button></div>' +
  '<canvas tabindex="0" role="application" aria-label="La grande trame, ' + N.toLocaleString("fr-FR") + ' images. Flèches : passer d’une image à l’autre. Entrée : l’ouvrir." aria-describedby="tr-dit"></canvas>' +
  '<p class="tr-nom"><span></span><a class="bouton" hidden>Voir</a></p><form class="tr-bas"><label class="champ">Écrire <input id="tr-mot" type="text" maxlength="12" autocomplete="off" placeholder="un mot"></label><button type="submit" class="mini">Composer</button><button type="button" class="mini" id="tr-autre">⚄ Autre image</button><label class="mini tr-fichier">⤒ Votre image<input id="tr-fichier" type="file" accept="image/*"></label></form><p id="tr-dit" class="visuellement-cache" aria-live="polite"></p>';
var cv = z.querySelector("canvas"), nom = z.querySelector(".tr-nom span"), lien = z.querySelector(".tr-nom a"), dit = D.getElementById("tr-dit"), pause = D.getElementById("tr-pause"), t = creer(cv);
if (!t) return repli("contexte WebGL2 refusé");
api.mode = "webgl2"; api.scene = t; api.rangement = "image";
var sel = 0, vise = -1, minut = 0, choix = 0, arret = S.lire("trame") === "arretee", hist = [], BEAUX = T.filter(function (l) { var r = l.w / l.h; return /^(emoticones|fantomes|taches|ballons|lierres|ronds)$/.test(CATS[l.cat].slug) && r > 0.7 && r < 1.9 && S.dist2(l.c1, l.c2) > 6000; }).map(function (l) { return l.i; });
function nommer(mot, l) { nom.textContent = mot; lien.hidden = !l; if (l) { lien.href = S.lien(l); lien.setAttribute("data-voir", ""); lien.parentNode.setAttribute("data-i", l.i); lien.setAttribute("aria-label", "Voir l’image " + l.titre); } else lien.parentNode.removeAttribute("data-i"); }
function rangement(r) { api.rangement = r; z.querySelectorAll("[data-r]").forEach(function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-r") === r)); }); sel = 0; vise = -1; t.montrer(-1); }
function programmer() { clearTimeout(minut); if (!arret && !S.reduit() && api.rangement === "image" && !api.fixe) minut = setTimeout(function () { if (D.hidden || !api.vue || vise >= 0 || D.querySelector("dialog[open]") || z.contains(D.activeElement) || E.veille && E.veille.active) return programmer(); autre(); }, 16000); } // rien ne change pendant qu'on regarde de près
function tramer(l, fixe) {
  if (typeof l === "number") l = T[l]; clearTimeout(minut); var k = ++choix; api.source(l.i, function (im) { if (k !== choix) return; // un choix plus récent a pris la place
    if (!im) { rangement("image"); t.ecrire("Pascal"); nommer("Le mot «\xa0Pascal\xa0», avec " + N.toLocaleString("fr-FR") + " points de couleur", null); return; } // copie sans les images
    rangement("image"); api.fixe = !!fixe; api.cible = l; t.recomposer(im, im.naturalWidth, im.naturalHeight, { clair: l.clair && l.alpha, nom: l.titre }); nommer(N.toLocaleString("fr-FR") + " images forment «\xa0" + l.titre + "\xa0»", l); dit.textContent = nom.textContent; programmer();
  });
}
function autre() { var k; do k = BEAUX[Math.floor(Math.random() * BEAUX.length)]; while (api.cible && k === api.cible.i); tramer(k); }
api.tramer = tramer; api.autre = autre; api.vue = true;
api.ranger = function (r) { if (r === "image") return api.cible ? tramer(api.cible, true) : autre(); ++choix; rangement(r); clearTimeout(minut); if (r === "dossiers") { t.parDossier(); nommer("Un bloc par dossier : le plus grand en compte " + Math.max.apply(0, CATS.map(function (c) { return c.l.length; })) + "", null); } else { t.parRessemblance(); nommer("Celles qui se ressemblent sont voisines (carte de leurs couleurs et de leurs formes)", null); } dit.textContent = nom.textContent; };
api.ecrire = function (m) { ++choix; rangement("image"); api.fixe = true; clearTimeout(minut); t.ecrire(m); nommer(N.toLocaleString("fr-FR") + " images écrivent «\xa0" + m + "\xa0»", null); dit.textContent = nom.textContent; };
function fichier(f) { if (!f || !/^image\//.test(f.type)) return S.toast("Ce fichier n’est pas une image"); var im = new Image(), u = URL.createObjectURL(f), k = ++choix; clearTimeout(minut); im.onload = function () { if (!im.naturalWidth) return im.onerror(); if (k !== choix) return URL.revokeObjectURL(u); rangement("image"); api.fixe = true; clearTimeout(minut); t.recomposer(im, im.naturalWidth, im.naturalHeight, { clair: true, nom: f.name }); URL.revokeObjectURL(u); nommer("Votre image, refaite avec les nôtres. Elle n’est envoyée nulle part.", null); dit.textContent = nom.textContent; }; im.onerror = function () { URL.revokeObjectURL(u); S.toast("Le navigateur ne sait pas lire cette image"); programmer(); }; im.src = u; }
api.fichier = fichier;
z.addEventListener("click", function (e) { var b = e.target.closest("[data-r]"); if (b) api.ranger(b.getAttribute("data-r")); });
D.getElementById("tr-autre").addEventListener("click", autre);
z.querySelector("form").addEventListener("submit", function (e) { e.preventDefault(); var m = D.getElementById("tr-mot").value.trim(); if (m) api.ecrire(m); else D.getElementById("tr-mot").focus(); });
D.getElementById("tr-fichier").addEventListener("change", function () { fichier(this.files[0]); this.value = ""; });
z.addEventListener("dragover", function (e) { e.preventDefault(); z.classList.add("depose"); }); z.addEventListener("dragleave", function () { z.classList.remove("depose"); });
z.addEventListener("drop", function (e) { e.preventDefault(); z.classList.remove("depose"); fichier(e.dataTransfer.files[0]); });
function direPause() { t.vivant = !arret; pause.textContent = arret ? "▶ Relancer" : "❚❚ Arrêter"; pause.setAttribute("aria-pressed", String(arret)); pause.hidden = S.reduit(); if (arret) clearTimeout(minut); else { t.lancer(); programmer(); } }
pause.addEventListener("click", function () { arret = !arret; S.ecrire("trame", arret ? "arretee" : "vive"); direPause(); });
function choisir(k) { sel = (k + N) % N; vise = t.cases[sel]; t.montrer(vise); var l = T[vise]; cv.setAttribute("data-i", vise); nommer(l.titre, l); clearTimeout(choisir.t); choisir.t = setTimeout(function () { dit.textContent = l.titre + ", " + CATS[l.cat].titre + ", " + S.fiche(l); }, 350); }
api.aller = choisir;
cv.addEventListener("keydown", function (e) {
  if (e.key === "Enter" && vise >= 0) { e.preventDefault(); S.voir(T[vise], cv); return; }
  var c = api.rangement === "image" ? t.cols : 12, p = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: c, ArrowUp: -c, PageDown: c * 5, PageUp: -c * 5 }[e.key]; if (e.key === "Home") p = -sel; if (e.key === "End") p = N - 1 - sel; if (p == null || !t.cases) return; e.preventDefault(); choisir(vise < 0 ? sel : sel + p);
});
cv.addEventListener("pointermove", function (e) { if (e.pointerType === "touch") return; t.pointer(e); var k = t.viser(e.clientX, e.clientY); if (k === vise) return; vise = k; t.montrer(k); if (k >= 0) { cv.setAttribute("data-i", k); sel = t.cases.indexOf(k); nommer(T[k].titre, T[k]); } else cv.removeAttribute("data-i"); });
cv.addEventListener("pointerleave", function () { t.pointer(null); vise = -1; t.montrer(-1); cv.removeAttribute("data-i"); });
cv.addEventListener("click", function (e) { var k = t.viser(e.clientX, e.clientY); if (k >= 0) S.voir(T[k], cv); });
cv.addEventListener("focus", function () { if (cv.matches(":focus-visible") && t.cases && vise < 0) choisir(sel); });
D.addEventListener("click", function (e) { var b = e.target.closest && e.target.closest("[data-tramer]"); if (!b) return; var i = +b.getAttribute("data-tramer"), d = b.closest("dialog"); if (d && d.open) d.close(); tramer(i, true); z.scrollIntoView({ block: "center", behavior: S.reduit() ? "instant" : "smooth" }); });
D.addEventListener("visibilitychange", function () { t.lancer(); }); D.addEventListener("palier", function () { t.lancer(); direPause(); }); D.addEventListener("close", function () { t.lancer(); }, true);
new IntersectionObserver(function (es) { api.vue = es[0].isIntersecting; t.voir(api.vue); }, { rootMargin: "80px" }).observe(z);
direPause();
function debut() { var m = /^#trame-(\w+)$/.exec(location.hash), l = m && S.image(m[1]); t.pret(function () { if (l) { tramer(l, true); z.scrollIntoView({ block: "center", behavior: "instant" }); } else if (!choix) { var j = E.duJour ? E.duJour.indice : 0; tramer(BEAUX[j % BEAUX.length]); } }); }
if (window.requestIdleCallback) requestIdleCallback(debut, { timeout: 900 }); else setTimeout(debut, 200);
addEventListener("hashchange", function () { var m = /^#trame-(\w+)$/.exec(location.hash), l = m && S.image(m[1]); if (l) tramer(l, true); });
})();
