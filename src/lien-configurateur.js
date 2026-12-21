/* Fiche kit → configurateur avec la sélection de la fiche (validé le 17/12, fait le 21/12).
 * Les liens vers /configurateur du contenu de la fiche (« Personnalisez votre Travel », « Configurer mon kit »)
 * emportent le kit, la finition, les housses, le stratifié (Best) et la pose en atelier. La navigation, le panneau
 * « Mon devis » et le pied de page gardent leur lien simple. Lu par src/v11/depuis-fiche.js. */

const HORS_CONTENU = 'nav, header, footer, [role="dialog"], #devis-recap, [data-devis], .navbar, .w-nav'

/** Sélection de la fiche (window.kapamFiche.choix() du script de la fiche kit) → paramètres d'adresse, ou null. */
export function parametresFiche(choix, poseAtelier) {
  if (!choix?.kit) return null
  const p = new URLSearchParams()
  const slug = (x) => String(x ?? '').toLowerCase().trim()
  p.set('kit', slug(choix.kit))
  if (choix.finition) p.set('finition', slug(choix.finition))
  // Les décors gardent leur casse : ce sont les identifiants des fichiers 3D (« u_H852_W03 », « t_coton_sapin »).
  if (choix.tissu?.id) p.set('literie', String(choix.tissu.id))
  if (choix.stratifie?.id && slug(choix.finition) === 'best') p.set('stratifie', String(choix.stratifie.id))
  if (poseAtelier) p.set('montage', 'atelier')
  return p
}

/** Lien du contenu de la fiche vers le configurateur, sans paramètres ? */
export function estLienConfigurateur(a, base) {
  if (!a?.getAttribute || a.dataset?.action || a.closest?.(HORS_CONTENU)) return false
  try {
    const u = new URL(a.getAttribute('href') || '', base)
    return u.origin === new URL(base).origin && u.pathname.replace(/\/$/, '') === '/configurateur' && !u.search && !u.hash
  } catch { return false }
}

/** Sur une fiche kit, réécrit l'adresse du lien au moment où on s'en sert (clic, clic milieu, menu contextuel, clavier). */
export function brancherLienConfigurateur(doc = document, win = window) {
  const fiche = doc.querySelector('[data-fiche="kit"]')
  if (!fiche) return
  const majLien = (ev) => {
    const a = ev.target?.closest?.('a[href]')
    if (!a) return
    if (!a.dataset.kpConfig && !estLienConfigurateur(a, win.location.href)) return
    let choix = null
    try { choix = win.kapamFiche?.choix?.() } catch { /* script de la fiche absent */ }
    const pose = fiche.querySelector('[data-montage="atelier"]')?.getAttribute('aria-pressed') === 'true'
    const p = parametresFiche(choix, pose)
    if (!p) return
    a.dataset.kpConfig = '1'
    a.setAttribute('href', '/configurateur?' + p.toString())
  }
  for (const type of ['pointerdown', 'mousedown', 'keydown', 'focusin', 'contextmenu', 'click']) doc.addEventListener(type, majLien, true)
}
