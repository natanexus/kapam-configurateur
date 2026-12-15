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

export * from '../regles.js'
export { indexer, lireCatalogue, creerApp, depuisCms }

/** État enregistré par la v1 (étapes 1.1, 1.2, 1.3, 2.1, 3.1, 3.2) → étapes de la v11 (1.1, 1.2, 2.1, 3.1, 3.2). */
export function migrer(e) {
  if (e.v === 11) return e
  const etape = [0, 1, 1, 2, 2, 0][e.etape] ?? 0      // une demande en cours d'envoi repart du récapitulatif
  return { ...e, etape, v: 11, ui: { groupe: 'kit' }, packs: {}, demande: null, reference: undefined, envoye: undefined }
}

function demarrer() {
  const racine = document.querySelector('[data-config="v11"]')
  if (!racine) return
  poserStyles(document)
  const brut = lireCatalogue(document)
  const catalogue = indexer(brut)
  const nuanciersCms = depuisCms(brut)      // gammes et décors du CMS ; null si les listes ne sont pas sur la page
  // Lien partagé « #config=… » : il remplace la configuration enregistrée, puis disparaît de la barre d'adresse.
  const partage = etatDuLien(location.hash, catalogue, etatVide)
  if (/^#config=/.test(location.hash)) { try { history.replaceState(null, '', location.href.split('#')[0]) } catch { /* ignoré */ } }
  const etat0 = partage ?? migrer(charger())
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
  window.kapamConfigurateur = { app, catalogue, scene3d }
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', demarrer)
else demarrer()
