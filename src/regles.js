/**
 * Logique du configurateur, reprise du prototype (prototype-logique.js, 28/09/2026).
 * Fonctions pures : (etat, catalogue indexé) → résultat. Aucun accès au DOM.
 *
 * Écarts volontaires avec le prototype :
 * - véhicule sans grille de prix : prix du kit inconnu (« prix à compléter »), plus de prix « maquette » ;
 * - option, version ou gamme sans prix : masquée (décision Nathan, 20/10/2026) ;
 * - montage et VASP trouvés par slug, VW T5 par plateforme, versions filtrées par marque/plateforme.
 */
import {
  SLUG_MONTAGE, SLUG_VASP, SLUG_BICOLORE, PLATEFORME_VW_T5, SECTION_SERVICES, GAMMES_STRATIFIE, HOUSSES,
} from './config.js'
import { meilleure, remiser } from './remise.js'
import { compatiblePlateforme, lignesPrixOption } from './catalogue.js'

export const num = (x) => typeof x === 'number' && Number.isFinite(x)
const somme = (l) => l.reduce((t, x) => t + x, 0)

/* ------------------------------------------------------------- état --- */

export const etatVide = () => ({
  etape: 0,
  situation: null,      // je-lai-deja | je-sais-lequel | pas-encore
  marque: null,         // slug
  vehicule: null,       // slug
  longueur: null,       // slug de la longueur
  kit: null,            // slug
  finition: null,       // slug
  montage: null,        // 'soi-meme' | 'atelier'
  vasp: false,
  options: {},          // slug option → true
  versions: {},         // slug option → slug variante (choix unique)
  cases: {},            // slug option → [slug variante] (cases cumulables)
  attributs: { stratifie: '', stratifie2: '', literie: '', sol: '' },
  coordonnees: {},
  demande: null,        // null | 'conseil' | 'sur-mesure'
  horsListe: false,
  vehiculeLibre: {},
  agencement: null,     // 'simple-colonne' | 'double-colonne' | null (Travel des longs X83 et T5-T6, champ CMS « Version »)
})

/* ------------------------------------------------------------ accès --- */

export const vehicule = (e, c) => c.par.vehicules.get(e.vehicule) ?? null
export const longueur = (e, c) => vehicule(e, c)?.longueurs.find((l) => l.slug === e.longueur) ?? null
export const gabarit = (e, c) => longueur(e, c)?.gabarit ?? null
export const kit = (e, c) => c.par.kits.get(e.kit) ?? null
export const finition = (e, c) => c.par.finitions.get(e.finition) ?? null
export const optMontage = (c) => c.par.options.get(SLUG_MONTAGE) ?? null
/** Option VASP, ou null si le CMS ne la connaît pas ou, quand l'état est donné, si elle n'est pas proposée pour le kit choisi
 *  (même règle que les autres options : « kits compatibles » vide = tous les kits). */
export const optVasp = (c, e = null) => {
  const w = c.par.options.get(SLUG_VASP) ?? null
  return w && e?.kit && w.kits.length && !w.kits.includes(e.kit) ? null : w
}

/** Nom affiché du kit, avec le suffixe du groupe de prix (« Kit Travel universel »). */
export function nomKit(k, e, c) {
  if (!k) return ''
  const suffixe = c.par.groupes.get(vehicule(e, c)?.groupe)?.suffixeKit
  return suffixe ? `${k.nom} ${suffixe}` : k.nom
}

/* ------------------------------------------------------- prix du kit --- */

/** Lignes de grille du véhicule et de sa longueur, ou null si le véhicule n'a pas de grille. */
export function grilleKit(e, c) {
  const v = vehicule(e, c), g = gabarit(e, c)
  if (!v?.groupe) return null
  const lignes = c.grille.filter((x) => x.groupe === v.groupe && x.statut !== 'retire' && x.statut !== 'a-creer'
    && (x.gabarit === 'toutes' || (g && x.gabarit === g)))
  return lignes.length ? lignes : null
}

/** Remise en cours d'une ligne de grille : la plus forte entre la ligne et sa finition (champs CMS « Remise »).
 *  La remise de la finition vient de la liste des finitions de la page ou, à défaut, de la ligne elle-même
 *  (data-remise-finition, lié au champ de la finition référencée : les pages de la boutique n'ont pas la liste). */
export const remiseLigne = (l, c) => meilleure([l, c.par.finitions.get(l.finition),
  { remise: l.remiseFinition, finRemise: l.finRemiseFinition }], c.maintenant)

/* Agencement (champ CMS « Version » de la grille) : sur certains véhicules longs, le Travel existe en
 * « Double colonne · lit standard » et « Simple colonne · grand lit » (Willy, 14/12/2026). Double colonne d'office. */
export const AGENCEMENTS = {
  'double-colonne': { nom: 'Double colonne', libelle: 'double colonne', lit: 'lit standard' },
  'simple-colonne': { nom: 'Simple colonne', libelle: 'simple colonne', lit: 'grand lit' },
}
export const agencementDe = (l) => (/simple/i.test(l?.version ?? '') ? 'simple-colonne' : /double/i.test(l?.version ?? '') ? 'double-colonne' : null)

/** Lignes chiffrées d'un kit et d'une finition pour le véhicule et sa longueur (une par agencement). */
export const lignesKit = (e, c, slugKit = e.kit, slugFinition = e.finition) =>
  (grilleKit(e, c) ?? []).filter((x) => x.kit === slugKit && x.finition === slugFinition && num(x.prix))

/** Ligne retenue : l'agencement choisi s'il existe, sinon la double colonne, sinon la première. */
export function ligneKit(e, c, slugKit = e.kit, slugFinition = e.finition) {
  const l = lignesKit(e, c, slugKit, slugFinition)
  return l.find((x) => e.agencement && agencementDe(x) === e.agencement) ?? l.find((x) => agencementDe(x) === 'double-colonne') ?? l[0] ?? null
}

/** Agencements renseignés pour ce kit et cette finition : [{ slug, ligne }], double colonne en tête ; vide si la grille n'en dit rien. */
export const agencements = (e, c, slugKit = e.kit, slugFinition = e.finition) => lignesKit(e, c, slugKit, slugFinition)
  .map((ligne) => ({ slug: agencementDe(ligne), ligne })).filter((x) => x.slug)
  .sort((a, b) => (a.slug === 'double-colonne' ? -1 : 0) - (b.slug === 'double-colonne' ? -1 : 0))

/** { prix, avant, remise, dispo, aCompleter, agencement, lit } : prix remisé ; avant = prix sans remise s'il y en a une ;
 *  aCompleter = véhicule sans grille ; dispo = false si la combinaison n'existe pas ; agencement et lit de la ligne retenue. */
export function prixKit(e, c, slugKit = e.kit, slugFinition = e.finition) {
  const gr = grilleKit(e, c)
  if (!gr) return { prix: null, avant: null, remise: 0, dispo: true, aCompleter: true, agencement: null, lit: null }
  const l = ligneKit(e, c, slugKit, slugFinition)
  const brut = l ? l.prix : null
  const pct = brut === null ? 0 : remiseLigne(l, c)
  return { prix: brut === null ? null : remiser(brut, pct), avant: pct ? brut : null, remise: pct, dispo: brut !== null, aCompleter: false,
    agencement: agencementDe(l), lit: l?.lit ?? null }
}

/** Plus petit prix remisé du kit pour ce véhicule : { prix, avant, remise } (prix null si aucun). */
export function prixKitMiniDetail(e, c, slugKit) {
  let mini = null
  for (const l of grilleKit(e, c) ?? []) {
    if (l.kit !== slugKit || !num(l.prix)) continue
    const pct = remiseLigne(l, c), p = remiser(l.prix, pct)
    if (!mini || p < mini.prix) mini = { prix: p, avant: pct ? l.prix : null, remise: pct }
  }
  return mini ?? { prix: null, avant: null, remise: 0 }
}

export const prixKitMini = (e, c, slugKit) => prixKitMiniDetail(e, c, slugKit).prix

/* ---------------------------------------------------- prix des options --- */

const pourVehicule = (x, v) => (!x.marque || v?.marque === x.marque)
  && (!x.saufMarque || v?.marque !== x.saufMarque)
  && (!x.plateforme || v?.plateforme === x.plateforme)

/** Versions « choix unique » proposables (avec un prix). */
export const versionsChoix = (o, e, c) => o.variantes
  .filter((x) => x.type === 'choix' && num(x.prixTtc) && pourVehicule(x, vehicule(e, c)))

/** Tablettes : deux versions « Sans / Avec charnière escamotable », la version avec charnière est comprise d'office
 *  et peut être retirée (prototype v11, retour de Thomas du 24/11). null = pas de version imposée par défaut. */
export function versionComprise(choix) {
  if (choix.length !== 2) return null
  const avec = choix.find((x) => /^avec\s/i.test(x.nom) && /charni[eè]re/i.test(x.nom))
  return avec && choix.some((x) => /^sans\s/i.test(x.nom)) ? avec : null
}

/** Versions « cases cumulables » proposables sur ce véhicule (avec un prix). */
export const versionsCases = (o, e, c) => o.variantes
  .filter((x) => x.type === 'cases' && num(x.prixTtc) && pourVehicule(x, vehicule(e, c)))

/** Une option sans aucun prix n'est pas proposée. */
export const aUnPrix = (o) => num(o.prixTtc)
  || o.variantes.some((x) => (x.type === 'choix' || x.type === 'cases' || x.type === 'palier') && num(x.prixTtc))
  || (o.grille ?? []).some((x) => num(x.prix))

/** Remise en cours d'une option (champ CMS « Remise »), versions comprises. */
export const remiseOption = (o, c) => meilleure([o], c.maintenant)

/** Prix remisé d'une option. null = pas de prix. */
export function prixOption(o, e, c) {
  const p = prixOptionBrut(o, e, c)
  return num(p) ? remiser(p, remiseOption(o, c)) : p
}

/** Prix sans remise d'une option, seulement s'il y a une remise (sinon null) : c'est le prix barré. */
export function prixOptionAvant(o, e, c) {
  const p = prixOptionBrut(o, e, c)
  return num(p) && p > 0 && remiseOption(o, c) ? p : null
}

/** Prix d'une option selon la version choisie, la finition, la longueur et la plateforme, avant remise. null = pas de prix. */
export function prixOptionBrut(o, e, c) {
  const best = e.finition === 'best'
  const long = gabarit(e, c) === 'long'
  const v = vehicule(e, c)

  if (o.variantes.some((x) => x.type === 'cases')) {
    const dispo = versionsCases(o, e, c)
    if (!dispo.length) return null
    const choisies = e.cases?.[o.slug] ?? []
    const sel = dispo.filter((x) => choisies.includes(x.slug))
    return sel.length ? somme(sel.map((x) => x.prixTtc)) : Math.min(...dispo.map((x) => x.prixTtc))
  }
  // Prix qui dépend du véhicule (Config · Grille prix options, 21/12) : prix complet ; plusieurs lignes = le plus bas.
  if (o.grille?.length && v) {
    const lignes = lignesPrixOption(o, v.plateforme ? [v.plateforme] : [], gabarit(e, c))
    if (lignes.length) return Math.min(...lignes.map((x) => x.prix))
  }
  if (num(o.prixVwT5) && v?.plateforme === PLATEFORME_VW_T5) return o.prixVwT5
  const choix = versionsChoix(o, e, c)
  if (choix.length) {
    const prixDe = (x) => (best && num(x.prixBest) ? x.prixBest : x.prixTtc)
    const sel = choix.find((x) => x.slug === e.versions?.[o.slug])
    const comprise = sel || !c.versionComprise ? null : versionComprise(choix)   // v11, option pas encore ajoutée : prix de la version prise d'office
    return sel ? prixDe(sel) : comprise ? prixDe(comprise) : Math.min(...choix.map(prixDe))
  }
  if (best && long && num(o.prixBestL2)) return o.prixBestL2
  if (best && num(o.prixBest)) return o.prixBest
  if (long && num(o.prixL2)) return o.prixL2
  return num(o.prixTtc) ? o.prixTtc : null
}

/** Ce que la ligne affiche : { prefixe: 'à partir de' | '+' | 'inclus', montant }. */
export function affichagePrix(o, e, c) {
  const p = prixOption(o, e, c)
  if (p === 0) return { prefixe: 'inclus', montant: 0 }
  const casesVides = o.variantes.some((x) => x.type === 'cases') && !(e.cases?.[o.slug] ?? []).length
  const choixVide = versionsChoix(o, e, c).length > 0 && !e.versions?.[o.slug] && !(c.versionComprise && versionComprise(versionsChoix(o, e, c)))
  return { prefixe: casesVides || choixVide ? 'à partir de' : '+', montant: p, avant: prixOptionAvant(o, e, c) }
}

/* ------------------------------------------------------ disponibilité --- */

/**
 * { etat: 'ok' | 'masque' | 'bloque' | 'inclus' | 'offerte', raison?, motif?, refs? }
 * Tout vient des champs du CMS : aucune compatibilité écrite en dur ici.
 */
export function disponibilite(o, e, c) {
  if (o.statut === 'retire' || o.statut === 'a-creer') return { etat: 'masque', raison: 'statut' }
  if (!aUnPrix(o)) return { etat: 'masque', raison: 'prix' }
  if (o.kits.length && e.kit && !o.kits.includes(e.kit)) return { etat: 'masque', raison: 'kit' }
  // Offerte avec le kit (champ CMS) : toujours cochée, sans prix, dès qu'un kit qui l'accepte est choisi.
  if (o.offerte) return e.kit ? { etat: 'offerte', raison: 'offerte', motif: 'Offerte avec le kit.' } : { etat: 'masque', raison: 'kit' }

  const v = vehicule(e, c)
  const noms = (slugs, index) => slugs.map((s) => index.get(s)?.nom ?? s).join(' ou ')

  if (o.finitions.length && e.finition && !o.finitions.includes(e.finition)) {
    return { etat: 'bloque', raison: 'finition', motif: o.motifIndispo || `Nécessite la finition ${noms(o.finitions, c.par.finitions)}.` }
  }
  if (o.plateformes.length && !(v?.plateforme && o.plateformes.includes(v.plateforme))) {
    return { etat: 'bloque', raison: 'plateforme', motif: o.motifIndispo || `Réservé aux plateformes ${noms(o.plateformes, c.par.plateformes)}.` }
  }
  // « Non compatible avec » (21/12) : groupes de véhicules exclus.
  if (v && !compatiblePlateforme(o, v.plateforme ?? null)) {
    return { etat: 'bloque', raison: 'plateforme', motif: o.motifIndispo || 'Pas prévu pour ce véhicule.' }
  }
  for (const dep of o.dependDe) {
    if (!e.options[dep]) {
      return { etat: 'bloque', raison: 'dependance', refs: [dep], motif: o.motifIndispo || `Nécessite « ${c.par.options.get(dep)?.nom ?? dep} ».` }
    }
  }
  // « Compris dans la préparation atelier » (21/12) : réservé à l'atelier et déjà payé par les postes imposés (ex. décoration
  // des parois et portes) : jamais compté deux fois.
  if (o.comprisAtelier && e.montage === 'atelier') {
    return { etat: 'inclus', raison: 'inclus', motif: o.motifInclus || "Déjà compris dans les postes ajoutés d'office avec le montage à l'atelier." }
  }
  if (o.montage === 'atelier' && e.montage !== 'atelier') {
    return { etat: 'bloque', raison: 'atelier', motif: o.motifIndispo || "Posée uniquement par l'atelier Kapam : disponible avec la formule clé en main." }
  }
  if (o.montage === 'inclus' && e.montage === 'atelier') {
    return { etat: 'inclus', raison: 'inclus', motif: o.motifInclus || "Déjà compris dans les postes ajoutés d'office avec le montage à l'atelier." }
  }
  for (const inc of o.incompatibleAvec) {
    if (e.options[inc]) {
      return { etat: 'bloque', raison: 'incompatible', refs: [inc], motif: o.motifIndispo || `Incompatible avec « ${c.par.options.get(inc)?.nom ?? inc} ».` }
    }
  }
  return { etat: 'ok' }
}

/* ----------------------------------------------------- montage atelier --- */

/** Longueur tarifaire des postes imposés : court et moyen → L1, long → L2, sinon L1 à confirmer. */
export function tarifAtelier(e, c) {
  const g = gabarit(e, c)
  if (g === 'long') return { cle: 'L2', certain: true }
  if (g === 'court' || g === 'moyen') return { cle: 'L1', certain: true }
  return { cle: 'L1', certain: false }
}

/** Postes « Imposé en atelier », au tarif de la longueur. */
export function lignesImposees(e, c) {
  if (e.montage !== 'atelier') return []
  const t = tarifAtelier(e, c)
  return c.options
    .filter((o) => o.montage === 'impose' && o.statut !== 'retire')
    .map((o) => ({ option: o.slug, nom: o.nom, montant: t.cle === 'L2' && num(o.prixL2) ? o.prixL2 : o.prixTtc, cle: t.cle, certain: t.certain }))
}

/** Paliers du montage (variantes « Palier de prix » de l'option montage-atelier). */
export function paliersMontage(c) {
  return (optMontage(c)?.variantes ?? [])
    .filter((x) => x.type === 'palier' && num(x.prixTtc))
    .map((x) => ({ min: num(x.min) ? x.min : 0, max: num(x.max) ? x.max : Infinity, prix: x.prixTtc }))
    .sort((a, b) => a.min - b.min)
}

/** Palier atteint pour une base (kit + options + postes imposés, hors montage et VASP). */
export function palierMontage(base, c) {
  const paliers = paliersMontage(c)
  const p = paliers.find((x) => base <= x.max) ?? paliers.at(-1)
  return p ? { ...p } : { min: null, max: null, prix: optMontage(c)?.prixTtc ?? null }
}

/* ------------------------------------------------------------- devis --- */

const supplement = (liste, slug) => liste.find((g) => g.slug === slug)?.prix
export const gammesProposees = (liste) => liste.filter((g) => num(g.prix))
const NUANCES = [['stratifie', 'stratifie', GAMMES_STRATIFIE], ['stratifie2', 'stratifie', GAMMES_STRATIFIE], ['literie', 'literie', HOUSSES]]
/** Gammes d'un nuancier : celles du fichier des nuanciers (c.nuanciers, v11) si elles sont chargées, sinon celles de config.js. */
export const gammesDe = (c, cle) => { const n = NUANCES.find((x) => x[0] === cle); return n ? c?.nuanciers?.[n[1]]?.gammes ?? n[2] : [] }
/** Décor choisi (attributs.<cle>_decor), s'il appartient bien à la gamme choisie. */
export const decorChoisi = (e, c, cle) => {
  const n = NUANCES.find((x) => x[0] === cle), id = e.attributs?.[cle + '_decor']
  return (n && id && c?.nuanciers?.[n[1]]?.decors.find((d) => d.id === id && d.gamme === e.attributs[cle])) || null
}

/**
 * Décor posé d'office (note configurateur, point 3, 15/12) : tant que le client n'a rien choisi, la 3D et le devis
 * montrent un vrai coloris, jamais « À choisir » ni les matières du fichier 3D.
 * Dans une gamme donnée : le décor coché « Par défaut » dans le CMS s'il en fait partie, sinon le premier par Ordre.
 * Sans gamme : le décor « Par défaut » du nuancier, sinon le premier de la gamme incluse par Ordre.
 */
export function decorParDefaut(c, cle, gamme) {
  const n = NUANCES.find((x) => x[0] === cle), N = n && c?.nuanciers?.[n[1]]
  if (!N?.decors?.length) return null
  const proposees = gammesProposees(N.gammes)
  const ok = new Set(proposees.map((g) => g.slug))
  const D = N.decors.filter((d) => ok.has(d.gamme))
  if (gamme) { const G = D.filter((d) => d.gamme === gamme); return G.find((d) => d.defaut) ?? G[0] ?? null }
  const inclus = proposees.find((g) => !g.prix)?.slug
  return D.find((d) => d.defaut) ?? D.find((d) => d.gamme === inclus) ?? D[0] ?? null
}

/**
 * Lignes du récapitulatif. Chaque ligne : { type, montant, ... } ; le libellé est construit par la vue.
 * total = somme des montants connus ; incomplet = au moins un montant inconnu.
 */
export function devis(e, c) {
  const lignes = []
  const k = kit(e, c), f = finition(e, c)
  if (k && f) {
    const pk = prixKit(e, c)
    const ag = agencements(e, c).length ? pk.agencement : null
    lignes.push({ type: 'kit', kit: k.slug, nomKit: nomKit(k, e, c), finition: f.slug, nomFinition: f.nom,
      agencement: ag, nomAgencement: ag ? AGENCEMENTS[ag].libelle : null, lit: ag ? pk.lit : null,
      longueur: gabarit(e, c) === 'sans-objet' ? null : longueur(e, c)?.etiquette ?? null, montant: pk.prix, avant: pk.avant, remise: pk.remise, aCompleter: pk.aCompleter })
  }
  // Options offertes avec le kit : juste sous le kit, à 0 €.
  if (k) for (const o of c.options) {
    if (o.offerte && e.options[o.slug] && disponibilite(o, e, c).etat === 'offerte') lignes.push({ type: 'option', option: o.slug, nom: o.nom, versions: [], montant: 0, offerte: true })
  }
  let indexMontage = -1
  if (e.montage === 'atelier' && optMontage(c)) { indexMontage = lignes.length; lignes.push(null) }
  const w = optVasp(c, e)
  if (e.vasp && w) lignes.push({ type: 'vasp', option: w.slug, nom: w.nom, montant: w.prixTtc })

  for (const o of c.options) {
    if (o.section === SECTION_SERVICES || o.slug === SLUG_MONTAGE || o.slug === SLUG_VASP) continue
    if (!e.options[o.slug]) continue
    if (['bloque', 'masque', 'inclus', 'offerte'].includes(disponibilite(o, e, c).etat)) continue
    const choisies = versionsCases(o, e, c).filter((x) => (e.cases?.[o.slug] ?? []).includes(x.slug))
    const version = versionsChoix(o, e, c).find((x) => x.slug === e.versions?.[o.slug])
    lignes.push({ type: 'option', option: o.slug, nom: o.nom,
      versions: choisies.length ? choisies.map((x) => x.nom) : version ? [version.nom] : [],
      montant: prixOption(o, e, c), avant: prixOptionAvant(o, e, c), remise: prixOptionAvant(o, e, c) ? remiseOption(o, c) : 0 })
  }

  const a = e.attributs ?? {}
  for (const [cle] of NUANCES) {
    const liste = gammesDe(c, cle), prix = supplement(liste, a[cle])
    if (num(prix) && prix > 0) lignes.push({ type: cle, valeur: a[cle], nom: liste.find((g) => g.slug === a[cle]).nom, decor: decorChoisi(e, c, cle)?.nom ?? null, montant: prix })
  }

  if (indexMontage >= 0) {
    const vasp = e.vasp && w ? w.prixTtc : 0
    const postes = lignesImposees(e, c)
    const finitions = somme(postes.map((x) => x.montant))
    const base = somme(lignes.filter((l) => l && num(l.montant)).map((l) => l.montant)) - vasp + finitions
    const p = palierMontage(base, c)
    lignes[indexMontage] = { type: 'montage', option: SLUG_MONTAGE, nom: optMontage(c).nom, palier: p, postes,
      montantPose: p.prix, montantPostes: finitions, montant: num(p.prix) ? p.prix + finitions : null }
  }

  const total = somme(lignes.filter((l) => num(l.montant)).map((l) => l.montant))
  const incomplet = lignes.some((l) => !num(l.montant))
  return { lignes, total: Math.round(total * 100) / 100, incomplet }
}

/** Total si le client choisissait ce montage, sans toucher à l'état. */
export const estimation = (mode, e, c) => devis({ ...e, montage: mode, vasp: mode === 'atelier' ? e.vasp : false }, c)

/* ------------------------------------------------------------ cohérence --- */

/** Retire ce qui n'est plus disponible, pour que le total reste honnête. Renvoie un nouvel état. */
export function nettoyer(e0, c) {
  const e = structuredClone(e0)
  e.attributs ??= {}
  // Un kit que le véhicule n'accepte pas (lien partagé, état ancien) ne reste pas au devis.
  const kv = vehicule(e, c)?.kits
  if (e.kit && kv?.length && !kv.includes(e.kit)) { e.kit = null; e.finition = null }
  if (e.kit && e.finition && vehicule(e, c) && !prixKit(e, c).dispo) e.finition = null
  // Agencement qui n'existe plus pour ce kit, cette finition ou cette longueur : on revient à celui d'office, sans message.
  if (e.agencement && !agencements(e, c).some((a) => a.slug === e.agencement)) e.agencement = null
  if (e.finition !== 'best') { e.attributs.stratifie = ''; e.attributs.stratifie2 = '' }
  if (!e.options[SLUG_BICOLORE]) e.attributs.stratifie2 = ''
  // Tant que le fichier des nuanciers est en cours de chargement (v11), on ne juge pas les gammes enregistrées.
  if (!c.nuanciersEnAttente) for (const [cle] of NUANCES) {
    if (e.attributs[cle] && !num(supplement(gammesDe(c, cle), e.attributs[cle]))) e.attributs[cle] = ''
    if (e.attributs[cle + '_decor'] && c.nuanciers && !decorChoisi(e, c, cle)) e.attributs[cle + '_decor'] = ''
  }
  for (const [cle] of NUANCES) if (!e.attributs[cle] && e.attributs[cle + '_decor']) e.attributs[cle + '_decor'] = ''
  // Point 3 (15/12) : dès qu'un kit est montré, stratifié (Best) et housses portent un décor. Le deuxième stratifié reste
  // à choisir : tant qu'il ne l'est pas, la 3D habille tout le mobilier du premier.
  if (e.kit && e.finition && c.nuanciers && !c.nuanciersEnAttente) {
    for (const cle of e.finition === 'best' ? ['stratifie', 'literie'] : ['literie']) {
      if (e.attributs[cle + '_decor']) continue
      const d = decorParDefaut(c, cle, e.attributs[cle])
      if (d) { e.attributs[cle] = d.gamme; e.attributs[cle + '_decor'] = d.id }
    }
  }
  if (e.montage !== 'atelier' || (optVasp(c) && !optVasp(c, e))) e.vasp = false

  let change
  do {
    change = false
    for (const o of c.options) {
      if (o.offerte && !e.options[o.slug] && disponibilite(o, e, c).etat === 'offerte') { e.options[o.slug] = true; change = true }
    }
    for (const slug of Object.keys(e.options)) {
      const o = c.par.options.get(slug)
      if (!o || ['bloque', 'masque'].includes(disponibilite(o, e, c).etat)) {
        delete e.options[slug]; delete e.versions?.[slug]; delete e.cases?.[slug]
        change = true
      }
    }
  } while (change)
  return e
}

/** L'étape peut-elle être validée ? Index des étapes Webflow : 0 = 1.1, 1 = 1.2, 2 = 1.3, 3 = 2.1, 4 = 3.1, 5 = 3.2. */
export function etapeComplete(e, c) {
  switch (e.etape) {
    case 0: return !!e.marque
    case 1: return !!vehicule(e, c)
    case 2: return !!vehicule(e, c) && !!longueur(e, c)
    case 3: return !!e.kit && !!e.finition && !!e.montage
    default: return true
  }
}
