# Contrat de code

- Scripts classiques, `"use strict"`, aucune dépendance, aucun `fetch`, aucun module. Tout marche en `file://`.
- Ordre : `capacites.js`, `ambiances.js` (synchrones), puis `donnees.js`, `site.js`, `effets.js`, `lumiere.js`, modules (defer).
- `window.SITE` : données (`tous`, `cats`), `image(i|id)`, `src(l)`, `vue(l)`, `lien(l)`, `voir(l)`, `trouver(q)`, `paquet(i, cb)`, `toast`, `dialogue`, `reduit()`.
- `window.EFFETS` : `etat`, `lumiere`, `mur`, `spectacle`, `veille`, `gardeFou`, `trame` (fabrique : `E.trame.creer(zone, options)`), `visionneuse`.
- Un élément qui désigne une image porte `data-i="<rang>"`. Le curseur, la couleur ambiante et la visionneuse lisent cet attribut.
- Une image animée est `<img data-anime>` ; `S.figer(true)` met sa vignette fixe à la place.
- Écran de pause : `PAUSES[nom] = { entrer(decor, {zone, horloge, heure, fige, vif}), image(t), minute(txt), sortir() }`, un fichier `pause-<nom>.js` de 15 Ko au plus.
- Couleur du texte et du fond toujours posées ensemble. Couleurs fixes : nuit `#111111`, blanc `#ffffff`, rouge `#e10600`, rouge clair `#ff7a6e`, gris `#8a8a8a`.
- Les fichiers de l'utilisateur sont en lecture seule.
