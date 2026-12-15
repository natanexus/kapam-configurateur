/* Barre d'onglets sur téléphone (audit mobile du 15/12).
 * La barre défile jusqu'au bord de l'écran (règle de Thomas du 25/11) ; les styles sont dans styles.js.
 * Ici : le fondu sur le bord où il reste des onglets à voir (data-fondu = « g », « d » ou « gd »), et l'onglet en cours
 * ramené dans la barre à chaque rendu (« Suivante : Montage » ouvrait un onglet resté caché à droite). */

const MARGE = 56      // l'onglet en cours s'arrête à cette distance du bord : au-delà du fondu (48 px)

export function brancherOnglets({ document: doc, racine }) {
  const barre = racine?.querySelector('.cfg_onglets')
  const win = doc?.defaultView
  if (!barre || !win) return null
  const doux = !win.matchMedia?.('(prefers-reduced-motion: reduce)').matches

  function fondu() {
    const max = barre.scrollWidth - barre.clientWidth
    const v = (barre.scrollLeft > 2 ? 'g' : '') + (max - barre.scrollLeft > 2 ? 'd' : '')
    if (v) barre.dataset.fondu = v; else delete barre.dataset.fondu
  }

  function montrerEnCours() {
    const o = barre.querySelector('[aria-current="true"]')
    if (o && barre.scrollWidth > barre.clientWidth) {
      const b = barre.getBoundingClientRect(), r = o.getBoundingClientRect()
      let dx = 0
      if (r.left < b.left + MARGE) dx = r.left - b.left - MARGE
      else if (r.right > b.right - MARGE) dx = r.right - b.right + MARGE
      // Pas de défilement s'il ne peut rien changer (premier onglet contre le bord gauche, dernier contre le droit).
      const max = barre.scrollWidth - barre.clientWidth
      dx = Math.max(-barre.scrollLeft, Math.min(max - barre.scrollLeft, dx))
      if (Math.abs(dx) > 1) barre.scrollBy({ left: dx, behavior: doux ? 'smooth' : 'auto' })
    }
    fondu()
  }

  barre.addEventListener('scroll', fondu, { passive: true })
  win.addEventListener('resize', fondu)
  racine.addEventListener('kapam:configuration', () => win.requestAnimationFrame(montrerEnCours))
  montrerEnCours()
  return { fondu, montrerEnCours }
}
