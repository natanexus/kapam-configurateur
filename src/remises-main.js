/* Point d'entrée chargé par les pages dont le prix est lié directement au CMS (dist/remises.js) :
 * fiche produit (gabarit « Config · Options Template ») et ses suggestions.
 * Contrat : un élément [data-remise] (+ [data-fin-remise]) lié aux champs « Remise (%) » et « Fin de la remise » du produit.
 *   - s'il porte data-prix (bouton « Ajouter à mon devis ») : data-prix devient le prix remisé ;
 *   - s'il est, ou contient, [data-champ="prix"] : le montant devient le prix remisé, l'ancien prix est barré à côté.
 * Les listes CMS cachées ([data-item]) ne sont jamais touchées. Les pages de la boutique et le configurateur ont leur propre calcul. */
import { pourcentage, remiser, barrer } from './remise.js'
import { euros } from './format.js'

const nombre = (t) => {
  const m = String(t ?? '').match(/\d[\d\s  ]*(?:[.,]\d+)?/)
  if (!m) return null
  const n = parseFloat(m[0].replace(/[\s  ]/g, '').replace(',', '.'))
  return Number.isFinite(n) ? n : null
}
const enTexte = (n) => n.toLocaleString('fr-FR', { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 }).replace(/[   ]/g, ' ')

export function appliquerRemises(doc = document, maintenant = new Date()) {
  for (const el of doc.querySelectorAll('[data-remise]:not([data-item])')) {
    if (el.hasAttribute('data-remise-faite')) continue
    const pct = pourcentage({ remise: el.dataset.remise, finRemise: el.dataset.finRemise }, maintenant)
    if (!pct) continue
    el.setAttribute('data-remise-faite', '')
    if (!el.matches('[data-champ]') && el.hasAttribute('data-prix')) {
      const p = nombre(el.dataset.prix)
      if (p !== null) el.dataset.prix = String(remiser(p, pct))
    }
    const prixEl = el.matches('[data-champ="prix"]') ? el : el.querySelector('[data-champ="prix"]')
    const p = prixEl ? nombre(prixEl.textContent) : null
    if (p === null) continue
    const n = remiser(p, pct)
    // Le montant garde sa forme (« 69 » suivi d'un « € » à part, ou « 69 € ») ; l'ancien prix barré est écrit en entier.
    prixEl.textContent = prixEl.textContent.replace(/\d[\d\s  ]*(?:[.,]\d+)?/, enTexte(n))
    if (prixEl.hasAttribute('data-prix')) prixEl.dataset.prix = String(n)
    barrer(prixEl, euros(p))
  }
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => appliquerRemises())
  else appliquerRemises()
}
