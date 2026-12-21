/**
 * Filtres des pages catégorie de la boutique : « Kits d'aménagement » (mode kits) et « Accessoires » (mode produits).
 * Les cartes sont rendues par Webflow (liste CMS) ; le script ne fait que les masquer,
 * les réordonner, paginer et compléter prix et chip selon le véhicule choisi.
 *
 * Contrat avec la page Webflow (attributs) :
 *   [data-boutique="kits"|"produits"]  racine ; choisit le mode (voir MODES)
 *   [data-mot="équipement"]            facultatif, sur la racine : mot des compteurs et du message vide
 *                                      à la place de celui du mode (singulier, pluriel en « s »)
 *   [data-carte="kit"] data-kit=…     carte d'un kit ; [data-champ="prix"|"chip"|"badge"|"nom"]
 *   [data-carte="produit"] data-produit=…   carte d'un accessoire (mêmes champs)
 *   [data-tuile-edito="6"]            tuile éditoriale unique, une fois par page : après la 6e carte visible (ou la dernière s'il y en a moins)
 *   [data-liste="pagination"]         boutons de page (12 par page en mode produits)
 *   [data-select] > [data-champ="libelle-select"] + select   boîte visible d'un select (texte recopié, classe desactive)
 *   [data-filtre="…"]                 contrôles : recherche, marque, modele, longueur (select),
 *                                     agencement, finition, budget, delai (boutons data-valeur), pose (switch), tri
 *   [data-groupe="…"] > [data-action="plier"] + .boutique_groupe_corps   accordéons, tous fermés au chargement (« + » fermé, « − » ouvert)
 *   [data-liste="chips"]              chips des filtres actifs
 *   [data-champ="compteur"|"compteur-haut"|"etat-filtres"]
 *   [data-bloc="aucun-resultat"]      bloc vide, [data-champ="justification"]
 *   [data-action="tout-effacer"|"filtres"]
 */
import { slugifier, compatiblePlateforme, lignesPrixOption } from './catalogue.js'
import { num, remiseLigne } from './regles.js'
import { meilleure, remiser, barrer } from './remise.js'
import { PLATEFORME_VW_T5 } from './config.js'
import { euros, pluriel } from './format.js'
import { TEXTES } from './config.js'

/* ------------------------------------------------------------------ état --- */

export const filtresVides = () => ({
  recherche: '', marque: null, vehicule: null, longueur: null,
  agencement: [], finition: [], type: [], kit: [], budget: [], delai: [], pose: false, tri: 'pertinence', page: 1,
})

/** Groupes à cases cumulables : agencement et finition sur la page Kits, type et kit sur la page Accessoires. */
const GROUPES_CASES = ['agencement', 'finition', 'type', 'kit', 'budget', 'delai']
const CLES_URL = { recherche: 'q', marque: 'marque', vehicule: 'modele', longueur: 'longueur', agencement: 'agencement', finition: 'finition', type: 'type', kit: 'kit', budget: 'budget', delai: 'delai', pose: 'pose', tri: 'tri', page: 'page' }
export const PAR_PAGE = 12

export function filtresDepuisUrl(search) {
  const p = new URLSearchParams(search)
  const f = filtresVides()
  for (const [cle, nom] of Object.entries(CLES_URL)) {
    const v = p.get(nom)
    if (v == null || v === '') continue
    if (GROUPES_CASES.includes(cle)) f[cle] = v.split(',').filter(Boolean)
    else if (cle === 'pose') f.pose = v === '1'
    else if (cle === 'page') f.page = Math.max(1, Number(v) || 1)
    else f[cle] = v
  }
  return f
}

export function filtresVersUrl(f) {
  const p = new URLSearchParams()
  for (const [cle, nom] of Object.entries(CLES_URL)) {
    const v = f[cle]
    if (GROUPES_CASES.includes(cle)) { if (v.length) p.set(nom, v.join(',')) }
    else if (cle === 'pose') { if (v) p.set(nom, '1') }
    else if (cle === 'tri') { if (v && v !== 'pertinence') p.set(nom, v) }
    else if (cle === 'page') { if (v > 1) p.set(nom, String(v)) }
    else if (v) p.set(nom, v)
  }
  const s = p.toString()
  return s ? '?' + s : ''
}

/** « 0-2200 » → [0, 2200], « 2500- » → [2500, Infinity]. */
export const tranche = (v) => {
  const [a, b] = String(v).split('-')
  return [Number(a) || 0, b === '' || b == null ? Infinity : Number(b)]
}

/* --------------------------------------------------------- catalogue --- */

/**
 * La page n'a pas de liste cachée pour les kits ni les finitions : la grille et le rail les portent déjà.
 * Complète le catalogue brut (avant indexer) depuis les cartes [data-carte="kit"] et les boutons [data-filtre="finition"].
 */
export function completerDepuisPage(brut, racine) {
  if (!brut.kits?.length) {
    brut.kits = [...racine.querySelectorAll('[data-carte="kit"]')].map((el, i) => ({
      slug: el.dataset.kit, nom: el.dataset.nom || el.querySelector('[data-champ="nom"]')?.textContent.trim() || el.dataset.kit,
      sousLibelle: el.dataset.sousLibelle || null, badge: el.dataset.badge || null,
      statut: slugifier(el.dataset.statut || 'a-valider'), ordre: i + 1,
    })).filter((k) => k.slug)
  }
  // Page Accessoires : les kits sont dans le rail (« Compatible avec mon kit »).
  if (!brut.kits?.length) {
    brut.kits = [...racine.querySelectorAll('[data-filtre="kit"][data-valeur]')].map((el, i) => ({
      slug: el.dataset.valeur, nom: el.querySelector('[data-champ="libelle"]')?.textContent.trim() || el.dataset.valeur, ordre: i + 1, statut: 'a-valider',
    }))
  }
  if (!brut.finitions?.length) {
    brut.finitions = [...racine.querySelectorAll('[data-filtre="finition"][data-valeur]')].map((el, i) => ({
      slug: el.dataset.valeur, nom: el.querySelector('[data-champ="libelle"]')?.textContent.trim() || el.dataset.valeur, ordre: i + 1, statut: 'a-valider',
    }))
  }
  return brut
}

const vivant = (x) => x.statut !== 'retire' && x.statut !== 'a-creer'

/** Véhicules concernés par le filtre véhicule : un seul, ceux de la marque, ou aucun (tous). */
export function vehiculesCibles(f, c) {
  if (f.vehicule) { const v = c.par.vehicules.get(f.vehicule); return v && vivant(v) ? [v] : [] }
  if (f.marque) return c.vehicules.filter((v) => v.marque === f.marque && vivant(v))
  return null
}

/** Le kit est-il proposé sur le véhicule (ou la marque) filtré ? */
export function kitCompatible(kit, f, c) {
  const cibles = vehiculesCibles(f, c)
  if (!cibles) return true
  return cibles.some((v) => v.kits.includes(kit.slug))
}

/** Lignes de grille qui concernent le kit dans le périmètre du filtre véhicule / longueur. */
export function lignesGrille(kit, f, c) {
  const cibles = vehiculesCibles(f, c)
  const groupes = cibles ? new Set(cibles.map((v) => v.groupe).filter(Boolean)) : null
  const gabarit = f.vehicule && f.longueur
    ? c.par.vehicules.get(f.vehicule)?.longueurs.find((l) => l.slug === f.longueur)?.gabarit ?? null
    : null
  return c.grille.filter((x) => x.kit === kit.slug && x.statut !== 'retire' && num(x.prix)
    && (!groupes || groupes.has(x.groupe))
    && (!gabarit || x.gabarit === 'toutes' || x.gabarit === gabarit))
}

/** Finitions proposées pour ce kit dans le périmètre (slugs). */
export const finitionsDuKit = (kit, f, c) => new Set(lignesGrille(kit, f, c).map((x) => x.finition))

/**
 * Prix affiché sur la carte : { montant, exact } ; montant null = « prix à compléter ».
 * Avec véhicule + longueur et une seule finition filtrée : prix exact ; sinon le plus bas de la grille
 * (affiché sans « à partir de », comme sur la maquette ; exact = false permet de le savoir).
 */
export function prixCarte(kit, f, c) {
  let lignes = lignesGrille(kit, f, c)
  if (f.finition.length) lignes = lignes.filter((x) => f.finition.includes(x.finition))
  if (!lignes.length) return { montant: null, avant: null, exact: false }
  // Remises du CMS (ligne ou finition, la plus forte) : le prix affiché est le plus bas après remise.
  const prix = lignes.map((x) => { const pct = remiseLigne(x, c); return { p: remiser(x.prix, pct), avant: pct ? x.prix : null } })
  const bas = prix.reduce((a, x) => (x.p < a.p ? x : a)), maxi = Math.max(...prix.map((x) => x.p))
  return { montant: bas.p, avant: bas.avant, exact: bas.p === maxi }
}

/** Nom complet du kit avec le suffixe du groupe de prix (« Kit Travel universel »). */
export function nomCarte(kit, f, c) {
  const v = f.vehicule ? c.par.vehicules.get(f.vehicule) : null
  const suffixe = v ? c.par.groupes.get(v.groupe)?.suffixeKit : null
  return suffixe ? `${kit.nom} ${suffixe}` : kit.nom
}

/** Le kit passe-t-il tous les filtres, sauf éventuellement un groupe (pour les compteurs) ? */
export function kitVisible(kit, f, c, sauf = null) {
  if (!vivant(kit)) return false
  if (f.recherche) {
    const q = slugifier(f.recherche)
    if (q && !slugifier(`${kit.nom} ${kit.sousLibelle ?? ''}`).includes(q)) return false
  }
  if (!kitCompatible(kit, f, c)) return false
  if (sauf !== 'agencement' && f.agencement.length && !f.agencement.includes(kit.slug)) return false
  if (sauf !== 'finition' && f.finition.length) {
    const dispo = finitionsDuKit(kit, f, c)
    if (!f.finition.some((x) => dispo.has(x))) return false
  }
  if (sauf !== 'budget' && f.budget.length) {
    const { montant } = prixCarte(kit, { ...f, finition: sauf === 'finition' ? [] : f.finition }, c)
    if (!num(montant)) return false
    if (!f.budget.some((t) => { const [a, b] = tranche(t); return montant >= a && montant < b })) return false
  }
  // Délai et pose : aucune donnée dans le CMS pour les kits (en attente de Willy) ; les groupes restent masqués.
  return true
}

/* ------------------------------------------------- produits (accessoires) --- */

/** Kits proposés dans le périmètre véhicule (tous si aucun véhicule filtré). */
function kitsDuPerimetre(f, c) {
  const cibles = vehiculesCibles(f, c)
  if (!cibles) return null
  return new Set(cibles.flatMap((v) => v.kits))
}

/**
 * Prix affiché pour un accessoire : le plus bas parmi ses déclinaisons (versions, finition Best, longueur L2,
 * plateforme VW T5), restreint au périmètre quand un véhicule / une longueur / un kit sont filtrés.
 * { montant, exact } ; montant null = aucun prix connu.
 */
export function prixProduit(o, f, c) {
  const v = f.vehicule ? c.par.vehicules.get(f.vehicule) : null
  const gabarit = v?.longueurs.find((l) => l.slug === f.longueur)?.gabarit ?? null
  // Prix qui dépend du véhicule (Config · Grille prix options, règle du 21/12) : prix complets, le plus bas du périmètre.
  if (o.grille?.length) {
    const cibles = vehiculesCibles(f, c)
    const plateformes = cibles ? cibles.map((x) => x.plateforme).filter(Boolean) : null
    const lignes = lignesPrixOption(o, plateformes, gabarit)
    if (lignes.length) {
      const montants = lignes.map((x) => x.prix), mini = Math.min(...montants), maxi = Math.max(...montants)
      const pct = meilleure([o], c.maintenant)
      return { montant: remiser(mini, pct), avant: pct ? mini : null, exact: mini === maxi }
    }
  }
  const prix = []
  const versions = (o.variantes ?? []).filter((x) => (x.type === 'choix' || x.type === 'cases') && num(x.prixTtc)
    && (!x.marque || !v || v.marque === x.marque) && (!x.saufMarque || !v || v.marque !== x.saufMarque)
    && (!x.plateforme || !v || v.plateforme === x.plateforme))
  if (versions.length) {
    for (const x of versions) { prix.push(x.prixTtc); if (num(x.prixBest)) prix.push(x.prixBest) }
  } else {
    if (num(o.prixVwT5) && (!v || v.plateforme === PLATEFORME_VW_T5)) prix.push(o.prixVwT5)
    if (!v || v.plateforme !== PLATEFORME_VW_T5 || !num(o.prixVwT5)) {
      if (num(o.prixTtc) && gabarit !== 'long') prix.push(o.prixTtc)
      if (num(o.prixL2) && (gabarit === 'long' || !gabarit)) prix.push(o.prixL2)
      if (num(o.prixTtc) && gabarit === 'long' && !num(o.prixL2)) prix.push(o.prixTtc)
      if (num(o.prixBest) && gabarit !== 'long') prix.push(o.prixBest)
      if (num(o.prixBestL2) && (gabarit === 'long' || !gabarit)) prix.push(o.prixBestL2)
    }
  }
  if (!prix.length) return { montant: null, avant: null, exact: false }
  const mini = Math.min(...prix), maxi = Math.max(...prix)
  const pct = meilleure([o], c.maintenant)      // remise du CMS sur le produit, versions comprises
  return { montant: remiser(mini, pct), avant: pct ? mini : null, exact: mini === maxi }
}

/** L'accessoire passe-t-il tous les filtres, sauf éventuellement un groupe (pour les compteurs) ? */
export function produitVisible(o, f, c, sauf = null) {
  if (!vivant(o)) return false
  if (o.montage === 'impose') return false
  if (f.recherche) {
    const q = slugifier(f.recherche)
    if (q && !slugifier(`${o.nom} ${o.sousLibelle ?? ''}`).includes(q)) return false
  }
  const v = f.vehicule ? c.par.vehicules.get(f.vehicule) : null
  const kitsOk = kitsDuPerimetre(f, c)
  // Compatibilité véhicule : groupes de véhicules compatibles et exclus (champs du produit), puis kit proposé sur le véhicule / la marque.
  const cibles = vehiculesCibles(f, c)
  if (cibles && !cibles.some((x) => compatiblePlateforme(o, x.plateforme ?? null))) return false
  if (o.kits?.length && kitsOk && !o.kits.some((k) => kitsOk.has(k))) return false
  if (sauf !== 'type' && f.type.length && !f.type.includes(o.section)) return false
  if (sauf !== 'kit' && f.kit.length && o.kits?.length && !f.kit.some((k) => o.kits.includes(k))) return false
  if (sauf !== 'budget' && f.budget.length) {
    const { montant } = prixProduit(o, f, c)
    if (!num(montant)) return false
    if (!f.budget.some((t) => { const [a, b] = tranche(t); return montant >= a && montant < b })) return false
  }
  // Pose en atelier (demande de Willy du 17/12) : les produits posés seulement par l'atelier restent masqués
  // tant que le client ne coche pas « Pose en atelier » ; cochée, elle les ajoute aux autres.
  if (!f.pose && o.montage === 'atelier') return false
  return true
}

/* ------------------------------------------------------- modes de page --- */

/**
 * Un mode = la collection affichée et ses règles. 'kits' pour /boutique/kits-amenagement,
 * 'produits' pour /boutique/accessoires (data-boutique de la racine).
 */
export const MODES = {
  kits: {
    articles: (c) => c.kits, cle: 'kit', mot: 'kit',
    visible: kitVisible, prix: prixCarte, nom: nomCarte,
    index: (c) => c.par.kits,
    vide: "Aucun kit n'est proposé",
    fin: 'Retirez un filtre, ou demandez-nous un devis sur mesure : chaque kit est découpé aux gabarits de votre véhicule.',
    parPage: Number.MAX_SAFE_INTEGER,
  },
  produits: {
    articles: (c) => c.options.filter((o) => o.montage !== 'impose'), cle: 'produit', mot: 'accessoire',
    visible: produitVisible, prix: prixProduit, nom: (o) => o.nom,
    index: (c) => c.par.options,
    vide: "Aucun accessoire n'est proposé",
    fin: 'Retirez un filtre, ou demandez-nous un devis sur mesure.',
    parPage: PAR_PAGE,
  },
}

/** Nombre d'articles visibles si l'on cochait cette valeur dans ce groupe (les autres filtres restant appliqués). */
export function compteur(groupe, valeur, f, c, mode = MODES.kits) {
  const essai = { ...f, [groupe]: [valeur] }
  return mode.articles(c).filter((a) => mode.visible(a, essai, c)).length
}

export function trier(articles, f, c, mode = MODES.kits) {
  if (f.tri !== 'prix-croissant' && f.tri !== 'prix-decroissant') return articles
  const sens = f.tri === 'prix-croissant' ? 1 : -1
  const p = (a) => mode.prix(a, f, c).montant
  return [...articles].sort((a, b) => {
    const pa = p(a), pb = p(b)
    if (!num(pa) && !num(pb)) return 0
    if (!num(pa)) return 1
    if (!num(pb)) return -1
    return (pa - pb) * sens
  })
}

/** Libellés des sections (clé = slug du champ Section), pour les chips du filtre Type. */
export const LIBELLES_SECTIONS = {
  'options-du-kit': 'Options du kit', 'vitrage-isolation-aeration': 'Vitrage · Isolation · Aération',
  'parois-plafond-plancher': 'Parois · Plafond · Plancher', electricite: 'Électricité', 'mise-en-eau': 'Mise en eau',
  'wc-electromenager': 'WC · Électroménager', chauffage: 'Chauffage', accessoires: 'Accessoires',
}

/** Chips des filtres actifs : [{ filtre, valeur, libelle }]. */
export function chips(f, c) {
  const l = []
  if (f.marque) l.push({ filtre: 'marque', valeur: f.marque, libelle: c.par.marques.get(f.marque)?.nom ?? f.marque })
  const v = f.vehicule ? c.par.vehicules.get(f.vehicule) : null
  if (v) l.push({ filtre: 'vehicule', valeur: v.slug, libelle: `${v.modele}${v.millesime ? ' · ' + v.millesime : ''}` })
  const lg = v?.longueurs.find((x) => x.slug === f.longueur)
  if (lg) l.push({ filtre: 'longueur', valeur: lg.slug, libelle: lg.etiquette })
  for (const s of f.agencement) l.push({ filtre: 'agencement', valeur: s, libelle: c.par.kits.get(s)?.nom ?? s })
  for (const s of f.finition) l.push({ filtre: 'finition', valeur: s, libelle: c.par.finitions.get(s)?.nom ?? s })
  for (const s of f.type) l.push({ filtre: 'type', valeur: s, libelle: LIBELLES_SECTIONS[s] ?? s })
  for (const s of f.kit) l.push({ filtre: 'kit', valeur: s, libelle: c.par.kits.get(s)?.nom ?? s })
  for (const t of f.budget) {
    const [a, b] = tranche(t)
    l.push({ filtre: 'budget', valeur: t, libelle: b === Infinity ? `Plus de ${euros(a)}` : a === 0 ? `Moins de ${euros(b)}` : `${euros(a)} – ${euros(b)}` })
  }
  for (const d of f.delai) l.push({ filtre: 'delai', valeur: d, libelle: d })
  if (f.pose) l.push({ filtre: 'pose', valeur: 'atelier', libelle: 'Pose atelier' })
  if (f.recherche) l.push({ filtre: 'recherche', valeur: f.recherche, libelle: `« ${f.recherche} »` })
  return l
}

/** Retire une valeur d'un filtre (chip ×). Renvoie un nouvel état. */
export function retirer(f, filtre, valeur) {
  const g = { ...f }
  if (GROUPES_CASES.includes(filtre)) g[filtre] = f[filtre].filter((x) => x !== valeur)
  else if (filtre === 'pose') g.pose = false
  else if (filtre === 'recherche') g.recherche = ''
  else if (filtre === 'marque') { g.marque = null; g.vehicule = null; g.longueur = null }
  else if (filtre === 'vehicule') { g.vehicule = null; g.longueur = null }
  else if (filtre === 'longueur') g.longueur = null
  return g
}

/* -------------------------------------------------------------- vues --- */

export const ICONE_OUVERT = '−', ICONE_FERME = '+'
const texte = (el, s) => { if (el) el.textContent = s ?? '' }
const montrer = (el, oui) => { if (el) el.toggleAttribute('hidden', !oui) }

export function creerBoutique({ racine, catalogue: c, document: doc = document, history: hist = globalThis.history, location: loc = globalThis.location }) {
  const mode = MODES[racine.dataset.boutique] ?? MODES.kits
  // Mot des compteurs : celui du mode, sauf si la page en donne un autre (data-mot sur la racine).
  const motPage = (racine.dataset.mot ?? '').trim()
  const mot = motPage || mode.mot
  const vide = motPage ? `Aucun ${motPage} n'est proposé` : mode.vide
  let f = filtresDepuisUrl(loc?.search ?? '')
  const q = (s) => racine.querySelector(s)
  const qa = (s) => [...racine.querySelectorAll(s)]
  const cartes = qa(`[data-carte="${mode.cle}"]`)
  const liste = q('[data-liste="kits"], [data-liste="produits"]') ?? cartes[0]?.parentElement?.parentElement
  const items = cartes.map((el) => ({ el, slug: el.dataset[mode.cle], item: el.closest('.w-dyn-item') ?? el }))
  const ordreInitial = items.map((x) => x.item)
  const tuile = q('[data-tuile-edito]')
  const tuileApres = Number(tuile?.dataset.tuileEdito) || 6
  const selMarque = q('[data-filtre="marque"]'), selModele = q('[data-filtre="modele"]'), selLongueur = q('[data-filtre="longueur"]')

  /* ---- selects du véhicule : options depuis le catalogue ---- */
  function remplir(select, options, vide, valeur) {
    if (!select) return
    const premier = select.querySelector('option')
    select.innerHTML = ''
    const o0 = doc.createElement('option'); o0.value = ''; o0.textContent = premier?.textContent || vide
    select.append(o0)
    for (const { valeur: v, libelle } of options) { const o = doc.createElement('option'); o.value = v; o.textContent = libelle; select.append(o) }
    select.value = options.some((o) => o.valeur === valeur) ? valeur : ''
    select.disabled = !options.length
    // Boîte visible (texte + chevron) autour du select natif transparent.
    const boite = select.closest('[data-select]')
    if (boite) {
      texte(boite.querySelector('[data-champ="libelle-select"]'), select.selectedOptions[0]?.textContent ?? o0.textContent)
      boite.classList.toggle('desactive', select.disabled)
    }
  }
  function rendreSelects() {
    const marques = c.marques.filter((m) => c.vehicules.some((v) => v.marque === m.slug && vivant(v)))
    remplir(selMarque, marques.map((m) => ({ valeur: m.slug, libelle: m.nom })), 'Marque', f.marque)
    const modeles = f.marque ? c.vehicules.filter((v) => v.marque === f.marque && vivant(v)) : []
    remplir(selModele, modeles.map((v) => ({ valeur: v.slug, libelle: `${v.modele}${v.millesime ? ' · ' + v.millesime : ''}` })), 'Modèle', f.vehicule)
    const longueurs = f.vehicule ? (c.par.vehicules.get(f.vehicule)?.longueurs ?? []) : []
    remplir(selLongueur, longueurs.map((l) => ({ valeur: l.slug, libelle: l.etiquette })), 'Longueur / empattement', f.longueur)
  }

  /* ---- cartes ---- */
  function rendreCartes() {
    const index = mode.index(c)
    const visibles = trier(mode.articles(c).filter((a) => mode.visible(a, f, c)), f, c, mode)
    // Pagination : la page demandée est ramenée dans les bornes.
    const nbPages = Math.max(1, Math.ceil(visibles.length / mode.parPage))
    if (f.page > nbPages) f = { ...f, page: nbPages }
    const debut = (f.page - 1) * mode.parPage
    const pageCourante = visibles.slice(debut, debut + mode.parPage)
    const slugsPage = new Set(pageCourante.map((a) => a.slug))
    const v = f.vehicule ? c.par.vehicules.get(f.vehicule) : null
    const lg = v?.longueurs.find((x) => x.slug === f.longueur)
    for (const { el, slug, item } of items) {
      const a = index.get(slug)
      montrer(item, !!a && slugsPage.has(slug))
      if (!a) continue
      texte(el.querySelector('[data-champ="nom"]'), mode.nom(a, f, c))
      const { montant, avant } = mode.prix(a, f, c)
      const prixEl = el.querySelector('[data-champ="prix"]')
      texte(prixEl, num(montant) ? euros(montant) : TEXTES.prixACompleter)
      barrer(prixEl, num(montant) && num(avant) ? euros(avant) : null)
      const chip = el.querySelector('[data-champ="chip"]')
      texte(chip, lg ? lg.etiquette : v ? v.modele : '')
      montrer(chip, !!v)
      const badge = el.querySelector('[data-champ="badge"]')
      montrer(badge, !!badge?.textContent.trim())
    }
    // Ordre : tri par prix, ou ordre du CMS ; la tuile éditoriale après la N-ième carte visible.
    if (liste) {
      const ordre = f.tri === 'pertinence' ? ordreInitial : visibles.map((a) => items.find((x) => x.slug === a.slug)?.item).filter(Boolean)
      for (const node of ordre) liste.append(node)
      if (tuile) {
        // Une seule tuile, présente une fois sur chaque page de la grille : après la N-ième carte,
        // ou après la dernière si la page en compte moins. Masquée seulement sans résultat.
        const visiblesDom = ordre.filter((n) => !n.hasAttribute('hidden'))
        const apres = visiblesDom[Math.min(tuileApres, visiblesDom.length) - 1]
        if (apres) { apres.after(tuile); montrer(tuile, true) }
        else montrer(tuile, false)
      }
    }
    // Total : ce que la page propose sans aucun filtre, à l'état « Pose en atelier » près (les produits réservés à l'atelier
    // n'entrent dans le total qu'une fois la pose cochée).
    const n = visibles.length, total = mode.articles(c).filter((a) => vivant(a) && (f.pose || a.montage !== 'atelier')).length
    texte(q('[data-champ="compteur"]'), `${pluriel(n, mot)} sur ${total}`)
    texte(q('[data-champ="compteur-haut"]'), pluriel(n, mot))
    montrer(q('[data-bloc="aucun-resultat"]'), n === 0)
    if (n === 0) texte(q('[data-champ="justification"]'), justification())
    rendrePagination(nbPages)
    return visibles
  }

  function rendrePagination(nbPages) {
    const nav = q('[data-liste="pagination"]')
    if (!nav) return
    nav.innerHTML = ''
    montrer(nav, nbPages > 1)
    if (nbPages <= 1) return
    const bouton = (libelle, page, courante = false, aria = null) => {
      const b = doc.createElement('button')
      b.type = 'button'; b.className = 'boutique_page' + (courante ? ' selectionne' : '')
      b.dataset.action = 'page'; b.dataset.valeur = String(page); b.textContent = libelle
      if (courante) b.setAttribute('aria-current', 'page')
      if (aria) b.setAttribute('aria-label', aria)
      return b
    }
    if (f.page > 1) nav.append(bouton('← Précédent', f.page - 1, false, 'Page précédente'))
    for (let i = 1; i <= nbPages; i++) nav.append(bouton(String(i), i, i === f.page, `Page ${i}`))
    if (f.page < nbPages) nav.append(bouton('Suivant →', f.page + 1, false, 'Page suivante'))
  }

  function justification() {
    const v = f.vehicule ? c.par.vehicules.get(f.vehicule) : null
    const bouts = []
    if (v) bouts.push(`sur ${v.nom}`)
    else if (f.marque) bouts.push(`chez ${c.par.marques.get(f.marque)?.nom ?? f.marque}`)
    if (f.finition.length) bouts.push(`en finition ${f.finition.map((s) => c.par.finitions.get(s)?.nom ?? s).join(' ou ')}`)
    if (f.type.length) bouts.push(`en ${f.type.map((s) => LIBELLES_SECTIONS[s] ?? s).join(' ou ')}`)
    if (f.kit.length) bouts.push(`pour le ${f.kit.map((s) => c.par.kits.get(s)?.nom ?? s).join(' ou le ')}`)
    if (f.budget.length) bouts.push('dans cette fourchette de prix')
    if (f.recherche) bouts.push(`pour « ${f.recherche} »`)
    return `${vide} ${bouts.join(', ') || 'avec ces critères'}. ${mode.fin}`
  }

  /* ---- rail : cases, compteurs, chips, état ---- */
  function rendreRail() {
    for (const el of qa('[data-filtre][data-valeur]')) {
      const g = el.dataset.filtre, v = el.dataset.valeur
      if (g === 'pose') {
        el.setAttribute('aria-checked', String(f.pose))
        el.querySelector('[data-champ="switch"]')?.classList.toggle('selectionne', f.pose)
        el.querySelector('[data-champ="switch-bouton"]')?.classList.toggle('selectionne', f.pose)
        continue
      }
      if (!GROUPES_CASES.includes(g)) continue
      const coche = f[g].includes(v)
      el.classList.toggle('selectionne', coche)
      el.setAttribute('aria-pressed', String(coche))
      texte(el.querySelector('[data-champ="compteur"]'), String(compteur(g, v, f, c, mode)))
    }
    const zone = q('[data-liste="chips"]')
    if (zone) {
      zone.innerHTML = ''
      for (const ch of chips(f, c)) {
        const b = doc.createElement('button')
        b.type = 'button'; b.className = 'boutique_chip'
        b.dataset.action = 'retirer'; b.dataset.filtre = ch.filtre; b.dataset.valeur = ch.valeur
        b.setAttribute('aria-label', `Retirer le filtre ${ch.libelle}`)
        b.textContent = `${ch.libelle} ×`
        zone.append(b)
      }
    }
    const nb = chips(f, c).length
    texte(q('[data-champ="etat-filtres"]'), nb ? `${pluriel(nb, 'filtre')} appliqué${nb > 1 ? 's' : ''}` : 'Aucun filtre appliqué')
    const r = q('[data-filtre="recherche"]'); if (r && r.value !== f.recherche) r.value = f.recherche
    const t = q('[data-filtre="tri"]'); if (t) t.value = f.tri
  }

  function rendre() {
    rendreSelects()
    const visibles = rendreCartes()
    rendreRail()
    if (hist?.replaceState && loc) hist.replaceState(null, '', (loc.pathname ?? '') + filtresVersUrl(f) + (loc.hash ?? ''))
    racine.dispatchEvent(new CustomEvent('kapam:boutique', { bubbles: true, detail: { filtres: { ...f }, visibles: visibles.map((a) => a.slug) } }))
  }

  /**
   * Ouvre ou ferme un groupe du rail. L'état vient de aria-expanded (une seule source) ;
   * le corps est masqué par hidden ET display:none en ligne, pour ne pas dépendre du style du head
   * (sinon le display:flex de la classe gagne et le corps reste visible sous un « + »).
   */
  function plier(groupe, ouvert) {
    if (!groupe) return
    const tete = groupe.querySelector(':scope > [data-action="plier"]')
    const corps = groupe.querySelector(':scope > .boutique_groupe_corps')
    tete?.setAttribute('aria-expanded', String(ouvert))
    texte(tete?.querySelector('.boutique_groupe_icone'), ouvert ? ICONE_OUVERT : ICONE_FERME)
    if (corps) { corps.hidden = !ouvert; corps.style.display = ouvert ? '' : 'none' }
  }
  // Au chargement, tous les groupes sont fermés.
  for (const g of qa('[data-groupe]')) plier(g, false)

  function changer(g) { f = { ...f, page: 1, ...g }; rendre() }

  /* ---- interactions ---- */
  racine.addEventListener('change', (ev) => {
    const el = ev.target.closest('[data-filtre]'); if (!el) return
    const v = el.value || null
    switch (el.dataset.filtre) {
      case 'marque': return changer({ marque: v, vehicule: null, longueur: null })
      case 'modele': return changer({ vehicule: v, longueur: null, marque: v ? c.par.vehicules.get(v)?.marque ?? f.marque : f.marque })
      case 'longueur': return changer({ longueur: v })
      case 'tri': return changer({ tri: v ?? 'pertinence' })
    }
  })
  /**
   * Rail des filtres en plein écran sur mobile (≤ 767 px, CSS Webflow) : classe `ouvert` sur le rail,
   * `boutique-filtres-ouverts` sur <html> pour bloquer le défilement. Sans effet visible en desktop.
   */
  function ouvrirRail(ouvert) {
    const rail = q('[data-rail]'); if (!rail) return
    rail.classList.toggle('ouvert', ouvert)
    doc.documentElement.classList.toggle('boutique-filtres-ouverts', ouvert)
    for (const b of qa('[data-action="filtres"]')) b.setAttribute('aria-expanded', String(ouvert))
    if (ouvert) rail.scrollTop = 0
    else qa('[data-action="filtres"]')[0]?.focus?.()
  }
  doc.addEventListener('keydown', (ev) => { if (ev.key === 'Escape') ouvrirRail(false) })
  let minuterie = null
  racine.addEventListener('input', (ev) => {
    const el = ev.target.closest('[data-filtre="recherche"]'); if (!el) return
    clearTimeout(minuterie)
    minuterie = setTimeout(() => changer({ recherche: el.value.trim() }), 150)
  })
  racine.addEventListener('click', (ev) => {
    const el = ev.target.closest('[data-action], [data-filtre][data-valeur]'); if (!el) return
    const { action, filtre, valeur } = el.dataset
    if (action === 'retirer') return changer(retirer(f, filtre, valeur))
    if (action === 'page') { changer({ page: Number(valeur) || 1 }); liste?.scrollIntoView?.({ block: 'start', behavior: 'smooth' }); return }
    if (action === 'tout-effacer') return changer({ ...filtresVides(), tri: f.tri })
    if (action === 'plier') return plier(el.closest('[data-groupe]'), el.getAttribute('aria-expanded') !== 'true')
    if (action === 'filtres') return ouvrirRail(!q('[data-rail]')?.classList.contains('ouvert'))
    if (action === 'fermer-filtres') return ouvrirRail(false)
    if (filtre === 'pose') return changer({ pose: !f.pose })
    if (GROUPES_CASES.includes(filtre)) {
      const l = f[filtre].includes(valeur) ? f[filtre].filter((x) => x !== valeur) : [...f[filtre], valeur]
      return changer({ [filtre]: l })
    }
  })

  return { rendre, changer, get filtres() { return { ...f } }, remplacer(nf) { f = { ...filtresVides(), ...nf }; rendre() } }
}
