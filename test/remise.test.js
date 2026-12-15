// @vitest-environment jsdom
import { describe, it, expect } from 'vitest'
import extrait from './fixtures/prototype-catalogue.json'
import { normaliser, versCms } from './adaptateur.js'
import { indexer } from '../src/catalogue.js'
import { pourcentage, meilleure, remiser, finDuJour, barrer, barrerDedans, libelleRemise } from '../src/remise.js'
import * as R from '../src/regles.js'
import { prixCarte, prixProduit, filtresVides } from '../src/boutique.js'
import { recapTexte } from '../src/format.js'

/** Catalogue de test, avec des remises posées à la main (les champs CMS « Remise » et « Fin de la remise »). */
function catalogue(poser = () => {}) {
  const c = indexer(versCms(normaliser(extrait)))
  c.maintenant = new Date(2026, 11, 15, 12)
  poser(c)
  return c
}

describe('remise : règles', () => {
  it('pourcentage : vide, nul ou hors bornes = pas de remise', () => {
    expect(pourcentage({})).toBe(0)
    expect(pourcentage({ remise: null })).toBe(0)
    expect(pourcentage({ remise: '' })).toBe(0)
    expect(pourcentage({ remise: 0 })).toBe(0)
    expect(pourcentage({ remise: 100 })).toBe(0)
    expect(pourcentage({ remise: 10 })).toBe(10)
    expect(pourcentage({ remise: '12,5' })).toBe(12.5)
  })

  it('fin de la remise : comprise jusqu’au soir du dernier jour, puis plus rien', () => {
    const x = { remise: 10, finRemise: '2026-12-31T00:00:00.000Z' }
    expect(pourcentage(x, new Date(2026, 11, 31, 22))).toBe(10)
    expect(pourcentage(x, new Date(2027, 0, 1, 0, 30))).toBe(0)
    expect(pourcentage({ remise: 10, finRemise: 'December 31, 2026' }, new Date(2026, 11, 31, 22))).toBe(10)
    expect(pourcentage({ remise: 10, finRemise: 'n’importe quoi' })).toBe(10)
    expect(finDuJour('')).toBe(null)
  })

  it('la plus forte des remises, sans cumul', () => {
    expect(meilleure([{ remise: 10 }, { remise: 15 }, null])).toBe(15)
    expect(meilleure([])).toBe(0)
  })

  it('arrondi : euro inférieur pour un prix rond (prix de Willy), centime sinon', () => {
    expect(remiser(2195, 10)).toBe(1975)
    expect(remiser(2495, 10)).toBe(2245)
    expect(remiser(2140, 10)).toBe(1926)
    expect(remiser(49.9, 10)).toBe(44.91)
    expect(remiser(2195, 0)).toBe(2195)
    expect(remiser(null, 10)).toBe(null)
    expect(libelleRemise(10)).toBe('−10 %')
  })

  it('prix barré : à côté du montant (boutique) ou dedans (configurateur), retiré quand la remise s’arrête', () => {
    document.body.innerHTML = '<p><span data-champ="prix">1 975 €</span></p><p><span id="d">+ 44 €</span></p>'
    const el = document.querySelector('[data-champ="prix"]')
    barrer(el, '2 195 €'); barrer(el, '2 195 €')
    expect(el.parentNode.querySelectorAll('[data-prix-avant]').length).toBe(1)
    expect(el.textContent).toBe('1 975 €')
    barrer(el, null)
    expect(el.parentNode.querySelector('[data-prix-avant]')).toBe(null)
    const d = document.getElementById('d')
    barrerDedans(d, '49 €'); barrerDedans(d, '49 €')
    expect(d.querySelectorAll('s[data-prix-avant]').length).toBe(1)
    expect(d.textContent).toBe('49 €+ 44 €')
  })
})

describe('remise : configurateur', () => {
  const etatTrafic = (c, kit = 'travel', finition = 'soft') => {
    const v = c.vehicules.find((x) => x.modele.startsWith('Trafic 3'))
    const l = v.longueurs.find((x) => /court/i.test(x.gabarit)) ?? v.longueurs[0]
    return { ...R.etatVide(), etape: 2, marque: v.marque, vehicule: v.slug, longueur: l.slug, kit, finition }
  }

  it('remise de la finition Soft : prix du kit remisé, prix d’origine gardé pour le barrer', () => {
    const c0 = catalogue(), e = etatTrafic(c0)
    const brut = R.prixKit(e, c0).prix
    const c = catalogue((x) => { x.par.finitions.get('soft').remise = 10 })
    const pk = R.prixKit(e, c)
    expect(pk).toMatchObject({ prix: remiser(brut, 10), avant: brut, remise: 10, dispo: true })
    expect(R.prixKit(e, c, 'travel', 'best').avant).toBe(null)
    expect(R.prixKitMiniDetail(e, c, 'travel')).toMatchObject({ prix: remiser(brut, 10), avant: brut })
  })

  it('remise d’une ligne de grille et de la finition : la plus forte seulement', () => {
    const e = etatTrafic(catalogue())
    const c = catalogue((x) => {
      x.par.finitions.get('soft').remise = 10
      const l = R.grilleKit(e, x).find((y) => y.kit === 'travel' && y.finition === 'soft'); l.remise = 20
    })
    expect(R.prixKit(e, c).remise).toBe(20)
  })

  it('remise d’une option : ligne, devis et texte envoyé à Kapam', () => {
    const c = catalogue()
    const e = etatTrafic(c)
    const o = c.options.find((x) => R.disponibilite(x, e, c).etat === 'ok' && R.num(R.prixOption(x, e, c)) && R.prixOption(x, e, c) > 0 && !x.variantes.length)
    const brut = R.prixOption(o, e, c)
    o.remise = 10
    expect(R.prixOption(o, e, c)).toBe(remiser(brut, 10))
    expect(R.prixOptionAvant(o, e, c)).toBe(brut)
    expect(R.affichagePrix(o, e, c).avant).toBe(brut)
    e.options = { [o.slug]: true }
    const d = R.devis(e, c)
    const l = d.lignes.find((x) => x?.option === o.slug)
    expect(l).toMatchObject({ montant: remiser(brut, 10), avant: brut, remise: 10 })
    expect(recapTexte(d)).toContain('(−10 %, au lieu de')
    o.finRemise = '2026-12-14'
    expect(R.prixOption(o, e, c)).toBe(brut)
    expect(R.prixOptionAvant(o, e, c)).toBe(null)
  })
})

describe('remise : boutique', () => {
  it('carte de kit : plus bas prix après remise, avec le prix barré correspondant', () => {
    const c0 = catalogue(), k = c0.par.kits.get('travel')
    const sans = prixCarte(k, filtresVides(), c0)
    expect(sans.avant).toBe(null)
    const c = catalogue((x) => { for (const f of x.finitions) f.remise = 10 })
    const avec = prixCarte(c.par.kits.get('travel'), filtresVides(), c)
    expect(avec.montant).toBe(remiser(sans.montant, 10))
    expect(avec.avant).toBe(sans.montant)
  })

  it('carte de produit : remise du produit', () => {
    const c = catalogue()
    const o = c.options.find((x) => prixProduit(x, filtresVides(), c).montant > 0)
    const sans = prixProduit(o, filtresVides(), c)
    o.remise = 10
    expect(prixProduit(o, filtresVides(), c)).toMatchObject({ montant: remiser(sans.montant, 10), avant: sans.montant })
  })
})

describe('remise : fiche produit (prix liés au CMS)', () => {
  it('montant, bouton « Ajouter à mon devis » et suggestions remisés ; listes cachées et produits sans remise intacts', async () => {
    const { appliquerRemises } = await import('../src/remises-main.js')
    document.body.innerHTML = `
      <div class="fiche"><div data-champ="prix" data-remise="10" data-fin-remise="">69</div><div>€</div>
        <a data-devis-ajouter="banquette" data-prix="69" data-remise="10" data-fin-remise="">Ajouter</a></div>
      <div data-carte="produit" data-remise="10"><div data-champ="prix" data-prix="">49.9</div></div>
      <div data-carte="produit" data-remise=""><div data-champ="prix" data-prix="">130</div></div>
      <div data-carte="produit" data-remise="10" data-fin-remise="2026-12-01"><div data-champ="prix" data-prix="">90</div></div>
      <div data-item="options" data-remise="10" data-prix-ttc="69"></div>`
    appliquerRemises(document, new Date(2026, 11, 15))
    appliquerRemises(document, new Date(2026, 11, 15))
    const prix = [...document.querySelectorAll('[data-champ="prix"]')]
    expect(prix.map((x) => x.textContent)).toEqual(['62', '44,91', '130', '90'])
    expect(document.querySelectorAll('s[data-prix-avant]').length).toBe(2)
    expect(prix[0].previousElementSibling.textContent).toBe('69 €')
    expect(document.querySelector('[data-devis-ajouter]').dataset.prix).toBe('62')
    expect(prix[1].dataset.prix).toBe('44.91')
    expect(document.querySelector('[data-item]').dataset.prixTtc).toBe('69')
  })
})
