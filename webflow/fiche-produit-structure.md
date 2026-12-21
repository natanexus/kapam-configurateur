# Fiche produit de la boutique : ce que le gabarit Webflow doit porter

Gabarit : **Config · Options** (`/config-options/<slug>`). Script : `dist/fiche-produit.js` (entrée `src/fiche-produit-main.js`).
Maquette validée le 21/12/2026 : Figma « Fiche produit · bloc de choix (21/12) », page 10540:108.

Sans les listes cachées ci-dessous, le script ne fait rien et la fiche reste comme aujourd'hui.

## 1. Déjà en place sur le gabarit (rien à changer)

- `section[data-fiche="accessoire"][data-slug]` : la fiche.
- `.fiche-kit_prix [data-champ="prix"]` (+ le « € » séparé, que le script masque) ; `data-remise` / `data-fin-remise` restent : le script applique la remise lui-même.
- `a.button-primary.is-fiche-acc[data-devis-ajouter]` : le bouton. Le script réécrit `data-devis-ajouter`, `data-prix`, `data-detail`, `data-vehicules` ; Mon devis les lit au clic.
- `[data-bloc="suggestions"]` avec son `h2` et son `.tag-top-title_text` : le script remplace la liste par ses cartes (P1b) et masque `[data-champ="suggestions"]`.

## 2. À ajouter dans le Designer

### Tableau de compatibilité
- Cellule « Véhicules » : `data-champ="vehicules"` sur la cellule de valeur.
- Cellule « Kits » : `data-champ="kits"`.
Le script y pose des pastilles (« Renault Trafic 3 »…) ou « Tous les véhicules ».

### Listes cachées : un bloc `div[data-cms-donnees]` (display none) dans la page, avec une Collection List par collection
Chaque item porte `data-item="<collection>"` et ses champs en attributs (Custom attributes liés au CMS), comme sur le configurateur :

| Collection | `data-item` | Attributs |
|---|---|---|
| Config · Options | `options` | data-slug, data-nom, data-section, data-statut, data-montage, data-prix-ttc, data-prix-l2, data-prix-best, data-prix-best-l2, data-prix-vw-t5, data-titre-versions ; image `img[data-champ="visuel"]` ; listes imbriquées `[data-refs="plateformes"]`, `[data-refs="nonCompatibles"]`, `[data-refs="dependDe"]`, `[data-refs="kits"]`, **`[data-refs="souvent"]`** (champ « Souvent ajouté avec »), chaque item `[data-ref=<slug>]` |
| Config · Variantes | `variantes` | data-slug, data-nom, data-option, data-type, data-prix-ttc, data-prix-best, data-marque, data-sauf-marque, data-plateforme, data-ordre |
| Config · Grille prix options | `grille-options` | data-slug, data-option, data-plateforme, data-gabarit, data-libelle, data-prix, data-ordre, data-statut |
| Config · Véhicules | `vehicules` | data-slug, data-marque, data-modele, data-millesime, data-plateforme, data-statut |
| Config · Longueurs | `longueurs` | data-slug, data-vehicule, data-etiquette, data-gabarit, data-ordre |
| Marques | `marques` | data-slug, data-nom |
| Config · Kits | `kits` | data-slug, data-nom |
| Config · Nuanciers | `nuanciers` | data-slug, data-nom, data-nuancier, data-supplement, data-ordre, data-statut |
| Config · Décors | `decors` | data-slug, data-nom, data-gamme, data-ordre, data-statut ; `img[data-champ="visuel"]` ; `[data-champ="couleur"]` (fond lié à Couleur) |

Point de départ : le bloc `[data-cms-donnees]` de la page **/boutique/accessoires** porte déjà marques, véhicules, longueurs, options et variantes avec ces attributs. Le copier dans le gabarit, puis :
- options : **ne pas filtrer** la liste (les recommandations peuvent viser une autre section) ; ajouter l'image `visuel` et les listes imbriquées `nonCompatibles` (« Non compatible avec »), `dependDe` (« Dépend de ») et `souvent` (« Souvent ajouté avec ») ;
- ajouter les listes `grille-options`, `nuanciers` et `decors` (les deux dernières existent sur le configurateur).

Limites Webflow : 100 items par liste, 20 listes imbriquées par page.

### Nuancier de sol (décoration plancher)
Ajouter la valeur **« Sol »** au champ « Nuancier » de Config · Nuanciers, et y ranger les gammes de sol. Sans elles, la fiche affiche « Le coloris se choisit avec l'atelier ».

### Script
Avant `</body>` du gabarit : `dist/fiche-produit.js` épinglé au commit (jsDelivr), après `remises.js`. Retirer de l'embed du gabarit la partie « suggestions » (même section, 4 premiers) ; garder galerie et modale.

## 3. Ce que fait le script
- Versions (Variantes « Choix unique » ou « Cases »), ou choix de la grille de prix quand plusieurs lignes valent pour le véhicule.
- Finition Soft / Best si le produit a un prix Best ; en Best, nuancier du stratifié avec le supplément de la gamme.
- Véhicule : marque, modèle, et Longueur seulement si le prix en dépend (option B du 21/12) ; « Effacer » ; mémoire partagée avec les fiches kit (`kapam.compat.choix`, `kapam.compat.vehicule`) et la longueur (`kapam.compat.longueur`).
- Non compatible : message rouge, modèles prévus, bouton désactivé, « Voir les accessoires pour votre … ».
- Produit « Atelier uniquement » : encart, et rappel de « Dépend de ».
- Sous le bouton : « Ajouté avec : … ».
- Recommandations : « Dépend de » (Nécessaire), puis « Souvent ajouté avec », puis même section ; sans retirés, incompatibles, atelier (sauf sur une fiche atelier) ni produits déjà dans Mon devis ; 4 au plus.
