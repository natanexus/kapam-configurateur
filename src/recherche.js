/* Recherche du site : panneau ouvert depuis la nav (suggestions) et page de résultats (filtres par type).
   Les résultats sont des cartes Webflow natives ([data-resultat]) : le script les trie, les masque et les compte. */

/** Types de résultat, dans l'ordre de pertinence à score égal. */
export const TYPES = ['kit', 'accessoire', 'piece', 'van', 'realisation', 'page']
export const PAR_PAGE = 6
export const NB_SUGGESTIONS = 4

/** Libellés des types : badge au singulier, filtre au pluriel (titre « 4 résultats dans Kits »). */
export const LIBELLES = {
  kit: ['Kit', 'Kits'],
  accessoire: ['Accessoire', 'Accessoires'],
  piece: ['Pièce & électricité', 'Pièces & électricité'],
  van: ['Van à vendre', 'Vans à vendre'],
  realisation: ['Réalisation', 'Réalisations'],
  page: ['Page', 'Pages'],
}

const STATUTS_MASQUES = /retir|cr[ée]er/i

/** Minuscules, sans accents ni ponctuation : « Clé en main » → « cle en main ». */
export const normaliser = (s) => String(s ?? '')
  .normalize('NFD').replace(/[̀-ͯ]/g, '')
  .toLowerCase().replace(/[’'`]/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim()

/** Mots de la requête ; le pluriel simple est ignoré à partir de 4 lettres (« kits » trouve « kit »). */
export const mots = (requete) => normaliser(requete).split(' ').filter(Boolean)
  .map((m) => (m.length > 3 ? m.replace(/[sx]$/, '') : m))

/** 2240 → « 2 240 € », « 49 900 € » inchangé, « 79.5 » → « 79,50 € ». */
export function formaterPrix(brut) {
  const texte = String(brut ?? '').trim()
  if (!texte || /€/.test(texte)) return texte
  const n = Number(texte.replace(/[\s  ]/g, '').replace(',', '.'))
  if (!Number.isFinite(n)) return texte
  return n.toLocaleString('fr-FR', { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 })
    .replace(/[   ]/g, ' ') + ' €'
}

const texteDe = (el, champ) => el.querySelector(`[data-champ="${champ}"]`)?.textContent.trim() ?? ''

/** Adresse d'une carte : son lien s'il est réel, sinon dossier de la collection (data-base) + slug. */
export function adresse(carte) {
  const lien = carte.matches('a') ? carte : carte.querySelector('a')
  const href = lien?.getAttribute('href')
  if (href && href !== '#') return href
  const base = carte.closest('[data-base]')?.getAttribute('data-base')
  const slug = carte.getAttribute('data-slug')
  return base && slug ? `${base.replace(/\/$/, '')}/${slug}` : ''
}

/** Lit les cartes [data-resultat] d'un document (la page courante ou la page de résultats téléchargée). */
export function lireIndex(racine) {
  const index = []
  racine.querySelectorAll('[data-resultat]').forEach((carte, position) => {
    const type = carte.getAttribute('data-resultat')
    const titre = texteDe(carte, 'titre')
    const url = adresse(carte)
    if (!TYPES.includes(type) || !titre || !url) return
    if (STATUTS_MASQUES.test(carte.getAttribute('data-statut') ?? '')) return
    const description = texteDe(carte, 'description')
    const libelle = LIBELLES[type]
    index.push({
      type, titre, description, url, position, carte,
      titreNorm: normaliser(titre),
      texteNorm: normaliser([titre, description, libelle[0], libelle[1], texteDe(carte, 'ligne3'), carte.getAttribute('data-texte')].join(' ')),
    })
  })
  return index
}

/** Le terme commence un mot du texte (« lit » ne trouve plus « utilitaire »). Jusqu'à 3 lettres, `entier` demande le mot entier (« lit », « lits »). */
export function contient(texte, m, entier = false) {
  const t = ` ${texte} `
  return entier && m.length <= 3 ? t.includes(` ${m} `) || t.includes(` ${m}s `) : t.includes(` ${m}`)
}

/** Une faute au plus (lettre en trop, manquante ou changée) entre le terme et le début d'un mot. */
export function presque(m, mot) {
  if (m[0] !== mot[0]) return false
  for (const w of [mot, mot.slice(0, m.length - 1), mot.slice(0, m.length), mot.slice(0, m.length + 1)]) {
    if (Math.abs(w.length - m.length) > 1) continue
    let i = 0
    while (i < m.length && i < w.length && m[i] === w[i]) i += 1
    if (m.slice(i + 1) === w.slice(i) || m.slice(i) === w.slice(i + 1) || m.slice(i + 1) === w.slice(i + 1)) return true
  }
  return false
}

/** Noms d'usage absents des fiches : « Transporter » est écrit « VW T5 / T6 / T7 » dans le CMS. */
const SYNONYMES = { transporter: ['t4', 't5', 't6', 't7'], vw: ['volkswagen'], volkswagen: ['vw'] }

/** Score d'une entrée pour une liste de mots (0 = hors résultats). Tous les mots doivent être trouvés. */
export function score(entree, liste, trouve = contient) {
  if (!liste.length) return 0
  if (!liste.every((m) => trouve(entree.texteNorm, m) || (SYNONYMES[m] ?? []).some((x) => contient(entree.texteNorm, x)))) return 0
  const requete = liste.join(' ')
  let s = 10
  if (liste.every((m) => entree.titreNorm.includes(m))) s += 40
  if (entree.titreNorm.includes(requete)) s += 20
  if (entree.titreNorm.startsWith(requete)) s += 20
  if (entree.titreNorm.split(' ').some((mot) => liste.includes(mot))) s += 5
  return s
}

/** Résultats triés : score, puis ordre des types, puis ordre de la page. */
export function chercher(index, requete) {
  const liste = mots(requete)
  // Du plus strict au plus large : mot entier pour les termes courts, puis début de mot, puis une faute de frappe (5 lettres et plus).
  const essais = [
    (t, m) => contient(t, m, true),
    contient,
    (t, m) => contient(t, m) || (m.length >= 5 && t.split(' ').some((mot) => presque(m, mot))),
  ]
  let notes = []
  for (const trouve of essais) {
    notes = index.map((entree) => ({ entree, s: score(entree, liste, trouve) })).filter((r) => r.s > 0)
    if (notes.length) break
  }
  return notes
    .sort((a, b) => b.s - a.s
      || TYPES.indexOf(a.entree.type) - TYPES.indexOf(b.entree.type)
      || a.entree.position - b.entree.position)
    .map((r) => r.entree)
}

/** Nombre de résultats par type, plus « tout ». */
export function compter(resultats) {
  const n = { tout: resultats.length }
  TYPES.forEach((t) => { n[t] = 0 })
  resultats.forEach((r) => { n[r.type] += 1 })
  return n
}

const pluriel = (n, mot) => `${n} ${mot}${n > 1 ? 's' : ''}`

/** « 9 résultats pour « kit » », « 4 résultats dans Kits pour « kit » ». */
export const titreResultats = (n, requete, type) => `${pluriel(n, 'résultat')}${type && type !== 'tout' ? ` dans ${LIBELLES[type][1]}` : ''} pour « ${requete.trim()} »`

/** Adresse de la page de résultats pour une requête. */
export function adresseRecherche(page, requete, type) {
  const p = new URLSearchParams()
  if (requete.trim()) p.set('q', requete.trim())
  if (type && type !== 'tout') p.set('type', type)
  const s = p.toString()
  return s ? `${page}?${s}` : page
}

/** N'affiche que les blocs [data-si] dont la liste contient l'état courant. */
function montrerEtat(racine, etat) {
  racine.querySelectorAll('[data-si]').forEach((el) => {
    el.hidden = !el.getAttribute('data-si').split(/\s+/).includes(etat)
  })
  racine.setAttribute('data-etat', etat)
}

/** Texte d'invite de secours : `data-placeholder` quand le champ Webflow n'en a pas. */
function inviter(champ) {
  const texte = champ?.getAttribute('data-placeholder')
  if (champ && texte && !champ.getAttribute('placeholder')) champ.setAttribute('placeholder', texte)
}

/* ---------- Page de résultats ---------- */

export function creerPage({ racine, document, window }) {
  const champ = racine.querySelector('[data-recherche-champ]')
  inviter(champ)
  const index = lireIndex(racine)
  const filtres = [...racine.querySelectorAll('[data-filtre-type]')]
  const etat = { requete: '', type: 'tout', affiches: PAR_PAGE }

  // Mise en forme des cartes, une fois : adresse, prix, troisième ligne vide.
  index.forEach((e) => {
    const lien = e.carte.matches('a') ? e.carte : e.carte.querySelector('a')
    if (lien) lien.setAttribute('href', e.url)
    const prix = e.carte.querySelector('[data-champ="prix"]')
    if (prix) {
      const brut = prix.textContent.trim()
      if (brut) prix.textContent = formaterPrix(brut)
      else { const l3 = e.carte.querySelector('[data-champ="ligne3"]'); if (l3) l3.hidden = true }
    }
  })
  // Cartes hors index (statut retiré, sans titre) : jamais affichées.
  const connues = new Set(index.map((e) => e.carte))
  racine.querySelectorAll('[data-resultat]').forEach((c) => { if (!connues.has(c)) enveloppe(c).hidden = true })

  function enveloppe(carte) { return carte.closest('.w-dyn-item') ?? carte }

  function lireUrl() {
    const p = new URLSearchParams(window.location.search)
    etat.requete = p.get('q') ?? p.get('query') ?? ''
    const t = p.get('type')
    etat.type = TYPES.includes(t) ? t : 'tout'
    etat.affiches = PAR_PAGE
    if (champ) champ.value = etat.requete
  }

  function ecrireUrl() {
    const url = adresseRecherche(window.location.pathname, etat.requete, etat.type)
    window.history.replaceState(null, '', url)
  }

  function rendre() {
    const requete = etat.requete.trim()
    if (!requete) {
      index.forEach((e) => { enveloppe(e.carte).hidden = true })
      montrerEtat(racine, 'initial')
      return
    }
    const tous = chercher(index, requete)
    const n = compter(tous)
    if (etat.type !== 'tout' && !n[etat.type]) etat.type = 'tout'
    const liste = etat.type === 'tout' ? tous : tous.filter((r) => r.type === etat.type)
    const visibles = liste.slice(0, etat.affiches)

    index.forEach((e) => { enveloppe(e.carte).hidden = true })
    visibles.forEach((e, i) => {
      const el = enveloppe(e.carte)
      el.hidden = false
      el.style.order = String(i)
    })

    filtres.forEach((f) => {
      const type = f.getAttribute('data-filtre-type')
      const actif = type === etat.type
      f.classList.toggle('is-actif', actif)
      f.setAttribute('aria-pressed', String(actif))
      f.hidden = type !== 'tout' && !n[type]
      const compteur = f.querySelector('[data-champ="compteur"]')
      if (compteur) compteur.textContent = `(${n[type] ?? 0})`
    })

    racine.querySelectorAll('[data-champ="titre-resultats"]').forEach((el) => { el.textContent = titreResultats(liste.length, requete, etat.type) })
    racine.querySelectorAll('[data-champ="titre-vide"]').forEach((el) => { el.textContent = `Aucun résultat pour « ${requete} »` })
    racine.querySelectorAll('[data-champ="compteur-affiches"]').forEach((el) => {
      el.textContent = `${pluriel(visibles.length, 'résultat')} sur ${liste.length} affiché${visibles.length > 1 ? 's' : ''}`
    })
    montrerEtat(racine, tous.length ? 'resultats' : 'vide')
    racine.querySelectorAll('[data-bloc="charger-plus"]').forEach((el) => { el.hidden = visibles.length >= liste.length })
  }

  let minuteur = 0
  function saisir(valeur) {
    etat.requete = valeur
    etat.affiches = PAR_PAGE
    rendre()
    window.clearTimeout(minuteur)
    minuteur = window.setTimeout(ecrireUrl, 300)
  }

  champ?.addEventListener('input', () => saisir(champ.value))
  champ?.closest('form')?.addEventListener('submit', (e) => { e.preventDefault(); e.stopPropagation(); ecrireUrl() }, true)
  champ?.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); ecrireUrl() } })

  racine.addEventListener('click', (e) => {
    const filtre = e.target.closest('[data-filtre-type]')
    if (filtre && racine.contains(filtre)) {
      e.preventDefault()
      etat.type = filtre.getAttribute('data-filtre-type')
      etat.affiches = PAR_PAGE
      rendre()
      ecrireUrl()
      return
    }
    const tag = e.target.closest('[data-recherche-tag]')
    if (tag && racine.contains(tag)) {
      e.preventDefault()
      const valeur = tag.getAttribute('data-recherche-tag') || tag.textContent.trim()
      if (champ) champ.value = valeur
      etat.type = 'tout'
      saisir(valeur)
      champ?.focus({ preventScroll: true })
      return
    }
    if (e.target.closest('[data-action="charger-plus"]')) {
      e.preventDefault()
      etat.affiches += PAR_PAGE
      rendre()
    }
  })

  window.addEventListener('popstate', () => { lireUrl(); rendre() })

  return { etat, index, rendre, demarrer() { lireUrl(); rendre() } }
}

/* ---------- Panneau de la nav ---------- */

export function creerPanneau({ racine, document, window, chargerIndex }) {
  const champ = racine.querySelector('[data-recherche-champ]')
  inviter(champ)
  const liste = racine.querySelector('[data-liste="suggestions"]')
  const gabarit = racine.querySelector('[data-gabarit="suggestion"]')
  const page = racine.getAttribute('data-page') || '/recherche'
  const html = document.documentElement
  let index = null
  let declencheur = null
  let attente = null

  gabarit?.remove()

  /** Index : cartes de la page courante si elle en a, sinon page de résultats téléchargée une fois. */
  function preparer() {
    if (index) return Promise.resolve(index)
    attente ??= Promise.resolve(chargerIndex()).then((i) => { index = i; return i }, () => { index = []; return index })
    return attente
  }

  function rendre() {
    const requete = champ?.value.trim() ?? ''
    if (!requete) { montrerEtat(racine, 'initial'); return }
    if (!index) { preparer().then(rendre); montrerEtat(racine, 'initial'); return }
    const resultats = chercher(index, requete)
    if (liste && gabarit) {
      liste.querySelectorAll('[data-suggestion]').forEach((el) => el.remove())
      resultats.slice(0, NB_SUGGESTIONS).forEach((r) => {
        const el = gabarit.cloneNode(true)
        el.removeAttribute('data-gabarit')
        el.setAttribute('data-suggestion', r.type)
        el.hidden = false
        const lien = el.matches('a') ? el : el.querySelector('a')
        lien?.setAttribute('href', r.url)
        const libelle = el.querySelector('[data-champ="libelle"]') ?? el
        libelle.textContent = `${r.titre} — ${LIBELLES[r.type][0]}`
        liste.append(el)
      })
    }
    racine.querySelectorAll('[data-action="voir-tout"]').forEach((el) => {
      el.setAttribute('href', adresseRecherche(page, requete))
      const texte = el.querySelector('[data-champ="voir-tout"]') ?? el
      texte.textContent = resultats.length > 1
        ? `Voir les ${resultats.length} résultats pour « ${requete} »`
        : `Voir le résultat pour « ${requete} »`
    })
    racine.querySelectorAll('[data-champ="aucune"]').forEach((el) => { el.textContent = `Aucun résultat pour « ${requete} »` })
    montrerEtat(racine, resultats.length ? 'suggestions' : 'aucune')
  }

  const estOuvert = () => racine.classList.contains('is-ouvert')

  function ouvrir(source) {
    declencheur = source ?? null
    racine.classList.add('is-ouvert')
    racine.removeAttribute('aria-hidden')
    html.classList.add('recherche-ouverte')
    preparer()
    rendre()
    champ?.focus({ preventScroll: true })
    champ?.select?.()
  }

  function fermer() {
    if (!estOuvert()) return
    racine.classList.remove('is-ouvert')
    racine.setAttribute('aria-hidden', 'true')
    html.classList.remove('recherche-ouverte')
    declencheur?.focus?.({ preventScroll: true })
  }

  function lancer() {
    const requete = champ?.value.trim() ?? ''
    if (requete) window.location.assign(adresseRecherche(page, requete))
  }

  champ?.addEventListener('input', rendre)
  champ?.closest('form')?.addEventListener('submit', (e) => { e.preventDefault(); e.stopPropagation(); lancer() }, true)

  racine.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && e.target === champ) { e.preventDefault(); lancer(); return }
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return
    const liens = [...racine.querySelectorAll('[data-suggestion] a, a[data-suggestion], a[data-action="voir-tout"]')].filter((a) => !a.closest('[hidden]'))
    if (!liens.length) return
    e.preventDefault()
    const i = liens.indexOf(document.activeElement)
    const suivant = e.key === 'ArrowDown' ? i + 1 : i - 1
    if (suivant < 0 || suivant >= liens.length) champ?.focus({ preventScroll: true })
    else liens[suivant].focus({ preventScroll: true })
  })

  racine.addEventListener('click', (e) => {
    if (e.target.closest('[data-recherche-fermer]')) { e.preventDefault(); fermer(); return }
    const tag = e.target.closest('[data-recherche-tag]')
    if (tag && champ) {
      e.preventDefault()
      champ.value = tag.getAttribute('data-recherche-tag') || tag.textContent.trim()
      rendre()
      champ.focus({ preventScroll: true })
    }
  })

  document.addEventListener('click', (e) => {
    const source = e.target.closest?.('#search-btn, #search-btn-mobile, [data-recherche-ouvrir]')
    if (!source) return
    e.preventDefault()
    if (estOuvert()) fermer()
    else ouvrir(source)
  })
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && estOuvert()) fermer() })
  // Le téléchargement de l'index commence dès que la souris ou le clavier approche du bouton.
  const amorcer = (e) => { if (e.target.closest?.('#search-btn, #search-btn-mobile, [data-recherche-ouvrir]')) preparer() }
  document.addEventListener('pointerover', amorcer)
  document.addEventListener('focusin', amorcer)
  window.addEventListener('pageshow', (e) => { if (e.persisted) fermer() })

  montrerEtat(racine, 'initial')
  return { ouvrir, fermer, rendre, preparer, estOuvert }
}

/** Télécharge la page de résultats et lit ses cartes. */
export async function telechargerIndex(page, { fetch, DOMParser }) {
  const reponse = await fetch(page, { credentials: 'same-origin' })
  if (!reponse.ok) throw new Error(`Recherche : ${page} a répondu ${reponse.status}`)
  const doc = new DOMParser().parseFromString(await reponse.text(), 'text/html')
  return lireIndex(doc).map(({ carte, ...entree }) => entree)
}
