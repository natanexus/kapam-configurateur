// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest'
import { indexer } from '../src/catalogue.js'
import {
  etatVehicule, dependLongueur, prixFiche, completerChoix, choixDisponibles, elementDevis, suggestions,
  modelesCompatibles, vehiculeMemorise, nuancierDe, prixCarte, CLE_CHOIX, modeleCourt, avecArticle, besoinVehicule,
} from '../src/fiche-produit.js'
import { creerFicheProduit } from '../src/fiche-produit-vue.js'

/* Catalogue réduit, au format lu par lecture-cms.js (après normalisation). */
const brut = {
  marques: [{ slug: 'renault', nom: 'Renault' }, { slug: 'mercedes', nom: 'Mercedes' }, { slug: 'citroen', nom: 'Citroën' }],
  plateformes: [{ slug: 'x82' }, { slug: 'vito-w447' }, { slug: 'psa-emp2' }],
  groupes: [], kits: [{ slug: 'travel', nom: 'Travel' }, { slug: 'mado', nom: 'Mado' }], finitions: [],
  vehicules: [
    { slug: 'trafic-3', nom: 'Trafic 3', marque: 'renault', modele: 'Trafic 3', millesime: '2014+', plateforme: 'x82', kits: [], statut: 'valide' },
    { slug: 'vito-w447', nom: 'Vito W447', marque: 'mercedes', modele: 'Vito W447', millesime: '2014+', plateforme: 'vito-w447', kits: [], statut: 'valide' },
    { slug: 'jumpy-3', nom: 'Jumpy 3', marque: 'citroen', modele: 'Jumpy 3', plateforme: 'psa-emp2', kits: [], statut: 'valide' },
    { slug: 'vieux', nom: 'Vieux', marque: 'citroen', modele: 'Vieux', plateforme: null, kits: [], statut: 'valide' },
  ],
  longueurs: [
    { slug: 'trafic-l1', vehicule: 'trafic-3', etiquette: 'L1', gabarit: 'court', ordre: 1 },
    { slug: 'trafic-l2', vehicule: 'trafic-3', etiquette: 'L2', gabarit: 'long', ordre: 2 },
    { slug: 'vito-l2', vehicule: 'vito-w447', etiquette: 'Long', gabarit: 'long', ordre: 1 },
  ],
  grille: [],
  options: [
    { slug: 'aerateurs', nom: 'Aérateurs', section: 'accessoires', montage: 'tous', statut: 'valide', prixTtc: 90,
      plateformes: ['x82', 'psa-emp2'], souvent: ['plancher', 'prise-ext'], visuel: 'aer.jpg' },
    { slug: 'plancher', nom: 'Plancher', section: 'accessoires', montage: 'tous', statut: 'valide', prixTtc: 249, prixL2: 329, prixBest: 299 },
    { slug: 'prise-ext', nom: 'Pack Prise EXT', section: 'electricite', montage: 'tous', statut: 'valide', titreVersions: 'Version' },
    { slug: 'habillage', nom: 'Pack habillage', section: 'accessoires', montage: 'atelier', statut: 'valide', dependDe: ['plancher'] },
    { slug: 'store', nom: 'Store', section: 'accessoires', montage: 'tous', statut: 'retire', prixTtc: 500 },
    { slug: 'water', nom: 'Water pack', section: 'accessoires', montage: 'tous', statut: 'valide', prixTtc: 120, nonCompatibles: ['x82'] },
  ],
  variantes: [
    { slug: 'pe-simple', nom: 'Prise seule', option: 'prise-ext', type: 'choix', prixTtc: 49.9, ordre: 1 },
    { slug: 'pe-chargeur', nom: 'Avec chargeur', option: 'prise-ext', type: 'choix', prixTtc: 199, ordre: 2 },
  ],
  grilleOptions: [
    { slug: 'aer-x82', option: 'aerateurs', plateforme: 'x82', gabarit: 'toutes', libelle: 'Trafic', prix: 125, statut: 'valide' },
    { slug: 'aer-emp2', option: 'aerateurs', plateforme: 'psa-emp2', gabarit: 'toutes', libelle: 'Jumpy', prix: 150, statut: 'valide' },
    { slug: 'hab-x82-c', option: 'habillage', plateforme: 'x82', gabarit: 'court', libelle: 'Trafic court', prix: 220, statut: 'valide' },
    { slug: 'hab-x82-l', option: 'habillage', plateforme: 'x82', gabarit: 'long', libelle: 'Trafic long', prix: 270, statut: 'valide' },
  ],
  gammesNuanciers: [{ slug: 'essentiel', nom: 'Essentiel', nuancier: 'Stratifié', supplement: 0, ordre: 1 }, { slug: 'premium', nom: 'Premium', nuancier: 'Stratifié', supplement: 40, ordre: 2 }],
  decors: [{ slug: 'chene', nom: 'Chêne', gamme: 'essentiel' }, { slug: 'noir', nom: 'Noir', gamme: 'premium' }],
}
const c = indexer(brut)
c.gammesNuanciers = brut.gammesNuanciers; c.decors = brut.decors
const o = (s) => c.par.options.get(s)

describe('compatibilité', () => {
  it('états selon le véhicule', () => {
    expect(etatVehicule(o('aerateurs'), null)).toBe('inconnu')
    expect(etatVehicule(o('aerateurs'), c.par.vehicules.get('trafic-3'))).toBe('compatible')
    expect(etatVehicule(o('aerateurs'), c.par.vehicules.get('vito-w447'))).toBe('non-compatible')
    expect(etatVehicule(o('aerateurs'), c.par.vehicules.get('vieux'))).toBe('a-confirmer')
    expect(etatVehicule(o('water'), c.par.vehicules.get('trafic-3'))).toBe('non-compatible')
    expect(etatVehicule(o('plancher'), c.par.vehicules.get('vieux'))).toBe('compatible')
  })
  it('modèles compatibles du tableau', () => {
    expect(modelesCompatibles(o('aerateurs'), c)).toEqual(['Citroën Jumpy 3', 'Renault Trafic 3'])
    expect(modelesCompatibles(o('plancher'), c)).toEqual([])
  })
})

describe('prix et choix', () => {
  it('grille par groupe : « dès » sans véhicule, prix exact avec', () => {
    expect(prixFiche(o('aerateurs'), c, completerChoix(o('aerateurs'), c, {}))).toEqual({ montant: 125, aPartir: true })
    expect(prixFiche(o('aerateurs'), c, completerChoix(o('aerateurs'), c, { vehicule: 'jumpy-3' }))).toEqual({ montant: 150, aPartir: false })
  })
  it('menu Longueur seulement si le prix en dépend', () => {
    expect(dependLongueur(o('plancher'))).toBeTruthy()
    expect(dependLongueur(o('aerateurs'))).toBeFalsy()
    expect(dependLongueur(o('habillage'))).toBeTruthy()
    expect(choixDisponibles(o('plancher'), c, { vehicule: 'trafic-3' }).longueur).toBe(true)
    expect(choixDisponibles(o('plancher'), c, { vehicule: 'vito-w447' }).longueur).toBe(false)
  })
  it('longueur unique choisie d’office ; plancher long', () => {
    const s = completerChoix(o('plancher'), c, { vehicule: 'vito-w447' })
    expect(s.longueur).toBe('vito-l2')
    expect(prixFiche(o('plancher'), c, s)).toEqual({ montant: 329, aPartir: false })
    expect(prixFiche(o('plancher'), c, completerChoix(o('plancher'), c, { vehicule: 'trafic-3' })).aPartir).toBe(true)
  })
  it('finition Best et supplément de gamme', () => {
    const s = completerChoix(o('plancher'), c, { finition: 'best' })
    expect(prixFiche(o('plancher'), c, s).montant).toBe(299)
    expect(nuancierDe(o('plancher'), c, s).gammes.map((g) => g.slug)).toEqual(['essentiel', 'premium'])
    expect(prixFiche(o('plancher'), c, { ...s, gamme: 'premium' }).montant).toBe(339)
    expect(nuancierDe(o('plancher'), c, { ...s, finition: 'soft' })).toBeNull()
  })
  it('versions : première choisie, prix de la version', () => {
    const s = completerChoix(o('prise-ext'), c, {})
    expect(s.version).toBe('pe-simple')
    expect(prixFiche(o('prise-ext'), c, s)).toEqual({ montant: 49.9, aPartir: false })
    expect(prixFiche(o('prise-ext'), c, { ...s, version: 'pe-chargeur' }).montant).toBe(199)
  })
  it('grille par longueur : choix proposés tant que la longueur manque', () => {
    const s = completerChoix(o('habillage'), c, { vehicule: 'trafic-3' })
    expect(choixDisponibles(o('habillage'), c, s).lignes.map((x) => x.slug)).toEqual(['hab-x82-c', 'hab-x82-l'])
    const l = completerChoix(o('habillage'), c, { vehicule: 'trafic-3', longueur: 'trafic-l2' })
    expect(choixDisponibles(o('habillage'), c, l).lignes).toEqual([])
    expect(prixFiche(o('habillage'), c, l)).toEqual({ montant: 270, aPartir: false })
  })
})

describe('Mon devis', () => {
  it('élément : id par choix, détail lisible', () => {
    const s = completerChoix(o('plancher'), c, { vehicule: 'trafic-3', longueur: 'trafic-l2', finition: 'best', decor: 'chene', gamme: 'essentiel' })
    const el = elementDevis(o('plancher'), c, s)
    expect(el.id).toBe('plancher|best|chene|trafic-3')
    expect(el.detail).toBe('Renault Trafic 3 L2 · Best · Chêne')
    expect(el.vehicules).toEqual(['Renault Trafic 3 · 2014+'])
  })
  it('pose atelier mentionnée', () => {
    expect(elementDevis(o('habillage'), c, completerChoix(o('habillage'), c, {})).detail).toBe('véhicule à préciser · pose en atelier')
  })
})

describe('recommandations', () => {
  it('« Souvent ajouté avec » puis même section, sans retirés', () => {
    expect(suggestions(o('aerateurs'), c).map((x) => x.option.slug)).toEqual(['plancher', 'prise-ext', 'water'])
  })
  it('filtre véhicule et Mon devis', () => {
    const trafic = c.par.vehicules.get('trafic-3')
    expect(suggestions(o('aerateurs'), c, { vehicule: trafic, dansDevis: new Set(['plancher']) }).map((x) => x.option.slug)).toEqual(['prise-ext'])
  })
  it('« Dépend de » en premier, badge Nécessaire', () => {
    const l = suggestions(o('habillage'), c, { pose: true })
    expect(l[0]).toMatchObject({ necessaire: true })
    expect(l[0].option.slug).toBe('plancher')
  })
  it('prix des cartes : « dès » quand il dépend d’un choix', () => {
    expect(prixCarte(o('plancher'), c)).toEqual({ montant: 249, des: true })
    expect(prixCarte(o('water'), c)).toEqual({ montant: 120, des: false })
    expect(prixCarte(o('aerateurs'), c, c.par.vehicules.get('trafic-3'))).toEqual({ montant: 125, des: false })
  })
})

describe('textes', () => {
  it('noms courts et regroupements', () => {
    expect(modeleCourt({ modele: 'Vito W447 (phase III)' })).toBe('Vito W447')
    expect(modeleCourt({ modele: 'Ducato L1/L2' })).toBe('Ducato')
    expect(modeleCourt({ modele: 'Transit Custom V710' })).toBe('Transit Custom')
    const cc = indexer({ ...brut, vehicules: [
      { slug: 't2', marque: 'renault', modele: 'Trafic 2', plateforme: 'x82', kits: [], statut: 'valide' },
      { slug: 't3', marque: 'renault', modele: 'Trafic 3', plateforme: 'x82', kits: [], statut: 'valide' },
      { slug: 'vi', marque: 'renault', modele: 'Master', plateforme: 'x82', kits: [], statut: 'valide' }] })
    expect(modelesCompatibles(cc.par.options.get('aerateurs'), cc)).toEqual(['Renault Master, Trafic 2 et 3'])
  })
  it('article devant le nom', () => {
    expect(avecArticle('Aérateurs de fenêtres')).toBe('les Aérateurs de fenêtres')
    expect(avecArticle('Tablette cuisine')).toBe('la Tablette cuisine')
    expect(avecArticle('Pack Prise EXT')).toBe('le Pack Prise EXT')
    expect(avecArticle('Aérateur de toit inox')).toBe("l'Aérateur de toit inox")
    expect(avecArticle('Décoration plancher')).toBe('la Décoration plancher')
  })
  it('bloc véhicule seulement si le produit en dépend', () => {
    expect(besoinVehicule(o('aerateurs'))).toBe(true)
    expect(besoinVehicule(o('prise-ext'))).toBe(false)
    expect(besoinVehicule(o('plancher'))).toBe(true)
  })
})

describe('véhicule mémorisé', () => {
  it('reprend le choix des fiches kit', () => {
    const lire = (k) => (k === CLE_CHOIX ? { m: 'Renault', v: 'Trafic 3', a: '2014+' } : null)
    expect(vehiculeMemorise(c, lire)?.slug).toBe('trafic-3')
    expect(vehiculeMemorise(c, (k) => (k === 'kapam.compat.vehicule' ? 'Mercedes Vito W447' : null))?.slug).toBe('vito-w447')
    expect(vehiculeMemorise(c, () => null)).toBeNull()
  })
})

describe('rendu de la fiche', () => {
  let memo
  const stockage = () => ({ lire: (k) => memo[k] ?? null, ecrire: (k, v) => { if (v == null) delete memo[k]; else memo[k] = v } })
  const page = (slug) => {
    document.body.innerHTML = `<section data-fiche="accessoire" data-slug="${slug}">
      <div class="fiche-kit_prix"><span data-champ="prix">0</span><span>€</span></div>
      <a href="#" class="button-primary is-fiche-acc" data-devis-ajouter="${slug}" data-nom="x" data-prix="0">Ajouter à mon devis</a>
      <table><tr><td data-champ="vehicules"></td><td data-champ="kits"></td></tr></table></section>
      <section data-bloc="suggestions"><h2>Vous allez sûrement aimer</h2><div class="container-medium"></div></section>`
  }
  beforeEach(() => { memo = {}; localStorage.clear() })

  it('produit restreint, véhicule non compatible : bouton bloqué, lien vers les accessoires', () => {
    memo[CLE_CHOIX] = { m: 'Mercedes', v: 'Vito W447', a: '2014+' }
    page('aerateurs')
    creerFicheProduit({ document, catalogue: c, stockage: stockage() })
    const b = document.querySelector('.button-primary')
    expect(b.getAttribute('aria-disabled')).toBe('true')
    expect(b.dataset.devisAjouter).toBeUndefined()
    expect(document.querySelector('.kp-fp_message.est-non').textContent).toContain('Mercedes Vito W447')
    expect(document.querySelector('.kp-fp_secondaire').hidden).toBe(false)
    expect(document.querySelector('.kp-fp_secondaire').textContent).toBe('Voir les accessoires pour votre Vito W447')
    expect(document.querySelector('[data-bloc="suggestions"] h2').textContent).toBe('Les accessoires compatibles avec votre Vito W447')
  })

  it('choix du véhicule : prix exact, bouton prêt pour Mon devis, mémoire, Effacer', () => {
    page('aerateurs')
    creerFicheProduit({ document, catalogue: c, stockage: stockage() })
    expect(document.querySelector('.kp-fp_apartir').hidden).toBe(false)
    const marque = document.querySelector('[data-fp-marque]')
    marque.value = 'renault'; marque.dispatchEvent(new Event('change', { bubbles: true }))
    const modele = document.querySelector('[data-fp-modele]')
    modele.value = 'trafic-3'; modele.dispatchEvent(new Event('change', { bubbles: true }))
    expect(document.querySelector('[data-champ="prix"]').textContent).toBe('125\u00a0€')
    expect(document.querySelector('.kp-fp_apartir').hidden).toBe(true)
    const b = document.querySelector('.button-primary')
    expect(b.dataset.devisAjouter).toBe('aerateurs|trafic-3')
    expect(b.dataset.prix).toBe('125')
    expect(b.dataset.vehicules).toBe('Renault Trafic 3 · 2014+')
    expect(memo[CLE_CHOIX]).toEqual({ m: 'Renault', v: 'Trafic 3', a: '2014+' })
    expect(document.querySelector('[data-fp-longueur]')).toBeNull()
    expect(document.querySelectorAll('.kp-carte')[0].querySelector('.kp-carte_pastille').textContent).toBe('Compatible Trafic 3')
    expect(document.querySelector('[data-bloc="suggestions"] h2').textContent).toBe('Souvent ajouté avec les Aérateurs')
    expect(document.querySelector('.kp-fp_etat.est-ok')).not.toBeNull()
    document.querySelector('[data-fp-effacer]').click()
    expect(memo[CLE_CHOIX]).toBeUndefined()
    expect(b.dataset.devisAjouter).toBe('aerateurs')
  })

  it('longueur : 3e menu pour un prix qui en dépend', () => {
    memo[CLE_CHOIX] = { m: 'Renault', v: 'Trafic 3', a: '2014+' }
    page('plancher')
    creerFicheProduit({ document, catalogue: c, stockage: stockage() })
    const l = document.querySelector('[data-fp-longueur]')
    expect(l).not.toBeNull()
    l.value = 'trafic-l2'; l.dispatchEvent(new Event('change', { bubbles: true }))
    expect(document.querySelector('[data-champ="prix"]').textContent).toBe('329\u00a0€')
    expect(memo['kapam.compat.longueur']).toEqual({ vehicule: 'trafic-3', longueur: 'trafic-l2' })
  })

  it('longueur pas encore choisie : écrite en clair dans le devis', () => {
    memo[CLE_CHOIX] = { m: 'Renault', v: 'Trafic 3', a: '2014+' }
    page('plancher')
    creerFicheProduit({ document, catalogue: c, stockage: stockage() })
    expect(document.querySelector('.button-primary').dataset.detail).toMatch(/longueur à préciser/)
  })

  it('finition Best : nuancier puis coloris dans le détail', () => {
    page('plancher')
    creerFicheProduit({ document, catalogue: c, stockage: stockage() })
    document.querySelector('[data-fp-finition="best"]').click()
    expect(document.querySelectorAll('[data-fp-decor]').length).toBe(1)
    document.querySelector('[data-fp-gamme="premium"]').click()
    document.querySelector('[data-fp-decor="noir"]').click()
    expect(document.querySelector('[data-champ="prix"]').textContent).toBe('339\u00a0€')
    expect(document.querySelector('.button-primary').dataset.detail).toBe('Véhicule à préciser · Best · Noir')
    expect(document.querySelector('.kp-fp_ajoute').textContent).toBe('Ajouté avec\u00a0: véhicule à préciser · Best · Noir')
  })

  it('remise du CMS appliquée au prix recalculé, ancien prix barré', () => {
    page('water')
    const prix = document.querySelector('[data-champ="prix"]')
    prix.dataset.remise = '10'
    document.querySelector('.button-primary').dataset.remise = '10'
    creerFicheProduit({ document, catalogue: c, stockage: stockage() })
    expect(prix.textContent).toBe('108\u00a0€')
    expect(prix.previousElementSibling?.hasAttribute('data-prix-avant')).toBe(true)
    expect(document.querySelector('.button-primary').dataset.prix).toBe('108')
  })

  it('tableau de compatibilité', () => {
    page('water')
    creerFicheProduit({ document, catalogue: c, stockage: stockage() })
    expect(document.querySelector('[data-champ="vehicules"]').textContent).toBe('Tous les véhicules, sauf Renault Trafic 3')
    expect(document.querySelector('[data-champ="kits"]').textContent).toBe('Tous les kits')
  })
})

describe('Mon devis : un seul véhicule (21/12)', async () => {
  const { analyser, appliquerVehicule, vehiculeDuNom, longueurDuNom, choixDepuisId } = await import('../src/devis-vehicule.js')
  const v = (s) => c.par.vehicules.get(s)
  const el = (slug, s) => ({ ...elementDevis(o(slug), c, completerChoix(o(slug), c, s)), quantite: 1 })

  it('analyse : deux véhicules → choix ; un véhicule et des lignes à préciser → appliquer ; sinon rien', () => {
    const trafic = el('aerateurs', { vehicule: 'trafic-3' }), jumpy = el('aerateurs', { vehicule: 'jumpy-3' }), libre = el('aerateurs', {})
    expect(analyser([trafic, jumpy]).cas).toBe('plusieurs')
    expect(analyser([trafic, jumpy]).candidats.map((x) => x.nom)).toEqual(['Renault Trafic 3', 'Citroën Jumpy 3'])
    expect(analyser([trafic, libre])).toMatchObject({ cas: 'appliquer', n: 1, candidat: { nom: 'Renault Trafic 3' } })
    expect(analyser([libre], null, 'Renault Trafic 3')).toMatchObject({ cas: 'appliquer', candidat: { memo: true } })
    expect(analyser([trafic])).toBeNull()
    expect(analyser([libre])).toBeNull()
    expect(analyser([{ id: 'vieux', nom: 'x', detail: 'Véhicule à préciser' }, trafic]).cas).toBe('appliquer')     // ligne d'avant le 21/12
  })

  it('appliquer : prix recalculé, détail et véhicule à jour, incompatibles signalés, doublons fusionnés', () => {
    const libre = el('aerateurs', {}), jumpy = el('aerateurs', { vehicule: 'jumpy-3' }), water = el('water', {}), prise = el('prise-ext', {})
    const r = appliquerVehicule([libre, jumpy, water, prise], c, v('trafic-3'), 'trafic-l1')
    const aer = r.filter((x) => x.produit === 'aerateurs')
    expect(aer).toHaveLength(1)                                              // les deux aérateurs deviennent la même ligne
    expect(aer[0]).toMatchObject({ prix: 125, quantite: 1 })
    expect(aer[0].detail).toMatch(/^Renault Trafic 3/)
    expect(aer[0].choix.vehicule).toBe('trafic-3')
    expect(r.find((x) => x.id.startsWith('water')).incompatible).toBe('Renault Trafic 3')
    expect(r.find((x) => x.produit === 'prise-ext')).toEqual(prise)          // ne dépend pas du véhicule : inchangé
    const deux = appliquerVehicule([libre, el('aerateurs', { vehicule: 'jumpy-3' })], c, v('trafic-3'))
    expect(deux).toHaveLength(1)
    expect(deux[0].quantite).toBe(1)
  })

  it('longueur : prise dans le nom, sinon à préciser', () => {
    expect(vehiculeDuNom(c, 'Renault Trafic 3 · 2014+').slug).toBe('trafic-3')
    expect(vehiculeDuNom(c, 'Renault Trafic 3 L2').slug).toBe('trafic-3')
    expect(longueurDuNom(v('trafic-3'), 'Renault Trafic 3 L2')).toBe('trafic-l2')
    expect(longueurDuNom(v('trafic-3'), 'Renault Trafic 3')).toBeNull()
    const r = appliquerVehicule([el('plancher', {})], c, v('trafic-3'), null)
    expect(r[0].detail).toMatch(/longueur à préciser/)
  })

  it('ligne sans choix enregistrés : retrouvés dans son identifiant', () => {
    const x = el('prise-ext', { version: 'pe-chargeur' })
    expect(choixDepuisId({ id: x.id }, o('prise-ext'), c).version).toBe('pe-chargeur')
  })
})
