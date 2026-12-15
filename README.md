# Configurateur Kapam — code Webflow

Logique du configurateur, reprise du prototype du 28/09/2026, sur les données du CMS Webflow (collections `Config ·`).

```
npm install
npm test        # règles + non-régression contre le prototype
npm run build   # dist/main.js, servi par jsDelivr (tag de version, jamais @main)
```

## Branches (15/12/2026)

Une seule branche de travail : `main`. La branche `v11` (configurateur v11, « Mon devis », fiche kit) y a été fusionnée le 15/12/2026 ; elle reste en place mais ne sert plus. Tous les scripts du site (`configurateur.js`, `site.js`, `boutique.js`, `recherche.js`) se construisent depuis `main` et s'épinglent sur un commit de `main`.

## Structure

| Fichier | Rôle |
|---|---|
| `src/config.js` | Ce qui n'est pas dans le CMS : slugs lus par le code, sections, nuanciers, clé de stockage |
| `src/catalogue.js` | Format du catalogue (listes à plat du CMS) et `indexer()` : jointures par slug |
| `src/regles.js` | Fonctions pures : `disponibilite`, `prixOption`, `prixKit`, `grilleKit`, `devis`, `palierMontage`, `lignesImposees`, `nettoyer`… |
| `src/lecture-cms.js` | `lireCatalogue()` : lit les listes CMS cachées de la page et produit le catalogue brut |
| `src/format.js` | Euros (espaces insécables), pluriels, libellés des lignes du devis, récapitulatif texte |
| `src/etat.js` | localStorage (`kapam.config.v1`, 30 jours), synchronisation entre onglets |
| `src/vues.js` | `creerApp()` : clone les gabarits, remplit les `data-champ`, pose les états, gère les clics et le formulaire |
| `src/boutique.js` | Filtres des pages catégorie de la boutique : `kitVisible`, `prixCarte`, `compteur`, `chips`, état ↔ URL, `creerBoutique()` |
| `src/devis.js`                                                         | Modale « Demander un devis » (composant Footer, toutes les pages) : hub des formules, aide au choix, présentation, formulaires, confirmation ; `lireFormules`, `recommander`, `creerDevis` |
| `src/devis-main.js`                                                    | Point d'entrée du code du site (`dist/site.js`) : lecture de `[data-devis-donnees]` → `creerDevis().rendre()` ; expose `window.kapamDevis` |
| `src/boutique-main.js` | Point d'entrée des pages boutique (`dist/boutique.js`) : lecture du CMS → `indexer` → `creerBoutique().rendre()` ; expose `window.kapamBoutique` |
| `src/recherche.js` | Recherche du site : `lireIndex`, `chercher`, `compter`, `creerPage()` (page /recherche), `creerPanneau()` (panneau de la nav), `telechargerIndex()` |
| `src/recherche-main.js` | Point d'entrée de la recherche (`dist/recherche.js`), chargé sur toutes les pages ; expose `window.kapamRecherche` |
| `src/main.js` | Point d'entrée : lecture du CMS → `indexer` → état → `creerApp().rendre()` ; expose `window.kapamConfigurateur` |
| `src/3d.js`, `src/3d-correspondance.js` | Scène 3D (three.js, chunk `dist/3d.js` chargé à l'étape 2.1 si le kit a un GLB) ; pièces par objets vides `opt-<slug>`, secours par nom |
| `scripts/` | `glb-exemple.mjs` (GLB de test), `page-test.mjs` + `fumee.mjs` (`npm run page-test` : page locale + Chromium headless) |
| `webflow/code-head.html`, `webflow/code-footer.html` | Code à coller dans les paramètres de la page Webflow « Configurateur » (style anti-flash, balise script) |
| `webflow/boutique-code-head.html`, `webflow/boutique-code-footer.html` | Même chose pour la page « Kits d'aménagement » de la boutique |
| `test/reference-prototype.js` | Fonctions du prototype recopiées telles quelles (référence) |
| `test/adaptateur.js` | Catalogue prototype → format CMS, avec les choix de la migration du 20/10 |
| `test/regles.test.js` | Cas Notion, décisions, 4 000 configurations comparées au prototype, mots interdits |
| `test/lecture-cms.test.js` | Lecture d'un extrait HTML tel que Webflow le publie |
| `test/devis.test.js`, `test/fixtures/devis.html`                      | Modale de devis : lecture des formules, recommandation, parcours, formulaires en cascade, configuration jointe, confirmation, mots interdits |
| `test/boutique.test.js` | Règles de filtrage (véhicule, finition, budget, compteurs, URL) et parcours sur une page boutique réduite |
| `test/recherche.test.js` | Recherche : index, pertinence, filtres, « charger plus », état vide, panneau et suggestions |
| `test/fixtures/page.html`, `test/vues.test.js` | Copie structurelle de la page Webflow et parcours complet (marque → devis → confirmation) |

## Écarts volontaires avec le prototype

- Véhicule sans grille de prix : prix du kit inconnu (« prix à compléter »), plus de prix « maquette ».
- Option, version ou gamme sans prix : masquée (décision du 20/10/2026).
- Montage et VASP trouvés par slug, prix VW T5 par plateforme `vw-t5`, versions filtrées par marque / plateforme (champs Variantes).
- État : slugs partout (`versions`, `cases`) au lieu des libellés.
- Les lignes du devis sont structurées (`type`, `montant`, …) : les libellés sont écrits par les vues.

## Contrat avec la page Webflow « Configurateur »

| Sélecteur | Rôle |
|---|---|
| `[data-configurateur]` | Racine de l'application |
| `[data-etape="1.1" … "3.2"]` | Étapes (index 0 à 5 dans l'état) ; le script masque les inactives (`hidden`). `data-scene` = scène de gauche, `data-suivante` = libellé de la barre basse. 3.2 vit dans le bloc de confirmation du formulaire |
| `[data-scene="marques\|modeles\|vehicule\|3d"]` | Contenus de la scène de gauche |
| `[data-liste="…"]` | Conteneurs remplis par clonage (marques, modeles, longueurs, kits, finitions, upsell, nuanciers, options, postes-imposes, vasp, preparation, recap, resume-demande, recommandes) |
| `[data-section="…"]` | Bloc d'options d'une section CMS (clé = nom de section en slug) |
| `[data-bloc="…"]` | Blocs affichés ou non selon l'état (pas-encore, hors-liste, montage, detail-pose, vasp, preparation, recap, couleurs) |
| `[data-champ="…"]` | Texte ou image à remplir (compteur, total, nom-kit, etape-suivante, total-soi-meme, total-atelier…) |
| `[data-action="…"]` | Boutons : precedent, suivant, ouvrir-resume, hors-liste, changer-vehicule, comparer-kits, demander-devis, detail-option, ajouter |
| `[data-situation]`, `[data-montage]`, `[data-demande]` | Choix statiques |
| `[data-gabarits] [data-gabarit="…"]` | Gabarits cachés : carte, choix, ligne-option, case-version, select-versions, pastille, ligne-recap, upsell |
| `#demande-devis` | Formulaire natif « Demande de devis » ; champs cachés `[data-champ-form]` (type, reference, vehicule, total, recap, config) ; `[data-coord]` sur les champs visibles |
| `[data-cms-donnees] [data-item]` | Listes CMS cachées, lues par `lireCatalogue()` |
| `[data-zone="confirmation"]` | Bloc de succès du formulaire Webflow : quand il s'affiche, le script passe à 3.2 |

Attributs posés par le script sur les clones : `data-marque`, `data-vehicule`, `data-longueur`, `data-kit`, `data-finition`, `data-option`, `data-version` (choix unique), `data-case` (cases cumulables), `data-nuance` + `data-valeur`, `data-vasp`.

États (classes combo) : `selectionne`, `bloque`, `inclus`. Masquage par l'attribut `hidden` (le style du head le rend prioritaire sur les classes).

Évènements émis sur `[data-configurateur]` : `kapam:configuration` (à chaque rendu, `detail = { etat, devis }`, pour le module 3D et le drawer), `kapam:comparer-kits`, `kapam:detail-option`.

## Mise en place dans Webflow

1. Coller `webflow/code-head.html` dans le head de la page et `webflow/code-footer.html` avant `</body>` (version jsDelivr épinglée).
2. Les réglages du formulaire (adresse de notification, réponse automatique) se font dans Webflow → Forms ; le script remplit les champs cachés `data-champ-form` avant l'envoi.

## 3D

- GLB du kit : champ CMS « GLB » (collection Kits), compressé avec `npx gltf-transform meshopt entree.glb sortie.glb`, hébergé dans `assets/` du dépôt (jsDelivr).
- Dans Blender, les pièces d'une option sont regroupées sous un objet vide `opt-<slug 3D>` (champ « Slug 3D » de l'option, sinon son slug). Tant que ce n'est pas fait, `3d-correspondance.js` relie par nom, comme le prototype.
- Le bois prend la teinte de la finition (champ « Teinte »). Clic sur le titre d'une option reliée : la caméra la vise (fantôme 3,5 s si non retenue).
- Classes (créées dans le Designer le 21/10) : `config_scene3d_canvas`, `config_scene3d_vues`, `config_scene3d_vue` + combo `selectionne` (bouton de vue actif).

## À venir

Drawers (résumé, détail d'option, comparateur de kits), nuanciers avec décors quand Willy fournit références et photos, lot mobile.

## Navigation et en-tête de la v11 (15/12/2026)

- `.config_header` (bloc Webflow en tête de page) : le script remplace son contenu par le logo Kapam (lien vers l'accueil), les étapes Véhicule / Aménagement / Coordonnées (ordinateur ; une étape faite se rouvre d'un clic) et « Une question ? » (lien vers /contact). Le texte posé dans le Designer n'est plus affiché.
- Lien de retour au-dessus du titre (`.cfg_retour-etape`, `data-action="retour-etape"`) : créé par le script dans `.cfg_tete` et dans `.config_step_head` ; libellé selon l'étape précédente (« Toutes les marques », « Véhicule : … », « Votre configuration »).
- Bouton retour de la barre : rubrique précédente à l'étape 2.1 (libellé = nom court de la rubrique), sinon l'étape précédente ; masqué en 1.1.
- Historique : une entrée par étape (`history.state.kapamEtape`) ; le bouton précédent du navigateur revient à l'étape d'avant.
- Titres d'étape (`data-titre-etape`) : `{marque}` est remplacé, comme dans `data-chapo-etape`.
- Ordinateur (≥ 992 px) : la barre devient le pied de la colonne de droite (prix, mention, « Détail du devis », retour et suivant) et la 3D prend toute la hauteur ; styles dans `src/v11/styles.js`.


## Retours mobile de Thomas (15/12/2026, 13 h 43)

- Barre du bas sur téléphone : marges de 20 px sur les côtés, 16 px en bas, boutons de 44 px. `main.js` ajoute `viewport-fit=cover` à la balise viewport pour qu'iOS donne la zone de l'indicateur d'accueil (`env(safe-area-inset-bottom)`), ajoutée sous la barre et sous le pied du volet « Résumé ». En paysage, l'en-tête et l'application s'écartent de l'encoche.
- « Je ne connais pas ma longueur » : nouvelle demande `longueur` (textes dans `DEMANDE_LONGUEUR`, `src/v11/config.js`). Récap : « Conseil (longueur à confirmer) », véhicule « … · longueur à confirmer ». Sans devis chiffré, le bloc « Total » et « Voir le détail de ma configuration » sont masqués ; la ligne « Situation » n'apparaît que si elle est renseignée.
- Véhicule hors liste : champs avec la classe Webflow `cfg-champ` (dessin des coordonnées), une colonne sur téléphone, libellés reliés, clavier numérique pour l'année ; la barre est masquée tant que le formulaire est ouvert.
- « Mon devis » : sans visuel sur l'option « Montage atelier » du CMS, la ligne « Kapam monte à l'atelier » reçoit `IMAGE_MONTAGE` (clé Phosphor « wrench », licence MIT).
- Drawer « Mon devis » sur téléphone : `webflow/devis-mobile.js`, styles seulement, chargé par le script enregistré Webflow KapamDevisMobile (en-tête du site, épinglé sur un commit). Textes en px (la racine du site passe à 10,5 px sous 768 px), cibles de 44 px, sous-total et bouton d'envoi collés en bas, vignette de secours pour une ligne sans visuel. `site.js` n'est pas modifié.

## Contrat avec les pages boutique « Kits d'aménagement » (/boutique/kits-amenagement) et « Accessoires » (/boutique/accessoires)

`dist/boutique.js` partage `lecture-cms.js`, `catalogue.js`, `regles.js` et `format.js` avec le configurateur : même zone `[data-cms-donnees]` (marques, véhicules + kits imbriqués, longueurs, grille, groupes), mêmes attributs.

| Sélecteur | Rôle |
|---|---|
| `[data-boutique="kits"\|"produits"]` | Racine (le `container-medium` de la section Filtre) ; la valeur choisit le mode (`MODES` dans `boutique.js`) |
| `[data-mot="équipement"]` | Facultatif, sur la racine : mot des compteurs (`compteur`, `compteur-haut`) et du message vide à la place de celui du mode. Posé sur /boutique/pieces-et-electricite ; sans lui, « accessoire » |
| `[data-carte="produit"] data-produit` | Carte d'un accessoire (liste CMS Config · Options filtrée sur Catégorie boutique = Accessoires), mêmes `[data-champ]` que la carte kit |
| `[data-filtre="type"\|"kit"] [data-valeur]` | Page Accessoires : Type (slug de la section) et Compatible avec mon kit (slug du kit) remplacent Agencement / Finition |
| `[data-tuile-edito="6"]` | Tuile éditoriale : déplacée après la 6e carte visible, masquée s'il y a 6 cartes ou moins |
| `[data-liste="pagination"]` | Page Accessoires : 12 cartes par page, boutons construits par le script (`?page=N`) ; un changement de filtre revient en page 1 |
| `[data-carte="kit"] data-kit` | Carte rendue par la liste CMS Config · Kits ; `[data-champ="nom"\|"prix"\|"chip"\|"badge"]` remplis par le script. Le script masque l'item `.w-dyn-item` (`hidden`) et réordonne la liste `[data-liste="kits"]` |
| `[data-filtre="marque"\|"modele"\|"longueur"]` | Selects en cascade, options construites depuis le catalogue. Chaque select natif (classe `boutique_select_natif`) est transparent, posé sur sa boîte `[data-select]` (classe `boutique_select`) : le script recopie l'option choisie dans `[data-champ="libelle-select"]` et pose la classe `desactive` quand le select est désactivé |
| `[data-filtre="agencement"\|"finition"\|"budget"\|"delai"] [data-valeur]` | Boutons à cocher (classe `selectionne`, `aria-pressed`) ; `[data-champ="compteur"]` = kits visibles si l'on cochait la valeur |
| `[data-filtre="pose"]` | Interrupteur (`aria-checked`, classe `selectionne` sur `[data-champ="switch"]` et `[data-champ="switch-bouton"]`) |
| `[data-filtre="recherche"]`, `[data-filtre="tri"]` | Recherche (nom + sous-libellé, sans accents) et tri (pertinence = ordre CMS, prix croissant / décroissant) |
| `[data-action="plier"]` | Tête d'accordéon. Tous les groupes sont fermés au chargement. État lu dans `aria-expanded` ; le corps `:scope > .boutique_groupe_corps` est masqué par `hidden` + `display:none` en ligne (indépendant du style du head) ; icône `+` fermé, `−` ouvert |
| `[data-action="tout-effacer"]`, `[data-action="filtres"]`, `[data-action="retirer"]` | Tout effacer, afficher/masquer le rail, chip × |
| `[data-liste="chips"]`, `[data-champ="etat-filtres"\|"compteur"\|"compteur-haut"]` | Filtres actifs et compteurs |
| `[data-bloc="aucun-resultat"] [data-champ="justification"]` | Bloc vide, phrase construite depuis les filtres |

Règles : un kit est visible s'il est proposé sur le véhicule (ou l'un des véhicules de la marque) choisi, et s'il a au moins une ligne de grille dans les finitions cochées. Prix de la carte : prix exact quand véhicule + longueur + une finition sont connus, sinon le prix le plus bas de la grille dans le périmètre (sans mention « à partir de », comme sur la maquette), sinon « prix à compléter » (véhicule sans grille). Le filtre Budget compare sur ce prix et exclut les prix inconnus. Délai et Pose n'ont pas de données pour les kits : les groupes restent masqués. Les filtres sont recopiés dans l'URL (`?marque=…&modele=…&longueur=…&agencement=…&finition=…&type=…&kit=…&budget=…&tri=…&page=…&q=…`).

Accessoires : un produit est visible s'il n'est pas « Imposé en atelier », si sa plateforme requise (le cas échéant) est celle du véhicule filtré, et si l'un de ses kits compatibles (le cas échéant) est proposé sur le véhicule ou la marque. Prix de la carte : le plus bas de ses déclinaisons (versions, Best, L2, VW T5) dans le périmètre filtré. La zone cachée de cette page contient Options (catégorie Accessoires, avec kits / plateformes / finitions imbriqués) et Variantes, en plus des listes communes.

## Contrat avec la recherche (page /recherche et panneau de la nav)

`dist/recherche.js` est chargé sur toutes les pages par un embed du composant HEADER. Les résultats sont des cartes Webflow natives posées sur la page `/recherche` (listes CMS + cartes statiques pour les pages) : le script ne fait que les trier (`order`), les masquer (`hidden`), les compter et poser leurs liens. Sur les autres pages, le panneau télécharge `/recherche` une fois et lit ses cartes.

| Attribut | Rôle |
|---|---|
| `[data-recherche="page"]` | Racine de la page de résultats. Lit `?q=` et `?type=` |
| `[data-recherche="panneau"] data-page="/recherche"` | Racine du panneau (dans HEADER). Classe `is-ouvert` quand il est ouvert, `recherche-ouverte` sur `<html>` |
| `#search-btn`, `#search-btn-mobile`, `[data-recherche-ouvrir]` | Ouvrent ou ferment le panneau. `[data-recherche-fermer]` (le fond) et Échap le ferment |
| `[data-recherche-champ]` | Champ de saisie (un dans la page, un dans le panneau) |
| `[data-si="…"]` | Bloc affiché selon l'état. Page : `chargement`, `initial`, `resultats`, `vide`. Panneau : `initial`, `suggestions`, `aucune` |
| `[data-resultat="kit\|accessoire\|piece\|van\|realisation\|page"]` | Carte de résultat. Enfants `[data-champ="titre"]`, `"description"`, `"ligne3"`, `"prix"` ; `data-texte` (texte cherché en plus), `data-statut` (« Retiré » et « À créer » sont ignorés) |
| `data-slug` sur la carte + `data-base="/config-kits"` sur la liste | Adresse de la carte quand son lien n'est pas lié dans Webflow |
| `[data-filtre-type="tout\|kit\|…"]` + `[data-champ="compteur"]` | Filtres : classe `is-actif`, masqués quand leur compte est nul |
| `[data-champ="titre-resultats"]`, `"titre-vide"`, `"compteur-affiches"` | Textes écrits par le script |
| `[data-bloc="charger-plus"]` + `[data-action="charger-plus"]` | Six résultats de plus par clic |
| `[data-recherche-tag]` | Recherche fréquente : remplit le champ |
| `[data-liste="suggestions"]` + `[data-gabarit="suggestion"]` (`[data-champ="libelle"]`) | Suggestions du panneau, quatre au plus, clonées depuis le gabarit |
| `[data-action="voir-tout"]` (`[data-champ="voir-tout"]`), `[data-champ="aucune"]` | Lien vers la page de résultats, message sans résultat |
