/* « Mon devis » : les éléments que le visiteur a réunis avant d'envoyer sa demande.
 * Deux sources : la configuration du configurateur (kapam.config.v1, écrite par etat.js)
 * et les éléments ajoutés depuis les autres pages (kapam.devis.v1, écrit ici). Rien n'est vendu en ligne :
 * la liste sert à préparer une demande de devis. */
import { CLE_STOCKAGE, DUREE_STOCKAGE_JOURS, IMAGE_ATELIER, TEXTES } from './config.js'
import { charger as chargerConfiguration, sauver as sauverConfiguration, effacer as effacerConfiguration } from './etat.js'
import { euros } from './format.js'
import { etatVide } from './regles.js'

export const CLE_LISTE = 'kapam.devis.v1'
/** Véhicule retenu pour tout le devis dans le panneau : { nom } (devis-vehicule.js). */
export const CLE_RETENU = 'kapam.devis.vehicule'

export function chargerRetenu() { try { return JSON.parse(stockage()?.getItem(CLE_RETENU) ?? 'null') } catch { return null } }
export function sauverRetenu(x) { try { if (x) stockage()?.setItem(CLE_RETENU, JSON.stringify(x)); else stockage()?.removeItem(CLE_RETENU) } catch { /* indisponible */ } }
const cleNom = (nom) => String(nom ?? '').split('·')[0].toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim()
/** Émis sur window à chaque changement fait dans cet onglet (l'événement « storage » ne vient que des autres onglets). */
export const EVENEMENT = 'kapam:devis'

const stockage = () => { try { return globalThis.localStorage } catch { return null } }
const nombre = (x) => (typeof x === 'number' && Number.isFinite(x) ? x : null)
const prevenir = () => { try { globalThis.dispatchEvent?.(new globalThis.CustomEvent(EVENEMENT)) } catch { /* hors navigateur */ } }

/* --------------------------------------------------- éléments ajoutés --- */

/** Éléments ajoutés hors configurateur : [{ id, nom, detail, prix, image, url, vehicules, quantite }]. */
export function chargerElements(maintenant = Date.now()) {
  try {
    const brut = stockage()?.getItem(CLE_LISTE)
    if (!brut) return []
    const { elements, maj } = JSON.parse(brut)
    if (!Array.isArray(elements) || !maj || maintenant - maj > DUREE_STOCKAGE_JOURS * 86400e3) return []
    // Les lignes de montage enregistrées avant le 21/12 portaient la photo du kit : on leur donne celle de l'atelier.
    return elements.filter((x) => x && x.id && x.nom).map((x) => (String(x.id).startsWith('montage:') ? { ...x, image: IMAGE_ATELIER } : x))
  } catch {
    return []
  }
}

export function sauverElements(elements, maintenant = Date.now()) {
  try {
    if (elements.length) stockage()?.setItem(CLE_LISTE, JSON.stringify({ elements, maj: maintenant }))
    else stockage()?.removeItem(CLE_LISTE)
  } catch { /* stockage indisponible */ }
  prevenir()
}

/** Ajoute un élément, ou augmente sa quantité s'il est déjà dans la liste. Renvoie la nouvelle liste. */
export function ajouter(elements, x) {
  const id = String(x.id ?? '').trim(), nom = String(x.nom ?? '').trim()
  if (!id || !nom) return elements
  const deja = elements.find((y) => y.id === id)
  if (deja) return elements.map((y) => (y === deja ? { ...y, quantite: y.quantite + 1 } : y))
  return [...elements, {
    id, nom, detail: x.detail || null, prix: nombre(x.prix), image: x.image || null, url: x.url || null,
    vehicules: Array.isArray(x.vehicules) && x.vehicules.length ? x.vehicules : null, quantite: 1,
    // De quoi recalculer la ligne pour un autre véhicule (devis-vehicule.js).
    ...(x.produit ? { produit: String(x.produit) } : {}), ...(x.choix && typeof x.choix === 'object' ? { choix: x.choix } : {}),
    ...(x.besoinVehicule ? { besoinVehicule: true } : {}),
  }]
}

export const retirer = (elements, id) => elements.filter((x) => x.id !== id)

/** Quantité entre 1 et 99 : on retire un élément avec la croix, pas en descendant à zéro. */
export const quantifier = (elements, id, quantite) => elements
  .map((x) => (x.id === id ? { ...x, quantite: Math.min(99, Math.max(1, Math.round(quantite) || 1)) } : x))

/** Lit un bouton <… data-devis-ajouter="slug" data-nom data-prix data-detail data-image data-url data-vehicules="a,b">. */
export function elementDuBouton(b) {
  const d = b.dataset, prix = parseFloat(String(d.prix ?? '').replace(/\s/g, '').replace(',', '.'))
  return {
    id: d.devisAjouter, nom: d.nom, detail: d.detail, prix: Number.isFinite(prix) ? prix : null, image: d.image,
    url: d.url || (b.getAttribute('href') && b.getAttribute('href') !== '#' ? b.getAttribute('href') : null),
    vehicules: (d.vehicules ?? '').split(',').map((s) => s.trim()).filter(Boolean),
    produit: d.produit || null, choix: (() => { try { return d.choix ? JSON.parse(d.choix) : null } catch { return null } })(),
    besoinVehicule: d.besoinVehicule === 'oui',
  }
}

/* -------------------------------------------------------------- lignes --- */

/**
 * Lignes de la configuration enregistrée : le kit (avec ses options et suppléments), puis la pose en atelier.
 * `resume.devis` est écrit par le configurateur v11 ; un état plus ancien n'a que `resume.total`.
 */
export function lignesConfiguration(etat) {
  const r = etat?.resume
  if (!r) return []
  const d = r.devis
  if (!d) return [{ cle: 'kit', type: 'configuration', titre: r.vehicule ? `Ma configuration — ${r.vehicule}` : 'Ma configuration', detail: null, montant: nombre(r.total), indicatif: true, image: null, quantite: null }]
  const lignes = [{ cle: 'kit', type: 'configuration', titre: d.titre, detail: d.detail || null, montant: nombre(d.montant), indicatif: true, image: d.image || null, quantite: null }]
  if (d.montage) lignes.push({ cle: 'montage', type: 'configuration', titre: d.montage.nom, detail: d.montage.detail || null, montant: nombre(d.montage.montant), indicatif: true, image: d.montage.image || null, quantite: null })
  return lignes
}

/** Toutes les lignes de « Mon devis », dans l'ordre d'affichage. */
export function lignesDevis(etat, elements, retenu = null) {
  // Configuration faite pour un autre véhicule que celui retenu dans le panneau : alerte sur ses lignes.
  const autre = retenu?.nom && etat?.resume?.vehicule && !cleNom(etat.resume.vehicule).startsWith(cleNom(retenu.nom)) ? 'configuration' : null
  const vehicule = etat?.resume ? etat.vehicule : null
  // data-vehicules des boutons (contrat Webflow) : des slugs ; les fiches produit y mettent des noms, comparés par devis-vehicule.js.
  const horsListe = (x) => !!(vehicule && x.vehicules?.length && x.vehicules.every((s) => !/\s/.test(s)) && !x.vehicules.includes(vehicule))
  return [
    ...lignesConfiguration(etat).map((l) => ({ ...l, incompatible: autre })),
    ...elements.map((x) => ({
      cle: `element:${x.id}`, type: 'element', id: x.id, titre: x.nom, detail: x.detail, montant: x.prix, indicatif: false,
      image: x.image, url: x.url, quantite: x.quantite,
      // Posé quand un véhicule est appliqué à tout le devis et que l'élément n'est pas prévu pour lui (devis-vehicule.js).
      incompatible: x.incompatible || horsListe(x) || null,
    })),
  ]
}

/** Sous-total : montants connus × quantités ; incomplet dès qu'un montant manque. */
export function totalDevis(lignes) {
  const total = lignes.reduce((s, l) => s + (nombre(l.montant) ?? 0) * (l.quantite ?? 1), 0)
  return { total: Math.round(total * 100) / 100, incomplet: lignes.some((l) => nombre(l.montant) === null) }
}

/** Récapitulatif en texte, pour le champ caché du formulaire de demande. */
export function recapListe(etat, elements) {
  const lignes = lignesDevis(etat, elements)
  if (!lignes.length) return ''
  const t = totalDevis(lignes)
  const texte = lignes.map((l) => `${l.quantite > 1 ? l.quantite + ' × ' : ''}${l.titre}${l.detail ? ' (' + l.detail + ')' : ''} : ${euros(l.montant) ?? TEXTES.prixACompleter}`)
  texte.push(`Sous-total indicatif : ${euros(t.total)}${t.incomplet ? ' (incomplet)' : ''}`)
  if (etat?.resume?.recap) texte.push('', 'Détail de la configuration :', etat.resume.recap)
  return texte.join('\n')
}

/* ------------------------------------------------------------- magasin --- */

/**
 * État vivant de « Mon devis » pour une page : lit les deux clés, applique les changements, prévient les abonnés.
 * @param {{ configurateur?: () => object|null }} o  configurateur : l'app du configurateur si elle est sur la page.
 */
export function creerListe({ configurateur = () => null } = {}) {
  const abonnes = new Set()
  const lire = () => ({ etat: chargerConfiguration(), elements: chargerElements() })
  const emettre = () => { for (const f of abonnes) f() }
  const surStockage = (ev) => { if (ev.key === null || ev.key === CLE_LISTE || ev.key === CLE_STOCKAGE) emettre() }
  globalThis.addEventListener?.('storage', surStockage)
  globalThis.addEventListener?.(EVENEMENT, emettre)

  return {
    lignes: () => { const { etat, elements } = lire(); return lignesDevis(etat, elements, chargerRetenu()) },
    elements: () => chargerElements(),
    configuration: () => chargerConfiguration(),
    remplacer: (elements) => sauverElements(elements),
    retenu: () => chargerRetenu(),
    retenir: (x) => { sauverRetenu(x); prevenir() },
    recap: () => { const { etat, elements } = lire(); return recapListe(etat, elements) },
    abonner: (f) => { abonnes.add(f); return () => abonnes.delete(f) },
    ajouter: (x) => sauverElements(ajouter(chargerElements(), x)),
    quantifier: (id, q) => sauverElements(quantifier(chargerElements(), id, q)),
    /** Retire une ligne. Le kit emporte toute la configuration ; la pose repasse le montage « en kit ». */
    retirer(cle) {
      if (cle.startsWith('element:')) return sauverElements(retirer(chargerElements(), cle.slice(8)))
      const app = configurateur()
      if (cle === 'kit') {
        effacerConfiguration()
        app?.remplacer?.({ ...etatVide(), ui: { groupe: 'kit' }, packs: {}, v: 11 })
      } else if (cle === 'montage') {
        if (app?.modifier) app.modifier((e) => { e.montage = 'soi-meme'; e.vasp = false })
        else {
          const e = chargerConfiguration(), d = e.resume?.devis
          if (d) { e.montage = 'soi-meme'; e.vasp = false; e.resume = { ...e.resume, total: nombre(d.montant), devis: { ...d, montage: null } }; sauverConfiguration(e) }
        }
      }
      prevenir()
    },
    detruire() { globalThis.removeEventListener?.('storage', surStockage); globalThis.removeEventListener?.(EVENEMENT, emettre) },
  }
}

/* ------------------------------------------------- côté configurateur --- */

/**
 * Résumé que le configurateur range dans `etat.resume.devis` à chaque rendu, pour que « Mon devis »
 * s'affiche sur les autres pages sans le catalogue. `d` vient de regles.devis().
 */
export function resumePourListe(d, { vehicule = null, image = null, imageMontage = null } = {}) {
  const k = d.lignes.find((l) => l.type === 'kit')
  if (!k) return null
  const montage = d.lignes.find((l) => l.type === 'montage') ?? null
  const autres = d.lignes.filter((l) => l !== k && l !== montage)
  const noms = autres.map((l) => l.nom).filter(Boolean)
  const detail = noms.length > 3 ? `${noms.slice(0, 3).join(', ')} et ${noms.length - 3} de plus` : noms.join(', ')
  const cible = [vehicule, k.longueur].filter(Boolean).join(' ')
  const manque = [k, ...autres].some((l) => nombre(l.montant) === null)
  return {
    titre: `${k.nomKit}${k.nomAgencement ? ' ' + k.nomAgencement : ''} ${k.nomFinition}${cible ? ' — ' + cible : ''}`,
    detail,
    montant: manque ? null : Math.round([k, ...autres].reduce((s, l) => s + l.montant, 0) * 100) / 100,
    image,
    montage: montage && { nom: montage.nom, detail: `Pour le ${k.nomKit} ci-dessus`, montant: nombre(montage.montant), image: imageMontage },
  }
}
