/* Point d'entrée chargé sur toutes les pages (code du site, dist/site.js) : modale « Demander un devis ». */
import { lireCatalogue } from './lecture-cms.js'
import { indexer } from './catalogue.js'
import { charger } from './etat.js'
import { creerDevis, lireFormules } from './devis.js'
import { creerListe } from './devis-liste.js'
import { creerRecap, envoyerVersFormulaire } from './devis-recap.js'
import { poserLibellesClient } from './libelles-client.js'
import { brancherLienConfigurateur } from './lien-configurateur.js'

export { creerDevis, lireFormules }

/** « Mon devis » : compteur et bouton de la nav, drawer #devis-recap. Indépendant de la modale à étapes. */
function demarrerListe() {
  const liste = creerListe({ configurateur: () => window.kapamConfigurateur?.app ?? null })
  const recap = creerRecap({
    document, liste,
    envoyer: (texte) => envoyerVersFormulaire(document, texte),
    surPageConfigurateur: !!document.querySelector('[data-config="v11"]'),
  })
  recap.rendre()
  window.kapamMonDevis = { ...liste, ouvrir: () => recap.ouvrir(), fermer: recap.fermer }
}

function demarrer() {
  poserLibellesClient(document)
  demarrerListe()
  brancherLienConfigurateur(document, window)
  const racine = document.querySelector('[data-devis]')
  if (!racine) return
  const zone = racine.querySelector('[data-devis-donnees]') ?? racine
  const catalogue = indexer(lireCatalogue(zone))
  const formules = lireFormules(zone)
  const devis = creerDevis({ document, racine, formules, catalogue, configuration: charger() })
  devis.rendre()
  document.documentElement.classList.add('devis-prete')
  window.kapamDevis = devis
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', demarrer)
else demarrer()
