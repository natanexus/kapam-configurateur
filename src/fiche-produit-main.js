/* Point d'entrée de la fiche produit de la boutique (dist/fiche-produit.js), gabarit Config · Options. */
import { lireCatalogue } from './lecture-cms.js'
import { indexer } from './catalogue.js'
import { creerFicheProduit } from './fiche-produit-vue.js'
import { racineDonnees } from './donnees.js'

export * from './fiche-produit.js'
export { creerFicheProduit }

async function demarrer() {
  if (!document.querySelector('[data-fiche="accessoire"]')) return
  // Catalogue : bloc caché du gabarit s'il est encore là, sinon la page de données (21/12).
  let racine = document
  try { racine = await racineDonnees(document, ['options', 'variantes'], window) } catch (err) { console.warn('Fiche produit : données indisponibles', err) }
  const brut = lireCatalogue(racine)
  // Kits et finitions : pas dans le bloc caché du gabarit, mais présents ailleurs dans la page (menus) : on les y prend.
  if (!brut.kits?.length || !brut.finitions?.length) {
    const page = lireCatalogue({ querySelector: () => null, querySelectorAll: (q) => document.querySelectorAll(q) })
    for (const cle of ['kits', 'finitions']) {
      if (brut[cle]?.length) continue
      const vus = new Set()
      brut[cle] = (page[cle] ?? []).filter((x) => x.slug && !vus.has(x.slug) && vus.add(x.slug))
    }
  }
  const catalogue = indexer(brut)
  catalogue.gammesNuanciers = brut.gammesNuanciers ?? []
  catalogue.decors = brut.decors ?? []
  const fiche = creerFicheProduit({ document, catalogue })
  if (fiche) document.documentElement.classList.add('fiche-produit-prete')
  window.kapamFicheProduit = { fiche, catalogue }
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', demarrer)
else demarrer()
