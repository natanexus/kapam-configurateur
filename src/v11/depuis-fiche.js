/* Arrivée depuis une fiche kit (« Personnalisez votre Travel », « Configurer mon kit »), validée le 17/12, faite le 21/12 :
 *   /configurateur?kit=travel&finition=soft&literie=t_coton_sapin&stratifie=…&montage=atelier
 * Le kit et ses choix sont gardés comme une « intention », posée dès que le véhicule et sa longueur sont connus.
 * Véhicule : celui choisi ailleurs sur le site (fiches, boutique, landings), sinon celui de la configuration enregistrée,
 * sinon le configurateur le demande, et seulement lui. On arrive ensuite sur l'onglet Accessoires. */
import { vehiculeMemorise, CLE_LONGUEUR } from '../fiche-produit.js'

const SLUG = /^[a-z0-9][a-z0-9_-]{0,80}$/
const ID_DECOR = /^[A-Za-z0-9][A-Za-z0-9_-]{0,80}$/      // identifiant 3D d'un décor, casse comprise

/** ?kit=…&finition=… → { kit, finition, literie, stratifie, montage }, ou null sans kit lisible. */
export function lireIntention(search) {
  const p = new URLSearchParams(search || '')
  const kit = (p.get('kit') || '').toLowerCase()
  if (!SLUG.test(kit)) return null
  const lu = (cle) => { const x = (p.get(cle) || '').toLowerCase(); return SLUG.test(x) ? x : null }
  const montage = lu('montage')
  const decor = (cle) => { const x = p.get(cle) || ''; return ID_DECOR.test(x) ? x : null }
  return { kit, finition: lu('finition'), literie: decor('literie'), stratifie: decor('stratifie'), montage: montage === 'atelier' || montage === 'soi-meme' ? montage : null }
}

const VIDE_KIT = () => ({ kit: null, finition: null, agencement: null, options: {}, versions: {}, cases: {}, packs: {} })

/**
 * État de départ quand on arrive d'une fiche kit.
 * Même kit que la configuration enregistrée : ses options sont gardées. Autre kit : la configuration repart de ce kit.
 */
export function etatDepuisFiche(etat0, intention, catalogue, lire) {
  if (!intention || !catalogue.par.kits.has(intention.kit)) return etat0
  const e = { ...etat0, attributs: { ...(etat0.attributs ?? {}) } }
  const v = vehiculeMemorise(catalogue, lire)
  if (v && v.slug !== e.vehicule) {
    const memo = lire(CLE_LONGUEUR)
    const longueur = memo?.vehicule === v.slug && v.longueurs.some((l) => l.slug === memo.longueur) ? memo.longueur
      : v.longueurs.length === 1 ? v.longueurs[0].slug : null
    Object.assign(e, { marque: v.marque, vehicule: v.slug, longueur, montage: null }, VIDE_KIT())
  }
  if (e.kit && e.kit !== intention.kit) Object.assign(e, VIDE_KIT())
  e.intention = intention
  e.demande = null
  e.horsListe = false
  e.etape = 2      // le rendu ramène au choix du véhicule s'il manque
  e.ui = { ...(e.ui ?? {}), groupe: 'kit' }
  return e
}
