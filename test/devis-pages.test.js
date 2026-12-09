// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest'
import { creerListe } from '../src/devis-liste.js'
import { creerRecap } from '../src/devis-recap.js'
import { prixAffiche } from '../src/devis-pages.js'

const DRAWER = `<div id="devis-recap"><span data-champ="nombre"></span><div data-liste="devis"></div>
  <div data-gabarits><div data-gabarit="ligne"><p data-champ="titre"></p><p data-champ="detail"></p><p data-champ="prix"></p></div></div>
  <p data-champ="total"></p></div>`

const CARTE = `<article data-carte="produit" data-produit="pack-led" data-nom="Pack Éclairage LED">
  <img data-champ="visuel" src="https://exemple.test/led.jpg">
  <h3 data-champ="nom">Pack Éclairage LED</h3><span data-champ="prix">à partir de 1 079 €</span>
  <a id="ajout-carte" href="#" data-devis-ajouter="">Ajouter à mon devis</a></article>`

const FICHE = `<section data-fiche="kit" data-slug="travel"><img src="https://exemple.test/travel.jpg"><h1>Kit Travel</h1>
  <div data-champ="prix-mini">2 990</div><div data-champ="prix-mini">€</div>
  <form>
    <div class="tete"><div class="fiche-kit_selecteur_nom">Finition</div></div>
    <div class="w-dyn-list">
      <label><input type="radio" name="Radio" value="Radio"><span class="w-form-label">Soft</span></label>
      <label><input type="radio" name="Radio" value="Radio"><span class="w-form-label">Best</span></label>
    </div>
    <div class="tete"><div class="fiche-kit_selecteur_nom">Tissu literie</div></div>
    <div class="w-dyn-list">
      <label><input type="radio" name="Radio" value="Radio"><span class="w-form-label">Velours</span></label>
    </div>
    <input type="submit" value="Ajouter à mon devis">
  </form>
  <button type="button" data-montage="atelier" aria-pressed="false"><span>Ajouter le montage en atelier à mon devis</span><span data-champ="prix-montage">+ 1 200 €</span></button>
</section>`

let montes = []
function monter(html) {
  document.body.innerHTML = html + DRAWER
  const liste = creerListe()
  const recap = creerRecap({ document, liste, envoyer: () => {} })
  montes.push(liste, recap)
  return { liste, recap }
}
const clic = (el) => el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
const attendre = () => new Promise((r) => setTimeout(r, 5))

beforeEach(() => { for (const m of montes) m.detruire(); montes = []; localStorage.clear(); document.documentElement.className = '' })

describe('prix affiché', () => {
  it('lit le montant, ou rien', () => {
    expect(prixAffiche('à partir de 1 079 €')).toBe(1079)
    expect(prixAffiche('1 290,50 €')).toBe(1290.5)
    expect(prixAffiche('prix à compléter')).toBeNull()
  })
})

describe('carte de la boutique', () => {
  it('le bouton sans valeur reprend le slug, le nom, le prix et le visuel de la carte', () => {
    const { liste, recap } = monter(CARTE)
    clic(document.getElementById('ajout-carte'))
    const [l] = liste.lignes()
    expect(l).toMatchObject({ cle: 'element:pack-led', titre: 'Pack Éclairage LED', montant: 1079, image: 'https://exemple.test/led.jpg', quantite: 1 })
    expect(recap.ouvert()).toBe(true)
    clic(document.getElementById('ajout-carte'))
    expect(liste.lignes()[0].quantite).toBe(2)
  })
})

describe('fiche kit', () => {
  const envoyer = () => document.querySelector('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))

  it('les deux groupes de choix deviennent indépendants', () => {
    monter(FICHE)
    const [soft, best, velours] = document.querySelectorAll('input[type="radio"]')
    best.checked = true; velours.checked = true
    expect(best.checked).toBe(true); expect(soft.name).not.toBe(velours.name)
  })
  it('« Ajouter à mon devis » ajoute le kit avec ses choix, sans envoyer le formulaire', () => {
    const { liste, recap } = monter(FICHE)
    const [, best, velours] = document.querySelectorAll('input[type="radio"]')
    best.checked = true; velours.checked = true
    const ev = new Event('submit', { bubbles: true, cancelable: true })
    document.querySelector('form').dispatchEvent(ev)
    expect(ev.defaultPrevented).toBe(true)
    expect(liste.lignes()).toHaveLength(1)
    expect(liste.lignes()[0]).toMatchObject({ titre: 'Kit Travel', detail: 'Finition Best · Tissu literie Velours', montant: 2990 })
    expect(recap.ouvert()).toBe(true)
  })
  it('la case montage se coche et ajoute la pose en atelier', async () => {
    const { liste } = monter(FICHE)
    const pose = document.querySelector('[data-montage]')
    clic(pose); await attendre()
    expect(pose.getAttribute('aria-pressed')).toBe('true')
    envoyer()
    expect(liste.lignes().map((l) => l.titre)).toEqual(['Kit Travel', 'Montage en atelier Kapam'])
    expect(liste.lignes()[1]).toMatchObject({ detail: 'Pour le Kit Travel', montant: 1200 })
    clic(pose); await attendre()
    expect(pose.getAttribute('aria-pressed')).toBe('false')
  })
})
