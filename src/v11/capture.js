/* Image de la vraie configuration, prise dans la scène 3D au moment d'ouvrir le Résumé ou de passer aux Coordonnées.
 * Elle remplace le rendu du kit (CMS) dans les blocs [data-champ="visuel-kit"]. Sans capture à jour, pas d'image
 * plutôt qu'une image fausse. Reprise du correctif posé dans la page le 11/12 (même clé, même signature).
 */
const CLE = 'kapam.capture.v1'
const FOND = '#e9e7e1', FR = 233, FG = 231, FB = 225, SORTIE = 1000
const VUE = { t: -2.3, p: 1.05, d: 5.2 }      // trois quarts, comme les rendus des kits
const CHAMPS = ['vehicule', 'longueur', 'kit', 'finition', 'montage', 'vasp', 'options', 'versions', 'cases', 'attributs', 'packs']

export const signatureCapture = (etat) => JSON.stringify(Object.fromEntries(CHAMPS.map((k) => [k, etat?.[k]])))

export function creerCapture(win) {
  const doc = win?.document
  let memo, url = null

  function lire() {
    if (memo === undefined) { try { memo = JSON.parse(win.localStorage.getItem(CLE)) } catch { memo = null } }
    return memo
  }
  function ecrire(c) {
    memo = c
    if (url) { try { win.URL.revokeObjectURL(url) } catch { /* ignoré */ } url = null }
    try { win.localStorage.setItem(CLE, JSON.stringify(c)) } catch { /* stockage plein ou refusé : la capture reste en mémoire */ }
  }

  /** Rend la 3D en vue fixe, mobilier seul, de jour, recadre autour du mobilier, puis remet la scène comme elle était. */
  function capturer(etat, resterSurPlace = false) {
    const K = win?.__k3d
    if (!K?.image || !K.pret?.()) return false
    const cv = [...doc.querySelectorAll('canvas')].find((c) => c.getBoundingClientRect().width > 0)
    if (!cv) return false
    const cam = K.camera(), mode = K.S?.vers
    const bVan = [...doc.querySelectorAll('button,a')].find((b) => /(Masquer|Afficher) le van/.test(b.textContent))
    const vanVisible = !bVan || bVan.getAttribute('aria-pressed') !== 'false'
    let res = null
    try {
      if (mode && mode !== 'jour') K.mode('jour')
      K.basculerVan(false); K.viser(VUE); K.sauter()
      K.image(90, 16)
      // Le tampon WebGL est encore plein dans cette tâche : on le lit directement.
      const sw = 320, sh = Math.round(cv.height * sw / cv.width)
      const p = doc.createElement('canvas'); p.width = sw; p.height = sh
      const px = p.getContext('2d', { willReadFrequently: true })
      px.fillStyle = FOND; px.fillRect(0, 0, sw, sh); px.drawImage(cv, 0, 0, sw, sh)
      const d = px.getImageData(0, 0, sw, sh).data
      let x0 = sw, y0 = sh, x1 = -1, y1 = -1
      for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) {
        const i = (y * sw + x) * 4
        if (Math.abs(d[i] - FR) + Math.abs(d[i + 1] - FG) + Math.abs(d[i + 2] - FB) > 24) {
          if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y
        }
      }
      if (x1 > x0 + 10 && y1 > y0 + 10) {
        const k = cv.width / sw, cx = (x0 + x1 + 1) / 2 * k, cy = (y0 + y1 + 1) / 2 * k
        const cote = Math.max(x1 - x0 + 1, y1 - y0 + 1) * k * 1.10
        const sx = cx - cote / 2, sy = cy - cote / 2, e = SORTIE / cote
        const ax = Math.max(0, sx), ay = Math.max(0, sy), bx = Math.min(cv.width, sx + cote), by = Math.min(cv.height, sy + cote)
        const o = doc.createElement('canvas'); o.width = o.height = SORTIE
        const ox = o.getContext('2d'); ox.fillStyle = FOND; ox.fillRect(0, 0, SORTIE, SORTIE)
        ox.drawImage(cv, ax, ay, bx - ax, by - ay, (ax - sx) * e, (ay - sy) * e, (bx - ax) * e, (by - ay) * e)
        res = o.toDataURL('image/jpeg', 0.85)
      }
    } catch { res = null } finally {
      try {
        K.basculerVan(vanVisible)
        K.viser({ t: cam.th, p: cam.ph, d: cam.di, f: cam.fov, c: cam.cible }); K.sauter()
        if (mode && mode !== 'jour') K.mode(mode)
        if (resterSurPlace) K.image(90, 16)      // la 3D reste à l'écran : on la remet tout de suite en place
      } catch { /* ignoré */ }
    }
    if (!res) return false
    ecrire({ sig: signatureCapture(etat), img: res })
    return true
  }

  /** URL de la capture si elle correspond à cette configuration, sinon null. */
  function image(etat) {
    const c = lire()
    if (!c?.img || c.sig !== signatureCapture(etat)) return null
    if (!url) {
      try {
        const b = win.atob(c.img.split(',')[1]), u = new Uint8Array(b.length)
        for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i)
        url = win.URL.createObjectURL(new win.Blob([u], { type: 'image/jpeg' }))
      } catch { url = c.img }
    }
    return url
  }

  return { capturer, image }
}
