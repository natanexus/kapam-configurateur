/* Prix des cartes kit hors boutique (recette du 22/12/2026, KAP-006) : « Nos autres kits », carrousels, comparateur, méga-menu.
 * Leur prix est lié au champ « Prix mini » du kit, sans la remise du CMS : le même kit s'affichait à 2 140 € ici et à 1 926 € dans la boutique.
 * On applique la règle de la boutique (prixCarte : le plus bas de la grille, remises en cours comprises), ancien prix barré. */
import { lireCatalogue } from './lecture-cms.js'
import { indexer } from './catalogue.js'
import { prixCarte } from './boutique.js'
import { barrer } from './remise.js'
import { euros } from './format.js'
import { racineDonnees } from './donnees.js'

const CARTES = '.fiche-kit_autre-kit_item, .fiche-kit_autre-kit_link-block, .boutique_carte, .nav_kits_tuile, .fiche-kit_comp_header, .fiche-kit_comp_header_text-wr'
const PRIX = '.fiche-kit_autre-kit_pricing, .fiche-kit_comp_header_prix, .nav_kits_prix_valeur'
const nombre = (t) => { const n = Number(String(t ?? '').replace(/[^\d,]/g, '').replace(',', '.')); return Number.isFinite(n) && n > 0 ? n : null }

/** Slug du kit d'une carte : son lien vers la fiche, sinon son titre (« Kit Travel »). */
function kitDe(el, kits) {
  for (let b = el; b && b !== el.ownerDocument.body; b = b.parentElement) {
    const lien = b.matches('a[href*="/config-kits/"]') ? b : b.matches(CARTES) ? b.querySelector('a[href*="/config-kits/"]') : null
    const slug = lien?.getAttribute('href').match(/\/config-kits\/([a-z0-9-]+)/)?.[1]
    if (slug) return kits.get(slug) ?? null
    const titre = b.querySelector(':scope [class*="_title"]')?.textContent.trim().toLowerCase()
    if (titre) return [...kits.values()].find((k) => k.nom.trim().toLowerCase() === titre) ?? null
  }
  return null
}

export function appliquerPrixKits(doc, catalogue) {
  let n = 0
  for (const el of doc.querySelectorAll(PRIX)) {
    if (el.hasAttribute('data-prix-kit') || el.closest('[data-carte]')) continue      // cartes de la boutique : gérées par boutique.js
    const affiche = nombre(el.textContent); if (affiche === null) continue              // « € » à part
    const kit = kitDe(el, catalogue.par.kits); if (!kit) continue
    const { montant, avant } = prixCarte(kit, { finition: [] }, catalogue)
    if (montant === null || !avant || montant >= affiche) continue
    el.setAttribute('data-prix-kit', '')
    el.textContent = montant.toLocaleString('fr-FR').replace(/\s/g, '\u202f')
    barrer(el, euros(affiche))
    n += 1
  }
  return n
}

export async function brancherPrixKits(doc, win) {
  if (![...doc.querySelectorAll(PRIX)].length) return
  const zone = await racineDonnees(null, ['grille', 'kits', 'finitions'], win)
  appliquerPrixKits(doc, indexer(lireCatalogue(zone)))
}
