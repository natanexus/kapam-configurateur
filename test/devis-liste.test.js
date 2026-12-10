// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest'
import { sauver, charger } from '../src/etat.js'
import { etatVide } from '../src/regles.js'
import { creerListe, ajouter, quantifier, retirer, lignesDevis, totalDevis, recapListe, resumePourListe, chargerElements, CLE_LISTE } from '../src/devis-liste.js'
import { creerRecap, envoyerVersFormulaire } from '../src/devis-recap.js'

const INTERDITS = /panier|commande|achat|caisse|acheter/i

const HTML = `
<a id="demande-devis-nav" href="#">Demander un devis</a>
<a id="btn-nav-devis-number" href="#">Mon devis (<span class="devis-btn-number">0</span>)</a>
<a id="ajout" href="#" data-devis-ajouter="pack-led" data-nom="Pack Éclairage LED" data-prix="79" data-vehicules="renault-trafic-3-2014">Ajouter à mon devis</a>
<div id="devis-drawer"><form><input name="Projet"></form></div>
<div id="devis-recap">
  <div data-modal-fermer></div>
  <p>Mon devis <span data-champ="nombre"></span></p>
  <div data-liste="devis"></div>
  <div data-gabarits>
    <div data-gabarit="ligne">
      <img class="devis-recap_image" src="" srcset="x 2x"><p data-champ="titre"></p><a data-action="retirer" href="#"></a>
      <p data-champ="detail"></p><p data-champ="prix"></p><span data-champ="indicatif">indicatif</span>
      <a data-action="modifier" href="#">Modifier la configuration</a>
      <div data-bloc="quantite"><a data-action="moins" href="#"></a><span data-champ="quantite"></span><a data-action="plus" href="#"></a></div>
      <div data-bloc="alerte">Élément incompatible</div>
    </div>
  </div>
  <a data-lien="comment-ca-marche" href="#">Comment ça marche ?</a>
  <div data-bloc="info-devis"><a data-action="fermer-info" href="#"></a>Votre devis se construit en 3 étapes</div>
  <p data-champ="total"></p>
  <a data-action="envoyer" href="#">Envoyer ma demande</a>
</div>`

const resume = (montage = true) => ({ recap: 'Prix du kit — Travel · Best : 3 200 €', total: montage ? 4400 : 3200, vehicule: 'Renault Trafic 3',
  devis: { titre: 'Travel Best — Renault Trafic 3 L1', detail: 'Frigo, Eau', montant: 3200, image: null,
    montage: montage ? { nom: 'Montage en atelier Kapam', detail: 'Pour le Travel ci-dessus', montant: 1200, image: null } : null } })
const configurer = (r = resume(), vehicule = 'renault-trafic-3-2014') => sauver({ ...etatVide(), vehicule, montage: 'atelier', resume: r })
const clic = (sel, r = document) => r.querySelector(sel).dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))

let montes = []
function monter() {
  document.body.innerHTML = HTML
  const envois = []
  const liste = creerListe()
  const recap = creerRecap({ document, liste, envoyer: (t) => envois.push(t) })
  recap.rendre()
  montes.push(liste, recap)
  return { liste, recap, envois, racine: document.getElementById('devis-recap') }
}

beforeEach(() => { for (const m of montes) m.detruire(); montes = []; localStorage.clear(); document.documentElement.className = '' })

describe('liste', () => {
  it('ajoute, cumule la quantité, borne et retire', () => {
    let l = ajouter([], { id: 'a', nom: 'A', prix: 10 })
    l = ajouter(l, { id: 'a', nom: 'A', prix: 10 })
    expect(l).toHaveLength(1); expect(l[0].quantite).toBe(2)
    expect(quantifier(l, 'a', 0)[0].quantite).toBe(1)
    expect(quantifier(l, 'a', 500)[0].quantite).toBe(99)
    expect(retirer(l, 'a')).toEqual([])
    expect(ajouter([], { id: '', nom: 'x' })).toEqual([])
  })
  it('range la configuration en deux lignes, puis les éléments', () => {
    const e = { ...etatVide(), vehicule: 'v1', resume: resume() }
    const lignes = lignesDevis(e, ajouter([], { id: 'a', nom: 'A', prix: 79, vehicules: ['v2'] }))
    expect(lignes.map((x) => x.cle)).toEqual(['kit', 'montage', 'element:a'])
    expect(lignes[2].incompatible).toBe(true)
    expect(totalDevis(quantifierLignes(lignes))).toEqual({ total: 4558, incomplet: false })
  })
  it('signale un total incomplet quand un prix manque', () => {
    const lignes = lignesDevis(etatVide(), ajouter([], { id: 'a', nom: 'A' }))
    expect(totalDevis(lignes)).toEqual({ total: 0, incomplet: true })
  })
  it('garde un état enregistré avant cette version (resume sans devis)', () => {
    const lignes = lignesDevis({ ...etatVide(), resume: { recap: 'x', total: 5945, vehicule: 'Renault Trafic 3' } }, [])
    expect(lignes).toHaveLength(1); expect(lignes[0].montant).toBe(5945)
  })
  it('résume le devis du configurateur', () => {
    const d = { lignes: [
      { type: 'kit', nomKit: 'Travel', nomFinition: 'Best', longueur: 'L1', montant: 3000 },
      { type: 'montage', nom: 'Montage en atelier', montant: 1850 },
      { type: 'option', nom: 'Frigo', montant: 200 }, { type: 'option', nom: 'Eau', montant: 0, offerte: true },
    ] }
    const r = resumePourListe(d, { vehicule: 'Renault Trafic 3' })
    expect(r.titre).toBe('Travel Best — Renault Trafic 3 L1')
    expect(r.detail).toBe('Frigo, Eau'); expect(r.montant).toBe(3200); expect(r.montage.montant).toBe(1850)
    expect(resumePourListe({ lignes: [] })).toBeNull()
    expect(resumePourListe({ lignes: [{ type: 'kit', nomKit: 'Mado', nomFinition: 'Soft', longueur: null, montant: null }] }).montant).toBeNull()
  })
  it('écrit le récapitulatif du formulaire', () => {
    const t = recapListe({ ...etatVide(), resume: resume() }, quantifier(ajouter([], { id: 'a', nom: 'Pack LED', prix: 79 }), 'a', 2))
    expect(t).toContain('2 × Pack LED : 79')
    expect(t).toContain('Sous-total indicatif : 4 558 €')
    expect(t).toContain('Détail de la configuration :')
    expect(recapListe(etatVide(), [])).toBe('')
  })
})
const quantifierLignes = (lignes) => lignes.map((l) => (l.cle === 'element:a' ? { ...l, quantite: 2 } : l))

describe('nav et drawer', () => {
  it('devis vide : pas de classe, compteur à 0, le drawer ne montre rien', () => {
    monter()
    expect(document.documentElement.classList.contains('devis-rempli')).toBe(false)
    expect(document.querySelector('.devis-btn-number').textContent).toBe('0')
  })
  it('compte les lignes et pose la classe dès qu\'une configuration est enregistrée', () => {
    configurer()
    monter()
    expect(document.documentElement.classList.contains('devis-rempli')).toBe(true)
    expect(document.querySelector('.devis-btn-number').textContent).toBe('2')
  })
  it('se met à jour quand le configurateur enregistre dans le même onglet', () => {
    monter()
    configurer(resume(false))
    expect(document.querySelector('.devis-btn-number').textContent).toBe('1')
  })
  it('ouvre au clic sur le bouton de la nav et ferme par la croix ou Échap', () => {
    configurer()
    const { recap, racine } = monter()
    clic('#btn-nav-devis-number .devis-btn-number')
    expect(recap.ouvert()).toBe(true)
    expect(racine.querySelectorAll('[data-ligne]')).toHaveLength(2)
    expect(racine.querySelector('[data-champ="nombre"]').textContent).toBe('2')
    expect(racine.querySelector('[data-champ="total"]').textContent).toBe('4 400 €')
    expect(racine.querySelector('[data-ligne="kit"] [data-action="modifier"]').hidden).toBe(false)
    expect(racine.querySelector('[data-ligne="montage"] [data-action="modifier"]').hidden).toBe(true)
    expect(racine.querySelector('[data-ligne="kit"] [data-bloc="quantite"]').hidden).toBe(true)
    clic('[data-modal-fermer]', racine)
    expect(recap.ouvert()).toBe(false)
    recap.ouvrir()
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    expect(recap.ouvert()).toBe(false)
  })
  it('ajoute un élément depuis un bouton, change sa quantité, signale l\'incompatibilité', () => {
    configurer(resume(), 'vw-t6')
    const { recap, racine } = monter()
    clic('#ajout')
    expect(recap.ouvert()).toBe(false); recap.ouvrir()
    expect(chargerElements()[0]).toMatchObject({ id: 'pack-led', prix: 79, quantite: 1 })
    const l = () => racine.querySelector('[data-ligne="element:pack-led"]')
    expect(l().querySelector('[data-bloc="alerte"]').hidden).toBe(false)
    expect(l().querySelector('[data-champ="indicatif"]').hidden).toBe(true)
    clic('[data-action="plus"]', l())
    expect(l().querySelector('[data-champ="quantite"]').textContent).toBe('2')
    expect(racine.querySelector('[data-champ="total"]').textContent).toBe('4 558 €')
    clic('[data-action="moins"]', l()); clic('[data-action="moins"]', l())
    expect(l().querySelector('[data-champ="quantite"]').textContent).toBe('1')
    clic('[data-action="retirer"]', l())
    expect(l()).toBeNull(); expect(localStorage.getItem(CLE_LISTE)).toBeNull()
  })
  it('retirer la pose repasse le montage en kit ; retirer le kit vide le devis et ferme', () => {
    configurer()
    const { recap, racine } = monter()
    recap.ouvrir()
    clic('[data-ligne="montage"] [data-action="retirer"]', racine)
    expect(charger().montage).toBe('soi-meme'); expect(charger().resume.total).toBe(3200)
    expect(document.querySelector('.devis-btn-number').textContent).toBe('1')
    clic('[data-ligne="kit"] [data-action="retirer"]', racine)
    expect(recap.ouvert()).toBe(false)
    expect(document.documentElement.classList.contains('devis-rempli')).toBe(false)
  })
  it('« Envoyer ma demande » ferme le drawer et transmet le récapitulatif au formulaire', () => {
    configurer()
    const { recap, envois, racine } = monter()
    recap.ouvrir(); clic('[data-action="envoyer"]', racine)
    expect(recap.ouvert()).toBe(false); expect(envois[0]).toContain('Sous-total indicatif')
    let ouvert = 0; window.kapamDevisDrawer = { ouvrir: () => { ouvert += 1 } }
    envoyerVersFormulaire(document, envois[0])
    expect(document.querySelector('#devis-drawer [name="Recapitulatif"]').value).toBe(envois[0]); expect(ouvert).toBe(1)
  })
  it('« Comment ça marche ? » ouvre la pop-up ; croix, Échap ou clic ailleurs la referment sans fermer le drawer', () => {
    configurer()
    const { recap, racine } = monter()
    const info = racine.querySelector('[data-bloc="info-devis"]')
    expect(info.hidden).toBe(true)
    recap.ouvrir(); clic('[data-lien="comment-ca-marche"]', racine)
    expect(info.hidden).toBe(false)
    clic('[data-action="fermer-info"]', racine)
    expect(info.hidden).toBe(true); expect(recap.ouvert()).toBe(true)
    clic('[data-lien="comment-ca-marche"]', racine)
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    expect(info.hidden).toBe(true); expect(recap.ouvert()).toBe(true)
    clic('[data-lien="comment-ca-marche"]', racine); clic('[data-champ="total"]', racine)
    expect(info.hidden).toBe(true)
    clic('[data-lien="comment-ca-marche"]', racine); recap.fermer(); recap.ouvrir()
    expect(info.hidden).toBe(true)
  })
  it('la vignette reçoit le visuel de la ligne, trouvée par sa classe ; sans visuel elle reste vide', () => {
    const r = resume(); r.devis.image = 'https://exemple.test/travel.jpg'
    configurer(r)
    const { recap, racine } = monter()
    recap.ouvrir()
    const [kit, pose] = racine.querySelectorAll('[data-liste="devis"] .devis-recap_image')
    expect(kit.getAttribute('src')).toBe('https://exemple.test/travel.jpg'); expect(kit.hasAttribute('srcset')).toBe(false)
    expect(pose.hasAttribute('src')).toBe(false); expect(pose.hidden).toBe(false)
  })
  it('n\'écrit aucun mot interdit', () => {
    configurer()
    const { recap, racine } = monter()
    clic('#ajout'); recap.ouvrir()
    expect(racine.textContent).not.toMatch(INTERDITS)
    expect(recap && document.querySelector('[data-action="retirer"]').getAttribute('aria-label')).not.toMatch(INTERDITS)
  })
})
