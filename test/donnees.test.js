// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest'

describe('page de données du catalogue', () => {
  it('lit sur place si la page porte les listes, sinon va chercher /donnees-catalogue (une seule fois)', async () => {
    const { racineDonnees } = await import('../src/donnees.js')
    document.body.innerHTML = '<div data-cms-donnees><div data-item="options" data-slug="a"></div><div data-item="vehicules" data-slug="v"></div></div>'
    const fetch = vi.fn(async () => ({ ok: true, text: async () => '<div data-cms-donnees><div data-item="options" data-slug="b"></div><div data-item="formules" data-slug="f"></div></div>' }))
    const win = { fetch, DOMParser: window.DOMParser }
    expect(await racineDonnees(document, ['options', 'vehicules'], win)).toBe(document)
    expect(fetch).not.toHaveBeenCalled()
    const r = await racineDonnees(document, ['formules'], win)
    expect(r.querySelector('[data-item="formules"]').dataset.slug).toBe('f')
    await racineDonnees(document, ['formules'], win)
    expect(fetch).toHaveBeenCalledTimes(1)
    expect(fetch.mock.calls[0][0]).toBe('/donnees-catalogue')
  })
})

describe('lecture partagée de la page de données (21/12)', () => {
  it('réutilise window.kapamDonneesCatalogue sans nouvelle requête', async () => {
    vi.resetModules()
    const { documentDonnees } = await import('../src/donnees.js')
    const doc = new DOMParser().parseFromString('<div data-cms-donnees><div data-item="options" data-slug="x"></div></div>', 'text/html')
    const fetch = vi.fn()
    const d = await documentDonnees({ fetch, DOMParser: window.DOMParser, kapamDonneesCatalogue: Promise.resolve(doc) })
    expect(d).toBe(doc)
    expect(fetch).not.toHaveBeenCalled()
  })
  it('refait sa propre requête si la lecture partagée échoue', async () => {
    vi.resetModules()
    const { documentDonnees } = await import('../src/donnees.js')
    const fetch = vi.fn(async () => ({ ok: true, text: async () => '<div data-cms-donnees><div data-item="options" data-slug="y"></div></div>' }))
    const d = await documentDonnees({ fetch, DOMParser: window.DOMParser, kapamDonneesCatalogue: Promise.reject(new Error('x')) })
    expect(d.querySelector('[data-item="options"]').dataset.slug).toBe('y')
    expect(fetch).toHaveBeenCalledTimes(1)
  })
})
