import { describe, it, expect } from 'vitest'
import * as R from '../src/regles.js'
import { depuisCms } from '../src/v11/nuanciers.js'

/** Nuanciers CMS minimaux : stratifié (gamme incluse + gamme à 79 €) et tissu (coton inclus). */
function brut({ defautStrat, defautTissu } = {}) {
  return {
    gammesNuanciers: [
      { slug: 'basic', nom: 'Basic', nuancier: 'Stratifié', supplement: 0, ordre: 1 },
      { slug: 'design', nom: 'Design', nuancier: 'Stratifié', supplement: 79, ordre: 2 },
      { slug: 'coton', nom: 'Coton', nuancier: 'Tissu', supplement: 0, ordre: 1 },
    ],
    decors: [
      { slug: 'b1', 'cle-3d': 'B1', nom: 'Crème', gamme: 'basic', famille: 'Uni', ordre: 1 },
      { slug: 'b2', 'cle-3d': 'B2', nom: 'Gris', gamme: 'basic', famille: 'Uni', ordre: 2, defaut: defautStrat === 'B2' },
      { slug: 'd1', 'cle-3d': 'D1', nom: 'Kaki', gamme: 'design', famille: 'Uni', ordre: 1, defaut: defautStrat === 'D1' },
      { slug: 'd2', 'cle-3d': 'D2', nom: 'Noyer', gamme: 'design', famille: 'Bois', ordre: 2 },
      { slug: 't1', 'cle-3d': 'T1', nom: 'Anthracite', gamme: 'coton', ordre: 1 },
      { slug: 't2', 'cle-3d': 'T2', nom: 'Sapin', gamme: 'coton', ordre: 9, defaut: defautTissu === 'T2' },
    ],
  }
}
const cat = (o) => ({ nuanciers: depuisCms(brut(o)) })

describe('décors posés d’office (point 3, 15/12)', () => {
  it('sans case « Par défaut » : le premier de la gamme incluse, par Ordre', () => {
    const c = cat()
    expect(R.decorParDefaut(c, 'stratifie')?.id).toBe('B1')
    expect(R.decorParDefaut(c, 'literie')?.id).toBe('T1')
  })
  it('la case « Par défaut » du CMS l’emporte, y compris dans une gamme payante', () => {
    const c = cat({ defautStrat: 'D1', defautTissu: 'T2' })
    expect(R.decorParDefaut(c, 'stratifie')?.id).toBe('D1')
    expect(R.decorParDefaut(c, 'literie')?.id).toBe('T2')
    // gamme imposée par le client : le décor « Par défaut » s'il en fait partie, sinon le premier de la gamme
    expect(R.decorParDefaut(c, 'stratifie', 'basic')?.id).toBe('B1')
    expect(R.decorParDefaut(c, 'stratifie', 'design')?.id).toBe('D1')
  })
  it('une case présente sur tous les décors (visibilité non liée) est ignorée', () => {
    const b = brut(); for (const d of b.decors) d.defaut = true
    expect(R.decorParDefaut({ nuanciers: depuisCms(b) }, 'literie')?.id).toBe('T1')
  })
  it('sans nuanciers chargés : rien', () => {
    expect(R.decorParDefaut({}, 'stratifie')).toBeNull()
    expect(R.decorParDefaut({ nuanciers: depuisCms(brut()) }, 'inconnu')).toBeNull()
  })
})
