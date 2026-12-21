/* Point d'entrée chargé par les pages catégorie de la boutique (dist/boutique.js). */
import { lireCatalogue } from './lecture-cms.js'
import { indexer } from './catalogue.js'
import { creerBoutique, completerDepuisPage } from './boutique.js'
import { remiseLigne, num } from './regles.js'
import { remiser, barrer } from './remise.js'
import { porte, racineDonnees } from './donnees.js'

export * from './boutique.js'
export { indexer, lireCatalogue }

async function demarrer() {
  const racine = document.querySelector('[data-boutique]')
  if (!racine) return
  // Catalogue : listes cachées de la page si elles y sont encore ; sinon la page de données (21/12), dont on ne garde
  // que les produits dont la page affiche la carte (les listes de la page étaient filtrées par section).
  const surPlace = porte(document, ['options'])
  let source = document
  try { source = await racineDonnees(document, ['options'], window) } catch (err) { console.warn('Boutique : données indisponibles', err) }
  const brut = lireCatalogue(source)
  if (!surPlace) {
    const cartes = new Set([...racine.querySelectorAll('[data-carte="produit"][data-produit]')].map((el) => el.dataset.produit))
    if (cartes.size) brut.options = brut.options.filter((o) => cartes.has(o.slug))
  }
  const catalogue = indexer(completerDepuisPage(brut, racine))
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
