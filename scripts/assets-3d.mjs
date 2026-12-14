/**
 * Prépare le dossier 3d/ à partir du ZIP du prototype (dossier déjà extrait) :
 *   node scripts/assets-3d.mjs /chemin/vers/zip-extrait
 *
 * - modeles/<id>.glb.b64.txt → 3d/modeles/<id>.glb (décodé), contrats et pieces.json copiés ;
 * - tex/ copié ;
 * - nuanciers (bloc JSON #nuanciers de index.html) → 3d/nuanciers.json ;
 * - vendor.min.js (three.js 0.186.1) copié ;
 * - kapam-3d.js copié avec cinq retouches, pour qu'il charge ses fichiers depuis le CDN et non depuis la page.
 *   Lancer ensuite scripts/alleger-3d.mjs (images en WebP, nuanciers.json sans base64).
 *   Le moteur de Thomas n'est pas modifié autrement : src/v11/scene3d.js fait l'adaptation avec la page Webflow.
 */
import { readFileSync, writeFileSync, mkdirSync, readdirSync, copyFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

const source = process.argv[2]
if (!source) { console.error('Usage : node scripts/assets-3d.mjs <dossier du ZIP extrait>'); process.exit(1) }
const src = resolve(source), dest = resolve('3d')
for (const d of ['', 'modeles', 'tex']) mkdirSync(join(dest, d), { recursive: true })

let octets = 0
for (const f of readdirSync(join(src, 'modeles'))) {
  if (f.endsWith('.glb.b64.txt')) {
    const glb = Buffer.from(readFileSync(join(src, 'modeles', f), 'utf8').trim(), 'base64')
    if (glb.subarray(0, 4).toString() !== 'glTF') throw new Error(`${f} : ce n'est pas un GLB`)
    writeFileSync(join(dest, 'modeles', f.replace('.b64.txt', '')), glb); octets += glb.length
  } else copyFileSync(join(src, 'modeles', f), join(dest, 'modeles', f))
}
for (const f of readdirSync(join(src, 'tex'))) copyFileSync(join(src, 'tex', f), join(dest, 'tex', f))
copyFileSync(join(src, 'vendor.min.js'), join(dest, 'vendor.min.js'))

// La liste ne garde que les modèles dont le GLB est bien dans le ZIP : le module se replie alors sur le modèle de base.
const index = JSON.parse(readFileSync(join(src, 'modeles', 'index.json'), 'utf8'))
const presents = new Set(readdirSync(join(dest, 'modeles')).filter((f) => f.endsWith('.glb')).map((f) => f.replace('.glb', '')))
const absents = index.modeles.filter((x) => !presents.has(x.id)).map((x) => x.id)
index.modeles = index.modeles.filter((x) => presents.has(x.id))
writeFileSync(join(dest, 'modeles', 'index.json'), JSON.stringify(index, null, 1))
if (absents.length) console.warn(`GLB absents du ZIP, retirés de la liste : ${absents.join(', ')}`)

const page = readFileSync(join(src, 'index.html'), 'utf8')
const m = page.match(/<script[^>]*id="nuanciers"[^>]*>/)
if (!m) throw new Error('Bloc #nuanciers introuvable dans index.html')
const nuanciers = page.slice(m.index + m[0].length, page.indexOf('</script>', m.index))
JSON.parse(nuanciers)
writeFileSync(join(dest, 'nuanciers.json'), nuanciers.trim())

let js = readFileSync(join(src, 'kapam-3d.js'), 'utf8')
function retouche(avant, apres) {
  if (js.split(avant).length !== 2) throw new Error(`Retouche impossible, le module a changé : ${avant}`)
  js = js.replace(avant, apres)
}
// 1 · Tous les fichiers (index, contrats, textures.json, pieces.json) depuis la base du CDN.
retouche('function charger(url){ return fetch(url)', 'var BASE3D = window.KAPAM_3D_BASE || "";\nfunction charger(url){ return fetch(BASE3D + url)')
// 2 · Images des textures : même base, et CORS pour que WebGL les accepte depuis un autre domaine.
retouche('  img.src = url;\n  return { tex:t, img:img };', '  img.crossOrigin = "anonymous"; img.src = /^(data:|blob:|https?:)/.test(url) ? url : (window.KAPAM_3D_BASE || "") + url;\n  return { tex:t, img:img };')
// 3 · Les GLB sont publiés décodés : on ne tente plus la copie en base64 de l'artefact.
retouche('return charger("modeles/" + id + ".glb.b64.txt")', 'return Promise.reject(new Error("glb direct"))')
// 4 · Aucun kit choisi (etat.sansKit) : le van seul, le mobilier du modèle chargé reste masqué.
retouche('  if(!NOEUDS_PAR_ID || !Object.keys(NOEUDS_PAR_ID).length) relier();\n  lireEtat(); majCaisse();',
  '  var ek = etatProto(), sansKit = !!(ek && ek.sansKit);   // aucun kit choisi : le van seul, sans le mobilier\n  if(MOD) MOD.visible = !sansKit; bloc.classList.toggle("sans-kit", sansKit);\n  if(!NOEUDS_PAR_ID || !Object.keys(NOEUDS_PAR_ID).length) relier();\n  lireEtat(); majCaisse();')
// 5 · Textures de base (tex/) chargées à la première utilisation, et non toutes au lancement.
retouche("    var d = tx[k];\n    var c = texUrl(d.img, true, function(){ BASE[k].pret = true; reappliquer(); });\n    BASE[k] = { tex:c.tex, img:c.img, sx:d.sx, sy:d.sy, moy:d.moy, pret:false,\n                nrm:d.nrm ? texUrl(d.nrm, false).tex : null, rgh:d.rgh ? texUrl(d.rgh, false).tex : null, ns:NS_BASE[k] || 0.6 };\n",
  "    var d = tx[k], b = null;   // chargée à la première utilisation (option ou décor choisi), pas toutes d'un coup\n    Object.defineProperty(BASE, k, { enumerable:true, configurable:true, get:function(){\n      if(!b){\n        var c = texUrl(d.img, true, function(){ b.pret = true; reappliquer(); });\n        b = { tex:c.tex, img:c.img, sx:d.sx, sy:d.sy, moy:d.moy, pret:false,\n              nrm:d.nrm ? texUrl(d.nrm, false).tex : null, rgh:d.rgh ? texUrl(d.rgh, false).tex : null, ns:NS_BASE[k] || 0.6 };\n      }\n      return b;\n    } });\n")
writeFileSync(join(dest, 'kapam-3d.js'), js)

console.log(`3d/ prêt : ${readdirSync(join(dest, 'modeles')).filter((f) => f.endsWith('.glb')).length} modèles, ${(octets / 1e6).toFixed(1)} Mo de GLB.`)
