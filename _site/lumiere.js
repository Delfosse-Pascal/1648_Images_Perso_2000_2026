/* Entretoile : la lumière sur la toile (WebGL2). Dans #zone-mur (accueil) : des flammes tramées, dessinées par trois trames de points inclinées, une par encre ; la souris grossit les points, un clic lance une onde, une racle de lumière passe. Ailleurs : la même trame en filigrane, 16 % au plus, plus dense en bas. Repli : aurore CSS. */
(function () {
"use strict";
var D = document, H = D.documentElement, E = window.EFFETS = window.EFFETS || {}, cv = D.getElementById("lumiere");
function quand(q) { return !!(window.matchMedia && matchMedia(q).matches); }
function rien() {}
var REDUIT = quand("(prefers-reduced-motion: reduce)"), api = E.lumiere = { mode: "aurore", echelle: 1, ips: 0, couleurs: [], images: 0, fige: false, figer: rien, reprendre: rien,
  BRUIT: "float h1(vec2 q){return fract(sin(dot(q,vec2(12.9898,78.233)))*43758.5453);}float bruit(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1.,0.)),f.x),mix(h1(i+vec2(0.,1.)),h1(i+1.),f.x),f.y);}",
  programme: function (gl, vs, fs) { // rend aussi poser({ uniforme: valeurs })
    var pg = gl.createProgram(), U = {}, i, a;
    [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].forEach(function (x) { var s = gl.createShader(x[0]); gl.shaderSource(s, x[1]); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); gl.attachShader(pg, s); });
    gl.linkProgram(pg); if (!gl.getProgramParameter(pg, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pg)); gl.useProgram(pg);
    for (i = gl.getProgramParameter(pg, gl.ACTIVE_UNIFORMS); i--;) { a = gl.getActiveUniform(pg, i); U[a.name.replace("[0]", "")] = [gl.getUniformLocation(pg, a.name), "uniform" + (a.type === gl.FLOAT ? 1 : a.type - gl.FLOAT_VEC2 + 2) + "fv"]; }
    return { pg: pg, poser: function (v) { for (var n in v) if (U[n]) gl[U[n][1]](U[n][0], v[n]); } };
  } };
var peint = false; // mur-peint : le moteur dessine la toile ; sinon site.css garde un fond de nuit sous le texte clair
function aurore(raison) { peint = false; H.classList.add("lumiere-aurore"); H.classList.remove("mur-peint"); api.mode = "aurore"; api.raison = raison; }
if (!cv || !(window.MODULES || {}).lumiere) return aurore("module absent");
if (quand("(prefers-contrast: more)") || quand("(forced-colors: active)")) return aurore("contraste renforcé");
if (window.CAPACITES && CAPACITES.webgl2 === false) return aurore("WebGL2 absent");

var VS = "#version 300 es\nvoid main(){gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0.,1.);}";
var FS = "#version 300 es\nprecision highp float;uniform vec2 res,ptr;uniform float temps,haut,ech;uniform vec3 clic,fond,c1,c2,c3;uniform vec4 zone,toile;out vec4 o;" + api.BRUIT + [
"const vec3 NUIT=vec3(.067);",
"float fbm2(vec2 p){return .6*bruit(p)+.3*bruit(p*2.1+3.)+.1*bruit(p*4.3);}",
"float lum(vec3 c){return dot(pow(max(c,0.),vec3(2.2)),vec3(.2126,.7152,.0722));}",
"float rect(vec2 p,vec4 r){vec2 d=abs(p-r.xy-r.zw*.5)-r.zw*.5;return length(max(d,0.))+min(max(d.x,d.y),0.);}",
// le feu : un champ de bruit qui monte et s'effile
"float feu(vec2 p,float t){float n=fbm2(vec2(p.x*2.6+.35*bruit(p*3.+t*.2),p.y*1.7-t*.32)),m=fbm2(p*vec2(5.,3.1)-vec2(0.,t*.55));return n*.68+m*.42;}",
// une trame : grille tournée de a degrés, pas s ; le point grossit avec la quantité d'encre
"float trame(vec2 px,float a,float s,float q){float c=cos(a),z=sin(a);vec2 u=mat2(c,-z,z,c)*px/s,g=fract(u)-.5;float r=sqrt(clamp(q,0.,1.))*.62;return smoothstep(r+.8/s,r-.8/s,length(g))*step(.004,q);}",
"void main(){vec2 px=vec2(gl_FragCoord.x,res.y-gl_FragCoord.y);float t=temps,s=min(res.x,res.y);vec2 dp=(px-ptr)/s;float pr=ptr.x>0.?exp(-dot(dp,dp)*20.):0.;",
"float r=clic.z<1.?length(px-clic.xy)/s:9.,onde=clic.z<1.?exp(-pow((r-clic.z*.55)*20.,2.))*(1.-clic.z)+.3*exp(-r*8.)*pow(1.-clic.z,3.):0.;", // l'onde du clic s'écarte en rond
"vec2 a=px-zone.xy;",
"float pas=11.*ech,rx=mod(t*.075,1.35)-.18,ra=exp(-abs((px.x+(px.y-res.y*.5)*.18)/res.x-rx)*22.);",
"if(zone.w>0.&&a.x>=0.&&a.y>=0.&&a.x<zone.z&&a.y<zone.w){",
  "vec2 q=a/zone.w;float h=1.-q.y,sou=clamp(pr*.55+onde*.8,0.,1.);",
  // là où l'on lit, l'encre est plafonnée ; elle monte seulement du côté de la trame où il n'y a pas de texte
  "float cote=sign(toile.x+toile.z*.5-zone.x-zone.z*.5),loin=abs(toile.x+toile.z*.5-zone.x-zone.z*.5)/zone.z,bord=cote>0.?px.x-toile.x:toile.x+toile.z-px.x,libre=loin>.06?smoothstep(-52.*ech,60.*ech,bord):smoothstep(22.*ech,0.,rect(px,toile));",
  "vec3 c=NUIT;for(int i=0;i<3;i++){float k=float(i),an=.2618+k*.5236,f=feu(vec2(q.x+k*.021+ra*.02,q.y+k*3.7),t),e=smoothstep(.34+.42*h-k*.03,1.02,f+.30*(1.-h)*(1.-h)+.32*sou+.22*ra);float d=trame(px+vec2(k*3.-3.,0.)*ech*(1.+3.*sou),an,pas,e*(i==2?.42:.85));vec3 en=i==0?c1:i==1?c2:c3;c=mix(c,en*(.62+.5*e+.5*ra),d);}",
  "float cap=mix(.038,.30,libre*libre),l;c=mix(mix(c,NUIT,.35),c,libre);l=lum(c);",
  "if(l>cap)c*=pow(cap/l,1./2.2);o=vec4(clamp(c,0.,1.),1.);return;}",
"float y=px.y/res.y,f=feu(vec2(px.x/res.y*.8,y+haut/res.y*.25),t),e=smoothstep(.42,1.05,f+.42*y*y-.10)+.55*pr+.6*onde+.25*ra;",
"float d1=trame(px+vec2(0.,haut*.12),.2618,pas*1.35,e*.7),d2=trame(px+vec2(0.,haut*.12)+pas*.3,.7854,pas*1.35,(e-.18)*.6);",
"vec3 m=mix(c1,mix(c2,c3,.5),d2*(1.-d1));",
"o=vec4(mix(fond,m,.16*clamp(max(d1,d2)*(.30+.9*e),0.,1.)),1.);}"].join("\n");

var gl = null, u;
try { gl = cv.getContext("webgl2", { alpha: false, antialias: false, depth: false, powerPreference: "low-power" }); } catch (e) { gl = null; }
if (!gl) return aurore("contexte WebGL2 refusé");
function allumer() { u = api.programme(gl, VS, FS); api.mode = "webgl2"; H.classList.remove("lumiere-aurore"); }
try { allumer(); } catch (e) { console.warn("lumiere.js : shader refusé", e.message); return aurore("shader refusé"); }
var dbg = gl.getExtension("WEBGL_debug_renderer_info"); api.rendu = dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : "";

function rgb(h) { h = String(h || "#000000").trim(); return h.charAt(0) === "#" ? [1, 3, 5].map(function (j) { return parseInt(h.substr(j, 2), 16) / 255; }) : (h.match(/[\d.]+/g) || [0, 0, 0]).slice(0, 3).map(function (v) { return v / 255; }); }
function vers(a, b, v) { a.forEach(function (x, i) { a[i] += (b[i] - x) * v; }); }
var c1 = [0.88, 0.02, 0], c2 = [0.54, 0.54, 0.54], c3 = [1, 1, 1], fond = [0.067, 0.067, 0.067], ptr = [-999, -999], ptrV = [-999, -999], clic = [-999, -999], tClic = 0;
var t0 = performance.now(), tFige = REDUIT ? 12 : null, raf = 0, dernier = 0, visible = true, echelle = 1, W = 0, Hh = 0, L = innerWidth, mesures = [];
function lireFond() { fond = rgb(getComputedStyle(H).getPropertyValue("--fond")); }
function taille() {
  var dpr = Math.min(window.devicePixelRatio || 1, 1.5) * echelle; L = cv.clientWidth || innerWidth; W = Math.max(1, Math.round(L * dpr)); Hh = Math.max(1, Math.round(innerHeight * dpr));
  if (cv.width !== W || cv.height !== Hh) { cv.width = W; cv.height = Hh; } api.echelle = echelle;
}
function peindre() { if (api.mode === "webgl2") image(performance.now()); }
function palier() {
  var p = E.palier || 0; echelle = p >= 2 ? 0.5 : p === 1 ? 0.75 : 1; taille(); if (api.perdu) return;
  if (p >= 3) { peindre(); aurore("garde-fou P3"); } else if (api.raison === "garde-fou P3") { api.raison = ""; H.classList.remove("lumiere-aurore"); api.mode = "webgl2"; demarrer(); }
  if (!raf) peindre();
}
function image(now) {
  var et = E.etat, fixe = tFige != null, t = fixe ? tFige : (now - t0) / 1000 + 12, dt = Math.min(0.1, (now - (dernier || now)) / 1000), k = api.images;
  if (et) {
    if (!fixe && et.niveau) t0 -= dt * 2200 * et.niveau; // la musique presse le temps : les flammes montent plus vite
    var cs = api.couleurs = et.couleurs(), lisse = fixe || !k ? 1 : Math.min(1, dt * 6); // fondu d'environ 500 ms
    vers(c1, rgb(cs[0]), lisse); vers(c2, rgb(cs[1]), lisse); vers(c3, rgb(cs[2] || cs[0]), lisse);
  }
  if (!REDUIT) vers(ptrV, ptr, 0.15);
  var sx = W / L, sy = Hh / innerHeight;
  var z = D.getElementById("zone-mur"), r = z && z.getBoundingClientRect(), vu = r && r.bottom > 0 && r.top < innerHeight && r.width, tl = vu && D.getElementById("zone-toile"), b = tl ? tl.getBoundingClientRect() : r;
  function boite(x) { return [x.left * sx, x.top * sy, x.width * sx, x.height * sy]; }
  gl.viewport(0, 0, W, Hh);
  u.poser({ res: [W, Hh], temps: [t], ptr: [ptrV[0] * sx, ptrV[1] * sy], clic: [clic[0] * sx, clic[1] * sy, fixe || !tClic ? 9 : (now - tClic) / 1100],
    fond: fond, c1: c1, c2: c2, c3: c3, zone: vu ? boite(r) : [0, 0, 0, 0], toile: vu ? boite(b) : [0, 0, 0, 0], haut: [scrollY * sy], ech: [sx] });
  gl.drawArrays(gl.TRIANGLES, 0, 3); if (!api.images++ || !peint) { peint = true; H.classList.add("mur-peint"); } dernier = now;
}
function boucle(now) {
  raf = 0; if (D.hidden || !visible || api.mode !== "webgl2") return;
  image(now); mesures.push(now); while (now - mesures[0] > 1000) mesures.shift(); api.ips = mesures.length;
  raf = requestAnimationFrame(boucle);
}
function demarrer() { if (!raf && !api.fige && !REDUIT && api.mode === "webgl2") raf = requestAnimationFrame(boucle); }
function arreter() { cancelAnimationFrame(raf); raf = 0; }

D.addEventListener("palier", palier);
addEventListener("resize", function () { taille(); if (!raf) peindre(); });
D.addEventListener("pointermove", function (e) { ptr = [e.clientX, e.clientY]; }, { passive: true });
D.addEventListener("pointerdown", function (e) { clic = [e.clientX, e.clientY]; tClic = performance.now(); }, { passive: true });
D.addEventListener("ambiance", function () { var fin = performance.now() + 700; (function f() { lireFond(); if (!raf) peindre(); if (performance.now() < fin) requestAnimationFrame(f); })(); }); // --fond glisse en 500 ms
D.addEventListener("visibilitychange", demarrer);
new IntersectionObserver(function (es) { visible = es[0].isIntersecting; demarrer(); }).observe(cv);
cv.addEventListener("webglcontextlost", function (e) { e.preventDefault(); arreter(); aurore("contexte perdu"); api.perdu = true; });
cv.addEventListener("webglcontextrestored", function () { try { allumer(); api.perdu = false; palier(); demarrer(); } catch (e) { aurore("restauration impossible"); } });
api.figer = function (t) { api.fige = true; tFige = t; arreter(); peindre(); };
api.reprendre = function () { api.fige = false; tFige = null; demarrer(); };
api.perdre = function () { var x = gl.getExtension("WEBGL_lose_context"); if (x) { x.loseContext(); api.retrouver = function () { x.restoreContext(); }; } };

lireFond(); palier();
// mouvement réduit : image figée, repeinte au défilement, au changement de thème et quand on marche
addEventListener("scroll", function () { if (REDUIT) peindre(); }, { passive: true });
if (window.matchMedia) matchMedia("(prefers-reduced-motion: reduce)").addEventListener("change", function (e) { REDUIT = e.matches; if (REDUIT) api.figer(12); else api.reprendre(); }); // préférence changée page ouverte
if (REDUIT) { api.fige = true; setTimeout(function () { lireFond(); peindre(); }, 300); } else demarrer();
})();
