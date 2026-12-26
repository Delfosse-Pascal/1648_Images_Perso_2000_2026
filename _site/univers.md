# Entretoile : l'atelier de sérigraphie (2076)

**Idée.** Une « toile » est à la fois un tableau de Pascal, le tissu tendu d'un cadre de sérigraphie et le Web où ces images ont servi. L'entretoile est la barre qui tient un châssis. Le site est un atelier de sérigraphie où 1 401 fichiers ramassés de 2000 à 2026 servent de points d'encre.

**Projection.** 2076. L'encre est lumineuse, la toile est tissée de fibre optique. On ne tire plus sur papier : l'épreuve reste en suspension.

**Ambiance.** Nette, joueuse, encrée.

**Couleurs.** Thème 10, Galerie : rouge `#e10600`, gris `#8a8a8a`, blanc `#ffffff` ; nuit `#111111`, jour `#ffffff`. Aucun bleu dans l'interface par défaut.

**Matières du futur.** Encre de lumière (nanoparticules qui s'allument sous la racle), toile de fibre optique, verre liquide.

**Typographie.** Titres en Bahnschrift étroit et gras, comme une affiche tirée en trois passages. Texte en Segoe UI, ou la police choisie avec le bouton Aa.

**Shader.** Des flammes tramées : un champ de feu monte, dessiné par trois trames de points inclinées à 15°, 45° et 75°, une par encre. Une racle de lumière passe de temps en temps, la souris grossit les points, un clic lance une onde. 16 % au plus sous un texte.

**Signature animée.**
- Titres : trois encres décalées qui se calent l'une sur l'autre ; avant d'apparaître, chaque lettre est un point de trame.
- Passage d'une page à l'autre : la racle traverse l'écran et le couvre d'encre ; elle repart sur la page suivante.
- Barre du haut : une racle, son manche gris et sa lame rouge.
- Musique : un disque par morceau, seize anneaux de points de trame (une bande du spectre par anneau) et une peinture ronde de la collection pour étiquette.
- Allumage : trois passages d'encre, une fois par session.

**Écrans de pause.**
| Nom | Famille | Scène | Mouvement | Horloge |
|---|---|---|---|---|
| trame | mosaïque | les 1 401 images forment l'heure | les points volent à chaque minute | dessinée par les images, et en texte au pied |
| tambours | mécanique | quatre rouleaux de numéroteuse | les chiffres de Pascal tournent sur leur tambour | sur les rouleaux |
| encre | matière | l'encre traverse la toile et s'étale | des gouttes naissent, se touchent, sèchent | en réserve blanche au centre |
| affiche | typographie | une affiche en lettres géantes | trois encres glissent et se recalent | plein écran, décalée |
| sechoir | papier et ombre | des épreuves pendues à des fils | balancement, une épreuve remplacée toutes les 8 s | sur une grande feuille pendue |

**Curseur.** Une mire de calage : point exact au centre, croix fine, trois anneaux (rouge, gris, blanc) qui se décalent avec la vitesse et se recalent au repos. Quatre traits de coupe se ferment sur la carte survolée. Étiquette : nom, taille, type. Traînée de points de trame. Clic : une éclaboussure de 8 à 14 gouttes.

**Modules signature.**
1. *La grande trame* : toutes les images sont les points d'une seule image ; elles recomposent n'importe quelle image de la collection, un mot tapé ou un fichier déposé. Elle se range aussi par dossier ou par ressemblance.
2. *La presse* : une image séparée en 2 à 4 encres tramées ; on tire la racle, on change les encres (pipette), on enregistre en PNG.
3. *Le numéroteur* : un nombre composé avec les chiffres décorés de la collection, à enregistrer ou à copier en HTML.

**Vocabulaire.** La *trame* : la grille de points qui fait une image. La *racle* : la lame qui pousse l'encre. Une *épreuve* : un tirage d'essai, ici une image. Le *calage* : superposer les encres au même endroit.
Phrase d'accueil : « Dans un atelier de sérigraphie, une image est faite de points. Ici, chaque point est une image. »

**Capacités et repli.** WebGL2 (sinon aurore CSS, et la trame devient une liste de dossiers) ; popover et `corner-shape: notch` (sinon curseur système dans les fenêtres, coins droits) ; EyeDropper (sinon le choix de couleur) ; View Transitions (sinon changement direct) ; `prefers-reduced-motion` : rien ne bouge, les GIF animés sont remplacés par une vue fixe.

**Retiré du socle.**
| Élément | Pourquoi |
|---|---|
| Géode, essai de pureté, trousse, empreintes, fiches | propres aux logiciels |
| Goniomètre, agate, violet | propres à Améthystème |
| Une page par image | 1 401 images : galeries de 50 et visionneuse |

**Différences avec les univers déjà faits.** Chromatorium, Prisme symphonique et Vitralium travaillent la lumière colorée, pas l'encre ni le point. Phosphorama est un mur d'écrans cathodiques et un vectorscope ; ici les images recomposent d'autres images. Abécédragée, Montgolphabet et Calligraphe partent de la lettre. Cyanotype est un tirage photographique bleu, sans trame ni encre. Diachrome et Kinédrome partent du film. Améthystème, Cryothèque, Sélénophone, Abyssaire, Almageste, Sylphonie, Pyrophone, Grand Feu, Pentafil, Phonarium partent de la pierre, du froid, de la lune, de la mer, du ciel, de la forêt, des orgues, du four, du ballet et du son. Studio MIDI, salle de concert, laser, magie, circuit et cire n'ont aucun élément commun.
