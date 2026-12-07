// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest'
import PAGE from './fixtures/page-v11.html?raw'
import extrait from './fixtures/prototype-catalogue.json'
import { normaliser, versCms } from './adaptateur.js'
import { indexer } from '../src/catalogue.js'
import * as R from '../src/regles.js'
import { creerApp } from '../src/v11/vues.js'
import { euros } from '../src/format.js'

const cat = indexer(versCms(normaliser(extrait)))
const $ = (s) => document.querySelector(s)
const $$ = (s) => [...document.querySelectorAll(s)]
const visible = (el) => !!el && !el.closest('.masque')
const etapes = () => $$('[data-etape]').filter((s) => s.dataset.etape !== '3.2' && visible(s)).map((s) => s.dataset.etape)
const clic = (sel) => { const el = $(sel); if (!el) throw new Error(`introuvable : ${sel}`); el.click() }
const nGabarits = () => $$('[data-gabarits] [data-gabarit]').length
const finitionLibre = () => $$('[data-liste="finitions"] [data-finition]').find((x) => !x.classList.contains('bloque'))

let app
beforeEach(() => {
  document.body.innerHTML = PAGE
  app = creerApp({ document, catalogue: cat, etat: { ...R.etatVide(), v: 11 } })
  app.rendre()
})

function jusquA21() {
  clic('[data-liste="marques"] [data-marque="renault"]')
  $('[data-liste="vehicules"] [data-longueur]').click()
  clic('[data-action="suivant"]')
}
function kitEtFinition() {
  jusquA21()
  $('[data-liste="kits"] [data-kit]').click()
  finitionLibre().click()
}

describe('configurateur v11 sur la copie de la page Webflow', () => {
  it('1.1 : marques clonées, titre de l’étape, gabarits intacts', () => {
    const n = nGabarits()
    expect(etapes()).toEqual(['1.1'])
    expect($$('[data-liste="marques"] [data-marque]').length).toBeGreaterThan(3)
    expect($('[data-titre]').textContent).toBe('Choisissons le véhicule.')
    expect($('[data-action="suivant"]').classList.contains('bloque')).toBe(true)
    expect(visible($('[data-vue="1.1"]'))).toBe(true)
    expect(visible($('[data-vue="2.1"]'))).toBe(false)
    expect(nGabarits()).toBe(n)
    expect($$('h1').length).toBe(1)
  })

  it('1.2 : un geste choisit modèle et longueur, puis 2.1', () => {
    clic('[data-liste="marques"] [data-marque="renault"]')
    expect(etapes()).toEqual(['1.2'])
    expect($('[data-chapo]').textContent).toContain('Renault')
    const b = $('[data-liste="vehicules"] [data-longueur]')
    const { vehicule, longueur } = b.dataset
    b.click()
    expect(app.etat().vehicule).toBe(vehicule)
    expect($(`[data-vehicule="${vehicule}"][data-longueur="${longueur}"]`).classList.contains('selectionne')).toBe(true)
    clic('[data-action="suivant"]')
    expect(etapes()).toEqual(['2.1'])
    expect($('[data-titre]').classList.contains('compact')).toBe(true)
  })

  it('2.1 : kit et finition ouvrent les rubriques, options, packs, total', () => {
    jusquA21()
    expect($('[data-onglet="accessoires"]').classList.contains('bloque')).toBe(true)
    $('[data-liste="kits"] [data-kit]').click()
    finitionLibre().click()
    expect(app.etat().montage).toBe('soi-meme')
    expect($('[data-onglet="accessoires"]').classList.contains('bloque')).toBe(false)
    expect($('[data-action="suivant"] span').textContent).toBe('Suivante : Couleurs')

    clic('[data-onglet="accessoires"]')
    expect(visible($('[data-groupe="accessoires"] > [data-corps]'))).toBe(true)
    expect(visible($('[data-groupe="kit"] > [data-corps]'))).toBe(false)
    expect($$('[data-groupe="accessoires"] [data-sous]').length).toBeGreaterThan(0)
    const ligne = $$('[data-groupe="accessoires"] [data-option]').find((l) => visible(l) && !l.classList.contains('bloque') && !l.classList.contains('inclus'))
    expect(ligne).toBeTruthy()
    const slug = ligne.dataset.option
    ligne.querySelector('[data-champ="titre"]').click()
    expect(app.etat().options[slug]).toBe(true)
    expect($(`[data-option="${slug}"]`).classList.contains('selectionne')).toBe(true)
    expect($(`[data-option="${slug}"] [data-champ="case"]`).getAttribute('aria-checked')).toBe('true')

    const d = R.devis(app.etat(), cat)
    expect($('[data-barre="total"]').textContent).toContain(euros(d.total))
    expect($$('[data-groupe="recap"] [data-liste="devis"] > *').length).toBeGreaterThan(2)
    expect($('[data-barre="decompo"]').textContent).toContain('Prix indicatif. Devis personnalisé sous 48h.')

    const pack = $('[data-action="basculer-pack"]')
    expect(pack).toBeTruthy()
    const id = pack.dataset.pack
    pack.click()
    expect(app.etat().packs[id]).toBe(true)
    expect(Object.keys(app.etat().options).length).toBeGreaterThan(1)
  })

  it('2.1 : formules, pose atelier, recherche, volet, puis 3.1', () => {
    kitEtFinition()
    clic('[data-onglet="montage"]')
    expect($$('[data-liste="formules"] [data-montage]').length).toBe(3)
    clic('[data-montage="atelier"]')
    expect(app.etat().montage).toBe('atelier')
    expect($('[data-vasp]')).toBeTruthy()
    const d = R.devis(app.etat(), cat)
    expect(d.lignes.some((l) => l.type === 'montage')).toBe(true)
    expect($('[data-barre="total"]').textContent).toContain(euros(d.total))

    const champ = $('[data-recherche]')
    champ.value = 'frigo'
    champ.dispatchEvent(new Event('input', { bubbles: true }))
    const trouves = $$('[data-etape="2.1"] [data-nom]').filter((el) => !el.classList.contains('masque'))
    expect(trouves.length).toBeGreaterThan(0)
    expect(trouves.every((el) => /frigo|refrigerateur/.test(el.dataset.nom))).toBe(true)
    clic('[data-action="effacer-recherche"]')

    clic('[data-onglet="autonomie"]')
    $('[data-groupe="autonomie"] [data-action="volet"]').click()
    expect($('[data-zone="volet"]').classList.contains('ouvert')).toBe(true)
    clic('[data-action="fermer-volet"]')
    expect($('[data-zone="volet"]').classList.contains('ouvert')).toBe(false)

    clic('[data-onglet="recap"]')
    expect($('[data-action="suivant"] span').textContent).toBe('Suivante : Coordonnées')
    clic('[data-action="suivant"]')
    expect(etapes()).toEqual(['3.1'])
    expect(visible($('[data-zone="parcours"]'))).toBe(false)
    expect($$('[data-zone="contact"] [data-liste="recap"] > *').length).toBeGreaterThan(1)
    clic('[data-action="precedent"]')
    expect(etapes()).toEqual(['2.1'])
  })

  it('choix exclusif : un seul frigo à la fois', () => {
    kitEtFinition()
    clic('[data-onglet="accessoires"]')
    const modeles = $$('[data-modele]')
    if (modeles.length < 2) return
    const [a, b] = modeles.map((m) => m.dataset.modele)
    $(`[data-modele="${a}"]`).click()
    $(`[data-modele="${b}"]`).click()
    expect(app.etat().options[a]).toBeUndefined()
    expect(app.etat().options[b]).toBe(true)
  })

  it('aucun mot interdit dans les textes rendus', () => {
    kitEtFinition()
    clic('[data-montage="atelier"]')
    expect($('[data-config="v11"]').textContent).not.toMatch(/panier|commande|achat|caisse|acheter/i)
  })
})
