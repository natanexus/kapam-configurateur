/**
 * Fiche produit de la boutique (/config-options/<slug>), maquette validée par Thomas le 21/12/2026
 * (Figma « Fiche produit · bloc de choix (21/12) », page 10540:108).
 *
 * Sous le prix, avant « Ajouter à mon devis », le script pose selon le produit :
 *   - les versions (Config · Variantes) ou les choix de la grille de prix (Config · Grille prix options) en cartes ;
 *   - la finition Soft / Best quand le produit a un prix Best, puis le nuancier du stratifié en Best ;
 *   - le nuancier de sol pour la décoration plancher ;
 *   - un encart « posé uniquement dans notre atelier » pour les produits réservés à l'atelier ;
 *   - le choix du véhicule (marque, modèle, et longueur seulement si le prix en dépend), avec « Effacer » ;
 *   - sous le bouton, « Ajouté avec : … ».
 * Il met à jour le prix, le bouton (ce que Mon devis enregistre), le tableau de compatibilité et la section
 * « Souvent ajouté avec » (champ CMS du même nom, « Dépend de » en premier, même section en secours).
 *
 * Contrat avec le gabarit Webflow :
 *   [data-fiche="accessoire"] data-slug=…               la fiche
 *   [data-cms-donnees]                                   listes cachées (lecture-cms.js) : options, variantes, grille-options,
 *                                                        vehicules, longueurs, marques, plateformes, kits, nuanciers, decors.
 *                                                        Options : data-refs="souvent" pour « Souvent ajouté avec ».
 *   [data-champ="prix"]                                  montant affiché
 *   [data-devis-ajouter]                                 bouton d'ajout (lu par devis-recap.js au clic)
 *   [data-champ="vehicules"] / [data-champ="kits"]       cellules du tableau de compatibilité
 *   [data-bloc="suggestions"]                            section des recommandations (cartes P1b posées par le script)
 */
import { compatiblePlateforme, lignesPrixOption } from './catalogue.js'
import { num, prixOptionBrut, versionsChoix, versionsCases } from './regles.js'
import { euros } from './format.js'
import { CLE_CHOIX, CLE_COMPAT, CLE_LONGUEUR } from './stockage-session.js'
export { CLE_CHOIX, CLE_COMPAT, CLE_LONGUEUR }

/** Nuancier propre à un produit, en plus du stratifié des produits Best. Valeur = table de Config · Nuanciers. */
export const NUANCIER_PRODUIT = { 'decoration-plancher': 'Sol' }
export const TABLE_STRATIFIE = 'Stratifié'


const liste = (x) => (Array.isArray(x) ? x : [])
const vivant = (x) => x && x.statut !== 'retire' && x.statut !== 'a-creer'
const normer = (t) => String(t ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim()

/* ------------------------------------------------------------ véhicules --- */

export const marqueDe = (v, c) => c.par.marques.get(v?.marque)?.nom ?? ''
const MARQUES_COURTES = { Volkswagen: 'VW' }
/** « Vito W447 (phase III) » → « Vito W447 », « Ducato L1/L2 » → « Ducato », « Transit Custom V710 » → « Transit Custom ». */
export const modeleCourt = (v) => String(v?.modele ?? '')
  .replace(/\s*\([^)]*\)/g, '').replace(/\s+L\d(\s*\/\s*L\d)*\b/g, '').replace(/\s+V\d{3}\b/g, '').replace(/\s+/g, ' ').trim()
/** « Renault Trafic 3 » : pour l'écran (Ajouté avec, messages). */
export const nomCourt = (v, c) => [marqueDe(v, c), modeleCourt(v)].filter(Boolean).join(' ')
/** « Renault Trafic 3 · 2014+ » : pour Mon devis, qui garde le millésime. */
export const nomVehicule = (v, c) => [marqueDe(v, c), v?.modele].filter(Boolean).join(' ') + (v?.millesime ? ` · ${v.millesime}` : '')

/** Le produit dépend-il du véhicule ? Sinon pas de bloc véhicule (maquette du 21/12 : Pack Prise, Tablette). */
export const besoinVehicule = (o, c = null) => !!(restreint(o) || chaine(o, c).slice(1).some(restreint) || num(o.prixL2) || num(o.prixBestL2)
  || num(o.prixVwT5) || liste(o.grille).some((x) => x.plateforme || (x.gabarit && x.gabarit !== 'toutes')))

const restreint = (x) => !!(liste(x?.plateformes).length || liste(x?.nonCompatibles).length)
/** Le produit et ceux dont il dépend (« Dépend de ») : un véhicule doit convenir à tous. */
const chaine = (o, c) => [o, ...liste(o.dependDe).map((d) => c?.par.options.get(d)).filter(Boolean)]

/** 'inconnu' | 'compatible' | 'non-compatible' | 'a-confirmer' (véhicule sans groupe dans le CMS, produit restreint). */
export function etatVehicule(o, v, c = null) {
  if (!v) return 'inconnu'
  const l = chaine(o, c)
  if (!v.plateforme) return l.some(restreint) ? 'a-confirmer' : 'compatible'
  return l.every((x) => compatiblePlateforme(x, v.plateforme)) ? 'compatible' : 'non-compatible'
}

/** Le prix change-t-il avec la longueur du véhicule ? (option B validée le 21/12 : 3e menu seulement dans ce cas) */
export const dependLongueur = (o) => num(o.prixL2) || num(o.prixBestL2)
  || liste(o.grille).some((x) => x.gabarit && x.gabarit !== 'toutes')

export const aFinition = (o) => num(o.prixBest) || liste(o.variantes).some((x) => num(x.prixBest))

export const gabaritDe = (v, slugLongueur) => liste(v?.longueurs).find((l) => l.slug === slugLongueur)?.gabarit ?? null

/** Véhicule mémorisé (fiche kit, landing ou fiche produit) : le véhicule du CMS qui lui correspond, sinon null. */
export function vehiculeMemorise(c, lire) {
  const choix = lire(CLE_CHOIX), court = normer(lire(CLE_COMPAT))
  const vivants = c.vehicules.filter(vivant)
  if (choix?.m) {
    const v = vivants.find((x) => normer(marqueDe(x, c)) === normer(choix.m) && normer(x.modele) === normer(choix.v)
      && normer(x.millesime) === normer(choix.a))
      ?? vivants.find((x) => normer(marqueDe(x, c)) === normer(choix.m) && normer(x.modele) === normer(choix.v))
    if (v) return v
  }
  if (court) return vivants.find((x) => normer(`${marqueDe(x, c)} ${x.modele}`) === court) ?? null
  return null
}

/* --------------------------------------------------------------- choix --- */

/**
 * Lignes de la grille proposables : celles du groupe du véhicule (ou sans groupe) et de la longueur (ou toutes).
 * Véhicule inconnu : les lignes sans groupe seulement ; les lignes propres à un groupe attendent le véhicule.
 */
export function lignesChoix(o, v, gabarit) {
  return liste(o.grille).filter((x) => num(x.prix)
    && (x.plateforme ? !!v && v.plateforme === x.plateforme : true)
    && (!gabarit || !x.gabarit || x.gabarit === 'toutes' || x.gabarit === gabarit))
}

/** Ce que la fiche propose de choisir. */
export function choixDisponibles(o, c, s) {
  const v = c.par.vehicules.get(s.vehicule) ?? null
  const e = etatPrix(o, s)
  const lignes = lignesChoix(o, v, gabaritDe(v, s.longueur))
  return {
    vehicule: besoinVehicule(o, c),
    lignes: lignes.length > 1 ? lignes : [],
    versions: versionsChoix(o, e, c),
    cases: versionsCases(o, e, c),
    finition: aFinition(o),
    longueur: dependLongueur(o) && liste(v?.longueurs).length > 1,
  }
}

/** État au format de regles.js (prixOptionBrut) pour cette fiche. */
const etatPrix = (o, s) => ({
  vehicule: s.vehicule ?? null, longueur: s.longueur ?? null, finition: s.finition === 'best' ? 'best' : 'soft',
  versions: s.version ? { [o.slug]: s.version } : {}, cases: { [o.slug]: liste(s.cases) }, options: {},
})

/** Supplément de la gamme de coloris choisie (Config · Nuanciers, « Supplément »). */
const supplementGamme = (s, c) => {
  const g = s.gamme ? liste(c.gammesNuanciers).find((x) => x.slug === s.gamme) : null
  return num(g?.supplement) ? g.supplement : 0
}

/**
 * Prix de la fiche : { montant, aPartir }. aPartir = le prix exact dépend encore d'un choix (véhicule, longueur, version).
 */
export function prixFiche(o, c, s) {
  const v = c.par.vehicules.get(s.vehicule) ?? null
  const gab = gabaritDe(v, s.longueur)
  const sup = supplementGamme(s, c)
  if (liste(o.grille).some((x) => num(x.prix))) {
    const lignes = lignesChoix(o, v, gab)
    const choisie = lignes.find((x) => x.slug === s.ligne)
    if (choisie) return { montant: choisie.prix + sup, aPartir: false }
    // Véhicule inconnu et prix propres à chaque groupe : « à partir de » le plus bas de toute la grille.
    const base = lignes.length ? lignes : lignesPrixOption(o, null, gab)
    if (!base.length) return { montant: null, aPartir: false }
    const prix = base.map((x) => x.prix)
    return { montant: Math.min(...prix) + sup, aPartir: new Set(prix).size > 1 || !lignes.length }
  }
  const e = etatPrix(o, s)
  const montant = prixOptionBrut(o, e, c)
  if (!num(montant)) return { montant: null, aPartir: false }
  const versions = versionsChoix(o, e, c)
  const aPartir = (versions.length > 1 && !s.version)
    || (dependLongueur(o) && !gab && liste(v?.longueurs).length !== 1)
    || (num(o.prixVwT5) && !v)
  return { montant: montant + sup, aPartir }
}

/** Décor posé d'office : celui coché « Par défaut » dans le CMS, sinon le premier uni de la gamme incluse (règle du 15/12). Sol : aucun. */
export function decorParDefaut(o, c, s) {
  const n = nuancierDe(o, c, s)
  if (!n?.gammes.length || n.table === 'Sol') return null
  const tous = n.gammes.flatMap((g) => g.decors.map((d) => ({ ...d, gamme: g.slug })))
  const coche = tous.find((d) => d.defaut)
  if (coche) return coche
  const incluse = n.gammes.find((g) => !num(g.supplement) || !g.supplement) ?? n.gammes[0]
  return incluse.decors.find((d) => normer(d.famille) === 'uni') ?? incluse.decors[0] ?? null
}

/** Choix par défaut : la première version, la première ligne de la grille, la finition Soft, la longueur unique. */
export function completerChoix(o, c, s) {
  const r = { finition: 'soft', ...s }
  const v = c.par.vehicules.get(r.vehicule) ?? null
  if (v && liste(v.longueurs).length === 1) r.longueur = v.longueurs[0].slug
  if (v && r.longueur && !v.longueurs.some((l) => l.slug === r.longueur)) r.longueur = null
  const d = choixDisponibles(o, c, r)
  // La moins chère d'office (règle du 24/11, confirmée le 21/12) ; avec un véhicule, la moins chère de ses lignes.
  const moinsChere = (l, prix) => l.reduce((m, x) => (num(prix(x)) && (!m || prix(x) < prix(m)) ? x : m), null) ?? l[0]
  if (d.versions.length && !d.versions.some((x) => x.slug === r.version)) r.version = moinsChere(d.versions, (x) => (r.finition === 'best' && num(x.prixBest) ? x.prixBest : x.prixTtc)).slug
  if (d.lignes.length && !d.lignes.some((x) => x.slug === r.ligne)) r.ligne = moinsChere(d.lignes, (x) => x.prix).slug
  if (!r.decor && nuancierDe(o, c, r)) { const d0 = decorParDefaut(o, c, r); if (d0) { r.decor = d0.slug; r.gamme = d0.gamme } }
  if (!d.lignes.length) r.ligne = lignesChoix(o, v, gabaritDe(v, r.longueur)).length === 1 ? lignesChoix(o, v, gabaritDe(v, r.longueur))[0].slug : null
  return r
}

/* ----------------------------------------------------------- nuanciers --- */

/** Nuancier proposé sur la fiche : { table, gammes:[{slug,nom,supplement,decors:[…]}] } ou null. */
export function nuancierDe(o, c, s) {
  const table = NUANCIER_PRODUIT[o.slug] ?? (aFinition(o) && s.finition === 'best' ? TABLE_STRATIFIE : null)
  if (!table) return null
  const gammes = liste(c.gammesNuanciers).filter((g) => vivant(g) && normer(g.nuancier) === normer(table))
    .sort((a, b) => (a.ordre ?? 0) - (b.ordre ?? 0))
    .map((g) => ({ ...g, decors: liste(c.decors).filter((d) => vivant(d) && d.gamme === g.slug).sort((a, b) => (a.ordre ?? 0) - (b.ordre ?? 0)) }))
    .filter((g) => g.decors.length)
  return gammes.length ? { table, gammes } : { table, gammes: [] }
}

/* ------------------------------------------------------- Mon devis --- */

/** Ce que le bouton enregistre dans Mon devis. Le même produit avec d'autres choix fait une autre ligne. */
export function elementDevis(o, c, s, url = null) {
  const v = besoinVehicule(o, c) ? (c.par.vehicules.get(s.vehicule) ?? null) : null
  const morceaux = [], cle = [o.slug]
  // Ce que le visiteur n'a pas encore choisi est écrit en clair : le devis le complétera.
  if (v) {
    const l = liste(v.longueurs).find((x) => x.slug === s.longueur)
    morceaux.push(nomCourt(v, c) + (l && dependLongueur(o) ? ` ${l.etiquette}` : ''))
    if (!l && dependLongueur(o) && liste(v.longueurs).length > 1) morceaux.push('longueur à préciser')
  } else if (besoinVehicule(o, c)) morceaux.push('véhicule à préciser')
  if (aFinition(o)) { morceaux.push(s.finition === 'best' ? 'Best' : 'Soft'); cle.push(s.finition) }
  const decor = liste(c.decors).find((d) => d.slug === s.decor)
  const nuancier = nuancierDe(o, c, s)
  if (decor && nuancier) { morceaux.push(decor.nom); cle.push(decor.slug) }
  else if (nuancier) morceaux.push(NUANCIER_PRODUIT[o.slug] === 'Sol' ? 'décor à choisir' : 'coloris à choisir')
  const ligne = liste(o.grille).find((x) => x.slug === s.ligne)
  if (ligne && choixDisponibles(o, c, s).lignes.length) { morceaux.push(ligne.libelle); cle.push(ligne.slug) }
  const version = liste(o.variantes).find((x) => x.slug === s.version)
  if (version) { morceaux.push(version.nom); cle.push(version.slug) }
  for (const slug of liste(s.cases)) { const x = liste(o.variantes).find((y) => y.slug === slug); if (x) { morceaux.push(x.nom); cle.push(x.slug) } }
  if (v) cle.push(v.slug)
  if (o.montage === 'atelier') morceaux.push('pose en atelier')
  const { montant } = prixFiche(o, c, s)
  // `choix`, `produit`, `besoinVehicule` : de quoi recalculer la ligne si le visiteur change de véhicule dans « Mon devis ».
  const choix = { vehicule: v?.slug ?? null, longueur: v ? s.longueur ?? null : null, finition: s.finition ?? null, decor: s.decor ?? null, ligne: s.ligne ?? null, version: s.version ?? null, cases: liste(s.cases) }
  return { id: cle.join('|'), nom: o.nom, detail: morceaux.join(' · '), prix: montant, image: o.visuel ?? null, url, vehicules: v ? [nomVehicule(v, c)] : [],
    produit: o.slug, choix, besoinVehicule: besoinVehicule(o, c) }
}

/* -------------------------------------------------------- recommandations --- */

/** Prix d'une carte : { montant, des } (« dès » quand le prix dépend d'un choix). */
export function prixCarte(o, c, v = null) {
  const s = completerChoix(o, c, { vehicule: v?.slug ?? null })
  const candidats = []
  const lignes = v ? lignesChoix(o, v, null) : liste(o.grille).filter((x) => num(x.prix))
  candidats.push(...lignes.map((x) => x.prix))
  if (!lignes.length) {
    for (const f of aFinition(o) ? ['soft', 'best'] : ['soft']) {
      const vers = versionsChoix(o, etatPrix(o, { ...s, finition: f }), c)
      for (const ver of vers.length ? vers : [null]) {
        const p = prixOptionBrut(o, etatPrix(o, { ...s, finition: f, version: ver?.slug ?? null }), c)
        if (num(p)) candidats.push(p)
      }
    }
    if (num(o.prixL2) && !v) candidats.push(o.prixL2)
    if (num(o.prixVwT5) && !v) candidats.push(o.prixVwT5)
  }
  if (!candidats.length) return { montant: null, des: false }
  return { montant: Math.min(...candidats), des: new Set(candidats).size > 1 }
}

/**
 * Jusqu'à 4 produits sous la fiche : d'abord « Dépend de » (badge Nécessaire), puis « Souvent ajouté avec »,
 * puis la même section. Filtres : statut, prix, véhicule, pose en atelier, déjà dans Mon devis.
 * Véhicule non compatible : « Les accessoires compatibles avec votre … » (même ordre, filtrés par véhicule).
 */
export function suggestions(o, c, { vehicule = null, pose = false, dansDevis = new Set(), max = 4 } = {}) {
  const vus = new Set([o.slug]), sortie = []
  const ok = (x) => x && vivant(x) && !vus.has(x.slug)
    && x.montage !== 'impose' && x.section !== 'services-montage'
    && (pose || x.montage !== 'atelier')
    && (!vehicule || compatiblePlateforme(x, vehicule.plateforme ?? null))
    && !dansDevis.has(x.slug)
    && num(prixCarte(x, c, vehicule).montant)
  const pousser = (slug, necessaire = false) => {
    const x = c.par.options.get(slug)
    if (sortie.length < max && ok(x)) { vus.add(x.slug); sortie.push({ option: x, necessaire }) }
  }
  for (const s of liste(o.dependDe)) pousser(s, true)
  for (const s of liste(o.souvent)) pousser(s)
  for (const x of c.options) if (x.section && x.section === o.section) pousser(x.slug)
  return sortie
}

/* -------------------------------------------------- compatibilité (tableau) --- */

/** « Trafic 2 », « Trafic 3 » → « Trafic 2 et 3 » ; « Combi T2 », « Combi T3 » → « Combi T2 et T3 ». */
function joindreModeles(noms) {
  const familles = new Map()
  for (const n of noms) {
    const [tete, ...reste] = n.split(' ')
    const cle = reste.length ? tete : n
    if (!familles.has(cle)) familles.set(cle, [])
    if (reste.length) familles.get(cle).push(reste.join(' '))
  }
  const tri = (x, y) => x.localeCompare(y, 'fr', { numeric: true })
  const parties = [...familles].sort(([x], [y]) => tri(x, y))
    .map(([tete, suites]) => (suites.length ? `${tete} ${liste_fr(suites.sort(tri))}` : tete))
  return parties.join(', ')
}
const liste_fr = (l) => (l.length > 1 ? `${l.slice(0, -1).join(', ')} et ${l.at(-1)}` : l[0] ?? '')

/** Véhicules prévus, regroupés par marque : « Renault Trafic 2 et 3 », « VW T4, T5-T6-T6.1 et Combi T2 et T3 »… (vide = tous). */
export function modelesCompatibles(o, c) {
  if (!liste(o.plateformes).length && !liste(o.nonCompatibles).length) return []
  const parMarque = new Map()
  for (const v of c.vehicules) {
    if (!vivant(v) || !v.plateforme || !compatiblePlateforme(o, v.plateforme)) continue
    const m = marqueDe(v, c)
    if (!parMarque.has(m)) parMarque.set(m, [])
    const n = modeleCourt(v)
    if (!parMarque.get(m).includes(n)) parMarque.get(m).push(n)
  }
  return [...parMarque].sort(([a], [b]) => a.localeCompare(b, 'fr'))
    .map(([m, noms]) => `${MARQUES_COURTES[m] ?? m} ${joindreModeles(noms)}`)
}

/** Modèles non prévus (produits « tous sauf »), même regroupement. */
export function modelesExclus(o, c) {
  const parMarque = new Map()
  for (const v of c.vehicules) {
    if (!vivant(v) || !v.plateforme || compatiblePlateforme(o, v.plateforme)) continue
    const m = marqueDe(v, c)
    if (!parMarque.has(m)) parMarque.set(m, [])
    const n = modeleCourt(v)
    if (!parMarque.get(m).includes(n)) parMarque.get(m).push(n)
  }
  return [...parMarque].map(([m, noms]) => `${MARQUES_COURTES[m] ?? m} ${joindreModeles(noms)}`)
}

export const kitsCompatibles = (o, c) => liste(o.kits).map((k) => c.par.kits.get(k)?.nom ?? `Kit ${k.charAt(0).toUpperCase()}${k.slice(1)}`)

export { euros }

/* -------------------------------------------------- textes de la fiche --- */

/** « les Aérateurs de fenêtres », « la Tablette cuisine », « le Pack Prise EXT », « l'Aérateur de toit ». */
export function avecArticle(nom) {
  const n = String(nom ?? '').trim(), mot = normer(n.split(' ')[0])
  if (/[sx]$/.test(mot)) return `les ${n}`
  if (/^[aeiouyh]/.test(mot)) return `l'${n}`
  if (/(tion|sion|ette|elle|ure|iere|ise|ade|ude|ence|ance|ee|sse|ie|nge|rte|ine|ille)$/.test(mot)) return `la ${n}`
  return `le ${n}`
}

const RUBRIQUES = {
  'options-du-kit': ['Voir les options du kit', '/boutique/accessoires'],
  'vitrage-isolation-aeration': ['Voir vitrage, isolation et aération', '/boutique/accessoires'],
  'parois-plafond-plancher': ['Voir parois, plafond et plancher', '/boutique/accessoires'],
  accessoires: ['Voir les accessoires', '/boutique/accessoires'],
  electricite: ["Voir l'électricité", '/boutique/pieces-et-electricite'],
  'mise-en-eau': ['Voir la mise en eau', '/boutique/pieces-et-electricite'],
  'wc-electromenager': ['Voir WC et électroménager', '/boutique/pieces-et-electricite'],
  chauffage: ['Voir le chauffage', '/boutique/pieces-et-electricite'],
}
/** Bouton de la section recommandations : la rubrique du produit, filtrée sur le véhicule s'il est connu. */
export function lienRubrique(o, v = null) {
  const [libelle, page] = RUBRIQUES[o.section] ?? ['Voir tous les accessoires', '/boutique/accessoires']
  const p = new URLSearchParams()
  if (RUBRIQUES[o.section]) p.set('type', o.section)
  if (v) { p.set('marque', v.marque); p.set('modele', v.slug) }
  const q = p.toString()
  return { libelle, href: page + (q ? `?${q}` : '') }
}

export const LIBELLES_GABARIT = { court: 'Court', moyen: 'Moyen', long: 'Long' }
