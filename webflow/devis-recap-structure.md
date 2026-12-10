# Drawer « Mon devis » (`#devis-recap`, composant FOOTER)

Ouvert par `#btn-nav-devis-number` (nav) ou tout élément `[data-devis-recap-ouvrir]`. Script : `src/devis-recap.js` et `src/devis-liste.js`, livrés dans `dist/site.js`.

## Nav (composant HEADER)

| Élément | Rôle |
| --- | --- |
| `#demande-devis-nav` | visible tant que le devis est vide |
| `#btn-nav-devis-number` | visible dès que le devis a une ligne (`html.devis-rempli`) |
| `.devis-btn-number` | reçoit le nombre de lignes |

## Drawer

```
div#devis-recap.modal_van-compatible
├─ div.modal-compat_overlay[data-modal-fermer]
└─ div.modal-compat_carte.is-devis[role=dialog]
   ├─ en-tête : titre « Mon devis » + span[data-champ="nombre"], croix a[data-modal-fermer]
   └─ div.modal-compat_scroll
      ├─ bloc info (texte fixe)
      ├─ div[data-liste="devis"]            ← lignes clonées par le script
      ├─ div[data-gabarits]                 ← jamais affiché
      │  └─ div[data-gabarit="ligne"]
      │     ├─ img[data-champ="image"]
      │     ├─ [data-champ="titre"]  a[data-action="retirer"]
      │     ├─ [data-champ="detail"]
      │     ├─ [data-champ="prix"]  [data-champ="indicatif"]
      │     ├─ a[data-action="modifier"]    ← ligne du kit seulement
      │     ├─ [data-bloc="quantite"] : a[data-action="moins"], [data-champ="quantite"], a[data-action="plus"]
      │     └─ [data-bloc="alerte"]         ← élément incompatible avec le véhicule choisi
      ├─ bloc « Ajouter d'autres éléments » (liens fixes)
      ├─ [data-champ="total"]
      └─ a[data-action="envoyer"]
```

Le script pose sur chaque ligne `data-ligne="kit" | "montage" | "element:<id>"` et la classe `est-premiere` sur la première.

## Ajouter un élément depuis une autre page

```html
<a href="#" data-devis-ajouter="<slug>" data-nom="<nom>" data-prix="<prix>"
   data-detail="<sous-titre>" data-image="<url>" data-vehicules="<slug-vehicule>,<slug-vehicule>">Ajouter à mon devis</a>
```

`data-vehicules` est facultatif : s'il est renseigné et que le véhicule de la configuration n'y figure pas, la ligne affiche l'alerte.

## Stockage

- `kapam.config.v1` : configuration du configurateur. `etat.resume.devis` porte les deux lignes (kit, pose en atelier).
- `kapam.devis.v1` : `{ elements: [{ id, nom, detail, prix, image, url, vehicules, quantite }], maj }`, 30 jours.
- Événement `kapam:devis` sur `window` à chaque changement dans l'onglet ; `storage` pour les autres onglets.

## Envoi

« Envoyer ma demande » remplit le champ caché `Recapitulatif` du formulaire de `#devis-drawer`, puis ouvre ce drawer.

## Pop-up « Comment ça marche ? »

- Lien : `a[data-lien="comment-ca-marche"]` dans le bloc info.
- Pop-up : `div[data-bloc="info-devis"]`, dernier enfant de la carte du drawer (position absolue, en bas). Masquée par `hidden` au démarrage.
- Croix : `[data-action="fermer-info"]`. Un clic ailleurs dans le drawer ou Échap la referme ; un second Échap ferme le drawer.

## Boutons d'ajout déjà branchés

- **Cartes d'accessoires** (`[data-carte="produit"]`, page Accessoires) : lien `a.boutique_carte_ajouter[data-devis-ajouter=""]`. Sans valeur, le bouton reprend `data-produit`, `data-nom`, le prix affiché (`[data-champ="prix"]`) et le visuel de la carte.
- **Fiche kit** (`[data-fiche="kit"]`, `data-slug`) : le bouton d'envoi du formulaire de sélection (« Ajouter à mon devis ») ajoute le kit avec les choix du script de la fiche (`window.kapamFiche.choix()` : finition, stratifié, housses, prix) ; sans ce script, les boutons radio cochés et `[data-champ="prix-mini"]`. Rien n'est envoyé. Webflow désactive ce bouton (contrôle anti-robot du formulaire) : le script le réactive.
- **Case montage** `[data-montage="atelier"]` : le script pose `aria-pressed` et la classe `selectionne` sur `.fiche-kit_case`, et écrit le prix de la pose dans `[data-champ="prix-montage"]` (« + 1 850 € »). Ce prix vient des paliers du CMS (variantes « Palier de prix » de l'option `montage-atelier`), lus une fois par session dans la page `/configurateur`, selon le prix du kit affiché. Case cochée : la ligne « Montage en atelier Kapam » entre dans le devis avec le kit ; si le kit y est déjà, elle entre ou sort au clic.
- Les deux groupes de boutons radio de la fiche portent le même nom dans Webflow : le script les sépare au chargement.

## Pop-up du premier ajout

Si `<html>` porte la classe `devis-onboarding-visible` au moment d'un ajout (posée par le script de `#devis-onboarding` en écoutant `kapam:devis`), le drawer ne s'ouvre pas : la pop-up prend le relais, son bouton `[data-devis-recap-ouvrir]` ouvre le drawer.
