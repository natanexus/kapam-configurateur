// @vitest-environment jsdom
import { describe, it, expect } from 'vitest'
import PAGE from './fixtures/page-v11.html?raw'
import extrait from './fixtures/prototype-catalogue.json'
import { normaliser, versCms, avecSlugsCms } from './adaptateur.js'
import OPTIONS_CMS from './fixtures/options-cms.json'
import { indexer } from '../src/catalogue.js'
import * as R from '../src/regles.js'
import { creerApp } from '../src/v11/vues.js'
import { recapTexte, euros } from '../src/format.js'
import { coder, decoder } from '../src/v11/partage.js'

avecSlugsCms(OPTIONS_CMS)
const $ = (s) => document.querySelector(s)
const $$ = (s) => [...document.querySelectorAll(s)]
const visible = (el) => !!el && !el.closest('.masque')

/** Catalogue où le Travel Soft d'un véhicule long existe en double colonne (prix de la grille) et en simple colonne (100 € de moins),
 *  et où un autre véhicule long n'a que la simple colonne : les champs CMS « Version » et « Dimensions du lit ». */
function catalogue() {
  const c = indexer(versCms(normaliser(extrait)))
  const longs = c.vehicules.filter((v) => v.groupe && v.longueurs.some((l) => l.gabarit === 'long'))
  const etatDe = (v) => ({ ...R.etatVide(), v: 11, etape: 2, marque: v.marque, vehicule: v.slug, longueur: v.longueurs.find((l) => l.gabarit === 'long').slug, kit: 'travel', finition: 'soft', ui: { groupe: 'kit' } })
  const [deux, un] = longs.filter((v, i, t) => t.findIndex((x) => x.groupe === v.groupe) === i)
    .filter((v) => R.lignesKit(etatDe(v), c).length === 1)
  const double = R.lignesKit(etatDe(deux), c)[0]
  double.version = 'Double colonne'; double.lit = 'Longueur 175 cm'; double.modele = 'travel_l2'
  c.grille.push({ ...double, slug: double.slug + '-simple', version: 'Simple colonne', lit: 'Longueur 200 cm', prix: double.prix - 100, modele: 'travel_l1' })
  const seule = R.lignesKit(etatDe(un), c)[0]
  seule.version = 'Simple colonne'; seule.lit = 'Longueur 200 cm'
  return { c, e2: etatDe(deux), e1: etatDe(un), prixDouble: double.prix }
}

describe('agencement simple ou double colonne : règles', () => {
  it('deux agencements : double colonne d’office, simple colonne au choix, prix et devis suivent', () => {
    const { c, e2, prixDouble } = catalogue()
    expect(R.agencements(e2, c).map((a) => a.slug)).toEqual(['double-colonne', 'simple-colonne'])
    expect(R.prixKit(e2, c)).toMatchObject({ prix: prixDouble, agencement: 'double-colonne', lit: 'Longueur 175 cm' })
    const e = { ...e2, agencement: 'simple-colonne' }
    expect(R.prixKit(e, c)).toMatchObject({ prix: prixDouble - 100, agencement: 'simple-colonne' })
    expect(R.ligneKit(e, c).modele).toBe('travel_l1')
    expect(R.prixKitMini(e2, c, 'travel')).toBe(prixDouble - 100)            // « dès » : le moins cher des deux
    const k = R.devis(e, c).lignes.find((l) => l.type === 'kit')
    expect(k).toMatchObject({ agencement: 'simple-colonne', nomAgencement: 'simple colonne', montant: prixDouble - 100 })
    expect(recapTexte(R.devis(e, c))).toMatch(/Kit Travel.* · simple colonne · Soft/)
  })

  it('agencement qui n’existe plus (autre finition, autre véhicule) : retour à celui d’office, sans message', () => {
    const { c, e2 } = catalogue()
    const e = R.nettoyer({ ...e2, agencement: 'simple-colonne', finition: 'best' }, c)
    expect(e.agencement).toBe(null)
    expect(R.nettoyer({ ...e2, agencement: 'simple-colonne' }, c).agencement).toBe('simple-colonne')
  })

  it('véhicule sans agencement renseigné : rien ne change', () => {
    const { c } = catalogue()
    const v = c.vehicules.find((x) => x.groupe && R.lignesKit({ ...R.etatVide(), vehicule: x.slug, longueur: x.longueurs[0].slug, kit: 'travel', finition: 'soft' }, c).every((l) => !l.version))
    const e = { ...R.etatVide(), vehicule: v.slug, longueur: v.longueurs[0].slug, kit: 'travel', finition: 'soft' }
    expect(R.agencements(e, c)).toEqual([])
    expect(R.devis(e, c).lignes.find((l) => l.type === 'kit').nomAgencement).toBe(null)
  })

  it('le lien partagé garde l’agencement', () => {
    expect(decoder(coder({ ...R.etatVide(), vehicule: 'x', longueur: 'y', agencement: 'simple-colonne' })).agencement).toBe('simple-colonne')
  })
})

describe('agencement simple ou double colonne : onglet Kit', () => {
  it('deux cartes sous la finition, la simple colonne se choisit et le total suit', () => {
    const { c, e2, prixDouble } = catalogue()
    document.body.innerHTML = PAGE
    const app = creerApp({ document, catalogue: c, etat: e2 })
    app.rendre()
    const bloc = $('[data-bloc="agencement"]')
    expect(visible(bloc)).toBe(true)
    const cartes = $$('[data-liste="agencements"] [data-agencement]')
    expect(cartes.map((x) => x.dataset.agencement)).toEqual(['double-colonne', 'simple-colonne'])
    expect(cartes[0].querySelector('[data-champ="prix"]').textContent).toContain(euros(prixDouble))
    expect(cartes[1].querySelector('[data-champ="prix"]').textContent).toBe(`− ${euros(100)}`)
    expect(cartes[1].querySelector('[data-champ="sous"]').textContent).toBe('grand lit · Longueur 200 cm')
    expect(cartes[0].getAttribute('aria-pressed')).toBe('true')
    cartes[1].click()
    expect(app.etat().agencement).toBe('simple-colonne')
    expect($('[data-liste="agencements"] [data-agencement="simple-colonne"]').getAttribute('aria-pressed')).toBe('true')
    expect(R.devis(app.etat(), c).lignes.find((l) => l.type === 'kit').montant).toBe(prixDouble - 100)
    expect($$('[data-liste="devis"] [data-champ="libelle"]').some((x) => x.textContent.includes('simple colonne'))).toBe(true)
  })

  it('un seul agencement renseigné : une ligne, sans choix', () => {
    const { c, e1 } = catalogue()
    document.body.innerHTML = PAGE
    creerApp({ document, catalogue: c, etat: e1 }).rendre()
    expect(visible($('[data-bloc="agencement"]'))).toBe(true)
    expect($$('[data-liste="agencements"] [data-agencement]').length).toBe(0)
    expect($('[data-champ="agencement-seul"]').textContent).toBe('Simple colonne, grand lit · Longueur 200 cm : le seul agencement proposé sur ce véhicule.')
  })

  it('aucun agencement renseigné : bloc masqué', () => {
    const { c } = catalogue()
    const v = c.vehicules.find((x) => x.groupe && x.marque === 'renault')
    document.body.innerHTML = PAGE
    creerApp({ document, catalogue: c, etat: { ...R.etatVide(), v: 11, etape: 2, marque: v.marque, vehicule: v.slug, longueur: v.longueurs[0].slug, kit: 'travel', finition: 'soft', ui: { groupe: 'kit' } } }).rendre()
    const bloc = $('[data-bloc="agencement"]')
    expect(!bloc || !visible(bloc)).toBe(true)
  })
})
