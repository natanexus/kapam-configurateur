/* Point d'entrée chargé par les pages catégorie de la boutique (dist/boutique.js). */
import { lireCatalogue } from './lecture-cms.js'
import { indexer } from './catalogue.js'
import { creerBoutique, completerDepuisPage } from './boutique.js'
import { remiseLigne, num } from './regles.js'
import { remiser, barrer } from './remise.js'

export * from './boutique.js'
export { indexer, lireCatalogue }

function demarrer() {
  const racine = document.querySelector('[data-boutique]')
  if (!racine) return
  const catalogue = indexer(completerDepuisPage(lireCatalogue(document), racine))
  const app = creerBoutique({ racine, catalogue, document })
  app.rendre()
  document.documentElement.classList.add('boutique-prete')
  // Prix « à partir de » d'un kit pour un véhicule, remises du CMS comprises : { montant, avant } (pas à pas des pages).
  const prixKitVehicule = (slugKit, v) => {
    let bas = null
    for (const g of catalogue.grille) {
      if (g.kit !== slugKit || g.groupe !== v?.groupe || g.statut === 'retire' || g.statut === 'a-creer' || !num(g.prix)) continue
      const pct = remiseLigne(g, catalogue), p = remiser(g.prix, pct)
      if (!bas || p < bas.montant) bas = { montant: p, avant: pct ? g.prix : null }
    }
    return bas ?? { montant: null, avant: null }
  }
  window.kapamBoutique = { app, catalogue, prixKitVehicule, barrer }
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', demarrer)
else demarrer()
