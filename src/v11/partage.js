/* Lien de partage d'une configuration : l'état utile, en base64 pour URL, dans le fragment « #config=… ». */

const CHAMPS = ['situation', 'marque', 'vehicule', 'longueur', 'kit', 'finition', 'agencement', 'montage', 'vasp', 'options', 'versions', 'cases', 'packs', 'attributs']
const vide = (x) => x == null || x === '' || x === false || (typeof x === 'object' && !Object.keys(x).length)

/** État → « #config=… » (sans les coordonnées ni l'état d'affichage). */
export function coder(etat) {
  const o = {}
  for (const c of CHAMPS) if (!vide(etat[c])) o[c] = etat[c]
  if (o.attributs) o.attributs = Object.fromEntries(Object.entries(o.attributs).filter(([, x]) => !vide(x)))
  const octets = new TextEncoder().encode(JSON.stringify(o))
  let s = ''
  for (const b of octets) s += String.fromCharCode(b)
  return '#config=' + btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

/** « #config=… » → champs de l'état, ou null si le fragment est absent ou illisible. */
export function decoder(fragment) {
  const m = String(fragment || '').match(/^#config=([A-Za-z0-9_-]+)/)
  if (!m) return null
  try {
    let t = m[1].replace(/-/g, '+').replace(/_/g, '/')
    while (t.length % 4) t += '='
    const o = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(t), (ch) => ch.charCodeAt(0))))
    if (!o || typeof o !== 'object' || Array.isArray(o)) return null
    const e = {}
    for (const c of CHAMPS) if (c in o) e[c] = o[c]
    const objet = (x) => x && typeof x === 'object' && !Array.isArray(x)
    for (const c of ['options', 'versions', 'cases', 'packs', 'attributs']) if (c in e && !objet(e[c])) delete e[c]
    for (const c of ['marque', 'vehicule', 'longueur', 'kit', 'finition', 'agencement', 'montage', 'situation']) if (c in e && typeof e[c] !== 'string') delete e[c]
    return e
  } catch {
    return null
  }
}

/** Applique un lien à un état vide ; null si le véhicule du lien n'existe plus au catalogue. */
export function etatDuLien(fragment, catalogue, etatVide) {
  const o = decoder(fragment)
  if (!o) return null
  const v = catalogue.par.vehicules.get(o.vehicule)
  if (!v || !v.longueurs.some((l) => l.slug === o.longueur)) return null
  const base = etatVide()
  return { ...base, ...o, marque: v.marque, vasp: !!o.vasp, attributs: { ...base.attributs, ...(o.attributs ?? {}) }, etape: 2, v: 11, ui: { groupe: o.kit && o.finition ? 'recap' : 'kit' }, packs: o.packs ?? {} }
}
