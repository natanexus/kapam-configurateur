/* Drawer « Mon devis » (composant FOOTER, #devis-recap) et boutons de la nav.
 *
 * Contrat avec Webflow (voir webflow/devis-recap-structure.md) :
 *   html.devis-rempli                         ← posé ici dès que le devis a au moins une ligne
 *   #btn-nav-devis-number  .devis-btn-number  ← bouton de la nav et son compteur
 *   #devis-recap                              ← le drawer (display:none dans le Designer, « flex » une fois ouvert)
 *     [data-modal-fermer]                     ← voile et croix
 *     [data-champ="nombre"]                   ← compteur du titre
 *     [data-liste="devis"]                    ← reçoit les lignes
 *     [data-gabarit="ligne"]                  ← gabarit caché d'une ligne
 *     [data-champ="total"]  [data-action="envoyer"]
 *     [data-lien="comment-ca-marche"]         ← ouvre la pop-up d'explication
 *     [data-bloc="info-devis"]                ← la pop-up (dans la carte du drawer), fermée par [data-action="fermer-info"]
 */
import { TEXTES } from './config.js'
import { euros } from './format.js'
import { totalDevis, elementDuBouton } from './devis-liste.js'
import { elementDeCarte, elementsDeFiche, elementMontage, idMontage, paliersDepuis, prixPose, prixDeFiche, separerGroupes } from './devis-pages.js'
import { analyser } from './devis-vehicule-analyse.js'
import { stockageSession, CLE_COMPAT, CLE_LONGUEUR } from './stockage-session.js'
import { documentDonnees } from './donnees.js'

export const SELECTEUR_NAV = '#btn-nav-devis-number'
export const CLASSE_REMPLI = 'devis-rempli'
const CLASSE_OUVERT = 'devis-recap-ouvert'
const PAGE_CONFIGURATEUR = '/configurateur'

const $ = (s, r) => r.querySelector(s)
const $$ = (s, r) => [...r.querySelectorAll(s)]
const montrer = (el, oui) => { if (el) el.hidden = !oui }
const texte = (r, champ, t) => { const el = $(`[data-champ="${champ}"]`, r); if (el) el.textContent = t ?? ''; return el }

/**
 * @param {{ document: Document, liste: ReturnType<import('./devis-liste.js').creerListe>,
 *           envoyer?: (recap: string) => void, surPageConfigurateur?: boolean }} o
 */
export function creerRecap({ document: doc, liste, envoyer = () => {}, surPageConfigurateur = false }) {
  const racine = doc.getElementById('devis-recap')
  const html = doc.documentElement
  const gabarit = racine && $('[data-gabarit="ligne"]', racine)
  const zone = racine && $('[data-liste="devis"]', racine)
  let declencheur = null
  const info = racine && $('[data-bloc="info-devis"]', racine)
  const lienInfo = racine && $('[data-lien="comment-ca-marche"]', racine)
  if (info) { info.hidden = true; lienInfo?.setAttribute('aria-expanded', 'false') }

  /** Pop-up « Comment fonctionne le devis Kapam ? », posée sur le bas du drawer. */
  function montrerInfo(oui) {
    if (!info || info.hidden === !oui) return
    info.hidden = !oui
    lienInfo?.setAttribute('aria-expanded', String(oui))
    if (oui) $('[data-action="fermer-info"]', info)?.focus?.({ preventScroll: true })
    else lienInfo?.focus?.({ preventScroll: true })
  }

  const ouvert = () => !!racine && racine.style.display === 'flex'

  function ligne(l, premiere) {
    const el = gabarit.cloneNode(true)
    el.removeAttribute('data-gabarit'); el.hidden = false
    el.dataset.ligne = l.cle
    el.classList.toggle('est-premiere', premiere)
    texte(el, 'titre', l.titre)
    montrer(texte(el, 'detail', l.detail), !!l.detail)
    texte(el, 'prix', euros(l.montant) ?? TEXTES.prixACompleter)
    montrer($('[data-champ="indicatif"]', el), l.indicatif && l.montant !== null)
    // L'image Webflow n'a pas gardé son attribut data-champ : on la trouve aussi par sa classe.
    // Sans visuel, la vignette reste en place (fond de la classe) pour garder l'alignement des lignes.
    const img = $('[data-champ="image"], .devis-recap_image', el)
    if (img) {
      img.removeAttribute('srcset'); img.removeAttribute('sizes'); img.alt = ''
      if (l.image) img.src = l.image; else img.removeAttribute('src')
    }
    const modifier = $('[data-action="modifier"]', el)
    if (modifier) { modifier.setAttribute('href', PAGE_CONFIGURATEUR); montrer(modifier, l.cle === 'kit') }
    montrer($('[data-bloc="quantite"]', el), l.type === 'element')
    texte(el, 'quantite', l.quantite ?? '')
    const moins = $('[data-action="moins"]', el)
    if (moins) moins.setAttribute('aria-disabled', String((l.quantite ?? 1) <= 1))
    $('[data-action="retirer"]', el)?.setAttribute('aria-label', `Retirer « ${l.titre} » de mon devis`)
    const alerte = $('[data-bloc="alerte"]', el)
    montrer(alerte, !!l.incompatible)
    if (alerte && typeof l.incompatible === 'string') {
      const p = $$('p, div', alerte).filter((x) => !x.children.length && x.textContent.trim()).at(-1)
      if (p) p.textContent = l.incompatible === 'configuration'
        ? 'Cette configuration a été faite pour un autre véhicule. Modifiez-la dans le configurateur.'
        : `Cet élément n’est pas prévu pour votre ${l.incompatible}. Retirez-le ou choisissez-en un autre.`
    }
    return el
  }

  function rendre() {
    const lignes = liste.lignes()
    html.classList.toggle(CLASSE_REMPLI, lignes.length > 0)
    for (const n of $$('.devis-btn-number', doc)) n.textContent = String(lignes.length)
    if (!racine) return
    texte(racine, 'nombre', String(lignes.length))
    if (zone && gabarit) zone.replaceChildren(...lignes.map((l, i) => ligne(l, i === 0)))
    rendreVehicule()
    const t = totalDevis(lignes)
    texte(racine, 'total', euros(t.total) + (t.incomplet ? ' (incomplet)' : ''))
    if (!lignes.length && ouvert()) fermer()
  }

  /* ---- un seul véhicule pour tout le devis (21/12) ---- */
  const session = stockageSession(doc.defaultView)
  let bandeau = null, calcul = false
  function rendreVehicule() {
    if (!zone) return
    const etat = liste.configuration?.()
    const conf = etat?.resume?.vehicule ? { nom: etat.resume.vehicule } : null
    const a = liste.elements ? analyser(liste.elements(), conf, session.lire(CLE_COMPAT), liste.retenu?.()) : null
    if (!a) { bandeau?.remove(); bandeau = null; return }
    if (!bandeau) {
      bandeau = doc.createElement('div'); bandeau.className = 'kp-dv'; bandeau.dataset.bloc = 'vehicule-devis'
      poserStylesVehicule(doc)
    }
    const b = (c) => `<button type="button" class="kp-dv_btn" data-action="vehicule-devis" data-nom="${ech(c.nom)}"${calcul ? ' disabled' : ''}>${ech(c.nom)}</button>`
    bandeau.innerHTML = a.cas === 'plusieurs'
      ? `<p class="kp-dv_titre">Votre devis mélange ${a.candidats.length > 2 ? 'plusieurs' : 'deux'} véhicules.</p><p class="kp-dv_texte">Lequel est le vôtre ? Les prix seront recalculés pour lui.</p><div class="kp-dv_choix">${a.candidats.map(b).join('')}</div>`
      : `<p class="kp-dv_titre">${a.n > 1 ? `${a.n} éléments attendent` : 'Un élément attend'} votre véhicule.</p><p class="kp-dv_texte">Les calculer pour votre ${ech(a.candidat.nom)} ?</p><div class="kp-dv_choix"><button type="button" class="kp-dv_btn est-plein" data-action="vehicule-devis" data-nom="${ech(a.candidat.nom)}"${calcul ? ' disabled' : ''}>${calcul ? 'Calcul en cours…' : 'Appliquer à tout le devis'}</button></div>`
    if (bandeau.parentElement !== zone.parentElement) zone.before(bandeau)
  }
  async function appliquer(nom) {
    if (calcul) return
    calcul = true; rendreVehicule()
    try {
      // Le recalcul et ses grilles ne se chargent qu'ici : rien de plus sur les pages tant qu'on ne s'en sert pas.
      const { appliquerVehicule, chargerCatalogue, longueurDuNom, memoriserVehicule, vehiculeDuNom } = await import('./devis-vehicule.js')
      const c = await chargerCatalogue(doc.defaultView)
      const v = vehiculeDuNom(c, nom)
      if (!v) throw new Error(`véhicule introuvable : ${nom}`)
      const memo = session.lire(CLE_LONGUEUR)
      const longueur = longueurDuNom(v, nom) ?? (memo?.vehicule === v.slug ? memo.longueur : null)
        ?? liste.elements().map((x) => (x.choix?.vehicule === v.slug ? x.choix.longueur : null) ?? longueurDuNom(v, x.detail ?? '', false)).find(Boolean) ?? null
      liste.remplacer(appliquerVehicule(liste.elements(), c, v, longueur))
      memoriserVehicule(session, v, c, longueur)
      liste.retenir({ nom })
    } catch (err) {
      console.warn('Mon devis, véhicule :', err)
    } finally {
      calcul = false; rendre()
    }
  }

  function ouvrir(source = null) {
    if (!racine) return
    declencheur = source
    rendre()
    racine.style.display = 'flex'
    html.classList.add(CLASSE_OUVERT)
    $('.modal-compat_scroll', racine)?.scrollTo?.(0, 0)
    $('[data-modal-fermer][role="button"], a[data-modal-fermer]', racine)?.focus?.({ preventScroll: true })
  }

  function fermer() {
    if (!racine) return
    if (info) { info.hidden = true; lienInfo?.setAttribute('aria-expanded', 'false') }
    racine.style.display = ''
    html.classList.remove(CLASSE_OUVERT)
    declencheur?.focus?.()
    declencheur = null
  }

  // Phase de capture : le bouton est un lien « # », et site.js écoute aussi les boutons de la nav.
  const surClic = (ev) => {
    const cible = ev.target instanceof doc.defaultView.Element ? ev.target : null
    const nav = cible?.closest(SELECTEUR_NAV + ', [data-devis-recap-ouvrir]')
    if (nav) { ev.preventDefault(); ev.stopImmediatePropagation(); ouvrir(nav); return }
    const ajout = cible?.closest('[data-devis-ajouter]')
    if (ajout) {
      ev.preventDefault(); ev.stopImmediatePropagation()
      // Sur une carte de la boutique, le bouton n'a pas besoin de ses propres attributs : la carte les porte.
      const b = elementDuBouton(ajout), carte = ajout.closest('[data-carte]'), c = carte ? elementDeCarte(carte) : {}
      liste.ajouter({ ...b, id: b.id || c.id, nom: b.nom || c.nom, prix: b.prix ?? c.prix, image: b.image || c.image })
      // Le drawer ne s'ouvre pas : le compteur de la nav signale l'ajout (décision de Nathan, 10/12).
      return
    }
    const f = cible?.closest('[data-fiche="kit"]')
    if (!f) return
    // Le bouton d'envoi du formulaire de sélection : rien n'est envoyé, on ajoute à la liste.
    if (cible.closest('form [type="submit"]')) { ev.preventDefault(); ev.stopImmediatePropagation(); ajouterFiche(f); return }
    // La case « montage en atelier » : se coche ici si aucun autre script ne l'a fait, puis suit la liste.
    const pose = cible.closest('[data-montage]')
    if (pose) {
      const avant = pose.getAttribute('aria-pressed')
      win.setTimeout(() => {
        if (pose.getAttribute('aria-pressed') === avant) pose.setAttribute('aria-pressed', avant === 'true' ? 'false' : 'true')
        const coche = pose.getAttribute('aria-pressed') === 'true', slug = f.dataset.slug || ''
        cocher(pose, coche)
        // Kit déjà dans la liste : la pose y entre ou en sort tout de suite. Sinon elle suivra le kit.
        if (!coche) liste.retirer(`element:${idMontage(slug)}`)
        else if (liste.lignes().some((l) => l.id?.startsWith(`kit:${slug}`)) && !liste.lignes().some((l) => l.id === idMontage(slug))) liste.ajouter(elementMontage(f, paliers, win, chemin()))
      }, 0)
      return
    }
    // Un choix de finition ou de tissu change le prix du kit, donc le palier de la pose.
    win.setTimeout(() => afficherPose(f), 50)
  }
  const win = doc.defaultView
  win?.addEventListener('click', surClic, true)

  /* ---- fiche kit ---- */
  /** État de la case : aria-pressed pour les lecteurs d'écran, classe « selectionne » pour le style Webflow. */
  const cocher = (pose, oui) => {
    pose.setAttribute('aria-pressed', oui ? 'true' : 'false')
    pose.querySelector('.fiche-kit_case')?.classList.toggle('selectionne', oui)
  }
  let paliers = null
  const chemin = () => win.location?.pathname ?? null
  const ajouterFiche = (f) => {
    for (const x of elementsDeFiche(f, chemin(), { paliers, win })) if (!(x.id.startsWith('montage:') && liste.lignes().some((l) => l.id === x.id))) liste.ajouter(x)
  }
  /** Prix de la pose à côté de la case : « + 1 850 € ». */
  function afficherPose(f) {
    const el = f.querySelector('[data-montage="atelier"] [data-champ="prix-montage"]')
    const prix = prixPose(prixDeFiche(f, win), paliers)
    if (el && prix !== null) el.textContent = `+ ${euros(prix)}`
  }
  const fiche = doc.querySelector('[data-fiche="kit"]')
  if (fiche && win) {
    separerGroupes(fiche)
    const pose = fiche.querySelector('[data-montage="atelier"]')
    if (pose) cocher(pose, pose.getAttribute('aria-pressed') === 'true' || liste.lignes().some((l) => l.id === idMontage(fiche.dataset.slug || '')))
    // Webflow désactive le bouton d'envoi tant que son contrôle anti-robot n'a pas répondu : ce formulaire n'envoie rien.
    const bouton = fiche.querySelector('form [type="submit"]')
    if (bouton) {
      const activer = () => { if (bouton.disabled) bouton.disabled = false }
      activer()
      new win.MutationObserver(activer).observe(bouton, { attributes: true, attributeFilter: ['disabled'] })
    }
    chargerPaliers(doc, win).then((p) => { paliers = p; afficherPose(fiche) })
  }
  const surEnvoi = (ev) => {
    const f = ev.target?.closest?.('[data-fiche="kit"]')
    if (!f) return
    ev.preventDefault(); ev.stopImmediatePropagation()
    ajouterFiche(f)
  }
  win?.addEventListener('submit', surEnvoi, true)

  racine?.addEventListener('click', (ev) => {
    if (ev.target.closest('[data-lien="comment-ca-marche"]')) { ev.preventDefault(); montrerInfo(info?.hidden ?? false); return }
    // Un clic ailleurs dans le drawer referme la pop-up.
    if (info && !info.hidden && !ev.target.closest('[data-bloc="info-devis"]')) montrerInfo(false)
    const t = ev.target.closest('[data-modal-fermer], [data-action]')
    if (!t) return
    if (t.matches('[data-modal-fermer]')) { ev.preventDefault(); fermer(); return }
    const cle = t.closest('[data-ligne]')?.dataset.ligne
    const quantite = () => liste.lignes().find((l) => l.cle === cle)?.quantite ?? 1
    switch (t.dataset.action) {
      case 'retirer':
        ev.preventDefault()
        if (cle) liste.retirer(cle)
        break
      case 'moins': ev.preventDefault(); if (cle) liste.quantifier(cle.slice(8), quantite() - 1); break
      case 'plus': ev.preventDefault(); if (cle) liste.quantifier(cle.slice(8), quantite() + 1); break
      case 'envoyer': { ev.preventDefault(); const recap = liste.recap(); fermer(); envoyer(recap); break }
      case 'fermer-info': ev.preventDefault(); montrerInfo(false); break
      case 'vehicule-devis': ev.preventDefault(); appliquer(t.dataset.nom); break
      case 'modifier': if (surPageConfigurateur) { ev.preventDefault(); fermer() } break
      default:
    }
  })

  const surTouche = (ev) => {
    if (ev.key !== 'Escape' || !ouvert()) return
    if (info && !info.hidden) montrerInfo(false); else fermer()
  }
  doc.addEventListener('keydown', surTouche)
  const desabonner = liste.abonner(rendre)
  const detruire = () => { doc.defaultView?.removeEventListener('click', surClic, true); doc.defaultView?.removeEventListener('submit', surEnvoi, true); doc.removeEventListener('keydown', surTouche); desabonner() }

  return { rendre, ouvrir, fermer, ouvert, detruire }
}

const ech = (t) => String(t ?? '').replace(/[&<>"']/g, (x) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[x]))

/** Bandeau « un seul véhicule » : mêmes rayons et couleurs que l'encart d'information du panneau. */
function poserStylesVehicule(doc) {
  if (doc.getElementById('kp-dv-styles')) return
  const s = doc.createElement('style'); s.id = 'kp-dv-styles'
  s.textContent = `.kp-dv{background:#f5f4ef;border-radius:12px;padding:16px;margin:0 0 16px;display:flex;flex-direction:column;gap:6px}
.kp-dv_titre{margin:0;font-weight:600;font-size:15px;line-height:1.35;color:#0c0a09}
.kp-dv_texte{margin:0;font-size:14px;line-height:1.4;color:#57534e}
.kp-dv_choix{display:flex;flex-wrap:wrap;gap:8px;margin-top:6px}
.kp-dv_btn{font:inherit;font-size:14px;line-height:1;padding:10px 14px;border-radius:999px;border:1px solid #0c0a09;background:#fff;color:#0c0a09;cursor:pointer;min-height:40px}
.kp-dv_btn.est-plein{background:#0c0a09;color:#fff}
.kp-dv_btn:hover{background:#0c0a09;color:#fff}
.kp-dv_btn[disabled]{opacity:.5;cursor:default}`
  doc.head.append(s)
}

/** Joint le récapitulatif au formulaire du drawer « Demander un devis » (#devis-drawer) et l'ouvre. */
export function envoyerVersFormulaire(doc, recap) {
  const form = doc.querySelector('#devis-drawer form')
  if (form) {
    let champ = form.querySelector('[name="Recapitulatif"]')
    if (!champ) { champ = doc.createElement('input'); champ.type = 'hidden'; champ.name = 'Recapitulatif'; champ.setAttribute('data-name', 'Recapitulatif'); form.append(champ) }
    champ.value = recap
  }
  const w = doc.defaultView
  if (w?.kapamDevisDrawer?.ouvrir) w.kapamDevisDrawer.ouvrir()
  else w?.kapamDevis?.ouvrir?.()
}

const CLE_PALIERS = 'kapam.paliers-montage.v1'
/** Les paliers vivent dans le CMS ; seule la page Configurateur les affiche. On la lit une fois par session. */
async function chargerPaliers(doc, win) {
  const ici = paliersDepuis(doc)
  if (ici.length) return ici
  const inf = (p) => p.map((x) => ({ ...x, max: x.max ?? Infinity }))
  try { const c = JSON.parse(win.sessionStorage.getItem(CLE_PALIERS)); if (Array.isArray(c) && c.length) return inf(c) } catch { /* pas de cache */ }
  try {
    // Page de données du catalogue (21/12) ; à défaut, la page Configurateur, qui les portait.
    const doc = await documentDonnees(win).catch(async () => {
      const r = await win.fetch('/configurateur')
      if (!r.ok) throw new Error('/configurateur : ' + r.status)
      return new win.DOMParser().parseFromString(await r.text(), 'text/html')
    })
    const p = paliersDepuis(doc)
    try { win.sessionStorage.setItem(CLE_PALIERS, JSON.stringify(p)) } catch { /* stockage indisponible */ }
    return p.length ? p : null
  } catch { return null }
}
