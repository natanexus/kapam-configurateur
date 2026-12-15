/*
 * « Mon devis » (#devis-recap, composant FOOTER) sur téléphone. 15/12/2026, retour de Thomas sur iPhone (13 h 43).
 * Sous 768 px, la racine du site passe à 10,5 px et les classes du drawer sont en rem : textes à 7,9-9,2 px, croix de 16 px.
 * Ici, styles seulement (site.js n'est pas touché) : textes en px, cibles de 44 px, sous-total et « Envoyer ma demande »
 * collés en bas de la zone qui défile, au-dessus de l'indicateur d'accueil. Sur tous les écrans : une ligne sans visuel
 * garde une vignette grise, et la pose atelier une clé (icône Phosphor « wrench », licence MIT), au lieu de l'image cassée.
 * Chargé par le script enregistré KapamDevisMobile (Webflow, en-tête du site). À reprendre dans les classes Webflow un jour.
 */
(() => {
  if (document.getElementById('kapam-devis-mobile')) return
  const s = document.createElement('style')
  s.id = 'kapam-devis-mobile'
  s.textContent = `
#devis-recap .devis-recap_image:not([src]) { content: url('data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 76 64"%3E%3Crect width="76" height="64" fill="%23edece6"/%3E%3C/svg%3E'); }
#devis-recap [data-ligne="montage"] .devis-recap_image:not([src]) { content: url('data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 76 64"%3E%3Crect width="76" height="64" fill="%23edece6"/%3E%3Cpath transform="translate%2824 18%29 scale%28.109375%29" fill="%230c0a09" d="M226.76,69a8,8,0,0,0-12.84-2.88l-40.3,37.19-17.23-3.7-3.7-17.23,37.19-40.3A8,8,0,0,0,187,29.24,72,72,0,0,0,88,96,72.34,72.34,0,0,0,94,124.94L33.79,177c-.15.12-.29.26-.43.39a32,32,0,0,0,45.26,45.26c.13-.13.27-.28.39-.42L131.06,162A72,72,0,0,0,232,96,71.56,71.56,0,0,0,226.76,69ZM160,152a56.14,56.14,0,0,1-27.07-7,8,8,0,0,0-9.92,1.77L67.11,211.51a16,16,0,0,1-22.62-22.62L109.18,133a8,8,0,0,0,1.77-9.93,56,56,0,0,1,58.36-82.31l-31.2,33.81a8,8,0,0,0-1.94,7.1L141.83,108a8,8,0,0,0,6.14,6.14l26.35,5.66a8,8,0,0,0,7.1-1.94l33.81-31.2A56.06,56.06,0,0,1,160,152Z"/%3E%3C/svg%3E'); }
@media (hover: none) {
  #devis-recap .modal-compat_fermer:focus { outline: none; }
}
@media (max-width: 767px) {
  #devis-recap .modal-compat_carte.is-devis { padding: 16px 20px 0; row-gap: 16px; }
  #devis-recap .modal-compat_header.is-devis, #devis-recap .modal-compat_header { align-items: center; }
  #devis-recap .modal-compat_titre.is-devis { font-size: 26px; line-height: 1.15; }
  #devis-recap .modal-compat_fermer { width: 44px; height: 44px; padding: 10px; margin: -10px -10px -10px 0; box-sizing: border-box; color: #0c0a09; }
  #devis-recap .devis-recap_corps, #devis-recap .devis-recap_liste { row-gap: 20px; }
  #devis-recap .devis-recap_info { padding: 12px 14px; }
  #devis-recap .devis-recap_texte, #devis-recap .devis-recap_lien { font-size: 14px; line-height: 1.45; }
  #devis-recap .devis-recap_ligne { padding-top: 20px; row-gap: 10px; }
  #devis-recap .devis-recap_item { column-gap: 14px; }
  #devis-recap .devis-recap_image { width: 64px; height: 64px; border-radius: 8px; }
  #devis-recap .devis-recap_titre { font-size: 15px; line-height: 1.35; }
  #devis-recap .devis-recap_detail { font-size: 13px; line-height: 1.4; }
  #devis-recap .devis-recap_prix { font-size: 15px; line-height: 1.4; }
  #devis-recap .devis-recap_indicatif, #devis-recap .devis-recap_quantite-label { font-size: 13px; line-height: 1.4; }
  #devis-recap .devis-recap_modifier { font-size: 13px; line-height: 1.4; text-decoration: underline; text-underline-offset: 2px; display: inline-flex; align-items: center; min-height: 32px; }
  #devis-recap .devis-recap_retirer { width: 20px; height: 20px; margin-top: 0; position: relative; }
  #devis-recap .devis-recap_retirer::after { content: ""; position: absolute; inset: -12px; }
  #devis-recap .devis-recap_stepper-btn { width: 36px; height: 36px; position: relative; justify-content: center; align-items: center; }
  #devis-recap .devis-recap_stepper-btn::after { content: ""; position: absolute; inset: -4px; }
  #devis-recap .devis-recap_valeur { font-size: 15px; min-width: 24px; text-align: center; }
  #devis-recap .devis-recap_alerte-titre { font-size: 14px; }
  #devis-recap .devis-recap_ajouter-label { font-size: 13px; line-height: 1.4; }
  #devis-recap .devis-recap_lien-fort { font-size: 15px; min-height: 44px; display: inline-flex; align-items: center; }
  /* Pied collé en bas de la zone qui défile : sous-total, puis le bouton d'envoi */
  #devis-recap .devis-drawer_divider { display: none; }
  #devis-recap .devis-recap_total { position: sticky; z-index: 1; bottom: calc(104px + env(safe-area-inset-bottom, 0px)); background: #fff; border-top: 1px solid #dbd8cd; padding: 12px 0 4px; row-gap: 2px; }
  #devis-recap .devis-recap_total-rang { font-size: 17px; line-height: 1.4; }
  #devis-recap .devis-recap_mention { font-size: 12px; line-height: 1.4; }
  #devis-recap .devis-drawer_cta { position: sticky; z-index: 1; bottom: 0; background: #fff; box-sizing: border-box; height: calc(104px + env(safe-area-inset-bottom, 0px)); padding: 8px 0 calc(16px + env(safe-area-inset-bottom, 0px)); margin-top: -20px; display: flex; flex-direction: column; row-gap: 8px; }
  #devis-recap .devis-recap_envoyer { font-size: 17px; min-height: 52px; padding: 12px 24px; box-sizing: border-box; }
  #devis-recap .devis-drawer_note { font-size: 13px; line-height: 20px; margin: 0; text-align: center; }
}
`
  document.head.appendChild(s)
})()
