/* Point d'entrée de la fiche produit de la boutique (dist/fiche-produit.js), gabarit Config · Options. */
import { lireCatalogue } from './lecture-cms.js'
import { indexer } from './catalogue.js'
import { creerFicheProduit } from './fiche-produit-vue.js'

export * from './fiche-produit.js'
export { creerFicheProduit }

function demarrer() {
  if (!document.querySelector('[data-fiche="accessoire"]')) return
  const brut = lireCatalogue(document)
  const catalogue = indexer(brut)
  catalogue.gammesNuanciers = brut.gammesNuanciers ?? []
  catalogue.decors = brut.decors ?? []
  const fiche = creerFicheProduit({ document, catalogue })
  if (fiche) document.documentElement.classList.add('fiche-produit-prete')
  window.kapamFicheProduit = { fiche, catalogue }
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', demarrer)
else demarrer()
