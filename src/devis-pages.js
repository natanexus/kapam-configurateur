/* « Mon devis » : ce que les pages de la boutique ajoutent à la liste.
 *   carte d'accessoire  [data-carte="produit"] data-produit data-nom, avec un bouton [data-devis-ajouter] sans valeur ;
 *   fiche kit           [data-fiche="kit"] data-slug : le formulaire (finition, tissu) et la case [data-montage="atelier"].
 * Les prix repris sont ceux que la page affiche au moment du clic : indicatifs, jamais calculés ici. */

const texte = (el) => (el?.textContent ?? '').replace(/\s+/g, ' ').trim()

/** « à partir de 1 290,50 € » → 1290.5 ; pas de chiffre (« prix à compléter ») → null. */
export function prixAffiche(t) {
  const m = String(t ?? '').match(/\d[\d\s  ]*(?:[.,]\d+)?/)
  if (!m) return null
  const n = parseFloat(m[0].replace(/[\s  ]/g, '').replace(',', '.'))
  return Number.isFinite(n) ? n : null
}

const image = (el) => el?.currentSrc || el?.getAttribute?.('src') || null

/** Élément d'une carte de la boutique : ce que la carte affiche. */
export function elementDeCarte(carte) {
  const d = carte.dataset
  return {
    id: d.produit || d.kit || '',
    nom: d.nom || texte(carte.querySelector('[data-champ="nom"]')),
    prix: prixAffiche(texte(carte.querySelector('[data-champ="prix"]'))),
    image: image(carte.querySelector('[data-champ="visuel"], img')),
  }
}

/** Choix faits dans le formulaire de la fiche : [{ nom: 'Finition', valeur: 'Best' }, …]. */
export function choixDeFiche(fiche) {
  return [...fiche.querySelectorAll('input[type="radio"]:checked')].map((r) => {
    const groupe = r.closest('.w-dyn-list, [data-groupe]')
    let tete = groupe?.previousElementSibling
    while (tete && !tete.querySelector('.fiche-kit_selecteur_nom')) tete = tete.previousElementSibling
    return {
      nom: texte(tete?.querySelector('.fiche-kit_selecteur_nom')),
      valeur: texte(r.closest('label')?.querySelector('.w-form-label, .fiche-kit_selec_radio-title')) || r.value,
    }
  }).filter((x) => x.valeur)
}

/** Éléments d'une fiche kit : le kit, puis la pose en atelier si la case est cochée. */
export function elementsDeFiche(fiche, url = null) {
  const slug = fiche.dataset.slug || ''
  const nom = texte(fiche.querySelector('h1'))
  const choix = choixDeFiche(fiche)
  const montant = [...fiche.querySelectorAll('[data-champ="prix-mini"]')].map((el) => prixAffiche(texte(el))).find((n) => n !== null) ?? null
  const elements = [{
    id: ['kit', slug, ...choix.map((x) => x.valeur.toLowerCase())].join(':'),
    nom,
    detail: choix.map((x) => (x.nom ? `${x.nom} ${x.valeur}` : x.valeur)).join(' · ') || null,
    prix: montant, image: image(fiche.querySelector('img')), url,
  }]
  const pose = fiche.querySelector('[data-montage="atelier"]')
  if (pose?.getAttribute('aria-pressed') === 'true') {
    elements.push({
      id: `montage:${slug}`, nom: 'Montage en atelier Kapam', detail: `Pour le ${nom}`,
      prix: prixAffiche(texte(pose.querySelector('[data-champ="prix-montage"]'))), image: null, url,
    })
  }
  return elements.filter((x) => x.id && x.nom)
}

/**
 * Deux groupes de boutons radio qui portent le même nom n'acceptent qu'un seul choix à eux deux :
 * on donne à chaque groupe le nom de sa rubrique, seulement s'il y a collision.
 */
export function separerGroupes(fiche) {
  const groupes = [...fiche.querySelectorAll('.w-dyn-list')].map((g) => [...g.querySelectorAll('input[type="radio"]')]).filter((g) => g.length)
  const noms = groupes.map((g) => g[0].name)
  if (new Set(noms).size === noms.length) return
  groupes.forEach((g, i) => { for (const r of g) r.name = `${noms[i] || 'choix'}-${i + 1}` })
}
