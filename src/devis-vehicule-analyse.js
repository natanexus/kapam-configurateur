/* « Mon devis » : faut-il proposer un véhicule pour tout le devis ? Module léger, chargé sur toutes les pages ;
 * le recalcul (devis-vehicule.js) n'est chargé qu'au clic. */

export const normer = (t) => String(t ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim()
/** « Renault Trafic 3 · 2014+ » → « renault trafic 3 » : le millésime ne distingue pas deux véhicules aux yeux du visiteur. */
export const cleNom = (nom) => normer(String(nom ?? '').split('·')[0])

/** Ligne qui attend un véhicule : drapeau posé à l'ajout, sinon la mention écrite dans le détail (lignes plus anciennes). */
export const attendVehicule = (x) => !x.incompatible && !x.choix?.vehicule && !x.vehicules?.length
  && (x.besoinVehicule === true || /v[ée]hicule à préciser/i.test(x.detail ?? ''))

/**
 * Que proposer dans le panneau ?
 * @param {object[]} elements  éléments ajoutés (kapam.devis.v1)
 * @param {{ nom: string, slug?: string }|null} configuration  véhicule de la configuration du configurateur
 * @param {string|null} memo  véhicule choisi ailleurs sur le site (« Renault Trafic 3 »)
 * @param {{ nom: string }|null} retenu  véhicule déjà appliqué depuis le panneau : la configuration d'un autre véhicule
 *   n'est alors plus proposée (elle porte l'alerte d'incompatibilité).
 * @returns {null | { cas: 'plusieurs', candidats } | { cas: 'appliquer', candidat, n }}
 */
export function analyser(elements, configuration = null, memo = null, retenu = null) {
  const candidats = new Map()
  const noter = (nom, extra = {}) => { const k = cleNom(nom); if (k && !candidats.has(k)) candidats.set(k, { nom: String(nom).split('·')[0].trim(), ...extra }) }
  if (retenu?.nom) noter(retenu.nom, { retenu: true })
  else if (configuration?.nom) noter(configuration.nom, { configuration: true })
  for (const x of elements) for (const n of x.vehicules ?? []) if (!x.incompatible) noter(n)
  const enAttente = elements.filter(attendVehicule)
  if (!candidats.size && memo && enAttente.length) noter(memo, { memo: true })
  const liste = [...candidats.values()]
  if (liste.length >= 2) return { cas: 'plusieurs', candidats: liste }
  if (liste.length === 1 && enAttente.length) return { cas: 'appliquer', candidat: liste[0], n: enAttente.length }
  return null
}

