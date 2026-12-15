/**
 * Allège le dossier 3d/ après scripts/assets-3d.mjs (à relancer à chaque nouveau ZIP du prototype) :
 *   node scripts/alleger-3d.mjs
 *
 * - nuanciers.json : les images embarquées en base64 deviennent des fichiers 3d/nuanciers/<id>.jpg,
 *   le JSON ne garde que leur chemin (« nuanciers/<id>.jpg », relatif à 3d/) ;
 * - tex/*.jpg → tex/*.webp (1024 px au plus), textures.json mis à jour ;
 * - modeles/*.glb : images embarquées en WebP (1024 px au plus, EXT_texture_webp), doublons retirés. La géométrie n'est pas
 *   touchée : les GLB de Thomas sont déjà compressés (gltfpack, EXT_meshopt_compression) et les réécrire les alourdit.
 */
import { readFileSync, writeFileSync, readdirSync, existsSync, unlinkSync, statSync } from 'node:fs'
import { join, resolve } from 'node:path'
import sharp from 'sharp'

const dest = resolve('3d'), MAX = 1024
const ko = (n) => (n / 1024).toFixed(0) + ' Ko'

/* ---- nuanciers.json ---- */
{
  const f = join(dest, 'nuanciers.json'), avant = statSync(f).size
  const json = JSON.parse(readFileSync(f, 'utf8'))
  let sorties = 0, ecrites = 0
  for (const table of Object.values(json)) {
    for (const d of table?.decors ?? []) {
      if (typeof d.image !== 'string' || !d.image.startsWith('data:')) continue
      const nom = `${d.id}.jpg`, cible = join(dest, 'nuanciers', nom)
      if (!/^data:image\/jpeg;base64,/.test(d.image)) throw new Error(`${d.id} : image qui n'est pas un JPEG`)
      if (!existsSync(cible)) { writeFileSync(cible, Buffer.from(d.image.split(',')[1], 'base64')); ecrites++ }
      d.image = `nuanciers/${nom}`; sorties++
    }
  }
  writeFileSync(f, JSON.stringify(json))
  console.log(`nuanciers.json : ${ko(avant)} → ${ko(statSync(f).size)} (${sorties} images sorties, ${ecrites} fichiers créés)`)
}

/* ---- textures de base ---- */
{
  const dossier = join(dest, 'tex'), f = join(dossier, 'textures.json')
  const tx = JSON.parse(readFileSync(f, 'utf8'))
  let avant = 0, apres = 0
  for (const d of Object.values(tx)) {
    for (const cle of ['img', 'nrm', 'rgh']) {
      if (!d[cle] || !d[cle].endsWith('.jpg')) continue
      const src = join(dest, d[cle]), cible = src.replace(/\.jpg$/, '.webp')
      // Reliefs (normales) et rugosité : qualité plus haute, les défauts de compression se voient dans les reflets.
      await sharp(src).resize(MAX, MAX, { fit: 'inside', withoutEnlargement: true }).webp({ quality: cle === 'img' ? 80 : 84, effort: 6 }).toFile(cible)
      avant += statSync(src).size; apres += statSync(cible).size
      unlinkSync(src); d[cle] = d[cle].replace(/\.jpg$/, '.webp')
    }
  }
  writeFileSync(f, JSON.stringify(tx, null, 1))
  if (avant) console.log(`tex/ : ${ko(avant)} → ${ko(apres)}`)
}

/* ---- modèles : seules les images embarquées changent, les données de maillage sont recopiées telles quelles ---- */
{
  const dossier = join(dest, 'modeles')
  let avant = 0, apres = 0
  for (const nom of readdirSync(dossier).filter((x) => x.endsWith('.glb')).sort()) {
    const f = join(dossier, nom), glb = readFileSync(f)
    avant += glb.length
    if (glb.readUInt32LE(0) !== 0x46546c67 || glb.readUInt32LE(16) !== 0x4e4f534a) throw new Error(`${nom} : GLB illisible`)
    const lj = glb.readUInt32LE(12), json = JSON.parse(glb.subarray(20, 20 + lj).toString('utf8'))
    if (glb.readUInt32LE(20 + lj + 4) !== 0x004e4942) throw new Error(`${nom} : bloc binaire absent`)
    const bin = glb.subarray(20 + lj + 8, 20 + lj + 8 + glb.readUInt32LE(20 + lj))
    const images = (json.images ?? []).filter((im) => im.bufferView != null && im.mimeType !== 'image/webp')
    if (!images.length) { apres += glb.length; continue }
    // Zones du bloc binaire : une par vue (directe, ou données compressées Meshopt), dans l'ordre du fichier.
    const zones = json.bufferViews.map((v, i) => {
      const m = v.extensions?.EXT_meshopt_compression
      const cible = m ?? v
      if ((cible.buffer ?? 0) !== 0) throw new Error(`${nom} : vue ${i} hors du bloc binaire`)
      return { i, cible, debut: cible.byteOffset ?? 0, donnees: bin.subarray(cible.byteOffset ?? 0, (cible.byteOffset ?? 0) + cible.byteLength) }
    })
    for (const im of images) {
      const z = zones[im.bufferView]
      z.donnees = await sharp(z.donnees).resize(MAX, MAX, { fit: 'inside', withoutEnlargement: true }).webp({ quality: 80, effort: 6 }).toBuffer()
      im.mimeType = 'image/webp'
    }
    for (const t of json.textures ?? []) {
      if (t.source == null || json.images[t.source].mimeType !== 'image/webp') continue
      t.extensions = { ...t.extensions, EXT_texture_webp: { source: t.source } }; delete t.source
    }
    for (const liste of ['extensionsUsed', 'extensionsRequired']) json[liste] = [...new Set([...(json[liste] ?? []), 'EXT_texture_webp'])]
    const morceaux = [], vues = new Map()      // contenu identique (image en double) : une seule copie
    let pos = 0
    for (const z of zones.slice().sort((a, b) => a.debut - b.debut)) {
      const cle = z.donnees.toString('base64url')
      if (!vues.has(cle)) {
        const bourre = (4 - (pos % 4)) % 4
        if (bourre) { morceaux.push(Buffer.alloc(bourre)); pos += bourre }
        vues.set(cle, pos); morceaux.push(z.donnees); pos += z.donnees.length
      }
      z.cible.byteOffset = vues.get(cle); z.cible.byteLength = z.donnees.length
    }
    const finBin = (4 - (pos % 4)) % 4
    if (finBin) morceaux.push(Buffer.alloc(finBin))
    const binaire = Buffer.concat(morceaux)
    json.buffers[0].byteLength = binaire.length
    let texte = Buffer.from(JSON.stringify(json), 'utf8')
    if (texte.length % 4) texte = Buffer.concat([texte, Buffer.alloc(4 - (texte.length % 4), 0x20)])
    const tete = Buffer.alloc(12), tj = Buffer.alloc(8), tb = Buffer.alloc(8)
    tete.writeUInt32LE(0x46546c67, 0); tete.writeUInt32LE(2, 4); tete.writeUInt32LE(12 + 8 + texte.length + 8 + binaire.length, 8)
    tj.writeUInt32LE(texte.length, 0); tj.writeUInt32LE(0x4e4f534a, 4); tb.writeUInt32LE(binaire.length, 0); tb.writeUInt32LE(0x004e4942, 4)
    const sortie = Buffer.concat([tete, tj, texte, tb, binaire])
    writeFileSync(f, sortie); apres += sortie.length
    console.log(`${nom} : ${ko(glb.length)} → ${ko(sortie.length)} (${images.length} images)`)
  }
  console.log(`modeles/*.glb : ${ko(avant)} → ${ko(apres)}`)
}
