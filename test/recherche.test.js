// @vitest-environment jsdom
import { describe, it, expect, beforeEach, vi } from 'vitest'
import SRC from '../src/recherche.js?raw'
import {
  normaliser, mots, formaterPrix, lireIndex, chercher, compter, titreResultats, adresseRecherche,
  creerPage, creerPanneau, telechargerIndex, PAR_PAGE,
} from '../src/recherche.js'

const carte = (type, slug, titre, description, extra = '') => `<div class="w-dyn-item"><a data-resultat="${type}" data-slug="${slug}" href="#" ${extra}>
  <span data-champ="titre">${titre}</span><span data-champ="description">${description}</span>
  <div data-champ="ligne3"><span data-champ="prix">${type === 'kit' ? '2 240' : type === 'accessoire' ? '79.5' : ''}</span></div></a></div>`

const LISTES = `
  <div data-base="/config-kits">${carte('kit', 'travel', 'Kit Travel', 'Banquette convertible et bloc cuisine')}${carte('kit', 'madel', 'Kit Madel', 'Cuisine, douche et rangements hauts')}
    ${carte('kit', 'retire', 'Kit Ancien', 'Cuisine', 'data-statut="Retiré"')}</div>
  <div data-base="/config-options">${carte('accessoire', 'pack-led', 'Pack Éclairage LED', 'Éclairage de la cuisine')}
    ${['a', 'b', 'c', 'd', 'e', 'f', 'g'].map((x) => carte('accessoire', `store-${x}`, `Store ${x}`, 'Occultant')).join('')}</div>
  <div data-base="/realisations">${carte('realisation', 'julien-marie', 'Le Trafic de Julien & Marie', 'Kit Travel posé en atelier')}</div>
  <a data-resultat="page" href="/contact"><span data-champ="titre">Contact</span><span data-champ="description">Écrire à l’atelier</span></a>`

function pageResultats(recherche = '') {
  window.history.replaceState(null, '', `/recherche${recherche}`)
  document.body.innerHTML = `<div data-recherche="page">
    <form><input data-recherche-champ name="q"></form>
    <div data-si="chargement resultats">
      <button data-filtre-type="tout"><span data-champ="compteur"></span></button>
      <button data-filtre-type="kit"><span data-champ="compteur"></span></button>
      <button data-filtre-type="accessoire"><span data-champ="compteur"></span></button>
      <button data-filtre-type="van"><span data-champ="compteur"></span></button>
    </div>
    <div data-si="chargement">Chargement des résultats…</div>
    <div data-si="resultats" hidden><p data-champ="titre-resultats"></p><div data-liste="resultats">${LISTES}</div>
      <div data-bloc="charger-plus"><p data-champ="compteur-affiches"></p><a data-action="charger-plus" href="#">Charger plus de résultats</a></div></div>
    <div data-si="vide" hidden><h2 data-champ="titre-vide"></h2></div>
    <div data-si="initial vide" hidden><a href="#" data-recherche-tag>banquette</a></div>
  </div>`
  const app = creerPage({ racine: document.querySelector('[data-recherche]'), document, window })
  app.demarrer()
  return app
}

const visibles = () => [...document.querySelectorAll('.w-dyn-item, a[data-resultat="page"]')].filter((el) => !el.hidden)
  .sort((a, b) => Number(a.style.order) - Number(b.style.order)).map((el) => el.querySelector('[data-champ="titre"]').textContent)
const affiche = (si) => !document.querySelector(`[data-si="${si}"]`).hidden

describe('texte', () => {
  it('normalise accents, casse et apostrophes', () => {
    expect(normaliser('Clé en main')).toBe('cle en main')
    expect(normaliser('Kits d’aménagement')).toBe('kits d amenagement')
  })
  it('ignore le pluriel simple', () => {
    expect(mots('Kits Cuisines')).toEqual(['kit', 'cuisine'])
    expect(mots('gaz')).toEqual(['gaz'])
  })
  it('formate les prix', () => {
    expect(formaterPrix('2 240')).toBe('2 240 €')
    expect(formaterPrix('79.5')).toBe('79,50 €')
    expect(formaterPrix('49 900 €')).toBe('49 900 €')
    expect(formaterPrix('Sur demande')).toBe('Sur demande')
    expect(formaterPrix('')).toBe('')
  })
  it('écrit les titres et les adresses', () => {
    expect(titreResultats(9, 'kit cuisine')).toBe('9 résultats pour « kit cuisine »')
    expect(titreResultats(1, 'kit', 'kit')).toBe('1 résultat dans Kits pour « kit »')
    expect(adresseRecherche('/recherche', ' kit cuisine ', 'kit')).toBe('/recherche?q=kit+cuisine&type=kit')
    expect(adresseRecherche('/recherche', '')).toBe('/recherche')
  })
})

describe('index et recherche', () => {
  beforeEach(() => { document.body.innerHTML = `<div>${LISTES}</div>` })

  it('lit les cartes, sans les statuts retirés', () => {
    const index = lireIndex(document)
    expect(index.map((e) => e.titre)).not.toContain('Kit Ancien')
    expect(index.find((e) => e.titre === 'Kit Travel').url).toBe('/config-kits/travel')
    expect(index.find((e) => e.type === 'page').url).toBe('/contact')
  })
  it('demande tous les mots et place les titres en premier', () => {
    const r = chercher(lireIndex(document), 'kit cuisine').map((e) => e.titre)
    expect(r).toEqual(['Kit Travel', 'Kit Madel'])
    const t = chercher(lireIndex(document), 'travel').map((e) => e.titre)
    expect(t).toEqual(['Kit Travel', 'Le Trafic de Julien & Marie'])
  })
  it('trouve par le type et sans accents', () => {
    expect(chercher(lireIndex(document), 'eclairage')[0].titre).toBe('Pack Éclairage LED')
    expect(chercher(lireIndex(document), 'réalisation').map((e) => e.type)).toEqual(['realisation'])
    expect(chercher(lireIndex(document), 'perceuse')).toEqual([])
    expect(chercher(lireIndex(document), '  ')).toEqual([])
  })
  it('compte par type', () => {
    const n = compter(chercher(lireIndex(document), 'cuisine'))
    expect(n).toMatchObject({ tout: 3, kit: 2, accessoire: 1, van: 0 })
  })
})

describe('page de résultats', () => {
  it('sans requête : état initial, aucune carte', () => {
    pageResultats()
    expect(affiche('chargement')).toBe(false)
    expect(affiche('initial vide')).toBe(true)
    expect(visibles()).toEqual([])
  })
  it('lit la requête de l’adresse, trie, compte et met les prix en forme', () => {
    pageResultats('?q=cuisine')
    expect(document.querySelector('[data-recherche-champ]').value).toBe('cuisine')
    expect(visibles()).toEqual(['Kit Travel', 'Kit Madel', 'Pack Éclairage LED'])
    expect(document.querySelector('[data-champ="titre-resultats"]').textContent).toBe('3 résultats pour « cuisine »')
    expect(document.querySelector('[data-filtre-type="tout"] [data-champ="compteur"]').textContent).toBe('(3)')
    expect(document.querySelector('[data-filtre-type="kit"]').hidden).toBe(false)
    expect(document.querySelector('[data-filtre-type="van"]').hidden).toBe(true)
    expect(document.querySelector('[data-slug="travel"]').getAttribute('href')).toBe('/config-kits/travel')
    expect(document.querySelector('[data-slug="travel"] [data-champ="prix"]').textContent).toBe('2 240 €')
    expect(document.querySelector('[data-slug="julien-marie"] [data-champ="ligne3"]').hidden).toBe(true)
    expect(document.querySelector('[data-bloc="charger-plus"]').hidden).toBe(true)
  })
  it('filtre par type et l’écrit dans l’adresse', () => {
    pageResultats('?q=cuisine')
    document.querySelector('[data-filtre-type="kit"]').click()
    expect(visibles()).toEqual(['Kit Travel', 'Kit Madel'])
    expect(document.querySelector('[data-filtre-type="kit"]').classList.contains('is-actif')).toBe(true)
    expect(document.querySelector('[data-champ="titre-resultats"]').textContent).toBe('2 résultats dans Kits pour « cuisine »')
    expect(window.location.search).toBe('?q=cuisine&type=kit')
  })
  it('affiche six résultats puis charge la suite', () => {
    pageResultats('?q=store')
    expect(visibles()).toHaveLength(PAR_PAGE)
    expect(document.querySelector('[data-champ="compteur-affiches"]').textContent).toBe('6 résultats sur 7 affichés')
    document.querySelector('[data-action="charger-plus"]').click()
    expect(visibles()).toHaveLength(7)
    expect(document.querySelector('[data-bloc="charger-plus"]').hidden).toBe(true)
  })
  it('aucun résultat : état vide, puis un tag relance la recherche', () => {
    pageResultats('?q=perceuse')
    expect(affiche('vide')).toBe(true)
    expect(affiche('resultats')).toBe(false)
    expect(document.querySelector('[data-champ="titre-vide"]').textContent).toBe('Aucun résultat pour « perceuse »')
    document.querySelector('[data-recherche-tag]').click()
    expect(document.querySelector('[data-recherche-champ]').value).toBe('banquette')
    expect(visibles()).toEqual(['Kit Travel'])
  })
  it('filtre pendant la saisie', () => {
    pageResultats()
    const champ = document.querySelector('[data-recherche-champ]')
    champ.value = 'contact'
    champ.dispatchEvent(new Event('input', { bubbles: true }))
    expect(visibles()).toEqual(['Contact'])
  })
})

describe('panneau', () => {
  function panneau() {
    document.body.innerHTML = `<button id="search-btn"></button>
      <div data-recherche="panneau" data-page="/recherche" aria-hidden="true">
        <div data-recherche-fermer></div>
        <form><input data-recherche-champ></form>
        <div data-si="initial"><a href="#" data-recherche-tag>cuisine</a></div>
        <div data-si="suggestions" hidden><div data-liste="suggestions"><a data-gabarit="suggestion" href="#"><span data-champ="libelle"></span></a></div>
          <a data-action="voir-tout" href="#"><span data-champ="voir-tout"></span></a></div>
        <p data-si="aucune" data-champ="aucune" hidden></p>
      </div><div id="source">${LISTES}</div>`
    const index = lireIndex(document.querySelector('#source'))
    const racine = document.querySelector('[data-recherche]')
    const assign = vi.fn()
    const fenetre = { location: { assign }, addEventListener() {} }
    return { app: creerPanneau({ racine, document, window: fenetre, chargerIndex: () => index }), racine, assign }
  }
  const saisir = (racine, valeur) => {
    const champ = racine.querySelector('[data-recherche-champ]')
    champ.value = valeur
    champ.dispatchEvent(new Event('input', { bubbles: true }))
  }

  it('s’ouvre au clic sur #search-btn et se ferme avec Échap ou le fond', async () => {
    const { racine } = panneau()
    document.querySelector('#search-btn').click()
    expect(racine.classList.contains('is-ouvert')).toBe(true)
    expect(document.documentElement.classList.contains('recherche-ouverte')).toBe(true)
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    expect(racine.classList.contains('is-ouvert')).toBe(false)
    document.querySelector('#search-btn').click()
    racine.querySelector('[data-recherche-fermer]').click()
    expect(racine.classList.contains('is-ouvert')).toBe(false)
    expect(document.documentElement.classList.contains('recherche-ouverte')).toBe(false)
  })
  it('propose les quatre premiers résultats et le lien vers tous', async () => {
    const { app, racine } = panneau()
    app.ouvrir()
    await app.preparer()
    saisir(racine, 'store')
    const lignes = [...racine.querySelectorAll('[data-suggestion]')]
    expect(lignes).toHaveLength(4)
    expect(lignes[0].textContent).toBe('Store a — Accessoire')
    expect(lignes[0].getAttribute('href')).toBe('/config-options/store-a')
    const tout = racine.querySelector('[data-action="voir-tout"]')
    expect(tout.textContent).toBe('Voir les 7 résultats pour « store »')
    expect(tout.getAttribute('href')).toBe('/recherche?q=store')
    expect(racine.querySelector('[data-si="initial"]').hidden).toBe(true)
  })
  it('un tag pré-remplit le champ, Entrée lance la recherche', async () => {
    const { app, racine, assign } = panneau()
    app.ouvrir()
    await app.preparer()
    racine.querySelector('[data-recherche-tag]').click()
    const champ = racine.querySelector('[data-recherche-champ]')
    expect(champ.value).toBe('cuisine')
    expect(racine.querySelectorAll('[data-suggestion]')).toHaveLength(3)
    champ.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    expect(assign).toHaveBeenCalledWith('/recherche?q=cuisine')
  })
  it('sans suggestion, le dit', async () => {
    const { app, racine } = panneau()
    app.ouvrir()
    await app.preparer()
    saisir(racine, 'perceuse')
    expect(racine.querySelector('[data-si="aucune"]').hidden).toBe(false)
    expect(racine.querySelector('[data-si="aucune"]').textContent).toBe('Aucun résultat pour « perceuse »')
  })
  it('télécharge l’index depuis la page de résultats', async () => {
    const fetch = vi.fn(async () => ({ ok: true, text: async () => `<html><body>${LISTES}</body></html>` }))
    const index = await telechargerIndex('/recherche', { fetch, DOMParser: window.DOMParser })
    expect(fetch).toHaveBeenCalledWith('/recherche', { credentials: 'same-origin' })
    expect(index.find((e) => e.titre === 'Kit Madel').url).toBe('/config-kits/madel')
    expect(index[0].carte).toBeUndefined()
  })
})

describe('vocabulaire', () => {
  it('n’emploie aucun mot interdit', () => {
    expect(SRC).not.toMatch(/panier|commande|caisse|acheter|\bachat/i)
  })
})

describe('texte d\'invite de secours', () => {
  it('reprend data-placeholder quand le champ n\'a pas de placeholder', () => {
    document.body.innerHTML = '<div data-recherche="panneau"><input data-recherche-champ data-placeholder="Rechercher un kit…"></div>'
    creerPanneau({ racine: document.querySelector('[data-recherche]'), document, window, chargerIndex: () => [] })
    expect(document.querySelector('input').getAttribute('placeholder')).toBe('Rechercher un kit…')
  })
})

describe('bouton mobile', () => {
  it('ouvre le panneau au clic sur #search-btn-mobile', () => {
    document.body.innerHTML = '<div id="search-btn-mobile"><span>loupe</span></div><div data-recherche="panneau"><input data-recherche-champ></div>'
    const racine = document.querySelector('[data-recherche]')
    creerPanneau({ racine, document, window, chargerIndex: () => [] })
    document.querySelector('#search-btn-mobile span').dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true }))
    expect(racine.classList.contains('is-ouvert')).toBe(true)
  })
})

describe('recette du 22/12/2026 (KAP-068)', () => {
  const e = (titre, texte = '') => ({ titre, titreNorm: normaliser(titre), texteNorm: normaliser(titre + ' ' + texte), type: 'accessoire', position: 0 })
  const index = [e('Lit d’appoint enfant'), e('Pack Lithium 100Ah'), e('Attelage utilitaire'), e('VW T6 de Muriel'), e('Kit Travel', 'Renault Trafic')]
  const titres = (q) => chercher(index, q).map((x) => x.titre)
  it('« lit » : le mot, ni « Lithium » ni « utilitaire »', () => expect(titres('lit')).toEqual(['Lit d’appoint enfant']))
  it('« lith » : début de mot pendant la frappe', () => expect(titres('lith')).toEqual(['Pack Lithium 100Ah']))
  it('« Transporter » trouve les T5, T6 et T7', () => expect(titres('Transporter')).toEqual(['VW T6 de Muriel']))
  it('« trafiic » : une faute tolérée', () => expect(titres('trafiic')).toEqual(['Kit Travel']))
})
