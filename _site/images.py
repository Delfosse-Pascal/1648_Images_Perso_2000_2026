# -*- coding: utf-8 -*-
"""Mesures des images de la collection (lecture seule) et petites copies pour le site.  python _site/images.py [--force]

Écrit : cache/mesures.json (taille, vues, couleurs, voisines, place sur la carte), vignettes/*.webp, atlas.js, ruban.jpg, paquets/*.js.
Un fichier déjà mesuré ne l'est plus tant que son poids et sa date ne changent pas.
"""
import base64
import concurrent.futures as cf
import hashlib
import io
import json
import math
import os
import re
import shutil
import subprocess
import sys

import numpy as np
from PIL import Image, ImageDraw

import doublons

ICI = os.path.dirname(os.path.abspath(__file__))
RACINE = os.path.dirname(ICI)
SORTIE = os.path.join(ICI, "cache", "mesures.json")
VIGNETTES = os.path.join(ICI, "vignettes")
PAQUETS = os.path.join(ICI, "paquets")
IMAGES, VIDEOS = (".gif", ".png", ".jpg", ".jpeg", ".webp", ".bmp", ".ico"), (".mp4", ".webm")
FF = os.path.dirname(shutil.which("ffmpeg") or "") or r"C:\Program Files\Video Thumbnails Maker\FFmpeg\x64"   # sert aux vidéos seulement
COTE, MARGE = 48, 2       # case de l'atlas ; la marge évite qu'une case déborde sur sa voisine quand la carte graphique réduit
GRANDE = 512              # au-delà, la galerie montre une vignette
PAR_PAQUET = 50           # images par paquet base64 (la presse et le numéroteur)
RUBAN = 40                # px par image ; un JPEG s'arrête à 65 535 px
Image.MAX_IMAGE_PIXELS = 60_000_000

# Nom français de la couleur dominante : (nom, teinte OKLCH de départ, de fin) pour les couleurs vives
FAMILLES = ["rouge", "orange", "jaune", "vert", "turquoise", "bleu", "violet", "rose", "brun", "noir", "gris", "blanc"]


def oklab(rgb):
    """Tableau (n, 3) sRGB 0-255 → OKLab."""
    c = np.asarray(rgb, float) / 255
    c = np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
    m = c @ np.array([[0.4122214708, 0.2119034982, 0.0883024619], [0.5363325363, 0.6806995451, 0.2817188376], [0.0514459929, 0.1073969566, 0.6299787005]])
    return np.cbrt(m) @ np.array([[0.2104542553, 1.9779984951, 0.0259040371], [0.7936177850, -2.4285922050, 0.7827717662], [-0.0040720468, 0.4505937099, -0.8086757660]])


def teinte(rgb):
    """Indice dans FAMILLES."""
    L, a, b = oklab([rgb])[0]
    c, h = math.hypot(a, b), math.degrees(math.atan2(b, a)) % 360
    if L < 0.24:
        return 9
    if c < 0.035:
        return 9 if L < 0.36 else 11 if L > 0.92 else 10
    if (25 <= h < 100) and L < 0.52 and c < 0.14:
        return 8
    for k, fin in ((7, 12), (0, 38), (1, 75), (2, 112), (3, 160), (4, 215), (5, 278), (6, 322), (7, 361)):
        if h < fin:
            return k


assert [FAMILLES[teinte(c)] for c in ((230, 20, 20), (255, 140, 0), (250, 230, 20), (30, 160, 40), (0, 200, 190), (30, 60, 220), (130, 40, 210), (255, 90, 180), (0, 0, 0), (128, 128, 128), (255, 255, 255), (96, 56, 24))] == \
    ["rouge", "orange", "jaune", "vert", "turquoise", "bleu", "violet", "rose", "noir", "gris", "blanc", "brun"]


def naturel(s):
    return [int(x) if x.isdigit() else x.lower() for x in re.split(r"(\d+)", s)]


def lisible(ch):
    """Une vraie image ? (Logoban/favicon.ico porte une extension d'image sans en être une.)"""
    if ch.lower().endswith(VIDEOS):
        return True
    try:
        with Image.open(ch) as im:
            return min(im.size) > 0
    except OSError:
        return False


def ecartes():
    """Fichiers à ne jamais montrer (papiers personnels), un chemin par ligne dans _site/ecartes.local. Le fichier n'est pas publié : s'il manque, on s'arrête."""
    p = os.path.join(ICI, "ecartes.local")
    if not os.path.isfile(p):
        raise SystemExit(f"{p} manque : y écrire les images à ne pas montrer, une par ligne (ou le laisser vide).")
    with open(p, encoding="utf-8-sig") as f:
        l = {x.strip().replace("\\", "/") for x in f if x.strip()}
    for x in l:
        if not os.path.isfile(os.path.join(RACINE, x)) or os.path.basename(x) not in os.listdir(os.path.dirname(os.path.join(RACINE, x))):
            raise SystemExit(f"_site/ecartes.local : aucun fichier « {x} » (écrire Dossier/nom.ext, avec les mêmes majuscules)")
    return l


def liste():
    """(dossier, sous-dossier, chemin relatif) : la racine d'abord, puis chaque dossier, ses fichiers, puis ses sous-dossiers."""
    res, autres, prives = [], [], ecartes() | {c for c, *_ in doublons.trouver()}   # une copie exacte n'est montrée qu'une fois
    for d, sous, fs in os.walk(RACINE):
        sous[:] = sorted((s for s in sous if not (d == RACINE and s in ("_site", "pages", ".git", "musique"))), key=naturel)
        r = os.path.relpath(d, RACINE).replace("\\", "/")
        p = [] if r == "." else r.split("/")
        for f in sorted(fs, key=naturel):
            rel = "/".join([*p, f])
            if rel in prives or not p and f in ("index.html", ".gitignore", "README.md"):
                continue
            if f.lower().endswith(IMAGES + VIDEOS) and lisible(os.path.join(d, f)):
                res.append((p[0] if p else "", "/".join(p[1:]), rel))
            elif f.lower() not in ("thumbs.db", "desktop.ini"):
                autres.append(rel)
    return res, autres


def vues(im):
    for k in range(getattr(im, "n_frames", 1)):
        try:
            im.seek(k)
            yield im.convert("RGBA"), im.info.get("duration", 0) or 0
        except (OSError, EOFError):   # vue tronquée : le navigateur garde la précédente
            return


def ouvrir(rel):
    """→ (vues RGBA, durée de boucle en ms, nombre de vues) ; au plus 24 vues gardées en mémoire."""
    ch = os.path.join(RACINE, rel)
    if rel.lower().endswith(VIDEOS):
        o = subprocess.run([os.path.join(FF, "ffprobe.exe"), "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height,nb_frames:format=duration", "-of", "json", ch], capture_output=True, text=True, check=True)
        j = json.loads(o.stdout)
        p = subprocess.run([os.path.join(FF, "ffmpeg.exe"), "-v", "error", "-ss", str(float(j["format"]["duration"]) / 3), "-i", ch, "-frames:v", "1", "-f", "image2pipe", "-c:v", "png", "-"], capture_output=True, check=True)
        return [Image.open(io.BytesIO(p.stdout)).convert("RGBA")], round(float(j["format"]["duration"]) * 1000), int(j["streams"][0].get("nb_frames", 1))
    im = Image.open(ch)
    n, pas = getattr(im, "n_frames", 1) if not rel.lower().endswith(".ico") else 1, 1
    if n == 1:
        return [im.convert("RGBA")], 0, 1
    pas, l, ms, lues = max(1, math.ceil(n / 24)), [], 0, 0
    for k, (v, d) in enumerate(vues(im)):
        ms += 100 if d <= 10 else d   # règle des navigateurs : 0 ou 10 ms vaut 100 ms
        lues += 1
        if k % pas == 0:
            l.append(v)
    return l, ms if lues > 1 else 0, lues


def png(im):
    b = io.BytesIO()
    im.save(b, "PNG")
    return b.getvalue()


def reduire(im, cote):
    z = min(1, cote / max(im.size))
    return im if z == 1 else im.convert("RGBa").resize([max(1, round(c * z)) for c in im.size], Image.Resampling.LANCZOS).convert("RGBA")


def webp(im, q=82):
    b = io.BytesIO()
    im.save(b, "WEBP", quality=q, alpha_quality=88, method=4)
    return b.getvalue()


def mesurer(t):
    dos, sous, rel = t
    ch = os.path.join(RACINE, rel)
    vs, ms, n = ouvrir(rel)
    pleins = [int((np.asarray(v.getchannel("A")) > 128).sum()) for v in vs]
    v = vs[int(np.argmax(pleins))]
    w, h = v.size
    a = np.asarray(reduire(v, 400)).reshape(-1, 4)
    pix = a[a[:, 3] > 128][:, :3]
    if not len(pix):   # image entièrement transparente
        pix = np.array([[128, 128, 128]], dtype=np.uint8)
    p24 = [np.asarray(x.resize((64, 64)).convert("RGB")).astype(int) for x in vs]
    mouv = float(np.mean([np.abs(p24[k] - p24[k - 1]).mean() for k in range(1, len(p24))])) / 255 if len(p24) > 1 else 0.0
    q = Image.fromarray(pix.reshape(1, -1, 3)).quantize(6, Image.Quantize.MEDIANCUT)
    nb = np.bincount(np.asarray(q).ravel())
    p = np.array(q.getpalette()[:3 * len(nb)]).reshape(-1, 3)
    lab = oklab(p)
    ordre = np.argsort(-(nb / nb.sum()) * (0.15 + np.hypot(lab[:, 1], lab[:, 2]) * 5))   # une couleur vive passe devant un grand aplat gris
    choix = [int(ordre[0])]
    for k in ordre[1:]:
        if len(choix) < 3 and nb[k] and min(np.linalg.norm(lab[k] - lab[j]) for j in choix) > 0.08:
            choix.append(int(k))
    while len(choix) < 3:
        choix.append(choix[-1])
    lp = oklab(pix)
    hist = np.histogram(lp[:, 0], 32, (0, 1))[0] / len(lp)
    ent = float(-(hist[hist > 0] * np.log2(hist[hist > 0])).sum())
    plein = len(pix) / len(a)
    emp = [*lab[choix].ravel(), lp[:, 0].mean(), lp[:, 0].std(), np.hypot(lp[:, 1], lp[:, 2]).mean(), ent, 1.6 * math.log(w / h), 1.4 * math.log(w * h) / 4, plein, math.log1p(n) / 2, mouv * 4]
    lum = np.where(pix / 255 <= 0.04045, pix / 255 / 12.92, ((pix / 255 + 0.055) / 1.055) ** 2.4) @ np.array([0.2126, 0.7152, 0.0722])
    ecart = lambda fond: np.abs(np.log((lum + 0.05) / (fond + 0.05))).mean()
    ident = hashlib.sha1(rel.encode()).hexdigest()[:7]
    poids = os.path.getsize(ch)
    lourde = max(w, h) > GRANDE or poids > 400_000 or rel.lower().endswith(VIDEOS)
    if lourde or n > 1:
        with open(os.path.join(VIGNETTES, ident + ".webp"), "wb") as f:
            f.write(webp(reduire(v, GRANDE)))
    boite = v.getchannel("A").point(lambda x: 255 * (x > 24)).getbbox() or (0, 0, w, h)
    m = {"id": ident, "dos": dos, "sous": sous, "rel": rel, "o": poids, "t": int(os.path.getmtime(ch)), "w": w, "h": h, "n": n, "ms": ms, "mouv": round(mouv, 4),
         "c": ["#%02x%02x%02x" % tuple(int(x) for x in p[k]) for k in choix], "teinte": teinte(p[choix[0]]), "alpha": bool(plein < 0.985), "clair": bool(ecart(1.0) >= ecart(0.006)), "lourde": lourde, "vig": bool(lourde or n > 1), "emp": [round(float(x), 4) for x in emp]}
    case = v.crop(boite)
    z = (COTE - 2 * MARGE) / max(case.size)
    case = case.convert("RGBa").resize([max(1, round(c * z)) for c in case.size], Image.Resampling.LANCZOS).convert("RGBA")
    return m, base64.b64encode(png(case)).decode(), base64.b64encode(webp(reduire(v, 480), 80)).decode()


def carte(l):
    """Ajoute x, y (0-1) et vois : les six images les plus proches d'après les mesures."""
    Em = np.array([m["emp"] for m in l])
    Z = (Em - Em.mean(0)) / (Em.std(0) + 1e-9)
    U, S, _ = np.linalg.svd(Z, full_matrices=False)
    part = float((S[:2] ** 2).sum() / (S ** 2).sum())
    P = U[:, :2] * S[:2]
    rang = np.argsort(np.argsort(P, axis=0), axis=0) / (len(l) - 1)   # moitié rang, moitié distance : la foule du centre s'étale
    P = 0.5 * (P - P.min(0)) / np.ptp(P, axis=0) + 0.5 * rang
    for i, m in enumerate(l):
        d = ((Z - Z[i]) ** 2).sum(1)
        d[i] = 1e9
        m.update(x=round(float(P[i, 0]), 4), y=round(float(P[i, 1]), 4), vois=[int(k) for k in np.argsort(d, kind="stable")[:6]])
    return part


def ecrire(ch, texte):
    with open(ch, "w", encoding="utf-8", newline="\n") as f:
        f.write(texte)


def mesures(force=False):
    """→ (mesures, autres fichiers). Refait tout si un fichier a changé : la carte et les voisines dépendent de l'ensemble."""
    l, autres = liste()
    cle = [[rel, os.path.getsize(os.path.join(RACINE, rel)), int(os.path.getmtime(os.path.join(RACINE, rel)))] for _, _, rel in l]
    if not force and os.path.exists(SORTIE):
        with open(SORTIE, encoding="utf-8") as f:
            c = json.load(f)
        if [[m["rel"], m["o"], m["t"]] for m in c] == cle:
            return c, autres
    for d in (VIGNETTES, PAQUETS, os.path.dirname(SORTIE)):
        os.makedirs(d, exist_ok=True)
    with cf.ProcessPoolExecutor(min(6, max(1, (os.cpu_count() or 2) // 2))) as ex:
        res = list(ex.map(mesurer, l, chunksize=8))
    ms = [r[0] for r in res]
    assert len({m["id"] for m in ms}) == len(ms), "deux identifiants égaux : allonger l'empreinte"
    garder = {m["id"] + ".webp" for m in ms if m["vig"]}
    for f in set(os.listdir(VIGNETTES)) - garder:
        os.remove(os.path.join(VIGNETTES, f))
    print(f"carte : {carte(ms):.0%} de la variance sur deux axes")
    atlas([r[1] for r in res])
    for f in set(os.listdir(PAQUETS)) - {f"p{k}.js" for k in range(math.ceil(len(res) / PAR_PAQUET))}:
        os.remove(os.path.join(PAQUETS, f))
    for k in range(0, len(res), PAR_PAQUET):
        ecrire(os.path.join(PAQUETS, f"p{k // PAR_PAQUET}.js"), f"(window.PAQUETS=window.PAQUETS||{{}})[{k // PAR_PAQUET}]=" + json.dumps([r[2] for r in res[k:k + PAR_PAQUET]], separators=(",", ":")) + ";\n")
    for m in ms:
        m.pop("emp")
    ecrire(SORTIE, json.dumps(ms, ensure_ascii=False, separators=(",", ":")))
    return ms, autres


def atlas(cases):
    """atlas.js (une case par image, avec sa couleur moyenne) et ruban.jpg."""
    n, cols = len(cases), math.ceil(math.sqrt(len(cases)))
    assert n * RUBAN <= 65535, f"{n} images : le ruban dépasse la largeur d'un JPEG, baisser RUBAN ici et la largeur d'une case dans site.js"
    im = Image.new("RGBA", (cols * COTE, math.ceil(n / cols) * COTE))
    ruban, moy = Image.new("RGB", (n * RUBAN, 60), "#111111"), []
    damier = ImageDraw.Draw(ruban)
    for i, c in enumerate(cases):
        v = Image.open(io.BytesIO(base64.b64decode(c))).convert("RGBA")
        im.paste(v, (i % cols * COTE + (COTE - v.width) // 2, i // cols * COTE + (COTE - v.height) // 2))
        a = np.asarray(v).reshape(-1, 4).astype(float)
        p = a[:, 3:] / 255
        rgb = (a[:, :3] * p).sum(0) / max(1e-6, p.sum())
        moy.append("%02x%02x%02x" % tuple(int(x) for x in rgb))
        if (0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2]) < 70:   # une image sombre se détache sur un gris clair
            damier.rectangle((i * RUBAN, 0, (i + 1) * RUBAN - 1, 59), fill="#bdbdbd")
        w = v.copy()
        w.thumbnail((RUBAN - 4, 52), Image.Resampling.LANCZOS)
        ruban.paste(w, (i * RUBAN + (RUBAN - w.width) // 2, (60 - w.height) // 2), w)
    b = io.BytesIO()
    im.save(b, "WEBP", quality=74, alpha_quality=80, method=6)
    ecrire(os.path.join(ICI, "atlas.js"), "window.ATLAS=" + json.dumps({"n": n, "cols": cols, "cote": COTE, "moy": "".join(moy), "src": "data:image/webp;base64," + base64.b64encode(b.getvalue()).decode()}, separators=(",", ":")) + ";\n")
    ruban.save(os.path.join(ICI, "ruban.jpg"), quality=80)
    print(f"atlas : {n} cases, {im.size[0]} × {im.size[1]} px, {b.tell() / 1e6:.1f} Mo ; ruban : {ruban.size[0]} px")


if __name__ == "__main__":
    m, autres = mesures("--force" in sys.argv)
    assert all(len(set(x["vois"])) == 6 and 0 <= x["x"] <= 1 for x in m)
    from collections import Counter
    print(len(m), "éléments,", sum(x["n"] > 1 for x in m), "animés,", sum(x["vig"] for x in m), "vignettes,", sum(x["lourde"] for x in m), "lourds ; autres fichiers :", autres)
    print(Counter(FAMILLES[x["teinte"]] for x in m))
    print(Counter((x["dos"], x["sous"]) for x in m))
