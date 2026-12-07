/* Nuanciers (stratifié, tissu) : lus dans 3d/nuanciers.json, le fichier du prototype que lit aussi la scène 3D.
 * Étape provisoire : ils passeront dans le CMS Webflow une fois la liste validée ; `normaliser` restera le format commun.
 */
import { slugifier } from '../catalogue.js'

const ICI = import.meta.url
const TABLES = { stratifie: 'Stratifié', literie: 'Tissu' }

/** Dossier des fichiers 3D (modèles, textures, nuanciers), à côté de dist/. */
export const base3d = (win) => win?.KAPAM_3D_BASE ?? new URL('../3d/', ICI).href

let texte = null
/** Texte brut du JSON, chargé une seule fois (partagé avec la scène 3D). */
export function texteNuanciers(win, base = base3d(win)) {
  texte ??= win.fetch(base + 'nuanciers.json').then((r) => { if (!r.ok) throw new Error('nuanciers.json : ' + r.status); return r.text() })
  return texte
}

/** Image embarquée (data:) → URL d'objet, pour ne pas recopier le base64 à chaque rendu. */
function urlImage(src, win) {
  if (!src || !src.startsWith('data:') || !win?.URL?.createObjectURL || !win.Blob || !win.atob) return src || ''
  try {
    const [tete, corps] = src.split(',')
    const bin = win.atob(corps), octets = new Uint8Array(bin.length)
    for (let i = 0; i < bin.length; i++) octets[i] = bin.charCodeAt(i)
    return win.URL.createObjectURL(new win.Blob([octets], { type: tete.slice(5).split(';')[0] }))
  } catch { return src }
}

/**
 * JSON du prototype → { stratifie, literie } : { gammes:[{slug,nom,prix,note}], familles:[nom], decors:[{id,nom,ref,gamme,famille,hex,image}] }.
 * Le supplément est porté par la gamme (prix), comme dans le prototype.
 */
export function normaliser(json, win) {
  const out = {}
  for (const [cle, table] of Object.entries(TABLES)) {
    const N = json?.[table]
    if (!N?.decors?.length || !N.gammes?.length) continue
    out[cle] = {
      gammes: N.gammes.map((g) => ({ slug: slugifier(g.v), nom: g.v, prix: Number(g.sup) || 0, note: g.note ?? '' })),
      familles: N.familles ?? [],
      decors: N.decors.map((d) => ({ id: d.id, nom: d.nom, ref: d.ref ?? d.nom, gamme: slugifier(d.gamme), famille: d.famille ?? '', hex: d.hex ?? '', image: urlImage(d.image, win) })),
    }
  }
  return out
}

export async function chargerNuanciers(win) {
  return normaliser(JSON.parse(await texteNuanciers(win)), win)
}
