/* Page de données du catalogue (/donnees-catalogue, 21/12/2026).
 * Les listes CMS cachées ne sont plus posées sur chaque page : Webflow mettait 1,3 à 3,7 s à fabriquer ces pages
 * à la première visite après chaque publication. Une seule page les porte toutes ; les scripts la lisent ici,
 * une fois par page. Tant qu'une page garde encore ses propres listes, on les lit sur place, sans requête. */

export const URL_DONNEES = '/donnees-catalogue'

let promesse = null

/** Document de la page de données (une requête par page vue ; « no-cache » : revalidé auprès du CDN). */
export function documentDonnees(win = globalThis) {
  if (promesse) return promesse
  promesse = win.fetch(URL_DONNEES, { credentials: 'same-origin', cache: 'no-cache' })
    .then((r) => { if (!r.ok) throw new Error(`${URL_DONNEES} : ${r.status}`); return r.text() })
    .then((t) => {
      const doc = new win.DOMParser().parseFromString(t, 'text/html')
      if (!doc.querySelector('[data-cms-donnees] [data-item="options"]')) throw new Error(`${URL_DONNEES} : pas de données`)
      return doc
    })
  promesse.catch(() => { promesse = null })
  return promesse
}

/** La racine porte-t-elle ces collections (au moins un élément de chacune) ? */
export const porte = (racine, collections) => !!racine && collections.every((c) => racine.querySelector(`[data-item="${c}"]`))

/**
 * Où lire les données : la racine donnée si elle porte déjà ces collections, sinon la page de données.
 * @returns {Promise<ParentNode>}
 */
export async function racineDonnees(racine, collections, win = globalThis) {
  if (porte(racine, collections)) return racine
  const doc = await documentDonnees(win)
  return doc.querySelector('[data-cms-donnees]') ?? doc
}
