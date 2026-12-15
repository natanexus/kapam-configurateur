/* Nuanciers (stratifié, tissu).
 * Source : les collections CMS « Config · Nuanciers » (gammes) et « Config · Décors », lues dans les listes cachées (`depuisCms`).
 * 3d/nuanciers.json (fichier du prototype) reste lu par la scène 3D pour ses paramètres de rendu, relié par la « Clé 3D » ;
 * il sert aussi de repli quand les listes CMS sont absentes de la page, et complète la couleur d'un décor qui n'en a pas.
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
  if (src && !/^(data:|blob:|https?:|\/)/.test(src)) return base3d(win) + src        // « nuanciers/<id>.jpg » : fichier du dossier 3d/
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

const FAMILLES = ['Uni', 'Bois', 'Matière']
const parOrdre = (a, b) => (a.ordre ?? 1e9) - (b.ordre ?? 1e9) || String(a.nom).localeCompare(String(b.nom), 'fr')

/**
 * Collections CMS → même format que `normaliser`. Les items « Retiré » sont écartés.
 * L'identifiant d'un décor est sa « Clé 3D » (celle du fichier 3D), à défaut son slug.
 * @returns {object|null} null si la page ne contient pas les listes (repli sur le fichier).
 */
export function depuisCms(brut) {
  const gammes = (brut?.gammesNuanciers ?? []).filter((g) => g.slug && g.statut !== 'retire')
  const decors = (brut?.decors ?? []).filter((d) => d.slug && d.statut !== 'retire')
  if (!gammes.length || !decors.length) return null
  // Fond non lié au champ Couleur dans le Designer : tous les décors portent la couleur de la classe, on l'ignore.
  const sansLiaison = decors.length > 1 && decors.every((d) => d.couleur === decors[0].couleur)
  // « Par défaut » présent sur tous les décors = visibilité non liée à l'interrupteur dans le Designer : on l'ignore.
  const sansDefaut = decors.length > 1 && decors.every((d) => d.defaut)
  const out = {}
  for (const [cle, table] of Object.entries(TABLES)) {
    const G = gammes.filter((g) => g.nuancier === table).sort(parOrdre)
    if (!G.length) continue
    const rang = new Map(G.map((g, i) => [g.slug, i]))
    const vus = new Set()
    const D = decors.filter((d) => rang.has(d.gamme) && !vus.has(d.slug) && vus.add(d.slug))
      .sort((a, b) => rang.get(a.gamme) - rang.get(b.gamme) || parOrdre(a, b))
    if (!D.length) continue
    const familles = new Set(D.map((d) => d.famille).filter(Boolean))
    out[cle] = {
      gammes: G.map((g) => ({ slug: g.slug, nom: g.nom, prix: g.supplement || 0, note: g.note ?? '' })),
      familles: [...FAMILLES.filter((f) => familles.has(f)), ...[...familles].filter((f) => !FAMILLES.includes(f))],
      decors: D.map((d) => ({ id: d['cle-3d'] ?? d.slug, nom: d.nom, ref: d.reference ?? d.nom, gamme: d.gamme, famille: d.famille ?? '', hex: (!sansLiaison && d.couleur) || '', image: d.visuel ?? '', detail: d.detail ?? '', defaut: !sansDefaut && !!d.defaut })),
    }
  }
  return Object.keys(out).length ? out : null
}

/** Couleur manquante dans le CMS (fond non lié dans le Designer) : reprise du fichier 3D, par identifiant. */
export function completer(nuanciers, fichier) {
  for (const [cle, N] of Object.entries(nuanciers ?? {})) {
    const par = new Map((fichier?.[cle]?.decors ?? []).map((d) => [d.id, d]))
    for (const d of N.decors) if (!d.hex) d.hex = par.get(d.id)?.hex ?? ''
  }
  return nuanciers
}
