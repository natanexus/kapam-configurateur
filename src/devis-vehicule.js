/* « Mon devis » : un seul véhicule pour toute la demande (validé par Thomas le 21/12).
 *
 * Quand le devis mélange plusieurs véhicules, ou qu'un véhicule est connu alors que des lignes restent
 * « véhicule à préciser », le panneau propose d'appliquer un véhicule à tout le devis. Les prix sont alors
 * recalculés : les grilles viennent de la page de données (/donnees-catalogue), chargée à ce moment-là.
 * Les produits non prévus pour ce véhicule restent dans la liste, avec l'alerte d'incompatibilité.
 */
import { lireCatalogue } from './lecture-cms.js'
import { indexer } from './catalogue.js'
import * as R from './regles.js'
import { depuisCms } from './v11/nuanciers.js'
import {
  CLE_CHOIX, CLE_LONGUEUR, besoinVehicule, completerChoix, elementDevis, etatVehicule, marqueDe, nomCourt, nomVehicule,
} from './fiche-produit.js'
import { paliersDepuis, prixPose } from './devis-pages.js'
import { pourcentage, remiser } from './remise.js'

import { documentDonnees, URL_DONNEES } from './donnees.js'
export { URL_DONNEES }

import { analyser, attendVehicule, cleNom, normer } from './devis-vehicule-analyse.js'
export { analyser, attendVehicule }

/* ----------------------------------------------------------- données --- */

let promesse = null
/** Pages de secours tant que /donnees-catalogue n'est pas publiée : le configurateur (prix des kits) et une fiche produit
 *  (prix des options par véhicule). */
const SECOURS = ['/config-options/aerateurs-de-fenetres', '/configurateur']

/** Catalogue brut de plusieurs documents : chaque collection est prise dans le premier document qui la porte. */
function fusionner(docs) {
  const bruts = docs.map((d) => lireCatalogue(d))
  const brut = {}
  for (const b of bruts) for (const [k, v] of Object.entries(b)) if (!(Array.isArray(brut[k]) && brut[k].length)) brut[k] = v
  return brut
}

/** Catalogue complet, lu une fois par page sur /donnees-catalogue (à défaut sur les pages de secours). */
export function chargerCatalogue(win = globalThis) {
  if (promesse) return promesse
  // « no-cache » : le navigateur revalide auprès du CDN (rapide) au lieu de resservir une vieille réponse, par exemple une 404 d'avant la publication.
  const lire = (url) => win.fetch(url, { credentials: 'same-origin', cache: 'no-cache' })
    .then((r) => { if (!r.ok) throw new Error(`${url} : ${r.status}`); return r.text() })
    .then((t) => new win.DOMParser().parseFromString(t, 'text/html'))
  const construire = (docs) => {
    const brut = fusionner(docs)
    if (!brut.options?.length || !brut.vehicules?.length || !brut.grille?.length) throw new Error('données catalogue incomplètes')
    const c = indexer(brut)
    c.gammesNuanciers = brut.gammesNuanciers ?? []
    c.decors = brut.decors ?? []
    c.nuanciers = depuisCms(brut)
    c.paliers = docs.map((d) => paliersDepuis(d)).find((p) => p.length) ?? []
    return c
  }
  promesse = documentDonnees(win).then((d) => construire([d]))
    .catch(() => Promise.all(SECOURS.map(lire)).then(construire))
  promesse.catch(() => { promesse = null })
  return promesse
}

/** Véhicule du catalogue d'après un nom affiché (« Renault Trafic 3 · 2014+ », « Renault Trafic 3 L1H1 »). */
export function vehiculeDuNom(c, nom) {
  const k = cleNom(nom)
  const vivants = c.vehicules.filter((v) => v.statut !== 'retire' && v.statut !== 'a-creer')
  const complet = (v) => cleNom(`${marqueDe(v, c)} ${v.modele}`)
  return vivants.find((v) => complet(v) === k)
    ?? vivants.find((v) => k.startsWith(complet(v) + ' '))     // nom suivi de la longueur
    ?? null
}

/** Longueur indiquée dans un nom (« … L1H1 », « … Long ») pour ce véhicule, sinon null. */
export function longueurDuNom(v, nom, uniqueParDefaut = true) {
  const n = ' ' + normer(nom).replace(/[·,]/g, ' ') + ' '
  return v.longueurs.find((l) => n.includes(' ' + normer(l.etiquette) + ' '))?.slug ?? (uniqueParDefaut && v.longueurs.length === 1 ? v.longueurs[0].slug : null)
}

/* ----------------------------------------------------------- recalcul --- */

/** Choix d'une ligne ajoutée avant le 21/12 au soir (sans `choix`), retrouvés dans son identifiant. */
export function choixDepuisId(x, o, c) {
  const s = { finition: 'soft', cases: [] }
  for (const t of String(x.id).split('|').slice(1)) {
    if (t === 'soft' || t === 'best') s.finition = t
    else if (c.par.vehicules.has(t)) s.vehicule = t
    else if ((c.decors ?? []).some((d) => d.slug === t)) s.decor = t
    else if ((o.grille ?? []).some((l) => l.slug === t)) s.ligne = t
    else {
      const v = (o.variantes ?? []).find((y) => y.slug === t)
      if (v?.type === 'cases') s.cases.push(t); else if (v) s.version = t
    }
  }
  return s
}

const prixRemise = (o, n) => { const pct = pourcentage(o); return typeof n === 'number' && pct ? remiser(n, pct) : n }

/** Un produit de la boutique pour ce véhicule. */
function produitPour(x, o, c, v, longueur) {
  if (!besoinVehicule(o, c)) return x
  if (etatVehicule(o, v, c) === 'non-compatible') return { ...x, incompatible: nomCourt(v, c) }
  const s0 = x.choix ?? choixDepuisId(x, o, c)
  // Longueur : celle choisie dans le panneau, sinon celle déjà connue pour ce véhicule (choix enregistrés ou détail « … L1H1 »).
  const connue = s0.vehicule === v.slug ? s0.longueur ?? longueurDuNom(v, x.detail, false) : null
  const s = completerChoix(o, c, { ...s0, vehicule: v.slug, longueur: longueur ?? connue ?? null })
  const n = elementDevis(o, c, s, x.url)
  return { ...x, id: n.id, detail: n.detail ? n.detail[0].toUpperCase() + n.detail.slice(1) : n.detail, prix: prixRemise(o, n.prix),
    vehicules: n.vehicules, choix: n.choix, produit: o.slug, besoinVehicule: true, incompatible: null }
}

/** Kit ajouté depuis sa fiche, pour ce véhicule : prix du configurateur (kit, finition, housses, stratifié, remises). */
function kitPour(x, c, v, longueur) {
  const ch = x.choix ?? (() => { const t = String(x.id).split(':'); return { kit: t[1], finition: t[2] } })()
  const k = c.par.kits.get(ch.kit)
  if (!k) return x
  if (v.kits?.length && !v.kits.includes(k.slug)) return { ...x, incompatible: nomCourt(v, c) }
  const nom = `${nomCourt(v, c)}${v.longueurs.find((l) => l.slug === longueur) ? ' ' + v.longueurs.find((l) => l.slug === longueur).etiquette : ''}`
  const base = { ...x, choix: { ...ch, vehicule: v.slug, longueur }, vehicules: [nomVehicule(v, c)], incompatible: null }
  const detail = String(x.detail ?? '').split(' · ').filter((m) => !/^v[ée]hicule|longueur à préciser/i.test(m) && !m.startsWith(nomCourt(v, c)))
  if (!longueur) return { ...base, detail: [...detail, nom, 'longueur à préciser'].join(' · ') }
  const attributs = { ...R.etatVide().attributs }
  for (const [cle, id] of [['literie', ch.literie], ['stratifie', ch.stratifie]]) {
    const d = id && c.nuanciers?.[cle]?.decors?.find((y) => y.id === id)
    if (d) { attributs[cle] = d.gamme; attributs[cle + '_decor'] = d.id }
  }
  const e = R.nettoyer({ ...R.etatVide(), marque: v.marque, vehicule: v.slug, longueur, kit: k.slug, finition: String(ch.finition ?? 'soft').toLowerCase(), attributs, montage: null }, c)
  const d = R.devis(e, c)
  return { ...base, prix: d.incomplet ? x.prix : d.total, detail: [...detail, nom].join(' · ') }
}

/**
 * Applique un véhicule (et sa longueur si connue) à toutes les lignes ajoutées. Les doublons créés sont fusionnés
 * (plus grande quantité).
 * @returns {object[]} nouveaux éléments
 */
export function appliquerVehicule(elements, c, v, longueur = null) {
  const out = []
  for (const x of elements) {
    let y = x
    if (String(x.id).startsWith('montage:')) y = x                 // recalculée après son kit
    else if (String(x.id).startsWith('kit:')) y = kitPour(x, c, v, longueur)
    else {
      const o = c.par.options.get(x.produit ?? String(x.id).split('|')[0])
      y = o ? produitPour(x, o, c, v, longueur) : x
    }
    const deja = out.find((z) => z.id === y.id)
    // Le même produit pour deux véhicules devient une seule ligne : c'était le même besoin, on garde la plus grande quantité.
    if (deja) deja.quantite = Math.max(deja.quantite ?? 1, y.quantite ?? 1); else out.push({ ...y })
  }
  // Pose en atelier : son palier suit le nouveau prix du kit.
  for (const m of out.filter((z) => String(z.id).startsWith('montage:'))) {
    const kit = out.find((z) => String(z.id).startsWith('kit:' + m.id.slice(8)))
    const p = kit && c.paliers?.length ? prixPose(kit.prix, c.paliers) : null
    if (p !== null) m.prix = p
  }
  return out
}

/** Le véhicule retenu devient celui du site : fiches, boutique et configurateur le reprennent. */
export function memoriserVehicule(stockage, v, c, longueur = null) {
  stockage.ecrire(CLE_CHOIX, { m: marqueDe(v, c), v: v.modele, a: v.millesime ?? '' })
  stockage.ecrire(CLE_LONGUEUR, longueur ? { vehicule: v.slug, longueur } : null)
}

