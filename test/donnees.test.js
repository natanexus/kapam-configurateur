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
