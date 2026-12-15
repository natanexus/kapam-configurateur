/**
 * Tables de la v11 qui ne sont pas (encore) dans le CMS. Reprises du prototype v11 (01/12/2026).
 * Les options y sont désignées par leur **slug CMS** (collection « Config · Options ») : renommer une option dans le CMS
 * ne casse rien, tant que son slug ne change pas. `test/fixtures/options-cms.json` garde la liste des slugs (08/12/2026)
 * et un test vérifie que chaque slug cité ici existe. Compositions à valider par Willy.
 */
import { slugifier } from '../catalogue.js'


/** Étapes de la page, dans l'ordre (valeur de data-etape). */
export const ETAPES = ['1.1', '1.2', '2.1', '3.1', '3.2']

/** Onglets de l'étape 2.1. */
export const GROUPES = [
  { id: 'kit', titre: 'Kit et finition', court: 'Kit' },
  { id: 'couleurs', titre: 'Couleurs et tissus', court: 'Couleurs' },
  { id: 'accessoires', titre: 'Accessoires du kit', court: 'Accessoires' },
  { id: 'preparation', titre: 'Préparation intérieure', court: 'Préparation' },
  { id: 'autonomie', titre: 'Autonomie', court: 'Autonomie' },
  { id: 'montage', titre: 'Montage', court: 'Montage' },
  { id: 'recap', titre: 'Récapitulatif', court: 'Récap' },
]

/** Sous-sections par onglet, dans l'ordre d'affichage. « noms » = slugs des noms d'options, dans l'ordre. */
export const SOUS_SECTIONS = {
  accessoires: [
    { id: 'z:cuisine', titre: 'Cuisine', noms: ['tiroir-de-rangement', 'rechaud-gaz-portable-seul', 'tablette-cuisine', 'tablette-cuisine-mado', 'grand-support-elastique-credence', 'grand-support-elastique-mado'] },
    { id: 'z:banquette', titre: 'Banquette & lit', noms: ['mousses-haute-densite', 'rallonge-de-lit-30x60', 'banquette-en-u-amovible', 'trepied-fiamma'] },
    { id: 'z:rangements', titre: 'Rangements', noms: ['meuble-haut-2-placards', 'supports-muraux', 'trappe-caisson-d', 'porte-acces-laterale-gauche', 'petit-meuble-3-etageres', 'tablette-arrd-mado', 'miroir-rond-30-cm'] },
    { id: 'z:colonne', titre: 'Colonne', noms: ['frigo-vitrifrigo-c51i', 'frigo-waeco-nrx50', 'porte-placard-frigo', 'tablette-console-frigo', 'wc-chimique', 'toilette-seche-boxio', 'porte-placard-wc', 'pack-douchette-40l'] },
  ],
  preparation: [
    { id: 'p:vitrage', titre: 'Vitrage', noms: ['vitrage-du-vehicule'] },
    { id: 'p:isolation', titre: 'Isolation', noms: ['isolation-chanvre-laine-de-mouton'] },
    { id: 'p:aeration', titre: 'Aération', noms: ['aerateur-de-toit-inox', 'grilles-aeration-74mm'] },
    { id: 'p:parois', titre: 'Habillage', noms: ['pack-habillage-parois-portes-plafond', 'kit-fixation-rideaux'] },
    { id: 'p:plancher', titre: 'Plancher', noms: ['plancher-superpan-h-deck-12mm', 'marchepied-lateral', 'finitions-retrait-separation'] },
    { id: 'p:decoration', titre: 'Murs et sols', noms: ['decoration-parois-et-portes', 'decoration-plancher'] },
  ],
  autonomie: [
    { id: 'a:electricite', titre: 'Électricité', noms: ['pack-lithium-100ah-bt', 'batterie-lithium-100ah-bt', 'pack-eclairage-led', 'prise-usb-voltmetre', 'coffret-electrique', 'pack-prise-ext-230v', 'chargeur-de-batterie', 'pack-convertisseur-12v-220v', 'prise-allume-cigare', 'pack-solaire-souple-210w'] },
    { id: 'a:eau', titre: 'Eau', noms: ['evier-bol-rond-bonde', 'robinet-contacteur-12v', 'water-pack-cuisine-20l'] },
    { id: 'a:electromenager', titre: 'Électroménager', noms: ['plaque-induction-1-foyer', 'televiseur-led-12v'] },
    { id: 'a:chauffage', titre: 'Chauffage', noms: ['chauffage-autoterm-air-2d', 'chauffage-eberspacher-airtronic-d2'] },
  ],
}
export const SOUS_AUTRES = {
  accessoires: { id: 'z:autres', titre: 'Autres options du kit', noms: [] },
  preparation: { id: 'p:autres', titre: 'Autres travaux', noms: [] },
  autonomie: { id: 'a:autres', titre: 'Autres équipements', noms: [] },
}

/** Valeur du futur champ CMS « Onglet » (en slug) → onglet. */
export const ONGLET_ID = {
  'couleurs-et-tissus': 'couleurs', 'accessoires-du-kit': 'accessoires', 'preparation-interieure': 'preparation',
  autonomie: 'autonomie', montage: 'montage', recapitulatif: 'recap',
}
/** Repli : section CMS actuelle → onglet. */
export const ONGLET_DE_SECTION = {
  'options-du-kit': 'accessoires', 'vitrage-isolation-aeration': 'preparation', 'parois-plafond-plancher': 'preparation',
  electricite: 'autonomie', 'mise-en-eau': 'autonomie', 'wc-electromenager': 'autonomie', chauffage: 'autonomie', accessoires: 'recap',
}

/** Choix exclusifs : un seul modèle à la fois. Le premier est proposé d'office. */
export const CHOIX_EXCLUSIFS = [
  { id: 'frigo', titre: 'Frigo', sous: 'Deux modèles à compression, 12/24 V', noms: ['frigo-vitrifrigo-c51i', 'frigo-waeco-nrx50'] },
  { id: 'wc', titre: 'WC', sous: 'Deux systèmes, un seul au choix', noms: ['wc-chimique', 'toilette-seche-boxio'] },
  { id: 'chauffage', titre: 'Chauffage stationnaire', sous: 'Au gazole, moteur coupé · fourniture et pose', noms: ['chauffage-autoterm-air-2d', 'chauffage-eberspacher-airtronic-d2'] },
  { id: 'batterie', titre: 'Batterie lithium 100 Ah', sous: 'Avec ou sans recharge en roulant', noms: ['pack-lithium-100ah-bt', 'batterie-lithium-100ah-bt'], reco: 'pack-lithium-100ah-bt' },
]

/** Packs de zone : somme des options gardées, sans remise. « #frigo » = un emplacement de choix exclusif. */
export const PACKS = [
  { id: 'cuisine', titre: 'Cuisine', sous: 'z:cuisine', noms: ['tiroir-de-rangement', 'tablette-cuisine', 'tablette-cuisine-mado', 'grand-support-elastique-credence', 'grand-support-elastique-mado'] },
  { id: 'banquette', titre: 'Banquette & lit', sous: 'z:banquette', noms: ['mousses-haute-densite', 'rallonge-de-lit-30x60', 'banquette-en-u-amovible', 'trepied-fiamma'] },
  { id: 'rangements', titre: 'Rangements', sous: 'z:rangements', noms: ['meuble-haut-2-placards', 'supports-muraux', 'trappe-caisson-d', 'porte-acces-laterale-gauche', 'petit-meuble-3-etageres', 'tablette-arrd-mado', 'miroir-rond-30-cm'] },
  // Pack Colonne retiré le 15/12 (décision de Thomas) : le frigo et la douchette sont passés en Autonomie, il ne restait que la tablette du frigo, le WC et sa porte.
  { id: 'autonomie', titre: 'Autonomie électrique', sous: 'a:electricite', accroche: "L'essentiel pour vivre à bord.", hors: 'Selon votre usage', noms: ['#batterie', 'pack-eclairage-led', 'prise-usb-voltmetre'] },
  { id: 'eau', titre: 'Eau', sous: 'a:eau', accroche: "L'évier, son robinet et la réserve d'eau.", noms: ['evier-bol-rond-bonde', 'robinet-contacteur-12v', 'water-pack-cuisine-20l'] },
]

/** Exemples affichés à l'étape Kit. Mis en attente au point Willy × Thomas du 14/12 : Kapam doit fournir 3 configurations types. */
export const EXEMPLES_ACTIFS = false

/** Exemples de configuration (proposés dans le prototype le 24/11, à valider par Willy). Kits par ordre de préférence. */
export const EXEMPLES = [
  { id: 'weekend', titre: 'Week-end', sous: "L'essentiel pour partir", kits: ['travel', 'mado', 'madel', 'combi'], finition: 'soft',
    noms: ['pack-eclairage-led', 'prise-usb-voltmetre', 'kit-rideaux-isolants'] },
  { id: 'famille', titre: 'Famille', sous: 'Plus de couchage et de rangement', kits: ['travel', 'madel', 'mado', 'combi'], finition: 'best',
    noms: ['lit-d-appoint-enfant', 'rallonge-de-lit-30x60', 'meuble-haut-2-placards', 'mousses-haute-densite', 'wc-chimique'] },
  { id: 'autonome', titre: 'Autonome', sous: 'Énergie, eau et froid à bord', kits: ['madel', 'mado', 'travel', 'combi'], finition: 'soft',
    noms: ['pack-lithium-100ah-bt', 'pack-solaire-souple-210w', 'pack-convertisseur-12v-220v', 'frigo-vitrifrigo-c51i', 'water-pack-cuisine-20l', 'pack-douchette-40l', 'pack-eclairage-led'] },
]
export const ICONES_EXEMPLES = {
  weekend: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M4.6 4.6l1.4 1.4M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4L6 18M18 6l1.4-1.4"/>',
  famille: '<circle cx="9" cy="8" r="3"/><path d="M3.5 20c0-3 2.5-5.5 5.5-5.5s5.5 2.5 5.5 5.5"/><circle cx="17" cy="9.5" r="2.3"/><path d="M16.3 14.6c2.5.3 4.4 2.5 4.4 5.1"/>',
  autonome: '<path d="M13 2.5 5 13.5h6l-1 8 8-11h-6z"/>',
}

/** Comparatif des kits : fiches de la boutique Kapam (export du 24/11), par slug de kit. */
export const KITS_INFO = {
  travel: { salon: 'En U, table sur pied amovible', couchage: 'Lit 125 × 185 cm', cuisine: '4 placards', rangement: 'Double colonne arrière, 3 caissons sous les assises' },
  mado: { salon: 'Banquette, table sur rail', couchage: 'Lit 2 places', cuisine: 'Discrète, sous capot', rangement: 'Meuble Mado, banquette à rangements traversants' },
  madel: { salon: 'En L, table ovale à pied pivotant', couchage: 'Lit en L, 71/135 × 183 cm', cuisine: 'Grand plan de travail, 3 placards', rangement: 'Console frigo avec trappe à ski, 2 caissons sous les assises' },
  combi: { salon: 'En U, avec table', couchage: 'Lit 2 places', cuisine: 'Îlot avec capot, derrière le siège passager', rangement: 'Colonne arrière, îlot' },
}
/** « Ce qui est inclus dans le kit » : composition par slug de kit (fiches de la boutique, export du 24/11), puis lignes communes à tous les kits. */
export const COMPOSITION_KIT = {
  travel: ['Salon en U, table amovible qui sert de support au lit', 'Lit 125 × 185 cm', 'Cuisine : 4 placards avec étagères', 'Double colonne arrière : 4 placards, emplacements frigo et WC', '3 caissons sous les assises', 'Profils de protection aux angles'],
  mado: ['Banquette à rangements traversants, convertible en lit 2 places', 'Table à manger sur rail', 'Cuisine discrète sous capot', 'Meuble Mado avec rangements', 'Couloir qui traverse le véhicule', 'Profils de protection aux angles', 'Bois français certifié PEFC'],
  madel: ['Salon en L, table ovale à pied pivotant', 'Lit en L, 71/135 × 183 cm', 'Cuisine : grand plan de travail, 3 placards', 'Console frigo : placards haut et bas, trappe à ski, tablette coulissante', '2 caissons sous les assises', 'Profils de protection aux angles'],
  combi: ['Salon en U avec table, convertible en lit 2 places', 'Îlot de rangement avec capot, derrière le siège passager', 'Colonne de rangement arrière', 'Bois français certifié PEFC'],
}
export const INCLUS_COMMUN = ['Literie complète : mousses et housses en coton, coloris au choix', 'Fermetures des placards à bouton-poussoir', 'Mobilier livré en modules à assembler']
export const LIGNES_COMPARATIF = [['Salon', 'salon'], ['Couchage', 'couchage'], ['Cuisine', 'cuisine'], ['Rangements', 'rangement']]

/** « Souvent ajouté avec ce kit » (proposé dans le prototype le 24/11, à valider par Willy), par slug de kit. */
export const SUGGESTIONS_KIT = {
  travel: ['rallonge-de-lit-30x60', 'meuble-haut-2-placards', 'mousses-haute-densite'],
  mado: ['tablette-cuisine-mado', 'grand-support-elastique-mado', 'plaque-induction-1-foyer'],
  madel: ['tablette-console-frigo', 'frigo-vitrifrigo-c51i', 'meuble-haut-2-placards'],
  combi: ['tablette-cuisine', 'pack-eclairage-led', 'kit-rideaux-isolants'],
}

/** Assistant d'autonomie (recommandations du prototype du 24/11, à valider par Willy). [slug de l'option, nom de la version conseillée]. */
const a = (l) => l.map(([nom, version]) => ({ nom, version: version ? slugifier(version) : null, libVersion: version ?? null }))
export const AUTONOMIE = [
  { id: 'court', titre: 'Week-end', sous: '1 à 2 jours', options: a([['pack-lithium-100ah-bt', 'Pack 30 A'], ['pack-eclairage-led'], ['prise-usb-voltmetre']]) },
  { id: 'moyen', titre: 'Quelques jours', sous: '3 à 5 jours', options: a([['pack-lithium-100ah-bt', 'Pack 30 A'], ['pack-solaire-souple-210w'], ['pack-convertisseur-12v-220v', '300 W pur sinus'], ['pack-eclairage-led'], ['prise-usb-voltmetre']]) },
  { id: 'long', titre: 'Longue durée', sous: '7 jours et plus', options: a([['pack-lithium-100ah-bt', 'Pack ultra rapide 60 A'], ['pack-solaire-souple-210w'], ['pack-convertisseur-12v-220v', '700 W pur sinus'], ['pack-eclairage-led'], ['prise-usb-voltmetre'], ['water-pack-cuisine-20l']]) },
]

/** Les trois formules de montage. */
export const FORMULES = [
  { id: 'soi-meme', nom: 'En kit, je monte moi-même', sous: 'Kapam vous livre le kit prêt à poser, avec la notice.', prep: 'Préparation du fourgon à votre charge : isolation, habillage, plafond, aérations, électricité.' },
  { id: 'atelier', nom: "Posé par l'atelier", sous: 'Vous récupérez un van terminé, prêt à partir.' },
  { id: 'conseil', nom: 'Je ne sais pas encore, conseillez-moi', sous: 'Un conseiller Kapam vous aide à choisir. Le devis présentera les deux formules.' },
]
/** Sous « Posé par l'atelier » : ce que seule cette formule permet (prototype v11). */
export const ATOUTS_ATELIER = [
  'Homologation VASP possible (uniquement avec cette formule)',
  "Vitrage, store, attelage et chauffage posés par l'atelier",
]
/** Réassurance du récapitulatif, près des boutons qui engagent (prototype v11). */
export const REASSURANCE = [
  'Devis gratuit, sans engagement',
  'Réponse sous 48\u202fh ouvrées',
  "Rien n'est payé avant la validation de l'atelier",
  'Fabriqué dans notre atelier, en Gironde',
]
export const LIB_MONTAGE_COURT = { 'soi-meme': 'En kit', atelier: 'Pose atelier', conseil: 'Montage à définir' }
export const LIB_MONTAGE = { 'soi-meme': 'En kit, monté par vous', atelier: "Posé par l'atelier", conseil: 'À définir avec un conseiller' }

/** Recherche : mots du client → mots du catalogue. */
export const SYNONYMES = { douche: 'douchette', frigo: 'frigo refrigerateur', toilette: 'wc toilette', toilettes: 'wc toilette', solaire: 'solaire panneau', usb: 'usb prise' }

/** « Pas encore de modèle » (1.1) : phrase affichée sous un véhicule marqué « Recommandé » dans le CMS, par slug de véhicule.
 *  Textes du prototype du 24/11, à valider par Willy. Sans phrase, la carte affiche les kits compatibles. */
export const RECOMMANDES = {
  'renault-trafic-3-2014': 'Le plus aménagé chez Kapam : tous les kits, court ou long.',
  'peugeot-expert-post-2016': 'Compact et polyvalent, avec ses jumeaux Jumpy, Proace, Vivaro.',
  'volkswagen-t5-t6-t6-1': 'Le van de référence, très recherché à la revente.',
}

/**
 * Vignette de la ligne « Kapam monte à l'atelier » dans « Mon devis » quand l'option du CMS n'a pas de visuel :
 * une clé (icône Phosphor « wrench », licence MIT) sur le fond des vignettes du drawer. 15/12/2026, retour de Thomas.
 */
export const IMAGE_MONTAGE = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 76 64"><rect width="76" height="64" fill="#edece6"/><path transform="translate(24 18) scale(.109375)" fill="#0c0a09" d="M226.76,69a8,8,0,0,0-12.84-2.88l-40.3,37.19-17.23-3.7-3.7-17.23,37.19-40.3A8,8,0,0,0,187,29.24,72,72,0,0,0,88,96,72.34,72.34,0,0,0,94,124.94L33.79,177c-.15.12-.29.26-.43.39a32,32,0,0,0,45.26,45.26c.13-.13.27-.28.39-.42L131.06,162A72,72,0,0,0,232,96,71.56,71.56,0,0,0,226.76,69ZM160,152a56.14,56.14,0,0,1-27.07-7,8,8,0,0,0-9.92,1.77L67.11,211.51a16,16,0,0,1-22.62-22.62L109.18,133a8,8,0,0,0,1.77-9.93,56,56,0,0,1,58.36-82.31l-31.2,33.81a8,8,0,0,0-1.94,7.1L141.83,108a8,8,0,0,0,6.14,6.14l26.35,5.66a8,8,0,0,0,7.1-1.94l33.81-31.2A56.06,56.06,0,0,1,160,152Z"/></svg>')

/** Demande « Je ne connais pas ma longueur » (15/12) : textes propres à la v11, en plus de TEXTES (src/config.js, partagé avec « Mon devis »). */
export const DEMANDE_LONGUEUR = {
  type: 'Conseil (longueur à confirmer)',
  contact: ['Vérifions la longueur ensemble.', "Dites-nous où vous joindre : un conseiller Kapam vérifie avec vous la longueur de votre véhicule, puis vous propose les kits adaptés et leur prix."],
  mot: 'Année, version, ce que vous savez de votre véhicule (optionnel)',
}
