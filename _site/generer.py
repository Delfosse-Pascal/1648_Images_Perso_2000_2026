# -*- coding: utf-8 -*-
r"""Entretoile : générateur du site de 1648_Images_Perso_2000_2026. Thème Galerie.

Relance (depuis n'importe où) :  python _site\generer.py            (tout, inscription comprise)
                                  python _site\generer.py --sans-inscription
Lit   : toutes les images du dossier (images.py les mesure, et garde le résultat dans cache/). Aucun original n'est modifié.
Écrit : index.html, pages/*.html (une galerie de 50 images par page et par dossier, la presse, le numéroteur, la salle d'écoute),
        _site/musique.html, spectres/*.js, ambiances.js, donnees.js, site.json, README.md, puis contrôle le contraste (échec = code de sortie 1) et inscrit le site.
Une image ajoutée dans un dossier apparaît partout à la génération suivante.
"""
import bisect
import datetime
import html
import json
import math
import os
import re
import subprocess
import sys
import unicodedata
from urllib.parse import quote

import numpy as np
from PIL import Image

try:
    sys.stdout.reconfigure(encoding="utf-8")
except Exception:
    pass

SITE = os.path.dirname(os.path.abspath(__file__))
RACINE = os.path.dirname(SITE)


def trouver_bureau():
    """Dossier qui contient la bibliothèque des sites : le Bureau, un cran au-dessus du site, plus haut pendant un essai."""
    d = os.path.dirname(RACINE)
    while not os.path.isdir(os.path.join(d, "11111111", "_Bibliotheque_Sites")):
        if os.path.dirname(d) == d:
            return os.path.dirname(RACINE)
        d = os.path.dirname(d)
    return d


BUREAU = trouver_bureau()
MONTEE = os.path.relpath(BUREAU, RACINE).replace("\\", "/") + "/"   # de la racine du site au Bureau
BIBLIO = os.path.join(BUREAU, "11111111", "_Bibliotheque_Sites")
PAGES = os.path.join(RACINE, "pages")
ID = "1648_Images_Perso_2000_2026"
AUJOURDHUI = datetime.date.today().isoformat()
PALETTE = "galerie"   # réponse de l'utilisateur : thème 10
NUIT, BLANC, FLAMME, SOIR, GRIS = "#111111", "#ffffff", "#ff7a6e", "#1d1d1d", "#c9c9c9"   # couleurs fixes de l'univers
PAR_PAGE = 50   # images par page de galerie ; même valeur dans site.js

sys.path.insert(0, SITE)
import images  # noqa: E402  (mesures, vignettes, atlas, paquets)
import medias  # noqa: E402  (mesures des musiques : durée, onde, spectre)
import themes  # noqa: E402  (les 36 thèmes du catalogue)
from couleurs import chroma, dist, hexa, hls, hx, lum, mix, oklab, oklch_rgb, ratio, vers_hls  # noqa: E402

MODULES = {k: True for k in "galaxie curseur dock roue inondation lumiere aurore revelations decodage barre console allumage veille mur carte ruban du_jour garde_fou spectacle sons trame presse numeros visionneuse musique spectre onde".split()}
MODULES.update({k: False for k in "camera narration atelier capteurs ia_locale hud inclinaison synesthesie".split()})
NB_GRAINES = 8
PAUSE = {"accueil": 75, "pages": 180}   # secondes sans action avant l'écran de pause ; plus long là où on lit


# ------------------------------------------------------------------------------------------------ nombres et mots
assert abs(ratio((255, 255, 255), (0, 0, 0)) - 21) < 1e-6 and hexa(hx("#13547a")) == "#13547a"
assert dist(oklch_rgb(0.7, 0.1, 140), oklch_rgb(0.7, 0.1, 140)) == 0 and hexa(oklch_rgb(1, 0, 0)) == "#ffffff"


def nombre(x, d=1):
    x = math.floor(x * 10 + 0.5) / 10 if d == 1 else x   # 6,25 donne 6,3, comme S.cadence
    s = f"{x:,.{d}f}".replace(",", "\u202f").replace(".", ",")
    return s[:-2] if d == 1 and s.endswith(",0") else s

def duree_fr(s):
    """Même règle que S.duree : arrondi avant découpe, jamais « 0,0 s »."""
    if s < 9.95:
        return f"{nombre(max(1, math.floor(s * 10 + 0.5)) / 10)}\u00a0s"
    s = math.floor(s + 0.5)
    if s < 60:
        return f"{s}\u00a0s"
    if s < 3600:
        return f"{s // 60}\u00a0min\u00a0{s % 60:02d}\u00a0s"
    return f"{s // 3600}\u00a0h\u00a0{s % 3600 // 60:02d}\u00a0min"


assert duree_fr(4.24) == "4,2\u00a0s" and duree_fr(0.01) == "0,1\u00a0s" and duree_fr(59.7) == "1\u00a0min\u00a000\u00a0s" and nombre(1771, 0) == "1\u202f771"


def poids_fr(o):
    """Même règle que S.poids."""
    return f"{nombre(o / 1e6)}\u00a0Mo" if o >= 999.5e3 else f"{nombre(math.floor(o / 1e3 + 0.5), 0)}\u00a0Ko" if o >= 1e3 else f"{o}\u00a0octets"


assert poids_fr(1659704) == "1,7\u00a0Mo" and poids_fr(116405) == "116\u00a0Ko" and poids_fr(640) == "640\u00a0octets"


# ------------------------------------------------------------------------------------------------ les dossiers
# dossier exact : (adresse, phrase vraie pour qui regarde, mots de recherche en plus)
DOSSIERS = {
    "": ("racine", "Une vidéo de six secondes : un cadre de fleurs roses sur fond noir.", "vidéo fond page fleurs cadre"),
    "50_Boutons_Numeroter": ("boutons-numerotes", "Des rubans « Page 01 » à « Page 50 », pour passer d’une page à l’autre.", "bouton ruban page numéro navigation"),
    "60_Ballon_NUMEROTER": ("ballons", "Des bulles de bande dessinée vides, prêtes à recevoir un numéro.", "bulle ballon bande dessinée"),
    "64_Tache_Colorer": ("taches", "La même éclaboussure de peinture en 64 versions, unies ou à motifs.", "tache peinture éclaboussure couleur splash"),
    "98_ Bouton_Non_Numeroster": ("boutons-vides", "Les mêmes rubans jaunes que les boutons de page, sans numéro.", "bouton ruban vide jaune"),
    "400_Bouton_Melanger": ("boutons-melanges", "Des boutons brillants de toutes les couleurs, comme on en mettait sur les sites des années 2000.", "bouton pilule gel brillant web"),
    "Bannieres_Les_Toiles_De_Pascal": ("bannieres", "Les bannières du site Les toiles de Pascal, dont sept animées.", "bannière entête site peinture tableau"),
    "Emoticon": ("emoticones", "Dix familles de petits visages, chacune dans son dossier.", "smiley émoticône visage humeur"),
    "Entete_De_Site": ("entetes", "Des hauts de page : tubes de couleur, pinceaux, tableaux abstraits.", "entête bandeau pinceau tube peinture abstrait"),
    "Fantome": ("fantomes", "Vingt petits fantômes bruns\u00a0: tristes, rieurs, déguisés.", "fantôme personnage"),
    "Image_En_Rond": ("ronds", "Des peintures et des photos découpées en rond.", "rond cercle peinture médaillon"),
    "Lettrage_Numeroter": ("chiffres", "Des chiffres décorés, de 0 à 9. Beaucoup bougent.", "chiffre nombre numéro lettre alphabet"),
    "Logo_Les_Toiles_De_Pascal": ("logos", "Les logos du site Les toiles de Pascal, fixes et animés.", "logo prénom pascal enseigne"),
    "Logoban": ("logoban", "Un fourre-tout\u00a0: essais de logos, bannières, boutons, têtes de mort en feu et loups dessinés.", "logo bannière loup parchemin essai"),
    "Rond_Lierres": ("lierres", "Des cercles fins, décorés de feuilles et de petites branches.", "lierre feuille couronne cercle plante"),
    "Smiles": ("smileys", "Des smileys de forum, souvent avec une pancarte, et seize boutons de menu.", "smiley sourire forum pancarte bienvenue"),
}
# séries complètes de chiffres (vérifiées à l'œil) : nom du fichier, premier numéro, chiffre porté par chaque fichier dans l'ordre
SERIES = [("alpha_{:03d}", 33, "0123456789"), ("papa ({})", 1, "0123456789"), ("prpr ({})", 1, "0123456789"), ("pdpdp ({})", 1, "9012345678"), ("pepep ({})", 1, "9012345678"), ("pipi ({})", 1, "9012345678"),
          ("popo ({})", 1, "9534867210"), ("pspsp ({})", 1, "9807253146"), ("ptpt ({})", 1, "6083149752"), ("pypy ({})", 1, "0417583962"), ("pqpq ({})", 1, "901.2345678"), ("pupu ({})", 1, ".0123456789"), ("pzpz ({})", 1, "1234567890")]
NOMS_SERIES = {"alpha": "Wagons", "papa": "Vitrail", "prpr": "Or", "pdpdp": "Sang", "pepep": "Pois", "pipi": "Fleurs", "popo": "Vert", "pspsp": "Ampoules", "ptpt": "Neige", "pypy": "Cornemuse", "pqpq": "Éclats", "pupu": "Yeux", "pzpz": "Planches"}   # ce qu'on y voit


def lire_collection():
    """→ images dans l'ordre des pages (mesures + rang), dossiers, autres fichiers."""
    M, autres = images.mesures()
    noms = [d for d in DOSSIERS if any(m["dos"] == d for m in M)]
    inconnus = sorted({m["dos"] for m in M} - set(DOSSIERS))
    assert not inconnus, f"dossier sans phrase dans DOSSIERS : {inconnus}"
    cats = [{"k": k, "nom": d or "Vidéo de fond", "dossier": d, "slug": DOSSIERS[d][0], "phrase": DOSSIERS[d][1], "mots": DOSSIERS[d][2], "l": []} for k, d in enumerate(noms)]
    for i, m in enumerate(M):
        c = cats[noms.index(m["dos"])]
        fic = os.path.basename(m["rel"])
        m.update(i=i, cat=c["k"], fic=fic, titre=os.path.splitext(fic)[0], ext=os.path.splitext(fic)[1][1:].upper(), video=fic.lower().endswith(images.VIDEOS), rang=len(c["l"]))
        c["l"].append(m)
    assert sum(len(c["l"]) for c in cats) == len(M)
    return M, cats, autres


def lire_musiques(M):
    """Les morceaux du dossier musique, du plus long au plus court ; chacun a pour étiquette une peinture de Image_En_Rond."""
    src, an = medias.recenser(), medias.lire_json("analyses.json", {})
    if set(src) != set(an):
        subprocess.run([sys.executable, os.path.join(SITE, "medias.py")], check=True)
        an = medias.lire_json("analyses.json", {})
    l = sorted(({"id": k, "titre": os.path.splitext(os.path.basename(s["rel"]))[0], "rel": s["rel"], "poids": s["poids"], "clip": s["rel"].lower().endswith(".mp4"), **an[k]} for k, s in src.items() if k in an), key=lambda m: -m["duree"])
    ronds = sorted((m for m in M if m["dos"] == "Image_En_Rond" and m["w"] == m["h"] >= 700), key=lambda m: -sum(chroma(hx(c)) for c in m["c"]))   # les peintures rondes et assez grandes, les plus vives d'abord, pas les petits portraits
    for k, m in enumerate(l):
        m["rond"] = ronds[k % len(ronds)]
        m["c"] = m["rond"]["c"]
    return l


def mmss(s):
    """Même règle que S.mmss."""
    s = math.floor(s + 0.5)
    return (f"{s // 3600}:{s % 3600 // 60:02d}" if s >= 3600 else str(s // 60)) + f":{s % 60:02d}"


assert mmss(4596) == "1:16:36" and mmss(61.6) == "1:02"


def chiffres(M):
    nom = {m["titre"]: m["i"] for m in M if m["dos"] == "Lettrage_Numeroter"}
    res = []
    for motif, debut, ordre in SERIES:
        l = [None] * 10
        for k, c in enumerate(ordre):
            if c != ".":
                l[int(c)] = nom[motif.format(debut + k)]
        assert None not in l and len(set(l)) == 10, motif
        res.append([NOMS_SERIES[re.sub(r"[ _].*", "", motif)], l])
    return res


ADJ = ["rouge", "orange", "jaune", "verte", "turquoise", "bleue", "violette", "rose", "brune", "noire", "grise", "blanche"]


def decrire(m):
    """Même texte que decrire() de site.js."""
    return ("Vidéo" if m["video"] else f"Image animée de {m['n']}\u00a0vues" if m["n"] > 1 else "Image fixe") + (" à fond transparent" if m["alpha"] else "") + f", surtout {ADJ[m['teinte']]}, {m['w']}\u00a0×\u00a0{m['h']}\u00a0px."


# ------------------------------------------------------------------------------------------------ ambiances (thèmes)
AURORE = 0.16    # voile du moteur de lumière / de l'aurore au fond de page
VERRE = 0.12     # transparence des panneaux de verre


def lum_np(rgb):
    v = rgb / 255
    v = np.where(v <= 0.04045, v / 12.92, ((v + 0.055) / 1.055) ** 2.4)
    return v @ np.array([0.2126, 0.7152, 0.0722])


def lums(fonds, T=None):
    """Luminances triées (dédoublonnées) des fonds fixes + des voiles de lumière et de verre teintés par chaque couleur de T."""
    L = [lum(f) for f in fonds]
    if T is not None:
        f, c = np.array(fonds[0], float), np.array(fonds[1], float)
        L += lum_np(f * (1 - AURORE) + T * AURORE).tolist() + lum_np(c * (1 - VERRE) + T * VERRE).tolist()
    return sorted(set(round(x, 7) for x in L))


def pire(c, L):
    """Ratio minimal de c contre une liste triée de luminances de fond (le pire fond est celui de luminance la plus proche)."""
    lc = lum(c)
    i = bisect.bisect(L, lc)
    return min((max(lc, l) + 0.05) / (min(lc, l) + 0.05) for l in L[max(0, i - 1):i + 1])


def ajuster(c, L, cible, sens):
    h, l, s = vers_hls(c)
    for _ in range(120):
        col = hls(h, l, s)
        if pire(col, L) >= cible:
            return col
        l = min(1.0, max(0.0, l + 0.01 * sens))
    col = (255, 255, 255) if sens > 0 else (0, 0, 0)
    assert pire(col, L) >= cible, (hexa(c), cible)
    return col


def ambiance(cs, T, fond_nuit=None, fond_jour=None):
    """Six couleurs par mode. La teinte des fonds vient de la couleur la plus saturée ; les accents sont celles qui le restent après ajustement."""
    h0, _, s0 = vers_hls(max(cs, key=chroma))
    res = {}
    for mode in ("jour", "nuit"):
        if mode == "nuit":   # la nuit (fond imposé par une palette : son « fond nuit »)
            fond, carte_, sens = hls(h0, 0.065, min(s0, 0.55)), hls(h0, 0.12, min(s0, 0.45)), +1
            if fond_nuit:
                fond = hx(fond_nuit)
                carte_ = mix(mix(fond, (255, 255, 255), 0.06), max(cs, key=chroma), 0.08)
            texte0, bord0 = hls(h0, 0.93, 0.35), hls(h0, 0.5, 0.3)
        else:                # le jour
            fond, carte_, sens = hls(h0, 0.95, min(s0, 0.55)), hls(h0, 0.985, 0.5), -1
            if fond_jour:
                fond = hx(fond_jour)
                carte_ = mix(fond, (255, 255, 255), 0.6)
            texte0, bord0 = hls(h0, 0.13, 0.5), hls(h0, 0.5, 0.3)
        L = lums([fond, carte_], T)
        texte = ajuster(texte0, L, 7.0, sens)
        k = max(range(len(cs)), key=lambda k: chroma(ajuster(cs[k], L, 4.8, sens)))
        a1 = ajuster(cs[k], L, 4.8, sens)
        a2 = max((ajuster(c, L, 3.3, sens) for j, c in enumerate(cs) if j != k), key=chroma)
        Lb = lums([fond, carte_])
        bord = ajuster(bord0, Lb, 3.0, sens)
        res[mode] = [hexa(x) for x in (fond, carte_, texte, a1, a2, bord)]
        res[mode + "_min"] = {"texte": pire(texte, L), "accent1": pire(a1, L), "accent2": pire(a2, L),
                              "bordure": pire(bord, Lb), "fond/accent1": ratio(fond, a1)}
    return res


def graines(M):
    """NB_GRAINES thèmes pris dans les images : les plus éloignés les uns des autres (OKLab), rangés par teinte."""
    vus, V = set(), []
    for m in M:   # deux couleurs franches et différentes
        if chroma(hx(m["c"][0])) > 0.11 and dist(hx(m["c"][0]), hx(m["c"][1])) > 0.12 and tuple(m["c"][:2]) not in vus:
            vus.add(tuple(m["c"][:2]))
            V.append(m)
    L = np.array([[*oklab(hx(m["c"][0])), *(0.5 * np.array(oklab(hx(m["c"][1]))))] for m in V])
    pris = [max(range(len(V)), key=lambda k: chroma(hx(V[k]["c"][0])))]
    while len(pris) < NB_GRAINES:
        pris.append(max(range(len(V)), key=lambda k: min(np.linalg.norm(L[k] - L[p]) for p in pris)))
    pris.sort(key=lambda k: math.atan2(L[k][2], L[k][1]))
    return {"image-" + V[k]["id"]: {"n": V[k]["titre"], "g": V[k]["c"][:2]} for k in pris}


def palettes(T):
    return {slug: {"n": nom, "g": cs, "a": ambiance([hx(c) for c in cs], T, fn, fj), "p": 1, "f": themes.famille(n)} for n, slug, nom, cs, fn, fj in themes.roue()}


# ------------------------------------------------------------------------------------------------ HTML commun
E = html.escape
EXT = """<link rel="canonical" href="https://filedn.eu/llN3kr5vmyEBPIWCwFj3O6h/">
<link rel="icon" href="https://filedn.eu/llN3kr5vmyEBPIWCwFj3O6h/Site_Web/favicondepascal.png" type="image/png">
<link rel="icon" href="https://filedn.eu/llN3kr5vmyEBPIWCwFj3O6h/Site_Web/favicondepascal.ico" type="image/x-icon">
<link rel="stylesheet" href="https://filedn.eu/llN3kr5vmyEBPIWCwFj3O6h/Site_Web/style.css">
<link rel="stylesheet" href="https://filedn.eu/llN3kr5vmyEBPIWCwFj3O6h/Site_Web/basedusite.css">
<script src="https://filedn.eu/llN3kr5vmyEBPIWCwFj3O6h/Site_Web/script.js" defer></script>
<script src="https://filedn.eu/llN3kr5vmyEBPIWCwFj3O6h/Site_Web/menu.js" defer></script>"""
SOCIAL = """<nav class="social-menu" aria-label="Réseaux sociaux">
  <ul>
    <li><a href="https://fr.pinterest.com/pascal509/mes-tableaux-tous-genre/" target="_blank" rel="noopener">Pinterest</a></li>
    <li><a href="https://www.flickr.com/photos/delfossepascal" target="_blank" rel="noopener">Flickr</a></li>
    <li><a href="https://www.tumblr.com/lestoilesdepascal" target="_blank" rel="noopener">Tumblr</a></li>
    <li><a href="https://x.com/PascalDelfossee" target="_blank" rel="noopener">X</a></li>
    <li><a href="https://www.youtube.com/c/DelfossePascal" target="_blank" rel="noopener">YouTube</a></li>
  </ul>
</nav>"""

def bouton_dock(ident, glyphe, lib, extra=""):
    return (f'<button id="{ident}" class="dock-btn" type="button"{extra}><span class="dock-ico" aria-hidden="true">'
            f'<span class="glyphe">{glyphe}</span></span><span class="dock-lib">{lib}</span></button>')

def dock(R):
    """Barre de commandes fixée en haut ; ordre imposé (prompt §8-D) : Accueil, Police, Thèmes, Musique, puis Console, Hasard, Spectacle."""
    b = [f'<a id="btn-accueil" class="dock-btn" href="{R}index.html" aria-label="Accueil"><span class="dock-ico" aria-hidden="true"><span class="glyphe">⌂</span></span><span class="dock-lib">Accueil</span></a>',
         '<button id="btn-police" class="dock-btn" type="button" aria-label="Calligraphie\u00a0: changer de police"><span class="dock-ico" aria-hidden="true"><span class="glyphe glyphe-police">Aa</span></span><span class="dock-lib">Calligraphie</span></button>',
         bouton_dock("btn-ambiances", "◐", "Thèmes", ' aria-haspopup="dialog" aria-expanded="false" aria-label="Thèmes : ouvrir la roue des thèmes"'),
         '<button id="btn-musique" class="dock-btn" type="button" aria-label="Musique : ouvrir le lecteur en fenêtre"><span class="dock-ico" aria-hidden="true"><i class="eq"><b></b><b></b><b></b></i><span class="glyphe">♫</span></span><span class="dock-lib">Musique</span></button>',
         bouton_dock("btn-console", "⌘", "Console", ' aria-haspopup="dialog" aria-expanded="false" aria-label="Console de bord (Ctrl+K)" aria-keyshortcuts="Control+K /"'),
         bouton_dock("btn-hasard", "⚄", "Hasard", ' aria-label="Une image au hasard"'),
         bouton_dock("btn-spectacle", "✺", "Spectacle", ' aria-haspopup="dialog" aria-label="Spectacle : les images en plein écran"')]
    return '<div class="dock" role="toolbar" aria-label="Outils du site">\n  ' + "\n  ".join(b) + "\n</div>"


def page(titre, desc, R, corps, attrs="", classe="", modules=(), feuilles=(), lecteur=False):
    B = ("../" if R else "") + MONTEE
    corps = re.sub(r" ([:;?!»%])(?=[\s<.,\"])", "\u00a0\\1", corps).replace("« ", "«\u00a0").replace(" · ", " ·\u00a0")   # jamais de signe orphelin en bout de ligne
    css = f'\n<link rel="stylesheet" href="{R}_site/pieces.css">'
    css += "".join(f"\n<link rel=\"stylesheet\" href=\"{R}_site/{m}.css\">" for m in (*feuilles, *modules))
    tete = f"""<!DOCTYPE html>
<html lang="fr" data-racine="{R}" data-bureau="{B}"{attrs}{" data-lecteur" if lecteur else ""}>
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{E(titre)}</title>
<meta name="description" content="{E(desc)}">
{"" if lecteur else EXT}
<!-- Nos fichiers APRÈS les externes : ils ont le dernier mot. capacites.js et ambiances.js sont synchrones (radar, anti-flash) -->
<script src="{R}_site/capacites.js"></script>
<script src="{R}_site/ambiances.js"></script>
<link rel="stylesheet" href="{R}_site/site.css">{css}
{"" if lecteur else f'<script src="{B}11111111/_Bibliotheque_Sites/sites.js" defer></script>'}
<script src="{R}_site/donnees.js" defer></script>
<script src="{R}_site/site.js" defer></script>"""
    js = "".join(f'\n<script src="{R}_site/{m}.js" defer></script>' for m in modules)
    if lecteur:   # fenêtre de 420 px : ni barre, ni menus, ni moteur de lumière
        return tete + f"""
<script src="{R}_site/musique.js" defer></script>
</head>
<body class="{classe}">
{corps}
</body>
</html>
"""
    return tete + f"""
<script src="{R}_site/effets.js" defer></script>
<script src="{R}_site/musique.js" defer></script>
<script src="{R}_site/lumiere.js" defer></script>{js}
</head>
<body class="{classe}">
<a class="saut" href="#contenu">Aller au contenu</a>
{dock(R)}
{SOCIAL}
<header class="ancre-menu"></header>
<canvas id="lumiere" aria-hidden="true"></canvas>
<div id="aurore" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
<div id="barre-lecture" aria-hidden="true"></div>
<svg class="filtres" width="0" height="0" aria-hidden="true" focusable="false"><filter id="verre" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".008 .013" numOctaves="2" seed="7"/><feDisplacementMap in="SourceGraphic" scale="22" xChannelSelector="R" yChannelSelector="G"/></filter></svg>
{corps}
<footer class="ruban" aria-label="Toutes les images"></footer>
</body>
</html>
"""


def ecrire(chemin, texte):
    os.makedirs(os.path.dirname(chemin), exist_ok=True)
    with open(chemin, "w", encoding="utf-8", newline="\n") as f:
        f.write(texte)


def graphemes(texte):
    out = []
    for ch in texte:
        if out and unicodedata.category(ch).startswith("M"):
            out[-1] += ch
        else:
            out.append(ch)
    return out


def titre_cinetique(texte, balise="h1", ident="titre-site"):
    """Lettres groupées par mot (la ligne ne se coupe qu'entre deux mots) ; avant d'apparaître, chaque lettre est un point de trame (::before) ; ::after est l'encre décalée."""
    i, mots = 0, []
    for mot in texte.split(" "):
        g = graphemes(mot)
        mots.append('<span class="mot">' + "".join(f'<span class="l" data-l="{E(ch)}" style="--i:{i + k}">{E(ch)}</span>' for k, ch in enumerate(g)) + "</span>")
        i += len(g) + 1
    return f'<{balise} id="{ident}" class="titre-cinetique" aria-label="{E(texte)}"><span aria-hidden="true">{" ".join(mots)}</span></{balise}>'


def fil(R, *etapes):
    t = f'<nav class="fil" aria-label="Fil d’Ariane"><a href="{R}index.html">Accueil</a>'
    for nom, lien in etapes:
        t += '<span aria-hidden="true"> › </span>' + (f'<a href="{lien}">{E(nom)}</a>' if lien else f'<span aria-current="page">{E(nom)}</span>')
    return t + "</nav>"

def pluriel(n, mot, mots=None):
    return f"{nombre(n, 0)} {(mots or mot + 's') if n > 1 else mot}"



# ------------------------------------------------------------------------------------------------ cartes et pages
NOTE_ABSENTES = '<p class="absentes-dit">Cette copie du site ne contient pas les images\u00a0: chaque case garde leurs couleurs mesurées et leur nom. Les originaux sont sur l’ordinateur de Pascal.</p>'
FIGER = '<button type="button" class="bouton" data-figer aria-pressed="false">❚❚ Figer les images animées</button>'


def nb_images(c):
    return "1 vidéo" if len(c["l"]) == 1 and c["l"][0]["video"] else pluriel(len(c["l"]), "image")


def adresse(c, p=1):
    return f'serie-{c["slug"]}{f"-{p}" if p > 1 else ""}.html'


def feuille(m):
    return m["rang"] // PAR_PAGE + 1


def src(m, R):
    return R + quote(m["rel"])


def vue(m, R):   # ce que montre une carte : l'original, ou sa vignette s'il est lourd
    return f'{R}_site/vignettes/{m["id"]}.webp' if m["lourde"] else src(m, R)


def img(m, R):
    return f'<img src="{E(vue(m, R))}" alt="" loading="lazy" decoding="async"' + (f' data-anime="{m["i"]}"' if m["n"] > 1 else "") + ">"


def vitre(m, R):
    return f'<span class="vitre {"sur-clair" if m["clair"] else "sur-nuit"}">{img(m, R)}</span>'


def fiche(m):
    return f'{m["w"]}\u00a0×\u00a0{m["h"]}\u00a0px, {m["ext"]}' + (" animé" if m["n"] > 1 and not m["video"] else "")


def carte(m, R):
    """Mêmes balises que carte() dans effets.js."""
    lourd = f' <b class="animee">▶ {"vidéo" if m["video"] else "animée"}</b>' if m["n"] > 1 and m["lourde"] else ""
    return (f'<article class="epreuve" id="i-{m["id"]}" data-i="{m["i"]}" style="--c1:{m["c"][0]};--c2:{m["c"][1]}"><a class="epreuve-lien" data-voir href="{E(src(m, R))}">{vitre(m, R)}'
            f'<span class="epreuve-nom">{E(m["titre"])}</span><small class="epreuve-meta">{fiche(m)}{lourd}</small></a></article>')


def douze(l):
    """Douze images réparties dans tout le dossier : les premières se ressemblent souvent."""
    return l if len(l) <= 12 else [l[k * len(l) // 12] for k in range(12)]


def planche(c, R=""):
    l = "".join(f'<li data-i="{m["i"]}" style="--c1:{m["c"][0]};--c2:{m["c"][1]}"><a data-voir href="{R}pages/{adresse(c, feuille(m))}#i-{m["id"]}" aria-label="{E(m["titre"])}">{vitre(m, R)}</a></li>' for m in douze(c["l"]))
    sous = len({m["sous"] for m in c["l"]} - {""})
    anim = sum(m["n"] > 1 and not m["video"] for m in c["l"])
    return (f'<li class="dossier" id="cat-{c["slug"]}"><div><h3><a href="{R}pages/{adresse(c)}">{E(c["nom"])}</a></h3><p class="dossier-compte">{nb_images(c)}{f", dont {pluriel(anim, "animée")}" if anim else ""}{f", {pluriel(sous, "sous-dossier")}" if sous else ""}</p>'
            f'<p class="dossier-phrase">{c["phrase"]}</p><a class="bouton" href="{R}pages/{adresse(c)}">{"Voir la vidéo" if len(c["l"]) == 1 else f"Voir les {len(c['l'])} images<span class=\"visuellement-cache\"> du dossier {E(c['nom'])}</span>"}</a></div><ul class="planche">{l}</ul></li>')


def page_accueil(M, cats, autres, mus):
    dos, vid = sum(1 for c in cats if c["dossier"]), sum(m["video"] for m in M)
    n, anim = len(M) - vid, sum(m["n"] > 1 and not m["video"] for m in M)
    aut = "".join(f'<li><a class="mini" href="{quote(a)}">{E(a)}</a></li>' for a in autres if not os.path.basename(a).startswith("."))
    corps = f"""<main id="contenu" class="accueil">
<section class="hero soir" id="zone-mur" aria-labelledby="titre-site">
  <div class="hero-texte">
    {titre_cinetique("Entretoile")}
    <p class="sous-titre">Dans un atelier de sérigraphie, une image est faite de points. Ici, chaque point est une image\u00a0: <span data-compte="{n}">{nombre(n, 0)}</span> dans <span data-compte="{dos}">{dos}</span> dossiers, dont <span data-compte="{anim}">{anim}</span> qui bougent, plus {"une vidéo" if vid == 1 else pluriel(vid, "vidéo")}.</p>
    <form class="hero-cherche" id="hero-cherche" role="search"><label for="hero-q">Que cherchez-vous ?</label><span class="hero-champ"><input id="hero-q" type="search" autocomplete="off" placeholder="fantôme, bouton rouge…"><button type="submit" class="bouton bouton-plein">Chercher</button></span></form>
    <div class="actions"><a class="bouton" href="#categories">Voir les {dos} dossiers</a><button type="button" class="bouton" data-spectacle>✺ Spectacle</button></div>
  </div>
  <div class="hero-toile" id="zone-toile"><div id="trame"></div></div>
</section>

<section class="categories" id="categories" aria-labelledby="t-categories">
  <div class="categories-tete"><h2 id="t-categories" class="titre-section">Les {dos} dossiers</h2>{FIGER}</div>
  {NOTE_ABSENTES}
  <ul class="dossiers">{"".join(planche(c) for c in sorted(cats, key=lambda c: not c["dossier"]))}</ul>
</section>

<section class="presentation revele" aria-labelledby="t-presentation">
  <h2 id="t-presentation" class="titre-section">L’atelier</h2>
  <div class="presentation-corps">
    <p class="intro">Pascal Delfosse a gardé ces fichiers en construisant ses sites, dont Les toiles de Pascal\u00a0: des boutons, des bannières, des logos, des smileys, des chiffres à numéroter. Beaucoup viennent du Web des années 2000, quand une page se décorait à la main.</p>
    <p class="intro">Une toile, c’est un tableau, le tissu tendu d’un cadre de sérigraphie, et le Web. L’<strong>entretoile</strong> est la barre qui tient le châssis. La <strong>trame</strong> est la grille de points qui fait l’image, la <strong>racle</strong> est la lame qui pousse l’encre.</p>
    <p class="intro">La barre du haut change la police et les couleurs, met de la musique, ouvre une image au hasard ou lance le spectacle. <kbd>Ctrl</kbd> <kbd>K</kbd> cherche partout\u00a0: un nom, une couleur, un dossier. Les images sont montrées telles qu’elles étaient, avec leurs noms d’origine.</p>
  </div>
</section>

<section class="du-jour revele" aria-labelledby="t-jour">
  <h2 id="t-jour" class="titre-section">L’image du jour</h2>
  <div id="epreuve-du-jour" class="jour-carte"></div>
</section>

<section class="salles revele" aria-labelledby="t-salles">
  <h2 id="t-salles" class="titre-section">Deux outils et de la musique</h2>
  <ul class="salles-liste">
    <li><a class="salle" href="pages/presse.html"><b>La presse</b><span>Une image de la collection, ou la vôtre, est séparée en deux à quatre encres. Vous tirez la racle, vous changez les couleurs, vous enregistrez l’épreuve en PNG.</span></a></li>
    <li><a class="salle" href="pages/numeros.html"><b>Le numéroteur</b><span>Écrivez un nombre, une date ou l’heure avec les chiffres décorés de la collection\u00a0: {len(SERIES)} séries, dont plusieurs animées.</span></a></li>
    <li><a class="salle" href="pages/ecoute.html"><b>La salle d’écoute</b><span>{pluriel(len(mus), "morceau", "morceaux")}, {duree_fr(sum(m["duree"] for m in mus))} en tout. Chaque disque est imprimé en points, et les points grossissent avec le son.</span></a></li>
  </ul>
</section>

<section id="mur" class="mur-section" aria-labelledby="t-mur">
  <h2 id="t-mur" class="titre-section">Toutes les images</h2>
  <div class="mur-outils panneau">
    <label class="champ">Rechercher <input id="mur-recherche" type="search" autocomplete="off" placeholder="nom, couleur, dossier"></label>
    <label class="champ">Dossier <select id="mur-cat"><option value="-1">Tous</option>{"".join(f'<option value="{c["k"]}">{E(c["nom"])}</option>' for c in cats)}</select></label>
    <label class="champ">Couleur <select id="mur-teintes"></select></label>
    <label class="champ">Trier <select id="mur-tri"></select></label>
    <div id="mur-genre" class="filtres" role="group" aria-label="Sorte d’image"></div>
  </div>
  <p class="mur-compte" aria-live="polite">{pluriel(len(M), "image")}</p>
  <div class="mur" id="mur-grille"></div>
  <p class="mur-suite"><button type="button" class="bouton" id="mur-plus" hidden></button></p>
  <noscript><p class="intro">La recherche dans toutes les images a besoin de JavaScript. Les dossiers, plus haut, s’ouvrent sans lui.</p></noscript>
</section>
{f"""
<section class="autres" aria-labelledby="t-autres">
  <h2 id="t-autres" class="titre-section">Les autres fichiers</h2>
  <p class="intro">Ils étaient dans les dossiers, mais ce ne sont pas des images à montrer.</p>
  <ul class="mots">{aut}</ul>
</section>""" if aut else ""}
</main>"""
    ecrire(os.path.join(RACINE, "index.html"), page(f"Entretoile · {nombre(n, 0)} images en {dos} dossiers", f"{nombre(n, 0)} images gardées par Pascal Delfosse, en {dos} dossiers\u00a0: boutons, bannières, logos, smileys, chiffres animés. Chaque image est un point d’une grande image. Fonctionne hors ligne.",
                                                    "", corps, ' data-page="accueil"', classe="page-accueil", modules=("trame",)))


def pages_series(M, cats):
    R, faites = "../", []
    for k, c in enumerate(cats):
        l, nb = c["l"], (len(c["l"]) - 1) // PAR_PAGE + 1
        av, ap = cats[k - 1], cats[(k + 1) % len(cats)]
        anim = sum(m["n"] > 1 and not m["video"] for m in l)
        sous = {}
        for m in l:
            sous[m["sous"]] = sous.get(m["sous"], 0) + 1
        coul = sorted(range(12), key=lambda t: -sum(m["teinte"] == t for m in l))[:3]
        coul = [images.FAMILLES[t] for t in coul if any(m["teinte"] == t for m in l)]
        for p in range(1, nb + 1):
            lot, corps_l, ouvert = l[(p - 1) * PAR_PAGE:p * PAR_PAGE], "", None
            for m in lot:
                if m["sous"] != ouvert:
                    corps_l += ("</div>" if ouvert is not None else "") + (f'<h2 class="sous-dossier">{E(m["sous"])} <small>{pluriel(sous[m["sous"]], "image")}{" (suite)" if m["rang"] and l[m["rang"] - 1]["sous"] == m["sous"] else ""}</small></h2>' if m["sous"] else "") + '<div class="mur">'
                    ouvert = m["sous"]
                corps_l += carte(m, R)
            feuilles = '<nav aria-label="Pages de ce dossier"><ul class="feuilles">' + "".join(f'<li><a class="mini" href="{adresse(c, q)}"{" aria-current=\"page\"" if q == p else ""} aria-label="Page {q} sur {nb}">{q}</a></li>' for q in range(1, nb + 1)) + "</ul></nav>" if nb > 1 else ""
            faits = [("Poids", poids_fr(sum(m["o"] for m in l))), ("Couleurs", ", ".join(coul))] + ([("Animées", str(anim))] if anim else []) + ([("Sous-dossiers", str(len(set(sous) - {""})))] if set(sous) - {""} else []) + ([("Page", f"{p} sur {nb}")] if nb > 1 else [])
            corps = f"""<main id="contenu">
{fil(R, ("Dossiers", R + "index.html#categories"), *([(c["nom"], adresse(c)), (f"Page {p}", None)] if p > 1 else [(c["nom"], None)]))}
<header class="pages-tete">
{titre_cinetique(c["nom"])}
<p class="intro">{c["phrase"]} {nb_images(c)[0].upper() + nb_images(c)[1:]}.</p>
<dl class="faits">{"".join(f"<div><dt>{a}</dt><dd>{b}</dd></div>" for a, b in faits)}</dl>
{f'<p class="actions">{FIGER}</p>' if anim else ""}
</header>
{NOTE_ABSENTES}
{feuilles}
{corps_l}</div>
{feuilles}
<nav class="voisins" aria-label="Dossiers voisins"><a class="bouton" href="{adresse(av)}">← {E(av["nom"])}</a><a class="bouton" href="{adresse(ap)}">{E(ap["nom"])} →</a></nav>
</main>"""
            nom = adresse(c, p)
            faites.append(nom)
            ecrire(os.path.join(PAGES, nom), page(f'{c["nom"]}{f", page {p}" if p > 1 else ""} · Entretoile', f'{c["phrase"]} {nb_images(c)}{f", page {p} sur {nb}" if nb > 1 else ""}.', R, corps, ' data-page="serie"', classe="page-serie"))
    return faites


def page_presse():
    R = "../"
    corps = f"""<main id="contenu">
{fil(R, ("La presse", None))}
<header class="pages-tete">
{titre_cinetique("La presse")}
<p class="intro">En sérigraphie, chaque couleur passe seule. Ici l’image est séparée en encres, chacune tramée à son angle. De près on voit des points, de loin on voit l’image.</p>
</header>
<div id="presse">
  <div class="pr-scene"><canvas id="pr-toile" width="1200" height="800" role="img" aria-label="L’épreuve en cours, encre après encre"></canvas></div>
  <div class="pr-etabli">
    <p id="pr-nom"></p>
    <p id="pr-dit" aria-live="polite">La presse a besoin de JavaScript.</p>
    <div class="actions"><button type="button" class="bouton bouton-plein" id="pr-tirer" disabled>Tirer la première encre</button><button type="button" class="bouton" id="pr-tout" disabled>Tout tirer</button><button type="button" class="bouton" id="pr-refaire">Recommencer</button></div>
    <ul id="pr-encres" aria-label="Les encres, dans l’ordre du tirage"></ul>
    <div class="pr-reglages">
      <label class="champ">Nombre d’encres <select id="pr-n"><option>2</option><option selected>3</option><option>4</option></select></label>
      <label class="champ">Taille des points <input id="pr-pas" type="range" min="5" max="20" value="8"> <output id="pr-pas-v">8 px</output></label>
      <label class="champ">Décalage des encres <input id="pr-cale" type="range" min="0" max="14" value="2"> <output id="pr-cale-v">2 px</output></label>
      <label class="champ">Papier <input id="pr-papier" type="color" value="#ffffff"></label>
    </div>
    <div class="actions pr-choix"><button type="button" class="bouton" id="pr-hasard">⚄ Autre image</button><label class="bouton">⤒ Votre image<input id="pr-fichier" type="file" accept="image/*"></label><button type="button" class="bouton" id="pr-png" disabled>Enregistrer en PNG</button></div>
    <p class="intro">Votre image reste dans le navigateur\u00a0: elle n’est envoyée nulle part.</p>
  </div>
</div>
</main>"""
    ecrire(os.path.join(PAGES, "presse.html"), page("La presse · Entretoile", "Séparer une image en deux à quatre encres tramées, tirer la racle, changer les couleurs et enregistrer l’épreuve en PNG.", R, corps, ' data-page="presse"', classe="page-outil", modules=("presse",)))


def page_numeros(M, C):
    R = "../"
    series = "".join(f'<li><button type="button" class="nu-serie" data-k="{k}" aria-pressed="{str(not k).lower()}" aria-label="Série {E(nom)}"><b>{E(nom)}</b>{"".join(vitre(M[i], R) for i in l)}</button></li>' for k, (nom, l) in enumerate(C))
    corps = f"""<main id="contenu">
{fil(R, ("Le numéroteur", None))}
<header class="pages-tete">
{titre_cinetique("Le numéroteur")}
<p class="intro">Le dossier <a href="serie-chiffres.html">Lettrage_Numeroter</a> contient {len(C)} séries complètes de 0 à 9. Écrivez un nombre, choisissez une série, enregistrez.</p>
</header>
<div id="numeroteur">
  <div class="nu-table">
    <div class="nu-outils">
      <label class="champ">Nombre <input id="nu-saisie" type="text" inputmode="numeric" maxlength="14" autocomplete="off" value="2026"></label>
      <button type="button" class="mini" data-nombre="date">Aujourd’hui</button><button type="button" class="mini" data-nombre="heure">L’heure</button>
      <label class="champ">Hauteur <input id="nu-taille" type="range" min="40" max="260" step="10" value="150"> <output id="nu-taille-v">150 px</output></label>
      <button type="button" class="filtre" id="nu-melange" aria-pressed="false">⚄ Mélanger les séries</button>
    </div>
    <div id="nu-sortie" role="group" aria-label="Le nombre composé"></div>
    <div class="actions"><button type="button" class="bouton bouton-plein" id="nu-png">Enregistrer en PNG</button><button type="button" class="bouton" id="nu-html">Copier le HTML</button>{FIGER}</div>
    <p class="intro">Le PNG ne bouge pas. Son fond est transparent, sauf avec les séries Or, Pois, Yeux et Planches, dont les chiffres ont un fond blanc. Le HTML garde les images animées\u00a0: collez-le dans une page posée à côté du dossier Lettrage_Numeroter.</p>
  </div>
  <h2 class="titre-section">Les {len(C)} séries</h2>
  {NOTE_ABSENTES}
  <ul id="nu-series">{series}</ul>
  <p class="intro">Une autre série du dossier est incomplète et ne sert pas ici\u00a0: kjkjkj n’a pas de 4.</p>
</div>
</main>"""
    ecrire(os.path.join(PAGES, "numeros.html"), page("Le numéroteur · Entretoile", f"Écrire un nombre, une date ou l’heure avec {len(C)} séries de chiffres décorés, puis l’enregistrer en PNG ou copier le HTML.", R, corps, ' data-page="numeros"', classe="page-outil", modules=("numeros",)))


# ------------------------------------------------------------------------------------------------ salle d'écoute, lecteur
def piste(m, R):
    pics, t = "".join("0123456789abcdefghijklmnopqrstuvwxyz"[min(35, round(x * 35))] for x in m["pics"]), E(m["titre"])
    son = f'src="{R}{quote(m["rel"])}" preload="none"'
    vue_ = f'<video {son} poster="{R}_site/spectres/{m["id"]}.webp" playsinline aria-label="Clip de « {t} »"></video>' if m["clip"] else f'<span class="disque"><canvas width="340" height="340" aria-hidden="true"></canvas><img src="{E(vue(m["rond"], R))}" alt="" loading="lazy" decoding="async"></span>'
    return f"""<article class="piste revele" id="m-{m["id"]}" data-son="{m["id"]}" style="--c1:{m["c"][0]};--c2:{m["c"][1]}">
  {vue_}
  <div class="piste-corps">
    <h2 class="piste-titre">{t}</h2>
    <p class="piste-meta">{"Clip vidéo, " if m["clip"] else ""}{mmss(m["duree"])}, {poids_fr(m["poids"])}</p>
    <div class="onde" data-pics="{pics}" role="slider" tabindex="0" aria-valuemin="0" aria-valuemax="{round(m["duree"])}" aria-valuenow="0" aria-label="Position dans « {t} »"></div>
    <div class="piste-commandes"><button type="button" class="piste-jouer" data-curseur="▶ Écouter" aria-label="Écouter « {t} »" disabled><span aria-hidden="true">▶</span></button><span class="piste-temps">0:00 / {mmss(m["duree"])}</span></div>
  </div>{"" if m["clip"] else f"<audio {son}></audio>"}
</article>"""


def page_ecoute(mus):
    R, clips = "../", sum(m["clip"] for m in mus)
    corps = f"""<main id="contenu">
{fil(R, ("La salle d’écoute", None))}
<header class="pages-tete">
{titre_cinetique("La salle d’écoute")}
<p class="intro">{pluriel(len(mus), "morceau", "morceaux")}{f", dont {pluriel(clips, 'clip')} vidéo" if clips else ""}, {duree_fr(sum(m["duree"] for m in mus))} en tout, du plus long au plus court. Un disque a seize anneaux de points\u00a0: les graves près de l’étiquette, les aigus au bord. Les points grossissent avec le son. Cliquez dans l’onde pour changer d’endroit.</p>
<p class="actions"><a class="bouton bouton-plein" id="btn-musique-page" href="{R}_site/musique.html" target="lecteurPascal">♫ Écouter en se promenant dans le site</a></p>
</header>
<p class="absentes-dit">Cette copie du site ne contient pas les musiques\u00a0: les titres et les ondes sont là, mais le son est sur l’ordinateur de Pascal.</p>
<section class="pistes" aria-label="Morceaux">{"".join(piste(m, R) for m in mus)}</section>
</main>"""
    ecrire(os.path.join(PAGES, "ecoute.html"), page("La salle d’écoute · Entretoile", f"{pluriel(len(mus), 'morceau', 'morceaux')} à écouter, avec leur onde et leur spectre mesurés.", R, corps, ' data-page="ecoute"', classe="page-outil", feuilles=("musique",)))


def lecteur(mus):
    pl = [{"t": m["titre"], "s": "../" + quote(m["rel"]), "o": round(m["duree"], 2), "z": mmss(m["duree"]), "pics": [round(v, 2) for v in m["pics"][::2]], "g": m["c"], "sp": m["id"], "v": vue(m["rond"], "../")} for m in mus]
    corps = f"""<main class="lecteur platine" aria-label="Lecteur de musique">
  <h1 class="platine-titre">♫ La salle d’écoute</h1>
  <div class="platine-scene" aria-hidden="true">
    <svg class="platine-onde" viewBox="-160 -160 320 320"><g id="onde-anneau"></g><circle class="platine-progres" r="152" pathLength="1000"></circle></svg>
    <div class="platine-disque"><canvas id="platine-figure" width="340" height="340"></canvas><img alt="" hidden></div>
  </div>
  <p id="titre-piste" class="titre-piste" aria-live="polite">…</p>
  <div class="temps"><span id="temps-ecoule">0:00</span><input id="progression" type="range" min="0" max="1000" value="0" aria-label="Position dans le morceau"><span id="temps-total">0:00</span></div>
  <div class="commandes">
    <button type="button" id="btn-alea" aria-pressed="false" aria-label="Aléatoire">⤮</button>
    <button type="button" id="btn-prec" aria-label="Précédent">⏮&#xFE0E;</button>
    <button type="button" id="btn-lecture" class="btn-lecture" aria-label="Lecture">▶&#xFE0E;</button>
    <button type="button" id="btn-suiv" aria-label="Suivant">⏭&#xFE0E;</button>
    <button type="button" id="btn-repet" aria-pressed="false" aria-label="Répéter la liste">↻</button>
  </div>
  <label class="volume">Volume <input id="volume" type="range" min="0" max="1" step="0.01" value="1"><span id="volume-val">100 %</span></label>
  <p id="vide" hidden>Aucune musique dans ce dossier.</p>
  <ol id="liste" class="liste-pistes"></ol>
  <audio id="audio" preload="metadata"></audio>
</main>
<script>window.PLAYLIST = {json.dumps(pl, ensure_ascii=False).replace("</", "<\\/")};</script>
<script src="lecteur.js" defer></script>
<script src="platine.js" defer></script>"""
    ecrire(os.path.join(SITE, "musique.html"), page("♫ La salle d’écoute · Entretoile", "Lecteur de musique en fenêtre.", "../", corps, classe="page-lecteur", feuilles=("musique",), lecteur=True))


def spectres(mus):
    """Un fichier par morceau, chargé au premier ▶, et l'affiche de chaque clip. Restent sur l'ordinateur, comme les musiques."""
    dos, attendus = os.path.join(SITE, "spectres"), {m["id"] + e for m in mus for e in ((".js", ".webp") if m["clip"] else (".js",))}
    os.makedirs(dos, exist_ok=True)
    for m in mus:
        with open(os.path.join(SITE, "cache", "spectres", m["id"] + ".b64"), encoding="ascii") as f:
            ecrire(os.path.join(dos, m["id"] + ".js"), f'(window.SPECTRES=window.SPECTRES||{{}})["{m["id"]}"]={{i:{m["ips"]},d:"{f.read()}"}};\n')
        affiche = os.path.join(dos, m["id"] + ".webp")
        if m["clip"] and not os.path.isfile(affiche):
            subprocess.run([medias.FFMPEG, "-v", "error", "-ss", str(m["duree"] / 10), "-i", os.path.join(RACINE, m["rel"]), "-frames:v", "1", "-vf", "scale=-2:680", affiche], check=True)
    for f in set(os.listdir(dos)) - attendus:
        os.remove(os.path.join(dos, f))


# ------------------------------------------------------------------------------------------------ données JS
POLICES = [["Calligraphie", "'Segoe Script','Brush Script MT',cursive"], ["Segoe UI", "'Segoe UI',system-ui,sans-serif"], ["Georgia", "Georgia,'Times New Roman',serif"],
           ["Palatino", "'Palatino Linotype','Book Antiqua',Palatino,serif"], ["Cambria", "Cambria,Georgia,serif"], ["Trebuchet", "'Trebuchet MS',sans-serif"],
           ["Verdana", "Verdana,Geneva,sans-serif"], ["Garamond", "Garamond,'EB Garamond',Georgia,serif"], ["Consolas", "Consolas,'Courier New',monospace"]]


AMBIANCE_JS = r"""(function () {
  "use strict";
  var H = document.documentElement, A = window.AMBIANCES;
  function lire(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  var NOMS = ["--fond", "--fond-carte", "--texte", "--accent1", "--accent2", "--bordure"];
  var auto = window.matchMedia ? matchMedia("(prefers-color-scheme: dark)") : null;
  /* Applique une ambiance : 6 couleurs de thème + 2 couleurs de la graine (moteur de lumière, titres) sur <html>. */
  window.appliquerAmbiance = function (slug, mode) {
    if (!A.l[slug]) slug = A.defaut;
    var a = A.l[slug], choisi = mode === "jour" || mode === "nuit" || mode === "auto" ? mode : "auto";
    var reel = choisi === "auto" ? (auto && auto.matches ? "nuit" : "jour") : choisi;
    var v = reel === "jour" ? a.j : a.s, g = a.g;
    for (var i = 0; i < 6; i++) H.style.setProperty(NOMS[i], v[i]);
    H.style.setProperty("--g1", g[0]); H.style.setProperty("--g2", g[1]); H.style.setProperty("--g3", v[3]);
    H.style.setProperty("--ambiance", "linear-gradient(135deg," + g[0] + "," + g[1] + ")");
    H.setAttribute("data-ambiance", slug); H.setAttribute("data-mode", reel); H.setAttribute("data-mode-choisi", choisi);
  };
  window.ambianceVoulue = function () {
    var l = window.SITE ? SITE.lire : lire, mode = l("mode"); // stockage refusé : site.js garde les réglages en mémoire
    if (mode !== "jour" && mode !== "nuit" && mode !== "auto") mode = "auto"; // première visite : le réglage du système
    return [l("ambiance") || A.defaut, mode];
  };
  var v = window.ambianceVoulue();
  window.appliquerAmbiance(v[0], v[1]);
  if (auto && auto.addEventListener) auto.addEventListener("change", function () { var w = [H.getAttribute("data-ambiance"), H.getAttribute("data-mode-choisi")]; if (w[1] === "auto") { window.appliquerAmbiance(w[0], w[1]); document.dispatchEvent(new CustomEvent("ambiance")); } });
  var p = lire("police"), P = window.POLICES, k = 0;
  for (var j = 0; j < P.length; j++) if (P[j][0] === p) k = j;
  H.style.setProperty("--police", P[k][1]);
})();
"""


def donnees(M, cats, C, grs, pals, ambs, mus):
    j = lambda x: json.dumps(x, ensure_ascii=False, separators=(",", ":"))
    themes_ = {k: {"n": v["n"], "g": v["g"], "p": v["f"], "j": v["a"]["jour"], "s": v["a"]["nuit"]} for k, v in pals.items()}
    themes_.update({k: {**g, "j": ambs[k]["jour"], "s": ambs[k]["nuit"]} for k, g in grs.items()})
    assert len(themes_) <= 20 and PALETTE in themes_
    ecrire(os.path.join(SITE, "ambiances.js"), f"""/* Généré par generer.py : {len(pals)} thèmes du catalogue (défaut : {PALETTE}) + {len(grs)} tirés des images, × jour/nuit (contraste vérifié), et polices.
   SYNCHRONE : anti-flash. */
window.AMBIANCES = {j({"defaut": PALETTE, "ordre": list(themes_), "l": themes_})};
window.POLICES = {j(POLICES)};
""" + AMBIANCE_JS)
    sous = [""] + sorted({m["sous"] for m in M} - {""})
    lignes = [[m["id"], m["cat"], sous.index(m["sous"]), m["fic"], m["w"], m["h"], m["n"], m["ms"], m["o"], *(c[1:] for c in m["c"]), m["teinte"],
               m["alpha"] + 2 * m["clair"] + 4 * m["vig"] + 8 * m["lourde"] + 16 * m["video"], round(m["x"], 3), round(m["y"], 3), m["vois"]] for m in M]
    bandes = lambda m: [round(math.sqrt(b / max(m["bandes"])), 2) for b in m["bandes"]]   # racine : les bandes faibles restent visibles
    js = f"""/* Généré par generer.py : toute la collection. Une ligne = identifiant, dossier, sous-dossier, fichier, largeur, hauteur, vues, durée d'une boucle (ms), poids en octets, trois couleurs, famille de couleur, drapeaux (1 transparente, 2 vitre claire, 4 vignette, 8 lourde, 16 vidéo), place sur la carte de ressemblance, six voisines. */
window.IMAGES = {j(lignes)};
window.DOSSIERS = {j([[c["slug"], c["dossier"], c["phrase"], c["mots"]] for c in cats])};
window.SOUS = {j(sous)};
window.TEINTES = {j(images.FAMILLES)};
window.CHIFFRES = {j(C)};
window.MUSIQUES = {j([[m["id"], m["titre"], round(m["duree"], 2), *m["c"], bandes(m)] for m in mus])};
window.MODULES = {j(MODULES)};
window.PAUSE = {j(PAUSE)};
"""
    ecrire(os.path.join(SITE, "donnees.js"), js)
    ecrire(os.path.join(SITE, "site.json"), json.dumps({"id": ID, "titre": f"Entretoile · {nombre(sum(not m['video'] for m in M), 0)} images, une vidéo et {pluriel(len(mus), 'morceau', 'morceaux')}", "date": AUJOURDHUI, "palette": PALETTE,
                                                        "medias": len(M) + len(mus), "types": ["image", "vidéo", "musique"], "apercu": "_site/apercu.jpg", "curseur": CURSEUR}, ensure_ascii=False, indent=1))
    return len(js.encode("utf-8"))


# ------------------------------------------------------------------------------------------------ contrôle du contraste
SEUILS = {"texte": 7.0, "accent1": 4.8, "accent2": 3.3, "bordure": 3.0, "fond/accent1": 4.5}


def controle(ambs):
    echecs, lignes = [], []
    for gid, a in ambs.items():
        for mode in ("jour", "nuit"):
            m = a[mode + "_min"]
            for k, s in SEUILS.items():
                if m[k] < s:
                    echecs.append(f"{gid}/{mode} {k} {m[k]:.2f} < {s}")
            lignes.append((gid, mode, m))
    voile = hexa(mix((255, 255, 255), hx(NUIT), 0.88))   # nuit semi-opaque posée sur le blanc le plus fort
    fixes = [("Accueil pastels / encre #1f1020", ["#fbc2eb", "#a6c1ee", "#d4fc79", "#ffecd2", "#89f7fe", "#e0c3fc", "#ffd56b"], "#1f1020", 4.5),
             ("Musique miel / brun #2a1410", ["#f6c3cf", "#f3d9a0", "#f0cd72"], "#2a1410", 4.5),
             (f"Dock, messages, allumage : blanc {BLANC} sur nuit {NUIT} et soir {SOIR}", [NUIT, SOIR], BLANC, 4.5),
             (f"Étiquette du curseur, plaque du spectacle : {NUIT} sur {BLANC}", [BLANC], NUIT, 4.5),
             (f"Rouge clair {FLAMME} sur {NUIT} et {SOIR}, et l'inverse", [NUIT, SOIR], FLAMME, 4.5),
             (f"Gris {GRIS} sur {NUIT} et {SOIR}, et l'inverse", [NUIT, SOIR], GRIS, 4.5),
             (f"Texte sur image : {BLANC} sur voile de nuit 88 % au-dessus du blanc", [voile], BLANC, 4.5),
             (f"Texte sur image : rouge clair {FLAMME} sur le même voile", [voile], FLAMME, 4.5)]
    with open(os.path.join(SITE, "site.css"), encoding="utf-8") as f:   # objets de nuit : les valeurs réelles de la feuille de style
        css = f.read()
    bas = dict(re.findall(r"--([\w-]+):\s*(#[0-9a-f]{6})", re.search(r"^\.soir[^{]*\{([^}]*)\}", css, re.M)[1]))
    fixes += [(f"Objets de nuit : {k} {bas[k]} sur fond et carte", [bas["fond"], bas["fond-carte"]], bas[k], s) for k, s in (("texte", 4.5), ("accent1", 4.5), ("accent2", 3.0))]
    fixes.append((f"Objets de nuit : bordure {bas['bordure']} sur fond et carte", [bas["fond"], bas["fond-carte"]], bas["bordure"], 3.0))
    for nom, fonds, txt, s in fixes:
        r = min(ratio(hx(txt), hx(f)) for f in fonds)
        lignes.append((nom, "fixe", {"ratio": r}))
        if r < s:
            echecs.append(f"{nom} {r:.2f} < {s}")
    d = {f"{mode} {k}": ambs[PALETTE][mode][i] for mode in ("jour", "nuit") for i, k in enumerate(("fond", "carte", "texte", "accent1", "accent2", "bordure"))}
    d.update({f"couleur fixe {c}": c for c in (NUIT, BLANC, FLAMME, SOIR, GRIS, *bas.values(), *next(p[3] for p in themes.PALETTES if p[1] == PALETTE), *re.findall(r"initial-value:\s*(#[0-9a-f]{6})", css))})
    for k, c in d.items():   # §6.0 : jamais de bleu par défaut
        _, a, b = oklab(hx(c))
        h = math.degrees(math.atan2(b, a)) % 360
        if math.hypot(a, b) > 0.02 and 200 <= h <= 265:
            echecs.append(f"palette par défaut, {k} : teinte bleue {h:.0f}°")
    for k in SEUILS:
        p = min((l for l in lignes if l[1] != "fixe"), key=lambda l: l[2][k])
        print(f"  {k:<13} pire {p[2][k]:5.2f}:1  ({p[0]} / {p[1]})")
    for l in lignes:
        if l[1] == "fixe":
            print(f"  {l[0]:<86} {l[2]['ratio']:5.2f}:1")
    return echecs

# ------------------------------------------------------------------------------------------------ inscription
CURSEUR = {
    "forme": "mire de calage d'imprimeur : une croix fine et trois anneaux de 24 px qui ne se confondent qu'au repos, sans plaque",
    "centre": "point blanc de 4 px cerclé de nuit, exactement sur le point visé",
    "couleur": "les trois anneaux prennent les trois couleurs mesurées de l'image survolée ; au repos rouge clair, gris et blanc",
    "trainee": "points de trame posés sur une grille fixe, gros sous la souris puis de plus en plus petits (canvas)",
    "survol": "quatre traits de coupe se ferment aux coins de la carte + étiquette « nom, taille, type »",
    "clic": "éclaboussure de 8 à 14 gouttes aux trois encres, qui retombent en points",
}


PAUSES = [dict(zip(("nom", "famille", "scene", "matiere", "mouvement", "horloge", "effet", "contenu"), x)) for x in (
    ("trame", "mosaïque", "toutes les images de la collection écrivent l'heure, plein écran", "1 401 disques imagés en WebGL2", "les points s'envolent et se rangent à chaque minute, puis forment une image", "dessinée par les images, et répétée en texte au pied", "une lueur de racle traverse les points", "les 1 401 images, une fois chacune"),
    ("tambours", "mécanique", "une numéroteuse de fonte à quatre tambours et deux molettes", "fonte grise, papier et liseré rouge en CSS 3D", "les tambours roulent vers l'avant, les molettes avancent cran par cran", "sur les tambours, et en texte dessous", "ombre des fenêtres sur les chiffres", "les chiffres décorés de la collection, une série par tambour"),
    ("encre", "matière", "une toile blanche vue par-dessous, que l'encre traverse", "mailles carrées en canvas 2D", "des gouttes naissent, s'étalent, se touchent et sèchent", "en réserve blanche, au milieu", "la maille pleine devient un aplat", "treize gouttes aux couleurs d'images tirées au sort"),
    ("affiche", "typographie", "une affiche faite d'un seul nombre géant", "trois encres en surimpression", "deux encres glissent puis se recalent sous la troisième", "plein format, calée en haut à gauche", "couleurs qui se multiplient là où elles se croisent", "les noms des dossiers au bas de l'affiche"),
    ("séchoir", "papier et ombre", "des épreuves pendues à deux fils par des pinces rouges", "papier, fil et ombre portée en CSS", "les feuilles se balancent ; l'une est remplacée toutes les 8 s", "tirée sur une grande feuille au centre", "une feuille neuve arrive trop colorée, puis sèche", "dix images de la collection à la fois"),
)]


def inscrire_pauses():
    """Registre commun des écrans de pause : aucun site ne reprend celui d'un autre."""
    reg = os.path.join(BIBLIO, "pauses.json")
    r = {"pauses": []}
    if os.path.isfile(reg):
        with open(reg, encoding="utf-8") as f:
            r = json.load(f)
    autres = [p for p in r["pauses"] if p["site"] != ID]
    for a in autres:
        for s in a["styles"]:
            for p in PAUSES:
                assert sum(s.get(k) == p[k] for k in ("scene", "mouvement", "horloge")) == 0, f"écran « {p['nom']} » déjà vu sur {a['site']}"
    r["pauses"] = autres + [{"site": ID, "date": AUJOURDHUI, "univers": "Entretoile : un atelier de sérigraphie (2076)", "styles": PAUSES}]
    ecrire(reg, json.dumps(r, ensure_ascii=False, indent=1))
    print(f"Écrans de pause inscrits dans pauses.json ({len(PAUSES)} styles, {len(r['pauses'])} site(s)).")


def inscrire():
    reg = os.path.join(BIBLIO, "curseurs.json")
    if not os.path.isfile(reg):
        return print("curseurs.json introuvable : curseur non inscrit")
    with open(reg, encoding="utf-8") as f:
        r = json.load(f)
    mini = len(CURSEUR)
    for c in r["curseurs"]:
        if c["site"] != ID:
            diff = [k for k in CURSEUR if c.get(k) != CURSEUR[k]]
            assert len(diff) >= 3, f"curseur trop proche de {c['site']}"
            mini = min(mini, len(diff))
    r["curseurs"] = [c for c in r["curseurs"] if c["site"] != ID] + [dict(site=ID, date=AUJOURDHUI, univers="Entretoile : un atelier de sérigraphie (2076), une image par point de trame", reference="_site/univers.md du site", **CURSEUR)]
    ecrire(reg, json.dumps(r, ensure_ascii=False, indent=2))
    print(f"Curseur inscrit dans curseurs.json ({len(r['curseurs'])} curseurs, au moins {mini} champs sur 6 différents de chaque autre).")


def apercu():
    """Photo de l'accueil prise par le pilote du banc, qui attend que la trame soit formée."""
    png, pilote = os.path.join(SITE, "apercu.png"), os.path.join(SITE, "tests", "pleine.mjs")
    try:
        subprocess.run(["node", pilote, png, "apercu"], check=True, capture_output=True, timeout=120)
    except (OSError, subprocess.SubprocessError) as e:
        return print(f"Aperçu non refait ({type(e).__name__}) : apercu.jpg précédent gardé")
    im = Image.open(png).convert("RGB")
    im.thumbnail((640, 640))
    im.save(os.path.join(SITE, "apercu.jpg"), quality=86)
    os.remove(png)
    print("Aperçu : _site/apercu.jpg")


# ------------------------------------------------------------------------------------------------ README
def lisezmoi(M, cats, C, autres, mus):
    n, anim = len(M), sum(m["n"] > 1 and not m["video"] for m in M)
    dos = [c for c in cats if c["dossier"]]
    ecrire(os.path.join(RACINE, "README.md"), f"""# {ID} : « Entretoile »

{nombre(n - 1, 0)} images rangées en {len(dos)} dossiers, et une vidéo à part : des boutons, des bannières, des logos, des smileys, des chiffres à numéroter. Pascal Delfosse les a gardées en construisant ses sites. {anim} images sont animées. Un dossier `musique` contient aussi {pluriel(len(mus), 'morceau', 'morceaux')}.

Dans un atelier de sérigraphie, une image est faite de points. Ici, chaque point est une image.

Le site est statique : du HTML, du CSS et du JavaScript, sans serveur ni installation. Il s'ouvre d'un double-clic sur `index.html`.

## Les images et les musiques ne sont pas dans ce dépôt

Le dépôt ne contient que les fichiers texte. Un clone affiche les pages, les textes, les noms, les couleurs mesurées et les outils, mais ni les images ni les musiques : chaque case montre à la place les deux couleurs principales de l'image absente, et la page le dit. La grande trame marche avec des points de couleur ; la presse marche avec votre propre image.

Le dossier local contient en plus :

| Dossier local | Contenu |
|---|---|
| les {len(dos)} dossiers d'images et la vidéo | {nombre(n, 0)} fichiers différents, {poids_fr(sum(m["o"] for m in M))} |
| `musique/` | {len(mus)} morceaux différents, {poids_fr(sum(m["poids"] for m in mus))}, {duree_fr(sum(m["duree"] for m in mus))} |
| `_site/spectres/` | le spectre de chaque morceau (refait par `medias.py`) |
| `_site/vignettes/`, `_site/paquets/`, `_site/atlas.js`, `_site/ruban.jpg` | les versions réduites (refaites par `images.py`) |
| `_site/tests/` | le banc de test et le contrôle des liens |
| `_site/cache/` | les mesures déjà faites |

## Ce qu'on peut y faire

- **La grande trame** : les {nombre(n, 0)} images recomposent une image de la collection, un mot tapé ou un fichier déposé. Elles se rangent aussi par dossier ou par ressemblance.
- **Les {len(dos)} dossiers**, dès l'accueil, avec douze images de chacun ; puis des galeries de {PAR_PAGE} images par page.
- **Toutes les images** : recherche par nom, couleur ou dossier, même mal tapée ; filtres et six tris.
- **La visionneuse** : l'image en grand, sa taille, son poids, ses couleurs à copier, ses voisines.
- **La presse** (`pages/presse.html`) : une image séparée en deux à quatre encres tramées, à enregistrer en PNG.
- **Le numéroteur** (`pages/numeros.html`) : un nombre écrit avec {len(C)} séries de chiffres décorés.
- **La salle d'écoute** (`pages/ecoute.html`) : un disque par morceau, avec son onde et son spectre mesurés, et un lecteur en fenêtre qui continue de jouer pendant qu'on se promène.

Vos images et vos textes ne sont envoyés nulle part. Le menu commun (scripts et styles) et l'icône du site viennent d'un autre serveur.

## La barre du haut et la console

Sept boutons toujours visibles : **Accueil**, **Calligraphie** (police du texte), **Thèmes**, **Musique** (le lecteur en fenêtre), **Console**, **Hasard** et **Spectacle**. Le thème de départ est *Galerie*. Le thème, la clarté et la police sont retenus d'une page à l'autre. `Ctrl+K` ouvre la console, qui cherche partout.

Sans action pendant {PAUSE["accueil"]} secondes sur l'accueil ({PAUSE["pages"]} ailleurs), un écran de pause donne l'heure. La console permet de l'arrêter, comme les images animées et les effets. Le réglage « moins d'animations » du système est respecté.

## Refaire le site

Il faut Python 3.12 ou plus récent avec Pillow et numpy, FFmpeg si une vidéo ou une musique change, le dossier complet avec ses images, et un fichier `_site/ecartes.local` (vide, ou une image à ne pas montrer par ligne).

```
python _site/generer.py --sans-inscription
```

Une image ajoutée dans un dossier apparaît partout ; une musique (MP3 ou MP4) posée dans `musique` aussi. Un nouveau dossier demande une ligne dans `DOSSIERS`, au début de `generer.py`. Les originaux ne sont jamais modifiés. Une copie exacte (même contenu, autre nom ou autre dossier) reste à sa place, mais n'est montrée qu'une fois : il y en a {len(images.doublons.trouver())}.

## Vérifier le site

Le banc de test reste sur l'ordinateur (`_site/tests/`). Il demande Node et Chrome :

```
node _site/tests/garde.mjs --neuf socle horsligne liens
```

## Limites

- La carte par ressemblance résume beaucoup de mesures en deux axes : elle en garde environ un tiers. Deux voisines se ressemblent souvent, pas toujours.
- La « couleur principale » est mesurée sur l'image entière, fond transparent exclu.
- Le menu commun aux sites de Pascal vient d'un autre serveur ; hors ligne, un menu local le remplace.
- Beaucoup de ces images viennent du Web et leurs auteurs ne sont pas connus. C'est aussi pour cela qu'elles ne sont pas dans le dépôt.
""")


# ------------------------------------------------------------------------------------------------ principal
def main():
    inconnues = set(sys.argv[1:]) - {"--sans-inscription"}
    if inconnues:
        sys.exit(f"Option inconnue : {', '.join(sorted(inconnues))} (option : --sans-inscription)")
    M, cats, autres = lire_collection()
    C, grs, mus = chiffres(M), graines(M), lire_musiques(M)
    # toutes les couleurs que la lumière ou le verre peuvent poser derrière un texte : couleurs des images et des thèmes
    T = np.array([hx(c) for c in sorted({c for m in M for c in m["c"]} | {c for t in themes.roue() for c in t[3]})], dtype=float)
    ambs = {k: ambiance([hx(c) for c in g["g"]], T) for k, g in grs.items()}
    pals = palettes(T)
    print(f"Profil : {len(M)} éléments en {len(cats)} dossiers (racine comprise), {poids_fr(sum(m['o'] for m in M))}, {sum(m['n'] > 1 for m in M)} animés ; {len(autres)} autres fichiers")
    print(f"Données : donnees.js {donnees(M, cats, C, grs, pals, ambs, mus) / 1e3:.0f} ko ; {len(C)} séries de chiffres ; {len(mus)} morceaux")
    page_accueil(M, cats, autres, mus)
    faites = pages_series(M, cats)
    page_presse()
    page_numeros(M, C)
    spectres(mus)
    page_ecoute(mus)
    lecteur(mus)
    lisezmoi(M, cats, C, autres, mus)
    for f in set(os.listdir(PAGES)) - {*faites, "presse.html", "numeros.html", "ecoute.html"}:   # une page d'une génération précédente devenue inutile
        if f.endswith(".html"):
            os.remove(os.path.join(PAGES, f))
    print(f"Pages : index.html · pages/ ({len(faites)} galeries, presse, numéroteur, écoute) · Bureau à {MONTEE}")
    print("Modules : " + ", ".join(k for k, v in MODULES.items() if v))
    print("Écartés : " + ", ".join(k for k, v in MODULES.items() if not v))
    print(f"Palette choisie : {PALETTE} ; thèmes : {len(pals)} du catalogue + {len(grs)} images × jour/nuit")
    print(f"Contraste (pire cas lumière {AURORE:.0%} / verre {VERRE:.0%} sur les {len(T)} couleurs distinctes de la collection) :")
    tous = {**ambs, **{k: v["a"] for k, v in pals.items()}}
    echecs = controle(tous)
    bas = sorted((k for k in tous if k != PALETTE), key=lambda k: min(tous[k][m + "_min"][x] / s for m in ("jour", "nuit") for x, s in SEUILS.items()))[:5]
    ecrire(os.path.join(SITE, "cache", "themes_a_mesurer.json"), json.dumps([PALETTE, *bas], ensure_ascii=False))
    if echecs:
        print("ÉCHECS :\n  " + "\n  ".join(echecs))
        sys.exit(1)
    print("Contraste : 0 échec")
    if "--sans-inscription" not in sys.argv:
        inscrire()
        inscrire_pauses()
        apercu()
        a = os.path.join(BIBLIO, "actualiser_sites.py")
        if os.path.isfile(a):
            subprocess.run([sys.executable, a])


if __name__ == "__main__":
    main()
