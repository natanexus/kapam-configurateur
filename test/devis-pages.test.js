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
  <button type="button" data-montage="atelier" aria-pressed="false"><span class="fiche-kit_case"></span><span>Ajouter le montage en atelier à mon devis</span><span data-champ="prix-montage"></span></button>
</section>
<div data-item="variantes" data-option="montage-atelier" data-type="Palier de prix" data-prix-ttc="2000" data-min="6000" data-max="8000"></div>
<div data-item="variantes" data-option="montage-atelier" data-type="Palier de prix" data-prix-ttc="1850" data-min="0" data-max="6000"></div>
<div data-item="variantes" data-option="montage-atelier" data-type="Palier de prix" data-prix-ttc="2200" data-min="8000" data-max=""></div>`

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
  it('le drawer reste fermé quand la pop-up du premier ajout s\'affiche', () => {
    const { liste, recap } = monter(CARTE)
    const poser = () => document.documentElement.classList.add('devis-onboarding-visible')
    window.addEventListener('kapam:devis', poser)
    clic(document.getElementById('ajout-carte'))
    window.removeEventListener('kapam:devis', poser)
    expect(liste.lignes()).toHaveLength(1); expect(recap.ouvert()).toBe(false)
    document.documentElement.classList.remove('devis-onboarding-visible')
    clic(document.getElementById('ajout-carte'))
    expect(recap.ouvert()).toBe(true)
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
  it('la case montage se coche, affiche son prix et ajoute la pose en atelier avec le kit', async () => {
    const { liste } = monter(FICHE)
    const pose = document.querySelector('[data-montage]')
    await attendre()
    expect(pose.querySelector('[data-champ="prix-montage"]').textContent).toMatch(/^\+ 1\s850\s€$/)
    clic(pose); await attendre()
    expect(pose.getAttribute('aria-pressed')).toBe('true'); expect(liste.lignes()).toHaveLength(0)
    expect(pose.querySelector('.fiche-kit_case').classList.contains('selectionne')).toBe(true)
    envoyer()
    expect(liste.lignes().map((l) => l.titre)).toEqual(['Kit Travel', 'Montage en atelier Kapam'])
    expect(liste.lignes()[1]).toMatchObject({ detail: 'Pour le Kit Travel', montant: 1850 })
    // Kit déjà dans la liste : la case retire puis remet la pose, sans doublon.
    clic(pose); await attendre()
    expect(pose.getAttribute('aria-pressed')).toBe('false'); expect(liste.lignes()).toHaveLength(1)
    clic(pose); await attendre()
    expect(liste.lignes()).toHaveLength(2)
    envoyer()
    expect(liste.lignes().map((l) => l.quantite)).toEqual([2, 1])
  })
  it('le bouton désactivé par Webflow est réactivé et ajoute au clic ; les choix du script de la fiche priment', async () => {
    document.body.innerHTML = ''
    window.kapamFiche = { choix: () => ({ kit: 'travel', finition: 'Best', prix: 6540, tissu: { nom: 'Écru', gamme: 'Velours' }, stratifie: { nom: 'H852 W03', gamme: 'Basic' } }) }
    const { liste } = monter(FICHE.replace('<input type="submit"', '<input type="submit" disabled'))
    const bouton = document.querySelector('[type="submit"]')
    expect(bouton.disabled).toBe(false)
    bouton.disabled = true; await attendre()
    expect(bouton.disabled).toBe(false)
    clic(document.querySelector('[data-montage]')); await attendre()
    clic(bouton)
    delete window.kapamFiche
    expect(liste.lignes()[0]).toMatchObject({ titre: 'Kit Travel', detail: 'Finition Best · Stratifié Basic H852 W03 · Housses Velours Écru', montant: 6540 })
    expect(liste.lignes()[1]).toMatchObject({ titre: 'Montage en atelier Kapam', montant: 2000 })
  })
  it('la case reprend son état quand la pose est déjà dans la liste', async () => {
    const { liste } = monter(FICHE)
    clic(document.querySelector('[data-montage]')); await attendre(); envoyer()
    for (const m of montes) m.detruire(); montes = []
    monter(FICHE)
    expect(document.querySelector('[data-montage]').getAttribute('aria-pressed')).toBe('true')
    expect(liste.lignes()).toHaveLength(2)
  })
})
