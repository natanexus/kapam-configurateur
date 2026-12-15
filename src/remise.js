/* Remises pilotées par le CMS (décision de Thomas du 15/12/2026).
 *
 * Champs CMS « Remise (%) » (data-remise) et « Fin de la remise » (data-fin-remise), sur :
 *   Config · Finitions      : tous les prix de kit dans cette finition (ex. −10 % sur le Soft) ;
 *   Config · Grille prix kits : une combinaison véhicule × longueur × kit × finition ;
 *   Config · Options        : un produit ou une option, versions comprises.
 * Vide = pas de remise. Une seule remise par prix : la plus forte, sans cumul.
 * La remise s'arrête d'elle-même le lendemain de la date de fin.
 * Arrondi : à l'euro inférieur pour un prix rond (2 195 € − 10 % = 1 975 €, comme les prix de Willy), au centime sinon. */

const ISO = /^(\d{4})-(\d{2})-(\d{2})/

/** Fin de la remise (texte du CMS) → dernier instant du jour de fin, heure locale ; null si illisible. */
export function finDuJour(s) {
  if (s == null || String(s).trim() === '') return null
  const t = String(s).trim()
  const m = t.match(ISO)
  if (m) return new Date(+m[1], +m[2] - 1, +m[3], 23, 59, 59, 999)
  const d = new Date(t)
  return Number.isNaN(d.getTime()) ? null : new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999)
}

/** Pourcentage de remise en cours d'un élément du CMS ({ remise, finRemise }), 0 s'il n'y en a pas. */
export function pourcentage(x, maintenant = new Date()) {
  const r = Number(String(x?.remise ?? '').replace(',', '.').replace(/[^\d.]/g, ''))
  if (!Number.isFinite(r) || r <= 0 || r >= 100) return 0
  const fin = finDuJour(x?.finRemise)
  if (fin && maintenant > fin) return 0
  return r
}

/** La plus forte des remises en cours parmi les éléments donnés (les absents sont ignorés). */
export const meilleure = (elements, maintenant = new Date()) =>
  Math.max(0, ...elements.filter(Boolean).map((x) => pourcentage(x, maintenant)))

/** Prix après remise. */
export function remiser(prix, pct) {
  if (prix == null || !Number.isFinite(prix) || !pct) return prix
  const brut = prix * (100 - pct) / 100
  return Number.isInteger(prix) ? Math.floor(brut + 1e-9) : Math.round(brut * 100) / 100
}

/** « −10 % » (pourcentage entier ou décimal à la française). */
export const libelleRemise = (pct) => `−${String(pct).replace('.', ',')} %`

const STYLE_BARRE = 'opacity:.55;font-weight:400;margin-right:.4em;text-decoration:line-through;white-space:nowrap'

function prixBarre(doc, avant) {
  const s = doc.createElement('s')
  s.dataset.prixAvant = ''
  s.textContent = avant
  s.style.cssText = STYLE_BARRE
  return s
}

/** Ancien prix barré juste avant l'élément du montant (frère) : <s data-prix-avant>2 195 €</s>, ou rien sans remise.
 *  Le montant reste seul dans son élément : « Mon devis » le lit tel quel. */
export function barrer(el, avant) {
  const doc = el?.ownerDocument
  if (!el || !doc) return
  const ancien = el.previousElementSibling
  if (ancien && ancien.hasAttribute('data-prix-avant')) ancien.remove()
  if (avant) el.before(prixBarre(doc, avant))
}

/** Ancien prix barré au début de l'élément, après que son texte a été posé (configurateur). */
export function barrerDedans(el, avant) {
  const doc = el?.ownerDocument
  if (!el || !doc) return
  el.querySelector(':scope > [data-prix-avant]')?.remove()
  if (avant) el.prepend(prixBarre(doc, avant))
}
