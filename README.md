# 1648_Images_Perso_2000_2026 : « Entretoile »

1 399 images rangées en 15 dossiers, et une vidéo à part : des boutons, des bannières, des logos, des smileys, des chiffres à numéroter. Pascal Delfosse les a gardées en construisant ses sites. 167 images sont animées. Un dossier `musique` contient aussi 16 morceaux.

Dans un atelier de sérigraphie, une image est faite de points. Ici, chaque point est une image.

Le site est statique : du HTML, du CSS et du JavaScript, sans serveur ni installation. Il s'ouvre d'un double-clic sur `index.html`.

## Les images et les musiques ne sont pas dans ce dépôt

Le dépôt ne contient que les fichiers texte. Un clone affiche les pages, les textes, les noms, les couleurs mesurées et les outils, mais ni les images ni les musiques : chaque case montre à la place les deux couleurs principales de l'image absente, et la page le dit. La grande trame marche avec des points de couleur ; la presse marche avec votre propre image.

Le dossier local contient en plus :

| Dossier local | Contenu |
|---|---|
| les 15 dossiers d'images et la vidéo | 1 400 fichiers différents, 172,4 Mo |
| `musique/` | 16 morceaux différents, 348,8 Mo, 2 h 20 min |
| `_site/spectres/` | le spectre de chaque morceau (refait par `medias.py`) |
| `_site/vignettes/`, `_site/paquets/`, `_site/atlas.js`, `_site/ruban.jpg` | les versions réduites (refaites par `images.py`) |
| `_site/tests/` | le banc de test et le contrôle des liens |
| `_site/cache/` | les mesures déjà faites |

## Ce qu'on peut y faire

- **La grande trame** : les 1 400 images recomposent une image de la collection, un mot tapé ou un fichier déposé. Elles se rangent aussi par dossier ou par ressemblance.
- **Les 15 dossiers**, dès l'accueil, avec douze images de chacun ; puis des galeries de 50 images par page.
- **Toutes les images** : recherche par nom, couleur ou dossier, même mal tapée ; filtres et six tris.
- **La visionneuse** : l'image en grand, sa taille, son poids, ses couleurs à copier, ses voisines.
- **La presse** (`pages/presse.html`) : une image séparée en deux à quatre encres tramées, à enregistrer en PNG.
- **Le numéroteur** (`pages/numeros.html`) : un nombre écrit avec 13 séries de chiffres décorés.
- **La salle d'écoute** (`pages/ecoute.html`) : un disque par morceau, avec son onde et son spectre mesurés, et un lecteur en fenêtre qui continue de jouer pendant qu'on se promène.

Vos images et vos textes ne sont envoyés nulle part. Le menu commun (scripts et styles) et l'icône du site viennent d'un autre serveur.

## La barre du haut et la console

Sept boutons toujours visibles : **Accueil**, **Calligraphie** (police du texte), **Thèmes**, **Musique** (le lecteur en fenêtre), **Console**, **Hasard** et **Spectacle**. Le thème de départ est *Galerie*. Le thème, la clarté et la police sont retenus d'une page à l'autre. `Ctrl+K` ouvre la console, qui cherche partout.

Sans action pendant 75 secondes sur l'accueil (180 ailleurs), un écran de pause donne l'heure. La console permet de l'arrêter, comme les images animées et les effets. Le réglage « moins d'animations » du système est respecté.

## Refaire le site

Il faut Python 3.12 ou plus récent avec Pillow et numpy, FFmpeg si une vidéo ou une musique change, le dossier complet avec ses images, et un fichier `_site/ecartes.local` (vide, ou une image à ne pas montrer par ligne).

```
python _site/generer.py --sans-inscription
```

Une image ajoutée dans un dossier apparaît partout ; une musique (MP3 ou MP4) posée dans `musique` aussi. Un nouveau dossier demande une ligne dans `DOSSIERS`, au début de `generer.py`. Les originaux ne sont jamais modifiés. Une copie exacte (même contenu, autre nom ou autre dossier) reste à sa place, mais n'est montrée qu'une fois : il y en a 243.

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
