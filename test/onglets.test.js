// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest'
import { brancherOnglets } from '../src/v11/onglets.js'

/** Barre de 358 px de large pour 600 px d'onglets ; jsdom ne calcule pas la mise en page : on la simule. */
function monter() {
  document.body.innerHTML = `<main data-config="v11"><div class="cfg_onglets">
    <a data-onglet="kit">Kit</a><a data-onglet="couleurs">Couleurs</a><a data-onglet="montage">Montage</a></div></main>`
  const racine = document.querySelector('main'), barre = racine.querySelector('.cfg_onglets')
  let gauche = 0
  Object.defineProperty(barre, 'scrollWidth', { value: 600 })
  Object.defineProperty(barre, 'clientWidth', { value: 358 })
  Object.defineProperty(barre, 'scrollLeft', { get: () => gauche, set: (v) => { gauche = v } })
  barre.scrollBy = vi.fn(({ left }) => { gauche = Math.max(0, Math.min(242, gauche + left)) })
  barre.getBoundingClientRect = () => ({ left: 0, right: 358 })
  const places = { kit: [0, 40], couleurs: [44, 110], montage: [455, 520] }
  for (const o of barre.children) o.getBoundingClientRect = () => ({ left: places[o.dataset.onglet][0] - gauche, right: places[o.dataset.onglet][1] - gauche })
  window.requestAnimationFrame = (f) => f()
  return { racine, barre }
}

describe('barre d’onglets sur téléphone (audit mobile du 15/12)', () => {
  it('fondu à droite tant qu’il reste des onglets, des deux côtés au milieu, à gauche au bout', () => {
    const { racine, barre } = monter()
    const o = brancherOnglets({ document, racine })
    expect(barre.dataset.fondu).toBe('d')
    barre.scrollLeft = 100; o.fondu()
    expect(barre.dataset.fondu).toBe('gd')
    barre.scrollLeft = 242; o.fondu()
    expect(barre.dataset.fondu).toBe('g')
  })
  it('l’onglet en cours, caché à droite, est ramené dans la barre à chaque rendu', () => {
    const { racine, barre } = monter()
    brancherOnglets({ document, racine })
    barre.querySelector('[data-onglet="montage"]').setAttribute('aria-current', 'true')
    racine.dispatchEvent(new CustomEvent('kapam:configuration'))
    expect(barre.scrollBy).toHaveBeenCalled()
    expect(barre.scrollLeft).toBe(218)          // 520 − 358 + 56 : la fin de « Montage » à 56 px du bord, hors du fondu
    expect(barre.dataset.fondu).toBe('gd')
  })
  it('un onglet déjà visible ne fait pas défiler la barre', () => {
    const { racine, barre } = monter()
    brancherOnglets({ document, racine })
    barre.querySelector('[data-onglet="couleurs"]').setAttribute('aria-current', 'true')
    racine.dispatchEvent(new CustomEvent('kapam:configuration'))
    expect(barre.scrollBy).not.toHaveBeenCalled()
  })
  it('sans barre d’onglets dans la page : rien', () => {
    document.body.innerHTML = '<main data-config="v11"></main>'
    expect(brancherOnglets({ document, racine: document.querySelector('main') })).toBeNull()
  })
})
