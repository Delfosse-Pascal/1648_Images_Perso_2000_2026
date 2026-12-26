"""Écarte les copies exactes (SHA-256) dans <dossier>_DOUBLONS. Journal écrit AVANT tout déplacement.
Usage : python doublons.py [--faire]   (sans --faire : essai à blanc)"""
import csv, hashlib, re, shutil, sys
from collections import defaultdict
from pathlib import Path

RACINE = Path(__file__).resolve().parent.parent
CIBLE = RACINE.with_name(RACINE.name + "_DOUBLONS")
JOURNAL = RACINE / "_site" / "cache" / "chantier" / "journal_doublons.csv"
# Tiroirs qui portent un vrai nom de série : ils gardent l'exemplaire ; « Mélanger » le cède.
RANG = {"400_Bouton_Melanger": 9, "Logoban": 5}


def empreinte(p):
    h = hashlib.sha256()
    with open(p, "rb") as f:
        while bloc := f.read(1 << 20):
            h.update(bloc)
    return h.hexdigest()


def cle(p):
    rel = p.relative_to(RACINE)
    return (RANG.get(rel.parts[0], 0) if len(rel.parts) > 1 else 0, bool(re.search(r"copi", rel.name, re.I)),
            [(0, int(x), "") if x.isdigit() else (1, 0, x.lower()) for x in re.split(r"(\d+)", rel.as_posix()) if x])


def main():
    if JOURNAL.exists():
        sys.exit("Journal déjà présent : le tri a déjà été fait.")
    tailles, groupes = defaultdict(list), defaultdict(list)
    for p in RACINE.rglob("*"):
        if p.is_file() and p.relative_to(RACINE).parts[0] != "_site":
            tailles[p.stat().st_size].append(p)
    for ps in tailles.values():
        if len(ps) > 1:
            for p in ps:
                groupes[empreinte(p)].append(p)
    lignes = []
    for h, ps in groupes.items():
        if len(ps) > 1:
            ps.sort(key=cle)
            lignes += [(p.relative_to(RACINE).as_posix(), ps[0].relative_to(RACINE).as_posix(), p.stat().st_size, h) for p in ps[1:]]
    print(len(lignes), "copies,", round(sum(l[2] for l in lignes) / 1e6, 1), "Mo")
    if "--faire" not in sys.argv:
        for l in lignes[:6] + lignes[-6:]:
            print("  ", l[0], "→ gardé :", l[1])
        return
    CIBLE.mkdir()
    for j in (JOURNAL, CIBLE / "journal_doublons.csv"):
        with open(j, "w", newline="", encoding="utf-8-sig") as f:
            csv.writer(f, delimiter=";").writerows([("copie", "exemplaire gardé", "octets", "sha256"), *lignes])
    (CIBLE / "LISEZ-MOI.txt").write_text(
        "Copies exactes sorties de « %s ».\nChaque fichier a un jumeau identique octet pour octet, resté dans le dossier.\n"
        "journal_doublons.csv dit lequel. Pour tout remettre : replacer chaque fichier au chemin de la colonne « copie ».\n" % RACINE.name, encoding="utf-8")
    for copie, *_ in lignes:
        d = CIBLE / copie
        d.parent.mkdir(parents=True, exist_ok=True)
        shutil.move(RACINE / copie, d)
    print("déplacées :", sum(1 for p in CIBLE.rglob("*") if p.is_file()) - 2)


main()
