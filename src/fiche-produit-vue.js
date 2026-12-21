/* Rendu de la fiche produit (voir fiche-produit.js pour les règles et le contrat avec la page Webflow). */
import {
  etatVehicule, choixDisponibles, completerChoix, prixFiche, nuancierDe, elementDevis, suggestions, prixCarte,
  modelesCompatibles, modelesExclus, kitsCompatibles, dependLongueur, gabaritDe, vehiculeMemorise, nomVehicule, nomCourt, modeleCourt, marqueDe,
  besoinVehicule, avecArticle, lienRubrique, LIBELLES_GABARIT,
  CLE_CHOIX, CLE_COMPAT, CLE_LONGUEUR, aFinition,
} from './fiche-produit.js'
import { chargerElements } from './devis-liste.js'
import { compatiblePlateforme } from './catalogue.js'
import { num } from './regles.js'
import { euros } from './format.js'
import { pourcentage, remiser, barrer } from './remise.js'

const CSS = `
.kp-fp{display:flex;flex-direction:column;gap:28px;margin:8px 0 24px}
.kp-fp_groupe{display:flex;flex-direction:column;gap:12px}
.kp-fp_tete{display:flex;justify-content:space-between;align-items:baseline;gap:12px;font:500 16px/24px Geist,Arial,sans-serif;color:#0c0a09}
.kp-fp_tete span:last-child{font-weight:400;font-size:14px;color:#0c0a09}
.kp-fp_carte{display:flex;align-items:center;gap:16px;width:100%;text-align:left;padding:16px 20px;border:1px solid #e4e1d8;border-radius:12px;background:#fff;cursor:pointer;font:400 14px/20px Geist,Arial,sans-serif;color:#0c0a09}
.kp-fp_carte[aria-checked=true]{border:2px solid #0c0a09;padding:15px 19px}
.kp-fp_carte:focus-visible,.kp-fp_pastille:focus-visible,.kp-fp_gamme:focus-visible{outline:2px solid #0c0a09;outline-offset:2px}
.kp-fp_radio{flex:none;width:18px;height:18px;border-radius:50%;border:1px solid #c9c4bb;background:#fff}
.kp-fp_carte[aria-checked=true] .kp-fp_radio{border:5px solid #0c0a09}
.kp-fp_carte[role=checkbox] .kp-fp_radio{border-radius:4px}
.kp-fp_carte[role=checkbox][aria-checked=true] .kp-fp_radio{border:0;background:#0c0a09 url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='white' stroke-width='3' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M5 12.5l4.5 4.5L19 7.5'/%3E%3C/svg%3E") center/12px no-repeat}
.kp-fp_textes{display:flex;flex-direction:column;gap:2px;min-width:0}
.kp-fp_nom{font-weight:500;font-size:16px;line-height:22px}
.kp-fp_detail{color:#61564b}
.kp-fp_gammes{display:flex;flex-wrap:wrap;gap:8px}
.kp-fp_gamme{display:inline-flex;align-items:center;gap:8px;padding:8px 14px;border:1px solid #e4e1d8;border-radius:999px;background:#fff;cursor:pointer;font:500 14px/20px Geist,Arial,sans-serif;color:#0c0a09}
.kp-fp_gamme small{font:400 12px/16px Geist,Arial,sans-serif;color:#61564b}
.kp-fp_gamme[aria-pressed=true]{border:2px solid #0c0a09;padding:7px 13px}
.kp-fp_pastilles{display:flex;flex-wrap:wrap;gap:8px}
.kp-fp_pastille{position:relative;width:36px;height:36px;border-radius:50%;border:2px solid transparent;padding:2px;background:none;cursor:pointer}
.kp-fp_pastille span{display:block;width:100%;height:100%;border-radius:50%;background:#e9e7e1 center/cover no-repeat;box-shadow:inset 0 0 0 1px rgba(12,10,9,.08)}
.kp-fp_pastille[aria-pressed=true]{border-color:#0c0a09}
.kp-fp_pastille[aria-pressed=true]::after{content:'';position:absolute;right:-3px;bottom:-3px;width:18px;height:18px;border-radius:50%;border:2px solid #fff;background:#0c0a09 url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='white' stroke-width='3' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M5 12.5l4.5 4.5L19 7.5'/%3E%3C/svg%3E") center/10px no-repeat}
.kp-fp_encart{padding:16px 20px;border-radius:12px;background:#edece6;font:400 14px/21px Geist,Arial,sans-serif;color:#0c0a09}
.kp-fp_encart p{margin:0}.kp-fp_encart p+p{margin-top:4px;font-size:12px;line-height:18px;color:#61564b}
.kp-fp_etat{display:inline-flex;align-items:center;gap:6px;font:400 13px/20px Geist,Arial,sans-serif}
.kp-fp_etat.est-ok{color:#3f7a55}.kp-fp_etat.est-non{color:#b42318}
.kp-fp_effacer{background:none;border:0;padding:0;font:500 13px/20px Geist,Arial,sans-serif;color:#0c0a09;text-decoration:underline;cursor:pointer}
.kp-fp_menus{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.6fr);gap:8px}
.kp-fp_menus.avec-longueur{grid-template-columns:minmax(0,1fr) minmax(0,1.6fr) minmax(0,1fr)}
.kp-fp_menus select{height:44px;padding:0 12px;border:1px solid #e4e1d8;border-radius:8px;background:#fff;font:400 14px/20px Geist,Arial,sans-serif;color:#0c0a09}
.kp-fp_menus select:disabled{color:#a8a29e}
.kp-fp_message{margin:0;font:400 14px/21px Geist,Arial,sans-serif;color:#61564b}
.kp-fp_message.est-non{font-weight:500;color:#b42318}
.kp-fp_ajoute{margin:12px 0 0;font:400 12px/1.5 Geist,Arial,sans-serif;color:#61564b;text-align:left}
.kp-fp_bloque{opacity:.35;pointer-events:none}
.kp-fp_secondaire{display:flex;justify-content:center;align-items:center;margin-top:10px;height:48px;border:1px solid #d6d3cb;border-radius:8px;background:#fff;font:500 15px/20px Geist,Arial,sans-serif;color:#0c0a09;text-decoration:none}
.kp-fp_apartir{display:block;font:400 13px/18px Geist,Arial,sans-serif;color:#61564b}
.kp-fp_compat{display:flex;flex-wrap:wrap;gap:8px}
[data-fiche="accessoire"] .button-primary.is-fiche-acc{display:flex;width:100%;justify-content:center;box-sizing:border-box}
[data-fiche="accessoire"] .button-primary.is-fiche-acc.kp-fp_bloque{opacity:1;background:#a8a29e;border-color:#a8a29e;color:#fff;pointer-events:none}
.kp-fp_menus select{-webkit-appearance:none;appearance:none;padding-right:36px;background:#fff url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 256 256'%3E%3Cpath fill='%230c0a09' d='M213.66,101.66l-80,80a8,8,0,0,1-11.32,0l-80-80A8,8,0,0,1,53.66,90.34L128,164.69l74.34-74.35a8,8,0,0,1,11.32,11.32Z'/%3E%3C/svg%3E") right 12px center/16px no-repeat}
.kp-fp_etat::before{content:'';width:14px;height:14px;flex:none;background:currentColor;-webkit-mask:var(--kp-ico) center/contain no-repeat;mask:var(--kp-ico) center/contain no-repeat}
.kp-fp_etat.est-ok{--kp-ico:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 256 256'%3E%3Cpath d='M173.66,98.34a8,8,0,0,1,0,11.32l-56,56a8,8,0,0,1-11.32,0l-24-24a8,8,0,0,1,11.32-11.32L112,148.69l50.34-50.35A8,8,0,0,1,173.66,98.34ZM232,128A104,104,0,1,1,128,24,104.11,104.11,0,0,1,232,128Zm-16,0a88,88,0,1,0-88,88A88.1,88.1,0,0,0,216,128Z'/%3E%3C/svg%3E")}
.kp-fp_etat.est-non{--kp-ico:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 256 256'%3E%3Cpath d='M128,24A104,104,0,1,0,232,128,104.11,104.11,0,0,0,128,24Zm0,192a88,88,0,1,1,88-88A88.1,88.1,0,0,1,128,216Zm16-40a8,8,0,0,1-8,8,16,16,0,0,1-16-16V128a8,8,0,0,1,0-16,16,16,0,0,1,16,16v40A8,8,0,0,1,144,176ZM112,84a12,12,0,1,1,12,12A12,12,0,0,1,112,84Z'/%3E%3C/svg%3E")}
.kp-fp_etat:not(.est-ok):not(.est-non)::before{display:none}
.kp-fp_lien{display:inline-block;margin-top:12px;font:500 14px/20px Geist,Arial,sans-serif;color:#0c0a09;text-decoration:underline;text-underline-offset:4px}
.kp-fp_echantillon{flex:none;width:28px;height:28px;border-radius:6px;box-shadow:inset 0 0 0 1px rgba(12,10,9,.08)}
.kp-fp_familles{display:flex;gap:16px;font:500 13px/18px Geist,Arial,sans-serif}
.kp-fp_familles button{background:none;border:0;padding:0 0 2px;color:#61564b;cursor:pointer;font:inherit;border-bottom:1px solid transparent}
.kp-fp_familles button[aria-pressed=true]{color:#0c0a09;border-bottom-color:#0c0a09}
.kp-fp_badge{position:absolute;left:16px;bottom:16px;display:inline-flex;align-items:center;gap:8px;padding:6px 12px 6px 6px;border-radius:999px;background:#fff;font:500 13px/18px Geist,Arial,sans-serif;color:#0c0a09;box-shadow:0 1px 2px rgba(12,10,9,.08)}
.kp-fp_badge span{width:22px;height:22px;border-radius:50%;background:#e9e7e1 center/cover no-repeat;box-shadow:inset 0 0 0 1px rgba(12,10,9,.08)}
.kp-fp_compat-titre{margin:32px 0 0;padding-bottom:12px;font:500 16px/24px Geist,Arial,sans-serif;color:#0c0a09}
[data-fiche="accessoire"] .fiche-acc_table{border:0;border-top:1px solid #e4e1d8;border-radius:0;margin-top:0}
[data-fiche="accessoire"] .fiche-acc_table_ligne{display:grid;grid-template-columns:140px minmax(0,1fr);gap:16px;padding:16px 0;border:0;border-bottom:1px solid #e4e1d8}
[data-fiche="accessoire"] .fiche-acc_table_cellule{border:0;padding:0;background:none;font:400 14px/20px Geist,Arial,sans-serif;color:#0c0a09}
[data-fiche="accessoire"] .fiche-acc_table_cellule.is-titre{font-weight:400;color:#61564b}
.kp-fp_chip{padding:4px 10px;border-radius:999px;background:#edece6;font:500 13px/18px Geist,Arial,sans-serif;color:#0c0a09}
.kp-fp_sugg{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:24px}
.kp-carte{display:flex;flex-direction:column;gap:4px;text-decoration:none;color:#0c0a09}
.kp-carte_visuel{position:relative;aspect-ratio:1;border-radius:12px;overflow:hidden;background:#f1f0eb;margin-bottom:10px}
.kp-carte_visuel img{width:100%;height:100%;object-fit:cover;display:block}
.kp-carte_pastille{position:absolute;left:12px;top:12px;display:inline-flex;align-items:center;gap:6px;padding:6px 10px 6px 8px;border-radius:999px;background:#fff;font:500 12px/16px Geist,Arial,sans-serif;color:#0c0a09}
.kp-carte_pastille::before{content:'';width:14px;height:14px;background:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%233F7A55' stroke-width='2.4' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M5 12.5l4.5 4.5L19 7.5'/%3E%3C/svg%3E") center/contain no-repeat}
.kp-carte_nom{margin:0;font:500 18px/24px 'Rethink Sans',Geist,Arial,sans-serif}
.kp-carte_prix{margin:0;font:400 15px/22px Geist,Arial,sans-serif;color:#61564b}
@media (max-width:991px){.kp-fp_sugg{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media (max-width:479px){[data-fiche="accessoire"] .fiche-acc_table_ligne{grid-template-columns:96px minmax(0,1fr)}.kp-fp_menus,.kp-fp_menus.avec-longueur{grid-template-columns:minmax(0,1fr)}.kp-fp_sugg{grid-template-columns:minmax(0,1fr)}}
`

const ech = (t) => String(t ?? '').replace(/[&<>"']/g, (x) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[x]))
const prixTexte = ({ montant, aPartir, des }) => (num(montant) ? `${aPartir || des ? 'dès ' : ''}${euros(montant)}` : '')

/** Stockage de session (véhicule partagé avec les fiches kit et les landings). */
export function stockageSession(win = globalThis) {
  const s = () => { try { return win.sessionStorage } catch { return null } }
  return {
    lire: (cle) => { try { const v = s()?.getItem(cle); if (v == null) return null; try { return JSON.parse(v) } catch { return v } } catch { return null } },
    ecrire: (cle, v) => { try { if (v == null) s()?.removeItem(cle); else s()?.setItem(cle, typeof v === 'string' ? v : JSON.stringify(v)) } catch { /* indisponible */ } },
  }
}

export function creerFicheProduit({ document: doc = document, catalogue: c, stockage = stockageSession(doc.defaultView) }) {
  const fiche = doc.querySelector('[data-fiche="accessoire"]')
  const o = fiche && c.par.options.get(fiche.dataset.slug)
  if (!o) return null
  const bouton = fiche.querySelector('[data-devis-ajouter]')
  const idBouton = bouton?.dataset.devisAjouter || o.slug

  if (!doc.getElementById('kp-fp-css')) { const st = doc.createElement('style'); st.id = 'kp-fp-css'; st.textContent = CSS; doc.head.appendChild(st) }

  // État : véhicule mémorisé (fiche kit, landing ou fiche produit), longueur mémorisée pour ce véhicule.
  const memo = vehiculeMemorise(c, stockage.lire)
  const l = stockage.lire(CLE_LONGUEUR)
  let s = completerChoix(o, c, { vehicule: memo?.slug ?? null, longueur: memo && l?.vehicule === memo.slug ? l.longueur : null })
  let marque = memo?.marque ?? null

  const zone = doc.createElement('div'); zone.className = 'kp-fp'; zone.dataset.fp = ''
  if (bouton) bouton.parentNode.insertBefore(zone, bouton)
  else fiche.querySelector('.fiche-kit_prix')?.after(zone)
  const ajoute = doc.createElement('p'); ajoute.className = 'kp-fp_ajoute'
  const secondaire = doc.createElement('a'); secondaire.className = 'kp-fp_secondaire'; secondaire.hidden = true
  const lienAtelier = doc.createElement('a'); lienAtelier.className = 'kp-fp_lien'; lienAtelier.hidden = true
  lienAtelier.textContent = 'Poser une question à l’atelier'; lienAtelier.href = '/contact'
  bouton?.after(ajoute); ajoute.before(secondaire); secondaire.after(lienAtelier)
  const apartir = doc.createElement('span'); apartir.className = 'kp-fp_apartir'; apartir.textContent = 'À partir de'
  const prixEl = fiche.querySelector('[data-champ="prix"]')
  const blocPrix = prixEl?.closest('.fiche-kit_prix') ?? prixEl?.parentNode
  blocPrix?.prepend(apartir)
  // Remise du CMS (« Remise (%) », « Fin de la remise ») : appliquée ici à chaque nouveau prix, donc retirée de remises.js.
  const porteur = prixEl?.closest('[data-remise]') ?? bouton?.closest('[data-remise]')
  const pct = porteur ? pourcentage({ remise: porteur.dataset.remise, finRemise: porteur.dataset.finRemise }) : 0
  for (const x of [prixEl, bouton]) x?.setAttribute('data-remise-faite', '')
  // Le montant est écrit avec « € » : le « € » séparé du Designer est masqué.
  for (const x of prixEl?.parentNode?.children ?? []) if (x !== prixEl && x.textContent.trim() === '€') x.hidden = true

  // Visuel principal : le décor choisi s'y affiche (sol) ou s'y signale (pastille du coloris stratifié).
  const visuel = fiche.querySelector('.fiche-kit_visuel_img')
  const visuelOrigine = visuel ? { src: visuel.getAttribute('src'), srcset: visuel.getAttribute('srcset'), sizes: visuel.getAttribute('sizes') } : null
  const badge = doc.createElement('div'); badge.className = 'kp-fp_badge'; badge.hidden = true
  if (visuel?.parentElement) {
    if (getComputedStyle(visuel.parentElement).position === 'static') visuel.parentElement.style.position = 'relative'
    visuel.parentElement.append(badge)
  }
  const rendreVisuel = () => {
    if (!visuel) return
    const n = nuancierDe(o, c, s)
    const decor = n ? (c.decors ?? []).find((d) => d.slug === s.decor) : null
    const montrer = n?.table === 'Sol' && decor?.visuel
    if (montrer) { visuel.removeAttribute('srcset'); visuel.removeAttribute('sizes'); visuel.setAttribute('src', decor.visuel) }
    else if (visuel.dataset.kpDecor && visuelOrigine) {
      visuel.setAttribute('src', visuelOrigine.src ?? '')
      for (const k of ['srcset', 'sizes']) if (visuelOrigine[k]) visuel.setAttribute(k, visuelOrigine[k])
    }
    visuel.dataset.kpDecor = montrer ? decor.slug : ''
    const avecBadge = decor && !montrer
    badge.hidden = !avecBadge
    if (avecBadge) {
      badge.innerHTML = `<span style="${decor.visuel ? `background-image:url('${ech(decor.visuel)}')` : decor.couleur ? `background:${ech(decor.couleur)}` : ''}"></span>${ech(n.table === 'Sol' ? 'Décor' : 'Coloris')} : ${ech(decor.nom)}`
    }
  }

  const garderVehicule = (v) => {
    if (v) {
      stockage.ecrire(CLE_CHOIX, { m: marqueDe(v, c), v: v.modele, a: v.millesime ?? '' })
      stockage.ecrire(CLE_COMPAT, `${marqueDe(v, c)} ${v.modele}`.trim())
    } else { stockage.ecrire(CLE_CHOIX, null); stockage.ecrire(CLE_COMPAT, null); stockage.ecrire(CLE_LONGUEUR, null) }
  }
  const changer = (maj) => { s = completerChoix(o, c, { ...s, ...maj }); rendre() }

  /* ------------------------------------------------------------ blocs --- */
  const carte = (role, coche, titre, detail, prix, attrs, echantillon = '') => `<button type="button" class="kp-fp_carte" role="${role}" aria-checked="${coche}" ${attrs}>
      <span class="kp-fp_radio" aria-hidden="true"></span>${echantillon ? `<span class="kp-fp_echantillon" style="${echantillon}" aria-hidden="true"></span>` : ''}<span class="kp-fp_textes"><span class="kp-fp_nom">${ech(titre)}</span>
      ${detail ? `<span class="kp-fp_detail">${ech(detail)}</span>` : ''}<span>${ech(prix)}</span></span></button>`

  function htmlChoix(d) {
    const blocs = { finition: '', nuancier: '', choix: '', encart: '' }
    const choix = []
    if (d.lignes.length) {
      const sel = d.lignes.find((x) => x.slug === s.ligne)
      choix.push(`<div class="kp-fp_groupe" role="radiogroup" aria-label="${ech(o.titreVersions || 'Version')}"><div class="kp-fp_tete"><span>${ech(o.titreVersions || 'Version')}</span><span>${ech(sel?.libelle ?? '')}</span></div>
        ${d.lignes.map((x) => carte('radio', x.slug === s.ligne, x.libelle, '', euros(x.prix), `data-fp-ligne="${ech(x.slug)}"`)).join('')}</div>`)
    }
    if (d.versions.length > 1) {
      const sel = d.versions.find((x) => x.slug === s.version)
      const prixV = (x) => (s.finition === 'best' && num(x.prixBest) ? x.prixBest : x.prixTtc)
      choix.push(`<div class="kp-fp_groupe" role="radiogroup" aria-label="${ech(o.titreVersions || 'Version')}"><div class="kp-fp_tete"><span>${ech(o.titreVersions || 'Version')}</span><span>${ech(sel?.nom ?? '')}</span></div>
        ${d.versions.map((x) => carte('radio', x.slug === s.version, x.nom, x.detail || '', euros(prixV(x)), `data-fp-version="${ech(x.slug)}"`)).join('')}</div>`)
    }
    if (d.cases.length) {
      choix.push(`<div class="kp-fp_groupe"><div class="kp-fp_tete"><span>${ech(o.titreVersions || 'Choix')}</span><span></span></div>
        ${d.cases.map((x) => carte('checkbox', (s.cases ?? []).includes(x.slug), x.nom, x.detail || '', euros(x.prixTtc), `data-fp-case="${ech(x.slug)}"`)).join('')}</div>`)
    }
    blocs.choix = choix.join('')
    const n = nuancierDe(o, c, s)
    const decorChoisi = n ? (c.decors ?? []).find((d) => d.slug === s.decor) : null
    const fond = (d) => (d?.visuel ? `background-image:url('${ech(d.visuel)}');background-size:cover` : d?.couleur ? `background-color:${ech(d.couleur)}` : '')
    if (d.finition) {
      const p = (f) => euros(prixFiche(o, c, { ...s, finition: f, gamme: null }).montant)
      const fin = (slug) => c.par.finitions?.get(slug)
      const soft = fin('soft'), best = fin('best')
      blocs.finition = `<div class="kp-fp_groupe" role="radiogroup" aria-label="Finition"><div class="kp-fp_tete"><span>Finition</span><span>${s.finition === 'best' ? 'Best' : 'Soft'}</span></div>
        ${carte('radio', s.finition !== 'best', soft?.nom || 'Soft', soft?.sousLibelle || 'Bois brut', p('soft'), 'data-fp-finition="soft"', 'background:#d8c3a0')}
        ${carte('radio', s.finition === 'best', best?.nom || 'Best', best?.sousLibelle || 'Stratifié', p('best'), 'data-fp-finition="best"', (s.finition === 'best' && fond(decorChoisi)) || 'background:#5b4a3f')}</div>`
    }
    if (n) {
      const titre = n.table === 'Sol' ? 'Décor du sol' : 'Coloris du stratifié'
      if (!n.gammes.length) blocs.nuancier = `<div class="kp-fp_groupe"><div class="kp-fp_tete"><span>${titre}</span><span></span></div><p class="kp-fp_message">Le coloris se choisit avec l'atelier, au moment du devis.</p></div>`
      else {
        const gamme = n.gammes.find((g) => g.slug === s.vueGamme) ?? n.gammes.find((g) => g.slug === s.gamme) ?? n.gammes[0]
        const familles = [...new Set(gamme.decors.map((d) => d.famille).filter(Boolean))]
        const famille = familles.includes(s.famille) ? s.famille : null
        const decors = famille ? gamme.decors.filter((d) => d.famille === famille) : gamme.decors
        blocs.nuancier = `<div class="kp-fp_groupe"><div class="kp-fp_tete"><span>${titre}</span><span>${ech(decorChoisi?.nom ?? 'À choisir')}</span></div>
          ${n.gammes.length > 1 ? `<div class="kp-fp_gammes">${n.gammes.map((g) => `<button type="button" class="kp-fp_gamme" aria-pressed="${g.slug === gamme.slug}" data-fp-gamme="${ech(g.slug)}">${ech(g.nom)} <small>${ech(g.note || (num(g.supplement) && g.supplement ? '+ ' + euros(g.supplement) : 'inclus'))}</small></button>`).join('')}</div>` : ''}
          ${familles.length > 1 ? `<div class="kp-fp_familles"><button type="button" aria-pressed="${!famille}" data-fp-famille="">Tous</button>${familles.map((f) => `<button type="button" aria-pressed="${f === famille}" data-fp-famille="${ech(f)}">${ech(f)}</button>`).join('')}</div>` : ''}
          <div class="kp-fp_pastilles">${decors.map((d) => `<button type="button" class="kp-fp_pastille" aria-pressed="${d.slug === s.decor}" data-fp-decor="${ech(d.slug)}" data-fp-decor-gamme="${ech(gamme.slug)}" title="${ech(d.nom)}" aria-label="${ech(d.nom)}"><span style="${fond(d)}"></span></button>`).join('')}</div></div>`
      }
    }
    if (o.montage === 'atelier') {
      const deps = (o.dependDe ?? []).map((x) => c.par.options.get(x)).filter(Boolean)
      const dep = deps[0]
      const prixDep = dep ? prixCarte(dep, c).montant : null
      blocs.encart = `<div class="kp-fp_encart"><p>Posé uniquement dans notre atelier${dep ? `, avec ${ech(avecArticle(dep.nom))}` : ''}.</p>${dep ? `<p>Nécessite ${ech(dep.nom)}${num(prixDep) ? ` (dès ${euros(prixDep)})` : ''}, à ajouter aussi à votre devis.</p>` : ''}</div>`
    }
    return blocs.finition + blocs.nuancier + blocs.choix + blocs.encart
  }

  function htmlVehicule(v, etat) {
    const vivants = c.vehicules.filter((x) => x.statut !== 'retire' && x.statut !== 'a-creer')
    const marques = c.marques.filter((m) => vivants.some((x) => x.marque === m.slug))
    const modeles = marque ? vivants.filter((x) => x.marque === marque) : []
    const avecLongueur = !!v && dependLongueur(o) && (v.longueurs ?? []).length > 1
    const opt = (val, lib, sel) => `<option value="${ech(val)}"${sel ? ' selected' : ''}>${ech(lib)}</option>`
    const etiquette = { compatible: ['est-ok', 'Compatible'], 'non-compatible': ['est-non', 'Non compatible'], 'a-confirmer': ['', 'À confirmer avec l’atelier'] }[etat]
    return `<div class="kp-fp_groupe" data-fp-vehicule><div class="kp-fp_tete"><span>Votre véhicule</span><span>${etiquette ? `<span class="kp-fp_etat ${etiquette[0]}">${etiquette[1]}</span>` : ''}${v ? ' · <button type="button" class="kp-fp_effacer" data-fp-effacer>Effacer</button>' : ''}</span></div>
      <div class="kp-fp_menus${avecLongueur ? ' avec-longueur' : ''}">
        <select data-fp-marque aria-label="Marque de votre véhicule">${opt('', 'Marque', !marque)}${marques.map((m) => opt(m.slug, m.nom, m.slug === marque)).join('')}</select>
        <select data-fp-modele aria-label="Modèle de votre véhicule"${marque ? '' : ' disabled'}>${opt('', 'Modèle', !v)}${modeles.map((x) => opt(x.slug, modeleCourt(x) + (x.millesime ? ' · ' + x.millesime : ''), x.slug === v?.slug)).join('')}</select>
        ${avecLongueur ? `<select data-fp-longueur aria-label="Longueur de votre véhicule">${opt('', 'Longueur', !s.longueur)}${v.longueurs.map((x) => opt(x.slug, LIBELLES_GABARIT[x.gabarit] ? `${LIBELLES_GABARIT[x.gabarit]} (${x.etiquette})` : x.etiquette, x.slug === s.longueur)).join('')}</select>` : ''}
      </div>${htmlMessage(v, etat)}</div>`
  }

  function htmlMessage(v, etat) {
    if (etat === 'non-compatible') {
      const modeles = modelesCompatibles(o, c)
      const liste = modeles.length > 4 ? 'les véhicules listés dans le tableau Compatibilité, plus bas'
        : modeles.length > 1 ? `${modeles.slice(0, -1).join(', ')} et ${modeles.at(-1)}` : modeles[0]
      return `<p class="kp-fp_message est-non">Ce produit n’est pas prévu pour votre ${ech(nomCourt(v, c))}.</p>
        <p class="kp-fp_message">${liste ? `Il est prévu pour ${ech(liste)}. ` : ''}Un doute sur votre version ? Effacez votre véhicule et choisissez-le à nouveau.</p>`
    }
    if (etat === 'inconnu' && (o.grille ?? []).some((x) => x.plateforme)) {
      const prix = o.grille.map((x) => x.prix).filter(num)
      return `<p class="kp-fp_message">Choisissez votre véhicule pour voir le prix exact${prix.length > 1 ? ` : de ${euros(Math.min(...prix))} à ${euros(Math.max(...prix))} selon le modèle` : ''}.</p>`
    }
    if (etat !== 'non-compatible' && v && dependLongueur(o) && !gabaritDe(v, s.longueur) && (v.longueurs ?? []).length > 1) {
      return '<p class="kp-fp_message">Choisissez la longueur de votre véhicule : le prix en dépend.</p>'
    }
    return ''
  }

  function rendreCompatibilite() {
    const cellV = fiche.querySelector('[data-champ="vehicules"]'), cellK = fiche.querySelector('[data-champ="kits"]')
    const table = (cellV ?? cellK)?.closest('.fiche-acc_table')
    if (table && !table.previousElementSibling?.classList.contains('kp-fp_compat-titre')) {
      const t = doc.createElement('h3'); t.className = 'kp-fp_compat-titre'; t.textContent = 'Compatibilité'; table.before(t)
    }
    const chips = (l) => `<div class="kp-fp_compat">${l.map((n) => `<span class="kp-fp_chip">${ech(n)}</span>`).join('')}</div>`
    if (cellV) {
      const dep = (o.dependDe ?? []).map((x) => c.par.options.get(x)).find((x) => x && ((x.plateformes ?? []).length || (x.nonCompatibles ?? []).length))
      if (!(o.plateformes ?? []).length && (o.nonCompatibles ?? []).length) cellV.innerHTML = `Tous les véhicules, sauf ${ech(modelesExclus(o, c).join(', '))}`
      else if (modelesCompatibles(o, c).length) cellV.innerHTML = chips(modelesCompatibles(o, c))
      else if (dep) cellV.innerHTML = `Comme ${ech(avecArticle(dep.nom))}`
      else cellV.textContent = 'Tous les véhicules'
    }
    if (cellK) { const k = kitsCompatibles(o, c); cellK.innerHTML = k.length ? chips(k) : 'Tous les kits' }
  }

  function rendreSuggestions(v, etat) {
    const bloc = doc.querySelector('[data-bloc="suggestions"]')
    if (!bloc) return
    const dansDevis = new Set(chargerElements().map((x) => String(x.id).split('|')[0]))
    const nonCompatible = etat === 'non-compatible'
    const connu = v && etat !== 'a-confirmer' ? v : null
    const l = suggestions(o, c, { vehicule: connu, pose: o.montage === 'atelier', dansDevis })
    if (!l.length) { bloc.hidden = true; return }
    bloc.hidden = false
    const h2 = bloc.querySelector('h2'), tag = bloc.querySelector('.tag-top-title_text')
    const court = v ? modeleCourt(v) : ''
    const pourVous = connu ? `Pour votre ${nomCourt(connu, c)}` : null
    if (h2) h2.textContent = nonCompatible ? `Les accessoires compatibles avec votre ${court}`
      : l[0].necessaire ? `Pour poser ${avecArticle(o.nom)}` : `Souvent ajouté avec ${avecArticle(o.nom)}`
    if (tag) tag.textContent = (l[0].necessaire && !nonCompatible ? 'À prévoir avec' : pourVous ?? 'Pour compléter').toUpperCase()
    const btn = [...bloc.querySelectorAll('a.button-primary')].find((a) => !a.closest('.kp-fp_sugg'))
    if (btn) {
      const r = lienRubrique(o, connu)
      const libelle = nonCompatible ? `Voir tous les accessoires pour votre ${court}` : r.libelle
      const href = nonCompatible ? `/boutique/accessoires?marque=${encodeURIComponent(v.marque)}&modele=${encodeURIComponent(v.slug)}` : r.href
      const txt = btn.querySelector('div') ?? btn
      txt.textContent = libelle; btn.setAttribute('href', href)
    }
    let grille = bloc.querySelector('.kp-fp_sugg')
    if (!grille) {
      grille = doc.createElement('div'); grille.className = 'kp-fp_sugg'
      const ancienne = bloc.querySelector('[data-champ="suggestions"]')
      if (ancienne) { ancienne.hidden = true; ancienne.after(grille) } else bloc.querySelector('.container-medium')?.append(grille)
    }
    const base = (doc.defaultView?.location?.pathname ?? '/config-options/x').replace(/[^/]+\/?$/, '')
    grille.innerHTML = l.map(({ option: x, necessaire }) => {
      const p = prixCarte(x, c, connu)
      const pastille = necessaire ? (o.montage === 'atelier' && nuancierDe(o, c, s)?.table === 'Sol' ? 'Nécessaire pour ce décor' : 'Nécessaire pour ce produit')
        : connu ? `Compatible ${court}` : ''
      return `<a class="kp-carte" href="${ech(base + x.slug)}"><div class="kp-carte_visuel">${x.visuel ? `<img src="${ech(x.visuel)}" alt="" loading="lazy">` : ''}${pastille ? `<span class="kp-carte_pastille">${ech(pastille)}</span>` : ''}</div>
        <h3 class="kp-carte_nom">${ech(x.nom)}</h3><p class="kp-carte_prix">${ech(prixTexte(p))}</p></a>`
    }).join('')
  }

  /* ------------------------------------------------------------ rendu --- */
  function rendre() {
    const v = c.par.vehicules.get(s.vehicule) ?? null
    const etat = etatVehicule(o, v, c)
    const d = choixDisponibles(o, c, s)
    zone.innerHTML = htmlChoix(d) + (d.vehicule ? htmlVehicule(v, etat) : '')

    const p = prixFiche(o, c, s)
    const remise = (n) => (num(n) && pct ? remiser(n, pct) : n)
    if (prixEl && num(p.montant)) { prixEl.textContent = euros(remise(p.montant)); barrer(prixEl, pct ? euros(p.montant) : null) }
    apartir.hidden = !p.aPartir

    const el = elementDevis(o, c, s, doc.defaultView?.location?.pathname ?? null)
    if (bouton) {
      const bloque = etat === 'non-compatible'
      bouton.classList.toggle('kp-fp_bloque', bloque)
      bouton.setAttribute('aria-disabled', bloque ? 'true' : 'false')
      if (bloque) { delete bouton.dataset.devisAjouter; bouton.dataset.devisAjouterBloque = idBouton }
      else {
        bouton.dataset.devisAjouter = el.id
        Object.assign(bouton.dataset, { nom: el.nom, prix: num(el.prix) ? String(remise(el.prix)) : '', detail: el.detail, vehicules: el.vehicules.join(',') })
        if (el.image) bouton.dataset.image = el.image
      }
    }
    ajoute.hidden = etat === 'non-compatible'
    ajoute.textContent = 'Ajouté avec : ' + ([el.detail, d.vehicule && !v ? 'véhicule à préciser' : null].filter(Boolean).join(' · ') || o.nom)
    secondaire.hidden = etat !== 'non-compatible'
    lienAtelier.hidden = true
    if (v && etat === 'non-compatible') {
      secondaire.textContent = `Voir les accessoires pour votre ${modeleCourt(v)}`
      lienAtelier.hidden = false
      secondaire.href = `/boutique/accessoires?marque=${encodeURIComponent(v.marque)}&modele=${encodeURIComponent(v.slug)}`
    }
    rendreCompatibilite()
    rendreSuggestions(v, etat)
    rendreVisuel()
  }

  /* ---------------------------------------------------------- actions --- */
  zone.addEventListener('click', (ev) => {
    const t = ev.target.closest('button'); if (!t) return
    const d = t.dataset
    if ('fpLigne' in d) changer({ ligne: d.fpLigne })
    else if ('fpVersion' in d) changer({ version: d.fpVersion })
    else if ('fpCase' in d) { const l = new Set(s.cases ?? []); l.has(d.fpCase) ? l.delete(d.fpCase) : l.add(d.fpCase); changer({ cases: [...l] }) }
    else if ('fpFinition' in d) changer({ finition: d.fpFinition, gamme: null, decor: null, vueGamme: null })
    else if ('fpGamme' in d) changer({ vueGamme: d.fpGamme, famille: null })
    else if ('fpFamille' in d) changer({ famille: d.fpFamille || null })
    else if ('fpDecor' in d) changer({ decor: d.fpDecor, gamme: d.fpDecorGamme })
    else if ('fpEffacer' in d) { marque = null; garderVehicule(null); changer({ vehicule: null, longueur: null, ligne: null }) }
  })
  zone.addEventListener('change', (ev) => {
    const t = ev.target
    if (t.matches('[data-fp-marque]')) { marque = t.value || null; garderVehicule(null); changer({ vehicule: null, longueur: null, ligne: null }) }
    else if (t.matches('[data-fp-modele]')) {
      const v = c.par.vehicules.get(t.value) ?? null
      garderVehicule(v); changer({ vehicule: v?.slug ?? null, longueur: null, ligne: null })
    } else if (t.matches('[data-fp-longueur]')) {
      stockage.ecrire(CLE_LONGUEUR, t.value ? { vehicule: s.vehicule, longueur: t.value } : null)
      changer({ longueur: t.value || null })
    }
  })
  bouton?.addEventListener('click', (ev) => { if (bouton.getAttribute('aria-disabled') === 'true') ev.preventDefault() })
  doc.defaultView?.addEventListener?.('kapam:devis', () => rendreSuggestions(c.par.vehicules.get(s.vehicule) ?? null, etatVehicule(o, c.par.vehicules.get(s.vehicule) ?? null, c)))

  rendre()
  return { etat: () => ({ ...s }), changer, rendre, option: o }
}

export { aFinition }
