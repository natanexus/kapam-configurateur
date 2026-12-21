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

/** Nuancier propre à un produit, en plus du stratifié des produits Best. Valeur = table de Config · Nuanciers. */
export const NUANCIER_PRODUIT = { 'decoration-plancher': 'Sol' }
export const TABLE_STRATIFIE = 'Stratifié'

export const CLE_CHOIX = 'kapam.compat.choix'           // { m: marque, v: modèle, a: années }, partagé avec les fiches kit
export const CLE_COMPAT = 'kapam.compat.vehicule'       // « Renault Trafic 3 », partagé avec les landings
export const CLE_LONGUEUR = 'kapam.compat.longueur'     // { vehicule: slug, longueur: slug }

const liste = (x) => (Array.isArray(x) ? x : [])
const vivant = (x) => x && x.statut !== 'retire' && x.statut !== 'a-creer'
const normer = (t) => String(t ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim()

/* ------------------------------------------------------------ véhicules --- */

export const marqueDe = (v, c) => c.par.marques.get(v?.marque)?.nom ?? ''
/** « Trafic 3 » : le modèle seul, pour la pastille « Compatible Trafic 3 ». */
export const modeleCourt = (v) => String(v?.modele ?? '').trim()
/** « Renault Trafic 3 · 2014+ » : pour Mon devis et la ligne « Ajouté avec ». */
export const nomVehicule = (v, c) => [marqueDe(v, c), modeleCourt(v)].filter(Boolean).join(' ') + (v?.millesime ? ` · ${v.millesime}` : '')

/** 'inconnu' | 'compatible' | 'non-compatible' | 'a-confirmer' (véhicule sans groupe dans le CMS, produit restreint). */
export function etatVehicule(o, v) {
  if (!v) return 'inconnu'
  if (!v.plateforme) return liste(o.plateformes).length || liste(o.nonCompatibles).length ? 'a-confirmer' : 'compatible'
  return compatiblePlateforme(o, v.plateforme) ? 'compatible' : 'non-compatible'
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

/** Choix par défaut : la première version, la première ligne de la grille, la finition Soft, la longueur unique. */
export function completerChoix(o, c, s) {
  const r = { finition: 'soft', ...s }
  const v = c.par.vehicules.get(r.vehicule) ?? null
  if (v && liste(v.longueurs).length === 1) r.longueur = v.longueurs[0].slug
  if (v && r.longueur && !v.longueurs.some((l) => l.slug === r.longueur)) r.longueur = null
  const d = choixDisponibles(o, c, r)
  if (d.versions.length && !d.versions.some((x) => x.slug === r.version)) r.version = d.versions[0].slug
  if (d.lignes.length && !d.lignes.some((x) => x.slug === r.ligne)) r.ligne = d.lignes[0].slug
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
  const v = c.par.vehicules.get(s.vehicule) ?? null
  const morceaux = [], cle = [o.slug]
  const ligne = liste(o.grille).find((x) => x.slug === s.ligne)
  if (ligne && choixDisponibles(o, c, s).lignes.length) { morceaux.push(ligne.libelle); cle.push(ligne.slug) }
  const version = liste(o.variantes).find((x) => x.slug === s.version)
  if (version) { morceaux.push(version.nom); cle.push(version.slug) }
  for (const slug of liste(s.cases)) { const x = liste(o.variantes).find((y) => y.slug === slug); if (x) { morceaux.push(x.nom); cle.push(x.slug) } }
  if (aFinition(o)) { morceaux.push(s.finition === 'best' ? 'Stratifié (Best)' : 'Bois brut (Soft, Triply)'); cle.push(s.finition) }
  const decor = liste(c.decors).find((d) => d.slug === s.decor)
  if (decor && nuancierDe(o, c, s)) { morceaux.push(decor.nom); cle.push(decor.slug) }
  if (v) {
    const l = liste(v.longueurs).find((x) => x.slug === s.longueur)
    morceaux.push(nomVehicule(v, c) + (l && dependLongueur(o) ? ` · ${l.etiquette}` : ''))
    cle.push(v.slug)
  }
  if (o.montage === 'atelier') morceaux.push('pose en atelier')
  const { montant } = prixFiche(o, c, s)
  return { id: cle.join('|'), nom: o.nom, detail: morceaux.join(' · '), prix: montant, image: o.visuel ?? null, url, vehicules: v ? [nomVehicule(v, c)] : [] }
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

/** Modèles proposés pour ce produit : « Renault Trafic 3 », … (vide = tous les véhicules). */
export function modelesCompatibles(o, c) {
  if (!liste(o.plateformes).length && !liste(o.nonCompatibles).length) return []
  const vus = new Set()
  return c.vehicules.filter((v) => vivant(v) && v.plateforme && compatiblePlateforme(o, v.plateforme))
    .map((v) => `${marqueDe(v, c)} ${modeleCourt(v)}`.trim())
    .filter((n) => !vus.has(n) && vus.add(n))
}

export const kitsCompatibles = (o, c) => liste(o.kits).map((k) => c.par.kits.get(k)?.nom ?? k)

export { euros }
