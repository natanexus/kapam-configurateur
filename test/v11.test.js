// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest'
import PAGE from './fixtures/page-v11.html?raw'
import extrait from './fixtures/prototype-catalogue.json'
import { normaliser, versCms, avecSlugsCms } from './adaptateur.js'
import OPTIONS_CMS from './fixtures/options-cms.json'
import * as CONFIG from '../src/v11/config.js'
import { indexer } from '../src/catalogue.js'
import * as R from '../src/regles.js'
import { creerApp } from '../src/v11/vues.js'
import { euros } from '../src/format.js'
import { SLUG_BICOLORE as CONFIG_SLUG_BICOLORE } from '../src/config.js'
import { normaliser as nuanciersDe, depuisCms, completer } from '../src/v11/nuanciers.js'
import { lireCatalogue } from '../src/lecture-cms.js'
import { LEXIQUE, poserLexique } from '../src/v11/lexique.js'
import { readFileSync } from 'node:fs'
import { coder, decoder, etatDuLien } from '../src/v11/partage.js'

avecSlugsCms(OPTIONS_CMS)      // slugs réels du CMS, pour que les tables de config.js (par slug) s'appliquent
const cat = indexer(versCms(normaliser(extrait)))
const $ = (s) => document.querySelector(s)
const $$ = (s) => [...document.querySelectorAll(s)]
const visible = (el) => !!el && !el.closest('.masque')
const etapes = () => $$('[data-etape]').filter((s) => s.dataset.etape !== '3.2' && visible(s)).map((s) => s.dataset.etape)
const clic = (sel) => { const el = $(sel); if (!el) throw new Error(`introuvable : ${sel}`); el.click() }
const nGabarits = () => $$('[data-gabarits] [data-gabarit]').length
const finitionLibre = () => $$('[data-liste="finitions"] [data-finition]').find((x) => !x.classList.contains('bloque'))

let app
beforeEach(() => {
  document.body.innerHTML = PAGE
  app = creerApp({ document, catalogue: cat, etat: { ...R.etatVide(), v: 11 } })
  app.rendre()
})

function jusquA21() {
  clic('[data-liste="marques"] [data-marque="renault"]')
  $('[data-liste="vehicules"] [data-longueur]').click()
  clic('[data-action="suivant"]')
}
function kitEtFinition() {
  jusquA21()
  $('[data-liste="kits"] [data-kit]').click()
  finitionLibre().click()
}

describe('configurateur v11 sur la copie de la page Webflow', () => {
  it('1.1 : marques clonées, titre de l’étape, gabarits intacts', () => {
    const n = nGabarits()
    expect(etapes()).toEqual(['1.1'])
    expect($$('[data-liste="marques"] [data-marque]').length).toBeGreaterThan(3)
    expect($('[data-titre]').textContent).toBe('Choisissons le véhicule.')
    expect($('[data-action="suivant"]').classList.contains('bloque')).toBe(true)
    expect(visible($('[data-vue="1.1"]'))).toBe(true)
    expect(visible($('[data-vue="2.1"]'))).toBe(false)
    expect(nGabarits()).toBe(n)
    expect($$('h1').length).toBe(1)
  })

  it('1.1 : tuile marque avec la photo d’un véhicule et le logo en pastille', () => {
    const t = $('[data-liste="marques"] [data-marque]')
    const photo = t.querySelector('[data-champ="logo"] img'), badge = t.querySelector('[data-champ="badge"]')
    expect(photo.src).toMatch(/\.webp$/)
    expect(photo.style.objectFit).toBe('cover')
    expect(badge.querySelector('img').src).toMatch(/\.svg$/)
    expect(visible(badge)).toBe(true)
    const libre = $('[data-liste="marques"] [data-action="ouvrir-hors-liste"]')
    if (libre) expect(visible(libre.querySelector('[data-champ="badge"]'))).toBe(false)
  })

  it('1.2 : un geste choisit modèle et longueur, puis 2.1', () => {
    clic('[data-liste="marques"] [data-marque="renault"]')
    expect(etapes()).toEqual(['1.2'])
    expect($('[data-chapo]').textContent).toContain('Renault')
    const b = $('[data-liste="vehicules"] [data-longueur]')
    const { vehicule, longueur } = b.dataset
    b.click()
    expect(app.etat().vehicule).toBe(vehicule)
    expect($(`[data-vehicule="${vehicule}"][data-longueur="${longueur}"]`).classList.contains('selectionne')).toBe(true)
    clic('[data-action="suivant"]')
    expect(etapes()).toEqual(['2.1'])
    expect($('[data-titre]').classList.contains('compact')).toBe(true)
  })

  it('2.1 : kit et finition ouvrent les rubriques, options, packs, total', () => {
    jusquA21()
    expect($('[data-onglet="accessoires"]').classList.contains('bloque')).toBe(false)   // kit et finition d'office (14/12)
    $('[data-liste="kits"] [data-kit]').click()
    finitionLibre().click()
    expect(app.etat().montage).toBe('soi-meme')
    expect($('[data-onglet="accessoires"]').classList.contains('bloque')).toBe(false)
    expect($('[data-action="suivant"] span').textContent).toBe('Suivante : Couleurs')

    clic('[data-onglet="accessoires"]')
    expect(visible($('[data-groupe="accessoires"] > [data-corps]'))).toBe(true)
    expect(visible($('[data-groupe="kit"] > [data-corps]'))).toBe(false)
    expect($$('[data-groupe="accessoires"] [data-sous]').length).toBeGreaterThan(1)
    // toutes les zones fermées à l'arrivée ; en ouvrir une referme celle qui était ouverte
    const ouvertes = () => $$('[data-groupe="accessoires"] [data-sous]').filter((z) => visible(z.querySelector('[data-corps]'))).map((z) => z.dataset.sous)
    expect(ouvertes()).toEqual([])
    const [zoneA, zoneB] = $$('[data-groupe="accessoires"] [data-sous]').map((z) => z.dataset.sous)
    const basculer = (cle) => document.querySelector(`[data-groupe="accessoires"] [data-sous="${cle}"] [data-action="basculer-sous"]`).click()
    basculer(zoneB)
    expect(ouvertes()).toEqual([zoneB])
    basculer(zoneA)
    expect(ouvertes()).toEqual([zoneA])
    const ligne = $$('[data-groupe="accessoires"] [data-liste="sous-groupes"] [data-option]').find((l) => visible(l) && !l.classList.contains('bloque') && !l.classList.contains('inclus'))
    expect(ligne).toBeTruthy()
    const slug = ligne.dataset.option
    ligne.querySelector('[data-champ="titre"]').click()
    expect(app.etat().options[slug]).toBe(true)
    expect($(`[data-option="${slug}"]`).classList.contains('selectionne')).toBe(true)
    expect($(`[data-option="${slug}"] [data-champ="case"]`).getAttribute('aria-checked')).toBe('true')

    const d = R.devis(app.etat(), cat)
    expect($('[data-barre="total"]').textContent).toContain(euros(d.total))
    expect($$('[data-groupe="recap"] [data-liste="devis"] > *').length).toBeGreaterThan(2)
    expect($('[data-barre="decompo"]').textContent).toContain('Prix indicatif. Devis personnalisé sous 48h.')

    const pack = $('[data-action="basculer-pack"]')
    expect(pack).toBeTruthy()
    const id = pack.dataset.pack
    pack.click()
    expect(app.etat().packs[id]).toBe(true)
    expect(Object.keys(app.etat().options).length).toBeGreaterThan(1)
  })

  it('2.1 : Couleurs en Best, ligne « Mobilier bicolore » et lien « Voir murs et sols » vers Préparation', () => {
    kitEtFinition()
    if (app.etat().finition !== 'best') app.remplacer({ ...app.etat(), finition: 'best' })
    clic('[data-onglet="couleurs"]')
    const bicolore = document.querySelector(`[data-groupe="couleurs"] [data-option="${CONFIG_SLUG_BICOLORE}"]`)
    expect(bicolore).toBeTruthy()
    expect(bicolore.classList.contains('bloque')).toBe(false)
    const chapo = $('[data-groupe="couleurs"] [data-champ="chapo-couleurs"]').textContent
    expect(chapo.startsWith('Inclus : stratifié Basic ou Design 1, housses en coton.')).toBe(true)
    expect(chapo).not.toMatch(/undefined|NaN/)
    const lien = document.querySelector('[data-groupe="couleurs"] [data-bloc="murs-sols"] [data-aller-groupe="preparation"]')
    expect(lien.textContent.trim()).toBe('Voir murs et sols ›')
    expect($$('[data-groupe="couleurs"] [data-bloc="murs-sols"]').length).toBe(1)      // l'élément natif, pas de doublon créé par le script
    lien.click()
    expect(app.etat().ui.groupe).toBe('preparation')
    expect(app.etat().ui.sous).toBe('p:decoration')
    expect(visible($('[data-groupe="preparation"] [data-sous="p:decoration"] [data-corps]'))).toBe(true)
  })

  it('2.1 : deux versions « Sans X » / « Avec X » deviennent un ajout « + X + écart »', () => {
    kitEtFinition()
    const e = app.etat()
    const o = cat.options.find((x) => {
      const v = R.versionsChoix(x, e, cat)
      return v.length === 2 && v.some((y) => /^sans\s/i.test(y.nom)) && v.some((y) => /^avec\s/i.test(y.nom)) && R.disponibilite(x, e, cat).etat === 'ok'
    })
    expect(o).toBeTruthy()
    const [sans, avec] = ['sans', 'avec'].map((m) => R.versionsChoix(o, e, cat).find((y) => new RegExp('^' + m + '\\s', 'i').test(y.nom)))
    if (!e.options[o.slug]) app.basculerOption(o.slug)
    const ligne = () => document.querySelector(`[data-etape="2.1"] [data-option="${o.slug}"] [data-ajout]`)
    expect(ligne()).toBeTruthy()
    // la charnière des tablettes est comprise par défaut ; les autres ajouts partent de la version « sans »
    const charniere = /charni/i.test(avec.nom)
    expect(app.etat().versions[o.slug]).toBe(charniere ? avec.slug : sans.slug)
    if (charniere) {
      expect(ligne().querySelector('[data-champ="retirer"]').textContent).toMatch(/^Retirer \(− /)
      ligne().querySelector('[data-champ="retirer"]').click()
    }
    const ajouter = ligne().querySelector('[data-champ="ajouter"]')
    const montre = (el) => !el.classList.contains('masque')      // la zone peut être repliée : on regarde l'élément seul
    expect(montre(ajouter)).toBe(true)
    expect(ajouter.textContent.replace(/\s+/g, ' ')).toContain(avec.nom.replace(/^avec\s+/i, '').slice(1))
    ajouter.click()
    expect(app.etat().versions[o.slug]).toBe(avec.slug)
    expect(montre(ligne().querySelector('[data-champ="ajouter"]'))).toBe(false)
    const retirer = ligne().querySelector('[data-champ="retirer"]')
    expect(montre(retirer)).toBe(true)
    retirer.click()
    expect(app.etat().versions[o.slug]).toBe(sans.slug)
  })

  it('2.1 : panneau (i), versions choisies depuis le panneau et bouton « Voir dans le van »', () => {
    kitEtFinition()
    // panneau (i) : les versions de l'option s'y choisissent, et « Voir dans le van » n'apparaît que si la 3D a la pièce
    const avecVersions = cat.options.find((o) => R.versionsChoix(o, app.etat(), cat).length + R.versionsCases(o, app.etat(), cat).length > 0
      && !app.etat().options[o.slug] && R.disponibilite(o, app.etat(), cat).etat === 'ok')
    expect(avecVersions).toBeTruthy()
    const info = document.querySelector(`[data-option="${avecVersions.slug}"] [data-action="volet"], [data-action="volet"][data-option="${avecVersions.slug}"]`)
    expect(info).toBeTruthy()
    {
      info.click()
      const volet = $('[data-zone="volet"]')
      expect(visible(volet.querySelector('[data-volet="versions"]'))).toBe(true)
      expect(visible(volet.querySelector('[data-action="volet-3d"]'))).toBe(false)
      const seg = volet.querySelector('[data-liste="versions"] [data-version], [data-liste="versions"] [data-case]')
      expect(seg).toBeTruthy()
      seg.click()
      expect(app.etat().options[avecVersions.slug]).toBe(true)
      const pris = seg.dataset.version ? app.etat().versions[avecVersions.slug] === seg.dataset.version : app.etat().cases[avecVersions.slug].includes(seg.dataset.case)
      expect(pris).toBe(true)
      window.kapam3d = { pret: () => true, lie: (id) => id === avecVersions.slug, viserOption: (id) => { window.__vise = id } }
      app.rendre()
      expect(visible($('[data-zone="volet"] [data-action="volet-3d"]'))).toBe(true)
      clic('[data-zone="volet"] [data-action="volet-3d"]')
      expect(window.__vise).toBe(avecVersions.slug)
      delete window.kapam3d
      clic('[data-action="fermer-volet"]')
    }
  })

  it('2.1 : Montage, liste sous « Posé par l\'atelier » et tableau « Détail de la pose atelier » déplié', () => {
    kitEtFinition()
    clic('[data-onglet="montage"]')
    const atouts = $$('[data-liste="formules"] [data-montage="atelier"] [data-liste="atouts"] > *').map((x) => x.querySelector('[data-champ="texte"]').textContent)
    expect(atouts).toEqual(CONFIG.ATOUTS_ATELIER)
    expect($$('[data-liste="formules"] [data-montage="soi-meme"] [data-liste="atouts"] > *').length).toBe(0)
    expect($('[data-liste="formules"] [data-montage="soi-meme"] [data-liste="atouts"]').classList.contains('masque')).toBe(true)
    expect($('[data-liste="formules"] [data-montage="atelier"] [data-liste="atouts"]').classList.contains('masque')).toBe(false)
    const detail = () => $('[data-liste="formules"] [data-bloc="detail-pose"]')
    expect(detail().open).toBe(true)
    expect(detail().previousElementSibling.dataset.montage).toBe('atelier')
    const lm = R.estimation('atelier', app.etat(), cat).lignes.find((l) => l?.type === 'montage')
    const lignes = [...detail().querySelectorAll('[data-liste="postes"] > *')].map((x) => [x.querySelector('[data-champ="libelle"]').textContent.trim(), x.querySelector('[data-champ="montant"]').textContent.trim()])
    expect(lignes.length).toBe(1 + lm.postes.length)
    expect(lignes[0][1]).toBe(euros(lm.montantPose))
    expect(lignes.slice(1).map((l) => l[0])).toEqual(lm.postes.map((p) => p.nom))
    expect(detail().querySelector('[data-champ="note"]').textContent).toMatch(/^Montage : .+ jusqu'à .+\.$/)
    // replié par le visiteur : il le reste après un nouveau rendu
    detail().open = false; detail().dispatchEvent(new window.Event('toggle'))
    clic('[data-montage="atelier"]')
    expect(detail().open).toBe(false)
  })

  it('devis en kit : « Préparation du fourgon » sous Préparation intérieure, avec le lien vers les fournitures', () => {
    kitEtFinition()
    clic('[data-onglet="montage"]')
    clic('[data-montage="soi-meme"]')
    clic('[data-onglet="recap"]')
    const lignes = $$('[data-groupe="recap"] [data-liste="devis"] > *')
    const i = lignes.findIndex((l) => l.querySelector('[data-champ="libelle"]')?.textContent.trim() === 'Préparation du fourgon')
    expect(i).toBeGreaterThan(0)
    expect(lignes[i].querySelector('[data-champ="montant"]').textContent.trim()).toBe('à votre charge')
    expect(lignes[i - 1].querySelector('[data-champ="titre"]').textContent.trim()).toBe('Préparation intérieure')
    const lien = lignes[i].querySelector('[data-champ="action"]')
    expect(lien.textContent).toBe('Ajouter les fournitures Kapam ›')
    lien.click()
    expect(app.etat().ui.groupe).toBe('preparation')
    expect(app.etat().ui.sous).toBe('p:isolation')
  })

  it('2.1 : formules, pose atelier, recherche, volet, puis 3.1', () => {
    kitEtFinition()
    clic('[data-onglet="montage"]')
    expect($$('[data-liste="formules"] [data-montage]').length).toBe(3)
    clic('[data-montage="atelier"]')
    expect(app.etat().montage).toBe('atelier')
    expect($('[data-vasp]')).toBeTruthy()
    const d = R.devis(app.etat(), cat)
    expect(d.lignes.some((l) => l.type === 'montage')).toBe(true)
    expect($('[data-barre="total"]').textContent).toContain(euros(d.total))

    const champ = $('[data-recherche]')
    champ.value = 'frigo'
    champ.dispatchEvent(new Event('input', { bubbles: true }))
    const trouves = $$('[data-etape="2.1"] [data-nom]').filter((el) => !el.classList.contains('masque'))
    expect(trouves.length).toBeGreaterThan(0)
    expect(trouves.every((el) => /frigo|refrigerateur/.test(el.dataset.nom))).toBe(true)
    clic('[data-action="effacer-recherche"]')

    clic('[data-onglet="autonomie"]')
    $('[data-groupe="autonomie"] [data-action="volet"]').click()
    expect($('[data-zone="volet"]').classList.contains('ouvert')).toBe(true)
    clic('[data-action="fermer-volet"]')
    expect($('[data-zone="volet"]').classList.contains('ouvert')).toBe(false)


    clic('[data-onglet="recap"]')
    expect($('[data-action="suivant"] span').textContent).toBe('Suivante : Coordonnées')
    clic('[data-action="suivant"]')
    expect(etapes()).toEqual(['3.1'])
    expect(visible($('[data-zone="parcours"]'))).toBe(false)
    expect($$('[data-zone="contact"] [data-liste="recap"] > *').length).toBeGreaterThan(1)
    clic('[data-action="precedent"]')
    expect(etapes()).toEqual(['2.1'])
  })

  it('choix exclusif : un seul frigo à la fois', () => {
    kitEtFinition()
    clic('[data-onglet="accessoires"]')
    const modeles = $$('[data-modele]')
    if (modeles.length < 2) return
    const [a, b] = modeles.map((m) => m.dataset.modele)
    $(`[data-modele="${a}"]`).click()
    $(`[data-modele="${b}"]`).click()
    expect(app.etat().options[a]).toBeUndefined()
    expect(app.etat().options[b]).toBe(true)
  })

  it('1.1 : « pas encore de modèle » (recommandés du CMS, conseil) et véhicule hors liste (saisie libre → demande sur-mesure)', () => {
    const bloc = (n) => $(`[data-bloc="${n}"]`)
    expect(bloc('recommandes').classList.contains('masque')).toBe(true)
    expect(bloc('conseil').classList.contains('masque')).toBe(true)
    expect(bloc('hors-liste').classList.contains('masque')).toBe(true)
    $('[data-situation="pas-encore"]').click()
    const recos = cat.vehicules.filter((x) => x.recommande && x.statut !== 'retire' && x.statut !== 'a-creer')
    expect($$('[data-reco]').length).toBe(recos.length)
    expect(bloc('recommandes').classList.contains('masque')).toBe(recos.length === 0)
    expect(bloc('conseil').classList.contains('masque')).toBe(false)
    expect($('[data-lien="vans"]').classList.contains('masque')).toBe(true)      // lien pas encore posé
    if (recos.length) { $$('[data-reco]')[0].click(); expect(app.etat().marque).toBe(recos[0].marque); expect(app.etat().etape).toBe(1); app.allerA(0) }
    // hors liste
    $('[data-action="ouvrir-hors-liste"]').click()
    expect(bloc('hors-liste').classList.contains('masque')).toBe(false)
    const bouton = $('[data-action="demande-sur-mesure"]')
    expect(bouton.classList.contains('bloque')).toBe(true)
    for (const [cle, valeur] of [['marque', 'Iveco'], ['modele', 'Daily'], ['annee', '2019']]) {
      const c = $(`[data-libre="${cle}"]`); c.value = valeur; c.dispatchEvent(new Event('input', { bubbles: true }))
    }
    expect(app.etat().vehiculeLibre).toMatchObject({ marque: 'Iveco', modele: 'Daily', annee: '2019' })
    expect(bouton.classList.contains('bloque')).toBe(false)
    bouton.click()
    expect(app.etat().etape).toBe(3)
    expect(app.etat().demande).toBe('sur-mesure')
    expect($('[data-zone="contact"]').textContent).toContain('Iveco · Daily · 2019 (hors liste)')
    expect($('[data-bloc="delai"]').classList.contains('masque')).toBe(true)
    // demande de conseil : libellé du message adapté
    app.allerA(0); $('[data-situation="pas-encore"]').click(); $('[data-action="demande-conseil"]').click()
    expect(app.etat().demande).toBe('conseil')
    expect($('[data-champ="label-mot"]').textContent).toContain('Votre usage')
  })

  it('kit : « Ce qui est inclus dans le kit » suit le kit choisi', () => {
    const bloc = () => $('[data-bloc="inclus"]')
    kitEtFinition()
    const k = cat.par.kits.get(app.etat().kit)
    expect(bloc().classList.contains('masque')).toBe(false)
    expect(bloc().querySelector('summary').textContent).toContain(k.nom)
    expect(bloc().querySelectorAll('[data-liste="inclus"] > *').length).toBeGreaterThan(3)
    expect(bloc().textContent).toContain('Mobilier livré en modules à assembler')
  })

  it('proposition : une option réservée à la pose atelier ouvre la fenêtre, « oui » passe en atelier et coche l\'option', () => {
    kitEtFinition()
    app.modifier((e) => { e.montage = 'soi-meme' })
    const o = cat.options.find((x) => { const d = R.disponibilite(x, app.etat(), cat); return d.etat === 'bloque' && d.raison === 'atelier' })
    if (!o) return
    const m = $('[data-modale="proposition"]')
    app.basculerOption(o.slug)
    expect(m.hasAttribute('open')).toBe(true)
    expect(m.querySelector('[data-proposition="titre"]').textContent).toBe(o.nom)
    expect(m.querySelector('[data-proposition="oui"]').textContent).toContain('pose atelier')
    const lignes = [...m.querySelectorAll('[data-liste="detail-proposition"] > *')]
    expect(lignes.length).toBeGreaterThan(0)
    expect(m.textContent).not.toMatch(/total/i)
    const avant = R.devis(app.etat(), cat).total
    m.querySelector('[data-proposition="non"]').click()
    expect(m.hasAttribute('open')).toBe(false)
    expect(app.etat().montage).toBe('soi-meme')
    expect(R.devis(app.etat(), cat).total).toBe(avant)
    app.basculerOption(o.slug)
    m.querySelector('[data-proposition="oui"]').click()
    expect(app.etat().montage).toBe('atelier')
    expect(app.etat().options[o.slug]).toBe(true)
  })

  it('tables de config.js : chaque option citée est un slug du CMS, et le catalogue de test les retrouve', () => {
    const connus = new Set(OPTIONS_CMS.map(([slug]) => slug))
    const cites = [
      ...Object.values(CONFIG.SOUS_SECTIONS).flat().flatMap((x) => x.noms), ...CONFIG.CHOIX_EXCLUSIFS.flatMap((x) => [...x.noms, x.reco].filter(Boolean)),
      ...CONFIG.PACKS.flatMap((x) => x.noms).filter((n) => !n.startsWith('#')), ...CONFIG.EXEMPLES.flatMap((x) => x.noms),
      ...Object.values(CONFIG.SUGGESTIONS_KIT).flat(), ...CONFIG.AUTONOMIE.flatMap((x) => x.options.map((o) => o.nom)),
    ]
    expect(cites.length).toBeGreaterThan(60)
    expect(cites.filter((n) => !connus.has(n))).toEqual([])
    const presents = cites.filter((n) => cat.par.options.has(n))
    expect(presents.length / cites.length).toBeGreaterThan(0.8)
  })

  it('un état reçu d\'un autre onglet est affiché sans être réécrit (sinon deux onglets se répondent sans fin)', () => {
    let ecritures = 0
    document.body.innerHTML = PAGE
    const a = creerApp({ document, catalogue: cat, etat: { ...R.etatVide(), v: 11 }, sauver: () => { ecritures++ } })
    a.rendre()
    const n = ecritures
    expect(n).toBeGreaterThan(0)
    a.recevoir({ ...R.etatVide(), v: 11, etape: 1, marque: 'renault' })
    expect(ecritures).toBe(n)
    expect(a.etat().marque).toBe('renault')
    a.remplacer({ ...a.etat() })
    expect(ecritures).toBe(n + 1)
  })

  /** Pose une configuration complète (véhicule, longueur, kit, première finition chiffrée) et rend le devis. */
  function configurer(x, l, kit) {
    const fin = cat.finitions.find((f) => { const p = R.prixKit({ ...R.etatVide(), vehicule: x.slug, longueur: l.slug, kit }, cat, kit, f.slug); return p && R.num(p.prix) })
    app.remplacer({ ...R.etatVide(), v: 11, etape: 2, marque: x.marque, vehicule: x.slug, longueur: l.slug, kit, finition: fin?.slug ?? null, montage: 'soi-meme', ui: { groupe: 'kit' }, packs: {} })
    return { fin, d: R.devis(app.etat(), cat) }
  }

  it('Kit Mado sur un fourgon long : kit proposé, prix de la grille, options du kit Mado seulement', () => {
    // premier véhicule dont la grille chiffre le Mado en long (les véhicules sans grille affichent « prix à compléter »)
    const chiffre = (y, l) => cat.finitions.some((f) => R.num(R.prixKit({ ...R.etatVide(), vehicule: y.slug, longueur: l.slug, kit: 'mado' }, cat, 'mado', f.slug)?.prix))
    const x = cat.vehicules.find((y) => y.kits.includes('mado') && y.statut !== 'a-creer' && y.longueurs.some((l) => l.gabarit === 'long' && chiffre(y, l)))
    expect(x).toBeTruthy()
    const l = x.longueurs.find((y) => y.gabarit === 'long' && chiffre(x, y))
    const { fin, d } = configurer(x, l, 'mado')
    expect(fin).toBeTruthy()
    expect(app.etat().kit).toBe('mado')
    expect(app.etat().etape).toBe(2)
    const ligne = d.lignes.find((y) => y.type === 'kit')
    expect(ligne.kit).toBe('mado')
    expect(R.num(ligne.montant) && ligne.montant > 0).toBe(true)
    expect($('[data-liste="kits"] [data-kit="mado"]').classList.contains('selectionne')).toBe(true)
    // aucune option réservée à un autre kit n'est proposée
    const proposees = cat.options.filter((o) => R.disponibilite(o, app.etat(), cat).etat !== 'masque')
    expect(proposees.filter((o) => o.kits.length && !o.kits.includes('mado'))).toEqual([])
    expect(proposees.some((o) => o.kits.includes('mado'))).toBe(true)
    expect($('[data-bloc="inclus"] summary').textContent).toContain('Mado')
    expect($('[data-config="v11"] [data-champ="total"]').textContent).toMatch(/€/)
  })

  it('Combi T3 : longueur sans objet, kit Combi seul, devis chiffré', () => {
    const x = cat.vehicules.find((y) => y.kits.includes('combi') && /t3/i.test(y.modele + ' ' + y.nom) && y.statut !== 'a-creer')
      ?? cat.vehicules.find((y) => y.kits.includes('combi') && y.statut !== 'a-creer')
    expect(x).toBeTruthy()
    expect(x.kits).toEqual(['combi'])
    const l = x.longueurs[0]
    expect(l.gabarit).toBe('sans-objet')
    const { fin, d } = configurer(x, l, 'combi')
    expect(fin).toBeTruthy()
    expect(app.etat().kit).toBe('combi')
    expect($$('[data-liste="kits"] [data-kit]').map((b) => b.dataset.kit)).toEqual(['combi'])
    const ligne = d.lignes.find((y) => y.type === 'kit')
    expect(R.num(ligne.montant) && ligne.montant > 0).toBe(true)
    expect(R.num(d.total)).toBe(true)
    expect($('[data-zone="barre"]')?.textContent ?? '').not.toContain(l.etiquette === 'Sans objet' ? 'Sans objet' : '\u0000')
  })

  it('1.2 : « Mon véhicule n\'est pas dans la liste » ouvre d\'abord le bloc marque, modèle, année, longueur', () => {
    app.modifier((e) => { e.etape = 1; e.marque = cat.vehicules[0].marque; e.horsListe = false })
    $('[data-action="hors-liste"]').click()
    expect(app.etat().etape).toBe(0)
    expect(app.etat().demande).toBeNull()
    expect($('[data-bloc="hors-liste"]').classList.contains('masque')).toBe(false)
    expect($('[data-etape="1.1"]').classList.contains('masque')).toBe(false)
  })

  it('sans objet : la longueur ne figure pas au devis ; un kit étranger au véhicule est écarté', () => {
    const x = cat.vehicules.find((y) => y.kits.length === 1 && y.kits[0] === 'combi' && y.statut !== 'a-creer')
    const l = x.longueurs[0]
    const { d } = configurer(x, l, 'combi')
    expect(d.lignes.find((y) => y.type === 'kit').longueur).toBeNull()
    expect($('[data-bloc="recap"] [data-liste="devis"]').textContent).not.toContain('Sans objet')
    const e = R.nettoyer({ ...app.etat(), kit: 'travel', finition: 'best' }, cat)
    expect(e.kit).toBeNull()
    expect(e.finition).toBeNull()
  })

  it('volet « Résumé » : ouvert depuis la barre, devis par rubrique avec sous-totaux, total, fermeture', () => {
    kitEtFinition()
    app.modifier((e) => { e.montage = 'atelier' })
    const r = $('[data-zone="resume"]'), fond = $('[data-zone="volet-fond"]')
    expect(r.classList.contains('ouvert')).toBe(false)
    $('[data-action="detail"]').click()
    expect(r.classList.contains('ouvert')).toBe(true)
    expect(fond.classList.contains('ouvert')).toBe(true)
    expect(r.getAttribute('aria-hidden')).toBe('false')
    expect(r.querySelector('[data-champ="total"]').textContent).toMatch(/€/)
    expect(r.querySelectorAll('[data-liste="devis"] .cfg_recap-ligne').length).toBeGreaterThan(0)
    expect(r.querySelectorAll('[data-liste="devis"] .cfg_recap-total').length).toBe(0)
    const st = [...r.querySelectorAll('[data-champ="sous-total"]')]
    expect(st.some((x) => !x.classList.contains('masque') && /€/.test(x.textContent))).toBe(true)
    // dans le récapitulatif de la page, les sous-totaux restent masqués
    expect($$('[data-bloc="recap"] [data-champ="sous-total"]').every((x) => x.classList.contains('masque'))).toBe(true)
    r.querySelector('[data-action="fermer-resume"]').click()
    expect(r.classList.contains('ouvert')).toBe(false)
    expect(fond.classList.contains('ouvert')).toBe(false)
    $('[data-action="detail"]').click()
    r.querySelector('[data-aller-groupe="recap"]').click()
    expect(r.classList.contains('ouvert')).toBe(false)
    expect(app.etat().ui.groupe).toBe('recap')
  })

  it('mobile : le visuel porte la classe de l\'étape (vue-12, vue-21)', () => {
    const v = $('[data-zone="visuel"]')
    app.modifier((e) => { e.etape = 0 })
    expect([v.classList.contains('vue-12'), v.classList.contains('vue-21')]).toEqual([false, false])
    app.modifier((e) => { e.etape = 1; e.marque = cat.vehicules[0].marque })
    expect([v.classList.contains('vue-12'), v.classList.contains('vue-21')]).toEqual([true, false])
    kitEtFinition()
    expect([v.classList.contains('vue-12'), v.classList.contains('vue-21')]).toEqual([false, true])
  })

  it('PDF : la feuille d\'impression reprend le récapitulatif sans ses boutons, avec la mention de prix', () => {
    kitEtFinition()
    const appels = []
    window.print = () => appels.push(document.title)
    app.rendre()
    const bouton = $('[data-sauver="pdf"]')
    expect(bouton.classList.contains('masque')).toBe(false)
    const titre = document.title
    bouton.click()
    expect(appels.length).toBe(1)
    expect(appels[0]).toContain('Kapam')
    window.dispatchEvent(new Event('afterprint'))
    expect(document.title).toBe(titre)
    const f = $('[data-impression]')
    expect(f).toBeTruthy()
    expect(f.parentElement).toBe(document.body)
    expect(f.querySelector('a, button, [data-action]')).toBeNull()
    for (const terme of $$('[data-bloc="recap"] [data-liste="devis"] [data-terme]')) expect(f.textContent).toContain(terme.textContent)
    expect(f.querySelector('[data-terme]')).toBeNull()
    const table = $('[data-bloc="recap"] [data-liste="devis"]')
    expect(f.querySelector('[data-imp="table"]').children.length).toBe(table.children.length)
    expect(f.textContent).toContain('Prix indicatif. Devis personnalisé sous 48h.')
    expect(f.textContent).toContain(euros(R.devis(app.etat(), cat).total))
    expect(f.textContent).toContain('#config=')
    expect(f.textContent).not.toMatch(/panier|commande|caisse/i)
    bouton.click()
    expect($$('[data-impression]').length).toBe(1)
    delete window.print
  })

  it('lexique : premier emploi d\'un terme cliquable, une seule fois, la bulle donne la définition', () => {
    const z = document.createElement('div')
    z.innerHTML = '<h2>Finition Triply</h2><p>Bois Triply et okoumé. Le Triply est massif.</p><p class="masque">PEFC</p><p>Prise CEE, pas « ACCEE ».</p>'
    poserLexique(z)
    expect([...z.querySelectorAll('[data-terme]')].map((x) => x.dataset.terme)).toEqual(['Triply', 'okoumé', 'CEE'])
    expect(z.textContent).toBe('Finition TriplyBois Triply et okoumé. Le Triply est massif.PEFCPrise CEE, pas « ACCEE ».')
    poserLexique(z)
    expect(z.querySelectorAll('[data-terme]').length).toBe(3)
    // dans la page : le bloc « inclus » du kit cite le label PEFC ou un autre terme, selon le kit
    kitEtFinition()
    const terme = $('[data-etape="2.1"] [data-terme]')
    if (!terme) return
    terme.click()
    const bulle = $('[data-zone="bulle"]')
    expect(bulle.classList.contains('ouvert')).toBe(true)
    expect(bulle.textContent).toContain(LEXIQUE[terme.dataset.terme])
    $('[data-action="fermer-bulle"]').click()
    expect(bulle.classList.contains('ouvert')).toBe(false)
  })

  it('3.1 : « Quand pensez-vous avoir le véhicule » seulement pour un devis, modèle choisi mais véhicule pas encore là', () => {
    kitEtFinition()
    app.modifier((e) => { e.montage = 'soi-meme'; e.situation = 'je-sais-lequel' })
    app.allerA(3)
    expect($('[data-bloc="delai"]').classList.contains('masque')).toBe(false)
    expect($('[data-champ="label-mot"]').textContent).toContain('Quelque chose à préciser')
    // Libellés masqués : leur texte passe en texte d'aide du champ ; le visuel du kit s'affiche dans le récapitulatif.
    expect($('#prenom').placeholder).toBe('Prénom')
    expect($('#message').placeholder).toContain('Quelque chose à préciser')
    expect($('[data-zone="contact"] [data-champ="visuel-kit"]')).toBeTruthy()
    const visuel = $('[data-zone="contact"] [data-champ="visuel-kit"] img')
    if (visuel) { expect(visuel.style.objectFit).toBe('cover'); expect(visuel.style.width).toBe('100%'); expect(visuel.style.height).toBe('100%') }
    app.modifier((e) => { e.situation = 'je-lai-deja' })
    expect($('[data-bloc="delai"]').classList.contains('masque')).toBe(true)
  })

  it('nuanciers : gammes et décors lus dans les listes CMS (ordre, statut Retiré, couleur du fichier en complément)', () => {
    const d = document.implementation.createHTMLDocument('')
    const decor = (slug, gamme, ordre, famille, statut = 'Validé') => `<div data-item="decors" data-slug="${slug}" data-nom="Décor ${slug}" data-reference="${slug.toUpperCase()}" data-gamme="${gamme}" data-famille="${famille}" data-cle-3d="${slug.toUpperCase()}" data-ordre="${ordre}" data-statut="${statut}"><img data-champ="visuel" src="https://exemple.test/${slug}.jpg"><div data-champ="couleur"></div></div>`
    d.body.innerHTML = `<div data-cms-donnees>
      <div data-item="nuanciers" data-slug="design" data-nom="Design" data-nuancier="Stratifié" data-supplement="79" data-ordre="2" data-statut="Validé"></div>
      <div data-item="nuanciers" data-slug="basic" data-nom="Basic" data-nuancier="Stratifié" data-supplement="0" data-ordre="1" data-statut="Validé"></div>
      <div data-item="nuanciers" data-slug="velours" data-nom="Velours" data-nuancier="Tissu" data-supplement="100" data-ordre="1" data-statut="Validé"></div>
      <div data-item="nuanciers" data-slug="ancien" data-nom="Ancien" data-nuancier="Tissu" data-ordre="2" data-statut="Retiré"></div>
      ${decor('b2', 'basic', 2, 'Bois')}${decor('d1', 'design', 1, 'Uni')}${decor('b1', 'basic', 1, 'Uni')}${decor('b1', 'basic', 1, 'Uni')}
      ${decor('b3', 'basic', 3, 'Uni', 'Retiré')}${decor('v1', 'velours', 1, 'Uni')}${decor('a1', 'ancien', 1, 'Uni')}
    </div>`
    const brut = lireCatalogue(d)
    expect(brut.gammesNuanciers.length).toBe(4)
    const N = depuisCms(brut)
    expect(N.stratifie.gammes.map((g) => [g.slug, g.prix])).toEqual([['basic', 0], ['design', 79]])
    expect(N.stratifie.decors.map((x) => x.id)).toEqual(['B1', 'B2', 'D1'])       // doublon et « Retiré » écartés, rangés par gamme puis ordre
    expect(N.stratifie.familles).toEqual(['Uni', 'Bois'])
    expect(N.stratifie.decors[0].image).toBe('https://exemple.test/b1.jpg')
    expect(N.literie.gammes.map((g) => g.slug)).toEqual(['velours'])
    expect(N.literie.decors.map((x) => x.id)).toEqual(['V1'])
    completer(N, { stratifie: { decors: [{ id: 'B1', hex: '#aabbcc' }] } })
    expect(N.stratifie.decors[0].hex).toBe('#aabbcc')
    expect(depuisCms({ gammesNuanciers: [], decors: [] })).toBeNull()
  })

  it('nuanciers : décors du fichier, supplément de la gamme, décor dans le récapitulatif', () => {
    cat.nuanciers = nuanciersDe(JSON.parse(readFileSync('3d/nuanciers.json', 'utf8')))
    try {
      kitEtFinition()
      app.modifier((e) => { e.finition = 'best' })
      const N = cat.nuanciers.stratifie, payante = N.gammes.find((g) => g.prix > 0), incluse = N.gammes.find((g) => !g.prix)
      const bloc = () => $$('[data-liste="nuanciers"] .cfg_nuancier')[0]
      const decors = () => [...bloc().querySelectorAll('[data-decor="stratifie"]')]
      expect(decors().length).toBe(N.decors.filter((d) => d.gamme === incluse.slug).length)
      // Point 3 (15/12) : en Best, un stratifié et des housses sont posés d'office, jamais « À choisir » ; le mobilier bicolore n'est pas pris.
      const premier = N.decors.find((d) => d.gamme === incluse.slug)
      expect(app.etat().attributs).toMatchObject({ stratifie: incluse.slug, stratifie_decor: premier.id })
      expect(app.etat().attributs.literie_decor).toBe(R.decorParDefaut(cat, 'literie').id)
      expect(app.etat().attributs.stratifie2_decor ?? '').toBe('')
      expect(app.etat().options['mobilier-bicolore']).toBeFalsy()
      expect(bloc().querySelector('[data-champ="choisi"]').textContent).toContain(premier.nom)
      const avant = R.devis(app.etat(), cat).total
      bloc().querySelector(`[data-nuance="stratifie"][data-valeur="${payante.slug}"]`).click()
      expect(decors().length).toBe(N.decors.filter((d) => d.gamme === payante.slug).length)
      expect(R.devis(app.etat(), cat).total).toBe(avant + payante.prix)
      const d = decors()[0]; d.click()
      expect(app.etat().attributs.stratifie_decor).toBe(d.dataset.valeur)
      expect(bloc().querySelector('[data-champ="choisi"]').textContent).toContain(N.decors.find((x) => x.id === d.dataset.valeur).nom)
      // filtre de famille, puis retour à la gamme incluse : le décor de l'autre gamme est retiré
      const f = bloc().querySelectorAll('[data-famille="stratifie"]')[1]; f.click()
      expect(decors().every((b) => N.decors.find((x) => x.id === b.dataset.valeur).famille === f.dataset.valeur)).toBe(true)
      bloc().querySelector(`[data-nuance="stratifie"][data-valeur="${incluse.slug}"]`).click()
      expect(app.etat().attributs.stratifie_decor).toBe(premier.id)        // celui d'office de la gamme incluse
      expect(R.devis(app.etat(), cat).total).toBe(avant)
      // Retour en Soft : plus de stratifié, les housses gardent leur décor
      app.modifier((e) => { e.finition = 'soft' })
      expect(app.etat().attributs.stratifie_decor ?? '').toBe('')
      expect(app.etat().attributs.literie_decor).toBeTruthy()
    } finally { cat.nuanciers = undefined }
  })

  it('exemples en attente (14/12) ; comparatif des kits et suggestions', () => {
    jusquA21()
    expect($$('[data-liste="exemples"] [data-exemple]').length).toBe(CONFIG.EXEMPLES_ACTIFS ? 3 : 0)
    if (!CONFIG.EXEMPLES_ACTIFS) expect(visible($('[data-liste="exemples"]').parentElement)).toBe(false)

    kitEtFinition()
    const lien = $('[data-action="comparer-kits"]')
    if (visible(lien)) {
      lien.click()
      const boutons = $$('[data-modale="comparatif"] [data-kit-choix]')
      expect(boutons.length).toBeGreaterThan(1)
      const autre = boutons.find((b) => b.dataset.kitChoix !== app.etat().kit)
      autre.click()
      expect(app.etat().kit).toBe(autre.dataset.kitChoix)
    }
    const sugg = $$('[data-liste="suggestions"] [data-option]')
    for (const c of sugg) expect(app.etat().options[c.dataset.option]).toBeFalsy()
    if (sugg.length && app.etat().finition) {
      const slug = sugg[0].dataset.option
      sugg[0].click()
      expect(app.etat().options[slug]).toBe(true)
      expect($$('[data-liste="suggestions"] [data-option]').some((c) => c.dataset.option === slug)).toBe(false)
    }
  })

  it('assistant d’autonomie : durée, équipements conseillés, ajout puis annulation', () => {
    kitEtFinition()
    clic('[data-onglet="autonomie"]')
    const z = $('[data-zone="assistant"]')
    if (!visible(z)) return                                        // aucun équipement conseillé dans cet extrait de catalogue
    expect($$('[data-zone="assistant"] [data-autonomie]').length).toBe(3)
    clic('[data-zone="assistant"] [data-autonomie="moyen"]')
    expect(app.etat().ui.autonomie).toBe('moyen')
    const n = $$('[data-liste="conseils"] li').length
    expect(n).toBeGreaterThan(0)
    const avant = Object.keys(app.etat().options).length
    clic('[data-action="assistant-ajouter"]')
    expect(Object.keys(app.etat().options).length).toBeGreaterThan(avant)
    expect(visible($('[data-assistant="complet"]'))).toBe(true)
    expect($$('[data-liste="conseils"] li').length).toBe(n)       // le gabarit survit aux rendus
    $('[data-toast="action"]').click()
    expect(Object.keys(app.etat().options).length).toBe(avant)
  })

  it('option offerte avec le kit : cochée d’office, à 0 €, non décochable, « Offerte » au récapitulatif', () => {
    const c2 = structuredClone({ ...cat, par: undefined })
    const brut = indexer(c2)
    kitEtFinition()
    const e0 = app.etat()
    const cible = brut.options.find((o) => o.section !== 'services-montage' && !o.finitions.length && !o.plateformes.length && !o.dependDe.length
      && o.montage === 'tous' && R.disponibilite(o, e0, brut).etat === 'ok' && R.num(o.prixTtc) && o.prixTtc > 0)
    cible.offerte = true
    const total0 = R.devis(e0, cat).total
    document.body.innerHTML = PAGE
    app = creerApp({ document, catalogue: brut, etat: { ...R.etatVide(), v: 11 } })
    app.rendre()
    kitEtFinition()
    expect(app.etat().options[cible.slug]).toBe(true)
    const d = R.devis(app.etat(), brut)
    expect(d.total).toBe(total0)
    expect(d.lignes[1]).toMatchObject({ option: cible.slug, montant: 0, offerte: true })
    app.basculerOption(cible.slug)
    expect(app.etat().options[cible.slug]).toBe(true)
    const ligne = $(`[data-liste="sous-groupes"] [data-option="${cible.slug}"]`)
    if (ligne) {
      expect(ligne.classList.contains('inclus')).toBe(true)
      expect(ligne.querySelector('[data-champ="prix"]').textContent).toBe('Offerte')
    }
  })

  it('lien de partage : aller-retour de la configuration, sans les coordonnées', () => {
    kitEtFinition()
    app.modifier((e) => { e.coordonnees = { email: 'x@exemple.fr' }; e.montage = 'atelier' })
    const e = app.etat()
    const lien = app.lienConfig()
    expect(lien).toMatch(/#config=[A-Za-z0-9_-]+$/)
    const o = decoder(lien.slice(lien.indexOf('#')))
    expect(o).toMatchObject({ vehicule: e.vehicule, longueur: e.longueur, kit: e.kit, finition: e.finition, montage: 'atelier' })
    expect(JSON.stringify(o)).not.toContain('exemple.fr')
    const e2 = etatDuLien(coder(e), cat, R.etatVide)
    expect(e2).toMatchObject({ etape: 2, v: 11, kit: e.kit, finition: e.finition, marque: e.marque, ui: { groupe: 'recap' } })
    expect(R.devis(e2, cat).total).toBe(R.devis(e, cat).total)
    expect(etatDuLien('#config=abc', cat, R.etatVide)).toBe(null)
    expect(etatDuLien(coder({ ...e, vehicule: 'inconnu' }), cat, R.etatVide)).toBe(null)
    expect($('[data-bloc="sauvegarde"]').classList.contains('masque')).toBe(false)
    expect($$('[data-bloc="sauvegarde"] [data-sauver]').filter((x) => !x.classList.contains('masque')).map((x) => x.dataset.sauver)).toEqual(['partager', 'email', 'lien'])
  })

  it('récapitulatif : compléter avant garder, réassurance entre les deux, « Recevoir par e-mail » envoie le formulaire', () => {
    jusquA21()
    clic('[data-liste="kits"] [data-kit]'); finitionLibre().click()
    const blocs = $$('[data-groupe="recap"] [data-bloc]').map((b) => b.dataset.bloc).filter((b) => ['recap', 'completer', 'reassurance', 'sauvegarde'].includes(b))
    expect(blocs).toEqual(['recap', 'completer', 'reassurance', 'sauvegarde'])
    const r = $('[data-bloc="reassurance"]')
    expect(r.classList.contains('masque')).toBe(false)
    expect([...r.children].map((x) => (x.lastElementChild ?? x).textContent)).toEqual(CONFIG.REASSURANCE)
    app.rendre()
    expect($$('[data-bloc="reassurance"]').length).toBe(1)
    const email = $('[data-bloc="sauvegarde"] [data-sauver="email"]')
    expect(email.classList.contains('masque')).toBe(false)
    email.click()
    const m = $('[data-modale="sauver"]'), form = $('[data-form="sauver"]'), champ = $('[data-sauver-champ="email"]')
    expect(m.hasAttribute('open')).toBe(true)
    let envois = 0
    form.addEventListener('submit', (ev) => { ev.preventDefault(); envois++ })
    champ.value = 'pas une adresse'
    clic('[data-sauver="envoyer"]')
    expect(envois).toBe(0)
    expect($('[data-sauver="retour"]').textContent).toMatch(/adresse e-mail valide/)
    champ.value = 'essai@exemple.test'
    clic('[data-sauver="envoyer"]')
    expect(envois).toBe(1)
    expect($('[data-sauver-champ="lien"]', form).value).toMatch(/#config=/)
    expect($('[data-sauver-champ="recapitulatif"]').value.length).toBeGreaterThan(10)
    expect(app.etat().coordonnees.email).toBe('essai@exemple.test')
  })

  it('récapitulatif sans les éléments natifs : le script remet l’ordre et crée la réassurance', () => {
    jusquA21()
    clic('[data-liste="kits"] [data-kit]'); finitionLibre().click()
    const sauv = $('[data-bloc="sauvegarde"]')
    $('[data-bloc="reassurance"]').remove(); sauv.after($('[data-bloc="completer"]'))
    app.rendre()
    const blocs = $$('[data-groupe="recap"] [data-bloc]').map((b) => b.dataset.bloc).filter((b) => ['recap', 'completer', 'reassurance', 'sauvegarde'].includes(b))
    expect(blocs).toEqual(['recap', 'completer', 'reassurance', 'sauvegarde'])
    expect([...$('[data-bloc="reassurance"]').children].map((x) => x.textContent)).toEqual(CONFIG.REASSURANCE)
  })

  it('3.1 : un seul bouton d’envoi, celui de la barre, grisé tant que nom, e-mail et consentement manquent', () => {
    jusquA21()
    clic('[data-liste="kits"] [data-kit]'); finitionLibre().click()
    app.remplacer({ ...app.etat(), montage: 'soi-meme', etape: 3 })
    const form = $('#demande-devis'), suiv = $('[data-action="suivant"]'), page = $('.cfg-envoi', form)
    let envois = 0
    form.addEventListener('submit', (ev) => { ev.preventDefault(); envois++ })
    expect(page.classList.contains('masque')).toBe(true)
    expect(suiv.classList.contains('bloque')).toBe(true)
    suiv.click()
    expect(envois).toBe(0)
    const saisir = (coord, val) => { const el = $(`[data-coord="${coord}"]`, form); if (el.type === 'checkbox') el.checked = val; else el.value = val; el.dispatchEvent(new Event('input', { bubbles: true })) }
    saisir('nom', 'Durand'); saisir('email', 'essai@exemple')
    expect(suiv.classList.contains('bloque')).toBe(true)
    saisir('email', 'essai@exemple.test')
    expect(suiv.classList.contains('bloque')).toBe(true)
    saisir('rgpd', true)
    expect(suiv.classList.contains('bloque')).toBe(true)      // prénom et téléphone obligatoires depuis le 22/12 (KAP-057)
    saisir('prenom', 'Claire'); saisir('tel', '06 00 00 00 00')
    expect(suiv.classList.contains('bloque')).toBe(false)
    expect(suiv.title).toBe('')
    suiv.click()
    expect(envois).toBe(1)
    saisir('nom', ' ')
    expect(suiv.classList.contains('bloque')).toBe(true)
  })

  it('tablettes : avant l’ajout, le prix est celui de la version avec charnière (ligne et pack), et l’ajout la coche', () => {
    jusquA21()
    clic('[data-liste="kits"] [data-kit]'); finitionLibre().click()
    const e = app.etat()
    const tablettes = cat.options.filter((o) => R.versionComprise(R.versionsChoix(o, e, cat)) && R.disponibilite(o, e, cat).etat === 'ok' && !e.options[o.slug])
    expect(tablettes.length).toBeGreaterThan(0)
    for (const o of tablettes) {
      const choix = R.versionsChoix(o, e, cat), avec = R.versionComprise(choix)
      const prixDe = (x) => (e.finition === 'best' && R.num(x.prixBest) ? x.prixBest : x.prixTtc)
      expect(prixDe(avec)).toBeGreaterThan(Math.min(...choix.map(prixDe)))
      expect(R.prixOption(o, e, cat)).toBe(prixDe(avec))
      expect(R.affichagePrix(o, e, cat).prefixe).not.toBe('à partir de')
      app.basculerOption(o.slug)
      expect(app.etat().versions[o.slug]).toBe(avec.slug)
      expect(R.prixOption(o, app.etat(), cat)).toBe(prixDe(avec))
      app.basculerOption(o.slug)
    }
  })

  it('barre du bas : à l\u2019arrivée sur l\u2019étape Kit, le prix du kit choisi d\u2019office, jamais « 0 € » ni tiret', () => {
    jusquA21()
    const total = () => $('[data-barre="total"]').textContent
    const e = app.etat()
    expect(e.kit).toBeTruthy()
    expect(e.finition).toBeTruthy()
    expect(total()).not.toBe('—')
    expect(total()).not.toMatch(/^0\s?€/)
    expect(total()).not.toMatch(/^dès/)
    finitionLibre().click()
    expect(total()).not.toMatch(/^0\s?€/)
  })

  it('la loupe ouvre la recherche', () => {
    jusquA21()
    const nav = $('[data-recherche]').closest('.cfg_nav')
    if (nav && $('[data-action="recherche"]')) { clic('[data-action="recherche"]'); expect(nav.classList.contains('cherche')).toBe(true) }
  })

  it('étape Kit : Travel et Soft d\u2019office (point Willy × Thomas du 14/12), Combi sur un Combi, finition remplacée si le kit ne l\u2019a pas', () => {
    jusquA21()
    const e = app.etat(), x = cat.par.vehicules.get(e.vehicule)
    expect(e.kit).toBe(x.kits.includes('travel') ? 'travel' : x.kits[0])
    if (R.prixKit(e, cat, e.kit, 'soft').dispo) expect(e.finition).toBe('soft')
    expect(R.kit(e, cat)).toBeTruthy()
    // un Combi : le kit Combi d'office
    const combi = cat.vehicules.find((v) => v.kits.length === 1 && v.kits[0] === 'combi' && v.statut !== 'retire' && v.statut !== 'a-creer')
    if (combi) {
      const l = (combi.longueurs ?? [])[0]
      app.remplacer({ ...R.etatVide(), v: 11, etape: 2, marque: combi.marque, vehicule: combi.slug, longueur: l?.slug ?? null, ui: { groupe: 'kit' }, packs: {} })
      if (R.longueur(app.etat(), cat)) expect(app.etat().kit).toBe('combi')
    }
  })

  it('packs : une option déplacée dans une autre zone par le CMS sort du pack de son ancienne zone', () => {
    const p = CONFIG.PACKS.find((x) => x.id === 'rangements')
    jusquA21()
    const e0 = app.etat()
    const membres = p.noms.map((n) => cat.options.find((o) => o.slug === n)).filter((o) => o && R.disponibilite(o, e0, cat).etat === 'ok')
    expect(membres.length).toBeGreaterThan(1)
    const deplacee = membres[0], avant = { onglet: deplacee.onglet, zone: deplacee.zone }
    deplacee.onglet = 'Accessoires du kit'; deplacee.zone = 'Colonne'
    try {
      document.body.innerHTML = PAGE
      app = creerApp({ document, catalogue: cat, etat: { ...R.etatVide(), v: 11 } })
      app.rendre()
      jusquA21()
      const bouton = $(`[data-action="basculer-pack"][data-pack="${p.id}"]`)
      expect(bouton).toBeTruthy()
      bouton.click()
      const e = app.etat()
      expect(e.packs[p.id]).toBe(true)
      expect(e.options[deplacee.slug]).toBeFalsy()
      for (const o of membres.slice(1)) expect(e.options[o.slug]).toBe(true)
    } finally { Object.assign(deplacee, avant) }
  })

  it('visuel du kit : masqué sans capture 3D à jour, montré avec la capture de cette configuration', async () => {
    const { signatureCapture } = await import('../src/v11/capture.js')
    jusquA21()
    clic('[data-liste="kits"] [data-kit]'); finitionLibre().click()
    const vis = $$('[data-champ="visuel-kit"]')
    expect(vis.length).toBeGreaterThan(0)
    expect(vis.every((x) => x.classList.contains('masque'))).toBe(true)
    const etat = app.etat()
    localStorage.setItem('kapam.capture.v1', JSON.stringify({ sig: signatureCapture(etat), img: 'data:image/jpeg;base64,AAAA' }))
    document.body.innerHTML = PAGE
    app = creerApp({ document, catalogue: cat, etat }); app.rendre()
    const apres = $$('[data-champ="visuel-kit"]')
    expect(apres.every((x) => !x.classList.contains('masque') && x.hasAttribute('data-k3') && x.querySelector('img'))).toBe(true)
    localStorage.clear()
  })

  it('aucun mot interdit dans les textes rendus', () => {
    kitEtFinition()
    clic('[data-montage="atelier"]')
    expect($('[data-config="v11"]').textContent).not.toMatch(/panier|commande|achat|caisse|acheter/i)
  })
})

describe('navigation du 15/12 : retour nommé, lien au-dessus du titre, historique, en-tête', () => {
  const libPrec = () => $('[data-action="precedent"] .cfg_barre-lib').textContent
  const lienRetour = () => $('.cfg_tete [data-action="retour-etape"]')

  it('la flèche de la barre ouvre la rubrique précédente, puis revient au véhicule ; son libellé dit où elle mène', () => {
    kitEtFinition()
    clic('[data-onglet="accessoires"]')
    expect(libPrec()).toBe('Couleurs')
    expect($('[data-action="precedent"]').getAttribute('aria-label')).toBe('Retour : Couleurs')
    clic('[data-action="precedent"]')
    expect(app.etat().etape).toBe(2)
    expect(app.etat().ui.groupe).toBe('couleurs')
    clic('[data-action="precedent"]')
    expect(app.etat().ui.groupe).toBe('kit')
    expect(libPrec()).toBe('Véhicule')
    clic('[data-action="precedent"]')
    expect(etapes()).toEqual(['1.2'])
    expect(libPrec()).toBe('Marques')
  })

  it('1.1 : pas de bouton retour ni de lien au-dessus du titre', () => {
    expect(visible($('[data-action="precedent"]'))).toBe(false)
    expect(visible(lienRetour())).toBe(false)
  })

  it('lien au-dessus du titre : « Toutes les marques » en 1.2, « Véhicule : … » en 2.1', () => {
    clic('[data-liste="marques"] [data-marque="renault"]')
    expect(visible(lienRetour())).toBe(true)
    expect(lienRetour().textContent).toContain('Toutes les marques')
    clic('.cfg_tete [data-action="retour-etape"]')
    expect(etapes()).toEqual(['1.1'])
    kitEtFinition()
    clic('[data-onglet="autonomie"]')
    expect(lienRetour().textContent).toMatch(/^←Véhicule : Renault /)
    clic('.cfg_tete [data-action="retour-etape"]')
    expect(etapes()).toEqual(['1.2'])
  })

  it('titre de l’étape : {marque} remplacé, comme dans le chapô', () => {
    $('[data-etape="1.2"]').dataset.titreEtape = 'Quel modèle de {marque} ?'
    clic('[data-liste="marques"] [data-marque="renault"]')
    expect($('[data-titre]').textContent).toBe('Quel modèle de Renault ?')
  })

  it('barre : revenu au véhicule, le prix reste ; sans prix, ni tiret ni « 0 € »', () => {
    expect($('[data-barre="total"]').textContent).toBe('')
    expect(visible($('[data-barre="total"]'))).toBe(false)
    kitEtFinition()
    const prix = $('[data-barre="total"]').textContent
    expect(prix).toBeTruthy()
    clic('.cfg_tete [data-action="retour-etape"]')
    expect(etapes()).toEqual(['1.2'])
    expect($('[data-barre="total"]').textContent).toBe(prix)
    expect(visible($('[data-barre="total"]'))).toBe(true)
    expect($('[data-barre="decompo"]').textContent).toBe('Prix indicatif. Devis personnalisé sous 48h.')
  })

  it('« Résumé » devient « Détail du devis » (« Détail » sur téléphone)', () => {
    document.body.innerHTML = PAGE
    for (const x of $$('[data-action="detail"]')) x.textContent = 'Résumé'      // texte du lien sur la page publiée
    app = creerApp({ document, catalogue: cat, etat: { ...R.etatVide(), v: 11 } }); app.rendre()
    const a = $('.cfg_barre [data-action="detail"]') ?? $('[data-action="detail"]')
    expect(a.querySelector('.cfg-lib-long').textContent).toBe('Détail du devis')
    expect(a.querySelector('.cfg-lib-court').textContent).toBe('Détail')
  })

  it('historique : une entrée par étape ; le bouton précédent du navigateur revient à l’étape d’avant', () => {
    const avant = history.length
    kitEtFinition()
    expect(history.state).toEqual({ kapamEtape: 2 })
    expect(history.length).toBeGreaterThan(avant)
    window.dispatchEvent(new PopStateEvent('popstate', { state: { kapamEtape: 1 } }))
    expect(etapes()).toEqual(['1.2'])
    window.dispatchEvent(new PopStateEvent('popstate', { state: { kapamEtape: 2 } }))
    expect(etapes()).toEqual(['2.1'])
  })

  it('en-tête : logo vers l’accueil, trois étapes, « Une question ? » vers le contact ; étape faite cliquable', () => {
    document.body.innerHTML = '<div class="config_header"><div class="container-large"><div>Configurateur</div><a href="/">Quitter le configurateur</a></div></div>' + PAGE
    app = creerApp({ document, catalogue: cat, etat: { ...R.etatVide(), v: 11 } }); app.rendre()
    const h = $('.config_header')
    expect(h.textContent).not.toMatch(/Configurateur|Quitter/)
    expect(h.querySelector('.cfgh_logo').getAttribute('href')).toBe('/')
    expect(h.querySelector('.cfgh_logo').getAttribute('aria-label')).toMatch(/accueil/)
    expect(h.querySelector('.cfgh_aide').getAttribute('href')).toBe('/contact')
    expect(h.querySelector('.cfgh_aide').textContent).toBe('Une question ?')
    const pas = () => [...h.querySelectorAll('[data-pas]')]
    expect(pas().map((b) => b.textContent.replace(/\d/g, ''))).toEqual(['Véhicule', 'Aménagement', 'Coordonnées'])
    expect(pas()[0].getAttribute('aria-current')).toBe('step')
    expect(pas().every((b) => b.disabled)).toBe(true)
    kitEtFinition()
    expect(pas()[1].getAttribute('aria-current')).toBe('step')
    expect(pas()[0].classList.contains('fait')).toBe(true)
    expect(pas()[0].disabled).toBe(false)
    expect(pas()[2].disabled).toBe(true)
    pas()[0].click()
    expect(etapes()).toEqual(['1.2'])
    expect(pas()[1].disabled).toBe(false)      // véhicule choisi : Aménagement se rouvre
    pas()[1].click()
    expect(etapes()).toEqual(['2.1'])
  })
})

describe('retours mobile du 15/12 (14 h)', () => {
  it('« Je ne connais pas ma longueur » : demande de conseil sur la longueur, véhicule repris, ni total ni détail', () => {
    clic('[data-liste="marques"] [data-marque="renault"]')
    clic('[data-action="longueur-inconnue"]')
    expect(app.etat().demande).toBe('longueur')
    expect(app.etat().etape).toBe(3)
    const contact = $('[data-zone="contact"]')
    expect($('[data-champ="titre-contact"]').textContent).toBe('Vérifions la longueur ensemble.')
    expect(contact.textContent).toContain('Conseil (longueur à confirmer)')
    expect(contact.textContent).toContain('Renault · modèle et longueur à confirmer')
    expect(contact.textContent).not.toContain('pas encore de véhicule')
    expect(contact.textContent).not.toContain('non renseignée')
    expect(contact.querySelector('[data-action="detail"]').classList.contains('masque')).toBe(true)
    expect($('[data-champ="label-mot"]').textContent).toContain('ce que vous savez de votre véhicule')
    // Retour : on revient au choix du modèle, la demande est oubliée
    clic('[data-action="precedent"]')
    expect(app.etat().demande).toBe(null)
    expect(etapes()).toEqual(['1.2'])
  })

  it('« Je ne connais pas ma longueur » avec un modèle déjà choisi : « Renault … · longueur à confirmer »', () => {
    clic('[data-liste="marques"] [data-marque="renault"]')
    const x = cat.vehicules.find((v) => v.marque === 'renault' && v.statut !== 'a-creer' && v.statut !== 'retire')
    app.modifier((e) => { e.vehicule = x.slug })
    clic('[data-action="longueur-inconnue"]')
    expect($('[data-zone="contact"]').textContent).toMatch(/Renault .+ · longueur à confirmer/)
  })

  it('devis : la situation non renseignée n\'apparaît plus, le détail reste proposé', () => {
    kitEtFinition()
    app.allerA(3)
    const contact = $('[data-zone="contact"]')
    expect(contact.textContent).toContain('Devis de configuration')
    expect(contact.textContent).not.toContain('non renseignée')
    expect(contact.querySelector('[data-action="detail"]').classList.contains('masque')).toBe(false)
  })

  it('véhicule hors liste : champs au dessin des coordonnées, libellés reliés, barre masquée tant que le formulaire est ouvert', () => {
    const barre = $('[data-zone="barre"]')
    expect(barre.classList.contains('cfg_barre--vide')).toBe(false)
    clic('[data-action="ouvrir-hors-liste"]')
    for (const c of $$('[data-libre]')) {
      expect(c.classList.contains('cfg-champ')).toBe(true)
      expect(c.getAttribute('autocomplete')).toBe('off')
    }
    expect($('[data-libre="annee"]').getAttribute('inputmode')).toBe('numeric')
    expect($('[data-libre="longueur"]').getAttribute('enterkeyhint')).toBe('done')
    expect(barre.classList.contains('cfg_barre--vide')).toBe(true)
    clic('[data-liste="marques"] [data-marque="renault"]')
    expect(barre.classList.contains('cfg_barre--vide')).toBe(false)
  })

  it('« Mon devis » : la ligne « Kapam monte à l\'atelier » a une vignette même sans visuel dans le CMS', async () => {
    const { IMAGE_ATELIER } = await import('../src/config.js')
    kitEtFinition()
    app.modifier((e) => { e.montage = 'atelier' })
    const m = app.etat().resume?.devis?.montage
    expect(m).toBeTruthy()
    expect(m.image).toBe(R.optMontage(cat)?.visuel || IMAGE_ATELIER)
    expect(IMAGE_ATELIER.startsWith('https://')).toBe(true)
  })

  it('viewport-fit=cover posé une seule fois sur la balise viewport', async () => {
    const { couvrirEcran } = await import('../src/v11/main.js')
    document.head.innerHTML = '<meta name="viewport" content="width=device-width, initial-scale=1">'
    couvrirEcran(document); couvrirEcran(document)
    expect($('meta[name="viewport"]').content).toBe('width=device-width, initial-scale=1, viewport-fit=cover')
  })
})

describe('arrivée depuis une fiche kit (21/12)', async () => {
  const { lireIntention, etatDepuisFiche } = await import('../src/v11/depuis-fiche.js')
  const { parametresFiche, estLienConfigurateur } = await import('../src/lien-configurateur.js')
  const trafic = () => cat.vehicules.find((x) => x.kits.includes('travel') && x.longueurs.length > 1)
  const memo = (v, longueur) => (cle) => ({
    'kapam.compat.choix': { m: cat.par.marques.get(v.marque)?.nom, v: v.modele, a: v.millesime ?? '' },
    'kapam.compat.longueur': longueur ? { vehicule: v.slug, longueur } : null,
  })[cle] ?? null
  const demarrer = (e) => { document.body.innerHTML = PAGE; app = creerApp({ document, catalogue: cat, etat: e }); app.rendre() }

  it('lit l’adresse : kit et finition en minuscules, décors avec leur casse, montage contrôlé', () => {
    expect(lireIntention('?kit=travel&finition=best&literie=t_coton_sapin&stratifie=u_H852_W03&montage=atelier'))
      .toEqual({ kit: 'travel', finition: 'best', literie: 't_coton_sapin', stratifie: 'u_H852_W03', montage: 'atelier' })
    expect(lireIntention('?finition=soft')).toBeNull()
    expect(lireIntention('?kit=travel&montage=n-importe').montage).toBeNull()
  })

  it('fiche → adresse : stratifié seulement en Best, pose seulement si cochée', () => {
    const c = { kit: 'travel', finition: 'Soft', tissu: { id: 't_coton_sapin' }, stratifie: { id: 'u_H852_W03' } }
    expect(parametresFiche(c, false).toString()).toBe('kit=travel&finition=soft&literie=t_coton_sapin')
    expect(parametresFiche({ ...c, finition: 'Best' }, true).toString()).toBe('kit=travel&finition=best&literie=t_coton_sapin&stratifie=u_H852_W03&montage=atelier')
  })

  it('liens réécrits : ceux du contenu, pas la navigation ni « Modifier la configuration »', () => {
    document.body.innerHTML = '<nav><a id="n" href="/configurateur">C</a></nav><main><a id="m" href="/configurateur">P</a><a id="d" data-action="modifier" href="/configurateur">M</a><a id="x" href="/configurateur?formule=kit">F</a></main>'
    const b = 'https://kapam.webflow.io/config-kits/travel'
    expect(estLienConfigurateur(document.getElementById('m'), b)).toBe(true)
    expect(estLienConfigurateur(document.getElementById('n'), b)).toBe(false)
    expect(estLienConfigurateur(document.getElementById('d'), b)).toBe(false)
    expect(estLienConfigurateur(document.getElementById('x'), b)).toBe(false)
  })

  it('véhicule et longueur connus sur le site : kit, finition, housses et pose posés, onglet Accessoires', () => {
    const v = trafic(), l = v.longueurs[0].slug
    const it0 = lireIntention('?kit=travel&finition=soft&montage=atelier')
    demarrer(etatDepuisFiche({ ...R.etatVide(), v: 11 }, it0, cat, memo(v, l)))
    const e = app.etat()
    expect([e.vehicule, e.longueur, e.kit, e.finition, e.montage]).toEqual([v.slug, l, 'travel', 'soft', 'atelier'])
    expect(e.ui.groupe).toBe('accessoires')
    expect(e.intention).toBeUndefined()
  })

  it('housses de la fiche : gamme et décor posés ensemble', () => {
    const v = trafic(), l = v.longueurs[0].slug
    const d = cat.nuanciers?.literie?.decors?.at(-1)
    if (!d) return
    demarrer(etatDepuisFiche({ ...R.etatVide(), v: 11 }, lireIntention(`?kit=travel&finition=soft&literie=${d.id}`), cat, memo(v, l)))
    const e = app.etat()
    expect([e.attributs.literie, e.attributs.literie_decor]).toEqual([d.gamme, d.id])
  })

  it('longueur inconnue : le choix du véhicule est demandé, puis la sélection de la fiche est posée', () => {
    const v = trafic()
    demarrer(etatDepuisFiche({ ...R.etatVide(), v: 11 }, lireIntention('?kit=travel&finition=soft&montage=atelier'), cat, memo(v, null)))
    expect(app.etat().etape).toBe(1)
    const b = $$('[data-liste="vehicules"] [data-longueur]').find((x) => x.dataset.vehicule === v.slug)
    b.click()
    clic('[data-action="suivant"]')
    const e = app.etat()
    expect([e.kit, e.finition, e.montage, e.ui.groupe]).toEqual(['travel', 'soft', 'atelier', 'accessoires'])
  })

  it('aucun véhicule connu : on choisit la marque puis le véhicule, la sélection de la fiche suit', () => {
    demarrer(etatDepuisFiche({ ...R.etatVide(), v: 11 }, lireIntention('?kit=travel&finition=soft'), cat, () => null))
    expect(app.etat().etape).toBe(0)
    jusquA21()
    const e = app.etat()
    expect([e.kit, e.finition, e.ui.groupe]).toEqual(['travel', 'soft', 'accessoires'])
  })

  it('configuration enregistrée : même kit, options gardées ; autre kit, repart de zéro', () => {
    const v = trafic(), l = v.longueurs[0].slug
    const base = { ...R.etatVide(), v: 11, marque: v.marque, vehicule: v.slug, longueur: l, kit: 'travel', finition: 'soft', options: { x: true }, etape: 2 }
    expect(etatDepuisFiche(base, lireIntention('?kit=travel'), cat, () => null).options).toEqual({ x: true })
    expect(etatDepuisFiche(base, lireIntention('?kit=mado'), cat, () => null).options).toEqual({})
  })
})
