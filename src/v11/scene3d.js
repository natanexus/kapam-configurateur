import { base3d, texteNuanciers } from './nuanciers.js'
import { ligneKit } from '../regles.js'

/* Scène 3D de la v11 : branche le module de Thomas (3d/kapam-3d.js, repris tel quel du prototype) sur la page Webflow.
 *
 * Le module attend la page du prototype. On lui fournit donc ce qu'il lit, sans le réécrire :
 *   - window.etat et window.C au format du prototype (kit et finition par nom, options par id) ;
 *   - un bloc caché #page avec une case input[data-option] par option (cochée = dans le devis) ;
 *   - le JSON #nuanciers, three.js (window.THREE) et window.KAPAM_3D_BASE pour ses fichiers.
 * Tout est chargé à la première arrivée sur l'étape 2.1, jamais avant. Tant qu'aucun kit n'est choisi,
 * le module charge son modèle par défaut (Travel, à la longueur du véhicule) et n'en montre que le van.
 */

const ID_BICOLORE = '3e370bd669cd81ca97bee98459905ce5'   // id en dur dans kapam-3d.js
/** Option renommée dans le CMS → nom sous lequel les fichiers 3D la connaissent (15/12 : « Façade de banquette côté porte gauche »). */
const NOMS_3D = { 'porte-acces-laterale-gauche': 'Porte accès latérale gauche' }
const SLUG_BICOLORE = 'mobilier-bicolore'

const sansAccents = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
const majuscule = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s)
/** Le navigateur lit-il la syntaxe de three.js (blocs « static » de classe) ? */
const moteurOk = (win) => { try { new win.Function('class A{static{}}'); return true } catch { return false } }

export const idDe = (slug) => (slug === SLUG_BICOLORE ? ID_BICOLORE : slug)

const CSS = `
.cfg_scene.avec-3d > :not([data-scene="canvas"]){display:none!important}
.cfg_scene.avec-3d [data-scene="canvas"]{position:absolute;inset:0}
.cfg_scene .scene3d{
  --measure-2:2px;--measure-4:4px;--measure-8:8px;--measure-12:12px;--measure-16:16px;--measure-24:24px;
  --bg-default:#fff;--bg-muted:var(--_1-primitives-colors---stone--100,#f5f5f4);
  --border-default:var(--_1-primitives-colors---stone--200,#e7e5e4);--border-strong:var(--_1-primitives-colors---stone--300,#d6d3d1);
  --border-width-default:1px;--radius-surface:16px;--radius-pill:9999px;--radius-xs:4px;
  --type-text-xs-medium:500 12px/1.4 Geist,system-ui,sans-serif;--type-accent-sm:500 12px/1.4 "Geist Mono",ui-monospace,monospace;--tracking-accent:.16em;
  --text-primary:var(--_1-primitives-colors---ink,#1c1917);--text-secondary:var(--_1-primitives-colors---stone--800,#292524);--text-tertiary:var(--_1-primitives-colors---stone--700,#44403c);
  --btn-primary-bg:var(--_1-primitives-colors---ink,#1c1917);--btn-primary-text:#fff;--status-warning-text:#f59e0b;
  --shadow-sm:0 1px 2px rgba(0,0,0,.08);--weight-bold:700;
  position:absolute;inset:0;margin:0;max-width:none;padding:0;z-index:auto}
.cfg_scene .scene3d .cadre{height:100%;min-height:0;border:0;border-radius:0}
.cfg_scene .scene3d .vues button{background:var(--bg-default);border:1px solid var(--border-default);border-radius:var(--radius-pill);padding:4px 12px;font:var(--type-text-xs-medium);color:var(--text-primary);cursor:pointer}
.cfg_scene .scene3d .vues button:hover{border-color:var(--border-strong)}
.cfg_scene .scene3d .vues button[aria-pressed=true]{background:var(--btn-primary-bg);color:var(--btn-primary-text);border-color:var(--btn-primary-bg)}
.cfg_scene .scene3d .note{font:var(--type-text-xs-medium);color:var(--text-tertiary)}
.cfg_scene .scene3d .revue-seul{display:none}
.cfg_scene .scene3d.sans-kit .calque,.cfg_scene .scene3d.sans-kit .bascule,.cfg_scene .scene3d.sans-kit .statut{display:none}
`

function script(doc, src) {
  return new Promise((ok, ko) => {
    const s = doc.createElement('script')
    s.src = src; s.onload = ok; s.onerror = () => ko(new Error('Chargement impossible : ' + src))
    doc.head.appendChild(s)
  })
}

/**
 * @param {{ document: Document, racine: Element, catalogue: any, app: any, base?: string }} p
 */
export function brancherScene3d({ document: doc, racine, catalogue: cat, app, base }) {
  const win = doc.defaultView
  const scene = racine.querySelector('[data-vue="2.1"]')
  const cadre = scene?.querySelector('[data-scene="canvas"]')
  if (!win || !scene || !cadre) return null
  const BASE = base ?? base3d(win)

  let etat = app.etat(), lance = false, page = null, avant = null, kitAvant = null
  // Les fichiers 3D relient leurs pièces aux options par le nom du catalogue. Quand le CMS renomme une option,
  // son ancien nom reste un repère de la 3D : NOMS_3D le garde, sinon la pièce ne s'affiche plus.
  const nomsDe = (o) => [o.nom, NOMS_3D[o.slug]].filter(Boolean)
  const optionParNom = new Map(cat.options.flatMap((o) => nomsDe(o).map((n) => [sansAccents(n), o])))

  /** Modèle 3D de la ligne de grille du devis (champ CMS « Modèle 3D », 14/12), sans le suffixe Triply que la 3D ajoute elle-même.
   *  null si le champ n'est pas exposé dans la page : la 3D garde alors sa règle kit + longueur. */
  function modeleCms() {
    if (!etat.kit) return null
    const l = ligneKit(etat, cat)      // la ligne de l'agencement choisi (simple colonne : travel_l1)
    const m = l?.modele ? String(l.modele).trim().toLowerCase().replace(/_triply$/, '') : ''
    return m || null
  }

  /* ----- État et catalogue au format du prototype ----- */
  function etatProto() {
    const options = {}, attributs = {}
    for (const slug of Object.keys(etat.options ?? {})) if (etat.options[slug]) options[idDe(slug)] = true
    for (const [slug, v] of Object.entries(etat.versions ?? {})) {
      const nom = cat.variantes?.find((x) => x.slug === v)?.nom ?? String(v)
      attributs['v_' + idDe(slug).slice(-8)] = nom
    }
    for (const cle of ['stratifie_decor', 'stratifie2_decor', 'literie_decor', 'sol_decor', 'paroi_decor']) {
      if (etat.attributs?.[cle]) attributs[cle] = etat.attributs[cle]
    }
    return { kit: majuscule(etat.kit), finition: majuscule(etat.finition), vehiculeId: etat.vehicule, longueur: etat.longueur, options, attributs, montage: etat.montage, sansKit: !etat.kit, modele: modeleCms() }
  }
  const C = {
    options: cat.options.flatMap((o) => nomsDe(o).map((nom) => ({ id: idDe(o.slug), nom }))),
    vehicules: cat.vehicules.map((v) => ({ id: v.slug, modele: v.modele, longueurs: (v.longueurs ?? []).map((l) => ({ etiquette: l.slug, gabarit: l.gabarit })) })),
  }
  /** « La 3D montre ce qui est dans le devis » : sol, parois et vitres d'après les options de préparation. */
  function etat3d() {
    const pris = cat.options.filter((o) => etat.options?.[o.slug])
    const a = etat.attributs ?? {}
    const plancher = pris.some((o) => /plancher/i.test(o.nom))
    const habillage = pris.some((o) => /habillage/i.test(o.nom))
    const vitres = pris.flatMap((o) => (etat.cases?.[o.slug] ?? []).map((c) => cat.variantes?.find((x) => x.slug === c)?.nom ?? String(c)))
    return {
      sol: a.sol_decor || (plancher ? 'nu_bois' : 'nu_tole'),
      paroi: etat.montage === 'atelier' ? (a.paroi_decor || 'p_gris_clair') : (habillage ? 'p_gris_clair' : 'p_tole'),
      vitres: { droite: vitres.some((v) => /droite/i.test(v)), gauche: vitres.some((v) => /gauche/i.test(v)), arriere: vitres.some((v) => /arri|hayon/i.test(v)) },
    }
  }

  /* ----- Bloc #page : une case par option ; le module observe ses enfants directs ----- */
  function synchroniser() {
    if (!page) return
    const visible = etat.etape === 2      // sans kit choisi : le van seul (etat.sansKit) ; sans finition : le kit en Best
    const col = doc.createElement('div')
    const coches = new Set()
    if (visible) {
      col.className = 'col-scene'
      for (const o of cat.options) {
        const l = doc.createElement('div'); l.className = 'ligne'
        const t = doc.createElement('span'); t.className = 'titre'; t.textContent = o.nom
        const c = doc.createElement('input'); c.type = 'checkbox'; c.dataset.option = idDe(o.slug); c.checked = !!etat.options?.[o.slug]
        if (c.checked) coches.add(c.dataset.option)
        l.append(t, c); col.append(l)
      }
    }
    page.replaceChildren(col)
    scene.classList.toggle('avec-3d', etat.etape === 2)   // les puces natives (factices) restent masquées dès que la 3D est chargée
    // Choix ou changement de kit (point 3, 15/12) : vue d'ensemble « Côté cuisine », pas de gros plan sur les options
    // offertes avec le kit, qui se cochent au même moment.
    const kit = visible ? [etat.kit, etat.vehicule, etat.longueur].join('|') : kitAvant
    const nouveauKit = visible && !!etat.kit && kitAvant !== null && kit !== kitAvant
    if (visible) kitAvant = kit
    if (nouveauKit) win.setTimeout(() => win.kapam3d?.vue?.(0), 0)
    // Une option qui vient d'être cochée : le module cadre la caméra sur sa pièce (évènement change).
    const nouvelles = avant && !nouveauKit ? [...coches].filter((id) => !avant.has(id)) : []
    if (visible && nouvelles.length && nouvelles.length <= 2) {
      win.setTimeout(() => {
        for (const id of nouvelles) page.querySelector(`input[data-option="${id}"]`)?.dispatchEvent(new win.Event('change', { bubbles: true }))
      }, 0)
    }
    if (visible) avant = coches
  }

  async function lancer() {
    if (lance) return
    lance = true
    // KAP-118 (validé par Thomas le 22/12) : three.js demande Safari ou iOS 16.4 au moins. Avant : message clair, sans zone vide.
    if (!moteurOk(win)) {
      scene.classList.add('avec-3d')
      const kit = cat.par?.kits?.get(etat.kit), photo = kit?.visuel || kit?.photo
      const p = doc.createElement('p'); p.dataset.sans3d = ''; p.setAttribute('role', 'status')
      p.style.cssText = 'margin:0;padding:24px;text-align:center;font-size:15px;line-height:1.5'
      p.textContent = 'La vue 3D demande un navigateur plus récent (iOS 16.4 ou plus). Vous pouvez continuer votre configuration\u00a0: le prix et le récapitulatif fonctionnent.'
      cadre.append(p)
      if (photo) { const i = doc.createElement('img'); i.src = photo; i.alt = kit.nom; i.style.cssText = 'display:block;width:100%;max-height:70%;object-fit:contain'; cadre.append(i) }
      return
    }
    try {
      const style = doc.createElement('style'); style.textContent = CSS; doc.head.appendChild(style)
      win.KAPAM_3D_BASE = BASE
      Object.defineProperty(win, 'etat', { configurable: true, get: etatProto })
      Object.defineProperty(win, 'C', { configurable: true, get: () => C })
      win.etat3d = etat3d
      const [nuanciers] = await Promise.all([
        texteNuanciers(win, BASE).catch(() => '{}'),
        win.THREE ? null : script(doc, BASE + 'vendor.min.js'),
      ])
      if (!doc.getElementById('nuanciers')) {
        const n = doc.createElement('script'); n.type = 'application/json'; n.id = 'nuanciers'; n.textContent = nuanciers
        doc.body.appendChild(n)
      }
      page = doc.createElement('div'); page.id = 'page'; page.hidden = true
      cadre.appendChild(page)
      await script(doc, BASE + 'kapam-3d.js')
      synchroniser()
    } catch (err) {
      console.warn('Scène 3D indisponible :', err)
      scene.classList.remove('avec-3d')
    }
  }

  function surConfiguration(ev) {
    etat = ev.detail.etat
    if (etat.etape === 2) { if (!lance) lancer(); else synchroniser() }
    else if (lance) synchroniser()
  }
  racine.addEventListener('kapam:configuration', surConfiguration)

  /* ----- Retours de la scène vers le panneau ----- */
  win.addEventListener('kapam3d:zone', (ev) => app.ouvrirGroupe('accessoires', 'z:' + ev.detail.zone))
  win.addEventListener('kapam3d:ajouter-option', (ev) => {
    const o = optionParNom.get(sansAccents(ev.detail.option))
    if (o && !app.etat().options?.[o.slug]) app.basculerOption(o.slug)
  })

  surConfiguration({ detail: { etat: app.etat() } })
  return { lancer, synchroniser }
}
