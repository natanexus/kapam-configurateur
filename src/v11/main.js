/* Point d'entrée de la v11, chargé par la page Webflow « Configurateur » (main[data-config="v11"]). */
import { lireCatalogue } from '../lecture-cms.js'
import { indexer } from '../catalogue.js'
import { charger, sauver, effacer, surChangement } from '../etat.js'
import { creerApp } from './vues.js'
import { brancherScene3d } from './scene3d.js'
import { chargerNuanciers, depuisCms, completer } from './nuanciers.js'
import { poserStyles } from './styles.js'
import { brancherOnglets } from './onglets.js'
import { etatDuLien } from './partage.js'
import { etatVide } from '../regles.js'
import { lireIntention, etatDepuisFiche } from './depuis-fiche.js'
import { stockageSession } from '../stockage-session.js'
import { racineDonnees } from '../donnees.js'

export * from '../regles.js'
export { indexer, lireCatalogue, creerApp, depuisCms }

/** État enregistré par la v1 (étapes 1.1, 1.2, 1.3, 2.1, 3.1, 3.2) → étapes de la v11 (1.1, 1.2, 2.1, 3.1, 3.2). */
export function migrer(e) {
  if (e.v === 11) return e
  const etape = [0, 1, 1, 2, 2, 0][e.etape] ?? 0      // une demande en cours d'envoi repart du récapitulatif
  return { ...e, etape, v: 11, ui: { groupe: 'kit' }, packs: {}, demande: null, reference: undefined, envoye: undefined }
}

/**
 * viewport-fit=cover : sans lui, iOS donne 0 à env(safe-area-inset-*) et la barre du bas ne peut pas
 * s'écarter de l'indicateur d'accueil ni des coins arrondis de l'écran (retour de Thomas du 15/12, Chrome sur iPhone).
 */
export function couvrirEcran(doc) {
  const m = doc.querySelector('meta[name="viewport"]')
  if (m && !/viewport-fit/.test(m.content)) m.content = `${m.content.replace(/[\s,]+$/, '')}, viewport-fit=cover`
}

async function demarrer() {
  const racine = document.querySelector('[data-config="v11"]')
  if (!racine) return
  couvrirEcran(document)
  poserStyles(document)
  // Catalogue : bloc caché de la page s'il est encore là, sinon la page de données (21/12).
  let source = document
  try { source = await racineDonnees(document, ['options', 'grille'], window) } catch (err) { console.warn('Configurateur : données indisponibles', err) }
  const brut = lireCatalogue(source)
  const catalogue = indexer(brut)
  const nuanciersCms = depuisCms(brut)      // gammes et décors du CMS ; null si les listes ne sont pas sur la page
  // Lien partagé « #config=… » : il remplace la configuration enregistrée, puis disparaît de la barre d'adresse.
  const partage = etatDuLien(location.hash, catalogue, etatVide)
  if (/^#config=/.test(location.hash)) { try { history.replaceState(null, '', location.href.split('#')[0]) } catch { /* ignoré */ } }
  // Arrivée depuis une fiche kit : ?kit=…&finition=…&literie=…&stratifie=…&montage=…, puis l'adresse redevient propre.
  const intention = partage ? null : lireIntention(location.search)
  if (intention) { try { history.replaceState(null, '', location.pathname + location.hash) } catch { /* ignoré */ } }
  const etat0 = partage ?? (intention ? etatDepuisFiche(migrer(charger()), intention, catalogue, stockageSession(window).lire) : migrer(charger()))
  if (nuanciersCms) catalogue.nuanciers = nuanciersCms
  else catalogue.nuanciersEnAttente = true      // repli sur le fichier : ne pas juger les gammes et décors enregistrés avant de l'avoir
  const app = creerApp({ document, catalogue, etat: etat0, sauver, effacer })
  surChangement((e) => app.recevoir(migrer(e)))
  // ?formule=atelier ou ?formule=kit : présélection depuis les pages Formule.
  const formule = new URLSearchParams(location.search).get('formule')
  if (formule === 'atelier' || formule === 'kit') app.modifier((e) => { e.montage = formule === 'atelier' ? 'atelier' : 'soi-meme' })
  else app.rendre()
  document.documentElement.classList.add('config-prete')
  // Décors des nuanciers : chargés à l'arrivée sur la configuration (étape 2.1 et suivantes), jamais avant.
  let nuanciersDemandes = false
  const nuanciers = () => {
    if (nuanciersDemandes || app.etat().etape < 2) return
    nuanciersDemandes = true
    chargerNuanciers(window).then((n) => { catalogue.nuanciers = nuanciersCms ? completer(nuanciersCms, n) : n }, (err) => console.warn('Nuanciers indisponibles :', err))
      .finally(() => { catalogue.nuanciersEnAttente = false; app.rendre() })
  }
  racine.addEventListener('kapam:configuration', nuanciers)
  nuanciers()
  const scene3d = brancherScene3d({ document, racine, catalogue, app })
  brancherOnglets({ document, racine })
  suivreBarre(racine)
  window.kapamConfigurateur = { app, catalogue, scene3d }
}

/**
 * Hauteur réelle de la barre du bas (prix et boutons, fixée en bas de la colonne de droite) dans --cfg-barre-h :
 * la colonne réserve cette place sous son dernier groupe, sinon le « Récapitulatif » restait caché (Thomas, 21/12).
 */
export function suivreBarre(racine, win = globalThis) {
  const barre = racine.querySelector('.cfg_barre')
  if (!barre) return
  const poser = () => racine.style.setProperty('--cfg-barre-h', `${Math.ceil(barre.getBoundingClientRect().height)}px`)
  poser()
  if (win.ResizeObserver) new win.ResizeObserver(poser).observe(barre)
  else win.addEventListener?.('resize', poser)
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', demarrer)
else demarrer()
