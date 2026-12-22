/**
 * Vues de la v11 (prototype du 01/12/2026) pour la page Webflow « Configurateur ».
 * La page porte la structure (main[data-config="v11"]) et les gabarits cachés ([data-gabarits="v11"]) ;
 * ce module clone les gabarits, remplit les [data-champ] et pose les états par classes :
 * selectionne, bloque, inclus, ouvert, masque. Aucune mise en forme n'est écrite ici.
 */
import * as R from '../regles.js'
import { euros, eurosOu, pluriel, recapTexte } from '../format.js'
import { creerCapture } from './capture.js'
import { TEXTES, SECTION_SERVICES, SLUG_BICOLORE, TEINTES_FINITION, IMAGE_ATELIER } from '../config.js'
import { slugifier } from '../catalogue.js'
import { coder } from './partage.js'
import {
  ETAPES, GROUPES, SOUS_SECTIONS, SOUS_AUTRES, ONGLET_ID, ONGLET_DE_SECTION, CHOIX_EXCLUSIFS, PACKS,
  FORMULES, ATOUTS_ATELIER, REASSURANCE, LIB_MONTAGE, LIB_MONTAGE_COURT, SYNONYMES,
  EXEMPLES, EXEMPLES_ACTIFS, ICONES_EXEMPLES, KITS_INFO, LIGNES_COMPARATIF, SUGGESTIONS_KIT, AUTONOMIE, RECOMMANDES, COMPOSITION_KIT, INCLUS_COMMUN,
  DEMANDE_LONGUEUR } from './config.js'
import { LEXIQUE, poserLexique } from './lexique.js'
import { imprimerRecap } from './impression.js'
import { idDe as id3d } from './scene3d.js'
import { resumePourListe } from '../devis-liste.js'
import { barrerDedans, libelleRemise } from '../remise.js'
import { construireEntete, PAS, pasDe } from './entete.js'

/* ------------------------------------------------------------ outils DOM --- */

const $ = (sel, r) => (r ? r.querySelector(sel) : null)
const $$ = (sel, r) => (r ? Array.from(r.querySelectorAll(sel)) : [])
const montrer = (el, oui) => { if (el) el.classList.toggle('masque', !oui) }
const vider = (el) => { while (el.firstChild) el.removeChild(el.firstChild) }
const texte = (r, champ, t) => { for (const el of $$(`[data-champ="${champ}"]`, r)) el.textContent = t ?? '' }
/** Prix barré (remise du CMS) au début des éléments [data-champ] déjà remplis ; montant null = pas de prix barré. */
const barrerPrix = (r, champ, montant) => { for (const el of $$(`[data-champ="${champ}"]`, r)) barrerDedans(el, montant ? euros(montant) : null) }
const texteOuRien = (r, champ, t) => { for (const el of $$(`[data-champ="${champ}"]`, r)) { el.textContent = t ?? ''; montrer(el, !!t) } }
const norm = (t) => slugifier(t).replace(/-/g, ' ')
const cle = (o) => o.slug      // les tables de config.js désignent les options par leur slug CMS
const publiable = (o) => o.statut !== 'retire' && o.statut !== 'a-creer' && o.montage !== 'impose'
const somme = (l) => l.reduce((t, x) => t + (R.num(x) ? x : 0), 0)
const anneesLisibles = (m) => String(m || '').trim()
  .replace(/^post-(\d{4})$/i, 'Depuis $1').replace(/^(\d{4})\s*\+$/, 'Depuis $1').replace(/^≤\s*(\d{4})$/, "Jusqu'à $1")

/** États d'un élément cliquable : classes combinées + ARIA (les « boutons » Webflow sont des blocs lien). */
function etatChoix(el, { selectionne = false, bloque = false, inclus = false } = {}) {
  if (!el) return
  for (const x of [el, ...$$(':scope > .cfg_radio', el)]) {
    x.classList.toggle('selectionne', selectionne); x.classList.toggle('bloque', bloque); x.classList.toggle('inclus', inclus)
  }
  if (el.hasAttribute('aria-pressed')) el.setAttribute('aria-pressed', String(selectionne))
  if (el.hasAttribute('aria-checked')) el.setAttribute('aria-checked', String(selectionne || inclus))
  if (bloque || inclus) el.setAttribute('aria-disabled', 'true'); else el.removeAttribute('aria-disabled')
}

/** Envoi par Webflow. Safari 15 n'a pas requestSubmit : form.submit() court-circuitait Webflow et la demande était perdue (KAP-117) ;
 *  on clique alors le bouton d'envoi du formulaire, qui déclenche l'événement « submit ». */
function envoyerFormulaire(form) {
  if (!form) return
  if (form.requestSubmit) { form.requestSubmit(); return }
  const b = form.querySelector('input[type="submit"], button[type="submit"]')
  if (b) b.click(); else form.submit?.()
}

/* ------------------------------------------------------------ application --- */

/**
 * @param {{ document: Document, catalogue: object, etat: object, sauver?: (etat) => void, effacer?: () => void }} o
 */
export function creerApp({ document: doc, catalogue: cat, etat: etat0, sauver = () => {}, effacer = () => {} }) {
  const racine = $('[data-config="v11"]', doc)
  const gabarits = $('[data-gabarits="v11"]', doc)
  const form = $('#demande-devis', doc) ?? $('[data-zone="contact"] form', racine)
  const capture = creerCapture(doc.defaultView)      // image de la configuration prise dans la 3D (Résumé, Coordonnées)
  let exempleChoisi = null                           // { id, sig } : carte d'exemple chargée, tant que rien n'a changé
  const sigExemple = () => JSON.stringify([etat.vehicule, etat.longueur, etat.kit, etat.finition, etat.montage,
    Object.keys(etat.options ?? {}).filter((k) => etat.options[k]).sort(), etat.versions ?? {}, etat.cases ?? {}])
  cat.versionComprise = true   // v11 : la version comprise d'office (charnière des tablettes) fixe le prix avant l'ajout, voir regles.js
  let etat = etat0
  let etapeAffichee = null
  let recherche = ''
  let voletSlug = null
  let resumeOuvert = false       // volet « Résumé » (détail du devis), ouvert depuis la barre
  let minuterieToast = null

  /* ---------------------------------------------------------- gabarits --- */

  const gab = (nom) => {
    const g = $(`[data-gabarit="${nom}"]`, gabarits) ?? $(`[data-gabarit="${nom}"]`, doc)
    if (!g) throw new Error(`Gabarit « ${nom} » introuvable`)
    const c = g.cloneNode(true)
    c.removeAttribute('data-gabarit')
    for (const x of $$('[data-gabarit]', c)) x.remove()
    accessibles(c)
    return c
  }
  /** Les boutons construits dans Webflow sont des blocs lien sans href : on les rend atteignables au clavier. */
  function accessibles(r) {
    // Cartes et boutons Webflow (blocs lien en « # ») : annoncés comme boutons, pas comme liens (KAP-027).
    for (const a of [r, ...$$('a[type="button"][href="#"]', r)]) if (a.matches?.('a[type="button"][href="#"]') && !a.hasAttribute('role')) a.setAttribute('role', 'button')
    for (const a of [r, ...$$('a[type="button"], a:not([href])', r)]) {
      if (a.tagName !== 'A' || a.hasAttribute('href')) continue
      if (!a.hasAttribute('role')) a.setAttribute('role', 'button')
      if (!a.hasAttribute('tabindex')) a.setAttribute('tabindex', '0')
    }
  }
  const remplir = (conteneur, elements) => { if (!conteneur) return; vider(conteneur); for (const el of elements) if (el) conteneur.appendChild(el) }
  const liste = (nom, r = racine) => $(`[data-liste="${nom}"]`, r)

  function image(conteneur, src, alt = '', ajustement = 'cover') {
    if (!conteneur) return
    let img = conteneur.tagName === 'IMG' ? conteneur : $('img', conteneur)
    if (!src) { if (img && img !== conteneur) img.remove(); return }
    if (!img) {
      img = doc.createElement('img')
      Object.assign(img.style, { width: '100%', height: '100%', objectFit: ajustement, display: 'block' })
      // Logo (SVG sans taille propre) : centré dans son cadre, sans le déborder.
      if (ajustement === 'contain') { conteneur.style.position = 'relative'; Object.assign(img.style, { position: 'absolute', inset: '14%', width: '72%', height: '72%' }) }
      conteneur.appendChild(img)
    }
    img.src = src; img.alt = alt; img.loading = 'lazy'; img.decoding = 'async'
  }

  /* ------------------------------------------------------------- données --- */

  const v = () => R.vehicule(etat, cat)
  const nomMarque = (slug) => cat.par.marques.get(slug)?.nom ?? slug ?? ''
  const nomVehicule = (x) => `${nomMarque(x.marque)} ${x.modele}`
  const vehiculesActifs = () => cat.vehicules.filter((x) => x.statut !== 'retire')
  const pret = () => !!(R.kit(etat, cat) && R.finition(etat, cat))
  const dispo = (o) => R.disponibilite(o, etat, cat)
  const parCle = new Map(cat.options.filter(publiable).map((o) => [cle(o), o]))

  /** Place d'une option dans l'étape 2.1 : champs CMS « Onglet » / « Zone » s'ils existent, sinon le nom, sinon la section. */
  const places = new Map()
  function placeDe(o) {
    if (places.has(o.slug)) return places.get(o.slug)
    const parNom = (l) => l.find((x) => x.noms.includes(cle(o)))
    let p
    const g = ONGLET_ID[slugifier(o.onglet)]
    if (o.section === SECTION_SERVICES) p = { g: 'montage' }
    else if (o.finitions.length) p = { g: 'couleurs' }
    else if (g) {
      const l = SOUS_SECTIONS[g]
      const r = l && (l.find((x) => slugifier(x.titre) === slugifier(o.zone)) || parNom(l))
      p = l ? { g, s: (r || SOUS_AUTRES[g]).id } : { g }
    } else {
      for (const [id, l] of Object.entries(SOUS_SECTIONS)) { const r = parNom(l); if (r) { p = { g: id, s: r.id }; break } }
      if (!p) { const repli = ONGLET_DE_SECTION[o.section] || 'accessoires'; p = SOUS_AUTRES[repli] ? { g: repli, s: SOUS_AUTRES[repli].id } : { g: repli } }
    }
    places.set(o.slug, p)
    return p
  }

  /** Options proposables d'un onglet, avec leur disponibilité et leur sous-section. */
  function lignesGroupe(g) {
    const rang = (o) => {
      const l = (SOUS_SECTIONS[g] || []).find((x) => x.id === placeDe(o).s)
      const i = l ? l.noms.indexOf(cle(o)) : -1
      return i < 0 ? 99 : i
    }
    return cat.options
      .filter((o) => publiable(o) && o.section !== SECTION_SERVICES && !o.finitions.length && placeDe(o).g === g)
      .sort((a, b) => rang(a) - rang(b) || (a.ordre ?? 0) - (b.ordre ?? 0))
      .map((o) => ({ o, d: dispo(o), s: placeDe(o).s }))
      .filter((x) => x.d.etat !== 'masque')
  }
  const prise = (x) => etat.options[x.o.slug] && !['bloque', 'masque', 'inclus', 'offerte'].includes(x.d.etat)
  function compteChoisies(items) {
    const pris = items.filter(prise)
    return { n: pris.length, montant: somme(pris.map((x) => R.prixOption(x.o, etat, cat))) }
  }
  const resumeOptions = (items) => { const c = compteChoisies(items); return c.n ? `${pluriel(c.n, 'option')} · + ${euros(c.montant)}` : 'Aucune option' }

  const groupeExclusif = (o) => CHOIX_EXCLUSIFS.find((g) => g.noms.includes(cle(o))) || null
  const optionsDuGroupe = (g) => g.noms.map((n) => parCle.get(n)).filter(Boolean)

  function cocher(slug) {
    const o = cat.par.options.get(slug); if (!o) return
    etat.options[slug] = true
    const choix = R.versionsChoix(o, etat, cat)
    if (choix.length && !choix.some((x) => x.slug === etat.versions[slug])) {
      etat.versions[slug] = (ajoutBinaire(choix)?.defaut ?? choix.slice().sort((a, b) => a.prixTtc - b.prixTtc)[0]).slug
    }
    const cases = R.versionsCases(o, etat, cat)
    if (cases.length && !(etat.cases[slug] ?? []).length) etat.cases[slug] = cases.map((x) => x.slug)
    const g = groupeExclusif(o)
    if (g) for (const x of optionsDuGroupe(g)) if (x.slug !== slug) decocher(x.slug)
  }
  function decocher(slug) { delete etat.options[slug]; delete etat.versions[slug]; delete etat.cases[slug] }

  /* ---------------------------------------------------------------- packs --- */

  function slotsPack(p) {
    // Une option ne compte dans un pack que si sa zone (champs CMS « Onglet » / « Zone ») est celle du pack :
    // une option déplacée dans le CMS sort du pack, sans retoucher PACKS.
    const ok = (o) => o && dispo(o).etat === 'ok' && (!p.sous || placeDe(o).s === p.sous)
    return p.noms.map((n) => {
      if (n.startsWith('#')) {
        const g = CHOIX_EXCLUSIFS.find((x) => x.id === n.slice(1))
        const items = g ? optionsDuGroupe(g).filter(ok) : []
        return items.length ? { items, defaut: items[0] } : null
      }
      const o = parCle.get(n)
      return ok(o) ? { items: [o], defaut: o } : null
    }).filter(Boolean)
  }
  function etatPack(p) {
    const slots = slotsPack(p)
    const remplis = slots.filter((x) => x.items.some((o) => etat.options[o.slug])).length
    return { slots, remplis, total: slots.length, tout: slots.length > 0 && remplis === slots.length }
  }
  const packDeSous = (c) => PACKS.find((p) => p.sous === c) || null
  function basculerPack(id) {
    const p = PACKS.find((x) => x.id === id); if (!p) return
    const e = etatPack(p)
    etat.packs ??= {}
    if (e.tout) { for (const x of e.slots) for (const o of x.items) decocher(o.slug); delete etat.packs[id] }
    else {
      // Un emplacement après l'autre : une exclusion est réévaluée après chaque ajout.
      for (const n of p.noms) {
        const x = slotsPack({ noms: [n], sous: p.sous })[0]
        if (x && !x.items.some((o) => etat.options[o.slug])) cocher(x.defaut.slug)
      }
      etat.packs[id] = true
    }
    rendre()
    toast(e.tout ? `Pack ${p.titre} retiré.` : `Pack ${p.titre} ajouté.`)
  }

  /* ---------------------------------------------------- lignes d'options --- */

  /** Sous-libellé lu par le client : les mentions de travail du CMS (tarifs ST / BT, « selon la finition ») sont retirées. */
  function sousContexte(o) {
    let t = (o.sousLibelle || '').trim()
    if (!t) return ''
    const f = R.finition(etat, cat)
    if (f && /bois brut/i.test(t) && /stratifi/i.test(t)) return `En ${f.nom} : ${f.slug === 'best' ? 'stratifié' : 'bois brut'}`
    if (/^Tarif selon/i.test(t) || /^Kit \S+ uniquement/i.test(t)) return ''
    if (/€ en montage soi-même/i.test(t)) return 'Fourniture à poser vous-même'
    return t.replace(/\s*·\s*ST\s*[\d.,]+\s*€\s*\/\s*BT\s*[\d.,]+\s*€/i, '').replace(/\s*·\s*[\d\s.,]+€\s*sur VW T5[^·]*/i, '')
      .replace(/^Véhicules \S+ uniquement\s*·\s*/i, '').trim()
  }

  function prixLigne(o, d) {
    if (d.etat === 'offerte') return 'Offerte'
    if (d.etat === 'inclus') return 'Compris'
    const a = R.affichagePrix(o, etat, cat)
    if (a.prefixe === 'inclus') return 'Inclus'
    return `${a.prefixe === 'à partir de' ? 'dès' : '+'} ${eurosOu(a.montant)}`
  }
  /** Prix sans remise d'une ligne d'option, pour le barrer ; null sans remise ou sans prix affiché. */
  const avantLigne = (o, d) => (['offerte', 'inclus'].includes(d?.etat) ? null : R.prixOptionAvant(o, etat, cat))

  /** Deux versions « Sans X » / « Avec X » : un seul ajout « + X + 49 € », comme dans le prototype. */
  function ajoutBinaire(choix) {
    if (choix.length !== 2) return null
    const sans = choix.find((x) => /^sans\s/i.test(x.nom)), avec = choix.find((x) => /^avec\s/i.test(x.nom))
    if (!sans || !avec) return null
    const lib = avec.nom.replace(/^avec\s+/i, '')
    // Tablettes : la charnière escamotable est comprise par défaut, on peut la retirer (retour de Thomas du 24/11, prototype v11)
    const defaut = R.versionComprise(choix) ?? sans
    return { sans, avec, defaut, lib: lib.charAt(0).toUpperCase() + lib.slice(1) }
  }

  /* Rubrique Couleurs : phrase d'introduction et renvoi vers Murs et sols (prototype v11). Éléments natifs de la page
     s'ils y sont ([data-champ="chapo-couleurs"], [data-bloc="murs-sols"] hors de la liste) ; sinon le script les crée. */
  const corpsCouleurs = $('[data-groupe="couleurs"] [data-corps]', racine)
  const mursSolsNatif = !!$('[data-bloc="murs-sols"]', corpsCouleurs ?? racine)
  let chapoCouleurs = $('[data-champ="chapo-couleurs"]', corpsCouleurs ?? racine)
  if (!chapoCouleurs && corpsCouleurs) {
    chapoCouleurs = doc.createElement('p'); chapoCouleurs.className = 'cfg_chapo'; chapoCouleurs.dataset.champ = 'chapo-couleurs'
    corpsCouleurs.prepend(chapoCouleurs)
  }
  /** « Inclus : … » : la phrase du prototype, avec les suppléments lus dans les gammes (CMS, sinon fichier). */
  function phraseCouleurs(best) {
    const prix = (cle, slug) => { const g = R.gammesDe(cat, cle).find((x) => x.slug === slug); return g && R.num(g.prix) && g.prix > 0 ? `+ ${euros(g.prix)}` : '' }
    const design = prix('stratifie', 'design-2-3-4'), vercors = prix('literie', 'toile-vercors'), velours = prix('literie', 'velours')
    const tissus = [vercors && `Toile Vercors : ${vercors}`, velours && `velours : ${velours}`].filter(Boolean).join(', ')
    return [
      best ? 'Inclus : stratifié Basic ou Design 1, housses en coton.' : 'Housses en coton incluses.',
      best && design ? `Design 2 à 4 : ${design} par coloris.` : '',
      tissus ? tissus.charAt(0).toUpperCase() + tissus.slice(1) + '.' : '',
    ].filter(Boolean).join(' ')
  }

  /** Vrai quand aucune option « Murs et sols » ne peut être choisie avec la formule en cours. */
  function mursSolsBloques() {
    const os = ['decoration-parois-et-portes', 'decoration-plancher'].map((s) => cat.par.options.get(s)).filter((o) => o && publiable(o))
    return os.length > 0 && os.every((o) => dispo(o).etat === 'bloque')
  }

  /** Fin de la rubrique Couleurs : le décor des murs et des sols se choisit dans Préparation intérieure. */
  function renvoiMursSols() {
    const p = doc.createElement('p'); p.className = 'cfg_sous'; p.dataset.bloc = 'murs-sols'
    const a = doc.createElement('a'); a.className = 'cfg_lien-petit'; a.href = '#'; a.setAttribute('type', 'button')
    a.dataset.allerGroupe = 'preparation'; a.dataset.sous = 'p:decoration'; a.textContent = 'Voir murs et sols ›'
    // KAP-041 : rubrique entièrement réservée à la pose en atelier, pas de lien vers une page « Non disponible ».
    if (mursSolsBloques()) { p.append('Murs et sols\u00a0: avec la pose en atelier.'); return p }
    p.append('Murs et sols\u00a0: dans Préparation intérieure. ', a)
    accessibles(p)
    return p
  }

  function segments(o) {
    const best = etat.finition === 'best'
    const choix = R.versionsChoix(o, etat, cat), cases = R.versionsCases(o, etat, cat)
    const b = cases.length ? null : ajoutBinaire(choix)
    if (b) {
      const prix = (x) => (best && R.num(x.prixBest) ? x.prixBest : R.num(x.prixTtc) ? x.prixTtc : 0)
      const ecart = prix(b.avec) - prix(b.sans), pris = etat.versions[o.slug] === b.avec.slug
      const c = gab('ajout-variante'); c.dataset.ajout = b.avec.slug
      for (const l of $$('[data-champ="libelle"]', c)) l.textContent = b.lib
      texteOuRien(c, 'ecart', ecart > 0 ? `+ ${euros(ecart)}` : '')
      const ajouter = $('[data-champ="ajouter"]', c), retirer = $('[data-champ="retirer"]', c)
      if (ajouter) { ajouter.dataset.version = b.avec.slug; ajouter.setAttribute('aria-label', `Ajouter : ${b.lib}`) }
      if (retirer) {
        retirer.dataset.version = b.sans.slug; retirer.setAttribute('aria-label', `Retirer : ${b.lib}`)
        retirer.textContent = b.defaut === b.avec && ecart > 0 ? `Retirer (− ${euros(ecart)})` : 'Retirer'
      }
      montrer(ajouter, !pris); montrer($('[data-champ="ajoute"]', c), pris); montrer(retirer, pris)
      return [c]
    }
    const un = (x, attr, prix, sel) => {
      const b = gab('segment')
      b.dataset[attr] = x.slug
      texte(b, 'libelle', x.nom); texteOuRien(b, 'ecart', prix)
      etatChoix(b, { selectionne: sel })
      return b
    }
    return [
      ...choix.map((x) => un(x, 'version', euros(best && R.num(x.prixBest) ? x.prixBest : x.prixTtc), etat.versions[o.slug] === x.slug)),
      ...cases.map((x) => un(x, 'case', `+ ${euros(x.prixTtc)}`, (etat.cases[o.slug] ?? []).includes(x.slug))),
    ]
  }

  function ligneOption(o, d = dispo(o)) {
    const c = gab('ligne-option')
    c.dataset.option = o.slug
    c.dataset.nom = norm(`${o.nom} ${o.sousLibelle ?? ''}`)
    const selectionne = !!etat.options[o.slug] && d.etat === 'ok'
    const bloque = d.etat === 'bloque', inclus = d.etat === 'inclus' || d.etat === 'offerte'
    texte(c, 'titre', o.nom); texteOuRien(c, 'sous', inclus ? d.motif : sousContexte(o))
    texteOuRien(c, 'prix', prixLigne(o, d)); barrerPrix(c, 'prix', avantLigne(o, d))
    const photo = $('[data-champ="photo"]', c); image(photo, o.visuel, ''); montrer(photo, !!o.visuel)
    const teaser = bloque && (d.raison === 'atelier' || d.raison === 'finition')
    montrer($('[data-champ="marque"]', c), teaser)
    if (teaser) {
      texte(c, 'badge', d.raison === 'atelier' ? 'Avec la pose atelier' : `En finition ${o.finitions.map((f) => cat.par.finitions.get(f)?.nom ?? f).join(' ou ')}`)
      const lien = $('[data-champ="lien-formule"]', c)
      if (lien) { lien.dataset.allerGroupe = d.raison === 'atelier' ? 'montage' : 'kit'; lien.textContent = d.raison === 'atelier' ? 'Voir la formule ›' : 'Voir les finitions ›' }
    }
    texteOuRien(c, 'alerte', bloque && !teaser ? d.motif : '')
    etatChoix($('[data-champ="case"]', c), { selectionne, bloque, inclus })
    c.classList.toggle('selectionne', selectionne); c.classList.toggle('bloque', bloque); c.classList.toggle('inclus', inclus)
    const suite = $('[data-champ="suite"]', c)
    const segs = selectionne ? segments(o) : []
    montrer(suite, segs.length > 0)
    if (segs.length) { texteOuRien(c, 'libelle-suite', 'ajout' in segs[0].dataset ? '' : o.titreVersions || 'Version'); remplir(liste('segments', c), segs) }
    $('[data-action="volet"]', c)?.setAttribute('aria-expanded', String(voletSlug === o.slug))
    return c
  }

  /** Choix de modèle : une case « ajouter un frigo », puis les modèles côte à côte. */
  function choixModele(g, membres) {
    const c = gab('choix-modele')
    const pris = membres.find((x) => etat.options[x.o.slug]) || null
    const ref = membres[0], pRef = R.prixOption(ref.o, etat, cat)
    c.dataset.nom = norm(membres.map((x) => `${x.o.nom} ${x.o.sousLibelle ?? ''}`).join(' ') + ' ' + g.titre)
    const tete = $('[data-action="basculer-choix"]', c)
    if (tete) tete.dataset.exclusif = g.id
    texte(c, 'titre', g.titre); texte(c, 'sous', g.sous || 'Un seul modèle au choix')
    texte(c, 'prix', pris ? prixLigne(pris.o, pris.d) : `dès ${euros(Math.min(...membres.map((x) => R.prixOption(x.o, etat, cat)).filter(R.num)))}`)
    barrerPrix(c, 'prix', pris ? avantLigne(pris.o, pris.d) : null)
    etatChoix($('[data-champ="case"]', c), { selectionne: !!pris })
    c.classList.toggle('selectionne', !!pris)
    remplir(liste('modeles', c), membres.map((x) => {
      const m = gab('modele'), o = x.o, p = R.prixOption(o, etat, cat)
      m.dataset.modele = o.slug
      texte(m, 'nom', o.nom); texteOuRien(m, 'desc', sousContexte(o))
      texteOuRien(m, 'reco', g.reco === cle(o) ? 'Recommandé' : '')
      texte(m, 'prix', x === ref || !R.num(p) || !R.num(pRef) ? eurosOu(p) : p === pRef ? 'Même prix' : `${p > pRef ? '+' : '−'} ${euros(Math.abs(p - pRef))}`)
      const photo = $('[data-champ="photo"]', m); image(photo, o.visuel, '')
      const info = $('[data-action="volet"]', m); if (info) info.dataset.option = o.slug
      etatChoix(m, { selectionne: !!etat.options[o.slug] })
      return m
    }))
    if (pris) {
      const suite = $('[data-champ="suite"]', ligneOption(pris.o, pris.d))
      if (suite && !suite.classList.contains('masque')) { suite.dataset.option = pris.o.slug; c.appendChild(suite) }
    }
    return c
  }

  function rendreLignes(items) {
    const vus = new Set(), out = []
    for (const x of items) {
      const g = groupeExclusif(x.o)
      const membres = g ? items.filter((y) => groupeExclusif(y.o) === g && y.d.etat === 'ok') : []
      if (!g || membres.length < 2 || x.d.etat !== 'ok') { out.push(ligneOption(x.o, x.d)); continue }
      if (vus.has(g.id)) continue
      vus.add(g.id)
      out.push(choixModele(g, membres.slice().sort((a, b) => g.noms.indexOf(cle(a.o)) - g.noms.indexOf(cle(b.o)))))
    }
    return out
  }

  /** Corps d'une sous-section : le pack et ses options, les autres options, puis les indisponibles. */
  function corpsRubrique(cleSous, items) {
    const p = packDeSous(cleSous)
    const teaser = (x) => x.d.etat === 'bloque' && (x.d.raison === 'atelier' || x.d.raison === 'finition')
    const montrees = items.filter((x) => x.d.etat !== 'bloque' || teaser(x))
    const cachees = items.filter((x) => x.d.etat === 'bloque' && !teaser(x))
    const e = p ? etatPack(p) : null
    const avecPack = !!e && e.total >= 2
    const membres = new Set(avecPack ? e.slots.flatMap((x) => x.items.map((o) => o.slug)) : [])
    const dans = montrees.filter((x) => membres.has(x.o.slug)), hors = montrees.filter((x) => !membres.has(x.o.slug))
    const out = []
    if (avecPack) {
      const bloc = gab('pack')
      const tete = $('[data-action="basculer-pack"]', bloc); if (tete) tete.dataset.pack = p.id
      const pris = e.slots.flatMap((x) => x.items).filter((o) => etat.options[o.slug])
      const base = pris.length ? pris : e.slots.map((x) => x.defaut)
      texte(bloc, 'titre', `Pack ${p.titre}`); texteOuRien(bloc, 'accroche', p.accroche)
      texteOuRien(bloc, 'compte', e.remplis && !e.tout ? `${e.remplis} sur ${e.total}` : '')
      texte(bloc, 'prix', eurosOu(somme(base.map((o) => R.prixOption(o, etat, cat)))))
      const cc = $('[data-champ="case"]', bloc)
      etatChoix(cc, { selectionne: e.tout })
      if (cc && !e.tout && e.remplis) cc.setAttribute('aria-checked', 'mixed')
      bloc.classList.toggle('selectionne', e.tout)
      remplir(liste('lignes', bloc), rendreLignes(dans))
      out.push(bloc)
      if (hors.length) { const t = gab('note'); t.textContent = p.hors || 'Aussi dans cette zone'; out.push(t) }
    }
    out.push(...rendreLignes(hors))
    if (cachees.length) {
      const det = gab('indispo'), n = cachees.length
      texte(det, 'resume', `${n} option${n > 1 ? 's' : ''} non disponible${n > 1 ? 's' : ''} avec votre configuration`)
      remplir(liste('lignes', det), cachees.map((x) => { const l = gab('ligne-indispo'); texte(l, 'nom', x.o.nom); texte(l, 'pourquoi', x.d.motif); return l }))
      out.push(det)
    }
    return out
  }

  function texteCompte(items, cleSous) {
    const c = compteChoisies(items), p = packDeSous(cleSous)
    const n = `${c.n} choisie${c.n > 1 ? 's' : ''}`
    if (p && etatPack(p).tout) return `Pack · ${n} · + ${euros(c.montant)}`
    const libres = items.filter((x) => x.d.etat !== 'bloque').length
    if (!c.n && !libres && items.length) return items.every((x) => x.d.raison === 'atelier') ? 'Avec la pose atelier' : 'Non disponible'
    return c.n ? `${n} · + ${euros(c.montant)}` : pluriel(libres, 'option')
  }

  function sousSections(g, items) {
    const rubriques = SOUS_SECTIONS[g].concat([SOUS_AUTRES[g]]).filter((r) => items.some((x) => x.s === r.id))
    return rubriques.map((r) => {
      const its = items.filter((x) => x.s === r.id)
      const c = gab('sous-groupe'), ouvert = etat.ui.sous === r.id
      c.dataset.sous = r.id
      const tete = $('[data-action="basculer-sous"]', c)
      if (tete) { tete.dataset.cle = r.id; tete.setAttribute('aria-expanded', String(ouvert)) }
      texte(c, 'titre', r.titre); texte(c, 'compte', texteCompte(its, r.id))
      $('.cfg_chevron', c)?.classList.toggle('ouvert', ouvert)
      montrer($('[data-corps]', c), ouvert)
      remplir(liste('lignes', c), corpsRubrique(r.id, its))
      return c
    })
  }

  /* --------------------------------------------------------------- étapes --- */

  function rendreEtapes() {
    const i = etat.etape, e = ETAPES[i]
    for (const s of $$('[data-etape]', racine)) montrer(s, s.dataset.etape === e || (i === 4 && s.dataset.etape === '3.1'))
    for (const s of $$('[data-vue]', racine)) montrer(s, s.dataset.vue === e)
    montrer($('[data-zone="parcours"]', racine), i < 3)
    montrer($('[data-zone="contact"]', racine), i >= 3)
    // Mobile : le visuel passe sous le panneau en 1.1, disparaît en 1.2, revient en tête en 2.1 (styles des classes combinées dans Webflow).
    const visuel = $('[data-zone="visuel"]', racine)
    visuel?.classList.toggle('vue-12', i === 1); visuel?.classList.toggle('vue-21', i === 2)
    const etape = $(`[data-etape="${e}"]`, racine)
    const titre = $('[data-titre]', racine), chapo = $('[data-chapo]', racine)
    if (titre && etape?.dataset.titreEtape) { titre.textContent = etape.dataset.titreEtape.replace('{marque}', nomMarque(etat.marque)); titre.classList.toggle('compact', i === 2) }
    if (chapo && etape?.dataset.chapoEtape) chapo.textContent = etape.dataset.chapoEtape.replace('{marque}', nomMarque(etat.marque))
    montrer($('[data-action="recommencer"]', racine), i === 2)
    // Lien de retour au-dessus du titre (piste 2A du 15/12) : il dit où il ramène.
    const cible = etapePrecedente()
    for (const l of liensRetour) {
      montrer(l, cible !== null)
      const t = $('[data-champ="retour-etape"]', l); if (t && cible !== null) t.textContent = libelleEtape(cible, i)
    }
  }

  function rendre11() {
    for (const b of $$('[data-situation]', racine)) etatChoix(b, { selectionne: etat.situation === b.dataset.situation })
    const actifs = vehiculesActifs()
    remplir(liste('marques'), cat.marques.filter((m) => actifs.some((x) => x.marque === m.slug)).map((m) => {
      const c = gab('marque'), n = actifs.filter((x) => x.marque === m.slug).length
      c.dataset.marque = m.slug
      texte(c, 'nom', m.nom); texte(c, 'nombre', pluriel(n, 'modèle'))
      visuelTuile(c, { photo: photoMarque(m.slug), logo: m.logo, nom: m.nom })
      etatChoix(c, { selectionne: etat.marque === m.slug })
      return c
    }))
    // Tuile « Mon véhicule n'est pas dans la liste » : ouvre le formulaire du panneau (bloc hors-liste), s'il est sur la page.
    const blocLibre = $('[data-bloc="hors-liste"]', racine)
    if (blocLibre && liste('marques')) {
      const t = gab('marque')
      t.dataset.action = 'ouvrir-hors-liste'
      texte(t, 'nom', "Mon véhicule n'est pas dans la liste"); texte(t, 'nombre', 'On étudie votre véhicule')
      const logo = $('[data-champ="logo"]', t); if (logo) logo.textContent = '?'
      montrer($('[data-champ="badge"]', t), false)
      etatChoix(t, { selectionne: !!etat.horsListe })
      liste('marques').append(t)
    }
    montrer(blocLibre, !!etat.horsListe)
    if (blocLibre && etat.horsListe) {
      const l = etat.vehiculeLibre ?? {}
      for (const c of $$('[data-libre]', blocLibre)) if (c.value !== (l[c.dataset.libre] ?? '')) c.value = l[c.dataset.libre] ?? ''
      majLibre()
    }
    // « Pas encore de modèle » : véhicules marqués « Recommandé » dans le CMS, et demande de conseil.
    const pasEncore = etat.situation === 'pas-encore'
    const recos = pasEncore ? actifs.filter((x) => x.recommande && x.statut !== 'a-creer') : []
    montrer($('[data-bloc="recommandes"]', racine), recos.length > 0)
    if (liste('recommandes')) remplir(liste('recommandes'), recos.map((x) => {
      const c = gab('marque')
      c.dataset.reco = x.slug
      texte(c, 'nom', nomVehicule(x)); texte(c, 'nombre', RECOMMANDES[x.slug] ?? kitsDe(x))
      visuelTuile(c, { photo: x.photo, logo: cat.par.marques.get(x.marque)?.logo, nom: nomVehicule(x) })
      return c
    }))
    const conseil = $('[data-bloc="conseil"]', racine)
    montrer(conseil, pasEncore)
    for (const a of $$('[data-lien]', conseil ?? racine)) montrer(a, !/^#?$/.test(a.getAttribute('href') ?? ''))   // lien pas encore posé dans le Designer
  }

  /** Bouton « Demander l'étude de mon véhicule » : actif dès que la marque et le modèle sont saisis. */
  function majLibre() {
    const l = etat.vehiculeLibre ?? {}, b = $('[data-action="demande-sur-mesure"]', racine)
    if (b) etatChoix(b, { bloque: !(l.marque?.trim() && l.modele?.trim()) })
  }

  // Tuile marque : photo d'un véhicule de la marque dans le visuel, logo en pastille par-dessus.
  // Sans photo (ou sans pastille dans le gabarit), le logo reste seul au centre du visuel.
  function visuelTuile(c, { photo, logo, nom }) {
    const visuel = $('[data-champ="logo"]', c), badge = $('[data-champ="badge"]', c)
    const pastille = !!(photo && logo && badge)
    montrer(badge, pastille)
    if (pastille) {
      const i = doc.createElement('img')
      Object.assign(i.style, { width: '4rem', height: '1rem', objectFit: 'contain', display: 'block' })
      i.src = logo; i.alt = ''; i.loading = 'lazy'; i.decoding = 'async'
      badge.replaceChildren(i)
    }
    if (photo) image(visuel, photo, nom, 'cover')
    else if (logo) image(visuel, logo, nom, 'contain')
    else if (visuel) visuel.textContent = nom
  }

  function photoMarque(slug) {
    const rang = (x) => (x.recommande ? 0 : /\+|post|202[4-9]/.test(x.millesime || '') ? 1 : 2)
    return vehiculesActifs().filter((x) => x.marque === slug && x.photo).sort((a, b) => rang(a) - rang(b))[0]?.photo ?? null
  }
  const kitsDe = (x) => (x.kits.length
    ? `${x.kits.length > 1 ? 'Kits compatibles' : 'Kit compatible'} : ${x.kits.map((k) => cat.par.kits.get(k)?.nom ?? k).join(', ')}` : '')
  const libLongueur = (x, l) => (x.longueurs.length === 1 && l.gabarit === 'sans-objet' ? 'Choisir' : l.etiquette)

  function rendre12() {
    const modeles = vehiculesActifs().filter((x) => x.marque === etat.marque)
    const actif = modeles.find((x) => x.slug === etat.vehicule) || null
    remplir(liste('vehicules'), modeles.map((x) => {
      const c = gab('vehicule'), aCreer = x.statut === 'a-creer', estActif = actif === x
      c.dataset.apercu = x.slug
      texte(c, 'nom', x.modele); texteOuRien(c, 'annees', /non trac/i.test(x.millesime || '') ? '' : anneesLisibles(x.millesime))
      image($('[data-champ="photo"]', c), x.photo, '')
      c.classList.toggle('selectionne', !!estActif); c.classList.toggle('bloque', aCreer)
      const zone = liste('longueurs', c)
      if (aCreer) { if (zone) zone.textContent = 'Bientôt disponible' }
      else remplir(zone, x.longueurs.map((l) => {
        const b = gab('longueur')
        b.dataset.vehicule = x.slug; b.dataset.longueur = l.slug
        b.textContent = libLongueur(x, l)
        etatChoix(b, { selectionne: !!estActif && etat.longueur === l.slug })
        return b
      }))
      return c
    }))
    const l = R.longueur(etat, cat)
    image($('[data-apercu="image"]', racine), actif?.photo ?? photoMarque(etat.marque), actif ? nomVehicule(actif) : nomMarque(etat.marque))
    const ap = (k, t) => { const el = $(`[data-apercu="${k}"]`, racine); if (el) el.textContent = t ?? '' }
    ap('label', actif ? [nomVehicule(actif), /non trac/i.test(actif.millesime || '') ? '' : anneesLisibles(actif.millesime)].filter(Boolean).join(' · ') : nomMarque(etat.marque))
    ap('titre', !actif ? 'Choisissez votre modèle et sa longueur' : l ? (actif.longueurs.length === 1 ? 'Version unique' : `Longueur ${l.etiquette}`) : 'Choisissez la longueur')
    ap('kits', actif ? kitsDe(actif) : '')
  }

  function rendre21(d) {
    const x = v()
    if (!x) return
    const k = R.kit(etat, cat), f = R.finition(etat, cat), ok = pret()
    const grille = R.grilleKit(etat, cat)

    /* 1 · Kit et finition */
    const gKit = $('[data-groupe="kit"]', racine)
    const kitsVehicule = x.kits.map((s) => cat.par.kits.get(s)).filter((kk) => kk && kk.statut !== 'retire')
    if (exempleChoisi && exempleChoisi.sig == null) exempleChoisi.sig = sigExemple()      // premier rendu après le chargement : état nettoyé
    else if (exempleChoisi && exempleChoisi.sig !== sigExemple()) exempleChoisi = null
    remplir(liste('exemples', gKit), (EXEMPLES_ACTIFS ? EXEMPLES : []).map((ex) => {
      const c = gab('exemple'), a = apercuExemple(ex, x)
      if (!a.kit) return null
      c.dataset.exemple = ex.id; c.title = ex.sous
      const choisi = exempleChoisi?.id === ex.id
      c.classList.toggle('selectionne', choisi); c.setAttribute('aria-pressed', String(choisi))
      const ico = $('[data-champ="icone"]', c)
      if (ico) ico.innerHTML = `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONES_EXEMPLES[ex.id] ?? ''}</svg>`
      texte(c, 'titre', ex.titre)
      texte(c, 'detail', `${R.nomKit(cat.par.kits.get(a.kit), etat, cat)} + ${pluriel(a.n, 'option')}`)
      texte(c, 'prix', a.incomplet || !R.num(a.total) ? TEXTES.prixACompleter : euros(Math.round(a.total)))
      return c
    }))
    montrer(liste('exemples', gKit)?.parentElement, !!liste('exemples', gKit)?.children.length)
    montrer($('[data-action="comparer-kits"]', gKit), kitsVehicule.filter((kk) => KITS_INFO[kk.slug]).length > 1)
    // « Ce qui est inclus dans le kit » : repliable natif, rempli pour le kit choisi.
    const inclus = $('[data-bloc="inclus"]', gKit), compo = k && COMPOSITION_KIT[k.slug]
    montrer(inclus, !!compo)
    if (inclus && compo) {
      texte(inclus, 'inclus-titre', `Ce qui est inclus dans le ${/^kit/i.test(k.nom) ? k.nom : 'Kit ' + k.nom}`)
      remplir(liste('inclus', inclus), [...compo, ...INCLUS_COMMUN].map((t) => { const l = gab('inclus-ligne'); l.textContent = t; return l }))
    }
    for (const t of $$('[data-titre-kits]', gKit)) t.textContent = t.dataset.titreKits.replace('{vehicule}', nomVehicule(x))
    remplir(liste('kits', gKit), x.kits.map((s) => cat.par.kits.get(s)).filter((kk) => kk && kk.statut !== 'retire').map((kk) => {
      const c = gab('kit'), md = R.prixKitMiniDetail(etat, cat, kk.slug), mini = md.prix
      c.dataset.kit = kk.slug
      texte(c, 'nom', R.nomKit(kk, etat, cat)); texteOuRien(c, 'sous', cat.par.groupes.get(x.groupe)?.sousLibelleKits || kk.sousLibelle)
      texte(c, 'prix', grille && R.num(mini) ? `dès ${euros(mini)}` : TEXTES.prixACompleter)
      barrerPrix(c, 'prix', grille && R.num(mini) ? md.avant : null)
      const photo = $('[data-champ="photo"]', c); image(photo, kk.visuel, ''); montrer(photo, !!kk.visuel)
      etatChoix(c, { selectionne: etat.kit === kk.slug })
      return c
    }))
    remplir(liste('finitions', gKit), cat.finitions.filter((ff) => ff.statut !== 'retire').map((ff) => {
      const c = gab('finition'), pk = k ? R.prixKit(etat, cat, k.slug, ff.slug) : null
      c.dataset.finition = ff.slug
      texte(c, 'nom', ff.nom); texteOuRien(c, 'sous', ff.sousLibelle)
      texte(c, 'prix', pk ? (pk.aCompleter ? TEXTES.prixACompleter : pk.dispo ? `${euros(pk.prix)} TTC` : 'non proposée avec ce kit') : (grille ? 'selon le kit' : TEXTES.prixACompleter))
      barrerPrix(c, 'prix', pk?.dispo ? pk.avant : null)
      const photo = $('[data-champ="photo"]', c)
      if (ff.texture) image(photo, ff.texture, ''); else if (photo) photo.style.backgroundColor = ff.teinte ?? TEINTES_FINITION[ff.slug] ?? ''
      etatChoix(c, { selectionne: etat.finition === ff.slug, bloque: !!pk && !pk.dispo })
      return c
    }))
    rendreAgencement(gKit, k, f)

    /* 2 · Couleurs et tissus */
    const liees = ok ? cat.options.filter((o) => publiable(o) && o.finitions.length && o.montage !== 'inclus')
      .map((o) => ({ o, d: dispo(o) })).filter((y) => y.d.etat !== 'masque') : []
    const best = etat.finition === 'best'
    const nuanciers = []
    if (ok) {
      nuanciers.push(...liees.map((y) => ligneOption(y.o, y.d)))
      if (best) nuanciers.push(nuancier('stratifie', etat.options[SLUG_BICOLORE] ? 'Stratifié principal' : 'Mobilier · stratifié'))
      else { const n = gab('note'); n.textContent = `En ${f.nom}, les coloris de stratifié ne sont pas proposés : ils existent en finition Best.`; nuanciers.push(n) }
      if (best && etat.options[SLUG_BICOLORE]) nuanciers.push(nuancier('stratifie2', 'Deuxième stratifié'))
      nuanciers.push(nuancier('literie', 'Housses de literie'))
      if (!mursSolsNatif) nuanciers.push(renvoiMursSols())
    }
    if (chapoCouleurs) { chapoCouleurs.textContent = ok ? phraseCouleurs(best) : ''; montrer(chapoCouleurs, ok) }
    remplir(liste('nuanciers'), nuanciers)

    /* 3, 4, 5 · Accessoires, préparation, autonomie */
    const items = {}
    for (const g of ['accessoires', 'preparation', 'autonomie']) {
      items[g] = ok ? lignesGroupe(g) : []
      const sec = $(`[data-groupe="${g}"]`, racine)
      remplir(liste('sous-groupes', sec), sousSections(g, items[g]))
    }
    const sugg = ok ? (SUGGESTIONS_KIT[k.slug] ?? []).map(optionParNom).filter((o) => o && publiable(o) && !etat.options[o.slug])
      .map((o) => ({ o, d: dispo(o) })).filter((y) => y.d.etat === 'ok') : []
    montrer($('[data-bloc="suggestions"]', racine), sugg.length > 0)
    for (const t of $$('[data-titre-suggestions]', racine)) t.textContent = ok ? t.dataset.titreSuggestions.replace('{kit}', R.nomKit(k, etat, cat)) : ''
    remplir(liste('suggestions'), sugg.map(({ o, d: dd }) => {
      const c = gab('suggestion')
      c.dataset.option = o.slug
      texte(c, 'nom', o.nom); texte(c, 'prix', prixLigne(o, dd)); barrerPrix(c, 'prix', avantLigne(o, dd))
      const photo = $('[data-champ="photo"]', c); image(photo, o.visuel, '')
      return c
    }))
    rendreAssistant(ok)

    /* 6 · Montage */
    remplir(liste('formules'), ok ? blocMontage() : [])

    /* 7 · Récapitulatif */
    items.recap = ok ? lignesGroupe('recap') : []
    for (const l of $$('[data-liste="devis"]', racine)) { const resume = !!l.closest('[data-zone="resume"]'); remplir(l, tableDevis(d, { sousTotaux: resume, total: !resume })) }
    // Garder sa configuration : partage, e-mail (formulaire Webflow de la fenêtre « sauver »), lien, PDF.
    montrer($('[data-bloc="sauvegarde"]', racine), ok)
    const sauvables = { lien: true, partager: true, pdf: typeof doc.defaultView?.print === 'function', email: !!$('[data-form="sauver"]', modale('sauver') ?? doc.createElement('div')) }
    for (const b of $$('[data-bloc="sauvegarde"] [data-sauver]', racine)) montrer(b, !!sauvables[b.dataset.sauver])
    ordreRecap(ok)
    montrer($('[data-bloc="completer"]', racine), items.recap.length > 0)
    remplir(liste('completer'), items.recap.map(({ o, d: dd }) => {
      const c = gab('carte-plus'), sel = !!etat.options[o.slug] && dd.etat === 'ok'
      c.dataset.nom = norm(`${o.nom} ${o.sousLibelle ?? ''}`)
      const act = $('[data-champ="act"]', c)
      if (act) { act.dataset.option = o.slug; etatChoix(act, { selectionne: sel, bloque: dd.etat === 'bloque' }) }
      texte(c, 'nom', o.nom); texte(c, 'prix', prixLigne(o, dd)); barrerPrix(c, 'prix', avantLigne(o, dd)); texte(c, 'plus', sel ? '✓' : '+')
      $('[data-champ="plus"]', c)?.classList.toggle('selectionne', sel)
      image($('[data-champ="photo"]', c), o.visuel, '')
      const info = $('[data-action="volet"]', c); if (info) info.dataset.option = o.slug
      c.classList.toggle('selectionne', sel)
      return c
    }))

    /* Onglets et rubriques */
    const nuances = ['stratifie', 'literie'].filter((cle) => etat.attributs[cle])
      .map((cle) => R.decorChoisi(etat, cat, cle)?.nom ?? R.gammesDe(cat, cle).find((g) => g.slug === etat.attributs[cle])?.nom).filter(Boolean).join(' · ')
    const infos = {
      kit: { actif: true, resume: ok ? `${R.nomKit(k, etat, cat)} · ${f.nom}` : 'À choisir' },
      couleurs: { actif: ok, n: liees.filter(prise).length, resume: ok ? nuances || 'Facultatif' : '' },
      accessoires: { actif: ok, n: compteChoisies(items.accessoires).n, resume: ok ? resumeOptions(items.accessoires) : '' },
      preparation: { actif: ok, n: compteChoisies(items.preparation).n, resume: ok ? resumeOptions(items.preparation) : '' },
      autonomie: { actif: ok, n: compteChoisies(items.autonomie).n, resume: ok ? resumeOptions(items.autonomie) : '' },
      montage: { actif: ok, resume: ok ? LIB_MONTAGE[etat.montage] ?? 'À choisir' : '' },
      recap: { actif: ok, resume: ok ? eurosOu(d.total) : '' },
    }
    if (!ok) etat.ui.groupe = 'kit'
    for (const g of GROUPES) {
      const info = infos[g.id], ouvert = etat.ui.groupe === g.id
      const sec = $(`[data-groupe="${g.id}"]`, racine), tete = $('[data-ouvrir-groupe]', sec)
      if (tete) { tete.setAttribute('aria-expanded', String(ouvert)); tete.classList.toggle('bloque', !info.actif); tete.setAttribute('aria-disabled', String(!info.actif)) }
      const r = $('[data-resume]', sec); if (r) r.textContent = info.resume
      $('.cfg_chevron', tete)?.classList.toggle('ouvert', ouvert)
      montrer($(':scope > [data-corps]', sec), ouvert && info.actif)
      const onglet = $(`[data-onglet="${g.id}"]`, racine)
      if (onglet) {
        etatChoix(onglet, { selectionne: ouvert, bloque: !info.actif })
        if (ouvert) onglet.setAttribute('aria-current', 'true'); else onglet.removeAttribute('aria-current')
        const n = $('[data-compte]', onglet); if (n) { n.textContent = info.n || ''; montrer(n, !!info.n) }
      }
    }
    const champ = $('[data-recherche]', racine)
    if (champ && champ.value !== recherche) champ.value = recherche
    appliquerRecherche()
  }

  /** Nuancier réduit aux gammes : les décors (références, photos) attendent la collection Nuanciers. */
  function nuancier(cleN, titre) {
    const proposees = R.gammesProposees(R.gammesDe(cat, cleN))
    if (!proposees.length) return null
    const N = cat.nuanciers?.[cleN === 'stratifie2' ? 'stratifie' : cleN] ?? null     // décors du fichier des nuanciers, s'il est chargé
    const c = gab('nuancier')
    const valeur = etat.attributs[cleN] || proposees.find((g) => !g.prix)?.slug || ''
    const choisie = proposees.find((g) => g.slug === valeur)
    const decor = R.decorChoisi(etat, cat, cleN)
    const sup = choisie?.prix ? ` · + ${euros(choisie.prix)}` : ''
    texte(c, 'titre', titre)
    texte(c, 'choisi', N ? (decor ? decor.nom + sup : 'À choisir') : choisie ? choisie.nom + sup : 'À choisir')
    remplir(liste('gammes', c), proposees.map((g) => {
      const b = gab('pastille')
      b.dataset.nuance = cleN; b.dataset.valeur = g.slug
      texte(b, 'nom', g.nom); texte(b, 'sous', g.prix ? `+ ${euros(g.prix)}` : 'inclus')
      const ex = N?.decors.find((d) => d.gamme === g.slug && d.image) ?? N?.decors.find((d) => d.gamme === g.slug)
      const ech = $('[data-champ="echantillon"]', b)
      if (ech) { ech.style.backgroundColor = ex?.hex || g.teinte || ''; if (ex?.image) { ech.style.backgroundImage = `url("${ex.image}")`; ech.style.backgroundSize = 'cover' } }
      if (N) b.title = `${N.decors.filter((d) => d.gamme === g.slug).length} coloris`
      etatChoix(b, { selectionne: valeur === g.slug })
      return b
    }))
    montrer($('[data-champ="note"]', c), false)
    if (!N) { montrer(liste('familles', c), false); montrer(liste('decors', c), false); return c }

    let decors = N.decors.filter((d) => d.gamme === valeur)
    const familles = N.familles.filter((x) => decors.some((d) => d.famille === x))
    etat.ui.familles ??= {}
    const fam = familles.includes(etat.ui.familles[cleN]) ? etat.ui.familles[cleN] : 'Tous'
    montrer(liste('familles', c), familles.length > 1)
    remplir(liste('familles', c), familles.length > 1 ? ['Tous', ...familles].map((x) => {
      const b = gab('filtre')
      b.dataset.famille = cleN; b.dataset.valeur = x
      texte(b, 'nom', x); b.title = `${x === 'Tous' ? decors.length : decors.filter((d) => d.famille === x).length} coloris`
      etatChoix(b, { selectionne: fam === x })
      return b
    }) : [])
    // « Tous » : rangés par famille, sans intertitre (prototype, 24/11)
    if (fam !== 'Tous') decors = decors.filter((d) => d.famille === fam)
    else if (familles.length > 1) decors = familles.flatMap((x) => decors.filter((d) => d.famille === x))
    remplir(liste('decors', c), decors.map((d) => {
      const b = gab('decor'), legende = d.nom + (choisie ? ' · ' + choisie.nom : '') + sup
      b.dataset.decor = cleN; b.dataset.valeur = d.id; b.dataset.gamme = d.gamme
      b.title = legende; b.setAttribute('aria-label', legende)
      b.style.backgroundColor = d.hex || ''
      if (d.image) { b.style.backgroundImage = `url("${d.image}")`; b.style.backgroundSize = 'cover'; b.style.backgroundPosition = 'center' }
      etatChoix(b, { selectionne: decor?.id === d.id })
      return b
    }))
    return c
  }

  const optionsAtelier = () => cat.options.filter((o) => etat.options[o.slug] && o.montage === 'atelier' && o.section !== SECTION_SERVICES)

  /** Liste sous « Posé par l'atelier » : [data-liste="atouts"] du gabarit s'il existe, sinon une liste aux classes de la page. */
  function poserAtouts(carte) {
    let l = $('[data-liste="atouts"]', carte)
    if (!l) {
      l = doc.createElement('span'); l.className = 'cfg_liste-ok'; l.dataset.liste = 'atouts'; l.setAttribute('role', 'list'); l.style.display = 'block'
      const apres = $('[data-champ="prep"]', carte)
      if (apres) apres.after(l); else ($('.cfg_choix-corps', carte) ?? carte).appendChild(l)
    }
    const natif = !!$('[data-gabarit="atout"]', gabarits)
    remplir(l, ATOUTS_ATELIER.map((t) => {
      if (natif) { const li = gab('atout'); texte(li, 'texte', t); return li }
      const li = doc.createElement('span'); li.className = 'cfg_liste-ok-ligne'; li.setAttribute('role', 'listitem'); li.style.display = 'block'; li.textContent = t
      return li
    }))
    montrer(l, true)
  }

  let detailPoseOuvert = true      // déplié par défaut ; on garde le choix du visiteur d'un rendu à l'autre
  /** « Détail de la pose atelier » : montage au palier atteint, puis chaque poste de préparation du fourgon, et les paliers. */
  function detailPose(lm) {
    if (!lm) return null
    let c
    if ($('[data-gabarit="detail-pose"]', gabarits)) c = gab('detail-pose')
    else {
      c = doc.createElement('details'); c.className = 'cfg_inclus'
      const t = doc.createElement('summary'); t.className = 'cfg_inclus-titre'; t.textContent = 'Détail de la pose atelier'
      const lignes = doc.createElement('div'); lignes.className = 'cfg_recap'; lignes.dataset.liste = 'postes'
      const note = doc.createElement('p'); note.className = 'cfg_sous'; note.dataset.champ = 'note'
      c.append(t, lignes, note)
    }
    c.dataset.bloc = 'detail-pose'
    c.open = detailPoseOuvert
    c.addEventListener('toggle', () => { detailPoseOuvert = c.open })
    const ligne = (libelle, montant) => { const x = gab('recap-ligne'); texte(x, 'libelle', libelle); texteOuRien(x, 'detail', ''); texte(x, 'montant', eurosOu(montant)); return x }
    remplir(liste('postes', c), [ligne(`${lm.nom} (selon le montant du devis)`, lm.montantPose), ...lm.postes.map((p) => ligne(p.nom, p.montant))])
    const paliers = R.paliersMontage(cat).map((p) => (p.max === Infinity ? `${euros(p.prix)} au-delà de ${euros(p.min)}` : `${euros(p.prix)} jusqu'à ${euros(p.max)}`)).join(', ')
    texteOuRien(c, 'note', paliers ? `Montage : ${paliers}.` : '')
    return c
  }

  function blocMontage() {
    const cleEnMain = R.estimation('atelier', etat, cat)
    const lm = cleEnMain.lignes.find((l) => l?.type === 'montage')
    const perdues = etat.montage === 'atelier' ? optionsAtelier().length : 0
    const alerte = perdues ? `Retire ${perdues} option${perdues > 1 ? 's' : ''} réservée${perdues > 1 ? 's' : ''} à l'atelier` : ''
    const out = FORMULES.map((fo) => {
      const c = gab('formule')
      c.dataset.montage = fo.id
      texte(c, 'nom', fo.nom); texte(c, 'sous', fo.sous)
      texteOuRien(c, 'montant', fo.id === 'atelier' ? `Montage à l'atelier · ${eurosOu(lm?.montantPose)}` : '')
      texteOuRien(c, 'prep', fo.id === 'atelier'
        ? `+ préparation du fourgon ${eurosOu(lm?.montantPostes)} : ${lm?.postes.map((p) => p.nom).join(', ') || 'postes ajoutés par l\'atelier'}. Comprise dans la pose.`
        : fo.prep)
      texteOuRien(c, 'alerte', fo.id !== 'atelier' ? alerte : '')
      etatChoix(c, { selectionne: etat.montage === fo.id })
      if (fo.id === 'atelier') poserAtouts(c); else montrer($('[data-liste="atouts"]', c), false)
      return c
    })
    const detail = detailPose(lm)
    if (detail) out.splice(FORMULES.findIndex((fo) => fo.id === 'atelier') + 1, 0, detail)
    const w = R.optVasp(cat, etat)
    if (etat.montage === 'atelier' && w) {
      const c = ligneOption(w, { etat: 'ok' })
      delete c.dataset.option; delete c.dataset.nom; c.dataset.vasp = ''
      etatChoix($('[data-champ="case"]', c), { selectionne: etat.vasp }); c.classList.toggle('selectionne', etat.vasp)
      texte(c, 'prix', `+ ${eurosOu(w.prixTtc)}`)
      montrer($('[data-champ="suite"]', c), false)
      const info = $('[data-action="volet"]', c); if (info) info.dataset.option = w.slug
      out.push(c)
    }
    return out
  }

  /* ---------------------------------------------------------------- devis --- */

  /** Bloc « Agencement » de l'onglet Kit (sous les finitions), créé ici : la page Webflow n'en a pas.
   *  Deux agencements dans la grille (Travel des longs X83 et T5-T6) : deux cartes, double colonne d'office.
   *  Un seul, renseigné (simple colonne des longs PSA, Vito, T4) : une ligne, sans choix. Rien de renseigné : bloc masqué. */
  function rendreAgencement(gKit, k, f) {
    const liste0 = liste('finitions', gKit)
    const blocFinition = liste0?.closest('.cfg_bloc') ?? liste0?.parentElement
    if (!blocFinition) return
    let bloc = $('[data-bloc="agencement"]', gKit)
    if (!bloc) {
      bloc = doc.createElement('div'); bloc.className = blocFinition.className; bloc.dataset.bloc = 'agencement'
      const h = doc.createElement('h2'); h.className = $('h2, .cfg_label', blocFinition)?.className || 'cfg_label'; h.textContent = 'Agencement'
      const l = doc.createElement('div'); l.className = liste0.className; l.dataset.liste = 'agencements'
      const n = doc.createElement('p'); n.className = 'cfg_sous'; n.dataset.champ = 'agencement-seul'
      bloc.append(h, l, n)
      blocFinition.after(bloc)
    }
    const ags = k && f ? R.agencements(etat, cat) : []
    montrer(bloc, ags.length > 0)
    const seul = ags.length === 1 ? ags[0] : null
    const ligneLit = (a) => [R.AGENCEMENTS[a.slug].lit, a.ligne.lit].filter(Boolean).join(' · ')
    texteOuRien(bloc, 'agencement-seul', seul ? `${R.AGENCEMENTS[seul.slug].nom}, ${ligneLit(seul)} : le seul agencement proposé sur ce véhicule.` : '')
    const choisi = R.prixKit(etat, cat).agencement
    const ref = ags[0], pRef = ref ? R.prixKit({ ...etat, agencement: ref.slug }, cat).prix : null
    remplir(liste('agencements', bloc), ags.length > 1 ? ags.map((a) => {
      const c = gab('finition'), pk = R.prixKit({ ...etat, agencement: a.slug }, cat)
      c.dataset.agencement = a.slug
      const sous = ligneLit(a)
      texte(c, 'nom', R.AGENCEMENTS[a.slug].nom); texteOuRien(c, 'sous', sous.charAt(0).toUpperCase() + sous.slice(1))
      texte(c, 'prix', a === ref || !R.num(pk.prix) || !R.num(pRef) ? `${eurosOu(pk.prix)} TTC` : pk.prix === pRef ? 'Même prix' : `${pk.prix > pRef ? '+' : '−'} ${euros(Math.abs(pk.prix - pRef))}`)
      if (a === ref) barrerPrix(c, 'prix', pk.avant)
      montrer($('[data-champ="photo"]', c), false)
      etatChoix(c, { selectionne: choisi === a.slug })
      return c
    }) : [])
  }

  /** Ligne du devis remisée : prix barré et « −10 % · au lieu de 2 195 € » en détail. */
  const remiseAffichee = (l) => (l.avant && l.remise ? { avant: l.avant, detail: `${libelleRemise(l.remise)} · au lieu de ${euros(l.avant)}` } : {})

  /** Lignes affichées du devis, rangées par onglet. */
  function lignesAffichees(d) {
    const out = []
    for (const l of d.lignes) {
      if (!l) continue
      if (l.type === 'kit') out.push({ g: 'kit', libelle: `${l.nomKit}${l.nomAgencement ? ' · ' + l.nomAgencement : ''} · ${l.nomFinition}${l.longueur && !/sans objet/i.test(l.longueur) ? ' · ' + l.longueur : ''}`, montant: eurosOu(l.montant), val: l.montant, ...remiseAffichee(l) })
      else if (l.type === 'montage') {
        out.push({ g: 'montage', libelle: "Montage à l'atelier", detail: 'Prix selon le montant du devis.', montant: eurosOu(l.montantPose), val: l.montantPose })
        out.push({ g: 'montage', libelle: 'Préparation du fourgon', detail: l.postes.map((p) => p.nom).join(', '), montant: eurosOu(l.montantPostes), val: l.montantPostes })
      } else if (l.type === 'vasp') out.push({ g: 'montage', libelle: l.nom, montant: eurosOu(l.montant), val: l.montant })
      else if (l.type === 'option') {
        const o = cat.par.options.get(l.option)
        out.push({ g: o ? placeDe(o).g : 'accessoires', libelle: l.nom + (l.versions?.length ? ` · ${l.versions.join(', ')}` : ''), montant: l.offerte ? 'Offerte' : eurosOu(l.montant), val: l.offerte ? 0 : l.montant, ...(l.offerte ? {} : remiseAffichee(l)) })
      } else out.push({ g: 'couleurs', libelle: `${l.type === 'literie' ? 'Housses de literie' : l.type === 'stratifie2' ? 'Deuxième stratifié' : 'Stratifié'} ${l.nom}`, detail: l.decor ?? (cat.nuanciers ? 'Décor à choisir' : ''), montant: eurosOu(l.montant), val: l.montant })
    }
    // Décor choisi dans une gamme incluse : pas de montant, mais l'atelier doit le lire dans la demande.
    for (const [cle, lib] of [['stratifie', 'Stratifié'], ['stratifie2', 'Deuxième stratifié'], ['literie', 'Housses de literie']]) {
      const dc = R.decorChoisi(etat, cat, cle), g = dc && R.gammesDe(cat, cle).find((x) => x.slug === etat.attributs[cle])
      if (dc && g && !g.prix) out.push({ g: 'couleurs', libelle: `${lib} ${g.nom}`, detail: dc.nom, montant: 'inclus' })
    }
    if (!etat.demande && pret()) {
      // En kit, la préparation reste au client : la ligne ouvre la rubrique Préparation intérieure, où il peut ajouter les fournitures (prototype v11).
      if (etat.montage === 'soi-meme') out.push({ g: 'preparation', tete: true, libelle: 'Préparation du fourgon', detail: 'Isolation, habillage, plafond, aérations, électricité : à faire de votre côté, avant de poser le kit.', montant: 'à votre charge',
        action: { libelle: 'Ajouter les fournitures Kapam ›', groupe: 'preparation', sous: 'p:isolation' } })
      if (etat.montage === 'conseil') out.push({ g: 'montage', libelle: 'Formule de montage', detail: 'Un conseiller vous aide à choisir.', montant: 'à définir' })
    }
    const ordre = GROUPES.map((g) => g.id)
    return out.map((l, i) => ({ ...l, i })).sort((a, b) => ordre.indexOf(a.g) - ordre.indexOf(b.g) || (b.tete ? 1 : 0) - (a.tete ? 1 : 0) || a.i - b.i)
  }
  /** @param {{ libelle: string, groupe: string, sous?: string }} [action] lien vers une rubrique de l'étape 2.1 ([data-champ="action"] du gabarit, sinon créé ici) */
  const ligneRecap = (libelle, montant, detail, action, avant = null) => {
    const c = gab('recap-ligne')
    texte(c, 'libelle', libelle); texteOuRien(c, 'detail', detail); texte(c, 'montant', montant); barrerPrix(c, 'montant', avant)
    let a = $('[data-champ="action"]', c)
    if (action && !a) {
      a = doc.createElement('a'); a.className = 'cfg_lien-petit'; a.href = '#'; a.setAttribute('type', 'button'); a.dataset.champ = 'action'
      $('[data-champ="libelle"]', c)?.after(' ', a)
      accessibles(c)
    }
    if (a) {
      montrer(a, !!action)
      if (action) { a.textContent = action.libelle; a.dataset.allerGroupe = action.groupe; if (action.sous) a.dataset.sous = action.sous }
    }
    return c
  }
  function tableDevis(d, { sections = true, sousTotaux = false, total = true } = {}) {
    const out = []
    let courant = null
    const lignes = lignesAffichees(d)
    for (const l of lignes) {
      if (sections && l.g !== courant) {
        const G = GROUPES.find((x) => x.id === l.g), s = gab('recap-section')
        texte(s, 'titre', l.g === 'recap' ? 'Autres accessoires' : G?.titre ?? '')
        const b = $('[data-champ="modifier"]', s); if (b) b.dataset.allerGroupe = l.g
        // Sous-total de la rubrique : affiché dans le volet « Résumé » seulement.
        const st = $('[data-champ="sous-total"]', s), tot = somme(lignes.filter((y) => y.g === l.g).map((y) => y.val))
        if (st) { st.textContent = tot ? euros(tot) : ''; montrer(st, sousTotaux && tot > 0) }
        out.push(s)
      }
      courant = l.g
      out.push(ligneRecap(l.libelle, l.montant, l.detail, sections ? l.action : null, l.avant))
    }
    if (!total) return out      // le volet « Résumé » porte le total dans son pied
    const t = gab('recap-total')
    texte(t, 'libelle', 'Total indicatif TTC'); texte(t, 'montant', eurosOu(d.total) + (d.incomplet ? ' (incomplet)' : ''))
    out.push(t)
    return out
  }

  function decomposition(d) {
    const tot = (types) => somme(d.lignes.filter((l) => l && types.includes(l.type)).map((l) => l.montant))
    const parts = []
    const lk = d.lignes.find((l) => l?.type === 'kit')
    if (lk) parts.push(R.num(lk.montant) ? `Kit ${euros(lk.montant)}` : `Kit : ${TEXTES.prixACompleter}`)
    const opt = tot(['option', 'stratifie', 'stratifie2', 'literie', 'vasp'])
    if (opt) parts.push(`Options ${euros(opt)}`)
    const lm = d.lignes.find((l) => l?.type === 'montage')
    if (lm) parts.push(`Montage ${eurosOu(lm.montantPose)}`, `Préparation ${eurosOu(lm.montantPostes)}`)
    if (etat.montage === 'soi-meme') parts.push('Préparation à votre charge')
    if (etat.montage === 'conseil') parts.push('Montage à définir')
    return parts.join(' · ')
  }

  function groupeSuivant() {
    if (etat.etape !== 2 || !pret() || etat.ui.groupe === 'recap') return null
    const i = GROUPES.findIndex((g) => g.id === etat.ui.groupe)
    return GROUPES[i < 0 ? GROUPES.length - 1 : i + 1] || null
  }
  function etapeComplete() {
    switch (etat.etape) {
      case 0: return !!etat.marque
      case 1: return !!v() && !!R.longueur(etat, cat)
      case 2: return pret() && !!etat.montage
      case 3: return coordonneesValides()
      default: return true
    }
  }
  /** 3.1 : nom, adresse e-mail et consentement (règle du prototype), plus les champs « requis » posés dans Webflow. */
  function coordonneesValides() {
    if (!form) return true
    const c = (nom) => $(`[data-coord="${nom}"]`, form)
    const nom = c('nom'), email = c('email'), rgpd = c('rgpd')
    // KAP-057 (validé par Thomas le 22/12) : nom, prénom, e-mail et téléphone obligatoires, comme dans le volet « Demander un devis ».
    for (const x of [nom, c('prenom'), c('tel')]) if (x && !x.value.trim()) return false
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim())) return false
    if (rgpd && !rgpd.checked) return false
    return form.checkValidity ? form.checkValidity() : true
  }
  const AIDE_ENVOI = 'Indiquez vos nom, prénom, adresse e-mail et téléphone, puis cochez la case pour envoyer.'
  /** Un seul bouton d'envoi, celui de la barre : grisé tant que le formulaire n'est pas valide. */
  /** Pourquoi « Suivante » est bloquée (KAP-043) : affiché au clic et en infobulle. */
  function raisonBlocage() {
    if (etat.etape === 0) return 'Choisissez la marque de votre véhicule pour continuer.'
    if (etat.etape === 1) return 'Choisissez le modèle et la longueur de votre véhicule pour continuer.'
    if (etat.etape === 2) return 'Choisissez le kit, la finition puis la formule de montage.'
    return AIDE_ENVOI
  }
  function majEnvoi() {
    const suiv = $('[data-action="suivant"]', racine)
    if (!suiv || etat.etape !== 3) return
    const ok = coordonneesValides()
    etatChoix(suiv, { bloque: !ok }); suiv.title = ok ? '' : AIDE_ENVOI
  }

  function rendreBarre(d) {
    const i = etat.etape, x = v(), l = R.longueur(etat, cat), k = R.kit(etat, cat), f = R.finition(etat, cat)
    const b = (n) => $(`[data-barre="${n}"]`, racine)
    const bouts = [k ? R.nomKit(k, etat, cat) : null, f?.nom, x ? nomVehicule(x) : null,
      l && l.gabarit !== 'sans-objet' ? l.etiquette : null, k && f ? LIB_MONTAGE_COURT[etat.montage] : null].filter(Boolean)
    if (b('config')) b('config').textContent = bouts.length ? bouts.join(' · ') : 'Configuration en cours'
    // Le prix reste affiché quand on revient au véhicule avec une configuration chiffrée (15/12).
    const chiffre = !etat.demande && (i === 2 || i === 3 || (i < 2 && pret())) && d.lignes.length > 0
    // Kit choisi, finition pas encore : le prix de départ du kit (« dès … »), jamais « 0 € ».
    const depart = !etat.demande && i === 2 && k && !f
    const mini = depart ? R.prixKitMini(etat, cat, k.slug) : null
    const total = depart ? (R.num(mini) ? `dès ${euros(mini)}` : TEXTES.prixACompleter)
      : !chiffre ? '' : d.total === 0 ? (d.incomplet ? TEXTES.prixACompleter : '') : eurosOu(d.total) + (d.incomplet ? ' (incomplet)' : '')
    const detaille = chiffre && !depart
    // Sans prix : rien plutôt qu'un tiret. Sous le prix, la seule mention ; la décomposition est dans le détail du devis (15/12).
    if (b('total')) { b('total').textContent = total; montrer(b('total'), !!total) }
    if (b('decompo')) b('decompo').textContent = TEXTES.mention
    // Le lien de la barre (le premier [data-action="detail"] de la page est celui de l'étape Coordonnées).
    montrer($('[data-zone="barre"] [data-action="detail"]', racine) ?? $('[data-action="detail"]', racine), detaille)
    const prec = $('[data-action="precedent"]', racine), suiv = $('[data-action="suivant"]', racine)
    // Formulaire « véhicule hors liste » ouvert : son bouton « Demander l'étude » suffit, la barre n'aurait qu'un « Suivante » grisé (15/12).
    $('[data-zone="barre"]', racine)?.classList.toggle('cfg_barre--vide', i === 0 && !!etat.horsListe)
    if (prec) {
      // Le retour dit où il mène : rubrique précédente à l'étape Aménagement, sinon l'étape précédente (15/12).
      montrer(prec, i > 0 && i < 4); etatChoix(prec, { bloque: i <= 0 })
      const lib = libellePrecedent()
      const sp = $('.cfg_barre-lib', prec); if (sp) sp.textContent = lib
      prec.setAttribute('aria-label', `Retour\u00a0: ${lib}`)
    }
    if (suiv) {
      montrer(suiv, i < 4)
      const gs = groupeSuivant()
      etatChoix(suiv, { bloque: !gs && !etapeComplete() })
      const lib = $('span', suiv) ?? suiv
      lib.textContent = gs ? `Suivante : ${gs.court}` : i === 2 && etat.ui.groupe === 'recap' ? 'Suivante : Coordonnées' : i === 3 ? 'Envoyer ma demande' : 'Suivante'
      suiv.title = i <= 3 && !etapeComplete() ? raisonBlocage() : ''
    }
    const pop = $('[data-modale="devis"]', racine)
    if (!chiffre && pop?.open) fermerModale(pop)
    if (!detaille) resumeOuvert = false
    rendreResume(d)
  }

  function rendre31(d) {
    const type = etat.demande ?? 'devis'
    const [titre, chapo] = type === 'longueur' ? DEMANDE_LONGUEUR.contact : TEXTES.contact[type]
    const libType = type === 'longueur' ? DEMANDE_LONGUEUR.type : TEXTES.demandes[type]
    texte(racine, 'titre-contact', titre); texte(racine, 'chapo-contact', chapo)
    // « Quand pensez-vous avoir le véhicule ? » : seulement pour un devis, quand le modèle est choisi mais le véhicule pas encore là.
    const delai = $('[data-bloc="delai"]', racine), avecDelai = type === 'devis' && etat.situation === 'je-sais-lequel'
    montrer(delai, avecDelai)
    const champDelai = delai && $('[data-coord="delai"]', delai)
    if (champDelai && champDelai.options.length < 2) {      // options non posées dans le Designer : on les ajoute
      for (const x of ['Dans le mois', "D'ici 3 mois", "D'ici 6 mois", 'Plus tard / pas encore décidé']) champDelai.add(new (champDelai.ownerDocument.defaultView.Option)(x, x))
    }
    if (champDelai) { if (!avecDelai) champDelai.value = ''; else if (etat.coordonnees?.delai && !champDelai.value) champDelai.value = etat.coordonnees.delai }
    texte(racine, 'label-mot', type === 'conseil' ? 'Votre usage, votre budget, vos questions (optionnel)'
      : type === 'longueur' ? DEMANDE_LONGUEUR.mot
        : 'Quelque chose à préciser sur votre projet ? (optionnel)')
    for (const el of $$('[data-zone="contact"] [data-champ="compteur"]', racine)) montrer(el, false)
    // Libellé masqué (classe cfg-cache dans Webflow) : son texte sert de texte d'aide dans le champ.
    for (const l of $$('[data-zone="contact"] label.cfg-cache[for]', racine)) {
      const champ = doc.getElementById(l.getAttribute('for'))
      if (champ && 'placeholder' in champ) champ.placeholder = l.textContent.trim()
    }
    const x = v(), l = R.longueur(etat, cat)
    const nomComplet = type === 'longueur' ? vehiculeSansLongueur()
      : x ? `${nomVehicule(x)}${l && l.gabarit !== 'sans-objet' ? ' · ' + l.etiquette : ''}` : ''
    const lignes = [['Type de demande', libType]]
    if (TEXTES.situations[etat.situation]) lignes.push(['Situation', TEXTES.situations[etat.situation]])      // « non renseignée » n'apprend rien à l'atelier
    if (type === 'longueur' && nomComplet) lignes.push(['Véhicule', nomComplet])
    if (type === 'sur-mesure') {
      lignes.push(['Véhicule', vehiculeHorsListe()])
    }
    if (type === 'devis' && x) lignes.push(['Véhicule', nomComplet])
    const contact = $('[data-zone="contact"]', racine)
    remplir(liste('resume-demande', contact), lignes.map(([a, b]) => ligneRecap(a, b)))
    const recap = liste('recap', contact)
    remplir(recap, type === 'devis' ? tableDevis(d, { sections: false }).slice(0, -1) : [])
    for (const t of $$('[data-champ="total"]', contact)) { t.textContent = eurosOu(d.total) + (d.incomplet ? ' (incomplet)' : ''); montrer(t.parentElement, type === 'devis') }
    // Sans devis chiffré : ni bloc « Total » (il ne restait que la mention), ni lien vers un détail vide.
    montrer($('[data-bloc="contact-total"]', contact), type === 'devis')
    montrer($('[data-action="detail"]', contact), type === 'devis')
    if (!form) return
    // Le bouton d'envoi de la page reste dans le formulaire (Webflow en a besoin) mais n'est pas montré : la barre porte le seul bouton.
    for (const b of $$('input[type="submit"], button[type="submit"], .cfg-envoi', form)) { b.classList.add('masque'); b.tabIndex = -1; b.setAttribute('aria-hidden', 'true') }
    if (etat.etape >= 3 && !etat.reference) etat.reference = reference()
    const champ = (nom, val) => { const el = $(`[data-champ-form="${nom}"]`, form); if (el) el.value = val ?? '' }
    champ('type', libType); champ('reference', etat.reference); champ('vehicule', nomComplet || (type === 'sur-mesure' ? vehiculeHorsListe() : '') || nomMarque(etat.marque))
    champ('total', type === 'devis' ? eurosOu(d.total) : ''); champ('recap', type === 'devis' ? recapTexte(d) : lignes.map(([a, b]) => `${a} : ${b}`).join('\n'))
    champ('config', JSON.stringify({ ...etat, coordonnees: undefined, ui: undefined }))
    texte(racine, 'reference', etat.reference ?? '')
    for (const el of $$('[data-coord]', form)) {
      const val = etat.coordonnees?.[el.dataset.coord]
      if (val == null) continue
      if (el.type === 'checkbox') el.checked = !!val
      else if (el.type === 'radio') el.checked = el.value === val
      else if (el !== doc.activeElement) el.value = val
    }
    majEnvoi()
  }
  /** « Marque · modèle · année · longueur (hors liste) », saisi par le visiteur. */
  function vehiculeHorsListe() {
    const l = etat.vehiculeLibre ?? {}, libre = [l.marque, l.modele, l.annee, l.longueur].map((x) => x?.trim()).filter(Boolean)
    return libre.length ? libre.join(' · ') + ' (hors liste)' : [nomMarque(etat.marque), 'modèle hors liste'].filter(Boolean).join(' · ')
  }
  /** « Renault Trafic 3 · longueur à confirmer » ; sans modèle choisi : « Renault · modèle et longueur à confirmer ». */
  function vehiculeSansLongueur() {
    const x = v()
    if (x) return `${nomVehicule(x)} · longueur à confirmer`
    return etat.marque ? `${nomMarque(etat.marque)} · modèle et longueur à confirmer` : ''
  }
  const reference = () => `KP-${new Date().getFullYear()}-${Math.floor((Date.now() / 1000) % 9000) + 1000}`

  /* ------------------------------------------------- volet, toast, modales --- */

  /** Volet « Résumé » : le détail du devis, présenté en panneau latéral (forme de la maquette, contenu du prototype). */
  function rendreResume(d) {
    const r = $('[data-zone="resume"]', racine)
    if (!r) { resumeOuvert = false; return }
    r.classList.toggle('ouvert', resumeOuvert); r.setAttribute('aria-hidden', String(!resumeOuvert))
    const lienDetail = $('[data-zone="barre"] [data-action="detail"]', racine) ?? $('[data-action="detail"]', racine)
    lienDetail?.setAttribute('aria-expanded', String(resumeOuvert))
    for (const t of $$('[data-champ="total"]', r)) t.textContent = eurosOu(d.total) + (d.incomplet ? ' (incomplet)' : '')
    const k = R.kit(etat, cat)
    // Volet Résumé : visuel entier (contain). Étape Coordonnées : il remplit son cadre (cover), ou selon data-ajustement.
    // Image de la vraie configuration (capture 3D) ; sans capture à jour, pas d'image plutôt qu'une image fausse.
    const vue3d = capture.image(etat)
    for (const vis of $$('[data-champ="visuel-kit"]', racine)) {
      if (!vue3d) { delete vis.dataset.k3; montrer(vis, false); continue }
      vis.dataset.k3 = ''
      image(vis, vue3d, 'Votre aménagement, tel que configuré', vis.dataset.ajustement ?? 'cover')
      const img = $('img', vis); if (img) { img.removeAttribute('srcset'); img.loading = 'eager' }
      montrer(vis, true)
    }
  }

  function rendreVolet() {
    const volet = $('[data-zone="volet"]', racine), fond = $('[data-zone="volet-fond"]', racine)
    const o = voletSlug ? cat.par.options.get(voletSlug) : null
    volet?.classList.toggle('ouvert', !!o); fond?.classList.toggle('ouvert', !!o || resumeOuvert)
    if (!volet || !o) return
    const vasp = o === R.optVasp(cat)
    const d = vasp ? { etat: 'ok' } : dispo(o), sel = vasp ? etat.vasp : !!etat.options[o.slug]
    const c = (n) => $(`[data-volet="${n}"]`, volet)
    const mettre = (n, t) => { const el = c(n); if (el) { el.textContent = t ?? ''; montrer(el, !!t) } }
    mettre('rubrique', GROUPES.find((g) => g.id === placeDe(o).g)?.titre)
    mettre('titre', o.nom); mettre('prix', vasp ? `+ ${eurosOu(o.prixTtc)}` : prixLigne(o, d))
    if (c('prix')) barrerDedans(c('prix'), !vasp && avantLigne(o, d) ? euros(avantLigne(o, d)) : null)
    mettre('description', sousContexte(o)); mettre('aide', o.noteClient)
    mettre('motif', ['bloque', 'inclus', 'offerte'].includes(d.etat) ? d.motif : '')
    // Versions et ajouts (« + Réchaud gaz + 49 € ») : mêmes segments que dans la ligne, choisis depuis le panneau.
    const segs = d.etat === 'ok' && !vasp ? segments(o) : []
    montrer(c('versions'), segs.length > 0); montrer(c('alerte'), false)
    if (segs.length) { mettre('libelle-versions', 'ajout' in segs[0].dataset ? '' : o.titreVersions || 'Version'); remplir(liste('versions', volet), segs) }
    image(c('photo'), o.visuel, o.nom); montrer(c('photo'), !!o.visuel)
    montrer($('[data-action="volet-3d"]', volet), !vasp && !!scene3d()?.lie?.(id3d(o.slug)))
    const b = $('[data-action="volet-basculer"]', volet)
    if (b) {
      b.textContent = sel ? b.dataset.libRetirer : groupeExclusif(o) ? b.dataset.libChoisir : b.dataset.libAjouter
      montrer(b, d.etat === 'ok')
    }
  }

  /** Module 3D de la page, une fois son modèle prêt (sinon null). */
  const scene3d = () => { const k = doc.defaultView?.kapam3d; return k && (typeof k.pret !== 'function' || k.pret()) ? k : null }
  /** Option visée par un choix de version : celle de la ligne, ou celle du panneau (i). */
  const optionDuChoix = (t) => t.closest('[data-option]')?.dataset.option ?? (t.closest('[data-zone="volet"]') ? voletSlug : null)
  /** Une version choisie dans le panneau (i) d'une option pas encore prise l'ajoute à la configuration. */
  function prendreDepuisVolet(t, slug) {
    const o = cat.par.options.get(slug)
    if (!t.closest('[data-zone="volet"]') || !o || etat.options[slug] || dispo(o).etat !== 'ok') return false
    cocher(slug); return true
  }

  function toast(message, annuler) {
    const t = $('[data-zone="toast"]', racine); if (!t) return
    const tx = $('[data-toast="texte"]', t); if (tx) tx.textContent = message
    const act = $('[data-toast="action"]', t)
    montrer(act, !!annuler)
    if (act) act.onclick = annuler ? (ev) => { ev.preventDefault(); t.classList.remove('ouvert'); annuler() } : null
    t.classList.add('ouvert')
    clearTimeout(minuterieToast)
    minuterieToast = setTimeout(() => t.classList.remove('ouvert'), annuler ? 6000 : 3200)
  }

  /* ------------------------------------------------- assistant d'autonomie --- */

  let gabConseil = null      // ce gabarit vit dans la liste qu'il remplit : on le met de côté avant de la vider
  /** Équipements conseillés pour une durée : option disponible, version conseillée si elle existe au catalogue. */
  function conseilsAutonomie(choix) {
    return choix.options.map((c) => {
      const o = optionParNom(c.nom); if (!o || !publiable(o) || dispo(o).etat !== 'ok') return null
      const version = c.version ? cat.variantes.find((x) => x.option === o.slug && x.type === 'choix' && slugifier(x.nom) === c.version) ?? null : null
      const deja = !!etat.options[o.slug] && (!version || etat.versions[o.slug] === version.slug)
      return { o, version, deja }
    }).filter(Boolean)
  }
  function rendreAssistant(ok) {
    const z = $('[data-zone="assistant"]', racine); if (!z) return
    gabConseil ??= $('[data-gabarit="conseil"]', z)?.cloneNode(true) ?? null
    const choix = AUTONOMIE.find((x) => x.id === etat.ui.autonomie) ?? null
    const conseils = ok && choix ? conseilsAutonomie(choix) : []
    const possibles = ok && AUTONOMIE.some((x) => conseilsAutonomie(x).length)
    montrer(z, !!possibles)
    if (!possibles) return
    remplir(liste('autonomie', z), AUTONOMIE.map((x) => {
      const b = gab('segment')
      b.dataset.autonomie = x.id
      texte(b, 'libelle', x.titre); texte(b, 'ecart', x.sous)
      etatChoix(b, { selectionne: choix?.id === x.id })
      return b
    }))
    const l = liste('conseils', z)
    remplir(l, gabConseil ? conseils.map((c) => {
      const li = gabConseil.cloneNode(true)
      li.removeAttribute('data-gabarit')
      li.textContent = c.o.nom + (c.version ? ` · ${c.version.nom}` : '')
      li.classList.toggle('inclus', c.deja)
      return li
    }) : [])
    montrer(l, conseils.length > 0)
    const manquants = conseils.filter((c) => !c.deja)
    const btn = $('[data-action="assistant-ajouter"]', z)
    if (btn) { btn.textContent = manquants.length > 1 ? `Ajouter ces ${manquants.length} équipements` : 'Ajouter cet équipement'; montrer(btn, manquants.length > 0) }
    montrer($('[data-assistant="complet"]', z), !!choix && conseils.length > 0 && !manquants.length)
  }
  function ajouterAssistant() {
    const choix = AUTONOMIE.find((x) => x.id === etat.ui.autonomie); if (!choix) return
    const avant = structuredClone(etat)
    for (const c of conseilsAutonomie(choix)) {
      if (!etat.options[c.o.slug]) cocher(c.o.slug)
      if (c.version) etat.versions[c.o.slug] = c.version.slug
    }
    rendre()
    toast(`Équipements « ${choix.titre} » ajoutés.`, () => { etat = avant; rendre() })
  }

  /* ------------------------------------------------------ choix d'office --- */

  /** Kit et finition d'office à l'étape Kit : Travel (sinon le premier kit chiffré du véhicule), en Soft (sinon la première finition chiffrée).
   *  La 3D montre ainsi un kit dès l'arrivée, et ce kit est dans le devis. Une finition qui n'existe pas pour le kit choisi est remplacée. */
  /** Choix venus d'une fiche kit, posés une fois le véhicule et sa longueur connus ; on ouvre ensuite les accessoires. */
  function appliquerIntention() {
    const it = etat.intention, x = v()
    if (!x || !R.longueur(etat, cat)) return
    delete etat.intention
    if (x.kits.length && !x.kits.includes(it.kit)) return            // kit non proposé sur ce véhicule : le choix d'office s'applique
    if (etat.kit !== it.kit) { etat.kit = it.kit; etat.finition = null; etat.agencement = null; etat.options = {}; etat.versions = {}; etat.cases = {}; etat.packs = {} }
    if (it.finition && cat.par.finitions.has(it.finition) && R.prixKit(etat, cat, it.kit, it.finition).dispo) etat.finition = it.finition
    const decors = {}
    if (it.literie) decors.literie = it.literie
    if (it.stratifie && etat.finition === 'best') decors.stratifie = it.stratifie
    if (Object.keys(decors).length) etat.intentionDecors = decors
    if (it.montage) etat.montage = it.montage
    etat.ui.groupe = 'accessoires'; etat.ui.sous = null
  }

  /** Housses et stratifié de la fiche : posés dès que les nuanciers sont là (gamme et décor vont ensemble). */
  function appliquerDecorsIntention() {
    if (!cat.nuanciers || cat.nuanciersEnAttente) return
    const it = etat.intentionDecors; delete etat.intentionDecors
    etat.attributs = { ...(etat.attributs ?? {}) }
    for (const [cle, id] of Object.entries(it)) {
      const d = cat.nuanciers[cle]?.decors?.find((x) => x.id === id)
      if (d) { etat.attributs[cle] = d.gamme; etat.attributs[cle + '_decor'] = d.id }
    }
  }

  function poserParDefaut() {
    const x = v(); if (!x || !R.longueur(etat, cat)) return
    const chiffre = (kit, f) => !!f && cat.par.finitions.has(f) && R.prixKit(etat, cat, kit, f).dispo
    const finitionDe = (kit) => ['soft', 'best', 'triply'].find((f) => chiffre(kit, f)) ?? null
    if (!etat.kit) {
      const kits = x.kits.filter((s) => { const kk = cat.par.kits.get(s); return kk && kk.statut !== 'retire' && finitionDe(s) })
      const kit = kits.includes('travel') ? 'travel' : kits[0]
      if (!kit) return
      etat.kit = kit; etat.options = {}; etat.versions = {}; etat.cases = {}; etat.packs = {}
    }
    if (!chiffre(etat.kit, etat.finition)) etat.finition = finitionDe(etat.kit)
  }

  /* ------------------------------------------ exemples et comparatif des kits --- */

  const optionParNom = (n) => cat.options.find((o) => cle(o) === n) ?? null
  /** Pose un exemple dans l'état : kit proposé pour ce véhicule, finition, options disponibles. */
  function poserExemple(ex, x) {
    const kit = ex.kits.find((s) => x.kits.includes(s)) ?? x.kits[0]
    if (!kit) return { kit: null, n: 0 }
    etat.kit = kit; etat.options = {}; etat.versions = {}; etat.cases = {}; etat.packs = {}
    const propose = (f) => cat.par.finitions.has(f) && R.prixKit(etat, cat, kit, f).dispo
    etat.finition = propose(ex.finition) ? ex.finition : ['soft', 'best', 'triply'].find(propose) ?? null
    let n = 0
    for (const nm of ex.noms) { const o = optionParNom(nm); if (o && publiable(o) && dispo(o).etat === 'ok') { cocher(o.slug); n++ } }
    return { kit, n }
  }
  /** Aperçu d'un exemple sur sa carte : kit, nombre d'options et total, sans toucher à la configuration. */
  function apercuExemple(ex, x) {
    const avant = etat
    etat = structuredClone(etat)
    try {
      const r = poserExemple(ex, x), d = R.devis(R.nettoyer(etat, cat), cat)
      return { ...r, total: d.total, incomplet: d.incomplet }
    } finally { etat = avant }
  }
  function appliquerExemple(id) {
    const ex = EXEMPLES.find((e) => e.id === id), x = v(); if (!ex || !x) return
    const avant = structuredClone(etat)
    poserExemple(ex, x)
    exempleChoisi = { id: ex.id, sig: null }
    rendre()
    toast(`Exemple « ${ex.titre} » chargé : à vous de l'ajuster.`, () => { etat = avant; exempleChoisi = null; rendre() })
  }
  function ouvrirComparatif() {
    const x = v(), m = modale('comparatif'); if (!x || !m) return
    const ks = x.kits.map((s) => cat.par.kits.get(s)).filter((kk) => kk && kk.statut !== 'retire' && KITS_INFO[kk.slug])
    const grilleOk = !!R.grilleKit(etat, cat)
    const t = gab('comparatif')
    t.style.display = 'grid'; t.style.gridTemplateColumns = `max-content repeat(${ks.length}, minmax(9rem, 1fr))`
    const rang = (titre) => { const c = gab('comparatif-rang'); c.textContent = titre; return c }
    const cell = (tx) => { const c = gab('comparatif-cell'); c.textContent = tx; return c }
    t.append(rang(''), ...ks.map((kk) => {
      const c = gab('comparatif-tete')
      texte(c, 'nom', R.nomKit(kk, etat, cat))
      const photo = $('[data-champ="photo"]', c); image(photo, kk.visuel, ''); montrer(photo, !!kk.visuel)
      return c
    }))
    for (const [titre, champ] of LIGNES_COMPARATIF) t.append(rang(titre), ...ks.map((kk) => cell(KITS_INFO[kk.slug][champ])))
    t.append(rang('Prix'), ...ks.map((kk) => { const mini = R.prixKitMini(etat, cat, kk.slug); return cell(grilleOk && R.num(mini) ? `dès ${euros(mini)}` : TEXTES.prixACompleter) }))
    t.append(rang(''), ...ks.map((kk) => {
      const c = gab('comparatif-action'), b = $('[data-action="choisir-kit"]', c), choisi = etat.kit === kk.slug
      if (b) { b.dataset.kitChoix = kk.slug; b.textContent = choisi ? b.dataset.libChoisi : b.dataset.libChoisir; b.classList.toggle('fantome', !choisi); b.setAttribute('aria-pressed', String(choisi)) }
      return c
    }))
    remplir(liste('comparatif', m), [t])
    ouvrirModale('comparatif')
  }

  const modale = (nom) => $(`[data-modale="${nom}"]`, racine)

  /** Récapitulatif, ordre du prototype : détail, « Pour compléter votre van », réassurance, « Gardez votre configuration ». */
  function ordreRecap(ok) {
    const sauv = $('[data-bloc="sauvegarde"]', racine), plus = $('[data-bloc="completer"]', racine)
    if (!sauv) return
    if (plus && plus.parentNode === sauv.parentNode && (sauv.compareDocumentPosition(plus) & 4)) sauv.before(plus)
    let r = $('[data-bloc="reassurance"]', racine)
    if (!r) {                                                   // pas encore posée dans Webflow : créée ici
      r = doc.createElement('ul'); r.className = 'cfg_liste-ok'; r.dataset.bloc = 'reassurance'
      r.append(...REASSURANCE.map((t) => { const li = doc.createElement('li'); li.className = 'cfg_liste-ok-item'; li.textContent = t; return li }))
      sauv.before(r)
    }
    montrer(r, ok)
  }

  /* --------------------------------------------- recevoir par e-mail (fenêtre) --- */

  const retourSauver = (t) => { const r = $('[data-sauver="retour"]', modale('sauver') ?? racine); if (r) r.textContent = t }
  function ouvrirSauvegarde() {
    const m = modale('sauver'); if (!m) return
    const form = $('[data-form="sauver"]', m), champ = $('[data-sauver-champ="email"]', m)
    if (form) { form.style.display = ''; for (const x of $$('.w-form-done, .w-form-fail', m)) x.style.display = 'none' }   // après un premier envoi, Webflow a remplacé le formulaire
    if (champ) { champ.value = etat.coordonnees?.email ?? ''; champ.removeAttribute('placeholder') }
    montrer($('[data-sauver="envoyer"]', m), true)
    retourSauver('')
    ouvrirModale('sauver')
  }
  /** Envoi par le formulaire Webflow : adresse, lien de la configuration et récapitulatif en champs cachés. */
  function envoyerSauvegarde() {
    const m = modale('sauver'), form = m && $('[data-form="sauver"]', m), champ = m && $('[data-sauver-champ="email"]', m)
    if (!form || !champ) return
    const adresse = champ.value.trim()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(adresse)) { retourSauver('Indiquez une adresse e-mail valide.'); champ.focus?.(); return }
    etat.coordonnees = { ...etat.coordonnees, email: adresse }; sauver(etat)
    const d = R.devis(etat, cat)
    const cache = (nom, valeur) => {
      let c = $(`[data-sauver-champ="${nom}"]`, form)
      if (!c) { c = doc.createElement('input'); c.type = 'hidden'; c.name = nom; c.dataset.sauverChamp = nom; form.append(c) }
      c.value = valeur
    }
    cache('lien', lienConfig()); cache('recapitulatif', recapTexte(d)); cache('total', d.lignes.length && !d.incomplet ? eurosOu(d.total) : '')
    const fait = $('.w-form-done', m), rate = $('.w-form-fail', m)
    if (fait) (fait.firstElementChild ?? fait).textContent = `C'est noté. Le lien et le récapitulatif de votre configuration partent à ${adresse}.`
    if (rate) (rate.firstElementChild ?? rate).textContent = "L'envoi n'a pas abouti. Réessayez, ou utilisez « Copier le lien »."
    retourSauver('')
    envoyerFormulaire(form)
  }
  /* ------------------------------------------------ garder sa configuration --- */

  const lienConfig = () => { const l = doc.defaultView.location; return l.href.split('#')[0] + coder(etat) }
  /** « Télécharger (PDF) » : feuille d'impression du récapitulatif (le navigateur enregistre en PDF). */
  function telechargerPdf() {
    const x = v(), l = R.longueur(etat, cat)
    const vehicule = x ? `${nomVehicule(x)}${l && l.gabarit !== 'sans-objet' ? ' · ' + l.etiquette : ''}` : ''
    const ok = imprimerRecap({ doc, table: $('[data-bloc="recap"] [data-liste="devis"]', racine), vehicule, lien: lienConfig() })
    if (!ok) toast("L'impression n'est pas disponible sur ce navigateur.")
  }

  async function copierLien() {
    const lien = lienConfig(), w = doc.defaultView
    try { await w.navigator.clipboard.writeText(lien); toast('Lien de votre configuration copié.') }
    catch { try { w.history.replaceState(null, '', lien) } catch { /* ignoré */ } toast("Le lien de votre configuration est dans la barre d'adresse.") }
  }
  async function partagerConfig() {
    const nav = doc.defaultView.navigator, k = R.kit(etat, cat), f = R.finition(etat, cat), d = R.devis(etat, cat)
    const titre = 'Ma configuration Kapam'
    const text = `${titre}${k ? ` : ${R.nomKit(k, etat, cat)}` : ''}${f ? ` · ${f.nom}` : ''}${d.lignes.length && !d.incomplet ? ` · ${euros(d.total)} (prix indicatif)` : ''}`
    if (nav.share) {
      try { await nav.share({ title: titre, text, url: lienConfig() }); return } catch (err) { if (err?.name === 'AbortError') return }
    }
    return copierLien()
  }

  function ouvrirModale(nom) { const m = modale(nom); if (!m || m.open) return; if (m.showModal) m.showModal(); else m.setAttribute('open', '') }
  function fermerModale(m) { if (!m) return; if (m.close) m.close(); else m.removeAttribute('open') }

  /* ------------------------------------------------------------- recherche --- */

  function appliquerRecherche() {
    const info = $('[data-recherche-info]', racine)
    const mots = norm(recherche).split(' ').filter(Boolean).map((m) => (SYNONYMES[m] ?? m).split(' '))
    montrer($('[data-action="effacer-recherche"]', racine), !!recherche)
    const zone = $('[data-etape="2.1"]', racine)
    const cibles = $$('[data-nom]', zone)
    if (!mots.length) {
      for (const el of cibles) el.classList.remove('masque')
      if (info) info.textContent = ''
      return
    }
    let n = 0
    for (const el of cibles) {
      const ok = mots.every((alternatives) => alternatives.some((m) => el.dataset.nom.includes(m)))
      el.classList.toggle('masque', !ok); if (ok) n++
    }
    for (const s of $$('[data-sous]', zone)) {
      const trouve = $$('[data-nom]:not(.masque)', s).length > 0
      montrer(s, trouve); montrer($('[data-corps]', s), trouve)
    }
    for (const g of $$('[data-groupe]', zone)) {
      if (!$$('[data-nom]', g).length) continue
      montrer($(':scope > [data-corps]', g), $$('[data-nom]:not(.masque)', g).length > 0)
    }
    if (info) info.textContent = n ? `${n} résultat${n > 1 ? 's' : ''}` : 'Aucune option ne correspond. Essayez un autre mot.'
  }

  /* ---------------------------------------------------------------- rendu --- */

  let recu = false
  function rendre() {
    etat.ui ??= {}; etat.ui.groupe ??= 'kit'; etat.packs ??= {}; etat.coordonnees ??= {}
    if (etat.etape === 1 && !etat.marque && !etat.demande) etat.etape = 0
    if (etat.etape === 2 && !(v() && R.longueur(etat, cat))) etat.etape = etat.marque ? 1 : 0
    if (etat.etape === 3 && !etat.demande && !(pret() && etat.montage)) etat.etape = v() && R.longueur(etat, cat) ? 2 : etat.marque ? 1 : 0
    if (etat.etape === 2 && !etat.demande && etat.intention) appliquerIntention()   // arrivée depuis une fiche kit (depuis-fiche.js)
    if (etat.intentionDecors && etat.kit) appliquerDecorsIntention()
    if (etat.etape === 2 && !etat.demande) poserParDefaut()          // Travel et Soft d'office à l'étape Kit (point Willy × Thomas du 14/12)
    if (pret() && !etat.montage) etat.montage = 'soi-meme'          // « En kit » d'office (réunion du 05/11)
    etat = R.nettoyer(etat, cat)
    const d = R.devis(etat, cat)
    etat.resume = d.lignes.length ? { recap: recapTexte(d), total: d.total, vehicule: v() ? nomVehicule(v()) : null,
      devis: resumePourListe(d, { vehicule: v() ? nomVehicule(v()) : null, image: R.kit(etat, cat)?.visuel ?? null, imageMontage: R.optMontage(cat)?.visuel || IMAGE_ATELIER }) } : null
    if (!recu) sauver(etat)                                     // un état reçu d'un autre onglet n'est pas réécrit : sinon deux onglets se répondent sans fin
    const focus = cleFocus(doc.activeElement)
    rendreEtapes(); rendre11(); rendre12(); rendre21(d); rendre31(d); rendreBarre(d); rendreVolet()
    if (etat.etape === 2) { poserLexique($('[data-etape="2.1"]', racine)); poserLexique($('[data-zone="volet"]', racine)) }
    if (focus) $(focus, racine)?.focus?.({ preventScroll: true })
    if (etapeAffichee !== null && etapeAffichee !== etat.etape) { doc.defaultView?.scrollTo?.({ top: 0 }); const p = $('[data-zone="panneau"]', racine); if (p) p.scrollTop = 0 }
    etapeAffichee = etat.etape
    // Cases à cocher : nommées par leur option, et non plus toutes « Ajouter à mon devis » (KAP-027).
    for (const c of $$('[data-champ="case"][role="checkbox"]', racine)) {
      const nom = $('[data-champ="nom"], [data-champ="titre"]', c.closest('[data-option], [data-pack], [data-vasp], .cfg_ligne') ?? c.parentElement)?.textContent.trim()
      if (nom) c.setAttribute('aria-label', nom)
    }
    rendreEntete(); suivreHistorique()
    racine.dispatchEvent(new doc.defaultView.CustomEvent('kapam:configuration', { detail: { etat: structuredClone(etat), devis: d } }))
  }

  const CLES_FOCUS = ['marque', 'kit', 'finition', 'version', 'case', 'situation', 'montage', 'modele', 'pack', 'exclusif', 'onglet', 'ouvrirGroupe', 'cle', 'agencement']
  const tiret = (k) => k.replace(/[A-Z]/g, (m) => '-' + m.toLowerCase())
  function cleFocus(el) {
    if (!el || !racine.contains(el) || !el.dataset) return null
    if (el.dataset.recherche !== undefined) return null
    if (el.dataset.longueur) return `[data-vehicule="${el.dataset.vehicule}"][data-longueur="${el.dataset.longueur}"]`
    for (const k of ['nuance', 'decor', 'famille']) if (el.dataset[k]) return `[data-${k}="${el.dataset[k]}"][data-valeur="${el.dataset.valeur}"]`
    const o = el.closest('[data-option]')?.dataset.option
    for (const k of CLES_FOCUS) if (el.dataset[k] !== undefined) return `${o && (k === 'version' || k === 'case') ? `[data-option="${o}"] ` : ''}[data-${tiret(k)}="${el.dataset[k]}"]`
    if (el.dataset.champ === 'case' && o) return `[data-option="${o}"] [data-champ="case"]`
    if (el.dataset.option) return `[data-option="${el.dataset.option}"]`
    if (el.dataset.action) return `[data-action="${el.dataset.action}"]`
    return null
  }

  /* ----------------------------------------------------------- évènements --- */

  function allerA(i) { etat.etape = Math.max(0, Math.min(ETAPES.length - 1, i)); rendre() }

  /* ------------------------------------------------- navigation (15/12) --- */
  /* Pistes validées par Thomas le 15/12 : retour nommé d'après sa destination (rubrique précédente à l'étape
     Aménagement), lien de retour au-dessus du titre, une entrée d'historique par étape (bouton précédent
     du navigateur, glissé retour sur iPhone), étapes cliquables dans l'en-tête sur ordinateur. */

  function groupePrecedent() {
    if (etat.etape !== 2) return null
    const k = GROUPES.findIndex((g) => g.id === etat.ui?.groupe)
    return k > 0 ? GROUPES[k - 1] : null
  }
  /** Étape où ramène le retour d'étape ; null s'il n'y en a pas (1.1, confirmation). */
  function etapePrecedente() {
    const i = etat.etape
    if (i <= 0 || i >= 4) return null
    if (i === 3 && etat.demande) return etat.etapeDemande ?? 0
    return i - 1
  }
  const motLongueur = (l) => (l && l.gabarit !== 'sans-objet' && l.etiquette ? ' ' + (/^[A-ZÉ][a-zéèê]+$/.test(l.etiquette) ? l.etiquette.toLowerCase() : l.etiquette) : '')
  function libelleEtape(cible, depuis) {
    if (cible === 0) return depuis === 1 ? 'Toutes les marques' : 'Choix du véhicule'
    if (cible === 1) { const x = v(); return x && depuis === 2 ? `Véhicule\u00a0: ${nomVehicule(x)}${motLongueur(R.longueur(etat, cat))}` : 'Choix du véhicule' }
    if (cible === 2) return 'Votre configuration'
    return 'Retour'
  }
  /** Libellé du bouton retour de la barre. */
  function libellePrecedent() {
    const gp = groupePrecedent(); if (gp) return gp.court
    const i = etat.etape
    if (i === 1) return 'Marques'
    if (i === 2) return 'Véhicule'
    if (i === 3) return etat.demande ? 'Véhicule' : 'Récap'
    return 'Retour'
  }

  // Liens de retour au-dessus des titres : panneau de configuration et étape Coordonnées.
  const liensRetour = []
  for (const tete of [$('.cfg_tete', racine), $('[data-zone="contact"] .config_step_head', racine)]) {
    if (!tete) continue
    let l = $('[data-action="retour-etape"]', tete)
    if (!l) {
      l = doc.createElement('a'); l.href = '#'; l.className = 'cfg_retour-etape'; l.dataset.action = 'retour-etape'
      l.innerHTML = '<span aria-hidden="true">←</span><span data-champ="retour-etape"></span>'
      tete.insertBefore(l, tete.firstChild)
    }
    liensRetour.push(l)
  }
  // « Résumé » devient « Détail du devis » (« Détail » sur téléphone, par les styles).
  for (const a of $$('[data-action="detail"]', racine)) {
    if (/^\s*Résumé\s*$/.test(a.textContent)) a.innerHTML = '<span class="cfg-lib-long">Détail du devis</span><span class="cfg-lib-court">Détail</span>'
  }

  // En-tête : logo, étapes, « Une question ? ».
  const entete = $('.config_header', doc)
  construireEntete(entete, doc)
  const pasFait = (k) => {
    if (etat.etape >= 4) return true
    if (k === 0) return etat.etape >= 2 || (etat.etape === 3 && !!etat.demande)
    if (k === 1) return etat.etape >= 3 && !etat.demande && pret()
    return false
  }
  /** Une étape de l'en-tête se rouvre si elle est faite, ou si c'est Aménagement et que le véhicule est choisi. */
  function pasAccessible(k) {
    if (etat.etape >= 4 || k === pasDe(etat.etape)) return false
    if (k === 0) return true
    if (k === 1) return !!(v() && R.longueur(etat, cat))
    return false
  }
  function allerPas(k) {
    if (!pasAccessible(k)) return
    if (etat.etape === 3 && etat.demande) etat.demande = null
    voletSlug = null; resumeOuvert = false
    if (k === 0) allerA(etat.marque ? 1 : 0); else if (k === 1) allerA(2)
  }
  function rendreEntete() {
    if (!entete) return
    const cur = pasDe(etat.etape)
    for (const b of $$('[data-pas]', entete)) {
      const k = Number(b.dataset.pas), fait = pasFait(k), enCours = etat.etape < 4 && k === cur
      b.classList.toggle('fait', fait && !enCours); b.classList.toggle('en-cours', enCours)
      b.disabled = !pasAccessible(k)
      if (enCours) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current')
    }
  }
  entete?.addEventListener('click', (ev) => {
    const b = ev.target.closest?.('[data-pas]'); if (!b || b.disabled) return
    ev.preventDefault(); allerPas(Number(b.dataset.pas))
  })

  // Historique : une entrée par étape (la confirmation remplace l'entrée de l'envoi).
  let etapeHistorique = null, depuisHistorique = false
  function suivreHistorique() {
    const h = doc.defaultView?.history
    if (!h?.pushState || etapeHistorique === etat.etape) return
    const s = { kapamEtape: etat.etape }
    try {
      if (etapeHistorique === null || depuisHistorique || recu || etat.etape === 4) h.replaceState(s, '')
      else h.pushState(s, '')
    } catch { /* ignoré */ }
    etapeHistorique = etat.etape
  }
  doc.defaultView?.addEventListener?.('popstate', (ev) => {
    const n = ev.state?.kapamEtape
    if (typeof n !== 'number' || n === etat.etape) return
    depuisHistorique = true
    try {
      if (etat.etape === 3 && etat.demande && n < 3) etat.demande = null
      voletSlug = null; resumeOuvert = false
      allerA(n)
    } finally { depuisHistorique = false }
  })
  function ouvrirGroupe(id, sous) {
    if (etat.etape !== 2) etat.etape = 2
    if (id !== 'kit' && !pret()) return
    recherche = ''
    etat.ui.groupe = id; etat.ui.sous = sous ?? null
    rendre()
    $(`[data-groupe="${id}"]`, racine)?.scrollIntoView?.({ block: 'start', behavior: 'smooth' })
  }

  function basculerOption(slug) {
    const o = cat.par.options.get(slug); if (!o) return
    const d = dispo(o)
    if (d.etat === 'inclus' || d.etat === 'offerte' || d.etat === 'masque') return
    if (d.etat === 'bloque') {
      if ((d.raison === 'atelier' || d.raison === 'finition') && ouvrirProposition(o, d)) return
      if (d.raison === 'atelier') ouvrirGroupe('montage'); else if (d.raison === 'finition') ouvrirGroupe('kit'); else if (d.motif) toast(d.motif)
      return
    }
    if (etat.options[slug]) decocher(slug); else cocher(slug)
    rendre()
  }

  /* ------------------------------------------------------- proposition --- */
  /* Une option réservée à la pose atelier ou à une autre finition se clique quand même : la fenêtre explique
     la condition, montre ce qui s'ajoute au total (sans ancien total ni prix barré) et propose de changer en un geste. */

  let proposition = null      // { slug, atelier, finition }
  /** Applique le changement de formule ou de finition, puis coche l'option si elle devient disponible. */
  function appliquerProposition(pr) {
    if (pr.atelier) etat.montage = 'atelier'; else etat.finition = pr.finition
    const o = cat.par.options.get(pr.slug)
    if (o && dispo(o).etat === 'ok') cocher(pr.slug)
  }
  function lignesProposition(pr) {
    const garde = etat, o = cat.par.options.get(pr.slug)
    const total = (e) => R.devis(R.nettoyer(e, cat), cat)
    let avant, apres
    try {
      avant = total(structuredClone(garde))
      etat = structuredClone(garde); appliquerProposition(pr); apres = total(etat)
    } finally { etat = garde }
    const de = (d, test) => d.lignes.find(test)?.montant
    const ecart = (test) => { const a = de(avant, test), b = de(apres, test); return R.num(b) ? b - (R.num(a) ? a : 0) : null }
    const lignes = []
    const prix = de(apres, (l) => l.type === 'option' && l.option === pr.slug)
    if (R.num(prix) && prix) lignes.push({ lib: o.nom, m: prix })
    if (pr.atelier) {
      const m = ecart((l) => l.type === 'montage')
      if (m) lignes.push({ lib: "Montage par l'atelier", sous: "Préparation du fourgon comprise : isolation, habillage, plafond, aérations.", m })
    } else {
      const k = ecart((l) => l.type === 'kit'), f = cat.par.finitions.get(pr.finition), f0 = cat.par.finitions.get(garde.finition)
      if (k) lignes.push({ lib: `Finition ${f?.nom ?? pr.finition}${f0 ? ' au lieu de ' + f0.nom : ''}`, m: k })
    }
    if (R.num(avant.total) && R.num(apres.total)) {
      const reste = apres.total - avant.total - lignes.reduce((t, l) => t + l.m, 0)
      if (Math.abs(reste) >= 1) lignes.push({ lib: 'Autres options au nouveau tarif', m: reste })
    }
    return lignes
  }
  /** @returns {boolean} false si la fenêtre n'est pas sur la page (on garde alors l'ancien comportement). */
  function ouvrirProposition(o, d) {
    const m = modale('proposition'); if (!m) return false
    const atelier = d.raison === 'atelier', finition = atelier ? null : (o.finitions ?? [])[0]
    if (!atelier && !cat.par.finitions.get(finition)) return false
    proposition = { slug: o.slug, atelier, finition }
    const nomFin = atelier ? '' : cat.par.finitions.get(finition).nom
    const el = (n) => $(`[data-proposition="${n}"]`, m)
    const photo = el('photo'); if (photo) { image(photo, o.visuel, ''); montrer(photo, !!o.visuel) }
    if (el('titre')) el('titre').textContent = o.nom
    const tx = el('texte'), oui = el('oui')
    if (tx) tx.textContent = atelier ? tx.dataset.texteAtelier ?? "Cette option se fait seulement avec la pose par l'atelier Kapam." : (tx.dataset.texteFinition ?? 'Cette option existe seulement en finition {finition}.').replace('{finition}', nomFin)
    if (oui) oui.textContent = atelier ? oui.dataset.libAtelier ?? 'Passer à la pose atelier' : (oui.dataset.libFinition ?? 'Passer en finition {finition}').replace('{finition}', nomFin)
    remplir(liste('detail-proposition', m), lignesProposition(proposition).map((l) => {
      const c = gab('detail-ajout')
      texte(c, 'libelle', l.lib); texte(c, 'sous', l.sous ?? ''); montrer($('[data-champ="sous"]', c), !!l.sous)
      texte(c, 'montant', `${l.m < 0 ? '−' : '+'} ${euros(Math.abs(l.m))}`)
      return c
    }))
    ouvrirModale('proposition')
    return true
  }
  function repondreProposition(oui) {
    const pr = proposition; proposition = null
    fermerModale(modale('proposition'))
    if (!oui || !pr) return
    const avant = structuredClone(etat), o = cat.par.options.get(pr.slug)
    appliquerProposition(pr)
    rendre()
    toast(`${pr.atelier ? 'Pose atelier choisie' : 'Finition ' + (cat.par.finitions.get(pr.finition)?.nom ?? '') + ' choisie'}${etat.options[pr.slug] ? ' · ' + o.nom + ' : ajouté à votre devis' : ''}`, () => { etat = avant; rendre() })
  }

  /** Bulle du lexique : « terme : définition », près du mot cliqué ; un second clic sur le même mot la referme. */
  function ouvrirBulle(el) {
    const b = $('[data-zone="bulle"]', racine), def = LEXIQUE[el.dataset.terme]; if (!b || !def) return
    if (b.classList.contains('ouvert') && b.dataset.terme === el.dataset.terme) { b.classList.remove('ouvert'); return }
    const tx = $('[data-bulle="texte"]', b); if (tx) tx.textContent = `${el.dataset.terme} : ${def}`
    b.dataset.terme = el.dataset.terme
    b.classList.add('ouvert')
  }

  function choisirMontage(mode) {
    if (etat.montage === 'atelier' && mode !== 'atelier' && optionsAtelier().length) {
      const m = modale('montage')
      if (m) {
        m.dataset.vers = mode
        remplir(liste('alerte-montage', m), optionsAtelier().map((o) => ligneRecap(o.nom, eurosOu(R.prixOption(o, etat, cat)))))
        ouvrirModale('montage'); return
      }
    }
    etat.montage = mode; rendre()
  }

  function recommencer() {
    effacer()
    etat = { ...R.etatVide(), ui: { groupe: 'kit' }, packs: {}, v: 11 }
    recherche = ''; voletSlug = null
    rendre()
  }

  const ACTIONS = {
    precedent() {
      const gp = groupePrecedent()
      if (gp) { ouvrirGroupe(gp.id); return }
      if (etat.etape <= 0) return
      if (etat.etape === 3 && etat.demande) { const r = etat.etapeDemande ?? 0; etat.demande = null; allerA(r); return }
      allerA(etat.etape - 1)
    },
    suivant() {
      const gs = groupeSuivant()
      if (gs) { ouvrirGroupe(gs.id); return }
      if (!etapeComplete()) return
      if (etat.etape === 3) { envoyerFormulaire(form); return }
      if (etat.etape === 2) capture.capturer(etat)
      allerA(etat.etape + 1)
    },
    /** Lien au-dessus du titre : l'étape précédente (Toutes les marques, Véhicule, Votre configuration). */
    'retour-etape'() {
      const c = etapePrecedente(); if (c === null) return
      if (etat.etape === 3 && etat.demande) etat.demande = null
      voletSlug = null; resumeOuvert = false
      allerA(c)
    },
    // Le volet « Résumé » remplace la fenêtre ; elle reste en repli tant que le volet n'est pas sur la page.
    detail() {
      if (!$('[data-zone="resume"]', racine)) { ouvrirModale('devis'); return }
      if (!resumeOuvert) capture.capturer(etat, true)
      resumeOuvert = !resumeOuvert; voletSlug = null; rendre()
    },
    'fermer-resume'() { resumeOuvert = false; rendre() },
    'comparer-kits'() { ouvrirComparatif() },
    'assistant-ajouter'() { ajouterAssistant() },
    'choisir-kit'(t) {
      const s = t.dataset.kitChoix
      if (s && etat.kit !== s) { etat.kit = s; etat.options = {}; etat.versions = {}; etat.cases = {}; etat.packs = {} }
      fermerModale(t.closest('dialog')); rendre()
    },
    recommencer() { if (modale('zero')) ouvrirModale('zero'); else recommencer() },
    // Lien de 1.2 : on revient en 1.1 sur le bloc « marque, modèle, année, longueur » ; la demande part de son bouton.
    'hors-liste'() { etat.horsListe = true; etat.marque = null; etat.demande = null; allerA(0); $('[data-libre="marque"]', racine)?.focus() },
    // « Je ne connais pas ma longueur » : le visiteur a un véhicule, il lui manque la longueur (pas une demande « sans véhicule »).
    'longueur-inconnue'() { etat.demande = 'longueur'; etat.etapeDemande = etat.etape; allerA(3) },
    'ouvrir-hors-liste'() {
      etat.horsListe = !etat.horsListe; if (etat.horsListe) etat.marque = null; rendre()
      if (!etat.horsListe) return
      // La tuile est en bas de la grille des marques, le formulaire au-dessus : on y remonte, puis le curseur va dans « Marque ».
      $('[data-bloc="hors-liste"]', racine)?.scrollIntoView?.({ block: 'start', behavior: 'smooth' })
      $('[data-libre="marque"]', racine)?.focus({ preventScroll: true })
    },
    'demande-sur-mesure'() { etat.horsListe = true; etat.demande = 'sur-mesure'; etat.etapeDemande = etat.etape; allerA(3) },
    'demande-conseil'() { etat.demande = 'conseil'; etat.etapeDemande = etat.etape; allerA(3) },
    recherche() { const c = $('[data-recherche]', racine); c?.closest('.cfg_nav')?.classList.add('cherche'); c?.focus() },
    'effacer-recherche'() { recherche = ''; const c = $('[data-recherche]', racine); if (c) c.value = ''; rendre() },
    'basculer-sous'(t) { etat.ui.sous = etat.ui.sous === t.dataset.cle ? '' : t.dataset.cle; rendre() },
    'basculer-pack'(t) { basculerPack(t.dataset.pack) },
    'basculer-choix'(t) {
      const g = CHOIX_EXCLUSIFS.find((x) => x.id === t.dataset.exclusif); if (!g) return
      const membres = optionsDuGroupe(g).filter((o) => dispo(o).etat === 'ok')
      const pris = membres.find((o) => etat.options[o.slug])
      if (pris) decocher(pris.slug); else if (membres[0]) cocher(membres[0].slug)
      rendre()
    },
    volet(t) { const s = t.dataset.option ?? t.closest('[data-option]')?.dataset.option; voletSlug = voletSlug === s ? null : s; rendre() },
    'fermer-volet'() { voletSlug = null; rendre() },
    /** « Voir dans le van » : la caméra cadre la pièce ; sur petit écran le panneau se ferme pour laisser voir la 3D. */
    'volet-3d'() {
      const slug = voletSlug; if (!slug) return
      if (doc.defaultView?.matchMedia?.('(max-width: 991px)').matches) { voletSlug = null; rendre() }
      scene3d()?.viserOption?.(id3d(slug))
    },
    'volet-basculer'() {
      const o = cat.par.options.get(voletSlug); if (!o) return
      if (o === R.optVasp(cat)) { etat.vasp = !etat.vasp; rendre() } else basculerOption(o.slug)
    },
    'fermer-modale'(t) { fermerModale(t.closest('dialog')) },
    'fermer-bulle'(t) { t.closest('[data-zone="bulle"]')?.classList.remove('ouvert') },
  }

  const SELECTEUR = ['action', 'situation', 'marque', 'longueur', 'kit', 'finition', 'montage', 'version', 'case', 'nuance', 'decor', 'famille', 'exemple', 'autonomie', 'modele', 'vasp',
    'onglet', 'ouvrir-groupe', 'aller-groupe', 'montage-alerte', 'zero', 'sauver', 'option', 'reco', 'proposition', 'agencement'].map((k) => `[data-${k}]`).join(',')

  /** Copie de la configuration quand un changement de véhicule va l'effacer et qu'elle porte de vrais choix (KAP-039). */
  function configurationAGarder() {
    const choix = Object.values(etat.options ?? {}).some(Boolean) || (etat.finition && etat.finition !== 'soft') || (etat.kit && etat.kit !== 'travel')
    return etat.vehicule && choix ? structuredClone(etat) : null
  }
  function prevenirChangement(avant) {
    if (avant) toast('Véhicule changé\u00a0: vos choix de kit et d’options sont à refaire.', () => { etat = avant; rendre() })
  }

  function surClic(ev) {
    if (ev.target === $('[data-zone="volet-fond"]', racine)) { voletSlug = null; resumeOuvert = false; rendre(); return }
    if (ev.target.tagName === 'DIALOG') { fermerModale(ev.target); return }      // clic sur le fond de la modale
    const terme = ev.target.closest?.('[data-terme]')
    if (terme && racine.contains(terme)) { ev.preventDefault(); ev.stopPropagation(); ouvrirBulle(terme); return }
    const t = ev.target.closest(SELECTEUR)
    if (!t || !racine.contains(t)) return
    if (t.tagName === 'A' && (t.getAttribute('href') ?? '#') === '#') ev.preventDefault()   // bloc lien Webflow : pas de saut en haut de page
    const ds = t.dataset
    if (ds.action) {
      if (t.classList.contains('bloque')) { if (ds.action === 'suivant') { ev.preventDefault(); toast(raisonBlocage()) } return }
      if (ACTIONS[ds.action]) { ev.preventDefault(); ACTIONS[ds.action](t) }
      return
    }
    if (ds.proposition === 'oui' || ds.proposition === 'non') { repondreProposition(ds.proposition === 'oui'); return }
    if (ds.allerGroupe !== undefined) { fermerModale(t.closest('dialog')); resumeOuvert = false; ouvrirGroupe(ds.allerGroupe, ds.sous); return }
    if (ds.sauver !== undefined) { ev.preventDefault(); if (ds.sauver === 'lien') copierLien(); else if (ds.sauver === 'partager') partagerConfig(); else if (ds.sauver === 'pdf') telechargerPdf(); else if (ds.sauver === 'email') ouvrirSauvegarde(); else if (ds.sauver === 'envoyer') envoyerSauvegarde(); return }
    if (t.classList.contains('bloque') && ds.option === undefined) return
    if (ds.situation !== undefined) { etat.situation = ds.situation; etat.demande = null; rendre(); return }
    if (ds.reco !== undefined) {
      const x = cat.par.vehicules.get(ds.reco); if (!x) return
      const avant = configurationAGarder(), ls = x.longueurs ?? []
      if (etat.vehicule !== x.slug) Object.assign(etat, { marque: x.marque, vehicule: x.slug, longueur: null, kit: null, finition: null, montage: null, options: {}, versions: {}, cases: {}, packs: {}, ui: { groupe: 'kit' } })
      if (ls.length === 1) etat.longueur = ls[0].slug
      etat.horsListe = false; etat.demande = null; allerA(1)
      const carte = $(`[data-vehicule="${x.slug}"]`, racine)      // KAP-040 : la carte du modèle recommandé, prête pour le choix de la longueur
      carte?.scrollIntoView?.({ block: 'center' }); carte?.focus?.({ preventScroll: true })
      prevenirChangement(avant); return
    }
    if (ds.marque !== undefined) {
      const avant = etat.marque !== ds.marque ? configurationAGarder() : null
      if (etat.marque !== ds.marque) Object.assign(etat, { marque: ds.marque, vehicule: null, longueur: null, kit: null, finition: null, montage: null, options: {}, versions: {}, cases: {}, packs: {} })
      etat.horsListe = false; etat.demande = null; allerA(1); prevenirChangement(avant); return
    }
    if (ds.longueur !== undefined) {
      const x = cat.par.vehicules.get(ds.vehicule); if (!x || x.statut === 'a-creer') return
      const avant = etat.vehicule !== x.slug ? configurationAGarder() : null
      if (etat.vehicule !== x.slug) Object.assign(etat, { vehicule: x.slug, kit: null, finition: null, montage: null, options: {}, versions: {}, cases: {}, packs: {}, ui: { groupe: 'kit' } })
      etat.longueur = ds.longueur; etat.demande = null; rendre(); prevenirChangement(avant); return
    }
    if (ds.kit !== undefined) {
      if (etat.kit !== ds.kit) { etat.kit = ds.kit; etat.options = {}; etat.versions = {}; etat.cases = {}; etat.packs = {} }
      rendre(); return
    }
    if (ds.exemple !== undefined) { appliquerExemple(ds.exemple); return }
    if (ds.autonomie !== undefined) { etat.ui.autonomie = etat.ui.autonomie === ds.autonomie ? null : ds.autonomie; rendre(); return }
    if (ds.finition !== undefined) { etat.finition = ds.finition; rendre(); return }
    if (ds.agencement !== undefined) { etat.agencement = ds.agencement; rendre(); return }
    if (ds.montageAlerte !== undefined) {
      const m = t.closest('dialog'); fermerModale(m)
      if (ds.montageAlerte === 'retirer') { for (const o of optionsAtelier()) decocher(o.slug); etat.montage = m?.dataset.vers || 'soi-meme'; rendre() }
      return
    }
    if (ds.montage !== undefined) { choisirMontage(ds.montage); return }
    if (ds.zero !== undefined) { fermerModale(t.closest('dialog')); if (ds.zero === 'ok') recommencer(); return }
    if (ds.version !== undefined) { const o = optionDuChoix(t); if (o) { prendreDepuisVolet(t, o); etat.versions[o] = ds.version; rendre() } return }
    if (ds.case !== undefined) {
      const o = optionDuChoix(t); if (!o) return
      const prise = prendreDepuisVolet(t, o)      // l'option vient d'être ajoutée : l'ajout cliqué est gardé, pas retiré
      const l = new Set(etat.cases[o] ?? []); if (l.has(ds.case) && !prise) l.delete(ds.case); else l.add(ds.case)
      etat.cases[o] = [...l]; rendre(); return
    }
    if (ds.nuance !== undefined) {
      if (etat.attributs[ds.nuance] !== ds.valeur) etat.attributs[ds.nuance + '_decor'] = ''
      etat.attributs[ds.nuance] = ds.valeur; rendre(); return
    }
    if (ds.decor !== undefined) { etat.attributs[ds.decor + '_decor'] = ds.valeur; etat.attributs[ds.decor] = ds.gamme; rendre(); return }
    if (ds.famille !== undefined) { etat.ui.familles ??= {}; etat.ui.familles[ds.famille] = ds.valeur; rendre(); return }
    if (ds.modele !== undefined) { if (!etat.options[ds.modele]) { cocher(ds.modele); rendre() } return }
    if (ds.vasp !== undefined) { etat.vasp = !etat.vasp; rendre(); return }
    if (ds.onglet !== undefined) { ouvrirGroupe(ds.onglet); return }
    if (ds.ouvrirGroupe !== undefined) { if (etat.ui.groupe === ds.ouvrirGroupe) return; ouvrirGroupe(ds.ouvrirGroupe); return }
    if (ds.option !== undefined) {
      if (ev.target.closest('[data-champ="suite"]')) return
      basculerOption(ds.option)
    }
  }

  /** Entrée et Espace activent les éléments cliquables qui ne sont pas de vrais boutons. */
  function surTouche(ev) {
    if (ev.key === 'Escape' && (voletSlug || resumeOuvert)) { voletSlug = null; resumeOuvert = false; rendre(); return }
    if (ev.key !== 'Enter' && ev.key !== ' ') return
    const t = ev.target
    if (!t.matches?.('a[role="button"], [role="checkbox"], [role="radio"], div[role="button"], span[role="button"]')) return
    ev.preventDefault(); t.click()
  }

  function surSaisie(ev) {
    const el = ev.target.closest?.('[data-coord]')
    if (!el) return
    etat.coordonnees ??= {}
    etat.coordonnees[el.dataset.coord] = el.type === 'checkbox' ? el.checked : el.value
    sauver(etat)
    majEnvoi()
  }

  /** Webflow affiche le bloc de confirmation après l'envoi : on passe à l'étape 3.2. */
  function surveillerEnvoi() {
    const conf = $('[data-zone="confirmation"]', racine)
    const MO = doc.defaultView?.MutationObserver
    if (!conf || !MO) return
    new MO(() => {
      const visible = conf.style.display && conf.style.display !== 'none'
      if (visible && etat.etape !== 4) { etat.envoye = etat.reference; allerA(4) }
    }).observe(conf, { attributes: true, attributeFilter: ['style', 'class'] })
  }

  accessibles(racine)
  racine.addEventListener('click', surClic)
  racine.addEventListener('keydown', surTouche)
  const champRecherche = $('[data-recherche]', racine)
  champRecherche?.addEventListener('input', () => { recherche = champRecherche.value; appliquerRecherche() })
  champRecherche?.addEventListener('focusout', () => {      // champ vide et quitté : la loupe seule revient
    doc.defaultView.setTimeout(() => { const n = champRecherche.closest('.cfg_nav'); if (n && !champRecherche.value && !n.contains(doc.activeElement)) n.classList.remove('cherche') }, 200)
  })
  champRecherche?.closest('form')?.addEventListener('submit', (ev) => { ev.preventDefault(); ev.stopPropagation() })   // pas d'envoi Webflow
  form?.addEventListener('input', surSaisie)
  form?.addEventListener('change', surSaisie)
  // Véhicule hors liste (étape 1.1) : saisie libre gardée dans l'état, jamais envoyée par ce formulaire.
  const formLibre = $('[data-form="hors-liste"]', racine)
  // Champs du véhicule hors liste : même dessin que les coordonnées (classe Webflow cfg-champ), libellés reliés, clavier adapté (15/12).
  for (const c of $$('[data-libre]', formLibre ?? racine)) {
    c.classList.add('cfg-champ'); c.setAttribute('autocomplete', 'off'); c.setAttribute('enterkeyhint', c.dataset.libre === 'longueur' ? 'done' : 'next')
    const lib = c.previousElementSibling
    if (lib?.tagName === 'LABEL' && c.id) lib.htmlFor = c.id
    if (c.dataset.libre === 'annee') { c.setAttribute('inputmode', 'numeric'); c.maxLength = 4 }
  }
  formLibre?.addEventListener('input', (ev) => {
    const c = ev.target.closest?.('[data-libre]'); if (!c) return
    etat.vehiculeLibre ??= {}; etat.vehiculeLibre[c.dataset.libre] = c.value
    sauver(etat); majLibre()
  })
  formLibre?.addEventListener('submit', (ev) => { ev.preventDefault(); ev.stopPropagation(); if (!$('[data-action="demande-sur-mesure"]', racine)?.classList.contains('bloque')) ACTIONS['demande-sur-mesure']() })
  form?.addEventListener('change', surSaisie)
  surveillerEnvoi()

  return {
    rendre,
    etat: () => etat,
    remplacer(e) { etat = e; rendre() },
    /** État venu d'un autre onglet (événement « storage ») : affiché sans être enregistré de nouveau. */
    recevoir(e) { etat = e; recu = true; try { rendre() } finally { recu = false } },
    modifier(fn) { fn(etat); rendre() },
    allerA,
    ouvrirGroupe,
    basculerOption,
    lienConfig,
  }
}
