/* « Mon devis » : ce que les pages de la boutique ajoutent à la liste.
 *   carte d'accessoire  [data-carte="produit"] data-produit data-nom, avec un bouton [data-devis-ajouter] sans valeur ;
 *   fiche kit           [data-fiche="kit"] data-slug : le formulaire (finition, tissu) et la case [data-montage="atelier"].
 * Les prix repris sont ceux que la page affiche au moment du clic : indicatifs, jamais calculés ici. */
import { IMAGE_ATELIER } from './config.js'

const texte = (el) => (el?.textContent ?? '').replace(/\s+/g, ' ').trim()

/** « à partir de 1 290,50 € » → 1290.5 ; pas de chiffre (« prix à compléter ») → null. */
export function prixAffiche(t) {
  const m = String(t ?? '').match(/\d[\d\s  ]*(?:[.,]\d+)?/)
  if (!m) return null
  const n = parseFloat(m[0].replace(/[\s  ]/g, '').replace(',', '.'))
  return Number.isFinite(n) ? n : null
}

const image = (el) => el?.currentSrc || el?.getAttribute?.('src') || null

/** Élément d'une carte de la boutique : ce que la carte affiche. */
export function elementDeCarte(carte) {
  const d = carte.dataset
  return {
    id: d.produit || d.kit || '',
    nom: d.nom || texte(carte.querySelector('[data-champ="nom"]')),
    prix: prixAffiche(texte(carte.querySelector('[data-champ="prix"]'))),
    image: image(carte.querySelector('[data-champ="visuel"], img')),
  }
}

/** Choix faits dans le formulaire de la fiche : [{ nom: 'Finition', valeur: 'Best' }, …]. */
export function choixDeFiche(fiche) {
  return [...fiche.querySelectorAll('input[type="radio"]:checked')].map((r) => {
    const groupe = r.closest('.w-dyn-list, [data-groupe]')
    let tete = groupe?.previousElementSibling
    while (tete && !tete.querySelector('.fiche-kit_selecteur_nom')) tete = tete.previousElementSibling
    return {
      nom: texte(tete?.querySelector('.fiche-kit_selecteur_nom')),
      valeur: texte(r.closest('label')?.querySelector('.w-form-label, .fiche-kit_selec_radio-title')) || r.value,
    }
  }).filter((x) => x.valeur)
}

/** Choix tenus par le script de la fiche (window.kapamFiche.choix()), s'il est là : finition, stratifié, tissu, prix. */
export function choixDuScript(win) {
  try {
    const c = win?.kapamFiche?.choix?.()
    if (!c) return null
    const decor = (nom, d) => (d?.nom ? { nom, valeur: [d.gamme, d.nom].filter(Boolean).join(' ') } : null)
    return {
      prix: typeof c.prix === 'number' && Number.isFinite(c.prix) ? c.prix : null,
      choix: [c.finition ? { nom: 'Finition', valeur: String(c.finition) } : null, decor('Stratifié', c.stratifie), decor('Housses', c.tissu)].filter(Boolean),
    }
  } catch { return null }
}

/** Choix bruts du script de la fiche, pour recalculer le kit si le véhicule change dans « Mon devis ». */
export function choixKit(slug, win) {
  try {
    const c = win?.kapamFiche?.choix?.()
    return { kit: slug, finition: c?.finition ? String(c.finition).toLowerCase() : null, literie: c?.tissu?.id ?? null, stratifie: c?.stratifie?.id ?? null }
  } catch { return { kit: slug } }
}

/** Prix affiché sur la fiche, à jour des choix. */
export function prixDeFiche(fiche, win = null) {
  return choixDuScript(win)?.prix
    ?? [...fiche.querySelectorAll('[data-champ="prix-mini"]')].map((el) => prixAffiche(texte(el))).find((n) => n !== null) ?? null
}

/** Paliers du montage en atelier lus dans une page qui porte les variantes du CMS (la page Configurateur). */
export function paliersDepuis(doc) {
  const n = (x) => { const v = parseFloat(x); return Number.isFinite(v) ? v : null }
  return [...doc.querySelectorAll('[data-item="variantes"][data-option="montage-atelier"]')]
    .filter((el) => /palier/i.test(el.dataset.type ?? '') && n(el.dataset.prixTtc) !== null)
    .map((el) => ({ min: n(el.dataset.min) ?? 0, max: n(el.dataset.max) ?? Infinity, prix: n(el.dataset.prixTtc) }))
    .sort((a, b) => a.min - b.min)
}

/** Prix de la pose pour un montant de kit ; null si les paliers ou le montant manquent. */
export function prixPose(base, paliers) {
  if (!paliers?.length || base === null) return null
  return (paliers.find((x) => base <= x.max) ?? paliers.at(-1)).prix
}

export const idMontage = (slug) => `montage:${slug}`

/** La pose en atelier d'un kit, telle qu'elle entre dans la liste. */
export function elementMontage(fiche, paliers, win = null, url = null) {
  const slug = fiche.dataset.slug || ''
  return { id: idMontage(slug), nom: 'Montage en atelier Kapam', detail: `Pour le ${texte(fiche.querySelector('h1'))}`, prix: prixPose(prixDeFiche(fiche, win), paliers), image: IMAGE_ATELIER, url, produit: 'montage', choix: { kit: slug } }
}

/** Éléments d'une fiche kit : le kit, puis la pose en atelier si la case est cochée. */
export function elementsDeFiche(fiche, url = null, { paliers = null, win = null } = {}) {
  const slug = fiche.dataset.slug || ''
  const nom = texte(fiche.querySelector('h1'))
  const choix = choixDuScript(win)?.choix ?? choixDeFiche(fiche)
  const elements = [{
    id: ['kit', slug, ...choix.map((x) => x.valeur.toLowerCase())].join(':'),
    nom,
    detail: choix.map((x) => (x.nom ? `${x.nom} ${x.valeur}` : x.valeur)).join(' · ') || null,
    prix: prixDeFiche(fiche, win), image: image(fiche.querySelector('img')), url,
    produit: 'kit', choix: choixKit(slug, win), besoinVehicule: true,
  }]
  const pose = fiche.querySelector('[data-montage="atelier"]')
  if (pose?.getAttribute('aria-pressed') === 'true') elements.push(elementMontage(fiche, paliers, win, url))
  return elements.filter((x) => x.id && x.nom)
}

/**
 * Deux groupes de boutons radio qui portent le même nom n'acceptent qu'un seul choix à eux deux :
 * on donne à chaque groupe le nom de sa rubrique, seulement s'il y a collision.
 */
export function separerGroupes(fiche) {
  const groupes = [...fiche.querySelectorAll('.w-dyn-list')].map((g) => [...g.querySelectorAll('input[type="radio"]')]).filter((g) => g.length)
  const noms = groupes.map((g) => g[0].name)
  if (new Set(noms).size === noms.length) return
  groupes.forEach((g, i) => { for (const r of g) r.name = `${noms[i] || 'choix'}-${i + 1}` })
}
