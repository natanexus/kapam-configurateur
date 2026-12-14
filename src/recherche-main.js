/* Point d'entrée de la recherche (dist/recherche.js), chargé sur toutes les pages :
   panneau de la nav ([data-recherche="panneau"]) et page de résultats ([data-recherche="page"]). */
import { creerPage, creerPanneau, lireIndex, telechargerIndex } from './recherche.js'

export * from './recherche.js'

function demarrer() {
  if (window.kapamRecherche) return
  const racinePage = document.querySelector('[data-recherche="page"]')
  const racinePanneau = document.querySelector('[data-recherche="panneau"]')
  const page = racinePage ? creerPage({ racine: racinePage, document, window }) : null
  page?.demarrer()

  const panneau = racinePanneau ? creerPanneau({
    racine: racinePanneau,
    document,
    window,
    chargerIndex: () => (page
      ? page.index
      : telechargerIndex(racinePanneau.getAttribute('data-page') || '/recherche', { fetch: window.fetch.bind(window), DOMParser: window.DOMParser })),
  }) : null

  document.documentElement.classList.add('recherche-prete')
  window.kapamRecherche = { page, panneau, lireIndex }
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', demarrer)
else demarrer()
