// @vitest-environment jsdom
import { it, expect } from 'vitest'
import { appliquerPrixKits } from '../src/prix-kits.js'

it('carte hors boutique : prix remisé et ancien prix barré, une seule fois', () => {
  document.body.innerHTML = `<div class="fiche-kit_autre-kit_item"><a class="fiche-kit_autre-kit_link-block" href="/config-kits/travel"></a>
    <div class="fiche-kit_autre-kit_title">Kit Travel</div><div><div>à partir de</div><div class="fiche-kit_autre-kit_pricing">2 140</div><div class="fiche-kit_autre-kit_pricing">€</div></div></div>`
  const travel = { slug: 'travel', nom: 'Kit Travel' }, soft = { slug: 'soft', remise: '10' }
  const cat = { vehicules: [], grille: [{ kit: 'travel', finition: 'soft', prix: 2140, groupe: 'a' }], par: { kits: new Map([['travel', travel]]), finitions: new Map([['soft', soft]]), vehicules: new Map() } }
  expect(appliquerPrixKits(document, cat)).toBe(1)
  expect(document.querySelector('.fiche-kit_autre-kit_pricing').textContent.replace(/\s/g, ' ')).toBe('1 926')
  expect(document.querySelector('s').textContent.replace(/\s/g, ' ')).toBe('2 140 €')
  expect(appliquerPrixKits(document, cat)).toBe(0)
})
