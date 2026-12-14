// @vitest-environment jsdom
import { describe, it, expect } from 'vitest'
import { libelleClient, poserLibellesClient } from '../src/libelles-client.js'

describe('noms d’options propres à l’affichage', () => {
  it('raccourcit les trois noms, sans toucher aux données ni aux champs', () => {
    expect(libelleClient('Tiroir de rangement (avec ou sans réchaud gaz)')).toBe('Tiroir de rangement')
    expect(libelleClient('Rallonge de lit 30×60 · 90 €')).toBe('Rallonge de lit +30 cm · 90 €')
    document.body.innerHTML = `<p id="a">Kit rideaux isolants (accessoire)</p>
      <div data-cms-donnees><span id="b">Kit rideaux isolants (accessoire)</span></div>
      <div data-item="options" id="c">Rallonge de lit 30×60</div><textarea id="d">Rallonge de lit 30×60</textarea>`
    poserLibellesClient(document)
    expect(document.getElementById('a').textContent).toBe('Kit rideaux isolants')
    expect(document.getElementById('b').textContent).toBe('Kit rideaux isolants (accessoire)')
    expect(document.getElementById('c').textContent).toBe('Rallonge de lit 30×60')
    expect(document.getElementById('d').value).toBe('Rallonge de lit 30×60')
  })
})
